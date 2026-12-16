/* Semente Tardia - keyboard state and action mapping.
 * Keys are matched by e.code, so WASD stays on the same physical keys
 * whatever the keyboard layout.
 * On-screen buttons (touch.js) press the pseudo codes "Touch:<action>", through
 * press, release and tap, so every system sees them like a key.
 * Usage: main.js calls Input.init() once, then Input.beginFrame() at the
 * start of every frame. Systems ask isDown (held), wasPressed (pressed this
 * frame) or consume (mark a press as handled so nothing else reacts to it).
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  // Logical action -> physical key codes.
  var BINDINGS = {
    up: ["ArrowUp", "KeyW", "Touch:up"],
    down: ["ArrowDown", "KeyS", "Touch:down"],
    left: ["ArrowLeft", "KeyA", "Touch:left"],
    right: ["ArrowRight", "KeyD", "Touch:right"],
    confirm: ["Enter", "NumpadEnter"],
    action: ["Space", "KeyE", "Touch:action"],   // interact, strike, harvest, sleep
    observe: ["KeyO", "Touch:observe"],
    diary: ["KeyJ", "Touch:diary"],
    pause: ["Escape", "Touch:pause"],
    mute: ["KeyM"],
    key1: ["Digit1", "Numpad1", "Touch:key1"],
    key2: ["Digit2", "Numpad2", "Touch:key2"],
    key3: ["Digit3", "Numpad3", "Touch:key3"],
    key4: ["Digit4", "Numpad4", "Touch:key4"]
  };

  // Short names for prompts and hints.
  var LABELS = {
    KeyE: "E", KeyO: "O", KeyJ: "J", KeyM: "M",
    Space: "Espaço", Enter: "Enter", Escape: "Esc",
    ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→"
  };

  var bound = {};                  // physical code -> true when the game uses it
  Object.keys(BINDINGS).forEach(function (action) {
    BINDINGS[action].forEach(function (code) { bound[code] = true; });
  });

  var held = {};                   // code -> true while physically down
  var incoming = {};               // presses received since the last beginFrame
  var pressed = {};                // presses valid during the current frame
  var axisOut = { x: 0, y: 0 };    // reused each frame to avoid allocations
  var navOut = { x: 0, y: 0 };

  function clear(obj) {
    for (var k in obj) delete obj[k];
  }

  function anyOf(obj, action) {
    var codes = BINDINGS[action];
    if (!codes) return false;
    for (var i = 0; i < codes.length; i++) {
      if (obj[codes[i]]) return true;
    }
    return false;
  }

  function onKeyDown(e) {
    if (!bound[e.code]) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;  // leave browser shortcuts alone
    e.preventDefault();                              // no page scroll, no button clicks
    if (S.Audio) S.Audio.unlock();                   // first key press enables sound
    held[e.code] = true;
    if (!e.repeat) incoming[e.code] = true;
  }

  function onKeyUp(e) {
    if (!bound[e.code]) return;
    e.preventDefault();
    delete held[e.code];
  }

  var Input = {
    init: function () {
      window.addEventListener("keydown", onKeyDown);
      window.addEventListener("keyup", onKeyUp);
      window.addEventListener("pointerdown", function () {
        if (S.Audio) S.Audio.unlock();
      });
      window.addEventListener("blur", function () { Input.reset(); });
      document.addEventListener("visibilitychange", function () {
        if (document.hidden) Input.reset();
      });
    },

    // Call once at the start of every frame.
    beginFrame: function () {
      var old = pressed;
      pressed = incoming;
      incoming = old;
      clear(incoming);
    },

    // Held down right now: movement, holding a button.
    isDown: function (action) {
      return anyOf(held, action);
    },

    // Pressed since the previous frame: lasts exactly one frame.
    wasPressed: function (action) {
      return anyOf(pressed, action);
    },

    // Dialogue advances with Enter or Space.
    advance: function () {
      return anyOf(pressed, "confirm") || anyOf(pressed, "action");
    },

    // Mark a press as handled so later systems in the same frame ignore it.
    consume: function (action) {
      var codes = BINDINGS[action] || [];
      for (var i = 0; i < codes.length; i++) delete pressed[codes[i]];
    },

    // Dialogue consumes both of its keys at once.
    consumeAdvance: function () {
      Input.consume("confirm");
      Input.consume("action");
    },

    // Movement vector from held keys, diagonals normalized.
    // Returns a shared object: read it, do not keep it.
    axis: function () {
      var x = (anyOf(held, "right") ? 1 : 0) - (anyOf(held, "left") ? 1 : 0);
      var y = (anyOf(held, "down") ? 1 : 0) - (anyOf(held, "up") ? 1 : 0);
      if (x !== 0 && y !== 0) {
        x *= 0.7071;
        y *= 0.7071;
      }
      axisOut.x = x;
      axisOut.y = y;
      return axisOut;
    },

    // Menu and grid steps: -1, 0 or 1 per axis, from presses this frame.
    nav: function () {
      navOut.x = (anyOf(pressed, "right") ? 1 : 0) - (anyOf(pressed, "left") ? 1 : 0);
      navOut.y = (anyOf(pressed, "down") ? 1 : 0) - (anyOf(pressed, "up") ? 1 : 0);
      return navOut;
    },

    // Friendly key name for prompts, e.g. "E" or "Espaço".
    label: function (action) {
      var codes = BINDINGS[action];
      if (!codes) return "";
      var code = codes[0];
      return LABELS[code] || code.replace(/^(Key|Digit|Numpad)/, "");
    },

    // On-screen buttons: held while the finger is down (press and release).
    press: function (action) {
      var code = "Touch:" + action;
      held[code] = true;
      incoming[code] = true;
    },

    release: function (action) {
      delete held["Touch:" + action];
    },

    // One press, for buttons that act once (Observar, Diário, Menu, the number keys).
    tap: function (action) {
      incoming["Touch:" + action] = true;
    },

    // Drop everything (used when the window loses focus).
    reset: function () {
      clear(held);
      clear(incoming);
      clear(pressed);
    }
  };

  S.Input = Input;
})(window.Semente);
