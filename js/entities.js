/* Semente Tardia - the living things on the farm, part 1 of 2.
 *
 * This file holds the building blocks: the family's daily schedules, the actor
 * records, drawing, pathfinding, walking and idle wandering.
 * js/entities_update.js (part 2) runs the frame loop, Bolota, speech and thought
 * bubbles, and exposes the public API as S.Entities.
 *
 * Load order: ... world_maps_check.js, entities.js, entities_update.js, dialogue.js
 *
 * Positions are feet positions (see world.js): x is the centre, y the bottom.
 * Actors are drawn with S.Sprites.person / animal and placed in depth order by
 * S.World.drawDepth through each actor's "extra" record.
 *
 * Actor fields
 *   kind     "person" (Acvi and the family) or "animal" (Bolota, cow, lamb, hens)
 *   dir      "down" | "up" | "side". Side view faces right; facing -1 flips it.
 *   frame    0-3. People: a walk cycle, or frames 0 and 2 while standing.
 *   pose     animals: "walk" | "idle" | "lie" | "shift" | "peck" | "happy" | "sleep"
 *   posture  people: "slump" | "neutral" | "tall"
 *   extra    { sortY, draw(g, cam) }, read by S.World.drawDepth
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  var C = S.Config;
  var W = S.World;
  var TILE = C.TILE;

  // ---- Tuning -------------------------------------------------------------------
  var NPC_SPEED = C.WALK_SPEED * 0.9;   // the family walks a little slower than Acvi
  var WALK_FPS = 8;                     // walk cycle, frames per second
  var IDLE_FPS = 1.2;                   // breathing cycle, frames per second
  var DX = [1, -1, 0, 0];               // four-way steps for the path search
  var DY = [0, 0, 1, -1];

  // Nuvem's pen interior, in feet positions (barn tiles x 16..20, y 6..9).
  var PEN = {
    minX: 16 * TILE + 4, maxX: 21 * TILE - 4,
    minY: 6 * TILE + 8, maxY: 10 * TILE - 4
  };

  // Idle wandering. speed: px/s. radius: px around home. Times are in seconds.
  // fps and walkFps (animals only): frames per second when idle and when walking.
  var WANDER = {
    family:    { speed: 12, radius: 6,  idleMin: 4, idleMax: 9, maxWalk: 2.5, box: null },
    margarida: { speed: 10, radius: 9,  idleMin: 4, idleMax: 9, maxWalk: 2.5, box: null, fps: 1.2, walkFps: 4 },
    nuvem:     { speed: 13, radius: 14, idleMin: 2, idleMax: 6, maxWalk: 2.2, box: PEN,  fps: 1.2, walkFps: 7 },
    hen:       { speed: 20, radius: 20, idleMin: 1, idleMax: 4, maxWalk: 2.0, box: null, fps: 1.5, walkFps: 9 }
  };

  var NPC_IDS = ["pai", "mae", "rafael", "bruna", "tiago", "nonato"];

  // Where each animal lives. kind picks its WANDER entry.
  var ANIMAL_HOMES = [
    { id: "margarida",    map: "celeiro", anchor: "margarida", kind: "margarida" },
    { id: "nuvem",        map: "celeiro", anchor: "nuvem",     kind: "nuvem" },
    { id: "hen_brown",    map: "patio",   anchor: "galinha_1", kind: "hen" },
    { id: "hen_white",    map: "patio",   anchor: "galinha_2", kind: "hen" },
    { id: "hen_speckled", map: "patio",   anchor: "galinha_3", kind: "hen" }
  ];

  // ---- Daily schedules ----------------------------------------------------------
  // Each block starts at "from" (minutes since midnight) and says where the person
  // should be until the next block starts. watch: Seu Joaquim stands at the fence.
  var SCHEDULE = {
    pai: [
      { from: 360,  map: "patio",   anchor: "pai_yard" },                // 06:00 briefing
      { from: 450,  map: "campo",   anchor: "pai_watch", watch: true },  // 07:30 at the fence
      { from: 660,  map: "celeiro", anchor: "pai_barn" },                // 11:00 accounts
      { from: 720,  map: "casa",    anchor: "seat_pai" },                // 12:00 lunch
      { from: 780,  map: "campo",   anchor: "pai_watch", watch: true },  // 13:00 back at the fence
      { from: 960,  map: "patio",   anchor: "pai_yard" },                // 16:00 yard
      { from: 1080, map: "celeiro", anchor: "pai_barn" },                // 18:00 accounts
      { from: 1140, map: "casa",    anchor: "seat_pai" }                 // 19:00 dinner
    ],
    mae: [
      { from: 360,  map: "casa",  anchor: "cida_stove" },                // 06:00 kitchen
      { from: 450,  map: "patio", anchor: "festa_mae" },                 // 07:30 yard
      { from: 720,  map: "casa",  anchor: "cida_stove" },                // 12:00 kitchen
      { from: 780,  map: "patio", anchor: "festa_mae" },                 // 13:00 yard
      { from: 1080, map: "casa",  anchor: "cida_stove" },                // 18:00 kitchen
      { from: 1140, map: "casa",  anchor: "seat_mae" }                   // 19:00 dinner
    ],
    rafael: [
      { from: 360,  map: "patio",   anchor: "festa_rafael" },
      { from: 420,  map: "celeiro", anchor: "rafael_barn" },              // milking
      { from: 600,  map: "campo",   anchor: "rafael_horta" },
      { from: 720,  map: "casa",    anchor: "seat_rafael" },
      { from: 780,  map: "campo",   anchor: "rafael_horta" },
      { from: 1080, map: "celeiro", anchor: "rafael_barn" },
      { from: 1140, map: "casa",    anchor: "seat_rafael" }
    ],
    bruna: [
      { from: 360,  map: "patio",   anchor: "festa_bruna" },
      { from: 420,  map: "campo",   anchor: "bruna_roca" },
      { from: 720,  map: "casa",    anchor: "seat_bruna" },
      { from: 780,  map: "campo",   anchor: "bruna_roca" },
      { from: 1080, map: "celeiro", anchor: "bruna_loft" },
      { from: 1140, map: "casa",    anchor: "seat_bruna" }
    ],
    tiago: [
      { from: 360,  map: "patio", anchor: "festa_tiago" },
      { from: 420,  map: "campo", anchor: "tiago_lenha" },
      { from: 600,  map: "campo", anchor: "tiago_cerca" },
      { from: 720,  map: "casa",  anchor: "seat_tiago" },
      { from: 780,  map: "campo", anchor: "tiago_lenha" },
      { from: 1140, map: "casa",  anchor: "seat_tiago" }
    ],
    nonato: [
      { from: 360, map: "patio",   anchor: "festa_nonato" },
      { from: 420, map: "celeiro", anchor: "nonato_barn" }
    ]
  };

  // ---- Shared state (part 2 reads and writes this same object) -------------------
  var E = {
    player: null,        // Acvi
    dog: null,           // Bolota
    npcs: {},            // the family, by id
    animals: {},         // Margarida, Nuvem and the hens, by id
    actors: [],          // everyone, for ambient speech
    playerMap: null,     // id of the map Acvi is on
    curMap: null,        // that map's object
    clockNow: C.CLOCK_START,
    bedPoint: null       // Bolota's bed in the house
  };

  // ---- Actors and drawing -------------------------------------------------------

  // A new actor record with every field set, so other code can rely on them.
  function makeActor(kind, id) {
    var a = {
      kind: kind, id: id,
      map: null, x: 0, y: 0,
      dir: "down", facing: 1, frame: 0, frameTimer: 0,
      pose: "idle", posture: "neutral", speed: 0, visible: true,
      sick: false, forceLie: false,
      flinch: 0, peck: 0, happy: 0, walkHold: 0, sleeping: false, lastPet: undefined,
      path: null, pathIndex: 0, stuck: 0, arrived: true,
      watch: false, hold: false, override: null, current: null, target: null,
      hx: 0, hy: 0, spec: null,
      wanderX: 0, wanderY: 0, wanderLeft: 0, wanderWait: 1 + Math.random() * 3,
      say: null, sayTimer: 0, cooldown: 2 + Math.random() * 6,
      thought: null, thoughtTimer: 0, bubbleWait: C.BUBBLE_MIN_SEC,
      extra: { sortY: 0, draw: null }
    };
    a.extra.draw = function (g, cam) {
      drawActor(a, g, cam);
    };
    return a;
  }

  // Draws one actor at its feet position, relative to the camera.
  function drawActor(a, g, cam) {
    var sx = a.x - Math.round(cam.x);
    var sy = a.y - Math.round(cam.y);
    if (a.kind === "person") {
      var person = S.Sprites.person(a.id, a.dir, a.frame, a.posture);
      S.Sprites.draw(g, person, sx, sy, a.dir === "side" && a.facing < 0);
      return;
    }
    // Bolota toward or away from the viewer (walking, standing or happy) uses the front or back
    // view, which already faces the right way, so it is not flipped.
    var frontView = a.id === "bolota" && a.dir !== "side" && a.pose !== "sleep";
    var animal = S.Sprites.animal(a.id, a.pose, a.frame, a.dir, a.sick);
    S.Sprites.draw(g, animal, sx, sy, !frontView && a.facing < 0);
  }

  // ---- Helpers ------------------------------------------------------------------

  // Turns an actor toward a movement vector. Side view wins ties.
  function face(a, dx, dy) {
    if (Math.abs(dx) >= Math.abs(dy)) {
      if (dx !== 0) {
        a.dir = "side";
        a.facing = dx < 0 ? -1 : 1;
      }
    } else {
      a.dir = dy > 0 ? "down" : "up";
    }
  }

  function inBox(b, x, y) {
    return x >= b.minX && x <= b.maxX && y >= b.minY && y <= b.maxY;
  }

  function dist2(a, b) {
    var dx = a.x - b.x, dy = a.y - b.y;
    return dx * dx + dy * dy;
  }

  // Moves a body with collisions (see S.World.move). Returns true when it moved.
  function moveBody(m, body, dx, dy) {
    var x0 = body.x, y0 = body.y;
    W.move(m, body, dx, dy);
    var ex = body.x - x0, ey = body.y - y0;
    return ex * ex + ey * ey > 1e-8;
  }

  function idleTime(spec) {
    return spec.idleMin + Math.random() * (spec.idleMax - spec.idleMin);
  }

  // ---- Animation ----------------------------------------------------------------

  // People: a walk cycle while moving. Otherwise frames 0 and 2, which read as breathing.
  function animatePerson(a, dt, moving) {
    if (moving) {
      a.frameTimer += dt * WALK_FPS;
      a.frame = Math.floor(a.frameTimer) & 3;
    } else {
      a.frameTimer += dt * IDLE_FPS;
      a.frame = (Math.floor(a.frameTimer) & 1) ? 2 : 0;
    }
  }

  // Animals and the dog: frames 0-3 cycle at the given speed.
  function animateAnimal(a, dt, fps) {
    a.frameTimer += dt * fps;
    a.frame = Math.floor(a.frameTimer) & 3;
  }

  // ---- Pathfinding ----------------------------------------------------------------

  // Tile index of a feet position, or -1 when it is outside the map.
  function tileIndex(m, x, y) {
    var tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    if (tx < 0 || ty < 0 || tx >= m.w || ty >= m.h) return -1;
    return ty * m.w + tx;
  }

  // Breadth-first search over walkable tiles. Returns waypoints from the start to
  // the goal, with the exact goal spot last, or null when the goal is unreachable.
  function findPath(m, sx, sy, gx, gy) {
    var w = m.w, n = w * m.h;
    var start = tileIndex(m, sx, sy), goal = tileIndex(m, gx, gy);
    if (start < 0 || goal < 0) return null;
    if (start === goal) return [{ x: gx, y: gy }];

    var prev = new Int32Array(n);
    var queue = new Int32Array(n);
    var head = 0, tail = 0, i;
    for (i = 0; i < n; i++) prev[i] = -1;
    prev[start] = start;
    queue[tail++] = start;

    while (head < tail && prev[goal] < 0) {
      var cur = queue[head++];
      var cx = cur % w, cy = (cur - cx) / w;
      for (var k = 0; k < 4; k++) {
        var nx = cx + DX[k], ny = cy + DY[k];
        if (nx < 0 || ny < 0 || nx >= w || ny >= m.h) continue;
        var ni = ny * w + nx;
        if (prev[ni] >= 0 || m.solid[ni]) continue;
        prev[ni] = cur;
        queue[tail++] = ni;
      }
    }
    if (prev[goal] < 0) return null;

    // Collect tiles from the goal back to the start, then reverse them.
    var tiles = [];
    for (var c = goal; c !== start; c = prev[c]) tiles.push(c);
    var path = [];
    for (i = tiles.length - 1; i >= 0; i--) {
      var tx = tiles[i] % w;
      path.push({ x: tx * TILE + 8, y: Math.floor(tiles[i] / w) * TILE + 12 });
    }
    path[path.length - 1] = { x: gx, y: gy };
    return path;
  }

  // ---- Walking and wandering ------------------------------------------------------

  // The trip is over: the person stands on the spot and may idle again.
  function finishPath(n) {
    n.path = null;
    n.pathIndex = 0;
    n.arrived = true;
    n.wanderWait = 1 + Math.random() * 3;
  }

  // Walks an NPC along its path for one frame. Returns true when it moved.
  function followPath(n, dt, m) {
    var path = n.path;
    var budget = NPC_SPEED * dt;
    var moved = false;
    while (n.pathIndex < path.length && budget > 0.0001) {
      var wp = path[n.pathIndex];
      var dx = wp.x - n.x, dy = wp.y - n.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d < 0.05) {
        n.pathIndex++;
        continue;
      }
      face(n, dx, dy);
      if (d <= budget) {
        // Waypoints are open tiles one step apart, so jumping onto one is safe.
        n.x = wp.x;
        n.y = wp.y;
        n.pathIndex++;
        budget -= d;
        moved = true;
        n.stuck = 0;
        continue;
      }
      if (moveBody(m, n, dx / d * budget, dy / d * budget)) {
        moved = true;
        n.stuck = 0;
      } else {
        n.stuck += dt;
        if (n.stuck > 1) {          // blocked for a second: skip this waypoint
          n.x = wp.x;
          n.y = wp.y;
          n.pathIndex++;
          n.stuck = 0;
        }
      }
      break;
    }
    if (n.pathIndex >= path.length) finishPath(n);
    return moved;
  }

  // Chooses a random open spot near home for the next short walk.
  function pickWander(a, m) {
    var spec = a.spec;
    for (var t = 0; t < 6; t++) {
      var x = a.hx + (Math.random() * 2 - 1) * spec.radius;
      var y = a.hy + (Math.random() * 2 - 1) * spec.radius;
      if (spec.box && !inBox(spec.box, x, y)) continue;
      if (W.blocked(m, x, y)) continue;
      a.wanderX = x;
      a.wanderY = y;
      a.wanderLeft = spec.maxWalk;
      return;
    }
    a.wanderWait = 1 + Math.random() * 2;   // nothing open: try again soon
  }

  // Idle wandering for one frame. Returns true when the body moved.
  function wanderStep(a, dt, m) {
    var spec = a.spec;
    if (a.wanderLeft > 0) {
      a.wanderLeft -= dt;
      var dx = a.wanderX - a.x, dy = a.wanderY - a.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d < 0.6 || a.wanderLeft <= 0) {
        a.wanderLeft = 0;
        a.wanderWait = idleTime(spec);
        return false;
      }
      face(a, dx, dy);
      var step = Math.min(d, spec.speed * dt);
      if (moveBody(m, a, dx / d * step, dy / d * step)) return true;
      a.wanderLeft = 0;                     // blocked: give up this walk
      a.wanderWait = idleTime(spec);
      return false;
    }
    a.wanderWait -= dt;
    if (a.wanderWait <= 0) pickWander(a, m);
    return false;
  }

  // ---- Schedules ------------------------------------------------------------------

  // The block in force at a clock time: the last block that has started.
  function blockAt(list, clock) {
    for (var i = list.length - 1; i >= 0; i--) {
      if (list[i].from <= clock) return list[i];
    }
    return list[list.length - 1];           // before the first block: the last one
  }

  // The block (or stage order) a family member should follow right now.
  function currentEntry(n) {
    return n.override || blockAt(SCHEDULE[n.id], E.clockNow);
  }

  // The feet position of an anchor. A missing anchor falls back to the map's first
  // spawn and logs a warning, so a typo shows up in the console.
  function resolveSpot(t) {
    var m = W.load(t.map);
    var a = W.anchor(m, t.anchor);
    if (!a) {
      console.warn("[Semente] missing anchor '" + t.anchor + "' on '" + t.map + "'");
      a = W.spawn(m, "");
    }
    return { map: t.map, x: a.x, y: a.y };
  }

  // Puts a person on a spot at once. Used off-screen and when the player changes map.
  function snapNpc(n, t) {
    n.map = t.map;
    n.x = t.x;
    n.y = t.y;
    n.hx = t.x;
    n.hy = t.y;
    n.path = null;
    n.pathIndex = 0;
    n.stuck = 0;
    n.arrived = true;
    n.wanderLeft = 0;
    n.wanderWait = 2 + Math.random() * 4;
  }

  // Sends a family member toward a schedule block or a stage order. They walk when
  // they share the player's map, and are placed at once otherwise.
  function retarget(n, entry, force) {
    n.current = entry;
    n.watch = !!entry.watch;
    n.hold = !!entry.hold;
    var t = resolveSpot(entry);
    n.target = t;
    n.hx = t.x;
    n.hy = t.y;
    if (!force && t.map === E.playerMap && n.map === E.playerMap) {
      var path = findPath(E.curMap, n.x, n.y, t.x, t.y);
      if (path) {
        n.path = path;
        n.pathIndex = 0;
        n.arrived = false;
        n.stuck = 0;
        return;
      }
    }
    snapNpc(n, t);
  }

  // Retargets everyone whose block has changed. force = true places them all at once.
  function refreshSchedules(force) {
    for (var i = 0; i < NPC_IDS.length; i++) {
      var n = E.npcs[NPC_IDS[i]];
      var entry = currentEntry(n);
      if (force || entry !== n.current) retarget(n, entry, force);
    }
  }

  // A scene moves a family member to a spot and holds them there until unstage().
  function stage(id, mapId, anchor) {
    var n = E.npcs[id];
    if (!n) return;
    n.override = { from: 0, map: mapId, anchor: anchor, hold: true };
    retarget(n, n.override, false);
  }

  // Gives a family member back to their schedule.
  function unstage(id) {
    var n = E.npcs[id];
    if (!n) return;
    n.override = null;
    retarget(n, currentEntry(n), false);
  }

  function unstageAll() {
    for (var i = 0; i < NPC_IDS.length; i++) unstage(NPC_IDS[i]);
  }

  // True when everyone listed has reached their spot. People on other maps count as arrived.
  function allArrived(ids) {
    for (var i = 0; i < ids.length; i++) {
      var n = E.npcs[ids[i]];
      if (n && n.map === E.playerMap && !n.arrived) return false;
    }
    return true;
  }

  // ---- Shared with entities_update.js -------------------------------------------

  S.EntityCore = {
    E: E,
    NPC_IDS: NPC_IDS,
    ANIMAL_HOMES: ANIMAL_HOMES,
    SCHEDULE: SCHEDULE,
    WANDER: WANDER,
    WALK_FPS: WALK_FPS,
    IDLE_FPS: IDLE_FPS,
    makeActor: makeActor,
    drawActor: drawActor,
    face: face,
    inBox: inBox,
    dist2: dist2,
    moveBody: moveBody,
    animatePerson: animatePerson,
    animateAnimal: animateAnimal,
    wanderStep: wanderStep,
    followPath: followPath,
    blockAt: blockAt,
    currentEntry: currentEntry,
    refreshSchedules: refreshSchedules,
    retarget: retarget,
    stage: stage,
    unstage: unstage,
    unstageAll: unstageAll,
    allArrived: allArrived
  };
})(window.Semente);
