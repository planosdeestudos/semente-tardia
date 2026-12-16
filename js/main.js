/* Semente Tardia - boot, the frame loop, the camera and the drawing (main.js).
 *
 * Loaded last. Boot: input, settings, UI, menus, then the title screen.
 * Each frame, the first system that wants a key uses it, and the rest see it used:
 *   Input.beginFrame()
 *   Menus.update()                      M mutes, from any screen
 *   a screen is open?  UI.updateOverlay  and the world stands still
 *   otherwise, once a game is shown:
 *     Dialogue.update, Minigames.update  scenes and minigames take their keys
 *     Story.update                       beats, the clock, E and O
 *     Menus.updateGame                   J (diary) and Esc (pause), when nothing is busy
 *     Entities, camera, HUD              skipped on any frame where a screen opened
 *   draw: the title backdrop, or the world with its weather, then any minigame.
 *
 * The 480 x 270 view is shown at a whole-number scale when the window allows it,
 * so pixels stay square. window.Semente.debug exists only when the URL has "debug".
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  var C = S.Config;
  var K = S.Sprites.kit;
  var VIEW_W = C.VIEW_W, VIEW_H = C.VIEW_H;
  var PORTRAIT_UI_MIN = 1.44;       // smallest UI scale on a phone held upright (touch); text matches landscape

  // ---- Tuning (the brief's numbers live in config.js) ----
  var SNAP_DISTANCE = 24;           // px Acvi may move in one frame before the camera jumps
  var LIGHTNING_SECONDS = 0.22;     // length of one flash
  var LIGHTNING_ALPHA = 0.16;       // peak strength of a flash, kept subtle
  var INDOOR_TINT = 0.5;            // indoors the daylight tint is half as strong
  var SKY_TINT = "rgb(40,46,56)";   // grey of storms and overcast
  var RAIN_COLOUR = "rgba(205,228,242,0.55)";
  var RAIN_SLANT = 0.25;            // drops drift left by this share of their fall speed
  var WEATHER_TINT = { clear: 0, cloudy: 0.07, rain: 0.13, storm: 0.2 };
  var WEATHER_CLOUD = { clear: 0.3, cloudy: 0.7, rain: 0.8, storm: 0.9 };
  var WEATHER_RAIN = { clear: 0, cloudy: 0, rain: 0.55, storm: 1 };   // share of drops falling

  // ---- State ----
  var canvas = null, ctx = null, stage = null;
  var titleBack = null;             // the sunrise over the farm, drawn once
  var cam = { x: 0, y: 0 };
  var last = null;                  // timestamp of the previous frame
  var time = 0;                     // seconds since boot, for slow animations
  var lastMap = null, lastX = 0, lastY = 0;   // Acvi's last position, to snap the camera
  var drops = [];                   // rain, in screen pixels
  var flash = 0;                    // seconds of lightning left
  var lightningIn = 0;              // seconds until the next flash
  var dayMinute = -1, dayCss = "", dayAlpha = 0;   // daylight tint, cached per in-game minute
  var entStats = { autoestima: 0, aprovacao: 0, carrying: false, careMode: false };

  function byId(id) {
    return document.getElementById(id);
  }

  // Scales the stage to the window. With a keyboard, the view takes whole steps so
  // pixels stay square. On a touch screen it takes the exact fit: whole steps leave
  // wide black bars on a phone. Held upright, a touch screen gives the stage the whole
  // window, with the view at its top and the touch controls below it.
  function fit() {
    var touch = !!(S.Touch && S.Touch.on());
    var root = document.documentElement.style;
    if (touch && S.Touch.portrait()) {
      var w = window.innerWidth, h = window.innerHeight;
      stage.classList.add("portrait");
      stage.style.width = w + "px";
      stage.style.height = h + "px";
      root.setProperty("--view-h", Math.round(w * VIEW_H / VIEW_W) + "px");
      root.setProperty("--u", String(Math.max(w / VIEW_W, PORTRAIT_UI_MIN)));
      return;
    }
    stage.classList.remove("portrait");
    var scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
    var k = touch || scale < 1 ? Math.max(0.1, scale) : Math.floor(scale);
    stage.style.width = VIEW_W * k + "px";
    stage.style.height = VIEW_H * k + "px";
    root.setProperty("--view-h", "100%");
    root.setProperty("--u", String(k));
  }

  // ---- Title backdrop: a sunrise over Fazenda Boa Vista, drawn once ----

  function buildTitleBackdrop() {
    var c = document.createElement("canvas");
    c.width = VIEW_W;
    c.height = VIEW_H;
    var g = c.getContext("2d");
    g.imageSmoothingEnabled = false;

    // Sky: six bands, from day blue at the top to dawn orange at the horizon.
    var bands = ["#8fd3f4", "#9bd9f2", "#b3e0ec", "#dfd6b4", "#f2c98a", "#f2a65a"];
    for (var i = 0; i < bands.length; i++) K.rect(g, 0, i * 24, VIEW_W, 24, bands[i]);
    K.ellipse(g, 240, 140, 24, 24, "rgba(255,236,170,0.35)");   // halo
    K.ellipse(g, 240, 140, 14, 14, "#fff3c4");                   // sun, half behind the grass
    K.ellipse(g, 52, 150, 96, 24, "#8fb27a");                    // far hills
    K.ellipse(g, 430, 152, 120, 26, "#8fb27a");

    var grass = S.Sprites.tile("grass"), path = S.Sprites.tile("path");
    for (var y = 146; y < VIEW_H; y += 16) {
      for (var x = 0; x < VIEW_W; x += 16) S.Sprites.draw(g, grass, x, y);
    }
    for (var py = 176; py < VIEW_H; py += 16) {
      S.Sprites.draw(g, path, 224, py);
      S.Sprites.draw(g, path, 240, py);
    }

    S.Sprites.draw(g, S.Sprites.prop("house"), 96, 180);
    S.Sprites.draw(g, S.Sprites.prop("barn"), 388, 186);
    S.Sprites.draw(g, S.Sprites.prop("mango"), 300, 200);
    S.Sprites.draw(g, S.Sprites.prop("bush"), 26, 226);
    S.Sprites.draw(g, S.Sprites.prop("bush"), 452, 230);
    return c;
  }

  // Clouds drift over the backdrop. Acvi and Bolota stand on the path, breathing.
  function drawTitle() {
    ctx.drawImage(titleBack, 0, 0);
    ctx.globalAlpha = 0.85;
    for (var i = 0; i < 2; i++) {
      var x = ((time * (6 + i * 4) + i * 230) % (VIEW_W + 80)) - 40;
      S.Sprites.draw(ctx, S.Sprites.cloud(i), x, 14 + i * 24);
    }
    ctx.globalAlpha = 1;
    var beat = Math.floor(time * 1.2);
    S.Sprites.draw(ctx, S.Sprites.person("acvi", "down", (beat & 1) ? 2 : 0, "neutral"), 226, 232);
    S.Sprites.draw(ctx, S.Sprites.animal("bolota", "idle", beat & 3, "side"), 250, 238);
  }

  // ---- Daylight, rain, lightning and clouds ----

  // Daylight colour and strength for an in-game minute, from the keyframes in config.js.
  // Cached: the colour is worked out once per in-game minute.
  function refreshDaylight(clock) {
    var minute = Math.floor(clock);
    if (minute === dayMinute) return;
    dayMinute = minute;
    var k = C.DAYLIGHT, n = k.length, i = 0;
    while (i < n - 2 && minute >= k[i + 1][0]) i++;
    var a = k[i], b = k[i + 1];
    var t = minute <= a[0] ? 0 : minute >= b[0] ? 1 : (minute - a[0]) / (b[0] - a[0]);
    dayCss = "rgb(" +
      Math.round(a[1] + (b[1] - a[1]) * t) + "," +
      Math.round(a[2] + (b[2] - a[2]) * t) + "," +
      Math.round(a[3] + (b[3] - a[3]) * t) + ")";
    dayAlpha = a[4] + (b[4] - a[4]) * t;
  }

  function initRain() {
    drops.length = 0;
    for (var i = 0; i < C.RAIN_DROPS; i++) {
      drops.push({ x: Math.random() * VIEW_W, y: Math.random() * VIEW_H, v: 170 + Math.random() * 110 });
    }
  }

  // Moves every drop, and draws the share that is falling now.
  function drawRain(share, dt) {
    var n = Math.round(drops.length * share), i, d;
    for (i = 0; i < drops.length; i++) {
      d = drops[i];
      d.y += d.v * dt;
      d.x -= d.v * RAIN_SLANT * dt;
      if (d.y > VIEW_H) {
        d.y = -6;
        d.x = Math.random() * (VIEW_W + 40);
      }
      if (d.x < 0) d.x += VIEW_W + 40;
    }
    if (n <= 0) return;
    ctx.fillStyle = RAIN_COLOUR;
    for (i = 0; i < n; i++) {
      d = drops[i];
      ctx.fillRect(Math.round(d.x), Math.round(d.y), 1, 3);
    }
  }

  // Storms flash every few seconds. The shake goes with each flash, if Tremor de tela is on.
  function updateLightning(dt, on) {
    if (!on) {
      flash = 0;
      lightningIn = C.LIGHTNING_MIN;
      return;
    }
    if (flash > 0) flash -= dt;
    lightningIn -= dt;
    if (lightningIn <= 0) {
      flash = LIGHTNING_SECONDS;
      lightningIn = C.LIGHTNING_MIN + Math.random() * (C.LIGHTNING_MAX - C.LIGHTNING_MIN);
      S.UI.shake();
    }
  }

  function drawFlash() {
    if (flash <= 0) return;
    ctx.globalAlpha = LIGHTNING_ALPHA * (flash / LIGHTNING_SECONDS);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.globalAlpha = 1;
  }

  // Clouds drift across the top of the view. The daylight tint that follows dims them too.
  function drawClouds(alpha) {
    ctx.globalAlpha = alpha;
    for (var i = 0; i < C.CLOUD_COUNT; i++) {
      var x = ((time * (4 + i * 2) + i * 151) % (VIEW_W + 80)) - 40;
      S.Sprites.draw(ctx, S.Sprites.cloud(i), x, 6 + (i % 2) * 22 + (i >> 1) * 10);
    }
    ctx.globalAlpha = 1;
  }

  // Clouds, daylight, weather tint, rain and lightning. Indoors only the daylight shows, weaker.
  function drawAtmosphere(m, s, dt, weather) {
    var outdoor = !m.indoor;
    var storm = outdoor && weather === "storm" && !!S.Prefs.get("lightning");

    if (outdoor) drawClouds(WEATHER_CLOUD[weather] || WEATHER_CLOUD.clear);

    refreshDaylight(s.clock);
    var a = dayAlpha * (m.indoor ? INDOOR_TINT : 1);
    if (a > 0) {
      ctx.fillStyle = dayCss;
      ctx.globalAlpha = a;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.globalAlpha = 1;
    }
    if (outdoor && WEATHER_TINT[weather] > 0) {
      ctx.fillStyle = SKY_TINT;
      ctx.globalAlpha = WEATHER_TINT[weather];
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.globalAlpha = 1;
    }

    drawRain(outdoor ? (WEATHER_RAIN[weather] || 0) : 0, dt);
    updateLightning(dt, storm);
    drawFlash();
  }

  // ---- The world, the camera and one frame of play ----

  // Ground, then props and people in depth order, then the atmosphere.
  function drawWorld(s, dt) {
    var m = S.World.load(S.Entities.playerMap());
    S.World.drawGround(ctx, m, cam, time);
    S.World.drawDepth(ctx, m, cam, S.Farm.addExtras(S.Entities.drawList(), m));
    drawAtmosphere(m, s, dt, S.Story.weather());
  }

  // The camera glides after Acvi, and jumps when he changes map or a scene moves him.
  function followCamera(dt) {
    var p = S.Entities.player();
    var mapId = S.Entities.playerMap();
    var jumped = mapId !== lastMap || Math.abs(p.x - lastX) + Math.abs(p.y - lastY) > SNAP_DISTANCE;
    S.World.follow(S.World.load(mapId), cam, p.x, p.y, dt, jumped);
    lastMap = mapId;
    lastX = p.x;
    lastY = p.y;
  }

  // One frame of play. Each step takes its keys before the next one looks.
  function runGame(dt) {
    S.Dialogue.update(dt);
    if (S.Minigames.isActive()) S.Minigames.update(dt);
    S.Story.update(dt);
    S.Menus.updateGame();
    if (S.UI.hasOverlay()) return;          // a screen opened this frame: the world waits

    var s = S.Story.stats();
    entStats.autoestima = s.autoestima;
    entStats.aprovacao = s.aprovacao;
    entStats.carrying = S.Minigames.carrying();
    entStats.careMode = S.Minigames.activeKind() === "care";
    var canMove = !S.Story.frozen() && !S.Dialogue.isActive() &&
      (!S.Minigames.isActive() || S.Minigames.walks());
    S.Entities.update(dt, entStats, canMove);

    followCamera(dt);
    S.UI.gameFrame(dt, cam);
  }

  // ---- The loop and drawing ----

  function frame(now) {
    requestAnimationFrame(frame);           // scheduled first, so an error cannot stop the loop
    if (last === null) last = now;
    var dt = Math.min(C.MAX_DT, Math.max(0, (now - last) / 1000));
    last = now;
    time += dt;

    S.Input.beginFrame();
    S.Menus.update();

    var shown = S.UI.isGameShown();
    if (S.UI.hasOverlay()) {
      S.UI.updateOverlay(dt);
    } else if (shown) {
      runGame(dt);
    }
    draw(dt, shown);
    S.Touch.update();                       // last: the controls follow this frame's state
  }

  function draw(dt, shown) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    if (!shown) {
      drawTitle();
      return;
    }
    drawWorld(S.Story.stats(), dt);
    if (S.Minigames.isActive()) S.Minigames.draw(ctx, cam);
  }

  // ---- Boot ----

  // Development helpers, only when the address contains "debug".
  function setupDebug() {
    if (window.location.search.indexOf("debug") === -1) return;
    S.debug = {
      setDay: function (n) { S.Story.debugDay(n); },
      setStat: function (name, value) { S.Story.debugStat(name, value); },
      addFlag: function (name) { S.Story.setFlag(name); },
      setClock: function (minutes) { S.Story.debugClock(minutes); },
      skipDialogue: function () { S.Dialogue.skip(); },
      skipMinigame: function () { S.Minigames.skip(); },
      checkMaps: function () { return S.Maps.validate(); }
    };
    console.info("[Semente] debug helpers are on: window.Semente.debug");
  }

  function boot() {
    stage = byId("stage");
    canvas = byId("game");
    ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    S.Input.init();
    S.Prefs.load();
    S.UI.init();
    S.Menus.init({
      newGame: function () { S.Story.newGame(); },
      loadGame: function (data) { S.Story.load(data); }
    });

    S.Touch.init();
    titleBack = buildTitleBackdrop();
    initRain();
    fit();
    window.addEventListener("resize", fit);
    setupDebug();
    S.Menus.openTitle();
    requestAnimationFrame(frame);
  }

  // A failure is logged, and a short notice is shown on the page.
  function start() {
    try {
      boot();
    } catch (err) {
      console.error("[Semente] could not start:", err);
      var box = byId("toast");
      if (box && S.Strings) {
        var msg = document.createElement("div");
        msg.className = "toast";
        msg.textContent = S.Strings.t("boot.failed");
        box.appendChild(msg);
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})(window.Semente);
