/* Semente Tardia - UI, file 2 of 3 (ui_hud.js).
 *
 * The HUD, the labels above people (the action prompt, Acvi's thoughts and the
 * ambient speech), the day and sleep cards, and the task popup.
 * Needs S.UI from ui.js. S.UI.init() calls S.HUD.build() once, at boot.
 *
 *   S.HUD.build()          once, at boot
 *   S.HUD.reset()          when the game is shown (after Story.newGame or Story.load)
 *   S.HUD.frame(dt, cam)   each frame while the game runs and no overlay is open
 *
 * Adds to S.UI:
 *   dayCard(text, onDone)                  title card; closes by itself, or on a key or click
 *   sleepCard(lines, onDone)               end-of-day summary; closes on a key or click
 *   taskChoice(taskId, helperId, onPick)   Fazer sozinho / Pedir ajuda popup;
 *                                          onPick gets "alone", "help" or "cancel"
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  var C = S.Config;
  var Str = S.Strings;
  var Inp = S.Input;

  var STATS_EVERY = 0.1;        // seconds between stat refreshes
  var TASKS_EVERY = 0.25;       // seconds between task-list checks
  var ARM_SECONDS = 0.4;        // cards and the popup ignore keys and clicks this long after opening
  var DAY_CARD_SECONDS = 2.8;   // the day title closes by itself after this long
  var PROMPT_RISE = 30;         // px above Acvi's feet (his head is about 24 px tall)
  var THOUGHT_LIFT = 18;        // extra px for the prompt while a thought bubble shows

  var el = null;                // S.UI.el, set in build()
  var speech = null;            // { node, name, text }
  var thoughtShown = false;     // true while Acvi's thought bubble is up
  var choiceOv = null;          // the task popup, as an overlay
  var choiceMenu = null;        // its button list
  var choiceName = null;        // the task name line
  var helpLabel = null;         // the help button, relabelled with the helper's name
  var pendingPick = null;       // story's callback for the popup
  var armLeft = 0;              // seconds before the popup accepts clicks and keys
  var cards = {};               // kind -> card, built once per kind

  // Cached values, so the DOM is written only when something changed.
  var statsTimer = 0, tasksTimer = 0;
  var lastTaskSig = null, lastEnergy = null, lastPressure = null;
  var lastPrompt = "", lastThought = "", lastSpeech = "", lastWho = "";
  var lastFarm = "";

  // ---- Helpers ----

  function make(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function show(node, on) {
    node.classList.toggle("hidden", !on);
  }

  // Sets a bar to its share of the maximum. Rounded, so an unchanged value is not rewritten.
  function setBar(node, value, max) {
    var pct = Math.round(S.UI.clamp(value / max, 0, 1) * 1000) / 10;
    var w = pct + "%";
    if (node.style.width !== w) node.style.width = w;
  }

  // ---- Stats and tasks ----

  // Energy running out is announced once, when it drops to zero, if nothing else is on screen.
  function refreshStats(busy) {
    var s = S.Story.stats();
    S.UI.setText(el.day, Str.t("hud.day", { day: s.day, total: C.DAY_COUNT }));
    S.UI.setText(el.time, Str.clock(s.clock) + "  ·  " + Str.t("hud.weather." + S.Story.weather()));
    setBar(el.barEnergy, s.energy, C.ENERGY_MAX);
    S.UI.setText(el.valEnergy, Math.round(s.energy));
    setBar(el.barAuto, s.autoestima, C.STAT_MAX);
    S.UI.setText(el.valAuto, Math.round(s.autoestima));
    setBar(el.barAprov, s.aprovacao, C.STAT_MAX);
    S.UI.setText(el.valAprov, Math.round(s.aprovacao));

    if (lastEnergy !== null && lastEnergy > 0 && s.energy <= 0 && !busy) {
      S.UI.toast(Str.t("energy.zero"));
    }
    lastEnergy = s.energy;
  }

  // The checklist. It is rebuilt only when a task was added or ticked off.
  function refreshTasks(force) {
    var list = S.Story.tasks();
    var sig = "";
    for (var i = 0; i < list.length; i++) {
      sig += list[i].id + (list[i].done ? "+" : "-") + list[i].name + ";";
    }
    if (!force && sig === lastTaskSig) return;
    lastTaskSig = sig;

    var done = 0;
    list.forEach(function (t) { if (t.done) done++; });
    S.UI.setText(el.taskCount, list.length ? done + "/" + list.length : "");

    var ul = el.taskList;
    ul.textContent = "";
    if (list.length === 0) {
      ul.appendChild(make("li", "", Str.t("hud.noTasks")));
      return;
    }
    list.forEach(function (t) {
      var li = make("li", t.done ? "done" : "");
      li.appendChild(make("span", "box", t.done ? "\u2713" : ""));
      li.appendChild(make("span", "", t.name));
      ul.appendChild(li);
    });
  }

  // The farm panel, on the campo only: the seed bag, the plot in front of Acvi, and the
  // harvest kept. It refreshes with the stats, a few times a second.
  function refreshFarm(force) {
    var on = S.Entities.playerMap() === "campo";
    show(el.farm, on);
    if (!on) {
      lastFarm = "";
      return;
    }
    var me = S.Entities.player();
    var plot = S.Farm.targetAt(S.World.load("campo"), me.x, me.y, me.dir, me.facing);
    var seeds = S.Farm.hudSeedLine(), ready = S.Farm.hudReadyLine(), stock = S.Farm.hudStockLine();
    var line = plot ? S.Farm.plotLine(plot) : "";
    var text = seeds + "|" + ready + "|" + stock + "|" + line;
    if (!force && text === lastFarm) return;
    lastFarm = text;
    S.UI.setText(el.farmSeeds, seeds);
    S.UI.setText(el.farmReady, ready);
    S.UI.setText(el.farmStock, stock);
    show(el.farmPlot, !!plot);
    S.UI.setText(el.farmPlot, line);
  }

  // ---- Labels above people ----

  // The "Pressão" tag while Seu Joaquim watches. A toast marks each change, unless busy.
  function refreshPressure(busy) {
    var on = S.Entities.pressure();
    if (on === lastPressure) return;
    var first = lastPressure === null;
    lastPressure = on;
    show(el.pressure, on);
    if (!first && !busy) S.UI.toast(Str.t(on ? "pressure.on" : "pressure.off"));
  }

  // Acvi's thought bubble, when his Autoestima is low.
  function refreshThought(busy, cam) {
    var t = busy ? null : S.Entities.thought();
    thoughtShown = !!t;
    show(el.thought, thoughtShown);
    if (!t) {
      lastThought = "";
      return;
    }
    if (t.text !== lastThought) {
      lastThought = t.text;
      S.UI.setText(el.thought, t.text);
    }
    S.UI.placeAt(el.thought, t.x, t.y, cam);
  }

  // The action prompt, floating above Acvi's head when something is in reach.
  function refreshPrompt(busy, cam) {
    var p = busy ? null : S.Story.prompt();
    show(el.prompt, !!p);
    if (!p) {
      lastPrompt = "";
      return;
    }
    if (p.text !== lastPrompt) {
      lastPrompt = p.text;
      S.UI.setText(el.prompt, p.text);
    }
    var me = S.Entities.player();
    var rise = PROMPT_RISE + (thoughtShown ? THOUGHT_LIFT : 0);
    S.UI.placeAt(el.prompt, me.x, me.y - rise, cam);
  }

  // Ambient lines: people get a name tag, animals a plain caption under them.
  function refreshSpeech(busy, cam) {
    var s = busy ? null : S.Entities.speech();
    show(speech.node, !!s);
    if (!s) {
      lastSpeech = "";
      lastWho = "";
      return;
    }
    if (s.text !== lastSpeech || s.who !== lastWho) {
      lastSpeech = s.text;
      lastWho = s.who;
      S.UI.setText(speech.text, s.text);
      speech.node.classList.toggle("caption", !!s.caption);
      show(speech.name, !s.caption);
      S.UI.setText(speech.name, s.caption ? "" : Str.name(s.who));
    }
    S.UI.placeAt(speech.node, s.x, s.y, cam);
  }

  // ---- Frame, reset and build ----

  // Once per frame while the game runs. Stats and tasks refresh a few times a second.
  function frame(dt, cam) {
    if (!el) return;
    var busy = S.Story.busy();

    statsTimer -= dt;
    if (statsTimer <= 0) {
      statsTimer = STATS_EVERY;
      refreshStats(busy);
      refreshFarm(false);
    }
    tasksTimer -= dt;
    if (tasksTimer <= 0) {
      tasksTimer = TASKS_EVERY;
      refreshTasks(false);
    }
    refreshPressure(busy);
    refreshThought(busy, cam);
    refreshPrompt(busy, cam);
    refreshSpeech(busy, cam);
  }

  // When the game is shown: refresh at once, and count the current values as already seen.
  function reset() {
    if (!el) return;
    statsTimer = 0;
    tasksTimer = 0;
    lastEnergy = null;
    lastPressure = null;
    lastTaskSig = null;
    lastPrompt = "";
    lastThought = "";
    lastSpeech = "";
    lastWho = "";
    thoughtShown = false;
    show(speech.node, false);
    show(el.prompt, false);
    show(el.thought, false);
    refreshTasks(true);
    refreshStats(true);
    lastFarm = "";
    refreshFarm(true);
  }

  // Once, at boot (from S.UI.init).
  function build() {
    el = S.UI.el;

    speech = {
      node: make("div", "speech hidden"),
      name: make("span", "speech-name"),
      text: make("span", "speech-text")
    };
    speech.node.appendChild(speech.name);
    speech.node.appendChild(speech.text);
    el.hud.appendChild(speech.node);

    // The checklist folds to one line, with its count, until it is tapped.
    el.taskToggle.addEventListener("click", function () {
      var open = !el.hudTasks.classList.contains("open");
      el.hudTasks.classList.toggle("open", open);
      el.taskToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });

    choiceName = el.taskName;
    helpLabel = el.taskScreen.querySelector('[data-action="help"]');
    choiceMenu = S.UI.menu(el.taskScreen, ".menu-btn");
    Array.prototype.forEach.call(el.taskScreen.querySelectorAll("[data-action]"), function (btn) {
      var mode = btn.getAttribute("data-action");
      btn.addEventListener("click", function () {
        if (armLeft <= 0) closeChoice(mode);
      });
    });

    choiceOv = {
      id: "task-choice",
      el: el.taskScreen,
      update: updateChoice,
      onOpen: function () {
        armLeft = ARM_SECONDS;
        S.UI.select(choiceMenu, 0);
      },
      onClose: function () { pendingPick = null; }
    };
  }

  // ---- Task popup ----

  // Arrows or W and S move, Enter, Space or E press the highlighted button, Esc cancels.
  function updateChoice(dt) {
    if (armLeft > 0) armLeft -= dt;
    if (Inp.wasPressed("pause")) {
      Inp.consume("pause");
      if (armLeft <= 0) closeChoice("cancel");
      return;
    }
    if (armLeft > 0) return;
    S.UI.menuKeys(choiceMenu);
  }

  // Closes the popup, then hands the choice to the story: "alone", "help" or "cancel".
  function closeChoice(mode) {
    if (S.UI.top() !== choiceOv) return;
    var cb = pendingPick;
    pendingPick = null;
    S.UI.close(choiceOv);
    S.UI.safe(cb, mode);
  }

  // The Fazer sozinho / Pedir ajuda popup, for a task that has a helper.
  function taskChoice(taskId, helperId, onPick) {
    if (!choiceOv) return;
    pendingPick = typeof onPick === "function" ? onPick : null;
    S.UI.setText(choiceName, Str.t("task.name." + taskId));
    S.UI.setText(helpLabel, Str.t("task.askHelpFrom", { name: Str.name(helperId) }));
    S.UI.open(choiceOv);
  }

  // ---- Cards ----

  // A card is a paper panel on a dark screen. Each kind is built once and reused.
  function cardFor(kind) {
    if (cards[kind]) return cards[kind];
    var made = S.UI.makeScreen("card-screen card-" + kind);
    made.popup.classList.add("paper", "card");
    var c = {
      title: make("h2", "popup-title"),
      body: make("div", "card-body"),
      hint: make("p", "note card-hint"),
      arm: 0, left: 0, onDone: null, ov: null
    };
    made.popup.appendChild(c.title);
    made.popup.appendChild(c.body);
    made.popup.appendChild(c.hint);
    c.ov = {
      id: "card-" + kind,
      el: made.screen,
      update: function (dt) { cardUpdate(c, dt); },
      onOpen: function () { c.arm = ARM_SECONDS; },
      onClose: function () { c.onDone = null; }
    };
    made.screen.addEventListener("click", function () {
      if (c.arm <= 0) cardDone(c);
    });
    cards[kind] = c;
    return c;
  }

  // Timed cards close by themselves. Any card also closes on a key, once it is armed.
  function cardUpdate(c, dt) {
    if (c.arm > 0) c.arm -= dt;
    if (c.left > 0) {
      c.left -= dt;
      if (c.left <= 0) {
        cardDone(c);
        return;
      }
    }
    if (c.arm > 0) return;
    if (Inp.advance()) {
      Inp.consumeAdvance();
      cardDone(c);
    }
  }

  // Closes a card, then runs the callback that was waiting for it.
  function cardDone(c) {
    if (S.UI.top() !== c.ov) return;
    var cb = c.onDone;
    c.onDone = null;
    S.UI.close(c.ov);
    S.UI.safe(cb);
  }

  function showCard(kind, title, lines, hint, seconds, onDone) {
    var c = cardFor(kind);
    S.UI.setText(c.title, title);
    c.body.textContent = "";
    lines.forEach(function (line) {
      c.body.appendChild(S.UI.para(line, "popup-desc"));
    });
    S.UI.setText(c.hint, hint || "");
    c.left = seconds || 0;
    c.arm = ARM_SECONDS;
    c.onDone = typeof onDone === "function" ? onDone : null;
    S.UI.open(c.ov);
  }

  // The title card at the start of a day. Its text comes from story.js.
  function dayCard(text, onDone) {
    showCard("day", text, [], "", DAY_CARD_SECONDS, onDone);
  }

  // The end-of-day summary, read at the player's pace.
  function sleepCard(lines, onDone) {
    showCard("sleep", Str.t("sleep.title"), lines || [], Str.t("dialogue.advance"), 0, onDone);
  }

  S.HUD = { build: build, reset: reset, frame: frame };
  S.UI.dayCard = dayCard;
  S.UI.sleepCard = sleepCard;
  S.UI.taskChoice = taskChoice;
})(window.Semente);
