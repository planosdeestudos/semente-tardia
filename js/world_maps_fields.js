/* Semente Tardia - the maps, part 2 of 3: the Campo, the Açude e mangueira,
 * and the Estrada. Load order: world.js, world_maps.js, world_maps_fields.js,
 * world_maps_check.js. Part 1 defines S.Maps.outline, which this file uses.
 *
 * Walk gaps (stepped on; the arrival spawn is listed):
 *   patio -> campo    tiles (19..20, 25)   arrives at campo "from_patio"
 *   campo -> patio    tiles (19..20, 0)    arrives at patio "from_campo"
 *   campo -> acude    tiles (39, 12..13)   arrives at acude "from_campo"
 *   acude -> campo    tiles (0, 12..13)    arrives at campo "from_acude"
 *   patio -> estrada  tiles (0, 12..13)    arrives at estrada "from_patio"
 *                     story.js keeps this gap closed until the endings.
 *   estrada -> patio  tiles (47, 5..6)     arrives at patio "from_estrada"
 *
 * Anchors (read with S.World.anchor(map, name)):
 *   campo:   tiago_cerca, pai_watch, bruna_roca, tiago_lenha, nonato_lesson, rafael_horta
 *   acude:   acvi_sit, bolota_sit, cida_hug, acvi_pond, pai_pond
 *   estrada: bus_stop, gate, cida_gate
 *
 * Desafio da água, in the Açude (map.race):
 *   start: point "poco" (the well, action "race"), standing at tile (4, 10).
 *   goal:  the trough, standing at tile (19, 10). The finish counts 10 px
 *          short of it (WATER.FINISH_RADIUS).
 *   Acvi is moved to the start when the race begins, so every run starts
 *   from the same spot.
 *   Two routes that matter, lengths approximate:
 *     short  straight along row 10, through the gap under the mango tree.
 *            240 px of dry path, 230 px to the finish. Its zone is map.race.shortcut.
 *     north  around the north end of the fence, along row 8 on dry grass.
 *            About 300 px (19 tiles). The mud band (rows 5..7) is beside it.
 *     The south route, around the south end of the fence, is much longer.
 *   Race time is the real seconds from the first step to the finish, times
 *   Config.WATER.RACE_SCALE. Carrying and mud already slow the walk, so the
 *   clock needs no extra rule.
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  var W = S.World;
  var outline = S.Maps.outline;

  // ---- Campo: outdoor pasture, 40 x 26 ------------------------------------
  // Horta (north-west) and roça (north-east) are fenced farm beds on either
  // side of the north path. Each bed is 5 x 4 plots (B.bed) that farm.js plants;
  // each fence has one gap, so Acvi can walk in. The woodpile is in the
  // south-west. The east-west path crosses the middle of the field to the east gap.
  W.define("campo", { w: 40, h: 26, indoor: false, name: "map.campo", base: "g" }, function (m, B) {
    outline(B, m, "x", 0, 0, 39, 25);         // outer fence
    B.fill(m, "p", 19, 0, 2, 1);              // north gap, to the yard
    B.fill(m, "p", 39, 12, 1, 2);             // east gap, to the Açude
    B.fill(m, "p", 19, 1, 2, 11);             // north path, from the gap
    B.fill(m, "p", 1, 12, 38, 2);             // east-west path

    outline(B, m, "x", 2, 2, 11, 8);          // horta fence
    B.put(m, "p", 11, 5);                     // horta gate, on the east side
    B.bed(m, "horta", 4, 3, 5, 4);            // horta beds: 5 x 4 plots
    outline(B, m, "x", 22, 2, 36, 9);         // roça fence
    B.fill(m, "p", 29, 9, 1, 3);              // roça gate, on the south side, down to the path
    B.bed(m, "roca", 27, 4, 5, 4);            // roça beds: 5 x 4 plots, centred on the gate

    B.prop(m, "woodpile", 4, 17);  B.block(m, 3, 16, 3, 2);
    B.prop(m, "stump", 9, 17);     B.block(m, 9, 17, 1, 1);
    B.prop(m, "barrel", 13, 4);    B.block(m, 13, 4, 1, 1);
    B.prop(m, "sign", 17, 11);     B.block(m, 17, 11, 1, 1);
    B.prop(m, "bush", 17, 7);      B.block(m, 17, 7, 1, 1);
    B.prop(m, "hay", 14, 20);      B.block(m, 14, 20, 1, 1);
    B.prop(m, "tree", 6, 22);      B.block(m, 6, 22, 1, 1);
    B.prop(m, "tree", 34, 19);     B.block(m, 34, 19, 1, 1);
    B.prop(m, "bush", 25, 23);     B.block(m, 25, 23, 1, 1);
    B.prop(m, "bush", 30, 21);     B.block(m, 30, 21, 1, 1);

    B.point(m, "horta", 12, 5, { action: "water", prompt: "prompt.water", observe: "observe.horta" });
    B.point(m, "roca", 29, 10, { action: "harvest", prompt: "prompt.harvest", observe: "observe.colheita" });
    B.point(m, "cerca", 17, 1, { action: "fence", prompt: "prompt.fence", observe: "observe.cerca" });
    B.point(m, "lenha", 9, 18, { action: "wood", prompt: "prompt.wood" });
    B.point(m, "ceu", 27, 16, { observe: "observe.sky.basic" });

    B.exit(m, { tx: 19, ty: 0, w: 2, h: 1, mode: "walk", to: "patio", spawn: "from_campo" });
    B.exit(m, { tx: 39, ty: 12, w: 1, h: 2, mode: "walk", to: "acude", spawn: "from_campo" });

    B.spawn(m, "from_patio", 19, 3);
    B.spawn(m, "from_acude", 36, 12);

    B.room(m, "room.horta", 12, 2, 3, 7);
    B.room(m, "room.roca", 21, 1, 17, 10);

    B.anchor(m, "tiago_cerca", 16, 2);
    B.anchor(m, "pai_watch", 17, 4);
    B.anchor(m, "bruna_roca", 30, 11);
    B.anchor(m, "tiago_lenha", 10, 19);
    B.anchor(m, "nonato_lesson", 25, 15);
    B.anchor(m, "rafael_horta", 14, 6);
  });

  // ---- Açude e mangueira: outdoor pond and orchard, 26 x 22 ---------------
  // The pond sits north-west, with a mud band south of it. A fence runs
  // south from the mud band with one gap at row 10, under the mango tree.
  // The trough stands east of the fence. The race runs from the well to the
  // trough (see the header for the three routes).
  W.define("acude", { w: 26, h: 22, indoor: false, name: "map.acude", base: "g" }, function (m, B) {
    outline(B, m, "x", 0, 0, 25, 21);         // outer fence
    B.fill(m, "p", 0, 12, 1, 2);              // west gap, to the campo
    B.fill(m, "p", 1, 12, 3, 2);              // path from the gap

    B.fill(m, "m", 4, 5, 13, 3);              // mud band, rows 5..7
    B.ellipse(m, "w", 6, 3, 3, 2);            // small pond
    B.vline(m, "x", 12, 9, 9);                // fence, north of the gap
    B.vline(m, "x", 12, 11, 15);              // fence, south of the gap
    B.fill(m, "p", 12, 10, 8, 1);             // worn path under the mango, row 10

    B.prop(m, "mango", 13, 12);     B.block(m, 13, 11, 1, 2);   // trunk
    B.prop(m, "well", 2, 10);       B.block(m, 2, 10, 2, 1);
    B.prop(m, "trough", 21, 10);    B.block(m, 20, 10, 3, 1);
    B.prop(m, "bucket_full", 23, 11); B.block(m, 23, 11, 1, 1);
    B.prop(m, "tree", 22, 3);       B.block(m, 22, 3, 1, 1);
    B.prop(m, "bush", 4, 19);       B.block(m, 4, 19, 1, 1);
    B.prop(m, "bush", 10, 20);      B.block(m, 10, 20, 1, 1);
    B.prop(m, "bush", 18, 19);      B.block(m, 18, 19, 1, 1);
    B.prop(m, "bush", 23, 16);      B.block(m, 23, 16, 1, 1);

    B.point(m, "poco", 4, 10, { action: "race", prompt: "prompt.race" });
    B.point(m, "descanso", 14, 12, { action: "rest", prompt: "prompt.rest" });
    B.point(m, "caminho", 11, 10, { observe: "observe.path" });
    B.point(m, "ceu", 8, 14, { observe: "observe.sky.basic" });

    B.exit(m, { tx: 0, ty: 12, w: 1, h: 2, mode: "walk", to: "campo", spawn: "from_acude" });
    B.spawn(m, "from_campo", 3, 12);

    B.room(m, "room.mangueira", 12, 8, 6, 6);

    B.anchor(m, "acvi_sit", 15, 12);
    B.anchor(m, "bolota_sit", 16, 12);
    B.anchor(m, "cida_hug", 15, 13);
    B.anchor(m, "acvi_pond", 6, 7);
    B.anchor(m, "pai_pond", 9, 8);

    B.race(m, { tx: 4, ty: 10 }, { tx: 19, ty: 10 }, { tx: 12, ty: 10, tw: 1, th: 1 });
  });

  // ---- Estrada: dirt road, 48 x 14. Used only in the endings. -------------
  // The road runs east to west. Fences line both sides of its east end, so
  // the lane between them is the farm's road, and its west mouth is the gate.
  // The bus shelter stands north of the road.
  W.define("estrada", { w: 48, h: 14, indoor: false, name: "map.estrada", base: "g" }, function (m, B) {
    B.fill(m, "p", 0, 5, 48, 4);              // the road, rows 5..8
    B.hline(m, "x", 36, 47, 4);               // farm fence, north side
    B.hline(m, "x", 36, 47, 9);               // farm fence, south side
    B.vline(m, "x", 0, 4, 9);                 // west end closed
    B.vline(m, "x", 47, 7, 8);                // east edge closed below the walk gap

    B.prop(m, "ponto", 32, 4);      B.block(m, 31, 4, 3, 1);
    B.prop(m, "tree", 5, 2);        B.block(m, 5, 2, 1, 1);
    B.prop(m, "tree", 13, 11);      B.block(m, 13, 11, 1, 1);
    B.prop(m, "tree", 22, 2);       B.block(m, 22, 2, 1, 1);
    B.prop(m, "tree", 27, 12);      B.block(m, 27, 12, 1, 1);
    B.prop(m, "bush", 9, 10);       B.block(m, 9, 10, 1, 1);
    B.prop(m, "bush", 17, 3);       B.block(m, 17, 3, 1, 1);
    B.prop(m, "bush", 40, 11);      B.block(m, 40, 11, 1, 1);
    B.prop(m, "hay", 44, 11);       B.block(m, 44, 11, 1, 1);

    B.exit(m, { tx: 47, ty: 5, w: 1, h: 2, mode: "walk", to: "patio", spawn: "from_estrada" });
    B.spawn(m, "from_patio", 42, 6);

    B.anchor(m, "bus_stop", 31, 6);
    B.anchor(m, "gate", 36, 6);
    B.anchor(m, "cida_gate", 40, 6);
  });
})(window.Semente);
