/* Semente Tardia - the maps, part 1 of 2: the house, the barn and the yard.
 * Part 2 (world_maps_fields.js) adds the Campo, the Açude, the road and the
 * map check. Load order: world.js, world_maps.js, world_maps_fields.js.
 *
 * Geography (walk exits are stepped on, the rest are doors used with E):
 *   casa <-> patio       front door of the house
 *   celeiro <-> patio    barn doors on the east side of the yard
 *   patio <-> campo      south gap of the yard fence [walk]
 *   campo <-> acude      east gap of the field [walk]
 *   patio <-> estrada    west gap [walk]. story.js only allows it on Day 21.
 *
 * Anchors are named positions, read with S.World.anchor(map, name):
 *   casa:     cida_stove, seat_pai, seat_mae, seat_acvi, seat_rafael,
 *             seat_bruna, seat_tiago, bolota_bed
 *   patio:    pai_yard, festa_pai, festa_mae, festa_nonato, festa_rafael,
 *             festa_bruna, festa_tiago, festa_acvi, galinha_1, galinha_2, galinha_3
 *   celeiro:  margarida, nuvem, rafael_barn, nonato_barn, pai_barn, bruna_loft
 *
 * Spawns are arrival points, read with S.World.spawn(map, name):
 *   casa: from_patio, bed
 *   patio: from_casa, from_celeiro, from_campo, from_estrada
 *   celeiro: from_patio
 *
 * Points are read with S.World.nearest(map, x, y, mode). Action points answer
 * E; observe points answer O.
 *
 * Margarida's stall is two stall sprites side by side (32 px), which fits her
 * 28 px body without changing sprites.js.
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  var W = S.World;

  // Outline of a rectangle, corners included. Used for fences and walls.
  function outline(B, m, code, x1, y1, x2, y2) {
    B.hline(m, code, x1, x2, y1);
    B.hline(m, code, x1, x2, y2);
    B.vline(m, code, x1, y1, y2);
    B.vline(m, code, x2, y1, y2);
  }

  // Shared with world_maps_fields.js.
  S.Maps = { outline: outline };

  // ---- Casa da Fazenda: indoor, 26 x 15 -----------------------------------
  // Kitchen (west), hall with the front door (middle), Acvi's bedroom (north
  // east) and a sitting corner (south east). Anything not painted stays wall.
  W.define("casa", { w: 26, h: 15, indoor: true, name: "map.casa", base: "W" }, function (m, B) {
    B.fill(m, "t", 1, 1, 10, 13);       // kitchen floor
    B.fill(m, "f", 12, 1, 3, 13);       // hall floor
    B.fill(m, "f", 16, 1, 9, 8);        // bedroom floor
    B.fill(m, "f", 16, 10, 9, 4);       // sitting corner floor
    B.fill(m, "r", 3, 5, 5, 5);         // dining rug
    B.fill(m, "r", 17, 5, 3, 3);        // bedroom rug

    B.fill(m, "f", 11, 7, 1, 2);        // opening: kitchen to hall
    B.put(m, "d", 15, 4);               // bedroom door
    B.put(m, "f", 15, 11);              // opening: hall to sitting corner
    B.put(m, "d", 12, 14);              // front door, in the south wall

    // Furniture. Props are drawn from their tile; blocked tiles stop the feet.
    B.prop(m, "stove", 2, 1);     B.block(m, 2, 1, 1, 1);
    B.prop(m, "shelf", 8, 1);     B.block(m, 8, 1, 1, 1);
    B.prop(m, "table", 5, 7);     B.block(m, 4, 7, 3, 1);     // dining table
    B.prop(m, "pane", 6, 0);
    B.prop(m, "bucket", 1, 4);

    B.prop(m, "pane", 18, 0);
    B.prop(m, "table", 18, 1);    B.block(m, 17, 1, 3, 1);    // desk under the window
    B.prop(m, "bed", 22, 3);      B.block(m, 21, 2, 3, 2);
    B.prop(m, "dogbed", 19, 6);

    B.prop(m, "pane", 25, 11);
    B.prop(m, "table", 20, 12);   B.block(m, 19, 12, 3, 1);
    B.prop(m, "bucket", 13, 12);

    B.room(m, "room.kitchen", 1, 1, 10, 13);
    B.room(m, "room.hall", 12, 1, 3, 13);
    B.room(m, "room.bedroom", 16, 1, 9, 8);

    B.point(m, "cida", 2, 2, { action: "talkCida", prompt: "prompt.kitchen" });
    B.point(m, "bed", 22, 4, { action: "sleep", prompt: "prompt.bed" });
    B.point(m, "desk", 18, 2, { action: "diary", prompt: "prompt.diary" });
    B.point(m, "dogbed", 19, 5, { observe: "observe.bolota" });

    B.exit(m, { tx: 12, ty: 14, mode: "door", to: "patio", spawn: "from_casa", prompt: "prompt.exit" });

    B.spawn(m, "from_patio", 12, 12);
    B.spawn(m, "bed", 22, 4);

    B.anchor(m, "cida_stove", 2, 2);
    B.anchor(m, "seat_pai", 4, 6);
    B.anchor(m, "seat_bruna", 6, 6);
    B.anchor(m, "seat_rafael", 4, 8);
    B.anchor(m, "seat_tiago", 6, 8);
    B.anchor(m, "seat_mae", 2, 7);
    B.anchor(m, "seat_acvi", 8, 7);
    B.anchor(m, "bolota_bed", 19, 6);
  });

  // ---- Celeiro: indoor barn, 24 x 16 --------------------------------------
  // Margarida's stall (west), Nuvem's pen (east), hay bales at the back.
  W.define("celeiro", { w: 24, h: 16, indoor: true, name: "map.celeiro", base: "B" }, function (m, B) {
    B.fill(m, "z", 1, 1, 22, 14);       // straw floor
    B.fill(m, "D", 11, 15, 2, 1);       // double doors to the yard

    // Margarida's stall: two stall sprites side by side
    B.prop(m, "stall", 3, 4);
    B.prop(m, "stall", 4, 4);
    B.block(m, 3, 4, 2, 1);

    // Nuvem's pen: fence on the outline, with a gap in the bottom side
    outline(B, m, "y", 15, 5, 21, 10);
    B.put(m, "z", 18, 10);

    // Hay bales at the back
    B.prop(m, "hay", 19, 2);      B.block(m, 19, 2, 1, 1);
    B.prop(m, "hay", 21, 2);      B.block(m, 21, 2, 1, 1);

    B.prop(m, "pane", 8, 0);
    B.prop(m, "pane", 14, 0);
    B.prop(m, "barrel", 1, 13);   B.block(m, 1, 13, 1, 1);
    B.prop(m, "bucket", 7, 13);
    B.prop(m, "bucket_full", 6, 12);

    B.room(m, "room.stalls", 2, 2, 4, 5);
    B.room(m, "room.pen", 15, 5, 7, 6);

    B.point(m, "milk", 3, 5, { action: "milk", prompt: "prompt.milk" });
    B.point(m, "cow", 5, 5, { observe: "observe.margarida" });
    B.point(m, "care", 18, 9, { action: "care", prompt: "prompt.care" });
    B.point(m, "lamb", 18, 7, { observe: "observe.nuvem.ok" });

    B.exit(m, { tx: 12, ty: 15, mode: "door", to: "patio", spawn: "from_celeiro", prompt: "prompt.exit" });

    B.spawn(m, "from_patio", 12, 14);

    B.anchor(m, "margarida", 3, 3);
    B.anchor(m, "nuvem", 18, 7);
    B.anchor(m, "rafael_pen", 17, 8);
    B.anchor(m, "rafael_barn", 2, 5);
    B.anchor(m, "nonato_barn", 8, 11);
    B.anchor(m, "pai_barn", 17, 3);
    B.anchor(m, "bruna_loft", 20, 2);
  });

  // ---- Pátio: outdoor yard, 40 x 26 ---------------------------------------
  // House to the north, barn to the east, coop to the west. A fence encloses
  // the yard, with a gap to the south (the Campo) and one to the west (the road).
  W.define("patio", { w: 40, h: 26, indoor: false, name: "map.patio", base: "g" }, function (m, B) {
    outline(B, m, "x", 0, 0, 39, 25);
    B.fill(m, "p", 19, 25, 2, 1);       // south gap
    B.fill(m, "p", 19, 18, 2, 7);       // path up from the south gap
    B.fill(m, "p", 0, 12, 1, 2);        // west gap
    B.fill(m, "p", 1, 12, 6, 2);        // path from the west gap
    B.ellipse(m, "p", 20, 13, 13, 8);   // the dirt yard

    B.prop(m, "house", 12, 6);    B.block(m, 9, 4, 7, 3);
    B.prop(m, "barn", 31, 11);    B.block(m, 27, 8, 9, 4);
    B.prop(m, "coop", 6, 17);     B.block(m, 5, 16, 3, 2);

    B.prop(m, "tree", 3, 3);      B.block(m, 3, 3, 1, 1);
    B.prop(m, "tree", 36, 4);     B.block(m, 36, 4, 1, 1);
    B.prop(m, "tree", 4, 22);     B.block(m, 4, 22, 1, 1);
    B.prop(m, "tree", 35, 21);    B.block(m, 35, 21, 1, 1);
    B.prop(m, "bush", 8, 8);      B.block(m, 8, 8, 1, 1);
    B.prop(m, "bush", 32, 8);     B.block(m, 32, 8, 1, 1);
    B.prop(m, "bush", 9, 18);     B.block(m, 9, 18, 1, 1);
    B.prop(m, "bush", 30, 19);    B.block(m, 30, 19, 1, 1);
    B.prop(m, "bush", 13, 22);    B.block(m, 13, 22, 1, 1);
    B.prop(m, "hay", 36, 13);     B.block(m, 36, 13, 1, 1);
    B.prop(m, "barrel", 26, 21);  B.block(m, 26, 21, 1, 1);
    B.prop(m, "sign", 17, 22);    B.block(m, 17, 22, 1, 1);
    B.prop(m, "bucket_full", 22, 23);

    B.point(m, "coop", 6, 18, { action: "feed", prompt: "prompt.feed" });
    B.point(m, "hens", 8, 19, { observe: "observe.galinhas" });
    B.point(m, "sky", 20, 11, { observe: "observe.sky.basic" });

    B.exit(m, { tx: 12, ty: 7, mode: "door", to: "casa", spawn: "from_patio", prompt: "prompt.door" });
    B.exit(m, { tx: 31, ty: 12, mode: "door", to: "celeiro", spawn: "from_patio", prompt: "prompt.barn" });
    B.exit(m, { tx: 19, ty: 25, w: 2, h: 1, mode: "walk", to: "campo", spawn: "from_patio" });
    B.exit(m, { tx: 0, ty: 12, w: 1, h: 2, mode: "walk", to: "estrada", spawn: "from_patio" });

    B.spawn(m, "from_casa", 12, 8);
    B.spawn(m, "from_celeiro", 31, 13);
    B.spawn(m, "from_campo", 19, 23);
    B.spawn(m, "from_estrada", 3, 12);

    B.anchor(m, "pai_yard", 20, 11);
    B.anchor(m, "festa_pai", 20, 14);
    B.anchor(m, "festa_mae", 17, 14);
    B.anchor(m, "festa_nonato", 23, 14);
    B.anchor(m, "festa_rafael", 14, 15);
    B.anchor(m, "festa_bruna", 26, 15);
    B.anchor(m, "festa_tiago", 17, 17);
    B.anchor(m, "festa_acvi", 20, 16);
    B.anchor(m, "galinha_1", 4, 16);
    B.anchor(m, "galinha_2", 9, 19);
    B.anchor(m, "galinha_3", 3, 20);
  });
})(window.Semente);
