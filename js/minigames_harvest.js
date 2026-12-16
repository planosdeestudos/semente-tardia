/* Semente Tardia - minigames, part 2 of 3: the harvest grid (Colheita).
 *
 * Registers "harvest" with S.Minigames (see minigames.js).
 * Load order: minigames.js, minigames_harvest.js, minigames_more.js.
 *
 * The grid is one farm bed. ctx.field holds its 5 x 4 real plots from farm.js:
 * the crop (if any) and the ground of each. Nothing here is random.
 *   maduro (ripe)       full yield: Config.FARM.RIPE_UNITS items
 *   passado (overripe)  partial yield, which grows with Colheita skill
 *   semente, broto, crescendo (seed, sprout, growing)
 *                       not ready: picking one wastes energy and Autoestima
 *                       and gives nothing
 *   empty plots         nothing planted: refused
 *
 * Moving the cursor is free. A harvest is a "pick" that takes time, one at a
 * time, shown as a bar under the plot. A pick takes 4.0 s at skill 0 and 3.4 s
 * at skill 10, and a pick cut short by the clock is lost. Every finished pick
 * clears its plot, ripe or not.
 *
 * Observar (O) makes the ripe plots wiggle for a few seconds, longer with Observação.
 *
 * The session only reports what was picked (result.picks). farm.js applies the
 * picks afterwards (story.js onHarvest), so the inventory and the mission count
 * what was really harvested.
 *
 * Result (see minigames.js): completed (every mature plant collected), timedOut,
 * quality (units / best possible), skillUp, progress and total (mature plants
 * collected / mature plants in the bed), greens (unripe picks), yieldSum,
 * units {pumpkin, corn}, picks [{index, kind, mature, units}], delta (only the
 * penalties), and the pt-BR lines.
 * The base task cost is applied by story.js. The Pressão tag shows when watched,
 * but this minigame has no timing zone for it to change.
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  var C = S.Config;
  var K = S.Sprites.kit;
  var Inp = S.Input;
  var Str = S.Strings;
  var H = C.HARVEST;
  var RIPE_UNITS = C.FARM.RIPE_UNITS;

  // ---- Tuning -----------------------------------------------------------------
  var PICK_BASE = H.PICK_SECONDS || 4;      // one harvest at skill 0
  var PICK_MAX = H.PICK_SECONDS_MAX || 3.4; // one harvest at the top skill
  var SHAKE_COOLDOWN = H.SHAKE_COOLDOWN || 6;
  var SKILL_SHARE = 0.8;                    // share of mature plants needed for a skill-up
  var PANIC_SECONDS = 10;                   // from here the clock ticks and the bar turns pink
  var COUNT = H.COLS * H.ROWS;

  // Cell states. Growing, sprout and seed all count as "green" (not ready).
  var GREEN = 0, RIPE = 1, OVER = 2, EMPTY = 3;
  var STATE_OF = { seed: GREEN, sprout: GREEN, growing: GREEN, ripe: RIPE, over: OVER, empty: EMPTY };
  var SPRITE_STATE = { seed: "seed", sprout: "sprout", growing: "green", ripe: "ripe", over: "over" };
  var GROUND_TILE = { raw: "soil_raw", prepared: "soil", stubble: "soil_stubble" };
  var BASKET_FILL = { pumpkin: "#e8782a", corn: "#f2c94c" };

  // Layout in game pixels (480 x 270). Plots are 16 px, spaced 24 px apart.
  var PLOT = 16, PITCH = 24;
  var GRID_X = 184, GRID_Y = 86;
  var BOARD = { x: 176, y: 70, w: 128, h: 116 };
  var TIME_BAR = { x: 184, y: 76, w: 112, h: 3 };
  var BASKET = { x: 210, y: 198, w: 60, h: 36 };

  // Colours. Each state also has its own shape, and its name is in the status line.
  var BOARD_FILL = "#3a2a20", BOARD_EDGE = "#120c09", BAR_BACK = "#1e1611";
  var INK = K.colors.ink, WHITE = K.colors.white, GOLD = K.colors.straw;
  var PINK = K.colors.pink, WOOD = K.colors.wood, WOOD_D = K.colors.woodDark;
  var WOOD_L = "#a0703f";

  // ---- Helpers ----------------------------------------------------------------

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  // A 1 px frame, drawn as four bars.
  function frame(g, x, y, w, h, color) {
    K.rect(g, x, y, w, 1, color);
    K.rect(g, x, y + h - 1, w, 1, color);
    K.rect(g, x, y, 1, h, color);
    K.rect(g, x + w - 1, y, 1, h, color);
  }

  // Adds a change to a result value, so several costs in one run add up.
  function bump(st, key, amount) {
    st.delta[key] = (st.delta[key] || 0) + amount;
  }

  function cellX(i) {
    return GRID_X + (i % H.COLS) * PITCH;
  }

  function cellY(i) {
    return GRID_Y + Math.floor(i / H.COLS) * PITCH;
  }

  function countOf(st, state) {
    var n = 0;
    for (var i = 0; i < COUNT; i++) {
      if (st.states[i] === state) n++;
    }
    return n;
  }

  // Seconds for one harvest: slower at skill 0, quicker at the top skill.
  function pickSeconds(skill) {
    var k = clamp(skill, 0, C.SKILL_MAX) / C.SKILL_MAX;
    return PICK_BASE + (PICK_MAX - PICK_BASE) * k;
  }

  // What the plot says: its crop stage, or its ground when nothing is planted.
  function cellLabel(st, i) {
    if (st.stages[i] === "empty") return Str.t("farm.ground." + st.grounds[i]);
    return Str.t("farm.stage." + st.stages[i]);
  }

  // Status line: how many are collected, and the plot under the cursor.
  function statusText(st) {
    var i = st.cursor;
    var where = cellLabel(st, i);
    if (st.kinds[i]) where = Str.t("farm.kind." + st.kinds[i]) + ": " + where;
    return Str.t("harvest.count", { n: st.collected, total: st.total }) + "  ·  " + where;
  }

  function timeText(st) {
    return Str.t("harvest.time", { s: Math.ceil(st.timeLeft) });
  }

  // The cursor starts on the plot the player stands at, or else on the first ripe plot.
  function startCell(st, wanted) {
    if (wanted >= 0 && wanted < COUNT) return wanted;
    for (var i = 0; i < COUNT; i++) {
      if (st.states[i] === RIPE || st.states[i] === OVER) return i;
    }
    return 0;
  }

  // ---- Flow -------------------------------------------------------------------

  function init(ctx, api) {
    var field = ctx.field || [];
    var st = {
      kinds: [], stages: [], grounds: [], states: [],
      cursor: 0, t: 0, timeLeft: H.TIME_LIMIT, shownSec: -1,
      pickSecs: pickSeconds(ctx.skill), pickCell: -1, pickLeft: 0, pickTotal: 1,
      overUnits: S.Farm.overUnits(ctx.skill),
      total: 0, collected: 0, yieldSum: 0, greens: 0, maxYield: 0,
      units: { pumpkin: 0, corn: 0 }, matureKinds: [], picks: [],
      shakeLeft: 0, shakeCool: 0, observacao: ctx.observacao,
      delta: {}, done: false
    };
    for (var i = 0; i < COUNT; i++) {
      var cell = field[i] || {};
      var stage = STATE_OF[cell.stage] !== undefined ? cell.stage : "empty";
      var state = STATE_OF[stage];
      st.stages.push(stage);
      st.kinds.push(stage === "empty" ? null : (cell.kind === "corn" ? "corn" : "pumpkin"));
      st.grounds.push(GROUND_TILE[cell.ground] ? cell.ground : "prepared");
      st.states.push(state);
      if (state === RIPE || state === OVER) st.total++;
    }
    st.maxYield = st.total * RIPE_UNITS;
    st.cursor = startCell(st, ctx.cursor);
    api.status(statusText(st));
    api.timer(timeText(st));
    return st;
  }

  function update(st, dt, ctx, api) {
    if (st.total === 0) {                   // nothing ready: story.js checks this first
      conclude(st, api, false);
      return;
    }
    st.t += dt;
    st.timeLeft -= dt;
    if (st.shakeLeft > 0) st.shakeLeft -= dt;
    if (st.shakeCool > 0) st.shakeCool -= dt;

    // The clock is up. A pick still in progress is lost.
    if (st.timeLeft <= 0) {
      st.timeLeft = 0;
      api.timer(timeText(st));
      api.feedback(BOARD.x + BOARD.w / 2, BOARD.y + 4, Str.t("harvest.timeUp"), "bad");
      conclude(st, api, true);
      return;
    }

    var sec = Math.ceil(st.timeLeft);
    if (sec !== st.shownSec) {
      st.shownSec = sec;
      api.timer(timeText(st));
      if (sec <= PANIC_SECONDS) api.sound("tick");
    }

    // A pick in progress finishes here, even while the cursor moves on.
    if (st.pickCell >= 0) {
      st.pickLeft -= dt;
      if (st.pickLeft <= 0) {
        resolvePick(st, api);
        if (st.done) return;
      }
    }

    var nav = Inp.nav();
    if (nav.x !== 0 || nav.y !== 0) moveCursor(st, nav, api);

    if (Inp.wasPressed("action")) {
      Inp.consume("action");
      startPick(st, api);
    }
    if (Inp.wasPressed("observe")) {
      Inp.consume("observe");
      observe(st, api);
    }
  }

  // One press moves one plot. A diagonal press moves sideways first.
  function moveCursor(st, nav, api) {
    var col = st.cursor % H.COLS;
    var row = Math.floor(st.cursor / H.COLS);
    var dx = nav.x;
    var dy = nav.x !== 0 ? 0 : nav.y;
    var next = clamp(row + dy, 0, H.ROWS - 1) * H.COLS + clamp(col + dx, 0, H.COLS - 1);
    if (next === st.cursor) return;
    st.cursor = next;
    api.sound("move");
    api.status(statusText(st));
  }

  // Starts a pick on the plot under the cursor. Empty plots are refused at once,
  // and a second pick waits for the first to finish.
  function startPick(st, api) {
    if (st.pickCell >= 0) return;
    var i = st.cursor;
    if (st.states[i] === EMPTY) {
      api.feedback(cellX(i) + PLOT / 2, cellY(i) - 4, Str.t("harvest.empty"), "neutral");
      return;
    }
    st.pickCell = i;
    st.pickTotal = st.pickSecs;
    st.pickLeft = st.pickSecs;
  }

  // The pick is done. The plot is cleared. Ripe and overripe plants are collected;
  // an unripe one is wasted.
  function resolvePick(st, api) {
    var i = st.pickCell;
    var state = st.states[i];
    var kind = st.kinds[i];
    var x = cellX(i) + PLOT / 2, y = cellY(i) - 4;
    st.pickCell = -1;
    st.pickLeft = 0;

    st.kinds[i] = null;
    st.stages[i] = "empty";
    st.grounds[i] = "stubble";
    st.states[i] = EMPTY;

    if (state === GREEN) {
      st.greens++;
      st.picks.push({ index: i, kind: kind, mature: false, units: 0 });
      bump(st, "energy", -H.GREEN_ENERGY);
      bump(st, "autoestima", H.GREEN_AUTOESTIMA);
      api.feedback(x, y, Str.t("fb.green"), "bad");
      api.sound("tick");
      api.status(statusText(st));
      return;
    }

    var units = state === OVER ? st.overUnits : RIPE_UNITS;
    st.collected++;
    st.yieldSum += units;
    st.units[kind] += units;
    st.matureKinds.push(kind);
    st.picks.push({ index: i, kind: kind, mature: true, units: units });
    if (state === OVER) {
      api.feedback(x, y, Str.t("harvest.overUnits", { n: units }), "neutral");
    } else {
      api.feedback(x, y, Str.t("fb.ripe"), "good");
    }
    api.sound("rustle");
    api.status(statusText(st));
    if (st.collected >= st.total) conclude(st, api, false);
  }

  // Observar: the ripe plots wiggle for a while, longer with Observação.
  function observe(st, api) {
    if (st.shakeCool > 0) return;
    if (countOf(st, RIPE) === 0) return;
    st.shakeLeft = H.SHAKE_SECONDS + H.SHAKE_PER_OBS * st.observacao;
    st.shakeCool = SHAKE_COOLDOWN;
    api.feedback(BOARD.x + BOARD.w / 2, BOARD.y + 4, Str.t("harvest.shake"), "neutral");
    api.sound("move");
  }

  // Ends the minigame and reports the result. timedOut: the clock ran out first.
  function conclude(st, api, timedOut) {
    st.done = true;
    var completed = !timedOut && st.total > 0 && st.collected >= st.total;
    var quality = st.maxYield > 0 ? clamp(st.yieldSum / st.maxYield, 0, 1) : 0;
    var skillUp = st.total > 0 && st.collected >= Math.ceil(st.total * SKILL_SHARE) && st.greens === 0;

    var lines = [];
    if (st.total === 0) {
      lines.push(Str.t("harvest.nothing"));
    } else {
      lines.push(Str.t("harvest.result", { good: st.collected, total: st.total }));
    }
    if (st.greens > 0) lines.push(Str.t("harvest.greens", { n: st.greens }));
    var items = S.Farm.itemsText(st.units);
    if (items) lines.push(Str.t("farm.harvested", { items: items }));
    if (completed) {
      lines.push(Str.t("harvest.mine", { s: Math.round(H.TIME_LIMIT - st.timeLeft) }));
      lines.push(Str.t("harvest.compare"));
    } else if (st.total > 0) {
      lines.push(Str.t("harvest.compareLate"));
    }

    api.finish({
      completed: completed,
      timedOut: timedOut,
      quality: quality,
      skillUp: skillUp,
      progress: st.collected,
      total: st.total,
      greens: st.greens,
      yieldSum: st.yieldSum,
      units: { pumpkin: st.units.pumpkin, corn: st.units.corn },
      picks: st.picks,
      delta: st.delta,
      lines: lines
    });
  }

  // ---- Drawing ----------------------------------------------------------------

  function draw(g, st) {
    K.rect(g, BOARD.x, BOARD.y, BOARD.w, BOARD.h, BOARD_FILL);
    frame(g, BOARD.x, BOARD.y, BOARD.w, BOARD.h, BOARD_EDGE);
    drawTimeBar(g, st);
    drawField(g, st);
    drawPick(g, st);
    drawCursor(g, st);
    drawBasket(g, st);
  }

  // Time left, as a bar along the top of the board. It turns pink near the end.
  function drawTimeBar(g, st) {
    var b = TIME_BAR;
    var w = Math.round(b.w * clamp(st.timeLeft / H.TIME_LIMIT, 0, 1));
    K.rect(g, b.x - 1, b.y - 1, b.w + 2, b.h + 2, INK);
    K.rect(g, b.x, b.y, b.w, b.h, BAR_BACK);
    if (w > 0) K.rect(g, b.x, b.y, w, b.h, st.timeLeft <= PANIC_SECONDS ? PINK : GOLD);
  }

  // Each plot: its real ground, with the crop planted there. Ripe crops wiggle
  // by a pixel while Observar is active.
  function drawField(g, st) {
    var shaking = st.shakeLeft > 0;
    var side = (Math.floor(st.t * 12) & 1) ? 1 : -1;
    for (var i = 0; i < COUNT; i++) {
      var x = cellX(i), y = cellY(i);
      S.Sprites.draw(g, S.Sprites.tile(GROUND_TILE[st.grounds[i]]), x, y);
      if (st.kinds[i]) {
        var dx = (shaking && st.states[i] === RIPE) ? side : 0;
        S.Sprites.draw(g, S.Sprites.crop(st.kinds[i], SPRITE_STATE[st.stages[i]]), x + dx, y);
      }
    }
  }

  // The bar under the plot being picked. It fills while the pick runs.
  function drawPick(g, st) {
    if (st.pickCell < 0) return;
    var x = cellX(st.pickCell), y = cellY(st.pickCell) + PLOT + 4;
    var share = clamp(1 - st.pickLeft / st.pickTotal, 0, 1);
    K.rect(g, x - 1, y - 1, PLOT + 2, 4, INK);
    K.rect(g, x, y, PLOT, 2, BAR_BACK);
    var w = Math.round(PLOT * share);
    if (w > 0) K.rect(g, x, y, w, 2, GOLD);
  }

  // The cursor: a double frame that pulses between gold and white.
  function drawCursor(g, st) {
    var x = cellX(st.cursor) - 2, y = cellY(st.cursor) - 2;
    var color = (Math.floor(st.t * 3) & 1) ? WHITE : GOLD;
    frame(g, x - 1, y - 1, PLOT + 6, PLOT + 6, INK);
    frame(g, x, y, PLOT + 4, PLOT + 4, color);
  }

  // The basket gets one layer per mature plant collected, in the colour of its crop.
  function drawBasket(g, st) {
    var b = BASKET;
    K.rect(g, b.x - 2, b.y - 3, b.w + 4, 3, WOOD_L);      // rim
    K.rect(g, b.x, b.y, b.w, b.h, WOOD);
    for (var x = b.x + 10; x < b.x + b.w; x += 10) {      // slats
      K.rect(g, x, b.y, 1, b.h, WOOD_D);
    }
    var inner = b.h - 6, bottom = b.y + b.h - 3;
    var per = st.total > 0 ? inner / st.total : 0;
    for (var k = 0; k < st.matureKinds.length; k++) {
      var lo = Math.round(per * k), hi = Math.round(per * (k + 1));
      if (hi > lo) K.rect(g, b.x + 3, bottom - hi, b.w - 6, hi - lo, BASKET_FILL[st.matureKinds[k]]);
    }
    frame(g, b.x, b.y, b.w, b.h, INK);
  }

  S.Minigames.register("harvest", {
    title: "harvest.title",
    hint: "harvest.hint",
    init: init,
    update: update,
    draw: draw
  });
})(window.Semente);
