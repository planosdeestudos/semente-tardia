/* Semente Tardia - the farm: the beds on the campo and the work done on them.
 *
 * Each bed is a grid of plots (world_maps_fields.js, B.bed). A plot holds:
 *   ground  "raw"       unworked ground: prepare it first (Arar a terra)
 *           "prepared"  ready for a seed
 *           "stubble"   harvested: prepare it again before the next seed
 *   crop    null, or { kind, day, growth, watered }
 *           kind     "pumpkin" | "corn"
 *           day      the day it was planted
 *           growth   growth minutes. The stage (seed, sprout, growing, ripe,
 *                    over) is derived from it, so the two can never disagree.
 *           watered  watered since the last night
 *
 * Growth runs on the game clock. S.Farm.advance(minutes) runs as the day passes
 * (story.js setClock and tickClock), and S.Farm.overnight(minutes) when the day
 * ends. A watered plant grows at full speed; an unwatered one at its DRY rate,
 * which is slower for corn. Overnight growth runs at NIGHT_FACTOR. Watering
 * lasts until the night.
 *
 * Harvest: the minigame (minigames_harvest.js) reports its picks, and applyPicks
 * clears those plots to stubble. harvestAll is Bruna's help. Both return the
 * items to the inventory, and each pick returns one seed to the bag.
 *
 * The state is saved in the story save as its farm field (see serialize and load).
 * Load after world_maps_check.js, which defines the maps, and before entities.js.
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  var C = S.Config;
  var F = C.FARM;
  var W = S.World;
  var Str = S.Strings;
  var K = S.Sprites.kit;
  var TILE = C.TILE;
  var MAP_ID = "campo";
  var KINDS = ["pumpkin", "corn"];
  var SAVE_V = 1;
  var START_GROUND = { horta: "raw", roca: "prepared" };      // the horta is still wild
  var GROUND_TILE = { raw: "soil_raw", prepared: "soil", stubble: "soil_stubble" };
  var SPRITE_STATE = { seed: "seed", sprout: "sprout", growing: "green", ripe: "ripe", over: "over" };
  var WATER_DARK = "#2b4f6b", WATER_LIGHT = "#8fd3f4";

  var state = null;     // { seeds, inv, selected, today, beds: { id: [plot] } }
  var mapRef = null;    // the campo map the plots are painted on
  var byTile = null;    // tile index on that map -> plot

  // ---- Small helpers ----------------------------------------------------------

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function kindOk(kind) {
    return KINDS.indexOf(kind) >= 0;
  }

  // A whole, non-negative number from a save, or the fallback.
  function count(v, fallback) {
    return typeof v === "number" && isFinite(v) && v >= 0 ? Math.floor(v) : fallback;
  }

  function kindName(kind) {
    return Str.t("farm.kind." + kind);
  }

  function kindLow(kind) {
    return Str.t("farm.kindLow." + kind);
  }

  // ---- Stages -----------------------------------------------------------------

  function stageOf(crop) {
    var t = F.STAGES[crop.kind];
    if (crop.growth >= t.over) return "over";
    if (crop.growth >= t.mature) return "ripe";
    if (crop.growth >= t.growing) return "growing";
    if (crop.growth >= t.sprout) return "sprout";
    return "seed";
  }

  function isMature(crop) {
    var st = stageOf(crop);
    return st === "ripe" || st === "over";
  }

  // Items from an overripe plant: a share of a ripe one, growing with Colheita skill.
  function overUnits(skill) {
    var share = clamp(C.HARVEST.OVER_YIELD + C.HARVEST.OVER_PER_SKILL * (skill || 0), 0, 1);
    return Math.max(1, Math.round(F.RIPE_UNITS * share));
  }

  // ---- Building the state -----------------------------------------------------

  function freshState() {
    var m = W.load(MAP_ID);
    var beds = {};
    m.beds.forEach(function (b) {
      var list = [];
      for (var i = 0; i < b.cols * b.rows; i++) {
        list.push({
          bed: b.id, i: i,
          tx: b.tx + (i % b.cols), ty: b.ty + Math.floor(i / b.cols),
          ground: START_GROUND[b.id] || "raw",
          crop: null,
          extra: null
        });
      }
      beds[b.id] = list;
    });

    var starts = F.START_CROPS || {};
    Object.keys(starts).forEach(function (id) {
      (starts[id] || []).forEach(function (entry) {
        var p = beds[id] && beds[id][entry.i];
        if (!p || !kindOk(entry.kind)) return;
        p.ground = "prepared";
        p.crop = { kind: entry.kind, day: 0, growth: F.STAGES[entry.kind].mature, watered: false };
      });
    });

    return {
      seeds: { pumpkin: F.SEEDS_START.pumpkin, corn: F.SEEDS_START.corn },
      inv: { pumpkin: 0, corn: 0 },
      selected: "pumpkin",
      today: 0,
      beds: beds
    };
  }

  // Paints each plot's ground onto the campo map, and gives each planted plot its extra.
  function sync() {
    mapRef = W.load(MAP_ID);
    byTile = {};
    if (!state || !mapRef) return;
    mapRef.beds.forEach(function (b) {
      (state.beds[b.id] || []).forEach(function (p) {
        byTile[p.ty * mapRef.w + p.tx] = p;
        if (!p.extra) p.extra = makeExtra(p);
        paintPlot(p);
      });
    });
  }

  function paintPlot(p) {
    if (mapRef) mapRef.names[p.ty * mapRef.w + p.tx] = GROUND_TILE[p.ground];
  }

  function eachPlot(fn) {
    if (!state) return;
    Object.keys(state.beds).forEach(function (id) {
      state.beds[id].forEach(fn);
    });
  }

  // ---- Drawing ----------------------------------------------------------------

  // A planted plot, drawn by S.World.drawDepth. Its sortY is the plot's ground
  // line, so Acvi standing on the plot is drawn over the plant.
  function makeExtra(p) {
    return {
      sortY: p.ty * TILE + 11,
      draw: function (g, cam) {
        var c = p.crop;
        if (!c) return;
        var x = p.tx * TILE - Math.round(cam.x), y = p.ty * TILE - Math.round(cam.y);
        S.Sprites.draw(g, S.Sprites.crop(c.kind, SPRITE_STATE[stageOf(c)]), x, y);
        if (c.watered && !isMature(c)) {          // a small water mark in the corner
          K.dot(g, x + 14, y + 1, WATER_DARK);
          K.rect(g, x + 13, y + 2, 3, 2, WATER_LIGHT);
        }
      }
    };
  }

  // The planted plots on the campo, for S.World.drawDepth to sort with the people.
  function addExtras(list, m) {
    if (!state || !mapRef || m !== mapRef) return list;
    eachPlot(function (p) {
      if (p.crop && p.extra) list.push(p.extra);
    });
    return list;
  }

  // ---- Growth on the game clock -----------------------------------------------

  function rateOf(crop) {
    return crop.watered ? 1 : F.DRY[crop.kind];
  }

  function grow(minutes, factor) {
    eachPlot(function (p) {
      var c = p.crop;
      if (!c) return;
      var top = F.STAGES[c.kind].over;
      c.growth = Math.min(top, c.growth + minutes * factor * rateOf(c));
    });
  }

  // Daytime growth, as the clock moves on.
  function advance(minutes) {
    if (state && minutes > 0) grow(minutes, 1);
  }

  // The night: growth at NIGHT_FACTOR, then the watering is gone and the
  // count of today's harvest starts again.
  function overnight(minutes) {
    if (!state) return;
    if (minutes > 0) grow(minutes, F.NIGHT_FACTOR);
    eachPlot(function (p) {
      if (p.crop) p.crop.watered = false;
    });
    state.today = 0;
  }

  // ---- Targeting and prompts --------------------------------------------------

  function plotAt(tx, ty) {
    if (!mapRef || !byTile) return null;
    if (tx < 0 || ty < 0 || tx >= mapRef.w || ty >= mapRef.h) return null;
    return byTile[ty * mapRef.w + tx] || null;
  }

  // The plot Acvi works on: the one in front of him, else the one under his feet.
  function targetAt(m, x, y, dir, facing) {
    if (!state || m !== mapRef) return null;
    var tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    var fx = tx, fy = ty;
    if (dir === "down") fy = ty + 1;
    else if (dir === "up") fy = ty - 1;
    else fx = tx + (facing < 0 ? -1 : 1);
    return plotAt(fx, fy) || plotAt(tx, ty);
  }

  function refuse(act, msg) {
    return { act: act, text: msg, refused: msg };
  }

  // What the action key does on a plot, now. act is "prepare", "plant", "water",
  // "harvest", or null. text is the prompt line. refused is the message to show
  // when the action cannot be done (and then act names the action refused).
  function describe(p, energy) {
    if (!state) return refuse(null, "");
    var E = energy === undefined ? C.ENERGY_MAX : energy;
    var kind = state.selected;
    if (p.crop) {
      if (isMature(p.crop)) return { act: "harvest", text: Str.t("prompt.harvest"), refused: null };
      if (p.crop.watered) return refuse(null, Str.t("prompt.farm.watered"));
      if (E < F.WATER.energy) return refuse("water", Str.t("prompt.noEnergy"));
      return { act: "water", text: Str.t("prompt.farm.water"), refused: null };
    }
    if (p.ground !== "prepared") {
      if (E < F.PREPARE.energy) return refuse("prepare", Str.t("prompt.noEnergy"));
      return { act: "prepare", text: Str.t("prompt.farm.prepare"), refused: null };
    }
    if (state.seeds[kind] <= 0) {
      return refuse("plant", Str.t("prompt.farm.noSeed", { seed: kindLow(kind) }));
    }
    if (E < F.PLANT.energy) return refuse("plant", Str.t("prompt.noEnergy"));
    return { act: "plant", text: Str.t("prompt.farm.plant", { seed: kindLow(kind) }), refused: null };
  }

  // What Observar says about a plot.
  function observeText(p) {
    if (!p.crop) return Str.t("farm.obs." + p.ground);
    var c = p.crop, st = stageOf(c);
    var key = st === "ripe" || st === "over" ? "farm.obs." + st + "." + c.kind : "farm.obs." + st;
    var text = Str.t(key, { kind: kindLow(c.kind) });
    if (!isMature(c)) text += " " + Str.t(c.watered ? "farm.obs.watered" : "farm.obs.dry");
    return text;
  }

  // The plot under the player, for the HUD: its ground, or its crop and watering.
  function plotLine(p) {
    if (!p) return "";
    if (!p.crop) return Str.t("farm.ground." + p.ground);
    var parts = [kindName(p.crop.kind), Str.t("farm.stage." + stageOf(p.crop))];
    if (!isMature(p.crop)) parts.push(Str.t(p.crop.watered ? "farm.water.yes" : "farm.water.no"));
    return parts.join(" · ");
  }

  // ---- Working the plots ------------------------------------------------------

  function prepare(p) {
    if (!state || p.crop || p.ground === "prepared") return false;
    p.ground = "prepared";
    paintPlot(p);
    return true;
  }

  // Plants the selected seed on a prepared, empty plot. One seed leaves the bag.
  function plant(p, day) {
    if (!state || p.crop || p.ground !== "prepared") return false;
    var kind = state.selected;
    if (state.seeds[kind] <= 0) return false;
    state.seeds[kind] -= 1;
    p.crop = { kind: kind, day: day || 0, growth: 0, watered: false };
    return true;
  }

  function water(p) {
    if (!p.crop || p.crop.watered || isMature(p.crop)) return false;
    p.crop.watered = true;
    return true;
  }

  // The barrel: waters every unripe, dry plant in a bed. Returns how many it watered.
  function waterBed(bedId) {
    var n = 0;
    (state.beds[bedId] || []).forEach(function (p) {
      if (water(p)) n++;
    });
    return n;
  }

  // For one bed: plants still growing, how many of them are dry, and how many are mature.
  function bedCounts(bedId) {
    var c = { growing: 0, dry: 0, mature: 0 };
    (state ? state.beds[bedId] || [] : []).forEach(function (p) {
      if (!p.crop) return;
      if (isMature(p.crop)) {
        c.mature++;
        return;
      }
      c.growing++;
      if (!p.crop.watered) c.dry++;
    });
    return c;
  }

  function matureCount(bedId) {
    return bedCounts(bedId).mature;
  }

  // The 20 plots of a bed in order, for the harvest minigame: crop kind, stage and ground.
  // Stage is "empty" when nothing is planted.
  function field(bedId) {
    return (state.beds[bedId] || []).map(function (p) {
      return {
        kind: p.crop ? p.crop.kind : null,
        stage: p.crop ? stageOf(p.crop) : "empty",
        ground: p.ground
      };
    });
  }

  // Clears a picked plot to stubble and gives back its seed. The units go to the
  // inventory (zero for an unripe plant, which gives nothing).
  function clearPlot(p, units) {
    var kind = p.crop.kind;
    state.seeds[kind] += 1;
    state.inv[kind] += units;
    p.crop = null;
    p.ground = "stubble";
    paintPlot(p);
  }

  // Applies the picks of a harvest session (see minigames_harvest.js). A pick is
  // applied only when its plot still holds the crop it names. Returns the items
  // added, by kind.
  function applyPicks(bedId, picks) {
    var list = state.beds[bedId] || [];
    var got = { pumpkin: 0, corn: 0 };
    (picks || []).forEach(function (pick) {
      var p = list[pick.index];
      if (!p || !p.crop || p.crop.kind !== pick.kind) return;
      var mature = isMature(p.crop);
      var units = mature ? clamp(Math.round(pick.units || 0), 1, F.RIPE_UNITS) : 0;
      got[p.crop.kind] += units;
      if (mature) state.today += 1;
      clearPlot(p, units);
    });
    return got;
  }

  // Bruna's help: every mature plant in the bed is picked. Returns what was picked.
  function harvestAll(bedId, skill) {
    var list = state.beds[bedId] || [];
    var got = { pumpkin: 0, corn: 0 }, n = 0;
    var over = overUnits(skill);
    list.forEach(function (p) {
      if (!p.crop || !isMature(p.crop)) return;
      var units = stageOf(p.crop) === "over" ? over : F.RIPE_UNITS;
      got[p.crop.kind] += units;
      n++;
      state.today += 1;
      clearPlot(p, units);
    });
    return { count: n, units: got };
  }

  // Text for a set of items, such as "2 abóboras · 1 espiga de milho". Empty when none.
  function itemsText(units) {
    var parts = [];
    if (units.pumpkin > 0) {
      parts.push(Str.t(units.pumpkin === 1 ? "farm.item.pumpkin.one" : "farm.item.pumpkin.many", { n: units.pumpkin }));
    }
    if (units.corn > 0) {
      parts.push(Str.t(units.corn === 1 ? "farm.item.corn.one" : "farm.item.corn.many", { n: units.corn }));
    }
    return parts.join(" · ");
  }

  // ---- Seeds, stock and the HUD -----------------------------------------------

  function select(kind) {
    if (state && kindOk(kind)) state.selected = kind;
    return state ? state.selected : null;
  }

  function selected() {
    return state ? state.selected : null;
  }

  function seeds(kind) {
    return state && kindOk(kind) ? state.seeds[kind] : 0;
  }

  // The harvest in the basket, by kind.
  function stock() {
    return state ? { pumpkin: state.inv.pumpkin, corn: state.inv.corn } : { pumpkin: 0, corn: 0 };
  }

  // The number of mature plants harvested today: the Colheita mission counter.
  function harvestedToday() {
    return state ? state.today : 0;
  }

  function hudSeedLine() {
    if (!state) return "";
    return KINDS.map(function (kind, i) {
      return Str.t("farm.hud.seedSlot", {
        mark: kind === state.selected ? "» " : "  ",
        key: i + 1,
        name: kindName(kind),
        n: state.seeds[kind]
      });
    }).join("  ·  ");
  }

  // The plants ready to harvest on the campo, in both beds.
  function hudReadyLine() {
    if (!state) return "";
    var n = 0;
    Object.keys(state.beds).forEach(function (id) { n += matureCount(id); });
    return n > 0 ? Str.t("farm.hud.ready", { n: n }) : Str.t("farm.hud.readyNone");
  }

  function hudStockLine() {
    if (!state) return "";
    return Str.t("farm.hud.stock", { items: itemsText(state.inv) || Str.t("farm.hud.none") });
  }

  // ---- Saving -----------------------------------------------------------------

  function serialize() {
    if (!state) return null;
    var beds = {};
    Object.keys(state.beds).forEach(function (id) {
      beds[id] = state.beds[id].map(function (p) {
        return {
          ground: p.ground,
          crop: p.crop ? {
            kind: p.crop.kind,
            day: p.crop.day,
            growth: p.crop.growth,           // exact: a reload gives back the same plant
            stage: stageOf(p.crop),          // informational: load derives it again
            watered: p.crop.watered
          } : null
        };
      });
    });
    return {
      v: SAVE_V,
      seeds: { pumpkin: state.seeds.pumpkin, corn: state.seeds.corn },
      inv: { pumpkin: state.inv.pumpkin, corn: state.inv.corn },
      selected: state.selected,
      today: state.today,
      beds: beds
    };
  }

  function readCrop(c) {
    if (!c || !kindOk(c.kind)) return null;
    var top = F.STAGES[c.kind].over;
    var growth = Number(c.growth);
    return {
      kind: c.kind,
      day: count(c.day, 0),
      growth: isFinite(growth) ? clamp(growth, 0, top) : 0,
      watered: c.watered === true
    };
  }

  // Rebuilds the farm from a save. A save without a farm (made before the farm
  // existed) starts a new one, so old saves keep their story and get a farm.
  function restore(d) {
    var s = freshState();
    KINDS.forEach(function (k) {
      s.seeds[k] = count(d.seeds && d.seeds[k], s.seeds[k]);
      s.inv[k] = count(d.inv && d.inv[k], 0);
    });
    if (kindOk(d.selected)) s.selected = d.selected;
    s.today = count(d.today, 0);
    Object.keys(s.beds).forEach(function (id) {
      var saved = d.beds && d.beds[id];
      if (!saved || saved.length !== s.beds[id].length) return;     // keep the fresh bed
      s.beds[id].forEach(function (p, i) {
        var src = saved[i] || {};
        if (GROUND_TILE[src.ground]) p.ground = src.ground;
        p.crop = readCrop(src.crop);
        if (p.crop) p.ground = "prepared";                          // a crop needs soil
      });
    });
    return s;
  }

  function load(d) {
    if (d && typeof d === "object" && d.v === SAVE_V) {
      state = restore(d);
    } else {
      state = freshState();
    }
    sync();
  }

  function newGame() {
    state = freshState();
    sync();
  }

  S.Farm = {
    newGame: newGame,
    load: load,
    serialize: serialize,
    sync: sync,
    advance: advance,
    overnight: overnight,
    addExtras: addExtras,
    targetAt: targetAt,
    describe: describe,
    observeText: observeText,
    plotLine: plotLine,
    prepare: prepare,
    plant: plant,
    water: water,
    waterBed: waterBed,
    bedCounts: bedCounts,
    matureCount: matureCount,
    field: field,
    applyPicks: applyPicks,
    harvestAll: harvestAll,
    overUnits: overUnits,
    itemsText: itemsText,
    select: select,
    selected: selected,
    seeds: seeds,
    stock: stock,
    harvestedToday: harvestedToday,
    hudSeedLine: hudSeedLine,
    hudReadyLine: hudReadyLine,
    hudStockLine: hudStockLine,
    kindName: kindName,
    kindLow: kindLow
  };
})(window.Semente);
