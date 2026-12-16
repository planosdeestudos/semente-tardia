/* Semente Tardia - minigames, part 4: the night care for Nuvem (Cuidar da Nuvem).
 *
 * Registers "care" (Acvi, the nights of Days 14-16) and "careRafael" (Rafael's
 * rushed attempt on Day 15: scripted, no input, result.scripted = true).
 * Load order: minigames.js, minigames_harvest.js, minigames_more.js, minigames_care.js.
 *
 * Phase 1, ACALMAR (40 s). A ring contracts onto Nuvem and touches its target on
 * every beat (60 BPM). Press Space or E on the beat. A good press calms her. A rushed
 * press, a second press on the same beat, or a beat with no good press raises her
 * agitation. Walking fast near her raises it too.
 * Phase 2, MEDICAR (30 s limit). Three doses. A marker crosses a line; press while it
 * is inside the target. Every press uses a dose, hit or miss.
 *
 * calm       her average calm level over the beats, 0 to 1
 * precision  doses that landed, out of CARE.DOSES
 * quality    calm x CALM_WEIGHT + precision x (1 - CALM_WEIGHT)
 *
 * Result: completed, timedOut, quality, skillUp (quality >= SKILL_QUALITY), calm,
 * precision, hits, beats, scripted, delta (always empty), lines.
 * While a session runs, Nuvem lies still (S.Entities.setCare). Main.js sets
 * stats.careMode from S.Minigames.activeKind(), so walking near her is slower.
 * The draw hook gets the camera: S.Minigames.draw(g, cam).
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  var C = S.Config;
  var K = S.Sprites.kit;
  var Inp = S.Input;
  var Str = S.Strings;
  var CARE = C.CARE;

  var PERIOD = 60 / CARE.BPM;                        // seconds per beat: 1 s at 60 BPM
  var RING_START = 30, RING_TARGET = 12;             // ring radii around Nuvem, game pixels
  var LINE_X = 130, LINE_Y = 232, LINE_W = 220;      // the dose line
  var VIAL_X = 368, VIAL_Y = 220;                    // one vial per dose, right of the line
  var BAR_X = 120, BAR_Y = 250, BAR_W = 240, BAR_H = 6;   // the agitation meter
  var RUSH_FLOAT_EVERY = 0.9;                        // seconds between two "agitated" labels
  var SLOW_FLOAT_EVERY = 2;                          // seconds between two "Devagar..." labels
  var DEMO_GAP_MIN = 0.35, DEMO_GAP_SPAN = 0.2;      // Rafael presses every 0.35 to 0.55 s

  var INK = K.colors.ink, WHITE = K.colors.white;
  var GOLD = K.colors.straw, PINK = K.colors.pink;
  var TRACK = "#3a2a20", BAR_BACK = "#1e1611";
  var ZONE = "#8dbd55", ZONE_EDGE = "#2f5f2c";

  var atOut = { x: 0, y: 0 };                        // Nuvem's screen point, reused

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function dist(a, b) {
    var dx = a.x - b.x, dy = a.y - b.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  // Good-press window, in seconds either side of a beat. Cuidado widens it.
  function windowFor(skill) {
    return CARE.WINDOW_BASE + CARE.WINDOW_PER_SKILL * skill;
  }

  // Share of the dose line that counts as a hit. Cuidado widens it.
  function zoneFor(skill) {
    return clamp(CARE.DOSE_ZONE + CARE.DOSE_PER_SKILL * skill, 0.05, 0.5);
  }

  // Beats whose window closes before the calm phase ends (39 at the defaults).
  function beatCountFor(win) {
    return Math.floor((CARE.ACALM_SECONDS - win - CARE.BEAT_LEAD) / PERIOD) + 1;
  }

  function beatAt(k) {
    return CARE.BEAT_LEAD + k * PERIOD;
  }

  // The beat nearest to a time, and how far the time is from it.
  function nearestBeat(t) {
    var k = Math.round((t - CARE.BEAT_LEAD) / PERIOD);
    return { k: k, dev: t - beatAt(k) };
  }

  // Index of the last beat that has started, or -1 before the first one.
  function beatStarted(t) {
    return Math.floor((t - CARE.BEAT_LEAD) / PERIOD + 1e-9);
  }

  // Sawtooth marker: one pass from left to right every 1 / passes seconds.
  function sawAt(t, passes) {
    return (t * passes) % 1;
  }

  // Nuvem's body centre on screen, using the camera from the last draw.
  function nuvemScreen(st) {
    var n = S.Entities.actor("nuvem");
    if (n) {
      atOut.x = Math.round(n.x - st.camX);
      atOut.y = Math.round(n.y - st.camY) - 6;
    } else {
      atOut.x = 240;
      atOut.y = 110;
    }
    return atOut;
  }

  function levelColor(v) {
    return v < 40 ? ZONE : v < 70 ? GOLD : PINK;
  }

  // Average calm level over the beats, from 0 to 1.
  function calmOf(st) {
    return st.calmSamples > 0 ? st.calmSum / st.calmSamples : 0;
  }

  // ---- Start ----------------------------------------------------------------

  function initCare(ctx, api, demo) {
    var p = S.Entities.player();
    var win = windowFor(ctx.skill);
    var st = {
      demo: demo,
      phase: "calm",                    // "calm" | "dose" | "done"
      t: 0,
      win: win,                         // good-press window, in seconds either side of a beat
      beats: beatCountFor(win),
      nextBeat: 0,                      // next beat whose window has not closed
      lastBeat: -1,                     // beat that already got its good press
      ticked: -1,                       // last beat that played its tick
      agitation: CARE.START_AGITATION,
      calmSum: 0,
      calmSamples: 0,
      goodCount: 0,
      calmed: false,
      agitCool: 0,
      slowCool: 0,
      nextAuto: DEMO_GAP_MIN,
      px: p.x,
      py: p.y,
      camX: 0,
      camY: 0,
      zoneW: zoneFor(ctx.skill),
      zoneX: 0,
      active: false,                    // a dose marker is showing
      doseT: 0,
      gapLeft: 0,
      medLeft: CARE.MEDICAR_SECONDS,
      used: 0,
      hits: 0
    };
    S.Entities.setCare(true);           // Nuvem lies still for the session
    api.hint(demo ? "care.demoHint" : "care.hint1");
    return st;
  }

  // ---- Phase 1: ACALMAR -----------------------------------------------------

  // Closes each beat whose window has passed. A beat with no good press adds agitation.
  function resolveBeats(st) {
    while (st.nextBeat < st.beats && beatAt(st.nextBeat) + st.win <= st.t) {
      if (st.lastBeat !== st.nextBeat) {
        st.agitation = clamp(st.agitation + CARE.MISS_BEAT_AGITATION, 0, 100);
      }
      st.calmSum += (100 - st.agitation) / 100;
      st.calmSamples++;
      st.nextBeat++;
    }
  }

  // Acvi's speed near Nuvem. Walking fast within WALK_NEAR adds agitation.
  function trackWalk(st, dt, api) {
    var p = S.Entities.player();
    var n = S.Entities.actor("nuvem");
    var dx = p.x - st.px, dy = p.y - st.py;
    st.px = p.x;
    st.py = p.y;
    var speed = dt > 0 ? Math.sqrt(dx * dx + dy * dy) / dt : 0;
    var near = !!n && n.map === S.Entities.playerMap() && dist(p, n) <= CARE.WALK_NEAR;
    if (st.demo || !near || speed <= CARE.WALK_SPEED_LIMIT) return;
    st.agitation = clamp(st.agitation + CARE.WALK_AGITATION * dt, 0, 100);
    if (st.slowCool <= 0) {
      st.slowCool = SLOW_FLOAT_EVERY;
      var at = nuvemScreen(st);
      api.feedback(at.x, at.y - 14, Str.t("care.slow"), "bad");
    }
  }

  // A press in phase 1. On its beat (once per beat) it is good; anything else is rushed.
  function pressCalm(st, api) {
    var near = nearestBeat(st.t);
    var good = near.k >= 0 && near.k < st.beats &&
      near.k !== st.lastBeat && Math.abs(near.dev) <= st.win;
    if (!good) {
      rushedPress(st, api);
      return;
    }
    st.lastBeat = near.k;
    st.goodCount++;
    st.agitation = clamp(st.agitation - CARE.CALM_GOOD, 0, 100);
    var at = nuvemScreen(st);
    var ax = at.x, ay = at.y;
    var perfect = Math.abs(near.dev) <= st.win / 3;
    api.feedback(ax, ay - 14, Str.t(perfect ? "fb.perfect" : "fb.good"), "good");
    api.sound("pluck", st.goodCount);
    if (!st.calmed && st.agitation <= 25) {
      st.calmed = true;
      api.feedback(ax, ay - 26, Str.t("fb.calm"), "good");
    }
  }

  // A rushed or repeated press. Nuvem gets more agitated.
  function rushedPress(st, api) {
    st.agitation = clamp(st.agitation + CARE.RUSH_AGITATION, 0, 100);
    if (st.agitCool <= 0) {
      st.agitCool = RUSH_FLOAT_EVERY;
      var at = nuvemScreen(st);
      api.feedback(at.x, at.y - 14, Str.t("fb.agitated"), "bad");
    }
    api.sound("milkMiss");
  }

  // Rafael's attempt: presses every 0.35 to 0.55 s, never waiting for the beat.
  function autoPress(st, dt, api) {
    st.nextAuto -= dt;
    if (st.nextAuto > 0) return;
    st.nextAuto = DEMO_GAP_MIN + Math.random() * DEMO_GAP_SPAN;
    rushedPress(st, api);
  }

  function updateCalm(st, dt, api) {
    var limit = st.demo ? CARE.DEMO_SECONDS : CARE.ACALM_SECONDS;
    st.t += dt;
    if (st.agitCool > 0) st.agitCool -= dt;
    if (st.slowCool > 0) st.slowCool -= dt;

    api.status(st.demo ? Str.t("care.statusDemo")
      : Str.t("care.statusCalm", { n: Math.round(st.agitation) }));
    api.timer(Str.t("mg.time", { s: Math.max(0, Math.ceil(limit - st.t)) }));

    var started = beatStarted(st.t);    // one tick as each beat starts
    if (started > st.ticked && started < st.beats) {
      st.ticked = started;
      api.sound("tick");
    }

    // Presses first, so a press on the edge of a window still counts.
    var pressed = Inp.wasPressed("action");
    if (pressed) Inp.consume("action");
    if (st.demo) autoPress(st, dt, api);
    else if (pressed) pressCalm(st, api);

    trackWalk(st, dt, api);
    resolveBeats(st);

    if (st.t >= limit) {
      if (st.demo) finishDemo(st, api);
      else startDoses(st, api);
    }
  }

  // ---- Phase 2: MEDICAR -----------------------------------------------------

  function startDoses(st, api) {
    st.phase = "dose";
    st.medLeft = CARE.MEDICAR_SECONDS;
    api.hint("care.hint2");
    api.sound("confirm");
    newDose(st);
  }

  // A new dose: the target moves to a random place and the marker starts at the left.
  function newDose(st) {
    st.zoneX = Math.random() * (1 - st.zoneW);
    st.doseT = 0;
    st.active = true;
  }

  function updateDose(st, dt, api) {
    st.medLeft -= dt;
    api.status(Str.t("care.statusDose", { n: Math.min(st.used + 1, CARE.DOSES), total: CARE.DOSES }));
    api.timer(Str.t("mg.time", { s: Math.max(0, Math.ceil(st.medLeft)) }));

    var pressed = Inp.wasPressed("action");
    if (pressed) Inp.consume("action");

    if (st.medLeft <= 0) {
      endCare(st, api);                 // time is up: the doses not given are lost
      return;
    }
    if (!st.active) {                   // the pause between two doses
      st.gapLeft -= dt;
      if (st.gapLeft <= 0) newDose(st);
      return;
    }
    st.doseT += dt;
    if (pressed) pressDose(st, api);
  }

  // A press on the marker. Inside the target is a hit. Every press uses a dose.
  function pressDose(st, api) {
    var pos = sawAt(st.doseT, CARE.DOSE_SPEED);
    var hit = pos >= st.zoneX && pos <= st.zoneX + st.zoneW;
    var cx = LINE_X + LINE_W / 2;
    st.used++;
    st.active = false;
    if (hit) {
      st.hits++;
      api.feedback(cx, LINE_Y - 12, Str.t("fb.dose"), "good");
      api.sound("dose");
    } else {
      api.feedback(cx, LINE_Y - 12, Str.t("fb.doseMiss"), "bad");
      api.sound("fall");
    }
    if (st.used >= CARE.DOSES) {
      endCare(st, api);
    } else {
      st.gapLeft = CARE.DOSE_GAP;
    }
  }

  // ---- Endings --------------------------------------------------------------

  function endCare(st, api) {
    st.phase = "done";
    st.active = false;
    S.Entities.setCare(false);
    var calm = calmOf(st);
    var precision = st.hits / CARE.DOSES;
    var quality = clamp(calm * CARE.CALM_WEIGHT + precision * (1 - CARE.CALM_WEIGHT), 0, 1);
    var completed = st.used >= CARE.DOSES;
    var lines = [
      Str.t("care.calmLine", { pct: Math.round(calm * 100) }),
      Str.t("care.doseLine", { n: st.hits, total: CARE.DOSES })
    ];
    if (!completed) lines.push(Str.t("care.doseLost"));
    lines.push(Str.t(quality >= CARE.SKILL_QUALITY ? "care.outcomeGood" : "care.outcomeRough"));
    api.finish({
      completed: completed,
      timedOut: !completed,
      quality: quality,
      skillUp: quality >= CARE.SKILL_QUALITY,
      calm: calm,
      precision: precision,
      hits: st.hits,
      beats: st.calmSamples,
      scripted: false,
      delta: {},
      lines: lines
    });
  }

  // Rafael's attempt. Story must not count it: scripted is true.
  function finishDemo(st, api) {
    st.phase = "done";
    S.Entities.setCare(false);
    var calm = calmOf(st);
    api.finish({
      completed: true,
      timedOut: false,
      quality: 0,
      skillUp: false,
      calm: calm,
      precision: 0,
      hits: 0,
      beats: st.calmSamples,
      scripted: true,
      delta: {},
      lines: [
        Str.t("care.demoLine1"),
        Str.t("care.calmLine", { pct: Math.round(calm * 100) })
      ]
    });
  }

  // ---- Frame ----------------------------------------------------------------

  function updateCare(st, dt, ctx, api) {
    if (st.phase === "calm") updateCalm(st, dt, api);
    else if (st.phase === "dose") updateDose(st, dt, api);
  }

  // ---- Drawing --------------------------------------------------------------

  // Dots spread around a circle. Size 2 is used while a press would count.
  function drawRingDots(g, cx, cy, r, size, color) {
    var n = Math.max(12, Math.round(2 * Math.PI * r / 3));
    for (var i = 0; i < n; i++) {
      var a = (i / n) * 2 * Math.PI;
      var x = Math.round(cx + Math.cos(a) * r);
      var y = Math.round(cy + Math.sin(a) * r);
      K.rect(g, x - (size >> 1), y - (size >> 1), size, size, color);
    }
  }

  // The moving ring contracts onto Nuvem and touches its target on each beat.
  // The target turns gold and thicker while a press would count.
  function drawCalmRing(g, st, cx, cy) {
    var ph = (st.t - CARE.BEAT_LEAD) / PERIOD;
    ph -= Math.floor(ph);               // 0 on a beat, rising to 1 just before the next
    var r = RING_TARGET + (RING_START - RING_TARGET) * (1 - ph);
    var near = nearestBeat(st.t);
    var open = !st.demo && near.k >= 0 && near.k < st.beats &&
      near.k !== st.lastBeat && Math.abs(near.dev) <= st.win;
    drawRingDots(g, cx, cy, RING_TARGET, open ? 2 : 1, open ? GOLD : WHITE);
    drawRingDots(g, cx, cy, r, 1, WHITE);
  }

  // The agitation meter along the bottom, with a mark at the middle.
  function drawAgitation(g, st) {
    var x = BAR_X, y = BAR_Y;
    K.rect(g, x - 2, y - 2, BAR_W + 4, BAR_H + 4, INK);
    K.rect(g, x, y, BAR_W, BAR_H, BAR_BACK);
    var w = Math.round(BAR_W * clamp(st.agitation, 0, 100) / 100);
    if (w > 0) K.rect(g, x, y, w, BAR_H, levelColor(st.agitation));
    K.rect(g, x + BAR_W / 2 - 1, y - 2, 1, BAR_H + 4, WHITE);
  }

  // The dose line with its marker and target, and one vial per dose (filled once used).
  function drawDoses(g, st) {
    var x = LINE_X, y = LINE_Y;
    K.rect(g, x - 2, y - 2, LINE_W + 4, 8, INK);
    K.rect(g, x, y, LINE_W, 4, TRACK);
    if (st.active) {
      var zx = x + Math.round(st.zoneX * LINE_W);
      var zw = Math.max(3, Math.round(st.zoneW * LINE_W));
      K.rect(g, zx, y, zw, 4, ZONE);
      K.rect(g, zx, y, zw, 1, ZONE_EDGE);
      K.rect(g, zx, y + 3, zw, 1, ZONE_EDGE);
      var mx = x + Math.round(sawAt(st.doseT, CARE.DOSE_SPEED) * (LINE_W - 1));
      K.rect(g, mx - 1, y - 4, 3, 12, INK);
      K.rect(g, mx, y - 3, 1, 10, WHITE);
    }
    for (var i = 0; i < CARE.DOSES; i++) {
      var vx = VIAL_X + i * 16;
      K.rect(g, vx - 1, VIAL_Y - 1, 8, 14, INK);
      K.rect(g, vx, VIAL_Y, 6, 12, i < st.used ? GOLD : BAR_BACK);
    }
  }

  function drawCare(g, st, ctx, cam) {
    if (cam) {
      st.camX = cam.x;
      st.camY = cam.y;
    }
    if (st.phase === "calm") {
      var at = nuvemScreen(st);
      drawCalmRing(g, st, at.x, at.y);
      drawAgitation(g, st);
    } else if (st.phase === "dose") {
      drawDoses(g, st);
    }
  }

  // ---- Registration ---------------------------------------------------------

  function makeCare(demo) {
    return {
      title: demo ? "care.demoTitle" : "care.title",
      hint: demo ? "care.demoHint" : "care.hint1",
      dim: false,                       // the barn stays visible behind the ring
      walks: function (st) { return !st.demo; },
      init: function (ctx, api) { return initCare(ctx, api, demo); },
      update: updateCare,
      draw: drawCare
    };
  }

  S.Minigames.register("care", makeCare(false));
  S.Minigames.register("careRafael", makeCare(true));
})(window.Semente);
