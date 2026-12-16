/* Semente Tardia - scenery pixel art, drawn in code once and cached.
 * Each sprite is a canvas with anchorX / anchorY set to the pixel that sits on a
 * world position: the base of a building, or the feet of a person or animal.
 * Place one with S.Sprites.draw(g, img, x, y, flip). flip mirrors it for left-facing.
 *
 *   tile(name)          16x16. Names: grass grass2 path soil mud water0 water1
 *                       soil_raw (unworked ground) soil_stubble (harvested plot)
 *                       floor_wood floor_wood2 floor_tile floor_straw floor_rug
 *                       wall_plaster wall_barn door door_barn fence
 *   fence(mask)         16x16 fence joined to the fence tiles beside it. Bits: 1 north,
 *                       2 east, 4 south, 8 west. Overlay fences use it (world.js).
 *   prop(name)          Names: mango tree bush house barn coop well trough hay
 *                       table stove shelf bed dogbed stall pane bucket bucket_full
 *                       shadow shadow_big
 *   crop(kind, state)   16x16. kind "pumpkin" | "corn". state "seed" | "sprout" | "green"
 *                       (growing) | "ripe" | "over". Seed and sprout are small plants.
 *   symbol(index)       10x10 fence symbols 0..3: triangle, square, circle, diamond
 *   cloud(variant)      40x18, variant 0..2
 *   draw(g, img, x, y, flip)
 *
 * People and animals are in characters.js, which adds them to S.Sprites.
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  // ---- Palette -------------------------------------------------------------------
  var INK = "#2a1f1a", WHITE = "#f5f1e6", CREAM = "#f5efe0", WOOL = "#d9d3c2";
  var GRASS = "#6a9b3c", GRASS_D = "#4f7d2c", GRASS_L = "#8dbd55", LEAF = "#3f7d3a";
  var PATH = "#c9a66b", PATH_D = "#b08d55", PATH_L = "#dcbc85";
  var SOIL = "#8b5e3c", SOIL_D = "#6e4628", SOIL_L = "#a0703f";
  var WOOD = "#8b5e3c", WOOD_D = "#6b4a2b", WOOD_L = "#a0703f";
  var STRAW = "#e8c76a", STRAW_D = "#c9a24a", STRAW_L = "#f5dd8a";
  var RED = "#c4352b", RED_D = "#7c2a22", RED_DD = "#5a1f19";
  var WASH = "#f2ead8", WASH_D = "#d9d0b8", STONE = "#c9bfa9";
  var WATER = "#3e7fa8", WATER_L = "#8fd3f4", WATER_D = "#2b4f6b";
  var MUD = "#6b4a2b", MUD_D = "#4c3420", MUD_L = "#8a6238";
  var TILE_A = "#e9efe9", TILE_B = "#cfe0e6", GROUT = "#b9b2a0";
  var RUG = "#9c4d3c", GOLD = "#e8c76a";
  var ORANGE = "#f2a22e", PINK = "#e8705a";
  var SLATE = "#5a5f66", SLATE_L = "#7a8088";
  var GLASS = "#8fd3f4", FRAME = "#3d2517", ROOF = "#a85a3a";
  var METAL = "#9aa3a8", METAL_D = "#6e767c";
  var RAW = "#a08b66", RAW_D = "#7a6748", RAW_L = "#bca98a";   // dry, unworked ground
  var WEED = "#5f7a32", WEED_L = "#7d9a45";
  var SHADOW = "rgba(0,0,0,0.2)";

  // ---- Helpers -------------------------------------------------------------------

  function canvas(w, h, ax, ay) {
    var c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    c.anchorX = ax || 0;
    c.anchorY = ay || 0;
    return c;
  }

  function rect(g, x, y, w, h, color) {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  }

  function dot(g, x, y, color) {
    g.fillStyle = color;
    g.fillRect(x, y, 1, 1);
  }

  // Filled ellipse, drawn one row at a time so the edges stay crisp.
  function ellipse(g, cx, cy, rx, ry, color) {
    g.fillStyle = color;
    for (var dy = -ry; dy <= ry; dy++) {
      var t = ry > 0 ? (dy * dy) / (ry * ry) : 0;
      var half = Math.floor(rx * Math.sqrt(1 - t) + 0.5);
      g.fillRect(cx - half, cy + dy, half * 2 + 1, 1);
    }
  }

  // Deterministic pseudo-random value in [0, 1) for a pixel.
  function noise(x, y, seed) {
    var n = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(seed + 1, 2147483629);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  // A darker version of a #rrggbb color. f is 0..1.
  function shade(hex, f) {
    var n = parseInt(hex.slice(1), 16);
    var r = Math.round(((n >> 16) & 255) * f);
    var gr = Math.round(((n >> 8) & 255) * f);
    var b = Math.round((n & 255) * f);
    return "rgb(" + r + "," + gr + "," + b + ")";
  }

  // Draws img with its anchor on (x, y). With flip, it is mirrored around the anchor.
  function draw(g, img, x, y, flip) {
    var dy = Math.round(y - img.anchorY);
    if (!flip) {
      g.drawImage(img, Math.round(x - img.anchorX), dy);
      return;
    }
    // Column c lands on x + anchorX + 1 - c, so the anchor pixel stays on (x, y).
    g.save();
    g.translate(Math.round(x + img.anchorX) + 1, dy);
    g.scale(-1, 1);
    g.drawImage(img, 0, 0);
    g.restore();
  }

  var missingImg = null;

  // Magenta square for an unknown name, easy to spot while developing.
  function missing() {
    if (!missingImg) {
      missingImg = canvas(8, 8);
      rect(missingImg.getContext("2d"), 0, 0, 8, 8, "#ff00ff");
    }
    return missingImg;
  }

  // ---- Tiles (16x16) -------------------------------------------------------------

  // Base color scattered with darker and lighter pixels.
  function speckled(base, dark, light, density, seed) {
    var c = canvas(16, 16), g = c.getContext("2d");
    rect(g, 0, 0, 16, 16, base);
    for (var y = 0; y < 16; y++) {
      for (var x = 0; x < 16; x++) {
        var r = noise(x, y, seed);
        if (r < density) dot(g, x, y, dark);
        else if (r > 1 - density * 0.6) dot(g, x, y, light);
      }
    }
    return c;
  }

  function waterTile(frame) {
    var c = canvas(16, 16), g = c.getContext("2d");
    rect(g, 0, 0, 16, 16, WATER);
    for (var i = 0; i < 3; i++) {
      rect(g, (i * 5 + frame * 4 + 2) % 12, 3 + i * 5, 3, 1, WATER_L);   // ripples drift
    }
    for (var y = 0; y < 16; y++) {
      for (var x = 0; x < 16; x++) {
        if (noise(x, y, 11) > 0.94) dot(g, x, y, WATER_D);
      }
    }
    return c;
  }

  function soilTile() {
    var c = canvas(16, 16), g = c.getContext("2d");
    rect(g, 0, 0, 16, 16, SOIL);
    for (var y = 0; y < 16; y += 4) {
      rect(g, 0, y, 16, 1, SOIL_L);        // furrow, lit edge
      rect(g, 0, y + 3, 16, 1, SOIL_D);    // furrow, shadow
    }
    return c;
  }

  // Unworked ground: dry, dusty earth with cracks and a few weed tufts.
  // It looks nothing like prepared soil, which has furrows.
  function weedTuft(g, x, y) {
    dot(g, x - 1, y, WEED);
    dot(g, x, y - 1, WEED_L);
    dot(g, x + 1, y, WEED);
    dot(g, x, y, WEED);
  }

  function rawSoilTile() {
    var c = canvas(16, 16), g = c.getContext("2d");
    rect(g, 0, 0, 16, 16, RAW);
    for (var y = 0; y < 16; y++) {
      for (var x = 0; x < 16; x++) {
        var r = noise(x, y, 23);
        if (r < 0.12) dot(g, x, y, RAW_D);
        else if (r > 0.9) dot(g, x, y, RAW_L);
      }
    }
    rect(g, 3, 5, 4, 1, RAW_D);                 // cracks in the dry earth
    rect(g, 4, 6, 1, 2, RAW_D);
    rect(g, 10, 11, 3, 1, RAW_D);
    rect(g, 12, 12, 1, 2, RAW_D);
    weedTuft(g, 2, 13);
    weedTuft(g, 12, 3);
    return c;
  }

  // Harvested plot: prepared soil with cut straw stubs left standing.
  function stubbleTile() {
    var c = soilTile(), g = c.getContext("2d");
    var stubs = [[2, 2], [7, 1], [12, 5], [4, 9], [10, 10], [14, 13], [1, 14], [8, 13]];
    for (var i = 0; i < stubs.length; i++) {
      rect(g, stubs[i][0], stubs[i][1], 1, 2, STRAW_D);
      dot(g, stubs[i][0], stubs[i][1], STRAW_L);
    }
    return c;
  }

  function woodFloor(seed) {
    var c = canvas(16, 16), g = c.getContext("2d");
    rect(g, 0, 0, 16, 16, WOOD_L);
    for (var row = 0; row < 4; row++) {
      rect(g, 0, row * 4 + 3, 16, 1, SOIL_D);                     // plank seam
      rect(g, (row * 7 + seed * 5) % 16, row * 4, 1, 3, SOIL_D);  // staggered joint
    }
    return c;
  }

  function kitchenTile() {
    var c = canvas(16, 16), g = c.getContext("2d");
    rect(g, 0, 0, 16, 16, TILE_A);
    rect(g, 8, 0, 8, 8, TILE_B);
    rect(g, 0, 8, 8, 8, TILE_B);
    rect(g, 0, 0, 16, 1, GROUT);
    rect(g, 0, 0, 1, 16, GROUT);
    return c;
  }

  function rugTile() {
    var c = canvas(16, 16), g = c.getContext("2d");
    rect(g, 0, 0, 16, 16, RUG);
    rect(g, 0, 0, 16, 1, GOLD);
    rect(g, 0, 15, 16, 1, GOLD);
    rect(g, 0, 0, 1, 16, GOLD);
    rect(g, 15, 0, 1, 16, GOLD);
    rect(g, 6, 6, 4, 4, GOLD);
    rect(g, 7, 7, 2, 2, RUG);
    return c;
  }

  function plasterWall() {
    var c = canvas(16, 16), g = c.getContext("2d");
    rect(g, 0, 0, 16, 16, WASH);
    rect(g, 0, 0, 16, 1, STONE);      // ceiling line
    rect(g, 0, 11, 16, 1, WOOD);      // chair rail
    rect(g, 0, 12, 16, 4, WASH_D);    // wainscot
    rect(g, 7, 12, 1, 4, STONE);      // panel joint
    return c;
  }

  function barnWall() {
    var c = canvas(16, 16), g = c.getContext("2d");
    rect(g, 0, 0, 16, 16, RED);
    for (var x = 0; x < 16; x += 4) rect(g, x, 0, 1, 16, RED_D);   // plank seams
    rect(g, 0, 0, 16, 1, RED_DD);
    rect(g, 0, 15, 16, 1, RED_DD);
    return c;
  }

  function doorTile(wall, panel) {
    var c = canvas(16, 16), g = c.getContext("2d");
    rect(g, 0, 0, 16, 16, wall);
    rect(g, 3, 1, 10, 15, FRAME);
    rect(g, 4, 2, 8, 14, panel);
    rect(g, 4, 7, 8, 1, WOOD_D);
    rect(g, 4, 12, 8, 1, WOOD_D);
    rect(g, 9, 9, 1, 2, GOLD);        // knob
    return c;
  }

  // ---- Fence (16x16), joined to the fence tiles beside it -------------------------
  // The mask has one bit for each side that holds another fence tile:
  // 1 north, 2 east, 4 south, 8 west. Every tile has a post. Rails run from the
  // post toward each joined east or west side. The post reaches the top edge when
  // the tile to the north is fence, so a north-south run reads as one line. An open
  // side (a gap, the edge of the map, or any other tile) ends at the post.
  var fenceCache = [];

  function fenceSprite(mask) {
    var c = canvas(16, 16), g = c.getContext("2d");
    var north = mask & 1, east = mask & 2, west = mask & 8;
    if (east || west) {
      var x0 = west ? 0 : 6, x1 = east ? 16 : 9;   // from the post to each joined side
      rect(g, x0, 5, x1 - x0, 1, WOOD_L);          // top rail
      rect(g, x0, 6, x1 - x0, 1, WOOD_D);
      rect(g, x0, 10, x1 - x0, 1, WOOD_L);         // bottom rail
      rect(g, x0, 11, x1 - x0, 1, WOOD_D);
    }
    var y0 = north ? 0 : 2;                        // a cap above the rails, unless joined
    rect(g, 6, y0, 3, 16 - y0, WOOD);              // post, down to the tile's bottom edge
    rect(g, 6, y0, 1, 16 - y0, WOOD_L);
    rect(g, 8, y0, 1, 16 - y0, WOOD_D);
    return c;
  }

  // The fence sprite for a join mask (0..15), made on first use.
  function fence(mask) {
    var k = mask & 15;
    if (!fenceCache[k]) fenceCache[k] = fenceSprite(k);
    return fenceCache[k];
  }

  // Name lookup for the tile list: a fence with no neighbours.
  function fenceTile() {
    return fence(0);
  }

  var TILES = {
    grass: function () { return speckled(GRASS, GRASS_D, GRASS_L, 0.1, 1); },
    grass2: function () { return speckled(GRASS, GRASS_D, GRASS_L, 0.1, 7); },
    path: function () { return speckled(PATH, PATH_D, PATH_L, 0.12, 3); },
    mud: function () { return speckled(MUD, MUD_D, MUD_L, 0.14, 5); },
    soil: soilTile,
    soil_raw: rawSoilTile,
    soil_stubble: stubbleTile,
    water0: function () { return waterTile(0); },
    water1: function () { return waterTile(1); },
    floor_wood: function () { return woodFloor(0); },
    floor_wood2: function () { return woodFloor(1); },
    floor_tile: kitchenTile,
    floor_straw: function () { return speckled(STRAW, STRAW_D, STRAW_L, 0.1, 9); },
    floor_rug: rugTile,
    wall_plaster: plasterWall,
    wall_barn: barnWall,
    door: function () { return doorTile(WASH, WOOD); },
    door_barn: function () { return doorTile(RED, WOOD_D); },
    fence: fenceTile
  };

  // ---- Props: trees, buildings, furniture, shadows --------------------------------

  // Mango tree (fruit = true) or a plain shade tree. 48x50, trunk base on the anchor.
  function treeSprite(fruit) {
    var c = canvas(48, 50, 24, 47), g = c.getContext("2d");
    ellipse(g, 24, 47, 19, 2, SHADOW);
    rect(g, 21, 28, 6, 19, WOOD_D);            // trunk
    rect(g, 25, 28, 2, 19, "#5a3a22");
    rect(g, 17, 45, 14, 2, "#5a3a22");         // roots
    ellipse(g, 24, 20, 14, 13, "#2f6a30");     // canopy: dark base, then lighter clumps
    ellipse(g, 14, 27, 9, 8, "#2f6a30");
    ellipse(g, 34, 27, 9, 8, "#2f6a30");
    ellipse(g, 24, 16, 11, 10, LEAF);
    ellipse(g, 17, 21, 6, 6, LEAF);
    ellipse(g, 31, 20, 6, 6, LEAF);
    ellipse(g, 20, 12, 5, 4, "#4f8f45");       // light from the top left
    if (fruit) {
      var spots = [[11, 26], [17, 31], [31, 30], [37, 26], [25, 30], [21, 21], [33, 16]];
      for (var i = 0; i < spots.length; i++) {
        ellipse(g, spots[i][0], spots[i][1], 1, 2, ORANGE);
        dot(g, spots[i][0] + 1, spots[i][1] - 1, RED);   // blush
      }
    }
    return c;
  }

  function bushSprite() {
    var c = canvas(16, 12, 8, 11), g = c.getContext("2d");
    ellipse(g, 8, 10, 7, 1, SHADOW);
    ellipse(g, 8, 5, 6, 4, "#2f6a30");
    ellipse(g, 6, 4, 3, 2, LEAF);
    dot(g, 11, 7, RED);
    dot(g, 4, 7, RED);
    return c;
  }

  // A window with frame, glass and cross bars. (x, y) is its top-left corner.
  function windowAt(g, x, y) {
    rect(g, x, y, 14, 15, FRAME);
    rect(g, x + 1, y + 1, 12, 13, GLASS);
    rect(g, x + 6, y + 1, 2, 13, CREAM);
    rect(g, x + 1, y + 7, 12, 1, CREAM);
    rect(g, x - 1, y + 15, 16, 2, STONE);   // sill
  }

  function houseSprite() {
    var c = canvas(112, 76, 56, 69), g = c.getContext("2d");
    rect(g, 6, 32, 100, 38, WASH);
    rect(g, 6, 32, 2, 38, WASH_D);
    rect(g, 104, 32, 2, 38, WASH_D);
    rect(g, 0, 0, 112, 31, ROOF);               // tiled roof
    for (var y = 3; y < 30; y += 4) rect(g, 0, y, 112, 1, RED_D);
    rect(g, 0, 30, 112, 3, "#6b3a24");          // eaves
    rect(g, 3, 70, 106, 6, STONE);              // base
    windowAt(g, 18, 40);
    windowAt(g, 80, 40);
    rect(g, 49, 44, 14, 26, FRAME);             // door
    rect(g, 51, 46, 10, 24, WOOD);
    rect(g, 51, 56, 10, 1, WOOD_D);
    rect(g, 58, 58, 1, 2, GOLD);
    return c;
  }

  function barnSprite() {
    var c = canvas(120, 84, 60, 80), g = c.getContext("2d");
    rect(g, 0, 0, 120, 30, SLATE);              // roof
    for (var y = 4; y < 28; y += 5) rect(g, 0, y, 120, 1, "#4a4f55");
    rect(g, 0, 0, 120, 2, SLATE_L);
    rect(g, 0, 28, 120, 3, "#3d4248");          // eaves
    rect(g, 4, 31, 112, 46, RED);               // walls
    for (var x = 4; x < 116; x += 8) rect(g, x, 31, 1, 46, RED_D);
    rect(g, 4, 77, 112, 4, STONE);              // base
    rect(g, 50, 36, 20, 14, FRAME);             // hayloft window
    rect(g, 52, 38, 16, 10, INK);
    rect(g, 59, 38, 2, 10, CREAM);
    rect(g, 52, 42, 16, 2, CREAM);
    rect(g, 34, 48, 52, 30, FRAME);             // double doors
    rect(g, 36, 50, 23, 27, WOOD);
    rect(g, 61, 50, 23, 27, WOOD);
    rect(g, 59, 50, 2, 27, INK);
    for (var t = 0; t < 26; t++) {              // cross braces on both doors
      var off = Math.round(t * 22 / 25);
      dot(g, 36 + off, 50 + t, WOOD_D);
      dot(g, 58 - off, 50 + t, WOOD_D);
      dot(g, 61 + off, 50 + t, WOOD_D);
      dot(g, 83 - off, 50 + t, WOOD_D);
    }
    dot(g, 57, 64, GOLD);
    dot(g, 62, 64, GOLD);
    return c;
  }

  function coopSprite() {
    var c = canvas(40, 36, 20, 33), g = c.getContext("2d");
    rect(g, 0, 0, 40, 10, WOOD_D);              // roof
    for (var y = 2; y < 9; y += 3) rect(g, 0, y, 40, 1, "#5a3a22");
    rect(g, 0, 9, 40, 2, "#4a2f1c");
    rect(g, 3, 11, 34, 23, WOOD_L);             // walls
    for (var x = 3; x < 37; x += 5) rect(g, x, 11, 1, 23, WOOD);
    rect(g, 14, 22, 12, 12, INK);               // hole for the hens
    rect(g, 15, 30, 10, 2, STRAW);
    rect(g, 27, 16, 7, 6, FRAME);               // nest box
    dot(g, 29, 18, CREAM);
    dot(g, 31, 19, CREAM);
    return c;
  }

  function wellSprite() {
    var c = canvas(24, 26, 12, 25), g = c.getContext("2d");
    ellipse(g, 12, 25, 9, 1, SHADOW);
    rect(g, 3, 4, 2, 12, WOOD);                 // posts
    rect(g, 19, 4, 2, 12, WOOD);
    rect(g, 0, 0, 24, 5, RED);                  // little roof
    rect(g, 0, 4, 24, 1, RED_D);
    rect(g, 11, 5, 1, 7, PATH);                 // rope
    ellipse(g, 12, 18, 7, 5, STONE);            // stone ring
    ellipse(g, 12, 17, 4, 2, WATER_D);          // water inside
    rect(g, 10, 12, 4, 3, METAL);               // bucket on the rope
    return c;
  }

  function troughSprite() {
    var c = canvas(36, 16, 18, 15), g = c.getContext("2d");
    rect(g, 0, 4, 36, 12, WOOD);
    rect(g, 0, 4, 36, 2, WOOD_L);               // rim
    rect(g, 2, 6, 32, 4, WATER);                // water
    dot(g, 6, 7, WATER_L);
    dot(g, 20, 8, WATER_L);
    dot(g, 28, 7, WATER_L);
    rect(g, 0, 11, 36, 1, WOOD_D);              // plank seam
    return c;
  }

  // A bale is outlined so it reads on the straw floor of the barn. Its twine is
  // straw-coloured: wooden ties would read as a fence section.
  function haySprite() {
    var c = canvas(16, 12, 8, 11), g = c.getContext("2d");
    rect(g, 0, 1, 16, 11, STRAW_D);             // outline
    rect(g, 1, 2, 14, 8, STRAW);
    rect(g, 1, 2, 14, 1, STRAW_L);              // lit top
    rect(g, 1, 5, 14, 1, STRAW_D);              // layers of straw
    rect(g, 1, 8, 14, 1, STRAW_D);
    rect(g, 4, 2, 1, 8, STRAW_D);               // twine
    rect(g, 11, 2, 1, 8, STRAW_D);
    rect(g, 0, 11, 16, 1, WOOD_D);              // dark base, so it sits on the floor
    return c;
  }

  function tableSprite() {
    var c = canvas(32, 20, 16, 19), g = c.getContext("2d");
    rect(g, 2, 11, 3, 9, WOOD_D);               // legs
    rect(g, 27, 11, 3, 9, WOOD_D);
    rect(g, 0, 2, 32, 9, CREAM);                // cloth
    for (var by = 0; by < 2; by++) {            // red and cream squares
      for (var bx = 0; bx < 8; bx++) {
        if ((bx + by) % 2 === 0) rect(g, bx * 4, 2 + by * 4, 4, 4, RED);
      }
    }
    rect(g, 0, 10, 32, 1, STONE);               // hem
    return c;
  }

  function stoveSprite() {
    var c = canvas(24, 26, 12, 25), g = c.getContext("2d");
    rect(g, 2, 24, 3, 2, INK);                  // feet
    rect(g, 19, 24, 3, 2, INK);
    rect(g, 6, 1, 9, 4, "#8a8a8a");             // pot
    rect(g, 1, 5, 22, 21, "#3a3a3a");           // body
    rect(g, 1, 5, 22, 2, "#555555");            // hob
    rect(g, 4, 14, 16, 9, INK);                 // oven door
    rect(g, 6, 16, 12, 4, ORANGE);              // fire glow
    rect(g, 8, 17, 8, 2, "#ffd27a");
    for (var k = 0; k < 5; k++) dot(g, 3 + k * 4, 10, PATH);   // knobs
    return c;
  }

  function shelfSprite() {
    var c = canvas(24, 28, 12, 27), g = c.getContext("2d");
    rect(g, 1, 0, 22, 28, WOOD_L);
    rect(g, 1, 8, 22, 1, WOOD_D);               // shelves
    rect(g, 1, 16, 22, 1, WOOD_D);
    rect(g, 1, 24, 22, 1, WOOD_D);
    rect(g, 11, 0, 1, 28, WOOD_D);              // cupboard split
    var jars = [RED, STRAW, GRASS_D, PATH];
    var xs = [3, 7, 14, 18];
    for (var row = 0; row < 3; row++) {
      for (var col = 0; col < 4; col++) {
        var y = 4 + row * 8;
        rect(g, xs[col], y, 3, 4, jars[(row + col) % 4]);
        dot(g, xs[col], y - 1, WOOD_D);         // lid
      }
    }
    return c;
  }

  function bedSprite() {
    var c = canvas(36, 24, 18, 23), g = c.getContext("2d");
    rect(g, 0, 0, 36, 6, WOOD_D);               // headboard
    rect(g, 2, 6, 32, 12, CREAM);               // sheet
    rect(g, 2, 11, 32, 7, "#7fb7a0");           // blanket
    rect(g, 2, 11, 32, 1, "#5f9a84");           // blanket fold
    rect(g, 4, 7, 10, 4, CREAM);                // pillow
    rect(g, 5, 10, 8, 1, WOOL);
    rect(g, 0, 18, 36, 6, WOOD_D);              // footboard
    return c;
  }

  function dogbedSprite() {
    var c = canvas(16, 10, 8, 9), g = c.getContext("2d");
    ellipse(g, 8, 5, 7, 4, RED);
    ellipse(g, 8, 5, 5, 3, STRAW);
    ellipse(g, 8, 5, 3, 1, PATH);
    return c;
  }

  function stallSprite() {
    var c = canvas(16, 24, 8, 23), g = c.getContext("2d");
    rect(g, 2, 19, 12, 5, STRAW);               // bedding
    rect(g, 2, 6, 12, 2, WOOD_L);               // rails
    rect(g, 2, 8, 12, 1, WOOD_D);
    rect(g, 2, 14, 12, 2, WOOD_L);
    rect(g, 2, 16, 12, 1, WOOD_D);
    dot(g, 4, 20, STRAW_D);
    dot(g, 9, 21, STRAW_D);
    dot(g, 12, 22, STRAW_D);
    rect(g, 0, 0, 2, 24, WOOD);                 // posts
    rect(g, 14, 0, 2, 24, WOOD);
    return c;
  }

  function paneSprite() {
    var c = canvas(12, 12, 6, 11), g = c.getContext("2d");
    rect(g, 0, 0, 12, 12, FRAME);
    rect(g, 2, 2, 8, 7, GLASS);
    rect(g, 5, 2, 2, 7, CREAM);
    rect(g, 2, 5, 8, 1, CREAM);
    rect(g, 0, 10, 12, 2, STONE);               // sill
    return c;
  }

  function bucketSprite(full) {
    var c = canvas(8, 8, 4, 7), g = c.getContext("2d");
    rect(g, 1, 0, 6, 1, METAL_D);               // handle
    rect(g, 0, 0, 1, 3, METAL_D);
    rect(g, 7, 0, 1, 3, METAL_D);
    rect(g, 0, 2, 8, 1, METAL_D);               // rim
    rect(g, 1, 3, 6, 4, METAL);                 // body
    rect(g, 2, 7, 4, 1, METAL_D);               // bottom
    if (full) rect(g, 1, 3, 6, 2, WATER);       // water
    return c;
  }

  function shadowSprite(w, h, rx, ry) {
    var c = canvas(w, h, w >> 1, h >> 1), g = c.getContext("2d");
    ellipse(g, w >> 1, h >> 1, rx, ry, SHADOW);
    return c;
  }

  var PROPS = {
    mango: function () { return treeSprite(true); },
    tree: function () { return treeSprite(false); },
    bush: bushSprite,
    house: houseSprite,
    barn: barnSprite,
    coop: coopSprite,
    well: wellSprite,
    trough: troughSprite,
    hay: haySprite,
    table: tableSprite,
    stove: stoveSprite,
    shelf: shelfSprite,
    bed: bedSprite,
    dogbed: dogbedSprite,
    stall: stallSprite,
    pane: paneSprite,
    bucket: function () { return bucketSprite(false); },
    bucket_full: function () { return bucketSprite(true); },
    shadow: function () { return shadowSprite(12, 4, 5, 1); },
    shadow_big: function () { return shadowSprite(22, 5, 9, 2); }
  };

  // ---- Crops (16x16) -------------------------------------------------------------
  // Shape and color both change with the state, so no state relies on color alone.

  // The small plants. A seed is a pale seed under a little mound of soil. A
  // sprout is short and thin: a pumpkin has two seed leaves, a corn plant one blade.
  function seedlingSprite(kind, state) {
    var c = canvas(16, 16), g = c.getContext("2d");
    var corn = kind === "corn";
    ellipse(g, 8, 14, 5, 2, SOIL_D);                       // soil around the plant
    if (state === "seed") {
      ellipse(g, 8, 12, 3, 2, SOIL_L);                     // small mound over the seed
      if (corn) {
        rect(g, 6, 11, 2, 2, STRAW);                       // corn kernels
        dot(g, 9, 12, STRAW_D);
      } else {
        rect(g, 6, 11, 2, 1, CREAM);                       // flat pumpkin seeds
        rect(g, 9, 12, 2, 1, CREAM);
      }
      return c;
    }
    if (corn) {
      rect(g, 7, 6, 2, 8, LEAF);                           // one narrow blade
      dot(g, 6, 9, GRASS);
      dot(g, 5, 10, GRASS);
      dot(g, 9, 8, GRASS);
      dot(g, 10, 7, GRASS);
      dot(g, 8, 5, GRASS_L);
    } else {
      rect(g, 7, 10, 2, 4, GRASS_D);                       // stem
      ellipse(g, 5, 9, 2, 1, GRASS);                       // two seed leaves
      ellipse(g, 10, 9, 2, 1, GRASS);
      dot(g, 4, 9, GRASS_L);
      dot(g, 11, 9, GRASS_L);
    }
    return c;
  }

  function cropSprite(kind, state) {
    if (state === "seed" || state === "sprout") return seedlingSprite(kind, state);
    var c = canvas(16, 16), g = c.getContext("2d");
    var ripe = state === "ripe", over = state === "over";
    if (kind === "corn") {
      var leaf = over ? "#b8a34a" : ripe ? "#4f7d2c" : LEAF;
      var cob = over ? "#d9c48a" : ripe ? "#f2c94c" : "#8fb84a";
      rect(g, 7, 2, 2, 14, over ? "#b8a34a" : GRASS);    // stalk
      for (var i = 0; i < 4; i++) {                         // leaves
        dot(g, 6 - i, 12 - i * 2, leaf);
        dot(g, 9 + i, 13 - i * 2, leaf);
      }
      ellipse(g, 10, 7, 2, 3, cob);                         // cob
      if (ripe || over) rect(g, 7, 0, 2, 2, over ? WOOD_D : "#c98b5a");   // silk
      if (ripe) {
        dot(g, 9, 5, STRAW_D);
        dot(g, 11, 8, STRAW_D);
      }
      if (over) {
        dot(g, 10, 6, "#7a5230");
        dot(g, 11, 8, "#7a5230");
      }
    } else {
      var body = over ? "#9c6a3a" : ripe ? "#e8782a" : GRASS;
      var rib = over ? WOOD_D : ripe ? "#b8561c" : GRASS_D;
      ellipse(g, 3, 13, 3, 2, over ? "#8b6b3a" : LEAF);   // vines
      ellipse(g, 13, 13, 3, 2, over ? "#8b6b3a" : LEAF);
      if (over) ellipse(g, 8, 10, 6, 5, INK);              // an outline: the rotten fruit must stand out from the soil
      ellipse(g, 8, 10, 5, 4, body);
      rect(g, 5, 8, 1, 5, rib);                             // ribs
      rect(g, 8, 7, 1, 7, rib);
      rect(g, 11, 8, 1, 5, rib);
      rect(g, 7, 4, 2, 2, over ? "#4a3320" : "#5a3a1f");    // stem
      if (ripe) dot(g, 6, 8, "#f5a04a");                    // shine
      if (over) {
        dot(g, 6, 11, INK);
        dot(g, 10, 9, INK);
        dot(g, 9, 12, INK);
      }
    }
    return c;
  }

  var cropCache = {};

  var CROP_STATES = ["seed", "sprout", "green", "ripe", "over"];

  function crop(kind, state) {
    var k = kind === "corn" ? "corn" : "pumpkin";
    var s = CROP_STATES.indexOf(state) >= 0 ? state : "green";
    var row = cropCache[k] || (cropCache[k] = {});
    if (!row[s]) row[s] = cropSprite(k, s);
    return row[s];
  }

  // ---- Fence symbols (10x10) -----------------------------------------------------
  // Each shape is an inside test. Pixels on the edge get the outline color.

  var SYMBOLS = [
    { color: GOLD, inside: function (x, y) { return y >= 1 && y <= 8 && Math.abs(x - 4.5) <= (y - 1) * 0.6 + 0.6; } },
    { color: RED, inside: function (x, y) { return x >= 1 && x <= 8 && y >= 1 && y <= 8; } },
    { color: WATER, inside: function (x, y) { var dx = x - 4.5, dy = y - 4.5; return dx * dx + dy * dy <= 19.4; } },
    { color: GRASS, inside: function (x, y) { return Math.abs(x - 4.5) + Math.abs(y - 4.5) <= 4.6; } }
  ];

  var symbolCache = [];

  function symbol(index) {
    var k = Math.abs(index | 0) % SYMBOLS.length;
    if (!symbolCache[k]) {
      var def = SYMBOLS[k], c = canvas(10, 10), g = c.getContext("2d");
      for (var y = 0; y < 10; y++) {
        for (var x = 0; x < 10; x++) {
          if (!def.inside(x, y)) continue;
          var edge = !def.inside(x - 1, y) || !def.inside(x + 1, y) ||
                     !def.inside(x, y - 1) || !def.inside(x, y + 1);
          dot(g, x, y, edge ? INK : def.color);
        }
      }
      symbolCache[k] = c;
    }
    return symbolCache[k];
  }

  // ---- Clouds (40x18) ------------------------------------------------------------

  var cloudCache = [];

  function cloud(v) {
    var k = Math.abs(v | 0) % 3;
    if (!cloudCache[k]) {
      var c = canvas(40, 18), g = c.getContext("2d");
      ellipse(g, 11 + k, 10, 6, 6, WHITE);
      ellipse(g, 21, 8 - k, 8, 8, WHITE);
      ellipse(g, 30 - k, 11, 6, 5, WHITE);
      rect(g, 8, 10, 24, 5, WHITE);
      rect(g, 6, 14, 28, 2, WOOL);              // shaded underside
      cloudCache[k] = c;
    }
    return cloudCache[k];
  }

  // ---- Public API ----------------------------------------------------------------

  var tileCache = {}, propCache = {};

  function tile(name) {
    if (!tileCache[name]) tileCache[name] = TILES[name] ? TILES[name]() : missing();
    return tileCache[name];
  }

  function prop(name) {
    if (!propCache[name]) propCache[name] = PROPS[name] ? PROPS[name]() : missing();
    return propCache[name];
  }

  S.Sprites = {
    tile: tile,
    prop: prop,
    crop: crop,
    symbol: symbol,
    cloud: cloud,
    fence: fence,
    draw: draw,
    // Helpers for characters.js, which adds people and animals to S.Sprites.
    kit: {
      canvas: canvas,
      rect: rect,
      dot: dot,
      ellipse: ellipse,
      shade: shade,
      missing: missing,
      colors: {
        ink: INK, white: WHITE, cream: CREAM, wool: WOOL, wood: WOOD, woodDark: WOOD_D,
        red: RED, orange: ORANGE, straw: STRAW, pink: PINK, shadow: SHADOW
      }
    }
  };
})(window.Semente);
