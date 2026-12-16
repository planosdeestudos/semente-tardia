/* Semente Tardia - the living things on the farm, part 1 of 2: Acvi and Bolota.
 *
 * Holds Acvi's walking, Bolota's trail-following, Acvi's thought bubbles,
 * placement and reset. Builds on entities.js (S.EntityCore).
 * Part 2, entities_update.js, runs the family and the animals, speech and
 * bubbles, and exposes the public S.Entities API.
 *
 * Load order: entities.js, entities_motion.js, entities_update.js, dialogue.js
 * Exposes S.EntityLive for part 2.
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  var C = S.Config;
  var W = S.World;
  var EC = S.EntityCore;
  var E = EC.E;
  var face = EC.face, dist2 = EC.dist2, moveBody = EC.moveBody;
  var animatePerson = EC.animatePerson, animateAnimal = EC.animateAnimal;
  var makeActor = EC.makeActor;
  var WANDER = EC.WANDER, NPC_IDS = EC.NPC_IDS, ANIMAL_HOMES = EC.ANIMAL_HOMES;

  var TRAIL_LEN = 64;        // Acvi's recent positions, for Bolota to follow
  var TRAIL_STEP = 1.5;      // px between two recorded positions
  var DOG_LOST = 72;         // px: farther behind than this, Bolota jumps onto the trail
  var DOG_WALK_FPS = 9;
  var DOG_IDLE_FPS = 1.2;
  var HAPPY_SECONDS = 1.6;   // Bolota wags this long after a pet
  var GOAL_EPS = 0.05;       // px: Bolota keeps walking until he is this close to the trail point
  var WALK_HOLD = 0.15;      // s: a short pause keeps him in the walk pose
  var VIEW_MARGIN = 1.3;     // one axis must lead by this factor before Bolota turns to it
  var VIEW_DEAD = 0.5;       // px: smaller moves never change his view
  var CARE_NEAR = 40;        // px: the care slow-down applies this close to Nuvem
  var NO_STATS = { autoestima: 45, aprovacao: 40, carrying: false, careMode: false };

  // ---- Trail: where Acvi has been, so Bolota can follow ----

  var trailX = new Float32Array(TRAIL_LEN);
  var trailY = new Float32Array(TRAIL_LEN);
  var trailHead = 0;         // index of the newest sample
  var trailCount = 0;        // samples in use

  function resetTrail(x, y) {
    trailHead = 0;
    trailX[0] = x;
    trailY[0] = y;
    trailCount = 1;
  }

  function pushTrail(x, y) {
    trailHead = (trailHead + 1) % TRAIL_LEN;
    trailX[trailHead] = x;
    trailY[trailHead] = y;
    if (trailCount < TRAIL_LEN) trailCount++;
  }

  // Samples Acvi's position once he has moved TRAIL_STEP px.
  function recordTrail() {
    var p = E.player;
    var dx = p.x - trailX[trailHead], dy = p.y - trailY[trailHead];
    if (dx * dx + dy * dy >= TRAIL_STEP * TRAIL_STEP) pushTrail(p.x, p.y);
  }

  // The point FOLLOW_GAP px back along Acvi's path, found by walking the trail
  // backwards from the newest sample. Returns a shared object: read it at once.
  var goalOut = { x: 0, y: 0 };

  function trailGoal() {
    var p = E.player, want = C.FOLLOW_GAP;
    var px = p.x, py = p.y, acc = 0;
    for (var k = 0; k < trailCount; k++) {
      var idx = (trailHead - k + TRAIL_LEN) % TRAIL_LEN;
      var dx = trailX[idx] - px, dy = trailY[idx] - py;
      var seg = Math.sqrt(dx * dx + dy * dy);
      if (acc + seg >= want) {
        var t = (want - acc) / seg;
        goalOut.x = px + dx * t;
        goalOut.y = py + dy * t;
        return goalOut;
      }
      acc += seg;
      px = trailX[idx];
      py = trailY[idx];
    }
    goalOut.x = px;          // trail shorter than the gap: its oldest point
    goalOut.y = py;
    return goalOut;
  }

  // ---- Placement ----

  // Bolota goes just behind Acvi, on the first open spot. The trail restarts there.
  function placeDog() {
    var p = E.player, d = E.dog, m = E.curMap, f = p.facing;
    var spots = [[-8 * f, 0], [-8 * f, 6], [0, 8], [8, 0], [-8, 0], [0, 0]];
    var x = p.x, y = p.y;
    for (var i = 0; i < spots.length; i++) {
      if (!W.blocked(m, p.x + spots[i][0], p.y + spots[i][1])) {
        x = p.x + spots[i][0];
        y = p.y + spots[i][1];
        break;
      }
    }
    d.map = E.playerMap;
    d.x = x;
    d.y = y;
    d.path = null;
    resetTrail(x, y);
    pushTrail(p.x, p.y);
    face(d, p.x - x, p.y - y);
  }

  // Acvi changes map (door or walk gap). Bolota comes along.
  function placePlayer(mapId, x, y) {
    var p = E.player;
    E.playerMap = mapId;
    E.curMap = W.load(mapId);
    p.map = mapId;
    p.x = x;
    p.y = y;
    E.dog.sleeping = false;
    E.speed = 0;
    E.speaker = null;
    placeDog();
  }

  // Bolota goes to his bed in the house (anchor "bolota_bed" in the bedroom).
  function sleepDog() {
    var m = W.load("casa"), d = E.dog;
    var spot = W.anchor(m, "bolota_bed") || W.spawn(m, "");
    d.map = "casa";
    d.x = spot.x;
    d.y = spot.y;
    d.sleeping = true;
    d.path = null;
    d.dir = "side";
    d.facing = 1;
    d.pose = "sleep";
  }

  // Bolota gets up. He walks from his bed to Acvi.
  function wakeDog() {
    var d = E.dog, p = E.player;
    d.sleeping = false;
    if (d.map !== E.playerMap) {
      placeDog();
    } else {
      resetTrail(d.x, d.y);
      pushTrail(p.x, p.y);
    }
  }

  // ---- Setup ----

  function randomWait() {
    return C.BUBBLE_MIN_SEC + Math.random() * (C.BUBBLE_MAX_SEC - C.BUBBLE_MIN_SEC);
  }

  function spotOf(mapId, name) {
    var m = W.load(mapId), p = W.anchor(m, name);
    if (!p) console.warn("[Semente] missing anchor '" + name + "' on '" + mapId + "'");
    return p || W.spawn(m, "");
  }

  // Creates the actors once. reset() places them.
  function init() {
    if (E.ready) return;
    E.ready = true;
    E.player = makeActor("person", "acvi");
    E.dog = makeActor("animal", "bolota");
    E.npcList = NPC_IDS.map(function (id) {
      var n = makeActor("person", id);
      n.spec = WANDER.family;
      E.npcs[id] = n;
      return n;
    });
    E.animalList = ANIMAL_HOMES.map(function (h) {
      var a = makeActor("animal", h.id);
      a.spec = WANDER[h.kind];
      a.peckWait = 2 + Math.random() * 5;     // hens only
      E.animals[h.id] = a;
      return a;
    });
    E.all = [E.player, E.dog].concat(E.npcList, E.animalList);
    E.actors = E.all;
    E.speakers = E.npcList.concat(E.animalList, [E.dog]);
    E.speaker = null;
    E.speed = 0;
  }

  // New game or load. Everyone is placed at once and the schedules are forced.
  // x, y: a spot from S.World.spawn(). After a load, call setLamb() (part 2).
  function reset(clock, mapId, x, y) {
    init();
    E.clockNow = clock;
    E.speaker = null;
    E.player.thought = null;
    E.player.thoughtTimer = 0;
    E.player.bubbleWait = randomWait();
    E.dog.happy = 0;
    E.dog.lastPet = undefined;
    E.npcList.forEach(function (n) {
      n.override = null;
      n.hold = false;
      n.path = null;
      n.arrived = true;
    });
    ANIMAL_HOMES.forEach(function (h) {
      var a = E.animals[h.id], p = spotOf(h.map, h.anchor);
      a.map = h.map;
      a.x = p.x;
      a.y = p.y;
      a.hx = p.x;
      a.hy = p.y;
      a.visible = true;
      a.hold = false;
      a.forceLie = false;
      a.sick = false;
      a.flinch = 0;
      a.peck = 0;
      a.wanderLeft = 0;
      a.wanderWait = 1 + Math.random() * 3;
    });
    placePlayer(mapId, x, y);
    EC.refreshSchedules(true);
  }

  // Called when the game clock moves. Family members change spots at their times.
  function setClock(minutes) {
    if (minutes === E.clockNow) return;
    E.clockNow = minutes;
    EC.refreshSchedules(false);
  }

  // ---- Acvi ----

  // Walking speed multiplier: mud (from the map), low Autoestima, buckets,
  // and walking near Nuvem in care mode.
  function walkFactor(m, st) {
    var p = E.player, n = E.animals.nuvem;
    var f = W.speedAt(m, p.x, p.y);
    if (st.autoestima < C.AUTO_LOW) f *= C.AUTO_LOW_SPEED;
    if (st.carrying) f *= C.CARRY_FACTOR;
    if (st.careMode && n.map === E.playerMap && dist2(p, n) < CARE_NEAR * CARE_NEAR) {
      f *= C.CARE_WALK_FACTOR;
    }
    return f;
  }

  // Moves Acvi from the keys (when control allows), then sets his posture and walk cycle.
  function updatePlayer(dt, m, st, canMove) {
    var p = E.player, moved = false;
    p.posture = st.autoestima < C.AUTO_LOW ? "slump" : st.autoestima > C.AUTO_HIGH ? "tall" : "neutral";
    E.speed = 0;
    if (canMove) {
      var axis = S.Input.axis();
      if (axis.x !== 0 || axis.y !== 0) {
        face(p, axis.x, axis.y);                  // turns toward the key, even when blocked
        var step = C.WALK_SPEED * walkFactor(m, st) * dt;
        var x0 = p.x, y0 = p.y;
        moved = moveBody(m, p, axis.x * step, axis.y * step);
        if (moved) {
          var ex = p.x - x0, ey = p.y - y0;
          E.speed = Math.sqrt(ex * ex + ey * ey) / dt;
        }
      }
    }
    animatePerson(p, dt, moved);
  }

  // ---- Thought bubbles (Autoestima under AUTO_LOW) ----

  var lastLine = {};         // key -> index of the last line shown, to avoid repeats

  function pickLine(key) {
    var list = S.Strings.list(key);
    if (!list.length) return null;
    var i = Math.floor(Math.random() * list.length);
    if (list.length > 1 && i === lastLine[key]) i = (i + 1) % list.length;
    lastLine[key] = i;
    return list[i];
  }

  function clearThought() {
    var p = E.player;
    p.thought = null;
    p.thoughtTimer = 0;
    p.bubbleWait = randomWait();
  }

  function updateThought(dt, st) {
    var p = E.player;
    if (st.autoestima >= C.AUTO_LOW) {           // no thoughts while Acvi feels fine
      p.thought = null;
      p.thoughtTimer = 0;
      p.bubbleWait = C.BUBBLE_MIN_SEC;
      return;
    }
    if (p.thought !== null) {
      p.thoughtTimer -= dt;
      if (p.thoughtTimer <= 0) clearThought();
      return;
    }
    p.bubbleWait -= dt;
    if (p.bubbleWait > 0) return;
    var line = pickLine("thought");
    if (line === null) {
      p.bubbleWait = randomWait();
      return;
    }
    p.thought = line;
    p.thoughtTimer = C.BUBBLE_SECONDS;
    S.Audio.play("thought");
  }

  // ---- Bolota ----

  // True when Acvi is close enough to pet Bolota.
  function nearDog() {
    var d = E.dog, p = E.player, r = C.INTERACT_RANGE + 6;
    return !d.sleeping && d.map === E.playerMap && dist2(d, p) <= r * r;
  }

  // ---- Margarida ----

  // True when Acvi is close enough to Margarida, wherever she is standing on the map.
  // Milking and Observar follow her this way, so they work beside her, not only at a point.
  // reach defaults to the interaction range (plus the same margin as Bolota).
  function nearCow(reach) {
    var c = E.animals.margarida, p = E.player, r = reach || C.INTERACT_RANGE + 6;
    return !!c && c.map === E.playerMap && dist2(c, p) <= r * r;
  }

  // Pets Bolota, once per PET.cooldownMin in-game minutes.
  // Returns "pet", "wait" (cooldown) or null (not near). On "pet" the caller adds Autoestima.
  function petDog() {
    if (!nearDog()) return null;
    var d = E.dog, now = E.clockNow;
    if (d.lastPet !== undefined && now >= d.lastPet && now - d.lastPet < C.PET.cooldownMin) {
      return "wait";
    }
    d.lastPet = now;
    d.happy = HAPPY_SECONDS;
    clearThought();
    S.Audio.play("chime");
    return "pet";
  }

  // Bolota turns to the side view only when the horizontal move clearly leads, and to the front or
  // back view only when the vertical one does, so a diagonal step does not flip him back and forth.
  function faceDog(a, dx, dy) {
    var ax = Math.abs(dx), ay = Math.abs(dy);
    if (a.dir === "side") {
      if (ay > ax * VIEW_MARGIN && ay > VIEW_DEAD) a.dir = dy > 0 ? "down" : "up";
      else if (ax > VIEW_DEAD) a.facing = dx < 0 ? -1 : 1;
    } else if (ax > ay * VIEW_MARGIN && ax > VIEW_DEAD) {
      a.dir = "side";
      a.facing = dx < 0 ? -1 : 1;
    } else if (ay > VIEW_DEAD) {
      a.dir = dy > 0 ? "down" : "up";
    }
  }

  // Bolota walks toward the point FOLLOW_GAP px behind Acvi on his trail.
  function updateDog(dt, m) {
    var d = E.dog, p = E.player;
    if (d.sleeping) {
      d.pose = "sleep";
      animateAnimal(d, dt, DOG_IDLE_FPS);
      return;
    }
    if (d.map !== E.playerMap) placeDog();
    if (d.happy > 0) d.happy -= dt;

    var g = trailGoal();
    if (dist2(d, p) > DOG_LOST * DOG_LOST) {      // far behind: jump onto the trail
      d.x = g.x;
      d.y = g.y;
    }
    var dx = g.x - d.x, dy = g.y - d.y;
    var dist = Math.sqrt(dx * dx + dy * dy), moved = false;
    if (dist > GOAL_EPS) {                  // any gap is closed, so he does not stop and start
      var step = Math.min(dist, C.BOLOTA_SPEED * dt);
      faceDog(d, dx, dy);
      moved = moveBody(m, d, dx / dist * step, dy / dist * step);
    }
    // A short pause (a blocked step) keeps the walk for a moment, so the view does not flip.
    d.walkHold = moved ? WALK_HOLD : Math.max(0, d.walkHold - dt);
    var walking = d.walkHold > 0;
    if (!walking && dist2(d, p) > 9) faceDog(d, p.x - d.x, p.y - d.y);   // standing: look at Acvi

    var wag = d.happy > 0;
    d.pose = wag ? "happy" : walking ? "walk" : "idle";
    animateAnimal(d, dt, wag ? 4 : walking ? DOG_WALK_FPS : DOG_IDLE_FPS);
  }

  S.EntityLive = {
    init: init,
    reset: reset,
    placePlayer: placePlayer,
    setClock: setClock,
    sleepDog: sleepDog,
    wakeDog: wakeDog,
    spotOf: spotOf,
    randomWait: randomWait,
    pickLine: pickLine,
    clearThought: clearThought,
    recordTrail: recordTrail,
    updatePlayer: updatePlayer,
    updateThought: updateThought,
    updateDog: updateDog,
    nearDog: nearDog,
    nearCow: nearCow,
    petDog: petDog,
    NO_STATS: NO_STATS
  };

  init();
})(window.Semente);
