/* Semente Tardia - saving and settings (save.js).
 *
 * S.Save   the game's single save slot, in localStorage. story.js writes it at dawn
 *          and at the end of each day, through S.Save.autosave(reason).
 * S.Prefs  the player's settings, in localStorage: volume, sound on or off, text
 *          speed, screen shake, high contrast and large text.
 *
 * If the browser refuses localStorage (private windows, blocked storage), both still
 * work for the rest of the session. The player is told once, because the save and
 * the settings are lost when the page closes.
 *
 * Load order: after ui_menus.js, before main.js. The settings load as soon as this
 * file runs, so S.Prefs.get works from the first call. Calling load() again is harmless.
 *
 * S.Save
 *   autosave(reason)  stores S.Story.serialize(). Returns true when localStorage kept it.
 *   peek()            null when there is no save. { ok: true, day } when it can be loaded.
 *                     { ok: false, reason } otherwise: "corrupt", or "old" for a save
 *                     made by another version of the game.
 *   read()            the game data for S.Story.load(data), or null.
 *   clear()           deletes the save. For the debug helper and tests.
 *   available()       false when this browser gives no storage at all.
 *
 * S.Prefs
 *   get(key)          the current value of a setting.
 *   set(key, value)   checks the value, keeps it and stores it. Returns the value kept.
 *   load()            reads the stored settings. Missing or wrong values use the defaults.
 *   reset()           restores the defaults.
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  var C = S.Config;
  var Str = S.Strings;

  var DEFAULTS = C.SETTINGS_DEFAULTS;
  var TEXT_SPEEDS = ["slow", "normal", "fast"];
  var PROBE_KEY = "semente.probe";

  // ---- Storage: localStorage when it works, memory otherwise ----

  // Checks that localStorage can be read and written. Some browsers throw on
  // access (blocked cookies), and some throw on write (full storage, private modes).
  function openStore() {
    try {
      var s = window.localStorage;
      s.setItem(PROBE_KEY, "1");
      s.removeItem(PROBE_KEY);
      return s;
    } catch (err) {
      return null;
    }
  }

  var store = openStore();
  var mem = {};            // saves that localStorage refused, kept for this session
  var warnedSave = false;  // the "could not save" toast shows once per session

  function hasOwn(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  // The newest text for a key. Memory comes first: it only holds a value that
  // localStorage refused, which is newer than anything stored.
  function readRaw(key) {
    if (hasOwn(mem, key)) return mem[key];
    if (!store) return null;
    try {
      return store.getItem(key);
    } catch (err) {
      return null;
    }
  }

  // Returns true when localStorage kept the text. Otherwise the text stays in memory.
  function writeRaw(key, text) {
    if (store) {
      try {
        store.setItem(key, text);
        delete mem[key];
        return true;
      } catch (err) {
        console.warn("[Semente] localStorage refused '" + key + "':", err);
      }
    }
    mem[key] = text;
    return false;
  }

  function removeRaw(key) {
    delete mem[key];
    if (!store) return;
    try {
      store.removeItem(key);
    } catch (err) {
      console.warn("[Semente] could not remove '" + key + "':", err);
    }
  }

  // ---- S.Save ----

  // Reads and checks the save. Returns null when there is no save at all.
  function inspect() {
    var raw = readRaw(C.SAVE_KEY);
    if (typeof raw !== "string") return null;
    var data;
    try {
      data = JSON.parse(raw);
    } catch (err) {
      return { ok: false, reason: "corrupt" };
    }
    if (!data || typeof data !== "object") return { ok: false, reason: "corrupt" };
    if (data.version !== C.SAVE_VERSION) return { ok: false, reason: "old" };
    var g = data.game;
    if (!g || typeof g !== "object" || typeof g.day !== "number" || !isFinite(g.day)) {
      return { ok: false, reason: "corrupt" };
    }
    return {
      ok: true,
      day: Math.min(C.DAY_COUNT, Math.max(1, Math.floor(g.day))),
      game: g
    };
  }

  // What the title screen needs: whether there is a save, and whether it can be loaded.
  function peek() {
    var info = inspect();
    if (!info) return null;
    return info.ok ? { ok: true, day: info.day } : { ok: false, reason: info.reason };
  }

  // The game data for S.Story.load(data), or null when there is no usable save.
  function read() {
    var info = inspect();
    return info && info.ok ? info.game : null;
  }

  // Stores the game as it is now. The reason ("dawn", "night") is kept for reference.
  function autosave(reason) {
    var text;
    try {
      text = JSON.stringify({
        version: C.SAVE_VERSION,
        savedAt: new Date().toISOString(),
        reason: String(reason || ""),
        game: S.Story.serialize()
      });
    } catch (err) {
      console.error("[Semente] autosave skipped:", err);
      return false;
    }
    var kept = writeRaw(C.SAVE_KEY, text);
    if (!kept && !warnedSave) {
      warnedSave = true;
      S.UI.toast(Str.t("toast.saveFailed"));
    }
    return kept;
  }

  function clear() {
    removeRaw(C.SAVE_KEY);
    warnedSave = false;
  }

  function available() {
    return store !== null;
  }

  S.Save = {
    autosave: autosave,
    peek: peek,
    read: read,
    clear: clear,
    available: available
  };

  // ---- S.Prefs ----

  function asBool(v) {
    return typeof v === "boolean" ? v : undefined;
  }

  // One checker per setting: returns the value to keep, or undefined to reject it.
  var RULES = {
    volume: function (v) {
      return typeof v === "number" && isFinite(v) ? Math.min(1, Math.max(0, v)) : undefined;
    },
    muted: asBool,
    textSpeed: function (v) {
      return TEXT_SPEEDS.indexOf(v) !== -1 ? v : undefined;
    },
    shake: asBool,
    contrast: asBool,
    largeText: asBool,
    lightning: asBool
  };

  var prefs = {};          // the current settings, complete once load() has run

  function defaults() {
    var out = {};
    Object.keys(DEFAULTS).forEach(function (key) {
      out[key] = DEFAULTS[key];
    });
    return out;
  }

  // Stores all the settings. If storage is refused, they last until the page closes.
  function persist() {
    if (!store) return;
    try {
      store.setItem(C.SETTINGS_KEY, JSON.stringify(prefs));
    } catch (err) {
      console.warn("[Semente] could not store the settings:", err);
    }
  }

  // Reads the stored settings. Anything missing or wrong keeps its default.
  function load() {
    var saved = null;
    var raw = readRaw(C.SETTINGS_KEY);
    if (typeof raw === "string") {
      try {
        saved = JSON.parse(raw);
      } catch (err) {
        console.warn("[Semente] the saved settings could not be read; using the defaults.");
      }
    }
    if (!saved || typeof saved !== "object") saved = {};
    var next = defaults();
    Object.keys(RULES).forEach(function (key) {
      var v = RULES[key](saved[key]);
      if (v !== undefined) next[key] = v;
    });
    prefs = next;
  }

  function get(key) {
    return hasOwn(prefs, key) ? prefs[key] : DEFAULTS[key];
  }

  // Checks the value, keeps it, and stores the settings. Returns the value kept.
  function set(key, value) {
    if (!hasOwn(RULES, key)) {
      console.warn("[Semente] unknown setting '" + key + "'");
      return get(key);
    }
    var v = RULES[key](value);
    if (v === undefined) {
      console.warn("[Semente] rejected the value for '" + key + "':", value);
      return get(key);
    }
    prefs[key] = v;
    persist();
    return v;
  }

  function reset() {
    prefs = defaults();
    persist();
  }

  S.Prefs = {
    load: load,
    get: get,
    set: set,
    reset: reset
  };

  load();
})(window.Semente);
