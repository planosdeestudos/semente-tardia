/* Semente Tardia - minigames, part 1 of 3: the framework and the timing bar
 * (Ordenha and Lenha).
 * Part 2 (minigames_harvest.js) adds the harvest grid. Part 3 (minigames_more.js)
 * adds the fence, the water race and the care sessions.
 * Load order: minigames.js, minigames_harvest.js, minigames_more.js, after dialogue.js.
 *
 * S.Minigames.start(kind, params, onEnd), only when no dialogue box is open.
 *   params: day (1-21), skill (the task's Habilidade), autoestima, observacao,
 *           watched (Seu Joaquim watches: the zone shrinks, "Pressão" shows),
 *           field, cursor, asTask (harvest only: the real plots of one bed from
 *           farm.js, the plot to start on, and whether it is the day's task).
 * Frame loop (main.js), while S.Minigames.isActive():
 *   S.Minigames.update(dt) after S.Input.beginFrame(), before the world.
 *   S.Entities.update(dt, st, false), so animals move but nobody walks.
 *   S.Minigames.draw(g) after the world. Keep the pause menu and diary closed.
 * onEnd(result), once the result card is closed:
 *   kind, completed, timedOut, cancelled, quality (0..1), skillUp,
 *   delta (energy, autoestima, aprovacao: changed keys only; clamp when applying),
 *   lines (pt-BR summary), plus progress, total, perfect, misses, greens, yieldSum.
 * One sweep is one full back-and-forth of the marker.
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  var C = S.Config;
  var K = S.Sprites.kit;
  var Inp = S.Input;
  var Str = S.Strings;
  var VIEW_W = C.VIEW_W;
  var VIEW_H = C.VIEW_H;
  var FLOAT_MS = 1100;              // matches the floatUp animation in style.css

  // Shapes carry the meaning too, so colour is never the only cue.
  var INK = K.colors.ink, WHITE = K.colors.white, GOLD = K.colors.straw;
  var WOOD = K.colors.wood, WOOD_D = K.colors.woodDark, LOG_END = "#e6c08a";
  var TRACK = "#3a2a20", ZONE = "#8dbd55", ZONE_EDGE = "#2f5f2c";
  var METAL = "#9aa3a8", METAL_D = "#6e767c", METAL_L = "#c5ccd0", MILK_WHITE = "#f5f1e6";
  var DIM = "rgba(14, 10, 8, 0.5)";

  var registry = {};                // kind -> implementation
  var session = null;               // the minigame running now, or null
  var dom = null;                   // HTML parts, built on first use

  // ---- Helpers ----------------------------------------------------------------

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  // Writes only when the text changed, so the DOM is not touched every frame.
  function setText(node, text) {
    var s = text === undefined || text === null ? "" : String(text);
    if (node.textContent !== s) node.textContent = s;
  }

  // A 1 px outline, drawn as four bars.
  function outline(g, x, y, w, h, color) {
    K.rect(g, x, y, w, 1, color);
    K.rect(g, x, y + h - 1, w, 1, color);
    K.rect(g, x, y, 1, h, color);
    K.rect(g, x + w - 1, y, 1, h, color);
  }

  function addDelta(st, key, amount) {
    st.delta[key] = (st.delta[key] || 0) + amount;
  }

  // ---- HTML parts (built once, inside #stage) ---------------------------------

  // The title card (top) and the result card (middle).
  function ensureDom() {
    if (dom) return dom;
    var stage = document.getElementById("view") || document.getElementById("stage");
    if (!stage) throw new Error("[Semente] minigames: index.html has no #stage element");

    var layer = el("div", "mg-layer hidden");
    var top = el("div", "mg-top panel");
    var titleRow = el("div", "mg-title");
    var title = el("span", "panel-title");
    var tag = el("span", "mg-tag hidden", Str.t("hud.pressure"));
    var hint = el("p", "note");
    var status = el("p", "hud-line mg-status");
    var timer = el("p", "note mg-timer");
    titleRow.appendChild(title);
    titleRow.appendChild(tag);
    top.appendChild(titleRow);
    top.appendChild(hint);
    top.appendChild(status);
    top.appendChild(timer);

    var card = el("div", "mg-result panel popup hidden");
    var cardTitle = el("h2", "popup-title");
    var cardBody = el("div", "mg-result-body");
    var cardHint = el("p", "note");
    card.appendChild(cardTitle);
    card.appendChild(cardBody);
    card.appendChild(cardHint);
    card.addEventListener("click", function () { Inp.tap("action"); });   // a tap continues

    layer.appendChild(top);
    layer.appendChild(card);
    stage.appendChild(layer);

    dom = {
      layer: layer, top: top, title: title, tag: tag, hint: hint, status: status,
      timer: timer, card: card, cardTitle: cardTitle, cardBody: cardBody, cardHint: cardHint
    };
    return dom;
  }

  function showLayer(on) {
    ensureDom().layer.classList.toggle("hidden", !on);
  }

  // A short label at a point in the 480x270 game space. tone: "good", "bad" or "neutral".
  function floatAt(gx, gy, text, tone) {
    var n = el("div", "float-text float-" + (tone || "neutral"), text);
    n.style.left = (gx / VIEW_W * 100).toFixed(2) + "%";
    n.style.top = (gy / VIEW_H * 100).toFixed(2) + "%";
    ensureDom().layer.appendChild(n);
    setTimeout(function () {
      if (n.parentNode) n.parentNode.removeChild(n);
    }, FLOAT_MS);
  }

  function clearFloats() {
    var list = ensureDom().layer.querySelectorAll(".float-text");
    for (var i = 0; i < list.length; i++) {
      if (list[i].parentNode) list[i].parentNode.removeChild(list[i]);
    }
  }

  // What implementations may call while they run.
  var api = {
    status: function (text) { setText(ensureDom().status, text); },
    timer: function (text) { setText(ensureDom().timer, text); },
    hint: function (key) { setText(ensureDom().hint, Str.t(key)); },
    feedback: floatAt,
    sound: function (name, arg) { S.Audio.play(name, arg); },
    flinch: function () { if (S.Entities && S.Entities.cowFlinch) S.Entities.cowFlinch(); },
    finish: finish
  };

  // ---- Session ----------------------------------------------------------------

  function makeCtx(p) {
    return {
      day: clamp(p.day || 1, 1, C.DAY_COUNT),
      skill: clamp(p.skill || 0, 0, C.SKILL_MAX),
      autoestima: p.autoestima === undefined ? C.AUTOESTIMA_START : p.autoestima,
      observacao: clamp(p.observacao || 0, 0, C.SKILL_MAX),
      watched: !!p.watched,
      field: p.field || null,
      cursor: typeof p.cursor === "number" ? p.cursor : -1,
      asTask: !!p.asTask
    };
  }

  // Returns false (and logs why) when the kind is unknown or another minigame runs.
  function start(kind, params, onEnd) {
    var impl = registry[kind];
    if (!impl) {
      console.warn("[Semente] minigames: no minigame called '" + kind + "'");
      return false;
    }
    if (session) {
      console.warn("[Semente] minigames: '" + kind + "' started while '" + session.kind + "' runs");
      return false;
    }

    var ctx = makeCtx(params || {});
    var d = ensureDom();
    d.card.classList.add("hidden");
    d.top.classList.remove("hidden");
    d.title.textContent = Str.t(impl.title);
    d.hint.textContent = Str.t(impl.hint);
    d.tag.classList.toggle("hidden", !ctx.watched);
    setText(d.status, "");
    setText(d.timer, "");
    clearFloats();

    // The key that started the minigame must not also count as its first press.
    Inp.consume("action");
    Inp.consume("confirm");
    if (S.Entities && S.Entities.setAmbient) S.Entities.setAmbient(false);

    session = {
      kind: kind, impl: impl, ctx: ctx, st: null, onEnd: onEnd,
      phase: "play", result: null, resultWait: 0
    };
    session.st = impl.init(ctx, api);
    showLayer(true);
    return true;
  }

  // Once per frame while a minigame runs.
  function update(dt) {
    if (!session) return;
    if (session.phase === "play") {
      session.impl.update(session.st, dt, session.ctx, api);
      return;
    }
    session.resultWait -= dt;
    if (session.resultWait > 0) return;
    if (Inp.advance()) {
      Inp.consumeAdvance();
      close();
    }
  }

  // Called once by the implementation when its goal is met or its time is up.
  function finish(res) {
    if (!session || session.phase !== "play") return;
    var out = {}, key;
    for (key in res) {
      if (Object.prototype.hasOwnProperty.call(res, key)) out[key] = res[key];
    }
    out.kind = session.kind;
    out.completed = !!out.completed;
    out.timedOut = !!out.timedOut;
    out.cancelled = false;
    out.quality = clamp(out.quality || 0, 0, 1);
    out.skillUp = !!out.skillUp;
    out.delta = out.delta || {};
    out.lines = out.lines || [];
    session.result = out;
    session.phase = "result";
    session.resultWait = C.MINI.RESULT_WAIT;

    var d = ensureDom();
    d.top.classList.add("hidden");
    d.cardTitle.textContent = Str.t(session.impl.title);
    d.cardBody.textContent = "";
    out.lines.forEach(function (line) {
      d.cardBody.appendChild(el("p", "note", line));
    });
    d.cardHint.textContent = Str.t("mg.continue");
    d.card.classList.remove("hidden");
  }

  // Hides the minigame, then hands the result to the caller.
  function close() {
    var s = session;
    session = null;
    var d = ensureDom();
    clearFloats();
    d.layer.classList.add("hidden");
    d.top.classList.remove("hidden");
    d.card.classList.add("hidden");
    if (S.Entities && S.Entities.setAmbient && !(S.Dialogue && S.Dialogue.isActive())) {
      S.Entities.setAmbient(true);
    }
    if (s && typeof s.onEnd === "function") {
      try {
        s.onEnd(s.result);
      } catch (err) {
        console.error("[Semente] minigame callback failed:", err);
      }
    }
  }

  // Dims the world (unless the minigame sets dim = false), then draws the minigame.
  // cam is the camera from main.js, so a minigame can draw over the world.
  function draw(g, cam) {
    if (!session) return;
    g.save();
    g.imageSmoothingEnabled = false;
    if (session.impl.dim !== false) {
      g.fillStyle = DIM;
      g.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    if (session.impl.draw) session.impl.draw(g, session.st, session.ctx, cam);
    g.restore();
  }

  // Ends without a result (debugging, or a scene cut short). onEnd gets cancelled: true.
  function cancel() {
    if (!session) return;
    session.result = {
      kind: session.kind, completed: false, timedOut: false, cancelled: true,
      quality: 0, skillUp: false, delta: {}, lines: []
    };
    close();
  }

  // Debug aid: finishes the current minigame as a full success.
  function skip() {
    if (session && session.phase === "play") {
      finish({ completed: true, quality: 1, skillUp: true, lines: [] });
    }
  }

  function register(kind, impl) {
    registry[kind] = impl;
  }

  // ---- Timing bar: Ordenha (milk) and Lenha (wood) ----------------------------

  var BAR_X = 120, BAR_Y = 124, BAR_W = 240, BAR_H = 10;   // game pixels

  // Marker position from 0 (left) to 1 (right): one triangle wave per cycle.
  function markerAt(t, cycles) {
    var phase = (t * cycles) % 1;
    return phase < 0.5 ? phase * 2 : (1 - phase) * 2;
  }

  // Cycles per second: slow on Day 1, a little faster each day.
  function speedFor(day) {
    return C.BAR.SPEED_START + C.BAR.SPEED_PER_DAY * (day - 1);
  }

  // Zone width as a share of the bar (0..1). It comes from skill and Autoestima,
  // is clamped, narrows for Lenha, and narrows again while Seu Joaquim watches.
  function zoneFor(ctx, wood) {
    var B = C.BAR;
    var pct = B.ZONE_BASE + B.ZONE_PER_SKILL * ctx.skill + B.ZONE_PER_AUTOESTIMA * (ctx.autoestima - 50);
    if (wood) pct *= C.WOOD.ZONE_FACTOR;
    pct = clamp(pct, B.ZONE_MIN, B.ZONE_MAX);
    if (ctx.watched) pct *= B.PRESSURE_FACTOR;
    return pct / 100;
  }

  function countText(st) {
    return Str.t(st.wood ? "wood.count" : "milk.count", { n: st.progress, total: st.total });
  }

  function timeText(st) {
    return Str.t("mg.time", { s: Math.ceil(st.left) });
  }

  // Ends the bar with its summary. timedOut: the clock ran out first.
  function concludeBar(st, api, timedOut) {
    var completed = st.progress >= st.total;
    var attempts = st.progress + st.misses;
    var accuracy = attempts > 0 ? st.progress / attempts : 0;
    var summary = completed
      ? Str.t(st.wood ? "wood.done" : "milk.done")
      : Str.t(st.wood ? "wood.partial" : "milk.partial", { n: st.progress, total: st.total });
    api.finish({
      completed: completed,
      timedOut: timedOut && !completed,
      quality: (st.progress / st.total) * accuracy,
      skillUp: completed,
      progress: st.progress,
      total: st.total,
      perfect: st.perfect,
      misses: st.misses,
      delta: st.delta,
      lines: [summary, Str.t("mg.perfect", { n: st.perfect }), Str.t("mg.misses", { n: st.misses })]
    });
  }

  // One press. A hit adds progress and moves the zone. A miss costs what config says;
  // when Ordenha misses, Margarida shifts.
  function strike(st, api) {
    st.cool = C.MINI.PRESS_GAP;
    var pos = markerAt(st.t, st.speed);
    var gx = BAR_X + pos * BAR_W;
    var gy = BAR_Y - 14;

    if (pos >= st.zoneX && pos <= st.zoneX + st.zoneW) {
      var centre = st.zoneX + st.zoneW / 2;
      var perfect = Math.abs(pos - centre) <= st.zoneW * C.BAR.PERFECT_SHARE / 2;
      st.progress++;
      if (perfect) st.perfect++;
      st.flash = 0.25;
      api.feedback(gx, gy, Str.t(perfect ? "fb.perfect" : "fb.good"), "good");
      api.sound(perfect ? "perfect" : "good");
      api.sound(st.wood ? "thud" : "pop");
      st.zoneX = Math.random() * (1 - st.zoneW);   // the zone moves after each hit
      api.status(countText(st));
      if (st.progress >= st.total) concludeBar(st, api, false);
      return;
    }

    st.misses++;
    st.shake = 0.2;
    api.feedback(gx, gy, Str.t("fb.miss"), "bad");
    api.sound(st.wood ? "tick" : "milkMiss");
    var cost = (st.wood ? C.WOOD : C.MILK).MISS_AUTOESTIMA;
    if (cost) addDelta(st, "autoestima", cost);
    if (!st.wood) api.flinch();
  }

  // The implementation for Ordenha (wood = false) or Lenha (wood = true).
  function makeBar(wood) {
    var cfg = wood ? C.WOOD : C.MILK;
    return {
      title: wood ? "wood.title" : "milk.title",
      hint: wood ? "wood.hint" : "milk.hint",

      init: function (ctx, api) {
        var st = {
          wood: wood,
          total: wood ? C.WOOD.LOGS : C.MILK.STRIKES,
          left: cfg.TIME_LIMIT,
          t: 0,
          speed: speedFor(ctx.day),
          zoneW: zoneFor(ctx, wood),
          zoneX: 0,
          progress: 0,
          misses: 0,
          perfect: 0,
          cool: 0,
          flash: 0,
          shake: 0,
          shownSec: -1,
          delta: {}
        };
        st.zoneX = Math.random() * (1 - st.zoneW);
        api.status(countText(st));
        api.timer(timeText(st));
        return st;
      },

      update: function (st, dt, ctx, api) {
        st.t += dt;
        st.left -= dt;
        if (st.cool > 0) st.cool -= dt;
        if (st.flash > 0) st.flash -= dt;
        if (st.shake > 0) st.shake -= dt;

        if (st.left <= 0) {
          st.left = 0;
          api.timer(timeText(st));
          api.feedback(BAR_X + BAR_W / 2, BAR_Y - 14, Str.t("mg.timeout"), "neutral");
          concludeBar(st, api, true);
          return;
        }
        var sec = Math.ceil(st.left);
        if (sec !== st.shownSec) {
          st.shownSec = sec;
          api.timer(timeText(st));
        }
        if (Inp.wasPressed("action")) {
          Inp.consume("action");
          if (st.cool <= 0) strike(st, api);
        }
      },

      draw: function (g, st) {
        drawTrack(g, st);
        if (st.wood) drawLogs(g, st);
        else drawBucket(g, st);
      }
    };
  }

  // The bar: zone, perfect centre and marker.
  function drawTrack(g, st) {
    var ox = st.shake > 0 ? (Math.floor(st.shake * 30) % 2 ? 1 : -1) : 0;
    var x = BAR_X + ox, y = BAR_Y;
    K.rect(g, x - 3, y - 3, BAR_W + 6, BAR_H + 6, INK);
    K.rect(g, x, y, BAR_W, BAR_H, TRACK);

    var zx = x + Math.round(st.zoneX * BAR_W);
    var zw = Math.max(3, Math.round(st.zoneW * BAR_W));
    K.rect(g, zx, y, zw, BAR_H, ZONE);
    K.rect(g, zx, y, zw, 1, ZONE_EDGE);
    K.rect(g, zx, y + BAR_H - 1, zw, 1, ZONE_EDGE);
    var pw = Math.max(1, Math.round(zw * C.BAR.PERFECT_SHARE));
    K.rect(g, zx + Math.round((zw - pw) / 2), y, pw, BAR_H, GOLD);

    if (st.flash > 0) outline(g, x - 3, y - 3, BAR_W + 6, BAR_H + 6, GOLD);

    var mx = x + Math.round(markerAt(st.t, st.speed) * BAR_W);
    K.rect(g, mx - 1, y - 5, 3, BAR_H + 10, INK);
    K.rect(g, mx, y - 4, 1, BAR_H + 8, WHITE);
  }

  // The milk pail: its level rises one step per good stroke.
  function drawBucket(g, st) {
    var w = 46, h = 46, x = 217, y = 152;
    K.rect(g, x - 3, y - 3, w + 6, 3, INK);
    K.rect(g, x - 2, y - 2, w + 4, 2, METAL_D);
    K.rect(g, x, y, w, h, METAL);
    K.rect(g, x + 3, y + 3, 2, h - 6, METAL_L);
    K.rect(g, x, y + h - 1, w, 1, METAL_D);
    var level = Math.round((h - 4) * st.progress / st.total);
    if (level > 0) K.rect(g, x + 2, y + h - 2 - level, w - 4, level, MILK_WHITE);
  }

  // A row of logs: uncut logs show end grain, split ones show two halves.
  function drawLogs(g, st) {
    var gap = 34, y = 164;
    var startX = 240 - ((st.total - 1) * gap + 22) / 2;
    for (var i = 0; i < st.total; i++) {
      var x = startX + i * gap;
      if (i < st.progress) {
        K.rect(g, x, y, 9, 8, GOLD);
        K.rect(g, x + 13, y, 9, 8, GOLD);
      } else {
        K.rect(g, x, y, 22, 8, WOOD);
        K.rect(g, x, y, 22, 1, WOOD_D);
        K.ellipse(g, x + 2, y + 4, 2, 4, LOG_END);
      }
    }
  }

  register("milk", makeBar(false));
  register("wood", makeBar(true));

  S.Minigames = {
    register: register,
    start: start,
    update: update,
    draw: draw,
    isActive: function () { return session !== null; },
    activeKind: function () { return session ? session.kind : null; },
    skip: skip,
    cancel: cancel,
    // Hooks for the frame loop. Only the race uses them.
    walks: function () {
      return session !== null && session.phase === "play" &&
        !!session.impl.walks && !!session.impl.walks(session.st);
    },
    carrying: function () {
      return session !== null && session.phase === "play" &&
        !!session.impl.carrying && !!session.impl.carrying(session.st);
    },
  };
})(window.Semente);
