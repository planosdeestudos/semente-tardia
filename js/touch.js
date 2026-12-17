/* Semente Tardia - on-screen controls for touch screens (touch.js).
 *
 * During exploration: a D-pad, the action button, and Observar, Diário and Menu.
 * During the walking minigames (care, and the race): the D-pad, and the action
 * button for care. During harvest: the D-pad, the action button and Observar.
 * During the timing bars (milk and wood): the action button alone. During the
 * fence: the four number keys. On a minigame's result card: the action button,
 * to continue. Rafael's scripted attempt, and any dialogue, show no controls.
 *
 * Each button presses the same action as its key, through Input.press (held),
 * Input.tap (one press) or Input.release. Nothing else in the game changes.
 *
 * After IDLE_MS with no touch, the buttons fade but stay tappable. A touch brings them back.
 *
 * A touch screen is one whose main pointer is coarse (a finger). Adding "touch"
 * to the address forces the controls on, for testing with a mouse.
 *
 * Usage: main.js calls init() once the screens are set up, and update() at the end
 * of each frame. fit() and the strings read on() and portrait().
 * Load order: after ui_menus.js, before save.js and main.js.
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  var TOUCH = /[?&]touch(&|=|$)/.test(window.location.search) ||
    !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);

  var DIRS = ["up", "down", "left", "right"];

  // The buttons each mode shows, by their data-touch name.
  var SHOWN = {
    explore: DIRS.concat(["action", "observe", "diary", "pause"]),
    walk: DIRS.concat(["action"]),           // care: walk slowly, press in rhythm
    race: DIRS,                              // the race: walking only
    harvest: DIRS.concat(["action", "observe"]),
    bar: ["action"],                         // milk and wood: one press at the right moment
    fence: ["key1", "key2", "key3", "key4"],
    farm: DIRS.concat(["action", "observe", "diary", "pause", "key1", "key2"]),   // the campo: seed keys 1 and 2
    result: ["action"]                       // a result card: press to continue
  };

  // Buttons that send one press, rather than a hold.
  var TAP = { observe: true, diary: true, pause: true, key1: true, key2: true, key3: true, key4: true };

  var root = null;          // the #touch element
  var buttons = [];         // every [data-touch] button
  var shown = "";           // the mode last applied
  var resultCard = null;    // the minigame result card, found on first use
  var IDLE_MS = 3000;       // the buttons fade after this long with no touch
  var lastTouch = 0;        // when the screen was last touched (ms)

  // Any touch on the screen wakes the buttons; they fade again after IDLE_MS without one.
  function wake() {
    lastTouch = Date.now();
    if (root) root.classList.remove("idle");
  }

  function resultUp() {
    if (!resultCard) resultCard = document.querySelector(".mg-result");
    return !!resultCard && !resultCard.classList.contains("hidden");
  }

  // The mode for the screen right now.
  function modeNow() {
    if (!S.UI.isGameShown() || S.UI.hasOverlay()) return "hide";
    if (S.Dialogue.isActive()) return "hide";   // a dialogue has the screen, even over a minigame
    if (S.Minigames.isActive()) {
      if (resultUp()) return "result";
      switch (S.Minigames.activeKind()) {
        case "careRafael": return "hide";    // Rafael's scripted attempt: nothing to press
        case "fence": return "fence";
        case "race": return "race";
        case "harvest": return "harvest";
        case "care": return "walk";
        default: return "bar";               // milk and wood
      }
    }
    if (S.Story.frozen()) return "hide";
    return S.Entities.playerMap() === "campo" ? "farm" : "explore";
  }

  // Releases one button: its held action, and its pressed look.
  function release(name, btn) {
    if (!TAP[name]) S.Input.release(name);
    if (btn) btn.classList.remove("down");
  }

  // Shows the buttons for the mode. When the controls hide, every held button is
  // released, so a direction cannot stick when a dialogue or a menu opens.
  function update() {
    if (!root) return;
    var held = buttons.some(function (b) { return b.classList.contains("down"); });
    if (!held && Date.now() - lastTouch > IDLE_MS) root.classList.add("idle");
    var mode = modeNow();
    if (mode === shown) return;
    shown = mode;
    if (mode === "hide") {
      buttons.forEach(function (btn) { release(btn.getAttribute("data-touch"), btn); });
    }
    root.classList.toggle("hidden", mode === "hide");
    root.classList.toggle("farm-keys", mode === "farm");
    var list = SHOWN[mode] || [];
    buttons.forEach(function (btn) {
      btn.classList.toggle("hidden", list.indexOf(btn.getAttribute("data-touch")) === -1);
    });
  }

  function init() {
    if (!TOUCH) return;
    root = document.getElementById("touch");
    if (!root) return;
    document.documentElement.classList.add("touch-ui");
    lastTouch = Date.now();
    document.addEventListener("pointerdown", wake, true);
    document.addEventListener("pointerup", wake, true);
    buttons = Array.prototype.slice.call(root.querySelectorAll("[data-touch]"));
    buttons.forEach(function (btn) {
      var name = btn.getAttribute("data-touch");
      btn.addEventListener("pointerdown", function (e) {
        e.preventDefault();                  // no focus ring, no text selection, no ghost clicks
        if (btn.setPointerCapture) {
          try { btn.setPointerCapture(e.pointerId); } catch (err) { /* the press still counts */ }
        }
        if (TAP[name]) S.Input.tap(name); else S.Input.press(name);
        btn.classList.add("down");
      });
      var up = function () { release(name, btn); };
      btn.addEventListener("pointerup", up);
      btn.addEventListener("pointercancel", up);
      btn.addEventListener("lostpointercapture", up);
    });
    root.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  }

  S.Touch = {
    on: function () { return TOUCH; },
    portrait: function () { return TOUCH && window.innerHeight > window.innerWidth; },
    init: init,
    update: update
  };
})(window.Semente);
