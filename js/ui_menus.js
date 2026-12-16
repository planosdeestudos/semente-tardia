/* Semente Tardia - menus, file 3 of 3 (ui_menus.js).
 *
 * The title screen, the pause menu, the settings, the "are you sure?" confirm,
 * the diary and the ending card. Builds on ui.js (S.UI) and ui_hud.js.
 *
 * Setup, once at boot in main.js, after S.UI.init():
 *   S.Menus.init({ newGame: fn, loadGame: fn })
 *     newGame()        start a new game. The title is already closed.
 *     loadGame(data)   load a save from S.Save.read(). The title is already closed.
 *                      After either one, the HUD is shown. If one throws, the title
 *                      comes back with a notice.
 *   S.Menus.openTitle()   show the title screen.
 *
 * Each frame, main.js calls, in this order:
 *   S.Menus.update()          always. M mutes or unmutes, from any screen.
 *   S.UI.updateOverlay(dt)    when S.UI.hasOverlay() is true. No world update then.
 *   S.Menus.updateGame()      otherwise. J opens the diary and Esc the pause menu,
 *                             but only when the story is not busy. If it opened
 *                             something, skip the world for this frame.
 *
 * Also set here:
 *   S.Menus.isTitle()           true while the title is on top (draw its backdrop)
 *   S.UI.openDiary()            the desk in the house, or J
 *   S.UI.showEnding(id, quote)  the last screen. id: "best" | "path" | "open".
 *                               quote: one diary line, or null.
 *
 * Needs from save.js and the settings (S.Prefs):
 *   S.Save.peek()    null with no save; { ok: true, day } when it can be loaded;
 *                    { ok: false, reason: "corrupt" | "old" } otherwise
 *   S.Save.read()    the saved data for S.Story.load(), or null
 *   S.Prefs.get(key), S.Prefs.set(key, value)
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  var C = S.Config;
  var Str = S.Strings;
  var Inp = S.Input;

  var ARM_SECONDS = 0.4;       // a screen ignores its buttons this long after it opens
  var ENDING_ARM = 1.2;        // the ending waits longer, so mashed keys cannot skip it
  var SCROLL_SPEED = 120;      // px per second in the diary, while Up or Down is held
  var VOLUME_STEP = 0.1;
  var SPEEDS = ["slow", "normal", "fast"];
  var SKILL_KEYS = ["ordenha", "lenha", "colheita", "cerca", "cuidado", "observacao"];
  var TABS = ["notes", "reflections", "skills"];
  var REQUIRED = [
    "menu-title", "title-note", "menu-pause", "menu-settings", "settings-rows",
    "menu-confirm", "diary", "diary-body", "ending", "ending-title", "ending-text",
    "ending-credits"
  ];

  var el = {};                 // element references, filled by init()
  var hooks = { newGame: null, loadGame: null };
  var titleOv, pauseOv, settingsOv, confirmOv, diaryOv, endingOv;
  var titleMenu, pauseMenu, settingsMenu, confirmMenu, endingMenu;
  var rowNodes = [];           // the settings buttons, made once
  var armLeft = 0;             // seconds before the open screen takes presses
  var confirmDo = null;        // what "yes" does in the open confirm
  var diaryTab = "notes";      // remembered between openings

  // ---- Helpers ----

  function byId(id) {
    return document.getElementById(id);
  }

  function tick(dt) {
    if (armLeft > 0) armLeft -= dt;
  }

  function arm(seconds) {
    armLeft = seconds || ARM_SECONDS;
  }

  function onOff(on) {
    return Str.t(on ? "settings.on" : "settings.off");
  }

  // Calls handler(action) when a button with data-action inside the screen is clicked.
  function onAction(screen, handler) {
    Array.prototype.forEach.call(screen.querySelectorAll("[data-action]"), function (btn) {
      btn.addEventListener("click", function () {
        if (armLeft <= 0) handler(btn.getAttribute("data-action"));
      });
    });
  }

  // Ten squares, filled for each point, so the number is not the only cue.
  function pips(value) {
    var n = Math.max(0, Math.min(C.SKILL_MAX, value));
    return "■".repeat(n) + "□".repeat(C.SKILL_MAX - n);
  }

  // ---- Settings ----

  // Saves one setting, applies every setting, and refreshes the rows.
  function setPref(key, value) {
    S.Prefs.set(key, value);
    S.UI.applyPrefs();
    refreshRows();
  }

  // An on/off row: "Label: ligado" or "Label: desligado".
  function toggleRow(labelKey, prefKey) {
    return {
      label: function () {
        return Str.t(labelKey, { state: onOff(S.Prefs.get(prefKey)) });
      },
      change: function () {
        setPref(prefKey, !S.Prefs.get(prefKey));
      }
    };
  }

  // The rows in order. change(dir) runs on Enter (dir 1) and on Left or Right (dir -1 or 1).
  var ROWS = [
    {
      label: function () {
        return Str.t("settings.volume", { pct: Math.round(S.Prefs.get("volume") * 100) });
      },
      change: function (dir) {
        var v = Math.round((S.Prefs.get("volume") + dir * VOLUME_STEP) * 10) / 10;
        if (v > 1) v = 0;            // wraps round, so Enter always changes something
        if (v < 0) v = 1;
        setPref("volume", v);
        S.Audio.play("blip");
      }
    },
    {
      label: function () {
        return Str.t("settings.sound", { state: onOff(!S.Prefs.get("muted")) });
      },
      change: function () {
        setPref("muted", !S.Prefs.get("muted"));
      }
    },
    {
      label: function () {
        return Str.t("settings.textSpeed", { value: Str.t("settings.speed." + S.Prefs.get("textSpeed")) });
      },
      change: function (dir) {
        var i = SPEEDS.indexOf(S.Prefs.get("textSpeed"));
        if (i < 0) i = 1;
        setPref("textSpeed", SPEEDS[(i + dir + SPEEDS.length) % SPEEDS.length]);
      }
    },
    toggleRow("settings.shake", "shake"),
    toggleRow("settings.contrast", "contrast"),
    toggleRow("settings.largeText", "largeText"),
    toggleRow("settings.lightning", "lightning")
  ];

  function refreshRows() {
    ROWS.forEach(function (row, i) {
      if (rowNodes[i]) S.UI.setText(rowNodes[i], row.label());
    });
  }

  // The row buttons are made once. Only their text changes.
  function buildRows() {
    el.settingsRows.textContent = "";
    rowNodes = ROWS.map(function (row) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "setting-btn";
      b.addEventListener("click", function () {
        if (armLeft <= 0) row.change(1);
      });
      el.settingsRows.appendChild(b);
      return b;
    });
  }

  function settingsUpdate(dt) {
    tick(dt);
    if (Inp.wasPressed("pause")) {
      Inp.consume("pause");
      S.UI.close(settingsOv);
      return;
    }
    if (armLeft > 0) return;
    var nav = Inp.nav();
    var row = ROWS[settingsMenu.sel];     // undefined on the Voltar button
    if (nav.x !== 0 && row) row.change(nav.x);
    S.UI.menuKeys(settingsMenu);
  }

  // ---- Title ----

  // Shows the save state, and enables Continue only for a save that can be loaded.
  function refreshTitle() {
    var info = S.Save.peek();
    var canLoad = !!(info && info.ok);
    var note = Str.t("title.corrupt");
    if (!info) note = Str.t("title.noSave");
    else if (canLoad) note = Str.t("title.lastSave", { day: info.day, total: C.DAY_COUNT });
    else if (info.reason === "old") note = Str.t("title.oldVersion");
    S.UI.setText(el.titleNote, note);
    el.titleContinue.disabled = !canLoad;
    return canLoad;
  }

  function titleUpdate(dt) {
    tick(dt);
    if (armLeft <= 0) S.UI.menuKeys(titleMenu);
  }

  function titleAction(action) {
    if (action === "new") startNew();
    else if (action === "continue") loadSaved();
    else if (action === "settings") S.UI.open(settingsOv);
  }

  function openTitle() {
    S.UI.showGame(false);
    S.UI.closeAll();
    S.UI.open(titleOv);
  }

  // Runs a start hook. If it throws, the title comes back with a notice.
  function start(fn, arg) {
    try {
      fn(arg);
    } catch (err) {
      console.error("[Semente] could not start the game:", err);
      openTitle();
      S.UI.toast(Str.t("title.startFailed"));
      return false;
    }
    S.UI.showGame(true);
    return true;
  }

  function startNew() {
    var go = function () {
      S.UI.closeAll();
      start(hooks.newGame);
    };
    var info = S.Save.peek();
    if (info && info.ok) askConfirm("menu.confirmNew", "menu.confirmYes", go);
    else go();
  }

  function loadSaved() {
    var data = S.Save.read();
    if (!data) {
      refreshTitle();
      S.UI.toast(Str.t("title.corrupt"));
      return;
    }
    S.UI.closeAll();
    if (start(hooks.loadGame, data)) S.UI.toast(Str.t("toast.loaded"));
  }

  // ---- Pause ----

  function pauseUpdate(dt) {
    tick(dt);
    if (Inp.wasPressed("pause")) {
      Inp.consume("pause");
      S.UI.close(pauseOv);
      return;
    }
    if (armLeft <= 0) S.UI.menuKeys(pauseMenu);
  }

  function pauseAction(action) {
    if (action === "resume") S.UI.close(pauseOv);
    else if (action === "settings") S.UI.open(settingsOv);
    else if (action === "title") askConfirm("menu.confirmTitle", "menu.confirmBack", openTitle);
  }

  // ---- Confirm ----

  // "No" is highlighted first, so a stray Enter cannot throw the game away. Esc means no.
  function askConfirm(textKey, yesKey, onYes) {
    confirmDo = onYes;
    S.UI.setText(el.confirmText, Str.t(textKey));
    S.UI.setText(el.confirmYes, Str.t(yesKey));
    S.UI.open(confirmOv);
  }

  function answer(yes) {
    var go = confirmDo;
    confirmDo = null;
    S.UI.close(confirmOv);
    if (yes) S.UI.safe(go);
  }

  function confirmUpdate(dt) {
    tick(dt);
    if (Inp.wasPressed("pause")) {
      Inp.consume("pause");
      answer(false);
      return;
    }
    if (armLeft <= 0) S.UI.menuKeys(confirmMenu);
  }

  // ---- Diary ----

  function openDiary() {
    S.UI.open(diaryOv);
  }

  // Notes and reflections, oldest first, each with its day and time.
  function listEntries(body, list, emptyKey) {
    if (!list || list.length === 0) {
      body.appendChild(S.UI.para(Str.t(emptyKey), "note"));
      return;
    }
    list.forEach(function (entry) {
      var box = document.createElement("div");
      box.className = "entry";
      var when = document.createElement("div");
      when.className = "when";
      when.textContent = Str.t("diary.stamp", { day: entry.day, time: Str.clock(entry.clock) });
      var text = document.createElement("div");
      text.textContent = entry.text;
      box.appendChild(when);
      box.appendChild(text);
      body.appendChild(box);
    });
  }

  // One row per skill: its name, its value, and ten squares.
  function skillRows(body) {
    body.appendChild(S.UI.para(Str.t("diary.skillsNote"), "note"));
    var skills = S.Story.stats().skills;
    SKILL_KEYS.forEach(function (key) {
      var value = skills[key] || 0;
      var box = document.createElement("div");
      box.className = "entry";
      box.textContent = Str.t("diary.skillRow", {
        name: Str.t("skill." + key), value: value, max: C.SKILL_MAX
      }) + "   " + pips(value);
      body.appendChild(box);
    });
  }

  function renderDiary() {
    el.tabs.forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-tab") === diaryTab);
    });
    var body = el.diaryBody;
    body.textContent = "";
    body.scrollTop = 0;
    if (diaryTab === "notes") listEntries(body, S.Story.notes(), "diary.emptyNotes");
    else if (diaryTab === "reflections") listEntries(body, S.Story.reflections(), "diary.emptyReflections");
    else skillRows(body);
  }

  // Left and Right change tabs. Up and Down scroll while held. J or Esc closes.
  function diaryUpdate(dt) {
    if (Inp.wasPressed("diary") || Inp.wasPressed("pause")) {
      Inp.consume("diary");
      Inp.consume("pause");
      S.UI.close(diaryOv);
      return;
    }
    var nav = Inp.nav();
    if (nav.x !== 0) {
      var i = TABS.indexOf(diaryTab);
      diaryTab = TABS[(i + nav.x + TABS.length) % TABS.length];
      S.Audio.play("move");
      renderDiary();
    }
    var axis = Inp.axis();
    if (axis.y !== 0) el.diaryBody.scrollTop += axis.y * SCROLL_SPEED * dt;
  }

  // ---- Ending ----

  // The last screen: title, narration, a quote, a gentle note (open ending only),
  // credits, and the way back to the menu.
  function showEnding(id, quote) {
    var key = id === "best" || id === "path" ? id : "open";
    S.UI.showGame(false);
    S.UI.closeAll();
    S.UI.setText(el.endingTitle, Str.t("end." + key + ".title"));
    S.UI.setText(el.endingText, Str.t("end." + key + ".text"));
    el.endingExtra.textContent = "";
    if (quote) {
      el.endingExtra.appendChild(S.UI.para(Str.t("end.quote", { text: quote }), "ending-text"));
    }
    if (key === "open") {
      el.endingExtra.appendChild(S.UI.para(Str.t("end.gentle"), "ending-text"));
    }
    el.endingCredits.textContent = "";
    el.endingCredits.appendChild(S.UI.para(Str.t("credits.title"), "popup-title"));
    Str.list("credits.lines").forEach(function (line) {
      el.endingCredits.appendChild(S.UI.para(line, "note"));
    });
    S.UI.open(endingOv);
  }

  function endingUpdate(dt) {
    tick(dt);
    if (armLeft <= 0) S.UI.menuKeys(endingMenu);
  }

  function endingAction(action) {
    if (action === "title") openTitle();
  }

  
  // ---- Frame ----

  // First, every frame: M mutes or unmutes, from any screen.
  function update() {
    if (!Inp.wasPressed("mute")) return;
    Inp.consume("mute");
    var muted = !S.Prefs.get("muted");
    setPref("muted", muted);
    S.UI.toast(Str.t(muted ? "toast.muted" : "toast.unmuted"));
  }

  // While the game runs with no screen open. Never over a scene, minigame, card or fade.
  function updateGame() {
    if (S.UI.hasOverlay() || S.Story.busy()) return;
    if (Inp.wasPressed("diary")) {
      Inp.consume("diary");
      openDiary();
    } else if (Inp.wasPressed("pause")) {
      Inp.consume("pause");
      S.UI.open(pauseOv);
    }
  }

  // ---- Setup ----

  function init(callbacks) {
    REQUIRED.forEach(function (id) {
      if (!byId(id)) throw new Error("[Semente] index.html is missing #" + id);
    });
    hooks.newGame = callbacks && callbacks.newGame;
    hooks.loadGame = callbacks && callbacks.loadGame;

    el.title = byId("menu-title");
    el.titleNote = byId("title-note");
    el.titleContinue = el.title.querySelector('[data-action="continue"]');
    el.pause = byId("menu-pause");
    el.settings = byId("menu-settings");
    el.settingsRows = byId("settings-rows");
    el.confirm = byId("menu-confirm");
    el.confirmText = el.confirm.querySelector(".popup-desc");
    el.confirmYes = el.confirm.querySelector('[data-action="yes"]');
    el.diary = byId("diary");
    el.diaryBody = byId("diary-body");
    el.tabs = Array.prototype.slice.call(el.diary.querySelectorAll(".tab-btn"));
    el.diaryClose = byId("diary-close");
    el.diaryClose.addEventListener("click", function () { S.UI.close(diaryOv); });
    el.ending = byId("ending");
    el.endingTitle = byId("ending-title");
    el.endingText = byId("ending-text");
    el.endingCredits = byId("ending-credits");
    el.endingExtra = document.createElement("div");
    el.endingText.parentNode.insertBefore(el.endingExtra, el.endingCredits);

    titleMenu = S.UI.menu(el.title, ".menu-btn");
    pauseMenu = S.UI.menu(el.pause, ".menu-btn");
    settingsMenu = S.UI.menu(el.settings, ".setting-btn, .menu-btn");
    confirmMenu = S.UI.menu(el.confirm, ".menu-btn");
    endingMenu = S.UI.menu(el.ending, ".menu-btn");

    onAction(el.title, titleAction);
    onAction(el.pause, pauseAction);
    onAction(el.settings, function (action) {
      if (action === "back") S.UI.close(settingsOv);
    });
    onAction(el.confirm, function (action) {
      answer(action === "yes");
    });
    onAction(el.ending, endingAction);

    buildRows();
    refreshRows();
    el.tabs.forEach(function (btn) {
      btn.addEventListener("mousedown", function (e) { e.preventDefault(); });
      btn.addEventListener("click", function () {
        diaryTab = btn.getAttribute("data-tab");
        renderDiary();
      });
    });

    titleOv = {
      id: "title", el: el.title, update: titleUpdate,
      onOpen: function () {
        var canLoad = refreshTitle();
        arm();
        S.UI.select(titleMenu, canLoad ? 1 : 0);
      }
    };
    pauseOv = {
      id: "pause", el: el.pause, update: pauseUpdate,
      onOpen: function () { arm(); S.UI.select(pauseMenu, 0); }
    };
    settingsOv = {
      id: "settings", el: el.settings, update: settingsUpdate,
      onOpen: function () { refreshRows(); arm(); S.UI.select(settingsMenu, 0); }
    };
    confirmOv = {
      id: "confirm", el: el.confirm, update: confirmUpdate,
      onOpen: function () { arm(); S.UI.select(confirmMenu, 1); }
    };
    diaryOv = { id: "diary", el: el.diary, update: diaryUpdate, onOpen: renderDiary };
    endingOv = {
      id: "ending", el: el.ending, update: endingUpdate,
      onOpen: function () { arm(ENDING_ARM); S.UI.select(endingMenu, 0); }
    };
  }

  S.UI.openDiary = openDiary;
  S.UI.showEnding = showEnding;

  S.Menus = {
    init: init,
    openTitle: openTitle,
    isTitle: function () { return S.UI.top() === titleOv; },
    update: update,
    updateGame: updateGame
  };
})(window.Semente);
