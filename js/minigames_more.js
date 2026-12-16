/* Semente Tardia - minigames, part 3: the fence repair (Consertar a cerca)
 * and the water race (Desafio da água).
 *
 * Registers "fence" and "race" with S.Minigames (see minigames.js).
 * Load order: minigames.js, minigames_harvest.js, minigames_more.js, minigames_care.js.
 *
 * Fence: 4 to 6 slots, each with a plank shape. The shapes show for a while, then
 * hide. The player re-enters them in order with keys 1-4 (1 ▲  2 ■  3 ●  4 ◆).
 * A wrong key drops that plank, costs Autoestima, and shows the sequence again.
 * Planks already in place stay, so a retry picks up where the mistake was.
 *
 * Race: the one minigame where Acvi walks. Two optional hooks in minigames.js
 * let the frame loop allow walking and carry the buckets:
 *   S.Minigames.walks()     true once the countdown ends. Pass it as canMove.
 *   S.Minigames.carrying()  true while the buckets are in hand. Set stats.carrying.
 * The stopwatch starts on the first step and stops at the trough, so the
 * countdown does not count. Race time = real seconds x WATER.RACE_SCALE.
 * The shortcut is the gap under the mango tree. Leaving the Açude ends the race
 * in last place. The race does not dim the world (dim = false).
 *
 * Results. fence: completed, timedOut, quality, skillUp, progress, total, wrong,
 * delta, lines. race: completed, timedOut, quality, skillUp (always false), time
 * (rounded race seconds, or null), place (1 to 4), shortcut, delta, lines.
 * story.js compares time with the saved best to show "race.best".
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  var C = S.Config;
  var K = S.Sprites.kit;
  var Inp = S.Input;
  var Str = S.Strings;
  var W = S.World;
  var F = C.FENCE;
  var WATER = C.WATER;
  var KEYS = ["key1", "key2", "key3", "key4"];
  var SHAPES = 4;                  // plank shapes, one per key

  // Fence layout, in game pixels.
  var SLOT_W = 22, SLOT_GAP = 8, PLANK_Y = 128, PLANK_H = 40;
  var DROP_SECONDS = 0.6;          // a wrong plank falls for this long
  var BAR_Y = 206;                 // the show-time bar

  // Race layout, in game pixels.
  var READY_SECONDS = 2;           // countdown before "Vai!"
  var TRACK_X0 = 120, TRACK_X1 = 360, TRACK_Y = 250;

  var RAIL = "#8b5e3c", POST = K.colors.woodDark, PLANK = "#c08a55";
  var PLANK_EDGE = "#6b4a2b", HOLE = "#120c09", TRACK = "#3a2a20";
  var INK = K.colors.ink, GOLD = K.colors.straw, BAR_BACK = "#1e1611";

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function dist(a, b) {
    var dx = a.x - b.x, dy = a.y - b.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  // ---- Fence ------------------------------------------------------------------

  // Left edge of slot i, with the row of n slots centred on the screen.
  function slotX(n, i) {
    var total = n * SLOT_W + (n - 1) * SLOT_GAP;
    return Math.round(240 - total / 2) + i * (SLOT_W + SLOT_GAP);
  }

  // 4 slots at the start. Cerca skill widens the chance of extra slots, up to SLOTS_MAX.
  function slotCount(skill) {
    var extra = Math.floor(Math.random() * (1 + skill / F.SKILL_PER_SLOT));
    return F.SLOTS_MIN + Math.min(F.SLOTS_MAX - F.SLOTS_MIN, extra);
  }

  function randomShapes(n) {
    var list = [];
    for (var i = 0; i < n; i++) list.push(Math.floor(Math.random() * SHAPES));
    return list;
  }

  function statusFor(st) {
    if (st.phase !== "enter") return Str.t("fence.watch");
    return Str.t("fence.count", { n: st.placed, total: st.seq.length }) +
      "   ·   " + Str.t("fence.legend");
  }

  function timeText(st) {
    return Str.t("mg.time", { s: Math.ceil(st.timeLeft) });
  }

  function initFence(ctx, api) {
    var n = slotCount(ctx.skill);
    var showTotal = F.SHOW_SECONDS + F.SHOW_PER_OBS * ctx.observacao;
    var st = {
      seq: randomShapes(n),
      placed: 0,
      wrong: 0,
      phase: "show",               // "show" | "enter" | "drop"
      showTotal: showTotal,
      showLeft: showTotal,
      dropLeft: 0,
      dropKey: 0,
      dropSlot: 0,
      timeLeft: F.TIME_LIMIT,
      shownSec: -1,
      delta: {}
    };
    api.status(statusFor(st));
    api.timer(timeText(st));
    return st;
  }

  function updateFence(st, dt, ctx, api) {
    st.timeLeft -= dt;
    if (st.timeLeft <= 0) {
      st.timeLeft = 0;
      api.timer(timeText(st));
      finishFence(st, api, true);
      return;
    }
    var sec = Math.ceil(st.timeLeft);
    if (sec !== st.shownSec) {
      st.shownSec = sec;
      api.timer(timeText(st));
    }

    if (st.phase === "show") {
      st.showLeft -= dt;
      if (st.showLeft <= 0) {
        st.phase = "enter";
        api.status(statusFor(st));
        api.feedback(240, PLANK_Y - 14, Str.t("fence.repeat"), "neutral");
      }
      return;
    }
    if (st.phase === "drop") {
      st.dropLeft -= dt;
      if (st.dropLeft <= 0) {
        st.phase = "show";
        st.showLeft = st.showTotal;
        api.status(statusFor(st));
      }
      return;
    }
    for (var k = 0; k < KEYS.length; k++) {      // enter: one key per press
      if (Inp.wasPressed(KEYS[k])) {
        Inp.consume(KEYS[k]);
        pressFence(st, api, k);
        return;
      }
    }
  }

  // A key in the enter phase: the right one places the next plank, a wrong one drops it.
  function pressFence(st, api, k) {
    var n = st.seq.length;
    var x = slotX(n, st.placed) + SLOT_W / 2;
    var y = PLANK_Y - 6;
    if (k === st.seq[st.placed]) {
      st.placed++;
      api.sound("pluck", st.placed);
      api.feedback(x, y, Str.t("fb.right"), "good");
      if (st.placed >= n) finishFence(st, api, false);
      else api.status(statusFor(st));
      return;
    }
    st.wrong++;
    st.delta.autoestima = (st.delta.autoestima || 0) + F.WRONG_AUTOESTIMA;
    st.dropKey = k;
    st.dropSlot = st.placed;
    st.dropLeft = DROP_SECONDS;
    st.phase = "drop";
    api.sound("fall");
    api.feedback(x, y, Str.t("fb.fell") + "   " +
      Str.t("float.auto.down", { n: -F.WRONG_AUTOESTIMA }), "bad");
    api.status(statusFor(st));
  }

  function finishFence(st, api, timedOut) {
    var n = st.seq.length;
    var completed = !timedOut && st.placed >= n;
    api.finish({
      completed: completed,
      timedOut: timedOut && !completed,
      quality: n / (n + st.wrong),
      skillUp: completed && st.wrong <= F.SKILLUP_MAX_WRONG,
      progress: st.placed,
      total: n,
      wrong: st.wrong,
      delta: st.delta,
      lines: [
        completed ? Str.t("fence.done") : Str.t("fence.partial", { n: st.placed, total: n }),
        Str.t("fence.wrongs", { n: st.wrong })
      ]
    });
  }

  function drawPlank(g, x, y, shape) {
    K.rect(g, x, y, SLOT_W, PLANK_H, PLANK);
    K.rect(g, x, y, SLOT_W, 1, GOLD);
    K.rect(g, x, y + PLANK_H - 1, SLOT_W, 1, PLANK_EDGE);
    K.rect(g, x, y, 1, PLANK_H, PLANK_EDGE);
    K.rect(g, x + SLOT_W - 1, y, 1, PLANK_H, PLANK_EDGE);
    S.Sprites.draw(g, S.Sprites.symbol(shape), x + (SLOT_W - 10) / 2, y + (PLANK_H - 10) / 2);
  }

  function drawFence(g, st) {
    var n = st.seq.length;
    var x0 = slotX(n, 0) - 6, x1 = slotX(n, n - 1) + SLOT_W + 6;
    K.rect(g, x0, PLANK_Y + 8, x1 - x0, 4, RAIL);               // rails
    K.rect(g, x0, PLANK_Y + PLANK_H - 12, x1 - x0, 4, RAIL);
    for (var p = 0; p <= n; p++) {                              // posts: ends and between slots
      var px = p === 0 ? x0 : p === n ? x1 - 4 : slotX(n, p) - SLOT_GAP / 2 - 2;
      K.rect(g, px, PLANK_Y - 8, 4, PLANK_H + 16, POST);
    }
    for (var i = 0; i < n; i++) {                               // planks, or empty holes
      var x = slotX(n, i);
      if (i < st.placed || st.phase === "show") drawPlank(g, x, PLANK_Y, st.seq[i]);
      else K.rect(g, x, PLANK_Y, SLOT_W, PLANK_H, HOLE);
    }
    if (st.phase === "drop") {                                  // the wrong plank falls
      var t = 1 - st.dropLeft / DROP_SECONDS;
      drawPlank(g, slotX(n, st.dropSlot), PLANK_Y + Math.round(t * t * 90), st.dropKey);
    }
    if (st.phase === "enter" && st.placed < n) {                // mark the next slot
      var mx = slotX(n, st.placed) + SLOT_W / 2 - 3;
      K.rect(g, mx, PLANK_Y + PLANK_H + 6, 6, 2, GOLD);
      K.rect(g, mx + 2, PLANK_Y + PLANK_H + 8, 2, 2, GOLD);
    }
    if (st.phase === "show") {                                  // time left to memorize
      var share = clamp(st.showLeft / st.showTotal, 0, 1);
      K.rect(g, 159, BAR_Y - 1, 162, 4, INK);
      K.rect(g, 160, BAR_Y, 160, 2, BAR_BACK);
      K.rect(g, 160, BAR_Y, Math.round(160 * share), 2, GOLD);
    }
  }

  // ---- Water race -------------------------------------------------------------

  // 1 + the number of siblings who finish faster than this time. Infinity places last.
  function placeOf(time) {
    var sib = WATER.SIBLINGS, pos = 1;
    Object.keys(sib).forEach(function (name) {
      if (sib[name] < time) pos++;
    });
    return pos;
  }

  function initRace(ctx, api) {
    var race = W.load("acude").race;
    S.Entities.place("acude", race.start.x, race.start.y);   // every race starts at the well
    var p = S.Entities.player();
    var st = {
      phase: "ready",                    // "ready" | "run"
      readyLeft: READY_SECONDS,
      start: { x: p.x, y: p.y },         // where Acvi stood at the start
      goal: race.goal,
      gap: race.shortcut,
      startDist: dist(race.start, race.goal),
      moved: false,
      elapsed: 0,                        // real seconds since the first step
      capLeft: WATER.WALK_CAP,
      usedShortcut: false,
      finished: false
    };
    api.status(Str.t("race.ready"));
    api.timer(Str.t("race.time", { s: 0 }));
    return st;
  }

  function updateRace(st, dt, ctx, api) {
    if (S.Entities.playerMap() !== "acude") {
      concludeRace(st, api, "left");
      return;
    }
    var p = S.Entities.player();

    if (st.phase === "ready") {
      st.readyLeft -= dt;
      if (st.readyLeft <= 0) {
        st.phase = "run";
        api.feedback(240, 120, Str.t("race.go"), "good");
        api.sound("confirm");
        api.status(Str.t("toast.bucket"));
      }
      return;
    }

    if (!st.moved && dist(p, st.start) > 1) st.moved = true;   // the clock starts on the first step
    if (st.moved) {
      st.elapsed += dt;
      st.capLeft -= dt;
      api.timer(Str.t("race.time", { s: Math.round(st.elapsed * WATER.RACE_SCALE) }));
    }
    if (!st.usedShortcut && W.inZone(st.gap, p.x, p.y)) {
      st.usedShortcut = true;
      api.feedback(240, 100, Str.t("race.gap"), "good");
    }
    if (st.moved && dist(p, st.goal) <= WATER.FINISH_RADIUS) {
      concludeRace(st, api, "done");
    } else if (st.moved && st.capLeft <= 0) {
      concludeRace(st, api, "late");
    }
  }

  // outcome: "done" (reached the trough), "late" (out of time) or "left" (left the Açude).
  function concludeRace(st, api, outcome) {
    if (st.finished) return;
    st.finished = true;
    var done = outcome === "done";
    var time = done ? st.elapsed * WATER.RACE_SCALE : Infinity;
    var pos = placeOf(time);
    var sib = WATER.SIBLINGS;
    var lines;
    if (done) {
      lines = [
        Str.t("race.place", { pos: pos, s: Math.round(time) }),
        Str.t("race.siblings", { rafael: sib.rafael, bruna: sib.bruna, tiago: sib.tiago })
      ];
      if (st.usedShortcut) lines.push(Str.t("race.shortcut"));
    } else {
      lines = [Str.t(outcome === "left" ? "race.lost" : "race.late")];
    }
    var reward = WATER.PLACE_AUTOESTIMA[pos - 1] || 0;
    api.finish({
      completed: done,
      timedOut: outcome === "late",
      quality: done ? 1 - (pos - 1) / 3 : 0,
      skillUp: false,
      time: done ? Math.round(time) : null,
      place: pos,
      shortcut: st.usedShortcut,
      delta: reward ? { autoestima: reward } : {},
      lines: lines
    });
  }

  // A track along the bottom: Acvi's buckets move from the well (left) to the trough (right).
  function drawRace(g, st) {
    var p = S.Entities.player();
    K.rect(g, TRACK_X0 - 2, TRACK_Y - 2, TRACK_X1 - TRACK_X0 + 5, 6, INK);
    K.rect(g, TRACK_X0, TRACK_Y, TRACK_X1 - TRACK_X0 + 1, 2, TRACK);
    var share = clamp(1 - dist(p, st.goal) / st.startDist, 0, 1);
    var mx = Math.round(TRACK_X0 + share * (TRACK_X1 - TRACK_X0));
    S.Sprites.draw(g, S.Sprites.prop("bucket_full"), mx, TRACK_Y + 4);
  }

  S.Minigames.register("fence", {
    title: "fence.title",
    hint: "fence.hint",
    init: initFence,
    update: updateFence,
    draw: drawFence
  });

  S.Minigames.register("race", {
    title: "race.title",
    hint: "race.hint",
    dim: false,                              // the world stays visible while Acvi walks
    walks: function (st) { return st.phase === "run" && !st.finished; },
    carrying: function (st) { return !st.finished; },
    init: initRace,
    update: updateRace,
    draw: drawRace
  });
})(window.Semente);
