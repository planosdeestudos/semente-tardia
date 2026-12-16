/* Semente Tardia - the world engine: tiles, collisions, doors, points of
 * interest, camera and drawing. The six map layouts are in world_maps.js.
 *
 * Coordinates
 *   Tile (tx, ty): a 16 px square, counted from the map's top-left corner.
 *   Pixel (x, y): a world position. A body's position is its FEET: x is the
 *   centre, y the bottom of its collision box (8 px wide, 4 px tall).
 *   Standing spot of a tile: (tx*16+8, ty*16+12).
 *   Prop anchor in a tile:   (tx*16+8, ty*16+16), the bottom centre of the tile.
 *
 * Maps
 *   S.World.define(id, spec, build) registers a map. build(map, B) paints it.
 *   S.World.load(id) builds a map once and caches it.
 *   Map fields: indoor, nameKey, props, exits, points, anchors, spawns, rooms, beds, race.
 *   A bed is a grid of soil plots (B.bed). farm.js plants them and sets their ground.
 *
 * Exits
 *   mode "door": taken with the action key, within INTERACT_RANGE.
 *   mode "walk": taken when the feet step onto one of its tiles.
 *   S.World.enter(exit) returns { map, x, y } for the arrival point.
 *
 * Points
 *   S.World.nearest(map, x, y, "act")     a point with an action, or a door
 *   S.World.nearest(map, x, y, "observe") a point with an observe key (Observar)
 *   Actions used by the maps: talkCida, sleep, diary, feed, harvest, water,
 *   fence, wood, milk, care, race, rest. Nuvem's pen observes "observe.nuvem.ok"
 *   as a base: story.js picks the ok / noFood / advanced line.
 *
 * Drawing
 *   drawGround(g, map, cam, time) paints the background and tiles.
 *   drawDepth(g, map, cam, extras) paints props and extras in depth order.
 *   Extras are objects with sortY and draw(g, cam). They are sorted in place.
 *
 * Load after sprites.js, which provides S.Sprites.tile, .prop, .draw and .kit.
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  var C = S.Config;
  var K = S.Sprites.kit;
  var TILE = C.TILE;
  var VIEW_W = C.VIEW_W, VIEW_H = C.VIEW_H;
  var HALF_W = 4, BOX_H = 4;                    // collision box at the feet
  var INDOOR_BG = "#2a1f1a", OUTDOOR_BG = "#6a9b3c";

  // ---- Tile legend: letter -> ground tile and rules ---------------------------
  // Overlays are drawn on top of the ground. A fence overlay joins its neighbours (fenceMask).
  var LEGEND = {
    g: { ground: "grass" },
    p: { ground: "path" },
    s: { ground: "soil" },
    m: { ground: "mud", speed: C.MUD_FACTOR },
    w: { ground: "water", solid: true },
    x: { ground: "grass", solid: true, overlay: "fence" },
    y: { ground: "floor_straw", solid: true, overlay: "fence" },
    f: { ground: "floor_wood" },
    t: { ground: "floor_tile" },
    r: { ground: "floor_rug" },
    z: { ground: "floor_straw" },
    W: { ground: "wall_plaster", solid: true },
    B: { ground: "wall_barn", solid: true },
    d: { ground: "door" },
    D: { ground: "door_barn" }
  };

  // ---- Extra props (the rest come from sprites.js) ----------------------------
  var LOG = "#a0703f", LOG_D = "#6b4a2b", LOG_L = "#c08a55", LOG_END = "#e6c08a";
  var METAL = "#9aa3a8", ROOF = "#a85a3a", ROOF_D = "#7c3f27";
  var WATER = "#3e7fa8", WATER_L = "#8fd3f4", CREAM = "#f5efe0", RED = "#c4352b";
  var SHADOW = "rgba(0,0,0,0.2)";

  function woodpileSprite() {
    var c = K.canvas(26, 18, 13, 17), g = c.getContext("2d");
    K.ellipse(g, 13, 17, 12, 1, SHADOW);
    for (var row = 0; row < 3; row++) {          // pyramid: 4, 3, then 2 logs
      var y = 13 - row * 4, off = row % 2 ? 3 : 0;
      for (var i = 0; i < 4 - row; i++) {
        var x = 2 + off + i * 6;
        K.rect(g, x, y, 6, 4, LOG);
        K.rect(g, x, y, 6, 1, LOG_L);
        K.rect(g, x, y + 3, 6, 1, LOG_D);
        K.ellipse(g, x + 1, y + 2, 1, 2, LOG_END);   // end grain
      }
    }
    return c;
  }

  function stumpSprite() {
    var c = K.canvas(14, 12, 7, 11), g = c.getContext("2d");
    K.ellipse(g, 7, 11, 6, 1, SHADOW);
    K.rect(g, 2, 5, 10, 6, LOG);
    K.rect(g, 2, 9, 10, 1, LOG_D);
    K.ellipse(g, 7, 5, 5, 3, LOG_END);           // top face
    K.ellipse(g, 7, 5, 2, 1, LOG);               // growth ring
    K.rect(g, 10, 0, 1, 5, LOG_D);               // axe handle
    K.rect(g, 8, 0, 3, 2, METAL);                // axe head
    return c;
  }

  function barrelSprite() {
    var c = K.canvas(12, 16, 6, 15), g = c.getContext("2d");
    K.ellipse(g, 6, 15, 5, 1, SHADOW);
    K.rect(g, 1, 3, 10, 12, LOG);
    K.rect(g, 1, 3, 10, 1, LOG_L);
    K.rect(g, 3, 4, 1, 11, LOG_D);
    K.rect(g, 7, 4, 1, 11, LOG_D);
    K.rect(g, 1, 6, 10, 1, METAL);               // hoops
    K.rect(g, 1, 12, 10, 1, METAL);
    K.ellipse(g, 6, 3, 5, 2, WATER);             // water in the open top
    K.dot(g, 4, 3, WATER_L);
    return c;
  }

  function pontoSprite() {                       // bus shelter
    var c = K.canvas(26, 26, 13, 25), g = c.getContext("2d");
    K.ellipse(g, 13, 25, 12, 1, SHADOW);
    K.rect(g, 0, 0, 26, 6, ROOF);
    K.rect(g, 0, 5, 26, 1, ROOF_D);
    K.rect(g, 4, 8, 18, 10, LOG);                // back boards
    K.rect(g, 4, 13, 18, 1, LOG_D);
    K.rect(g, 2, 6, 2, 19, LOG_D);               // posts
    K.rect(g, 22, 6, 2, 19, LOG_D);
    K.rect(g, 5, 18, 16, 2, LOG_L);              // bench
    K.rect(g, 5, 20, 16, 1, LOG_D);
    K.rect(g, 9, 9, 8, 3, CREAM);                // notice board
    return c;
  }

  function signSprite() {
    var c = K.canvas(14, 20, 7, 19), g = c.getContext("2d");
    K.ellipse(g, 7, 19, 4, 1, SHADOW);
    K.rect(g, 6, 9, 2, 10, LOG_D);               // post
    K.rect(g, 1, 2, 12, 8, LOG_L);               // board
    K.rect(g, 2, 3, 10, 6, CREAM);               // painted panel
    K.rect(g, 3, 5, 8, 1, RED);
    return c;
  }

  var EXTRA = {
    woodpile: woodpileSprite, stump: stumpSprite, barrel: barrelSprite,
    ponto: pontoSprite, sign: signSprite
  };
  var extraCache = {};

  function propImage(name) {
    if (!extraCache[name] && EXTRA[name]) extraCache[name] = EXTRA[name]();
    return extraCache[name] || S.Sprites.prop(name);
  }

  // ---- Builder helpers (passed to each map's build function as B) -------------

  // Standing spot (feet) in a tile, and the bottom centre of a tile for props.
  function standAt(tx, ty) { return { x: tx * TILE + 8, y: ty * TILE + 12 }; }
  function baseAt(tx, ty) { return { x: tx * TILE + 8, y: ty * TILE + 16 }; }

  function put(m, code, x, y) {
    if (x >= 0 && y >= 0 && x < m.w && y < m.h) m.code[y * m.w + x] = code;
  }

  function fill(m, code, x, y, w, h) {
    for (var j = y; j < y + h; j++) for (var i = x; i < x + w; i++) put(m, code, i, j);
  }

  // Inclusive ends.
  function hline(m, code, x1, x2, y) {
    for (var i = x1; i <= x2; i++) put(m, code, i, y);
  }

  function vline(m, code, x, y1, y2) {
    for (var j = y1; j <= y2; j++) put(m, code, x, j);
  }

  function line(m, code, x0, y0, x1, y1) {
    var n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (var s = 0; s <= n; s++) {
      var t = n ? s / n : 0;
      put(m, code, Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t));
    }
  }

  function ellipse(m, code, cx, cy, rx, ry) {
    for (var j = cy - ry; j <= cy + ry; j++) {
      for (var i = cx - rx; i <= cx + rx; i++) {
        var dx = (i - cx) / rx, dy = (j - cy) / ry;
        if (dx * dx + dy * dy <= 1) put(m, code, i, j);
      }
    }
  }

  // Marks tiles as solid without changing how they look (furniture, buildings).
  function block(m, x, y, w, h) {
    for (var j = y; j < y + h; j++) {
      for (var i = x; i < x + w; i++) {
        if (i >= 0 && j >= 0 && i < m.w && j < m.h) m.blocked[j * m.w + i] = 1;
      }
    }
  }

  var B = {
    put: put,
    fill: fill,
    hline: hline,
    vline: vline,
    line: line,
    ellipse: ellipse,
    block: block,

    prop: function (m, name, tx, ty) {
      var p = baseAt(tx, ty);
      m.props.push({ name: name, x: p.x, y: p.y });
    },

    // o: { action, prompt, observe } - every field is optional.
    point: function (m, id, tx, ty, o) {
      var p = standAt(tx, ty);
      m.points.push({
        id: id, x: p.x, y: p.y,
        action: o.action || null, prompt: o.prompt || null, observe: o.observe || null
      });
    },

    // o: { tx, ty, w, h, mode ("door" | "walk"), to, spawn, prompt }
    exit: function (m, o) {
      var p = standAt(o.tx, o.ty);
      m.exits.push({
        id: "exit:" + o.to, mode: o.mode, to: o.to, spawn: o.spawn,
        prompt: o.prompt || null, action: "exit",
        tx: o.tx, ty: o.ty, tw: o.w || 1, th: o.h || 1,
        x: p.x, y: p.y
      });
    },

    spawn: function (m, name, tx, ty) { m.spawns[name] = standAt(tx, ty); },
    anchor: function (m, name, tx, ty) { m.anchors[name] = standAt(tx, ty); },

    room: function (m, key, tx, ty, w, h) {
      m.rooms.push({ key: key, tx: tx, ty: ty, tw: w, th: h });
    },

    // A farm bed: a cols x rows grid of soil plots. id names it for farm.js.
    bed: function (m, id, tx, ty, cols, rows) {
      m.beds.push({ id: id, tx: tx, ty: ty, cols: cols, rows: rows });
      fill(m, "s", tx, ty, cols, rows);
    },

    // start and goal are { tx, ty }; shortcut is { tx, ty, tw, th }.
    race: function (m, start, goal, shortcut) {
      m.race = {
        start: standAt(start.tx, start.ty),
        goal: standAt(goal.tx, goal.ty),
        shortcut: shortcut
      };
    }
  };

  // ---- Registry and building ----------------------------------------------------

  var SPECS = {};
  var cache = {};

  function define(id, spec, build) {
    SPECS[id] = { spec: spec, build: build };
  }

  function create(id, spec) {
    var n = spec.w * spec.h;
    var m = {
      id: id, w: spec.w, h: spec.h, indoor: !!spec.indoor, nameKey: spec.name,
      bg: spec.indoor ? INDOOR_BG : OUTDOOR_BG,
      code: new Array(n),
      blocked: new Uint8Array(n),
      solid: new Uint8Array(n),
      speed: new Float32Array(n),
      names: new Array(n),
      overlay: new Array(n),
      props: [], exits: [], points: [], anchors: {}, spawns: {}, rooms: [], beds: [], race: null
    };
    for (var i = 0; i < n; i++) m.code[i] = spec.base;
    return m;
  }

  // Some grass and wood tiles get a second look, chosen by position.
  function looks(ground, x, y) {
    var h = ((x * 73856093) ^ (y * 19349663)) >>> 0;
    if (ground === "grass") return h % 3 === 0 ? "grass2" : "grass";
    if (ground === "floor_wood") return h % 2 === 0 ? "floor_wood2" : "floor_wood";
    return ground;
  }

  // Turns the painted letters into drawable names, collision and speed.
  function finish(m) {
    for (var y = 0; y < m.h; y++) {
      for (var x = 0; x < m.w; x++) {
        var i = y * m.w + x;
        var def = LEGEND[m.code[i]] || LEGEND.g;
        m.names[i] = looks(def.ground, x, y);
        m.overlay[i] = def.overlay || null;
        m.solid[i] = (def.solid || m.blocked[i]) ? 1 : 0;
        m.speed[i] = def.speed || 1;
      }
    }
    m.props.sort(function (a, b) { return a.y - b.y; });
  }

  function load(id) {
    if (!cache[id]) {
      var def = SPECS[id];
      if (!def) return null;
      var m = create(id, def.spec);
      def.build(m, B);
      finish(m);
      cache[id] = m;
    }
    return cache[id];
  }

  // ---- Collisions and movement --------------------------------------------------

  function solidTile(m, tx, ty) {
    if (tx < 0 || ty < 0 || tx >= m.w || ty >= m.h) return true;   // outside is solid
    return m.solid[ty * m.w + tx] === 1;
  }

  // True when the feet box at (x, y) overlaps a solid tile.
  function blockedAt(m, x, y) {
    var x0 = Math.floor((x - HALF_W) / TILE), x1 = Math.floor((x + HALF_W - 0.001) / TILE);
    var y0 = Math.floor((y - BOX_H) / TILE), y1 = Math.floor((y - 0.001) / TILE);
    for (var ty = y0; ty <= y1; ty++) {
      for (var tx = x0; tx <= x1; tx++) {
        if (solidTile(m, tx, ty)) return true;
      }
    }
    return false;
  }

  // Moves a body (x, y = feet) by (dx, dy) in sub-pixel steps. Each axis is
  // tested alone, so a body slides along a wall instead of sticking to it.
  function move(m, body, dx, dy) {
    var steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)));
    if (steps < 1) return body;
    var sx = dx / steps, sy = dy / steps;
    for (var i = 0; i < steps; i++) {
      if (!blockedAt(m, body.x + sx, body.y)) body.x += sx;
      if (!blockedAt(m, body.x, body.y + sy)) body.y += sy;
    }
    return body;
  }

  // Walking speed multiplier under (x, y): 0.6 on mud, 1 elsewhere.
  function speedAt(m, x, y) {
    var tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    if (tx < 0 || ty < 0 || tx >= m.w || ty >= m.h) return 1;
    return m.speed[ty * m.w + tx];
  }

  // ---- Doors, points and places -------------------------------------------------

  function inTiles(tx, ty, r) {
    return tx >= r.tx && tx < r.tx + r.tw && ty >= r.ty && ty < r.ty + r.th;
  }

  // The walk exit under the feet, or null.
  function exitAt(m, x, y) {
    var tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    for (var i = 0; i < m.exits.length; i++) {
      var e = m.exits[i];
      if (e.mode === "walk" && inTiles(tx, ty, e)) return e;
    }
    return null;
  }

  // Nearest thing in reach. mode "act": points with an action and door exits.
  // mode "observe": points with an observe key, within OBSERVE_RANGE.
  function nearest(m, x, y, mode) {
    var observe = mode === "observe";
    var range = observe ? C.OBSERVE_RANGE : C.INTERACT_RANGE;
    var best = null, bestD = range * range;
    var i, o, dx, dy, d;
    for (i = 0; i < m.points.length; i++) {
      o = m.points[i];
      if (observe ? !o.observe : !o.action) continue;
      dx = o.x - x; dy = o.y - y; d = dx * dx + dy * dy;
      if (d <= bestD) { best = o; bestD = d; }
    }
    if (!observe) {
      for (i = 0; i < m.exits.length; i++) {
        o = m.exits[i];
        if (o.mode !== "door") continue;
        dx = o.x - x; dy = o.y - y; d = dx * dx + dy * dy;
        if (d <= bestD) { best = o; bestD = d; }
      }
    }
    return best;
  }

  function spawnOf(m, name) {
    var p = m.spawns[name] || m.spawns[Object.keys(m.spawns)[0]];
    return { x: p.x, y: p.y };
  }

  // Target map and arrival point for an exit.
  function enter(exit) {
    var m = load(exit.to);
    var p = spawnOf(m, exit.spawn);
    return { map: m, x: p.x, y: p.y };
  }

  function anchorOf(m, name) {
    var p = m.anchors[name];
    return p ? { x: p.x, y: p.y } : null;
  }

  function pointOf(m, id) {
    for (var i = 0; i < m.points.length; i++) {
      if (m.points[i].id === id) return m.points[i];
    }
    return null;
  }

  // Room key under (x, y), or the map's own name key when no room matches.
  function roomAt(m, x, y) {
    var tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    for (var i = 0; i < m.rooms.length; i++) {
      if (inTiles(tx, ty, m.rooms[i])) return m.rooms[i].key;
    }
    return m.nameKey;
  }

  // True when (x, y) lies in a tile zone, such as map.race.shortcut.
  function inZone(zone, x, y) {
    return inTiles(Math.floor(x / TILE), Math.floor(y / TILE), zone);
  }

  // ---- Camera -------------------------------------------------------------------

  // Keeps the camera inside the map. A map smaller than the view is centred.
  function clampCamera(m, cam) {
    var mw = m.w * TILE, mh = m.h * TILE;
    cam.x = mw <= VIEW_W ? -(VIEW_W - mw) / 2 : Math.max(0, Math.min(mw - VIEW_W, cam.x));
    cam.y = mh <= VIEW_H ? -(VIEW_H - mh) / 2 : Math.max(0, Math.min(mh - VIEW_H, cam.y));
    return cam;
  }

  // Moves the camera toward (x, y) smoothly. snap = true jumps there at once.
  function follow(m, cam, x, y, dt, snap) {
    var tx = x - VIEW_W / 2, ty = y - VIEW_H / 2;
    if (snap) {
      cam.x = tx;
      cam.y = ty;
    } else {
      var k = 1 - Math.exp(-C.CAMERA_LERP * dt);
      cam.x += (tx - cam.x) * k;
      cam.y += (ty - cam.y) * k;
    }
    return clampCamera(m, cam);
  }

  // ---- Drawing ------------------------------------------------------------------

  // Which sides of a fence tile hold another fence tile, as the bits that
  // S.Sprites.fence takes: 1 north, 2 east, 4 south, 8 west. Off the map is open.
  function fenceMask(m, tx, ty) {
    var i = ty * m.w + tx, mask = 0;
    if (ty > 0 && m.overlay[i - m.w] === "fence") mask |= 1;
    if (tx < m.w - 1 && m.overlay[i + 1] === "fence") mask |= 2;
    if (ty < m.h - 1 && m.overlay[i + m.w] === "fence") mask |= 4;
    if (tx > 0 && m.overlay[i - 1] === "fence") mask |= 8;
    return mask;
  }

  // Background and tiles, with fence overlays. Only tiles on screen are drawn.
  function drawGround(g, m, cam, time) {
    var ox = Math.round(cam.x), oy = Math.round(cam.y);
    g.fillStyle = m.bg;
    g.fillRect(0, 0, VIEW_W, VIEW_H);

    var tx0 = Math.max(0, Math.floor(ox / TILE)), ty0 = Math.max(0, Math.floor(oy / TILE));
    var tx1 = Math.min(m.w - 1, Math.floor((ox + VIEW_W - 1) / TILE));
    var ty1 = Math.min(m.h - 1, Math.floor((oy + VIEW_H - 1) / TILE));
    var wave = Math.floor(time * 2) % 2 ? "water1" : "water0";

    for (var ty = ty0; ty <= ty1; ty++) {
      for (var tx = tx0; tx <= tx1; tx++) {
        var i = ty * m.w + tx;
        var px = tx * TILE - ox, py = ty * TILE - oy;
        var name = m.names[i] === "water" ? wave : m.names[i];
        S.Sprites.draw(g, S.Sprites.tile(name), px, py);
        if (m.overlay[i] === "fence") S.Sprites.draw(g, S.Sprites.fence(fenceMask(m, tx, ty)), px, py);
        else if (m.overlay[i]) S.Sprites.draw(g, S.Sprites.tile(m.overlay[i]), px, py);
      }
    }
  }

  function drawProp(g, rec, cam) {
    S.Sprites.draw(g, propImage(rec.name), rec.x - Math.round(cam.x), rec.y - Math.round(cam.y));
  }

  // Props and extras in depth order. An extra needs sortY and draw(g, cam).
  function drawDepth(g, m, cam, extras) {
    var list = extras || [], i, j, v;
    for (i = 1; i < list.length; i++) {          // insertion sort: lists are short
      v = list[i];
      j = i - 1;
      while (j >= 0 && list[j].sortY > v.sortY) {
        list[j + 1] = list[j];
        j--;
      }
      list[j + 1] = v;
    }

    var props = m.props, p = 0, e = 0;
    while (p < props.length || e < list.length) {
      if (e >= list.length || (p < props.length && props[p].y <= list[e].sortY)) {
        drawProp(g, props[p], cam);
        p++;
      } else {
        list[e].draw(g, cam);
        e++;
      }
    }
  }

  S.World = {
    ids: ["casa", "patio", "celeiro", "campo", "acude", "estrada"],
    define: define,
    load: load,
    enter: enter,
    spawn: spawnOf,
    anchor: anchorOf,
    point: pointOf,
    nearest: nearest,
    exitAt: exitAt,
    roomAt: roomAt,
    inZone: inZone,
    blocked: blockedAt,
    move: move,
    speedAt: speedAt,
    clampCamera: clampCamera,
    follow: follow,
    drawGround: drawGround,
    drawDepth: drawDepth,
    propImage: propImage,
    B: B,
    HITBOX: { halfWidth: HALF_W, height: BOX_H }
  };
})(window.Semente);
