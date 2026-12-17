/* Semente Tardia - UI core, file 1 of 3 (ui.js).
 *
 * Holds what every screen shares: the element references, the overlay stack
 * (menus, cards and popups sit on it, and while one is open the world does not
 * update), button lists for keys and mouse, toasts, the fade to black, the
 * screen shake, and the saved settings as the page uses them.
 *
 * The rest of the UI is in two files, loaded after this one:
 *   ui_hud.js    the HUD, labels above people, the day and sleep cards and the
 *                task popup. Sets S.UI.dayCard, S.UI.sleepCard, S.UI.taskChoice.
 *   ui_menus.js  title, pause, settings, confirm, diary and endings. Sets
 *                S.UI.openDiary and S.UI.showEnding.
 *
 * An overlay is an object: { id, el, update(dt), onOpen(), onClose() }, where
 * el is its screen element. update, onOpen and onClose are optional.
 *
 * S.UI.init() runs once at boot, after S.Prefs.load(). It calls S.HUD.build().
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  var C = S.Config;
  var Str = S.Strings;
  var Inp = S.Input;

  var TOAST_MAX = 4;          // toasts on screen at once
  var FADE_HOLD = 0.12;       // seconds the screen stays black during a fade
  var SHAKE_SECONDS = 0.3;    // length of one screen shake
  var EDGE_X = 60;            // world labels stay this far inside the view
  var EDGE_Y = 44;
  var REQUIRED = [
    "stage", "hud", "hud-day", "hud-time", "bar-energy", "val-energy",
    "bar-autoestima", "val-autoestima", "bar-aprovacao", "val-aprovacao",
    "task-list", "pressure", "prompt", "thought", "toast", "fade",
    "task-choice", "task-choice-name"
  ];

  var el = {};                // element references, filled by init()
  var stack = [];             // open overlays; the last one is on top
  var gameShown = false;      // true while the game (not the title) is on
  var fadeBusy = false;

  // ---- Helpers ----

  function byId(id) {
    return document.getElementById(id);
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  // Runs a callback. A bug inside it is logged, and the game carries on.
  function safe(fn, arg) {
    if (typeof fn !== "function") return;
    try {
      fn(arg);
    } catch (err) {
      console.error("[Semente] UI callback failed:", err);
    }
  }

  function later(ms, fn) {
    window.setTimeout(fn, ms);
  }

  // Writes text only when it changed, so the DOM is not touched every frame.
  function setText(node, value) {
    var s = value === undefined || value === null ? "" : String(value);
    if (node.textContent !== s) node.textContent = s;
  }

  function para(text, cls) {
    var p = document.createElement("p");
    p.className = cls || "popup-desc";
    p.textContent = text;
    return p;
  }

  // Moves a node to a world point, relative to the camera, as a share of the
  // stage. The node's CSS transform puts its bottom centre on that point.
  function placeAt(node, x, y, cam) {
    var sx = clamp(x - cam.x, EDGE_X, C.VIEW_W - EDGE_X);
    var sy = clamp(y - cam.y, EDGE_Y, C.VIEW_H - 6);
    node.style.left = (sx / C.VIEW_W * 100).toFixed(2) + "%";
    node.style.top = (sy / C.VIEW_H * 100).toFixed(2) + "%";
  }

  // A screen with a centred panel inside it, hidden until it is opened.
  function makeScreen(extraClass) {
    var screen = document.createElement("div");
    screen.className = "screen hidden " + (extraClass || "");
    var popup = document.createElement("div");
    popup.className = "popup panel";
    screen.appendChild(popup);
    el.stage.appendChild(screen);
    return { screen: screen, popup: popup };
  }

  // ---- Overlay stack ----

  function top() {
    return stack.length ? stack[stack.length - 1] : null;
  }

  function hasOverlay() {
    return stack.length > 0;
  }

  // The HUD shows only on the bare game screen, never under a menu or a card.
  function refreshVisibility() {
    if (el.hud) el.hud.classList.toggle("hidden", !(gameShown && stack.length === 0));
  }

  // Puts an overlay on top. Opening one that is already open does nothing.
  function open(ov) {
    if (!ov || stack.indexOf(ov) !== -1) return;
    stack.push(ov);
    ov.el.classList.remove("hidden");
    if (ov.onOpen) safe(ov.onOpen);
    refreshVisibility();
  }

  // Takes an overlay off the stack. Story callbacks are not run here.
  function close(ov) {
    var i = stack.indexOf(ov);
    if (i === -1) return;
    stack.splice(i, 1);
    ov.el.classList.add("hidden");
    if (ov.onClose) safe(ov.onClose);
    refreshVisibility();
  }

  // Closes every overlay, top first.
  function closeAll() {
    while (stack.length) close(stack[stack.length - 1]);
  }

  // Gives this frame's keys to the top overlay.
  function updateOverlay(dt) {
    var ov = top();
    if (!ov || typeof ov.update !== "function") return;
    try {
      ov.update(dt);
    } catch (err) {
      console.error("[Semente] overlay '" + ov.id + "' failed:", err);
    }
  }

  // ---- Button lists ----

  // Highlights item i of a list and clears the others.
  function markSel(items, i) {
    for (var k = 0; k < items.length; k++) {
      items[k].classList.toggle("selected", k === i);
    }
  }

  // The next enabled item from sel, moving by dir (1 or -1), wrapping round.
  function moveSel(items, sel, dir) {
    var n = items.length;
    for (var k = 1; k <= n; k++) {
      var i = (((sel + dir * k) % n) + n) % n;
      if (!items[i].disabled) return i;
    }
    return sel;
  }

  // A button list for a screen. selector picks the buttons (default .menu-btn).
  // Hovering moves the highlight, and pressing a button does not move keyboard
  // focus onto it. The list is read live, so buttons may change or be hidden.
  function makeMenu(screen, selector) {
    var sel = selector || ".menu-btn";
    var m = {
      screen: screen,
      sel: 0,
      items: function () {
        return Array.prototype.slice.call(screen.querySelectorAll(sel));
      }
    };
    screen.addEventListener("mouseover", function (e) {
      var b = e.target.closest ? e.target.closest(sel) : null;
      if (!b || b.disabled || !screen.contains(b)) return;
      var items = m.items();
      var i = items.indexOf(b);
      if (i !== -1 && i !== m.sel) {
        m.sel = i;
        markSel(items, i);
      }
    });
    screen.addEventListener("mousedown", function (e) {
      if (e.target.closest && e.target.closest(sel)) e.preventDefault();
    });
    return m;
  }

  // Makes item i of a list the highlighted one.
  function selectItem(m, i) {
    var items = m.items();
    m.sel = items.length ? clamp(i, 0, items.length - 1) : 0;
    markSel(items, m.sel);
  }

  // Keys for a button list. Up and down move the highlight. Enter, Space or E
  // press it by clicking it, so the mouse and the keys do the same thing.
  // Returns true when a press was used.
  function menuKeys(m) {
    var items = m.items();
    if (!items.length) return false;
    var nav = Inp.nav();
    if (nav.y !== 0) {
      m.sel = moveSel(items, m.sel, nav.y);
      markSel(items, m.sel);
      S.Audio.play("move");
    }
    if (!Inp.advance()) return false;
    Inp.consumeAdvance();
    var b = items[m.sel];
    if (b && !b.disabled) {
      S.Audio.play("confirm");
      b.click();
    }
    return true;
  }

  // ---- Toasts ----

  // A short notice at the top of the screen. The oldest is dropped when there are too many.
  function toast(text) {
    if (!text || !el.toast) return;
    var node = document.createElement("div");
    node.className = "toast";
    node.textContent = text;
    el.toast.appendChild(node);
    while (el.toast.children.length > TOAST_MAX) {
      el.toast.removeChild(el.toast.children[0]);
    }
    later(C.TOAST_SECONDS * 1000, function () {
      if (node.parentNode) node.parentNode.removeChild(node);
    });
  }

  function clearToasts() {
    if (el.toast) el.toast.textContent = "";
  }

  // ---- Fade and shake ----

  // Fades to black, runs onBlack while the screen is dark, then fades back in
  // and runs onClear. A fade asked for during another one runs at once.
  function fade(onBlack, onClear) {
    if (fadeBusy) {
      safe(onBlack);
      safe(onClear);
      return;
    }
    fadeBusy = true;
    el.fade.classList.add("on");
    later(C.FADE_SECONDS * 1000, function () {
      safe(onBlack);
      later(FADE_HOLD * 1000, function () {
        el.fade.classList.remove("on");
        later(C.FADE_SECONDS * 1000, function () {
          fadeBusy = false;
          safe(onClear);
        });
      });
    });
  }

  function fading() {
    return fadeBusy;
  }

  // A short shake of the whole stage, when the Tremor de tela setting is on.
  function shake() {
    if (!S.Prefs.get("shake")) return;
    el.stage.classList.remove("shake");
    void el.stage.offsetWidth;          // restarts the CSS animation
    el.stage.classList.add("shake");
    later(SHAKE_SECONDS * 1000, function () {
      el.stage.classList.remove("shake");
    });
  }

  // ---- Settings as the page uses them ----

  // Pushes the saved settings into the audio, the dialogue and the page classes.
  function applyPrefs() {
    var P = S.Prefs;
    S.Audio.setVolume(P.get("volume"));
    S.Audio.setMuted(P.get("muted"));
    S.Dialogue.setTextSpeed(P.get("textSpeed"));
    document.body.classList.toggle("high-contrast", !!P.get("contrast"));
    document.documentElement.classList.toggle("large-text", !!P.get("largeText"));
  }

  // ---- Start-up and the game screen ----

  // Fills every element with a data-t attribute with its text from strings.js.
  function translate() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-t]"), function (node) {
      node.textContent = Str.t(node.getAttribute("data-t"));
    });
  }

  // Once, at boot.
  function init() {
    REQUIRED.forEach(function (id) {
      if (!byId(id)) throw new Error("[Semente] index.html is missing #" + id);
    });
    el.stage = byId("stage");
    el.hud = byId("hud");
    el.day = byId("hud-day");
    el.time = byId("hud-time");
    el.barEnergy = byId("bar-energy");
    el.valEnergy = byId("val-energy");
    el.barAuto = byId("bar-autoestima");
    el.valAuto = byId("val-autoestima");
    el.barAprov = byId("bar-aprovacao");
    el.valAprov = byId("val-aprovacao");
    el.taskList = byId("task-list");
    el.taskToggle = byId("task-toggle");
    el.taskCount = byId("task-count");
    el.hudTasks = byId("hud-tasks");
    el.pressure = byId("pressure");
    el.prompt = byId("prompt");
    el.thought = byId("thought");
    el.toast = byId("toast");
    el.fade = byId("fade");
    el.taskScreen = byId("task-choice");
    el.taskName = byId("task-choice-name");
    el.farm = byId("farm-hud");
    el.farmSeeds = byId("farm-seeds");
    el.farmStock = byId("farm-stock");
    el.farmPlot = byId("farm-plot");
    el.farmReady = byId("farm-ready");

    translate();
    applyPrefs();
    S.HUD.build();                      // ui_hud.js: speech bubble, cards, task popup
    refreshVisibility();
  }

  // Shows or hides the HUD. Turning it on refreshes the HUD at once.
  function showGame(on) {
    gameShown = !!on;
    if (on) S.HUD.reset();
    refreshVisibility();
  }

  // Called once per frame while the game runs and no overlay is open.
  function gameFrame(dt, cam) {
    S.HUD.frame(dt, cam);
  }

  S.UI = {
    el: el,
    init: init,
    toast: toast,
    clearToasts: clearToasts,
    fade: fade,
    fading: fading,
    shake: shake,
    open: open,
    close: close,
    closeAll: closeAll,
    top: top,
    hasOverlay: hasOverlay,
    updateOverlay: updateOverlay,
    menu: makeMenu,
    menuKeys: menuKeys,
    select: selectItem,
    markSel: markSel,
    showGame: showGame,
    gameFrame: gameFrame,
    applyPrefs: applyPrefs,
    makeScreen: makeScreen,
    para: para,
    setText: setText,
    placeAt: placeAt,
    safe: safe,
    later: later,
    clamp: clamp,
    isGameShown: function () { return gameShown; }
  };
})(window.Semente);
