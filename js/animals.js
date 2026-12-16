/* Semente Tardia - animals, part 1: the shared animal API and Bolota, the dog.
 *
 * S.Sprites.animal(id, pose, frame, view, sick)
 *   id     "bolota" | "margarida" | "nuvem" | "hen_brown" | "hen_white" | "hen_speckled"
 *   pose   bolota:    "walk" | "idle" | "happy" (being petted) | "sleep" (in its bed)
 *          margarida: "walk" | "idle" | "shift" (flinches after a missed stroke)
 *          nuvem:     "walk" | "idle" | "lie"
 *          hens:      "walk" | "idle" | "peck"
 *          Unknown poses are drawn as "idle".
 *   frame  0-3. A walk uses all four as its cycle. Idle poses use them for
 *          breathing, tail wags and head bobs.
 *   view   "side" faces right; pass flip to S.Sprites.draw() to face left.
 *          "down" and "up" are Bolota's front and back views in every pose but sleep;
 *          everything else uses "side".
 *   sick   Nuvem only. True from Day 13.
 *
 * Anchors sit on the body centre at ground level, so an animal stands on (x, y).
 * Part 2, animals_farm.js, adds Margarida, Nuvem and the hens through
 * S.Sprites.defineAnimal(id, fn). Load part 1 first.
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  var K = S.Sprites.kit;
  var rect = K.rect, dot = K.dot, canvas = K.canvas;
  var C = K.colors;
  var INK = C.ink, WHITE = C.white, PINK = C.pink;

  // ---- Palette --------------------------------------------------------------
  var DOG = "#9a6236", DOG_D = "#6e4226", DOG_L = "#b87a4a";

  // ---- Walk cycle shared by the four-legged animals -------------------------
  // Two diagonal pairs of legs take turns. a and b move a pair forward (1),
  // level (0) or back (-1); la and lb lift a pair (1). At most one pair is in
  // the air on any frame, which reads as a trot.
  var GAIT = [
    { a: 1, la: 0, b: -1, lb: 0 },
    { a: 0, la: 0, b: 0, lb: 1 },
    { a: -1, la: 0, b: 1, lb: 0 },
    { a: 0, la: 1, b: 0, lb: 0 }
  ];
  var STILL = { a: 0, la: 0, b: 0, lb: 0 };

  function gaitFor(pose, f) {
    return pose === "walk" ? GAIT[f] : STILL;
  }

  // ---- Registry -------------------------------------------------------------
  var DRAW = {};
  var cache = {};

  // fn(pose, frame, view, sick) returns a canvas with anchorX / anchorY set.
  function defineAnimal(id, fn) {
    DRAW[id] = fn;
  }

  // Cached canvas for one animal frame.
  function animal(id, pose, frame, view, sick) {
    if (!Object.prototype.hasOwnProperty.call(DRAW, id)) return K.missing();
    var f = (frame | 0) & 3;
    var v = id === "bolota" && (view === "up" || view === "down") ? view : "side";
    var s = sick ? 1 : 0;
    var key = id + "|" + pose + "|" + f + "|" + v + "|" + s;
    if (!cache[key]) cache[key] = DRAW[id](pose, f, v, s === 1);
    return cache[key];
  }

  // ---- Bolota, the dog ------------------------------------------------------

  // Two-pixel leg with a paw below it. lift shortens the leg by one row.
  function dogLeg(g, x, top, lift, color, paw) {
    var len = 4 - lift;
    rect(g, x, top, 2, len, color);
    rect(g, x, top + len, 2, 2, paw);
  }

  // Side view, facing right: walk, idle, happy and unknown poses.
  function bolotaSide(pose, f) {
    var c = canvas(22, 16, 9, 16), g = c.getContext("2d");
    var walking = pose === "walk", happy = pose === "happy";
    var m = gaitFor(pose, f);
    var rise = walking ? 0 : (f >= 2 ? 1 : 0);      // chest rises while standing
    var hy = 2 - rise - (happy ? 1 : 0);             // top row of the head
    var top = 5 - rise;                              // top row of the body
    var tailUp = walking || f % 2 === 0;             // tail wags on alternate frames

    dogLeg(g, 10 + m.b, 10, m.lb, DOG_D, DOG_D);     // far foreleg
    dogLeg(g, 3 + m.a, 10, m.la, DOG_D, DOG_D);      // far hind leg

    if (tailUp) {
      rect(g, 1, 2 - rise, 2, 4, DOG);
      rect(g, 1, 2 - rise, 2, 1, WHITE);             // white tip
    } else {
      rect(g, 0, 4, 3, 2, DOG);
      rect(g, 0, 4, 1, 2, WHITE);
    }

    rect(g, 3, top, 13, 10 - top, DOG);              // body
    rect(g, 4, top, 10, 1, DOG_L);                   // back highlight
    rect(g, 4, 9, 10, 1, DOG_D);                     // belly shade
    rect(g, 7, 6, 3, 2, WHITE);                      // flank patch
    rect(g, 13, 6, 3, 3, WHITE);                     // chest patch

    dogLeg(g, 12 + m.a, 10, m.la, DOG, WHITE);       // near foreleg, white sock
    dogLeg(g, 5 + m.b, 10, m.lb, DOG, DOG_D);        // near hind leg

    rect(g, 14, hy + 2, 3, 3, DOG);                  // neck
    rect(g, 16, hy, 5, 5, DOG);                      // skull
    rect(g, 15, hy + 1, 2, 3, DOG_D);                // floppy ear
    rect(g, 19, hy + 2, 3, 2, DOG);                  // snout
    rect(g, 19, hy + 3, 3, 1, WHITE);                // white muzzle
    dot(g, 21, hy + 2, INK);                         // nose
    dot(g, 18, hy + 1, INK);                         // eye
    if (happy && f % 2 === 1) rect(g, 19, hy + 4, 2, 1, PINK);   // tongue out
    return c;
  }

  // Lying in its bed with its head on its paws. Frames 2-3 breathe the body up.
  function bolotaSleep(f) {
    var c = canvas(22, 16, 9, 16), g = c.getContext("2d");
    var top = 11 - (f >= 2 ? 1 : 0);

    rect(g, 0, 13, 3, 2, DOG);                       // tail along the floor
    rect(g, 0, 13, 1, 2, WHITE);                     // white tip
    rect(g, 2, top, 13, 15 - top, DOG);              // body, down to the ground line
    rect(g, 4, top, 9, 1, DOG_L);                    // back highlight
    rect(g, 2, 14, 13, 1, DOG_D);                    // belly shade
    rect(g, 12, 12, 3, 2, WHITE);                    // chest patch

    rect(g, 14, 14, 3, 2, WHITE);                    // front paws under the head
    rect(g, 16, top, 5, 4, DOG);                     // skull
    rect(g, 15, top, 2, 3, DOG_D);                   // ear
    rect(g, 19, top + 2, 3, 2, DOG);                 // snout
    rect(g, 19, top + 3, 3, 1, WHITE);               // muzzle
    rect(g, 17, top + 1, 2, 1, INK);                 // eye shut
    dot(g, 21, top + 2, INK);                        // nose
    return c;
  }

  // Front view (down) or back view (up): the walk, or a stance when Bolota stands or is happy.
  // Walking lifts a leg in turn; a stance keeps all four legs down.
  function bolotaFront(f, view, still) {
    var c = canvas(15, 16, 7, 16), g = c.getContext("2d");
    var back = view === "up";
    var lenL = !still && f === 1 ? 1 : 2, lenR = !still && f === 3 ? 1 : 2;   // a lifted leg is one row shorter

    rect(g, 2, 2, 2, 4, DOG_D);                      // ears hang down the sides
    rect(g, 11, 2, 2, 4, DOG_D);
    rect(g, 4, 1, 7, 6, DOG);                        // head
    if (!back) {
      rect(g, 6, 1, 3, 1, DOG_L);                    // forehead
      dot(g, 5, 3, INK);                             // eyes
      dot(g, 9, 3, INK);
      rect(g, 6, 4, 3, 2, WHITE);                    // muzzle
      dot(g, 7, 4, INK);                             // nose
    }

    rect(g, 3, 7, 9, 6, DOG);                        // body
    rect(g, 4, 7, 7, 1, DOG_L);                      // back ridge
    rect(g, 3, 12, 9, 1, DOG_D);                     // lower shade
    if (back) {
      rect(g, 6, 9, 3, 2, WHITE);                    // patch on the back
      if (f % 2 === 0) {                             // tail wags right, then left
        rect(g, 12, 8, 2, 2, DOG);
        rect(g, 13, 8, 1, 2, WHITE);
      } else {
        rect(g, 1, 8, 2, 2, DOG);
        rect(g, 1, 8, 1, 2, WHITE);
      }
    } else {
      rect(g, 6, 8, 3, 3, WHITE);                    // chest
    }

    rect(g, 4, 13, 2, lenL, DOG);                    // legs and paws
    rect(g, 4, 13 + lenL, 2, 1, DOG_D);
    rect(g, 9, 13, 2, lenR, DOG);
    rect(g, 9, 13 + lenR, 2, 1, DOG_D);
    return c;
  }

  // Toward or away from Acvi, Bolota shows the front or back view in every pose but sleep,
  // so standing still never turns him sideways.
  defineAnimal("bolota", function (pose, f, view) {
    if (pose === "sleep") return bolotaSleep(f);
    if (view !== "side") return bolotaFront(f, view, pose !== "walk");
    return bolotaSide(pose, f);
  });

  S.Sprites.animal = animal;
  S.Sprites.defineAnimal = defineAnimal;
  S.Sprites.gaitFor = gaitFor;
})(window.Semente);
