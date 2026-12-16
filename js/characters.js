/* Semente Tardia - the family, drawn in code.
 *
 * S.Sprites.person(id, view, frame, posture)
 *   id       "acvi" | "pai" | "mae" | "rafael" | "bruna" | "tiago" | "nonato"
 *            (pai = Seu Joaquim, mae = Dona Cida, nonato = Seu Nonato)
 *   view     "down" faces the viewer, "up" faces away, "side" faces right.
 *            For a left-facing side view, pass flip = true to S.Sprites.draw().
 *   frame    0-3, the walk cycle. Frames 0 and 2 stand. Frame 2 also rises one
 *            pixel, which reads as breathing when idle and as a bounce when walking.
 *   posture  "slump" | "neutral" | "tall": moves the head by one pixel.
 *
 * Canvases are 15 x 24 with the feet on the bottom row and the body centred on
 * column 7. The odd width keeps the mirror from draw() exact.
 *
 * Drawing rules, so the family reads the same everywhere:
 *   - Light comes from the top left. Every garment has a lit column, a base and a
 *     shaded column, so folds and sides read as volume.
 *   - Faces have two-pixel eyes with a glint, a shaded nose and a shaded jaw.
 *   - Hair has a lighter strand or two, so a back view is hair, not a block.
 *   - Once everything is drawn, a dark outline is added around the whole figure
 *     (outline()). It follows the figure's silhouette only; gaps inside stay open.
 *
 * The family's looks (colours, hats, hair) are the same as before, because the story
 * describes them: Seu Joaquim's straw hat, Rafael's red shirt, Acvi's boots, Bruna's
 * bandana, Seu Nonato's cane.
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  var K = S.Sprites.kit;
  var rect = K.rect, dot = K.dot, canvas = K.canvas, shade = K.shade;
  var C = K.colors;
  var INK = C.ink, CREAM = C.cream, WHITE = C.white;
  var WOOD = C.wood, STRAW = C.straw;
  var RED = C.red, PINK = C.pink;

  // ---- Palette ------------------------------------------------------------
  var SKIN_LIGHT = "#e2b08a", SKIN_MED = "#d9a07a", SKIN_TAN = "#c98a62";
  var SKIN_DEEP = "#b87a52", SKIN_OLD = "#b8805a";
  var HAIR = "#2a1f1a", HAIR_BROWN = "#4a3322", HAIR_BUN = "#3b2a20";
  var HAIR_GREY = "#c9c9c4";
  var MOUTH = "#8a4a3a", BLUSH = "#e9967f";
  var BOOT = "#3a2a20", BOOT_BLACK = "#2a1f1a", SOLE = "#5a3a22";
  var BELT = "#3a2a20", VEST = "#3d2517", GOLD = "#e8c76a", STRAP = "#6b4a2b";
  var CAP = "#3f7d3a", CAP_DARK = "#2f5f2c", BAND = "#7c2a22";
  var STRAW_D = "#c9a24a", STRAW_OLD = "#c4a25e", STRAW_OLD_L = "#d8bd7a";
  var DENIM = "#3d5a80", PANTS_BROWN = "#7a5230", PANTS_DARK = "#2d2521";
  var PANTS_GREY = "#5a5f66", PANTS_OLIVE = "#4f6b4a", PANTS_STONE = "#4a4036";
  var PATCH = "#b08d55", LEDGER = "#7a5230", COFFEE = "#6e4628";
  var TEAL = "#2f6f73", YELLOW = "#f2d24b", SAGE = "#a3b18a";
  var SHIRT_BLUE = "#8fc8e8", SHIRT_WHITE = "#ece6d6";
  var NOTE = "#c4352b", APRON_SHADE = "#d9d0b8";

  // ---- The family -----------------------------------------------------------
  // Each person is data; the drawing code reads these fields.
  var PEOPLE = {
    acvi: {
      skin: SKIN_LIGHT, hair: HAIR, style: "fringe", hat: null,
      top: "plain", shirt: SHIRT_BLUE, oversize: true,
      pants: PANTS_BROWN, patches: true, boots: BOOT, bigBoots: true,
      extra: "notebook", mouth: "small", blush: true
    },
    pai: {
      skin: SKIN_TAN, hair: HAIR, style: "short", hat: "wide",
      top: "vest", shirt: C.cream, pants: PANTS_DARK, boots: BOOT_BLACK,
      extra: "ledger", mouth: "flat", brows: true
    },
    mae: {
      skin: SKIN_LIGHT, hair: HAIR_BUN, style: "bun", hat: null,
      top: "dress", shirt: TEAL, pants: TEAL, boots: BOOT,
      extra: "cup", mouth: "smile", blush: true
    },
    rafael: {
      skin: SKIN_TAN, hair: HAIR, style: "short", hat: "straw",
      top: "check", shirt: RED, pants: DENIM, boots: SOLE, mouth: "small"
    },
    bruna: {
      skin: SKIN_DEEP, hair: HAIR, style: "braid", hat: "bandana",
      top: "plain", shirt: YELLOW, pants: PANTS_OLIVE, boots: HAIR_BROWN,
      braid: true, mouth: "smile", blush: true
    },
    tiago: {
      skin: SKIN_MED, hair: HAIR_BROWN, style: "short", hat: "cap",
      top: "suspenders", shirt: SHIRT_WHITE, pants: PANTS_GREY, boots: BOOT,
      mouth: "smile"
    },
    nonato: {
      skin: SKIN_OLD, hair: HAIR_GREY, style: "grey", hat: "old",
      top: "plain", shirt: SAGE, pants: PANTS_STONE, boots: SOLE,
      extra: "stick", limp: true, mouth: "small"
    }
  };

  var W = 15, HT = 24, CX = 7;
  var STRIDE = [0, 1, 0, -1];      // leg spread per walk frame

  // Colour helpers. shade() darkens; lighten() mixes toward white. Both return rgb().
  function dark(color) { return shade(color, 0.82); }
  function deep(color) { return shade(color, 0.66); }
  function lighten(hex, t) {
    var n = parseInt(hex.slice(1), 16);
    function mix(v) { return Math.round(v + (255 - v) * t); }
    return "rgb(" + mix((n >> 16) & 255) + "," + mix((n >> 8) & 255) + "," + mix(n & 255) + ")";
  }

  // A boot: a coloured top row with a glint at the corner, over a sole row.
  function boot(g, x, y, w, color) {
    rect(g, x, y, w, 1, color);
    rect(g, x, y, 1, 1, lighten(color, 0.2));
    rect(g, x, y + 1, w, 1, SOLE);
  }

  // ---- Legs -----------------------------------------------------------------

  // Front and back views. The raised foot lifts one pixel on its step.
  function frontLegs(P) {
    var g = P.g, look = P.look, lL = P.liftL, lR = P.liftR;
    var pants = look.pants, lit = lighten(pants, 0.12), shadow = dark(pants);
    if (look.top === "dress") {
      rect(g, 4, 17, 7, 2, pants);          // narrow top of the skirt
      rect(g, 3, 19, 9, 3, pants);          // wide hem
      rect(g, 3, 21, 9, 1, shadow);
      rect(g, 4, 19, 1, 2, lit);
      boot(g, 4, 22 - lL, 3, look.boots);
      boot(g, 8, 22 - lR, 3, look.boots);
      return;
    }
    // Each leg: a lit outer edge and a shaded inner edge.
    rect(g, 4, 17, 3, 5 - lL, pants);
    rect(g, 4, 17, 1, 5 - lL, lit);
    rect(g, 6, 17, 1, 5 - lL, shadow);
    rect(g, 8, 17, 3, 5 - lR, pants);
    rect(g, 8, 17, 1, 5 - lR, lit);
    rect(g, 10, 17, 1, 5 - lR, shadow);
    if (look.patches) {                     // Acvi's knee patches
      rect(g, 4, 18, 3, 1, PATCH);
      rect(g, 8, 18, 3, 1, PATCH);
    }
    var big = look.bigBoots;
    boot(g, big ? 2 : 3, 22 - lL, big ? 5 : 4, look.boots);
    boot(g, 8, 22 - lR, big ? 5 : 4, look.boots);
  }

  // Side view. The far leg is in shadow; the near leg swings with the stride. The boot
  // has a toe that points the way the figure faces.
  function sideLegs(P) {
    var g = P.g, look = P.look;
    var farX = 5 - P.s, nearX = 8 + P.s;
    if (look.top === "dress") {
      rect(g, 5, 17, 6, 2, look.pants);
      rect(g, 4, 19, 8, 3, look.pants);
      rect(g, 4, 21, 8, 1, dark(look.pants));
      boot(g, farX, 22, 3, dark(look.boots));
      boot(g, nearX, 22, 3, look.boots);
      return;
    }
    var nl = look.limp ? 1 : 0;             // Seu Nonato's shorter near leg
    var bw = look.bigBoots ? 4 : 3;
    rect(g, farX, 17, 2, 5, dark(look.pants));
    boot(g, farX, 22, bw, dark(look.boots));
    rect(g, farX + bw, 23, 1, 1, SOLE);     // far toe
    rect(g, nearX, 17, 2, 5 - nl, look.pants);
    rect(g, nearX, 17, 1, 5 - nl, lighten(look.pants, 0.12));
    boot(g, nearX, 22 - nl, bw, look.boots);
    rect(g, nearX + bw, 23 - nl, 1, 1, SOLE); // near toe
    if (look.extra === "notebook") rect(g, nearX, 18, 1, 2, NOTE);   // back pocket
  }

  // ---- Arms -----------------------------------------------------------------

  function arms(P) {
    var g = P.g, look = P.look, top = P.top, h = 17 - top;
    var sleeve = look.shirt, edge = dark(sleeve), lit = lighten(sleeve, 0.14);
    rect(g, 2, top, 2, h, sleeve);
    rect(g, 11, top, 2, h, sleeve);
    rect(g, 2, top, 1, h, edge);            // outer edges in shade
    rect(g, 12, top, 1, h, edge);
    rect(g, 3, top, 1, h, lit);             // inner edges catch the light
    rect(g, 11, top, 1, h, lit);
    if (look.oversize) {                    // Acvi's sleeves cover the hands
      rect(g, 2, 17, 2, 1, sleeve);
      rect(g, 11, 17, 2, 1, sleeve);
    } else {
      rect(g, 2, 17, 2, 1, look.skin);
      rect(g, 11, 17, 2, 1, look.skin);
      rect(g, 11, 17, 1, 1, lighten(look.skin, 0.12));
    }
  }

  function armFar(P) {
    var g = P.g, look = P.look, x = 5 + P.s;
    rect(g, x, P.top, 2, 17 - P.top, dark(look.shirt));
    rect(g, x, 17, 2, 1, dark(look.skin));
  }

  function armNear(P) {
    var g = P.g, look = P.look, x = 8 - P.s, top = P.top;
    rect(g, x, top, 2, 17 - top, look.shirt);
    rect(g, x + 1, top, 1, 17 - top, lighten(look.shirt, 0.14));
    rect(g, x, 17, 2, 1, look.oversize ? look.shirt : look.skin);
  }

  // ---- Torso ----------------------------------------------------------------

  function torsoFront(P, back) {
    var g = P.g, look = P.look, top = P.top, h = 16 - top;
    var shirt = look.shirt, edge = dark(shirt), lit = lighten(shirt, 0.14);
    rect(g, 4, top, 7, h, shirt);
    rect(g, 4, top, 1, h, edge);
    rect(g, 10, top, 1, h, edge);
    rect(g, 5, top + 1, 1, h - 1, lit);     // chest highlight
    if (look.top !== "dress" && look.top !== "vest") rect(g, 5, top, 5, 1, edge);   // collar line
    rect(g, 4, 16, 7, 1, BELT);
    dot(g, 7, 16, GOLD);                    // buckle

    switch (look.top) {
      case "check":                         // red shirt, cream check lines
        rect(g, 6, top + 1, 1, h - 1, CREAM);
        rect(g, 9, top + 1, 1, h - 1, CREAM);
        rect(g, 4, top + 2, 7, 1, CREAM);
        break;
      case "vest": {                        // dark vest over a white shirt
        var lapel = lighten(VEST, 0.16);
        rect(g, 4, top, 7, h, VEST);
        rect(g, 4, top, 1, h, deep(VEST));
        rect(g, 5, top, 1, h, lapel);
        rect(g, 9, top, 1, h, lapel);
        if (!back) {
          rect(g, 6, top, 3, 1, shirt);     // the shirt at the neck
          dot(g, 7, top + 1, shirt);
          dot(g, 7, top + 2, GOLD);         // buttons
          dot(g, 7, top + 4, GOLD);
        }
        break;
      }
      case "suspenders":                    // straps, front and back
        rect(g, 5, top, 1, h, STRAP);
        rect(g, 9, top, 1, h, STRAP);
        break;
      case "dress":                         // teal dress, floral apron
        if (!back) {
          rect(g, 5, top + 1, 5, h - 1, CREAM);
          rect(g, 9, top + 1, 1, h - 1, APRON_SHADE);
          dot(g, 6, top + 2, PINK);
          dot(g, 8, top + 1, YELLOW);
          dot(g, 7, top + 4, PINK);
        } else {
          rect(g, 4, 14, 1, 2, CREAM);      // apron ties
          rect(g, 10, 14, 1, 2, CREAM);
        }
        break;
    }

    if (look.braid) {                       // over the shoulder, or down the back
      var bx = back ? 7 : 5;
      rect(g, bx, top, 1, h, HAIR);
      dot(g, bx, top + 1, HAIR_BROWN);
      dot(g, bx, top + 3, HAIR_BROWN);
    }
  }

  function torsoSide(P) {
    var g = P.g, look = P.look, top = P.top, h = 16 - top;
    var shirt = look.shirt, edge = dark(shirt);
    rect(g, 6, top, 4, h, shirt);
    rect(g, 6, top, 1, h, edge);            // back edge in shade
    rect(g, 6, 16, 4, 1, BELT);
    dot(g, 8, 16, GOLD);
    switch (look.top) {
      case "check":
        rect(g, 8, top, 1, h, CREAM);
        rect(g, 6, top + 2, 4, 1, CREAM);
        break;
      case "vest":
        rect(g, 6, top, 4, h, VEST);
        rect(g, 6, top, 1, h, deep(VEST));
        rect(g, 8, top, 1, h, lighten(VEST, 0.16));
        break;
      case "suspenders":
        rect(g, 8, top, 1, h, STRAP);
        break;
      case "dress":                         // apron front
        rect(g, 8, top + 1, 2, h - 1, CREAM);
        rect(g, 9, top + 1, 1, h - 1, APRON_SHADE);
        break;
      default:                              // plain shirt: a lit front edge
        rect(g, 8, top + 1, 1, h - 1, lighten(shirt, 0.14));
    }
  }

  // ---- Heads ----------------------------------------------------------------
  // H is the top row of the head. Hats and hair sit above it.

  function hairFront(P) {
    var g = P.g, look = P.look, H = P.H, hair = look.hair, hi = lighten(hair, 0.2);
    switch (look.style) {
      case "fringe":                        // Acvi: messy top, fringe with a gap
        rect(g, 4, H - 1, 7, 1, hair);
        rect(g, 3, H, 9, 1, hair);
        rect(g, 3, H + 1, 4, 1, hair);
        rect(g, 9, H + 1, 3, 1, hair);
        rect(g, 3, H + 2, 1, 2, hair);
        rect(g, 11, H + 2, 1, 2, hair);
        dot(g, 6, H - 2, hair);
        dot(g, 9, H - 2, hair);
        dot(g, 5, H - 1, hi);
        dot(g, 8, H, hi);
        break;
      case "bun":                           // Dona Cida: pulled back, bun on top
        rect(g, 4, H - 1, 7, 1, hair);
        rect(g, 4, H, 7, 2, hair);
        rect(g, 5, H - 2, 5, 2, hair);
        rect(g, 3, H + 2, 1, 2, hair);
        rect(g, 11, H + 2, 1, 2, hair);
        dot(g, 6, H - 2, hi);
        dot(g, 5, H - 1, hi);
        break;
      case "braid":                         // Bruna: the bandana covers the top
        rect(g, 3, H + 2, 1, 2, hair);
        rect(g, 11, H + 2, 1, 2, hair);
        break;
      case "short":                         // Rafael, Tiago, Seu Joaquim
        rect(g, 4, H - 1, 7, 1, hair);
        rect(g, 3, H + 1, 1, 3, hair);
        rect(g, 11, H + 1, 1, 3, hair);
        dot(g, 5, H - 1, hi);
        dot(g, 8, H - 1, hi);
        break;
      case "grey":                          // Seu Nonato: grey at the sides
        rect(g, 3, H + 1, 1, 4, hair);
        rect(g, 11, H + 1, 1, 4, hair);
        dot(g, 3, H + 1, WHITE);
        break;
    }
  }

  // Hats. "back" is the view from behind: no visor, no bandana dots, no brim underside.
  function hat(P, back) {
    var g = P.g, look = P.look, H = P.H;
    switch (look.hat) {
      case "straw":                         // Rafael: narrow straw, red band
        rect(g, 4, H - 2, 7, 1, STRAW);
        dot(g, 6, H - 2, lighten(STRAW, 0.3));
        rect(g, 4, H - 1, 7, 1, BAND);
        rect(g, 2, H, 11, 1, STRAW_D);
        break;
      case "wide":                          // Seu Joaquim: wide brim, dark band
        rect(g, 4, H - 2, 7, 1, STRAW);
        dot(g, 6, H - 2, lighten(STRAW, 0.3));
        rect(g, 4, H - 1, 7, 1, VEST);
        rect(g, 1, H, 13, 1, STRAW);
        if (!back) rect(g, 1, H + 1, 13, 1, STRAW_D);
        break;
      case "old":                           // Seu Nonato: faded straw, drooping brim
        rect(g, 4, H - 2, 7, 2, STRAW_OLD);
        dot(g, 6, H - 1, COFFEE);
        rect(g, 2, H, 11, 1, STRAW_OLD_L);
        dot(g, 2, H + 1, STRAW_OLD);
        dot(g, 12, H + 1, STRAW_OLD);
        break;
      case "cap":                           // Tiago: green cap with a visor
        rect(g, 4, H - 1, 7, 2, CAP);
        dot(g, 5, H - 1, lighten(CAP, 0.25));
        if (!back) rect(g, 4, H + 1, 7, 1, CAP_DARK);
        break;
      case "bandana":                       // Bruna: red bandana with cream dots
        rect(g, 4, H, 7, 2, RED);
        dot(g, 5, H, lighten(RED, 0.2));
        if (!back) {
          dot(g, 5, H, CREAM);
          dot(g, 9, H, CREAM);
          dot(g, 7, H + 1, CREAM);
        }
        rect(g, 3, H + 1, 1, 2, RED);
        rect(g, 11, H + 1, 1, 2, RED);
        break;
    }
  }

  function headFront(P) {
    var g = P.g, look = P.look, H = P.H, skin = look.skin, sh = dark(skin);
    rect(g, 3, H + 3, 1, 2, sh);            // ears
    rect(g, 11, H + 3, 1, 2, sh);
    rect(g, 4, H + 1, 7, 6, skin);          // forehead to chin
    rect(g, 5, H + 7, 5, 1, skin);
    dot(g, 5, H + 7, sh);                   // the jaw corners are in shade: a rounded chin
    dot(g, 9, H + 7, sh);
    hairFront(P);
    hat(P, false);
    if (look.brows) {                       // Seu Joaquim: a stern brow
      rect(g, 5, H + 2, 2, 1, HAIR);
      rect(g, 8, H + 2, 2, 1, HAIR);
    }
    dot(g, 5, H + 3, INK);                  // eyes: two pixels tall, with a glint
    dot(g, 5, H + 4, INK);
    dot(g, 9, H + 3, INK);
    dot(g, 9, H + 4, INK);
    dot(g, 4, H + 3, lighten(skin, 0.3));
    dot(g, 8, H + 3, lighten(skin, 0.3));
    dot(g, 7, H + 5, sh);                   // nose: one shaded pixel
    if (look.blush) {
      dot(g, 4, H + 5, BLUSH);
      dot(g, 10, H + 5, BLUSH);
    }
    if (look.mouth === "smile") {
      dot(g, 6, H + 6, MOUTH);
      dot(g, 8, H + 6, MOUTH);
      dot(g, 7, H + 7, MOUTH);
    } else if (look.mouth === "flat") {
      rect(g, 6, H + 6, 3, 1, MOUTH);
    } else {
      dot(g, 7, H + 6, MOUTH);
    }
  }

  function headBack(P) {
    var g = P.g, look = P.look, H = P.H, hair = look.hair, hi = lighten(hair, 0.2);
    var lo = deep(hair);
    rect(g, 5, H - 1, 5, 1, hair);          // a rounded top
    rect(g, 4, H, 7, 8, hair);              // back of the head, down to the collar
    if (look.style === "bun") rect(g, 5, H - 2, 5, 2, hair);
    if (look.style === "fringe") {
      dot(g, 6, H - 2, hair);
      dot(g, 9, H - 2, hair);
    }
    dot(g, 5, H, hi);                       // strands in two tones: light on the top left
    dot(g, 7, H + 2, hi);
    dot(g, 9, H + 3, hi);
    dot(g, 6, H + 5, hi);
    dot(g, 8, H + 1, lo);
    dot(g, 5, H + 4, lo);
    dot(g, 9, H + 6, lo);
    if (look.style === "bun") dot(g, 6, H - 2, hi);
    hat(P, true);
  }

  function hatSide(P) {
    var g = P.g, look = P.look, H = P.H;
    switch (look.hat) {
      case "straw":
        rect(g, 4, H - 2, 6, 1, STRAW);
        rect(g, 4, H - 1, 6, 1, BAND);
        rect(g, 2, H, 9, 1, STRAW_D);
        break;
      case "wide":
        rect(g, 4, H - 2, 6, 1, STRAW);
        rect(g, 4, H - 1, 6, 1, VEST);
        rect(g, 1, H, 11, 1, STRAW);
        rect(g, 2, H + 1, 9, 1, STRAW_D);
        break;
      case "old":
        rect(g, 4, H - 2, 6, 2, STRAW_OLD);
        rect(g, 2, H, 9, 1, STRAW_OLD_L);
        dot(g, 2, H + 1, STRAW_OLD);
        break;
      case "cap":
        rect(g, 4, H - 1, 6, 2, CAP);
        rect(g, 9, H, 3, 1, CAP_DARK);      // visor out front
        break;
      case "bandana":
        rect(g, 4, H, 6, 2, RED);
        rect(g, 3, H + 1, 1, 3, RED);       // tail at the back
        break;
    }
  }

  function headSide(P) {
    var g = P.g, look = P.look, H = P.H, skin = look.skin, hair = look.hair;
    rect(g, 5, H - 1, 4, 1, hair);          // top and back of the head
    rect(g, 4, H, 6, 1, hair);
    rect(g, 4, H + 1, 4, 5, hair);
    dot(g, 5, H, lighten(hair, 0.2));
    if (look.style === "bun") rect(g, 3, H, 2, 3, hair);
    rect(g, 8, H + 1, 3, 6, skin);          // face in profile
    rect(g, 8, H + 7, 2, 1, skin);
    if (look.style === "fringe") rect(g, 8, H + 1, 2, 1, hair);
    if (look.brows) rect(g, 8, H + 2, 2, 1, HAIR);
    dot(g, 7, H + 4, dark(skin));           // ear
    dot(g, 9, H + 3, INK);                  // eye, two pixels tall
    dot(g, 9, H + 4, INK);
    dot(g, 11, H + 4, skin);                // nose
    dot(g, 10, H + 6, MOUTH);               // mouth
    if (look.blush) dot(g, 10, H + 5, BLUSH);
    hatSide(P);
  }

  // ---- Things in the hands and pockets --------------------------------------

  function frontProps(P, back) {
    var g = P.g, look = P.look;
    if (look.extra === "notebook" && back) rect(g, 4, 18, 2, 2, NOTE);
    if (look.extra === "ledger") {
      rect(g, 1, 12, 2, 4, LEDGER);
      rect(g, 1, 13, 2, 1, CREAM);
    } else if (look.extra === "cup" && !back) {
      rect(g, 12, 13, 2, 3, CREAM);
      rect(g, 12, 13, 2, 1, COFFEE);
      dot(g, 14, 14, CREAM);                // handle
    } else if (look.extra === "stick") {
      rect(g, 13, 13, 1, 11, WOOD);
      dot(g, 13, 12, lighten(WOOD, 0.2));   // the cane's handle
    }
  }

  function sideProps(P) {
    var g = P.g, look = P.look, x = 10 - P.s;
    if (look.extra === "cup") {
      rect(g, x, 13, 2, 3, CREAM);
      rect(g, x, 13, 2, 1, COFFEE);
    } else if (look.extra === "ledger") {
      rect(g, x, 12, 2, 4, LEDGER);
      rect(g, x, 13, 2, 1, CREAM);
    } else if (look.extra === "stick") {
      rect(g, x, 13, 1, 11, WOOD);
    }
  }

  // ---- Outline --------------------------------------------------------------
  // Every transparent pixel that the figure can be seen from (reached from the canvas
  // edge through transparent pixels) and that touches the figure takes a dark shade of
  // the colour it touches. Gaps inside the figure stay open.
  function outline(c) {
    var w = c.width, h = c.height;
    var g = c.getContext("2d");
    var img = g.getImageData(0, 0, w, h), d = img.data;
    function opaque(i) { return d[i * 4 + 3] > 0; }
    var outside = new Uint8Array(w * h), stack = [];
    function seed(i) {
      if (!opaque(i) && !outside[i]) { outside[i] = 1; stack.push(i); }
    }
    for (var x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
    for (var y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
    while (stack.length) {
      var i = stack.pop(), px = i % w, py = (i - px) / w;
      if (px > 0) seed(i - 1);
      if (px < w - 1) seed(i + 1);
      if (py > 0) seed(i - w);
      if (py < h - 1) seed(i + w);
    }
    var paint = [];
    for (var j = 0; j < w * h; j++) {
      if (!outside[j]) continue;
      var jx = j % w, jy = (j - jx) / w, near = -1;
      if (jx > 0 && opaque(j - 1)) near = j - 1;
      else if (jx < w - 1 && opaque(j + 1)) near = j + 1;
      else if (jy > 0 && opaque(j - w)) near = j - w;
      else if (jy < h - 1 && opaque(j + w)) near = j + w;
      if (near >= 0) paint.push([j, near]);
    }
    paint.forEach(function (p) {
      var o = p[0] * 4, n = p[1] * 4;
      d[o] = Math.round(d[n] * 0.4);
      d[o + 1] = Math.round(d[n + 1] * 0.4);
      d[o + 2] = Math.round(d[n + 2] * 0.4);
      d[o + 3] = 255;
    });
    g.putImageData(img, 0, 0);
  }

  // ---- Assembly -------------------------------------------------------------

  function renderPerson(look, view, frame, posture) {
    var c = canvas(W, HT, CX, HT);
    var g = c.getContext("2d");
    var P = {
      g: g,
      look: look,
      H: 3 + (posture === "slump" ? 1 : posture === "tall" ? -1 : 0),
      top: frame === 2 ? 10 : 11,
      s: STRIDE[frame],
      liftL: (look.limp || frame === 1) ? 1 : 0,
      liftR: frame === 3 ? 1 : 0
    };

    if (view === "side") {
      if (look.braid) rect(g, 5, P.H + 4, 2, 7, look.hair);   // hangs behind the back
      sideLegs(P);
      if (look.oversize) rect(g, 6, 17, 4, 1, look.shirt);
      armFar(P);
      torsoSide(P);
      armNear(P);
      headSide(P);
      sideProps(P);
    } else {
      var back = view === "up";
      frontLegs(P);
      if (look.oversize) rect(g, 4, 17, 7, 1, look.shirt);
      arms(P);
      torsoFront(P, back);
      for (var y = P.H + 8; y < P.top; y++) rect(g, 6, y, 3, 1, dark(look.skin));   // neck, when the head rises
      if (back) headBack(P); else headFront(P);
      frontProps(P, back);
    }
    outline(c);
    return c;
  }

  var cache = {};

  function person(id, view, frame, posture) {
    var look = PEOPLE[id];
    if (!look) return K.missing();
    var v = view === "up" || view === "side" ? view : "down";
    var f = (frame | 0) & 3;
    var p = posture === "slump" || posture === "tall" ? posture : "neutral";
    var key = id + "|" + v + "|" + f + "|" + p;
    if (!cache[key]) cache[key] = renderPerson(look, v, f, p);
    return cache[key];
  }

  S.Sprites.person = person;
})(window.Semente);
