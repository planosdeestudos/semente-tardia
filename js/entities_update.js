/* Semente Tardia - the living things on the farm, part 2 of 2.
 *
 * Runs the family and the animals each frame, the ambient speech bubbles and
 * the pressure check, and exposes the public S.Entities API.
 * Acvi, Bolota and Acvi's thought bubble are in entities_motion.js (S.EntityLive).
 * Schedules and shared helpers are in entities.js (S.EntityCore).
 *
 * Load order: entities.js, entities_motion.js, entities_update.js, dialogue.js.
 * No new script tag is needed.
 *
 * Public API: S.Entities
 *   reset(clock, mapId, x, y)  new game or loaded save. Places everyone. Call before update().
 *   place(map, x, y)           Acvi goes through a door or walk gap. Pass the result of
 *                              S.World.enter(exit) as place(r.map, r.x, r.y).
 *   update(dt, st, canMove)    once per frame. st = { autoestima, aprovacao, carrying, careMode }.
 *                              canMove: true lets Acvi walk. Pass false during dialogue and mini-games.
 *   setClock(minutes)          call as the clock moves. Family members change spots at their times.
 *   drawList()                 extras for S.World.drawDepth(g, map, cam, list). Reused array.
 *   speech()                   { x, y, text, caption } or null, in world pixels. Read at once.
 *   thought()                  { x, y, text } or null, Acvi's thought. Read at once.
 *   pressure()                 true while Seu Joaquim stands at the fence close to Acvi.
 *   player()                   Acvi's record (x, y, map, facing). Read only.
 *   playerMap()                id of the map Acvi is on.
 *   actor(id)                  any actor by id: "acvi", "bolota", a family id or an animal id.
 *   stage(id, mapId, anchor)   move a family member to a spot and hold them there (scenes).
 *   unstage(id), unstageAll()  give them back to their schedule.
 *   allArrived(ids)            true once everyone listed has reached their spot.
 *   setAmbient(on)             ambient lines on or off. Turn off during dialogue and scenes.
 *   setVisible(id, on)         show or hide a person or an animal.
 *   setSick(on)                Nuvem's illness (from Day 13).
 *   setCare(on)                Nuvem lies down and holds still during a care session.
 *   cowFlinch()                Margarida shifts after a missed milking stroke.
 *   feedHens()                 the hens peck at the feed.
 *   petDog()                   "pet", "wait" or null. On "pet", the caller adds Autoestima.
 *   sleepDog(), wakeDog()      Bolota goes to his bed, or gets up.
 *   dogAsleep()                true while Bolota sleeps.
 *   clearThought()             clears Acvi's thought bubble.
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  var C = S.Config;
  var EC = S.EntityCore;
  var EL = S.EntityLive;
  var E = EC.E;
  var dist2 = EC.dist2;

  // ---- Tuning (local to this file) ------------------------------------------
  var AMBIENT_RANGE = 40;          // px, feet to feet: a line starts within this distance
  var LINE_SECONDS = 3.2;          // how long a line stays on screen
  var LINE_PAUSE = 1.2;            // quiet time between two lines
  var LINE_GAP = [9, 16];          // seconds before the same speaker talks again
  var WARM_GAP_FACTOR = 2.5;       // Seu Joaquim's warm lines come rarely
  var DOG_GAP_FACTOR = 2.5;        // Bolota is always close, so he speaks less often
  var LOOK_RANGE = 120;            // px: Seu Joaquim at the fence turns toward Acvi
  var FLINCH_SECONDS = 0.7;        // Margarida's shift after a missed stroke
  var PANIC_FPS = 4;               // animation speed for shifts and pecks
  var FEED_PECK_SECONDS = 2.4;     // hens peck this long after feeding
  var PECK_SECONDS = [1.2, 2.2];   // one peck
  var PECK_GAP = [2, 6];           // seconds between pecks
  var LIE_CHANCE = 0.12;           // per second, while Nuvem is idle and healthy
  var LIE_CHANCE_SICK = 0.35;      // per second, while idle and sick
  var LIE_SECONDS = [5, 10];       // a healthy rest
  var LIE_SICK_SECONDS = [4, 8];   // a sick rest

  // ---- State ----------------------------------------------------------------
  var ambientOn = true;            // ambient lines allowed
  var pause = 0;                   // seconds of quiet before the next line
  var extras = [];                 // reused by drawList()
  var speechOut = { x: 0, y: 0, text: "", caption: false };
  var thoughtOut = { x: 0, y: 0, text: "" };
  E.pressure = false;

  function randRange(r) {
    return r[0] + Math.random() * (r[1] - r[0]);
  }

  function isHen(a) {
    return a.id.indexOf("hen_") === 0;
  }

  // Any actor by id, or null when the id is unknown.
  function actor(id) {
    if (id === "acvi") return E.player;
    if (id === "bolota") return E.dog;
    return E.npcs[id] || E.animals[id] || null;
  }

  // ---- Family ---------------------------------------------------------------

  // Family members on Acvi's map walk their path, watch from the fence, or idle
  // near home. Anyone on another map waits there until Acvi arrives.
  function updateFamily(dt, m) {
    var p = E.player;
    for (var i = 0; i < E.npcList.length; i++) {
      var n = E.npcList[i];
      if (!n.visible || n.map !== E.playerMap) continue;
      var moving = false;
      if (n.path) {
        moving = EC.followPath(n, dt, m);
      } else if (n.watch) {
        if (n.arrived && dist2(n, p) <= LOOK_RANGE * LOOK_RANGE) {
          EC.face(n, p.x - n.x, p.y - n.y);     // Seu Joaquim turns toward Acvi
        }
      } else if (!n.hold) {
        moving = EC.wanderStep(n, dt, m);
      }
      EC.animatePerson(n, dt, moving);
    }
  }

  // ---- Animals --------------------------------------------------------------

  // One animal for one frame. Margarida shifts after a missed stroke, hens peck
  // now and then, Nuvem rests or walks in her pen, and the rest wander near home.
  function updateAnimal(a, dt, m) {
    var spec = a.spec, id = a.id, hen = isHen(a);
    var lying = false, moving = false, pose = "idle", fps = spec.fps;

    if (a.flinch > 0) a.flinch -= dt;
    if (a.peck > 0) a.peck -= dt;
    if (a.lieTimer > 0) a.lieTimer -= dt;

    if (id === "nuvem") {
      lying = !!a.forceLie || a.lieTimer > 0;
      if (!lying && !a.hold && a.wanderLeft <= 0) {    // idle: maybe lie down
        var chance = a.sick ? LIE_CHANCE_SICK : LIE_CHANCE;
        if (Math.random() < chance * dt) {
          a.lieTimer = randRange(a.sick ? LIE_SICK_SECONDS : LIE_SECONDS);
          lying = true;
        }
      }
    }

    if (!lying && !a.hold && a.flinch <= 0 && a.peck <= 0) {
      moving = EC.wanderStep(a, dt, m);
    }

    if (hen && !moving && a.peck <= 0) {               // idle hens peck now and then
      a.peckWait -= dt;
      if (a.peckWait <= 0) {
        a.peck = randRange(PECK_SECONDS);
        a.peckWait = randRange(PECK_GAP);
      }
    }

    if (id === "margarida" && a.flinch > 0) {
      pose = "shift";
      fps = PANIC_FPS;
    } else if (hen && a.peck > 0) {
      pose = "peck";
      fps = PANIC_FPS;
    } else if (lying) {
      pose = "lie";
    } else if (moving) {
      pose = "walk";
      fps = spec.walkFps;
    }

    a.pose = pose;
    EC.animateAnimal(a, dt, fps);
  }

  function updateAnimals(dt, m) {
    for (var i = 0; i < E.animalList.length; i++) {
      var a = E.animalList[i];
      if (a.visible && a.map === E.playerMap) updateAnimal(a, dt, m);
    }
  }

  // ---- Ambient speech -------------------------------------------------------

  // Which list of lines an actor uses. Seu Joaquim's tone follows Aprovação.
  function lineKey(a, aprov) {
    if (a.id === "pai") {
      if (aprov < C.APROV_SHARP) return "amb.pai.sharp";
      if (aprov > C.APROV_WARM) return "amb.pai.warm";
      return "amb.pai.neutral";
    }
    if (a.id === "mae") return "amb.cida";
    if (isHen(a)) return "amb.galinhas";
    return "amb." + a.id;     // rafael, bruna, tiago, nonato, bolota, margarida, nuvem
  }

  // Seconds until this actor may speak again.
  function gapFor(a, aprov) {
    var g = randRange(LINE_GAP);
    if (a.id === "bolota") g *= DOG_GAP_FACTOR;
    if (a.id === "pai" && aprov > C.APROV_WARM) g *= WARM_GAP_FACTOR;
    return g;
  }

  // The nearest actor on Acvi's map who may speak now, or null.
  function pickSpeaker() {
    var p = E.player, best = null, bestD = AMBIENT_RANGE * AMBIENT_RANGE;
    for (var i = 0; i < E.all.length; i++) {
      var a = E.all[i];
      if (a === p || !a.visible || a.map !== E.playerMap) continue;
      if (a.cooldown > 0 || a.sleeping || a.hold) continue;
      var d = dist2(a, p);
      if (d <= bestD) {
        best = a;
        bestD = d;
      }
    }
    return best;
  }

  function speakLine(a, aprov) {
    var line = EL.pickLine(lineKey(a, aprov));
    a.cooldown = gapFor(a, aprov);
    if (line === null) return;
    a.say = line;
    a.sayTimer = LINE_SECONDS;
    E.speaker = a;
  }

  function stopSpeaker() {
    if (E.speaker) {
      E.speaker.say = null;
      E.speaker.sayTimer = 0;
    }
    E.speaker = null;
    pause = LINE_PAUSE;
  }

  function clearSpeech() {
    for (var i = 0; i < E.all.length; i++) {
      E.all[i].say = null;
      E.all[i].sayTimer = 0;
    }
    E.speaker = null;
    pause = 0;
  }

  // Ticks every cooldown, ends a line that has run out, and starts the next one.
  function updateSpeech(dt, aprov) {
    for (var i = 0; i < E.all.length; i++) {
      if (E.all[i].cooldown > 0) E.all[i].cooldown -= dt;
    }
    if (pause > 0) pause -= dt;

    var s = E.speaker;
    if (s) {
      s.sayTimer -= dt;
      if (s.sayTimer <= 0 || !ambientOn || !s.visible || s.map !== E.playerMap) {
        stopSpeaker();
      }
    }
    if (E.speaker === null && ambientOn && pause <= 0) {
      var next = pickSpeaker();
      if (next) speakLine(next, aprov);
    }
  }

  // ---- Pressure -------------------------------------------------------------

  // Seu Joaquim is watching when he has reached his place at the fence and
  // stands within PRESSURE_RADIUS of Acvi.
  function computePressure() {
    var pai = E.npcs.pai;
    if (!pai || !pai.visible || !pai.watch || !pai.arrived) return false;
    if (pai.map !== E.playerMap) return false;
    var r = C.PRESSURE_RADIUS;
    return dist2(pai, E.player) <= r * r;
  }

  // ---- Bubbles and drawing --------------------------------------------------

  // Height of an actor's head above its feet, for placing a bubble.
  function headHeight(a) {
    if (a.kind === "person") return 28;
    if (a.id === "bolota") return 20;
    if (a.id === "margarida") return 26;
    if (a.id === "nuvem") return a.pose === "lie" ? 10 : 17;
    return 14;                       // hens
  }

  // The current ambient line, or null. The object is reused: read it at once.
  function speech() {
    var a = E.speaker;
    if (!a || !a.say) return null;
    speechOut.x = a.x;
    speechOut.y = a.y - headHeight(a);
    speechOut.text = a.say;
    speechOut.caption = a.kind === "animal";
    speechOut.who = a.id;
    return speechOut;
  }

  // Acvi's thought bubble, or null. The object is reused: read it at once.
  function thought() {
    var p = E.player;
    if (!p.thought) return null;
    thoughtOut.x = p.x;
    thoughtOut.y = p.y - 30;
    thoughtOut.text = p.thought;
    return thoughtOut;
  }

  // Everyone on Acvi's map, for S.World.drawDepth. The array is reused each call.
  function drawList() {
    extras.length = 0;
    for (var i = 0; i < E.all.length; i++) {
      var a = E.all[i];
      if (!a.visible || a.map !== E.playerMap) continue;
      a.extra.sortY = a.y;
      extras.push(a.extra);
    }
    return extras;
  }

  // ---- Frame ----------------------------------------------------------------

  // Once per frame. st is the player's stats. canMove is false during dialogue
  // and mini-games: Acvi still breathes, but does not walk.
  function update(dt, st, canMove) {
    if (!E.curMap) return;
    var s = st || EL.NO_STATS;
    var m = E.curMap;
    EL.updatePlayer(dt, m, s, canMove);
    EL.recordTrail();
    EL.updateDog(dt, m);
    updateFamily(dt, m);
    updateAnimals(dt, m);
    EL.updateThought(dt, s);
    updateSpeech(dt, s.aprovacao);
    E.pressure = computePressure();
  }

  // ---- Scene and game control -----------------------------------------------

  // New game or loaded save. Places everyone at once. Call before update().
  function reset(clock, mapId, x, y) {
    EL.reset(clock, mapId, x, y);
    ambientOn = true;
    clearSpeech();
    E.pressure = false;
    E.all.forEach(function (a) {
      a.visible = true;
      a.cooldown = 2 + Math.random() * 6;
    });
    E.animalList.forEach(function (a) {
      a.lieTimer = 0;
      a.peckWait = 2 + Math.random() * 5;
    });
  }

  // Acvi goes through a door or walk gap. Bolota comes along.
  function place(target, x, y) {
    EL.placePlayer(typeof target === "string" ? target : target.id, x, y);
    clearSpeech();
  }

  function setClock(minutes) {
    EL.setClock(minutes);
  }

  function setAmbient(on) {
    ambientOn = !!on;
    if (!ambientOn) stopSpeaker();
  }

  function setVisible(id, on) {
    var a = actor(id);
    if (!a) return;
    a.visible = !!on;
    if (!on && E.speaker === a) stopSpeaker();
  }

  function setSick(on) {
    if (E.animals.nuvem) E.animals.nuvem.sick = !!on;
  }

  // Care session: Nuvem lies down and holds still while Acvi works on her.
  function setCare(on) {
    var n = E.animals.nuvem;
    if (!n) return;
    n.hold = !!on;
    n.forceLie = !!on;
    if (!on) n.lieTimer = 0;
  }

  function cowFlinch() {
    if (E.animals.margarida) E.animals.margarida.flinch = FLINCH_SECONDS;
  }

  function feedHens() {
    E.animalList.forEach(function (h) {
      if (!isHen(h)) return;
      h.peck = FEED_PECK_SECONDS;
      h.peckWait = randRange(PECK_GAP);
    });
  }

  S.Entities = {
    reset: reset,
    place: place,
    update: update,
    setClock: setClock,
    drawList: drawList,
    speech: speech,
    thought: thought,
    pressure: function () { return E.pressure; },
    player: function () { return E.player; },
    playerMap: function () { return E.playerMap; },
    actor: actor,
    stage: EC.stage,
    unstage: EC.unstage,
    unstageAll: EC.unstageAll,
    allArrived: EC.allArrived,
    setAmbient: setAmbient,
    setVisible: setVisible,
    setSick: setSick,
    setCare: setCare,
    cowFlinch: cowFlinch,
    feedHens: feedHens,
    petDog: EL.petDog,
    sleepDog: EL.sleepDog,
    wakeDog: EL.wakeDog,
    dogAsleep: function () { return E.dog.sleeping === true; },
    clearThought: EL.clearThought
  };
})(window.Semente);
