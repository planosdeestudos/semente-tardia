/* Semente Tardia - dialogue: typewriter text, speaker names and choices.
 *
 * Plays scenes written as data (story.js holds them). A scene looks like:
 *   { id: "d7_dinner_1", lines: [ line, line, { choices: [...] }, line ] }
 *
 * A text line:
 *   speaker  "acvi" | "pai" | "mae" | "rafael" | "bruna" | "tiago" | "nonato" |
 *            "bolota" | "margarida" | "nuvem". "" or "narrador" is narration.
 *   text     a string, or a function that returns one. Read when the line starts.
 *   key      a strings.js id, used instead of text. vars fills its {placeholders}.
 *   when     optional. The line is skipped when this returns false.
 *   wait     optional. Seconds of silence before the line starts.
 *   until    optional. The line waits until this returns true, for example until
 *            the family has walked to their spots. It starts anyway after 10 s.
 *   run      optional. Called when the line starts: staging, flags, sounds.
 *   A line with no text, key or choices is a silent step: only its run is called.
 *
 * A choice line:
 *   choices  [ { text, key, vars, visible, run, effects, flags }, ... ]
 *   visible  optional. The option is hidden when this returns false.
 *   The picked option's run is called, then opts.onChoose(option). Dialogue never
 *   reads effects or flags: story.js applies them.
 *
 * API: S.Dialogue
 *   play(scene, { onChoose, onEnd })  start a scene. While one runs, later calls queue.
 *                                     onEnd receives the scene.
 *   say(speaker, text, onEnd)         a single line.
 *   update(dt)                        once per frame, after S.Input.beginFrame() and
 *                                     before the world. It uses and consumes its keys.
 *                                     Skip it while a menu is open.
 *   isActive(), isChoosing()          the world should be frozen while isActive() is true.
 *   setTextSpeed("slow" | "normal" | "fast")
 *   hasPlayed(id), playedList(), restorePlayed(list)
 *   skip()                            debug: plays the rest, always taking the first option.
 *   stop()                            ends everything at once, with no callbacks.
 *
 * Keys: Enter or Space (E also works) advances, finishes the typing, or picks the
 * highlighted option. Arrows or W and S move between options. Keys 1-4 pick directly.
 * Mouse: click the box to advance, click an option to pick it.
 *
 * Ambient speech is switched off when a scene starts and back on when the last one ends.
 * Load order: after entities_update.js.
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  var C = S.Config;
  var Str = S.Strings;
  var Inp = S.Input;

  // ---- Tuning ---------------------------------------------------------------
  var BLIP_EVERY = 3;           // one typing blip per this many letters
  var UNTIL_TIMEOUT = 10;       // seconds before a line stops waiting for its "until"
  var KEYS = ["key1", "key2", "key3", "key4"];

  // Extra pause after punctuation, in seconds. "..." and "?!" pause once, at the end.
  var PAUSE = {
    ".": 0.22, "!": 0.22, "?": 0.22, "\u2026": 0.22,
    ",": 0.1, ";": 0.1, ":": 0.1, "\u2014": 0.1
  };

  // ---- State ----------------------------------------------------------------
  // phase: "idle" | "load" | "wait" | "type" | "next" | "choose"
  var D = {
    phase: "idle",
    scene: null,          // the scene being played
    opts: null,           // its callbacks: onChoose, onEnd
    index: 0,             // next line to read
    line: null,           // the line being set up or shown
    started: false,       // true once the scene has shown a line
    text: "",             // full text of the current line
    shown: 0,             // characters on screen
    acc: 0,               // fractional characters, so the typing speed is smooth
    cps: C.TYPE_SPEED.normal,
    pause: 0,             // seconds left in a wait or a punctuation pause
    until: null,          // condition a waiting line is holding for
    untilLeft: 0,         // seconds before that condition is ignored
    blips: 0,             // letters typed, for the blip rhythm
    options: [],          // visible options of the current choice
    sel: 0,               // highlighted option
    speed: "normal",
    queue: [],            // scenes waiting their turn: { scene, opts }
    seen: {},             // ids of scenes that have finished
    clickAdv: false,      // a click on the box, handled in update()
    clickPick: -1         // a click on an option, handled in update()
  };

  var el = null;          // cached DOM elements

  // ---- DOM ------------------------------------------------------------------

  // Finds the markup once. A missing element fails here, with a clear message.
  function refs() {
    if (el) return el;
    var layer = document.getElementById("dialogue");
    var box = layer ? layer.querySelector(".dialogue-box") : null;
    var text = document.getElementById("dialogue-text");
    var speaker = document.getElementById("dialogue-speaker");
    var next = document.getElementById("dialogue-next");
    var choices = document.getElementById("choices");
    if (!layer || !box || !text || !speaker || !next || !choices) {
      throw new Error("[Semente] dialogue: index.html is missing part of the dialogue markup");
    }

    // Two spans: the part on screen, and the rest kept invisible, so the box
    // already has its final size while the text types out.
    text.textContent = "";
    var shownSpan = document.createElement("span");
    var restSpan = document.createElement("span");
    restSpan.style.visibility = "hidden";
    text.appendChild(shownSpan);
    text.appendChild(restSpan);

    box.addEventListener("click", function () {
      if (D.phase !== "idle") D.clickAdv = true;
    });

    el = {
      layer: layer, box: box, text: text, shown: shownSpan, rest: restSpan,
      speaker: speaker, next: next, choices: choices
    };
    return el;
  }

  // Shows the first D.shown characters of the line. The rest stays hidden.
  function paint() {
    var r = refs();
    r.shown.textContent = D.text.slice(0, D.shown);
    r.rest.textContent = D.text.slice(D.shown);
  }

  function show(on) {
    refs().layer.classList.toggle("hidden", !on);
  }

  function setBoxVisible(on) {
    refs().box.style.visibility = on ? "" : "hidden";
  }

  function showNext(on) {
    refs().next.classList.toggle("hidden", !on);
  }

  function setAmbient(on) {
    if (S.Entities && S.Entities.setAmbient) S.Entities.setAmbient(on);
  }

  // ---- Helpers --------------------------------------------------------------

  function isNarration(who) {
    return !who || who === "narrador";
  }

  function isLetter(ch) {
    return /[A-Za-z\u00C0-\u00FF]/.test(ch);
  }

  // A missing predicate passes. A broken one fails, and the error is logged.
  function passes(fn) {
    if (typeof fn !== "function") return true;
    try {
      return !!fn();
    } catch (err) {
      console.error("[Semente] dialogue condition failed:", err);
      return false;
    }
  }

  // Calls a story callback. A bug inside it is logged, and the scene carries on.
  function runCallback(fn, arg) {
    if (typeof fn !== "function") return;
    try {
      fn(arg);
    } catch (err) {
      console.error("[Semente] dialogue callback failed:", err);
    }
  }

  // The options whose "visible" passes, in their original order.
  function visibleOptions(list) {
    var out = [];
    for (var i = 0; i < list.length; i++) {
      if (passes(list[i].visible)) out.push(list[i]);
    }
    return out;
  }

  function optionText(opt) {
    if (typeof opt.text === "string") return opt.text;
    return opt.key ? Str.t(opt.key, opt.vars) : "";
  }

  function textOf(line) {
    var t = line.text;
    if (typeof t === "function") {
      try {
        t = t();
      } catch (err) {
        console.error("[Semente] dialogue text failed:", err);
        t = "";
      }
    }
    if (typeof t !== "string") t = line.key ? Str.t(line.key, line.vars) : "";
    return t;
  }

  // ---- Scene flow -----------------------------------------------------------

  // The next line whose "when" passes, or null when the scene has no lines left.
  function pickLine() {
    var lines = D.scene.lines;
    while (D.index < lines.length) {
      var line = lines[D.index++];
      if (!passes(line.when)) continue;
      if (line.choices && visibleOptions(line.choices).length === 0) continue;
      return line;
    }
    return null;
  }

  // Moves on to the next line: waits if the line asks for it, then shows it.
  function afterLine() {
    if (!D.scene) return;
    var line = pickLine();
    if (!line) {
      finishScene();
      return;
    }
    D.line = line;
    if (line.wait > 0 || line.until) {
      D.phase = "wait";
      D.pause = line.wait || 0;
      D.until = typeof line.until === "function" ? line.until : null;
      D.untilLeft = UNTIL_TIMEOUT;
      showNext(false);
      if (!D.started) setBoxVisible(false);
      return;
    }
    beginLine();
  }

  // Runs the line's callback, then shows its text or its choices.
  function beginLine() {
    var line = D.line;
    if (!D.scene || !line) return;
    D.until = null;
    D.started = true;
    setBoxVisible(true);
    runCallback(line.run);
    if (!D.scene) return;                       // the callback may have stopped the scene

    if (line.choices) {
      showChoices(line.choices);
      return;
    }
    if (line.text === undefined && line.key === undefined) {
      afterLine();                              // silent step: only its run was needed
      return;
    }

    var who = line.speaker || "";
    var narr = isNarration(who);
    var r = refs();
    r.speaker.textContent = narr ? "" : Str.name(who);
    r.speaker.dataset.who = who;
    r.text.style.fontStyle = narr ? "italic" : "";
    D.text = textOf(line);
    D.shown = 0;
    D.acc = 0;
    D.pause = 0;
    D.blips = 0;
    D.cps = C.TYPE_SPEED[D.speed] || C.TYPE_SPEED.normal;
    paint();
    showNext(false);
    D.phase = "type";
  }

  // Shows the buttons for one choice. Options hidden by "visible" are left out.
  function showChoices(list) {
    var r = refs();
    D.options = visibleOptions(list);
    D.sel = 0;
    D.phase = "choose";
    r.choices.textContent = "";
    D.options.forEach(function (opt, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "choice-btn";
      b.tabIndex = -1;                          // keyboard keys stay with the dialogue
      var mark = document.createElement("span");
      mark.className = "mark";
      mark.textContent = "\u25B6";
      var label = document.createElement("span");
      label.textContent = optionText(opt);
      b.appendChild(mark);
      b.appendChild(label);
      b.addEventListener("mousedown", function (e) { e.preventDefault(); });
      b.addEventListener("click", function () { D.clickPick = i; });
      b.addEventListener("mouseenter", function () {
        if (D.phase === "choose" && D.sel !== i) {
          D.sel = i;
          refreshSel();
        }
      });
      r.choices.appendChild(b);
    });
    r.choices.classList.remove("hidden");
    refreshSel();
    showNext(false);
  }

  function hideChoices() {
    var r = refs();
    r.choices.textContent = "";
    r.choices.classList.add("hidden");
    D.options = [];
    D.sel = 0;
  }

  function refreshSel() {
    var kids = refs().choices.children;
    for (var i = 0; i < kids.length; i++) {
      kids[i].classList.toggle("selected", i === D.sel);
    }
  }

  function moveSel(step) {
    var n = D.options.length;
    if (n < 2) return;
    D.sel = (D.sel + step + n) % n;
    refreshSel();
    S.Audio.play("move");
  }

  // The player picked option i: hide the choices, run its callbacks, go on.
  function pickOption(i) {
    var opt = D.options[i];
    hideChoices();
    if (opt) {
      S.Audio.play("confirm");
      runCallback(opt.run);
      if (!D.scene) return;                     // the callback may have stopped the scene
      runCallback(D.opts.onChoose, opt);
      if (!D.scene) return;
    }
    afterLine();
  }

  // In the choose phase: a click or a number key picks, Enter or Space picks the
  // highlighted option, and arrows or W and S move the highlight.
  function handleChoice(adv, pick) {
    var picked = pick;
    if (picked < 0) {
      for (var k = 0; k < D.options.length && k < KEYS.length; k++) {
        if (Inp.wasPressed(KEYS[k])) {
          picked = k;
          Inp.consume(KEYS[k]);
          break;
        }
      }
    }
    if (picked < 0 && adv) picked = D.sel;
    if (picked >= 0) {
      if (adv) Inp.consumeAdvance();
      pickOption(picked);
      return;
    }
    var nav = Inp.nav();
    if (nav.y > 0 || nav.x > 0) moveSel(1);
    else if (nav.y < 0 || nav.x < 0) moveSel(-1);
  }

  // Reveals the next characters of the current line, with pauses after punctuation.
  function tickType(dt) {
    if (D.shown >= D.text.length) {
      completeText();
      return;
    }
    if (D.pause > 0) {
      D.pause -= dt;
      return;
    }
    var before = D.shown;
    D.acc += D.cps * dt;
    while (D.acc >= 1 && D.shown < D.text.length) {
      D.acc -= 1;
      var ch = D.text.charAt(D.shown);
      D.shown++;
      if (isLetter(ch)) {
        D.blips++;
        if (D.blips % BLIP_EVERY === 0) S.Audio.play("blip");
      }
      var p = PAUSE[ch];
      if (p && !PAUSE[D.text.charAt(D.shown)]) {   // "..." pauses once, at its end
        D.pause = p;
        D.acc = 0;
        break;
      }
    }
    if (D.shown !== before) paint();
    if (D.shown >= D.text.length) completeText();
  }

  // Shows the whole line at once and waits for the player to advance.
  function completeText() {
    D.shown = D.text.length;
    D.pause = 0;
    D.acc = 0;
    paint();
    D.phase = "next";
    showNext(true);
  }

  // The scene has no lines left. Runs onEnd, then starts the next queued scene or closes.
  function finishScene() {
    var scene = D.scene, opts = D.opts;
    D.scene = null;
    D.opts = null;
    D.line = null;
    D.phase = "idle";
    hideChoices();
    if (scene.id) D.seen[scene.id] = true;
    runCallback(opts && opts.onEnd, scene);
    if (D.phase !== "idle") return;             // onEnd started another scene
    if (D.queue.length) start(D.queue.shift());
    else close();
  }

  // Opens the box and starts a scene from its first line.
  function start(job) {
    D.scene = job.scene;
    D.opts = job.opts;
    D.index = 0;
    D.line = null;
    D.started = false;
    D.until = null;
    D.text = "";
    D.shown = 0;
    D.clickAdv = false;
    D.clickPick = -1;
    D.phase = "load";
    var r = refs();
    r.speaker.textContent = "";
    r.speaker.dataset.who = "";
    paint();
    hideChoices();
    setBoxVisible(false);
    show(true);
    setAmbient(false);
  }

  // Closes the box and lets ambient speech resume.
  function close() {
    D.phase = "idle";
    D.scene = null;
    D.opts = null;
    D.line = null;
    hideChoices();
    show(false);
    setAmbient(!(S.Minigames && S.Minigames.isActive()));
  }

  // ---- Public functions -----------------------------------------------------

  // Starts a scene now, or queues it behind the one playing.
  function play(scene, opts) {
    if (!scene || !Array.isArray(scene.lines)) {
      console.warn("[Semente] dialogue: a scene needs a lines array", scene && scene.id);
      return;
    }
    var o = opts || {};
    var hasChoice = scene.lines.some(function (line) { return !!line.choices; });
    if (hasChoice && typeof o.onChoose !== "function") {
      console.warn("[Semente] dialogue: scene '" + scene.id + "' has choices but no onChoose");
    }
    var job = { scene: scene, opts: o };
    if (D.phase === "idle") start(job);
    else D.queue.push(job);
  }

  // A single line, for quick messages.
  function say(speaker, text, onEnd) {
    play({ id: null, lines: [{ speaker: speaker, text: text }] }, { onEnd: onEnd });
  }

  // Called once per frame, before the world. Consumes the keys it uses.
  function update(dt) {
    if (D.phase === "idle") {
      D.clickAdv = false;
      D.clickPick = -1;
      return;
    }
    var adv = Inp.advance();
    var click = D.clickAdv;
    var pick = D.clickPick;
    D.clickAdv = false;
    D.clickPick = -1;

    switch (D.phase) {
      case "load":
        afterLine();
        break;

      case "wait":
        D.pause -= dt;
        if (D.until) {
          D.untilLeft -= dt;
          if (passes(D.until)) {
            D.until = null;
          } else if (D.untilLeft <= 0) {
            console.warn("[Semente] dialogue: a line waited too long for its condition");
            D.until = null;
          }
        }
        if (D.pause <= 0 && !D.until) beginLine();
        break;

      case "type":
        if (adv || click) {
          if (adv) Inp.consumeAdvance();
          completeText();
        } else {
          tickType(dt);
        }
        break;

      case "next":
        if (adv || click) {
          if (adv) Inp.consumeAdvance();
          afterLine();
        }
        break;

      case "choose":
        handleChoice(adv, pick);
        break;
    }
  }

  // Debug aid: plays the rest of the current scene, and anything queued after it.
  // Each line's run is called, and every choice takes its first option.
  function skip() {
    var guard = 0;
    while (D.phase !== "idle" && D.scene && guard++ < 5000) {
      switch (D.phase) {
        case "load":
        case "next":
          afterLine();
          break;
        case "wait":
          beginLine();
          break;
        case "type":
          completeText();
          break;
        case "choose":
          pickOption(0);
          break;
        default:
          return;
      }
    }
  }

  // Ends everything at once, with no callbacks. Used when leaving the game.
  function stop() {
    D.queue = [];
    D.scene = null;
    D.opts = null;
    D.line = null;
    D.until = null;
    D.phase = "idle";
    close();
  }

  function setTextSpeed(name) {
    D.speed = C.TYPE_SPEED[name] !== undefined ? name : "normal";
  }

  function playedList() {
    return Object.keys(D.seen);
  }

  function restorePlayed(list) {
    D.seen = {};
    if (Array.isArray(list)) {
      list.forEach(function (id) { D.seen[id] = true; });
    }
  }

  S.Dialogue = {
    play: play,
    say: say,
    update: update,
    skip: skip,
    stop: stop,
    isActive: function () { return D.phase !== "idle"; },
    isChoosing: function () { return D.phase === "choose"; },
    hasPlayed: function (id) { return D.seen[id] === true; },
    playedList: playedList,
    restorePlayed: restorePlayed,
    setTextSpeed: setTextSpeed
  };

  refs();   // find the markup now, so a missing element fails at load
})(window.Semente);
