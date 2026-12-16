/* Semente Tardia - the story engine, part 1 of 4: state, the day loop, stats,
 * skills, tasks, the farm on the campo, observations, the barn nights, sleep and the endings.
 *
 * Scenes live in story_scenes_1.js (Days 1-9), story_scenes_2.js (Days 10-14)
 * and story_scenes_3.js (Days 15-21, the festa and the endings). They call
 * S.Story.addBeats(list) and S.Story.setScene(id, scene) when they load.
 * Load order: ... minigames_care.js, story.js, story_scenes_1.js,
 * story_scenes_2.js, story_scenes_3.js, ui.js, save.js, main.js
 *
 * A beat is a scripted moment, played once:
 *   id        unique string
 *   day       number or array of numbers (omit for every day)
 *   at        clock minutes from which it may start (default 0)
 *   by        optional deadline; after it the beat is skipped for good
 *   map       Acvi must be on this map (ignored when cut is set)
 *   cut       { map, spawn | anchor | x, y } moves Acvi there first, with a fade
 *   need      function, an extra condition
 *   stage     [ [familyId, mapId, anchor], ... ] puts family members in place
 *   scene     a dialogue scene (see dialogue.js)
 *   meal      "dinner" marks the day's meal as eaten when the beat ends
 *   minigame  { kind, params } plays after the scene; afterMini(result) runs when it ends
 *   after     function, runs when the beat is over
 *
 * UI calls this file makes (ui.js must provide them):
 *   S.UI.toast(text)
 *   S.UI.fade(onBlack, onClear)                fade out, run onBlack, fade in, run onClear
 *   S.UI.dayCard(text, onDone)                 day title; onDone when it closes
 *   S.UI.sleepCard(lines, onDone)              end-of-day summary; onDone when it closes
 *   S.UI.taskChoice(taskId, helperId, onPick)  onPick("alone" | "help" | "cancel")
 *   S.UI.openDiary()
 *   S.UI.showEnding(endingId, quote)
 * Save call: S.Save.autosave(reason), which reads S.Story.serialize().
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  var C = S.Config;
  var Str = S.Strings;
  var W = S.World;
  var Inp = S.Input;

  var NIGHT_DAYS = { 14: true, 15: true, 16: true };   // Act III: Nuvem's barn nights
  var NIGHT_RATE = 1;          // in-game minutes per real second during the barn night
  var CLOCK_MAX = 1439;
  var DAY_MINUTES = 1440;
  var BEAT_WAIT = 6;           // seconds to wait for staged family members to arrive
  var MISSED_PENALTY = 2;      // Aprovação lost per unfinished daily task
  var BEST_APROV = 50;         // Aprovação needed for the best ending
  var SKILLS = ["ordenha", "lenha", "colheita", "cerca", "cuidado", "observacao"];
  var NOT_DAILY = { nuvem: true, desafio: true };      // missing these has no penalty
  var FLOAT_KEY = { energy: "energy", autoestima: "auto", aprovacao: "aprov" };
  var REFLECT_EFFECTS = [
    { autoestima: 1 }, { autoestima: 2 }, { autoestima: 2 }, { autoestima: 1 }
  ];
  var TUTORIAL = [
    { at: 2, key: "tut.move" },
    { at: 9, key: "tut.interact" },
    { at: 18, key: "tut.observe" },
    { at: 28, key: "tut.diary" },
    { at: 40, key: "tut.farm" }
  ];
  // The tasks Seu Joaquim lists each morning.
  var TASKS_BY_DAY = {
    1: ["ordenha", "galinhas", "horta"],
    2: ["ordenha", "galinhas", "horta", "colheita", "lenha"],
    3: ["ordenha", "galinhas", "horta", "colheita", "lenha"],
    4: ["ordenha", "galinhas", "horta", "cerca"],
    5: ["ordenha", "galinhas", "horta", "colheita"],
    6: ["ordenha", "galinhas", "horta", "desafio"],
    7: ["ordenha", "galinhas", "horta", "lenha"],
    8: ["ordenha", "galinhas", "horta", "cerca", "lenha"],
    9: ["ordenha", "galinhas", "horta", "colheita"],
    10: ["ordenha", "galinhas", "horta", "lenha", "cerca"],
    11: ["ordenha", "galinhas", "horta", "colheita", "lenha"],
    12: ["ordenha", "galinhas", "horta", "cerca"],
    13: ["ordenha", "galinhas", "horta", "colheita"],
    14: ["ordenha", "galinhas", "horta", "lenha", "nuvem"],
    15: ["ordenha", "galinhas", "horta", "nuvem"],
    16: ["ordenha", "galinhas", "nuvem", "cerca"],
    17: ["ordenha", "galinhas", "horta", "colheita"],
    18: ["ordenha", "galinhas", "horta", "lenha"],
    19: ["ordenha", "galinhas", "horta", "cerca", "colheita"],
    20: ["ordenha", "galinhas", "horta"],
    21: []
  };
  // The race is paid in Autoestima, so it has no energy or time cost.
  var EXTRA_TASK = {
    desafio: { minutes: 0, energy: 0, skill: null, helper: null, game: null }
  };
  // The task each work point starts. The Nuvem point has its own rule (see blockedLabel),
  // and the horta barrel and the harvest have theirs (waterHorta, harvestEntry).
  var ACTION_TASK = {
    milk: "ordenha", feed: "galinhas", fence: "cerca", wood: "lenha"
  };
  // Why a task cannot start now: the message E shows, and the label the prompt shows instead.
  var BLOCK_TOAST = { notToday: "task.notToday", done: "task.alreadyDone", noEnergy: "task.noEnergy" };
  var BLOCK_LABEL = { notToday: "prompt.notToday", done: "prompt.done", noEnergy: "prompt.noEnergy" };

  var G = null;      // the whole game state, see freshState()
  var beats = [];    // scripted beats, added by the scene files
  var scenes = {};   // named scenes used by actions, e.g. cidaTalk
  var cur = null;    // the beat being played, or null

  // ---- Helpers --------------------------------------------------------------

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function copy(v) {
    return v === undefined ? null : JSON.parse(JSON.stringify(v));
  }

  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function num(v, def, lo, hi) {
    return typeof v === "number" && isFinite(v) ? clamp(v, lo, hi) : def;
  }

  function arr(v, max) {
    return Array.isArray(v) ? v.slice(-max) : [];
  }

  function obj(v) {
    return v && typeof v === "object" && !Array.isArray(v) ? copy(v) : {};
  }

  // A condition from story data. An error is logged and counts as false.
  function test(fn) {
    if (typeof fn !== "function") return true;
    try {
      return !!fn();
    } catch (err) {
      console.error("[Semente] story condition failed:", err);
      return false;
    }
  }

  // A callback from story data. An error is logged and the game carries on.
  function call(fn, arg) {
    if (typeof fn !== "function") return;
    try {
      fn(arg);
    } catch (err) {
      console.error("[Semente] story callback failed:", err);
    }
  }

  function cfgOf(id) {
    return C.TASKS[id] || EXTRA_TASK[id] || null;
  }

  function taskName(id) {
    return Str.t("task.name." + id);
  }

  function actOf(day) {
    return day <= 6 ? 1 : day <= 13 ? 2 : day <= 19 ? 3 : 4;
  }

  function newToday() {
    return {
      cidaTalk: false, rested: false, dinner: false, nightStarted: false,
      nightDone: false, careDone: false, cercaDone: false, cercaHelp: false,
      summarized: false
    };
  }

  function freshState() {
    return {
      day: 1,
      clock: C.CLOCK_START,
      energy: C.ENERGY_MAX,
      autoestima: C.AUTOESTIMA_START,
      aprovacao: C.APROVACAO_START,
      skills: { ordenha: 0, lenha: 0, colheita: 0, cerca: 0, cuidado: 0, observacao: 0 },
      flags: {},
      played: {},
      reflected: {},
      counts: { askedHelp: 0, pets: 0 },
      notes: [],
      reflections: [],
      nightQ: {},          // day -> quality of that night's care session (0 when skipped)
      race: null,          // { time, place, shortcut } after the Day 6 race
      tasks: [],
      today: newToday(),
      night: false,
      hold: false,         // the world waits for a card or a fade
      popup: false,        // the Fazer sozinho / Pedir ajuda popup is open
      ended: false,
      tut: 0,
      tutT: 0
    };
  }

  // ---- Stats, flags, skills, clock -----------------------------------------

  // Changes energy, Autoestima or Aprovação within their limits.
  // quiet = no floating toast (scenes and minigame results show their own text).
  function applyEffects(e, quiet) {
    if (!e) return;
    var keys = ["energy", "autoestima", "aprovacao"];
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i], n = e[k];
      if (!n) continue;
      if (k === "energy") G.energy = clamp(G.energy + n, 0, C.ENERGY_MAX);
      else G[k] = clamp(G[k] + n, C.STAT_MIN, C.STAT_MAX);
      if (!quiet) {
        var base = "float." + FLOAT_KEY[k];
        S.UI.toast(Str.t(base + (n > 0 ? ".up" : ".down"), { n: Math.abs(n) }));
      }
    }
  }

  // How Seu Joaquim speaks, from Aprovação: sharp, neutral or warm.
  function tone() {
    if (G.aprovacao < C.APROV_SHARP) return "sharp";
    if (G.aprovacao > C.APROV_WARM) return "warm";
    return "neutral";
  }

  function has(name) {
    return G.flags[name] === true;
  }

  function setFlag(name) {
    G.flags[name] = true;
  }

  // A one-time hint, remembered by a flag.
  function tip(key, flag) {
    if (has(flag)) return;
    setFlag(flag);
    S.UI.toast(Str.t(key));
  }

  function gainSkill(name) {
    if (G.skills[name] === undefined || G.skills[name] >= C.SKILL_MAX) return;
    G.skills[name] += 1;
    S.UI.toast(Str.t("float.skill", { skill: Str.t("skill." + name) }));
  }

  function addNote(text) {
    G.notes.push({ day: G.day, clock: Math.floor(G.clock), text: text });
  }

  // The clock moves the farm too: crops grow with the minutes that pass.
  function setClock(minutes) {
    var was = G.clock;
    G.clock = Math.min(minutes, CLOCK_MAX);
    if (G.clock > was) S.Farm.advance(G.clock - was);
    S.Entities.setClock(Math.floor(G.clock));
  }

  function passTime(minutes) {
    setClock(G.clock + minutes);
  }

  // ---- Tasks ----------------------------------------------------------------

  function buildTasks(day) {
    return (TASKS_BY_DAY[day] || []).map(function (id) {
      return { id: id, done: false };
    });
  }

  function taskOf(id) {
    for (var i = 0; i < G.tasks.length; i++) {
      if (G.tasks[i].id === id) return G.tasks[i];
    }
    return null;
  }

  function completeTask(id) {
    var t = taskOf(id);
    if (t) t.done = true;
  }

  // Why a task cannot start now (a key of BLOCK_TOAST), or null when it can.
  function blockReason(id) {
    var t = taskOf(id), cfg = cfgOf(id);
    if (!t) return "notToday";
    if (t.done) return "done";
    if (G.energy < cfg.energy) return "noEnergy";
    return null;
  }

  // Whether a task may start now. When it may not, the reason is shown.
  function canStart(id) {
    if (!cfgOf(id)) return false;
    var why = blockReason(id);
    if (why) S.UI.toast(Str.t(BLOCK_TOAST[why]));
    return !why;
  }

  // Ends a task with no minigame (feeding the hens, watering the garden).
  function finishPlain(id) {
    var cfg = cfgOf(id);
    G.energy = clamp(G.energy - cfg.energy, 0, C.ENERGY_MAX);
    passTime(cfg.minutes);
    completeTask(id);
    applyEffects({ aprovacao: 1 }, true);
    S.UI.toast(Str.t("task.done", { task: taskName(id) }));
  }

  function simpleTask(id, extra) {
    if (G.popup || !canStart(id)) return;
    if (extra) extra();
    tip("tut.energy", "tip_energy");
    finishPlain(id);
  }

  // Ends a minigame task: its own result first, then the base cost of the task.
  function finishMini(id, res) {
    if (!res || res.cancelled) return;
    var cfg = cfgOf(id);
    applyEffects(res.delta, true);
    G.energy = clamp(G.energy - cfg.energy, 0, C.ENERGY_MAX);
    passTime(cfg.minutes);
    completeTask(id);
    if (id === "cerca") G.today.cercaDone = true;
    if (res.completed) applyEffects({ autoestima: 1, aprovacao: 1 }, true);
    if (res.skillUp) gainSkill(cfg.skill);
    S.UI.toast(Str.t("task.done", { task: taskName(id) }));
    if (Math.random() < 0.5) S.UI.toast(pick(Str.list("compare")));
  }

  // Fazer sozinho: plays the task's minigame.
  function runAlone(id) {
    var cfg = cfgOf(id);
    if (!cfg.game) {
      finishPlain(id);
      return;
    }
    tip("tut.energy", "tip_energy");
    S.Minigames.start(cfg.game, {
      day: G.day,
      skill: G.skills[cfg.skill] || 0,
      autoestima: G.autoestima,
      observacao: G.skills.observacao,
      watched: S.Entities.pressure()
    }, function (res) { finishMini(id, res); });
  }

  // Pedir ajuda: the sibling does the task at once. No energy, but Autoestima and
  // Aprovação drop, and the sibling comments.
  function askForHelp(id) {
    var cfg = cfgOf(id);
    applyEffects({ autoestima: C.HELP.autoestima, aprovacao: C.HELP.aprovacao });
    passTime(C.HELP.minutes);
    G.counts.askedHelp += 1;
    setFlag("asked_help");
    if (id === "cerca") G.today.cercaHelp = true;
    completeTask(id);
    S.Dialogue.say(cfg.helper, Str.t("help." + cfg.helper + "." + id));
  }

  // E at a work point. Tasks with a helper open the Fazer sozinho / Pedir ajuda popup.
  function startTask(id) {
    if (G.popup || !canStart(id)) return;
    var cfg = cfgOf(id);
    if (!cfg.helper) {
      runAlone(id);
      return;
    }
    G.popup = true;
    tip("tut.help", "tip_help");
    S.UI.taskChoice(id, cfg.helper, function (mode) {
      G.popup = false;
      if (mode === "alone") runAlone(id);
      else if (mode === "help") askForHelp(id);
    });
  }

  // ---- Daily actions --------------------------------------------------------

  // Pausa under the mango tree: energy, a little Autoestima, and the thoughts go quiet.
  function rest() {
    applyEffects({ energy: C.PAUSA.energy, autoestima: C.PAUSA.autoestima });
    passTime(C.PAUSA.minutes);
    G.today.rested = true;
    S.Entities.clearThought();
    S.UI.toast(Str.t("energy.rested"));
  }

  function playScene(id) {
    if (scenes[id]) S.Dialogue.play(scenes[id], { onChoose: applyChoice });
  }

  // Dona Cida in the kitchen: once a day.
  function talkCida() {
    if (G.today.cidaTalk) {
      S.UI.toast(Str.t("toast.cidaToday"));
      return;
    }
    G.today.cidaTalk = true;
    applyEffects({ autoestima: C.TALK_CIDA.autoestima });
    playScene("cidaTalk");
  }

  function askSleep() {
    if (NIGHT_DAYS[G.day]) {
      S.UI.toast(Str.t("sleep.wait"));
    } else if (!G.reflected[G.day]) {
      S.UI.toast(Str.t("sleep.early"));
    } else if (!G.today.dinner) {
      S.UI.toast(Str.t("sleep.dinner"));
    } else {
      endDay();
    }
  }

  function goThrough(ex) {
    if (ex.to === "estrada") {
      S.UI.toast(Str.t("road.closed"));
      return;
    }
    var t = W.enter(ex);
    cutTo({ map: t.map.id, x: t.x, y: t.y }, function () {
      S.UI.toast(Str.t(t.map.nameKey));
    });
  }

  function doAction(action) {
    switch (action) {
      case "talkCida": talkCida(); break;
      case "sleep": askSleep(); break;
      case "diary": S.UI.openDiary(); break;
      case "feed": simpleTask("galinhas", function () { S.Entities.feedHens(); }); break;
      case "water": waterHorta(); break;
      case "harvest": harvestEntry("roca", -1); break;
      case "fence": startTask("cerca"); break;
      case "wood": startTask("lenha"); break;
      case "milk": startTask("ordenha"); break;
      case "care": startCare(); break;
      case "race": startRace(); break;
      case "rest": rest(); break;
      default: break;
    }
  }

  // E: the nearest door or action, then Margarida (milking) when she is beside Acvi, else Bolota.
  function interact() {
    var m = W.load(S.Entities.playerMap());
    var p = S.Entities.player();
    var plot = S.Farm.targetAt(m, p.x, p.y, p.dir, p.facing);
    if (plot) {                              // a plot in front of Acvi comes first
      farmAct(plot);
      return;
    }
    var hit = W.nearest(m, p.x, p.y, "act");
    if (hit) {
      if (hit.to) goThrough(hit);
      else doAction(hit.action);
      return;
    }
    if (S.EntityLive.nearCow()) {
      doAction("milk");
      return;
    }
    var pet = S.Entities.petDog();
    if (pet === "pet") {
      applyEffects({ autoestima: C.PET.autoestima });
      G.counts.pets += 1;
      S.UI.toast(Str.t("fb.pet"));
    } else if (pet === "wait") {
      S.UI.toast(Str.t("toast.petWait"));
    }
  }

  // ---- The day loop --------------------------------------------------------

  // ---- The farm: the beds on the campo (farm.js keeps the plots and the stock) ----

  // Pays an action's energy, and passes its time.
  function spend(cost) {
    G.energy = clamp(G.energy - cost.energy, 0, C.ENERGY_MAX);
    passTime(cost.minutes);
  }

  function taskPending(id) {
    var t = taskOf(id);
    return !!t && !t.done;
  }

  // Ends a chore with no minigame, when it is on today's list and still open.
  function completePlain(id) {
    if (!taskPending(id)) return;
    completeTask(id);
    applyEffects({ aprovacao: 1 }, true);
    S.UI.toast(Str.t("task.done", { task: taskName(id) }));
  }

  // E on a plot: the action its prompt names (see S.Farm.describe).
  function farmAct(plot) {
    var d = S.Farm.describe(plot, G.energy);
    if (d.refused) {
      S.UI.toast(d.refused);
      return;
    }
    if (d.act === "prepare") {
      spend(C.FARM.PREPARE);
      S.Farm.prepare(plot);
      S.UI.toast(Str.t("farm.prepared"));
    } else if (d.act === "plant") {
      spend(C.FARM.PLANT);
      S.Farm.plant(plot, G.day);
      S.UI.toast(Str.t("farm.planted", { seed: S.Farm.kindLow(S.Farm.selected()) }));
    } else if (d.act === "water") {
      spend(C.FARM.WATER);
      S.Farm.water(plot);
      S.UI.toast(Str.t("farm.watered"));
      if (plot.bed === "horta") completePlain("horta");
    } else if (d.act === "harvest") {
      harvestEntry(plot.bed, plot.i);
    }
  }

  // The barrel at the horta: waters every planted horta plot at once.
  function waterHorta() {
    var c = S.Farm.bedCounts("horta");
    if (c.growing === 0) {
      S.UI.toast(Str.t("farm.noPlants"));
      return;
    }
    if (c.dry === 0) {
      S.UI.toast(Str.t("farm.allWatered"));
      return;
    }
    if (G.energy < C.FARM.BARREL.energy) {
      S.UI.toast(Str.t("toast.noEnergy"));
      return;
    }
    spend(C.FARM.BARREL);
    S.UI.toast(Str.t("farm.wateredBed", { n: S.Farm.waterBed("horta") }));
    completePlain("horta");
  }

  // E at the roça point (at = -1) or on a ripe plot (at = its index in the bed).
  // Harvest always runs as a session, so the point and the plots behave alike.
  function harvestEntry(bedId, at) {
    if (S.Farm.matureCount(bedId) === 0) {
      S.UI.toast(Str.t("farm.noRipe"));
      return;
    }
    if (!taskPending("colheita")) {
      runHarvest(bedId, at, false);
      return;
    }
    if (!canStart("colheita")) return;
    G.popup = true;
    tip("tut.help", "tip_help");
    S.UI.taskChoice("colheita", "bruna", function (mode) {
      G.popup = false;
      if (mode === "alone") runHarvest(bedId, at, true);
      else if (mode === "help") helpHarvest(bedId);
    });
  }

  // The Colheita session on a bed. As the day's task it costs the task's time and
  // energy; otherwise FARM.SESSION. Its picks reach the beds when it ends (onHarvest).
  function runHarvest(bedId, at, asTask) {
    var cost = asTask ? C.TASKS.colheita : C.FARM.SESSION;
    if (G.energy < cost.energy) {
      S.UI.toast(Str.t(asTask ? "task.noEnergy" : "toast.noEnergy"));
      return;
    }
    S.Minigames.start("harvest", {
      day: G.day,
      skill: G.skills.colheita,
      autoestima: G.autoestima,
      observacao: G.skills.observacao,
      watched: S.Entities.pressure(),
      field: S.Farm.field(bedId),
      cursor: at,
      asTask: asTask
    }, function (res) { onHarvest(bedId, asTask, res); });
  }

  // The session is over: the picks go into the beds and the basket first (no time
  // has passed since they were made), then the costs, then the mission and the skill.
  function onHarvest(bedId, asTask, res) {
    if (!res || res.cancelled) return;
    var cost = asTask ? C.TASKS.colheita : C.FARM.SESSION;
    var items = S.Farm.itemsText(S.Farm.applyPicks(bedId, res.picks));
    applyEffects(res.delta, true);
    G.energy = clamp(G.energy - cost.energy, 0, C.ENERGY_MAX);
    passTime(cost.minutes);
    if (res.skillUp) gainSkill("colheita");
    if (asTask && res.progress > 0) {
      completeTask("colheita");
      if (res.completed) applyEffects({ autoestima: 1, aprovacao: 1 }, true);
      S.UI.toast(Str.t("task.done", { task: taskName("colheita") }));
    } else if (asTask) {
      S.UI.toast(Str.t("farm.noHarvest"));
    }
    if (items) S.UI.toast(Str.t("farm.harvested", { items: items }));
  }

  // Pedir ajuda for the harvest: Bruna picks every mature plant in the bed at once.
  // The task counts as done only if something was picked.
  function helpHarvest(bedId) {
    if (S.Farm.matureCount(bedId) === 0) {
      S.UI.toast(Str.t("farm.noRipe"));
      return;
    }
    var r = S.Farm.harvestAll(bedId, G.skills.colheita);
    applyEffects({ autoestima: C.HELP.autoestima, aprovacao: C.HELP.aprovacao });
    passTime(C.HELP.minutes);
    G.counts.askedHelp += 1;
    setFlag("asked_help");
    if (r.count > 0) completeTask("colheita");
    S.Dialogue.say("bruna", Str.t("help.bruna.colheita"));
    var items = S.Farm.itemsText(r.units);
    if (items) S.UI.toast(Str.t("farm.harvested", { items: items }));
  }

  // Keys 1 and 2 choose the seed: pumpkin or corn.
  function chooseSeed(kind) {
    S.Farm.select(kind);
    S.UI.toast(Str.t("farm.selected", { seed: S.Farm.kindLow(kind) }));
  }

  // Counts the day's tasks. The penalty is applied once per day, even after a reload.
  function summarize() {
    var done = 0, total = 0, missed = 0;
    G.tasks.forEach(function (t) {
      if (NOT_DAILY[t.id]) return;
      total += 1;
      if (t.done) done += 1;
      else missed += 1;
    });
    if (missed > 0 && !G.today.summarized) {
      applyEffects({ aprovacao: -MISSED_PENALTY * missed }, true);
    }
    G.today.summarized = true;
    return { done: done, total: total, missed: missed };
  }

  // Summary, Bolota to bed, a save (so a closed tab keeps the day), then the next morning.
  function endDay() {
    G.hold = true;
    S.Entities.sleepDog();
    var s = summarize();
    save("night");
    var lines = [Str.t("sleep.summary", { done: s.done, total: s.total })];
    if (s.missed > 0) lines.push(Str.t("sleep.missed", { n: s.missed }));
    S.UI.sleepCard(lines, function () {
      G.hold = false;
      nextDay();
    });
  }

  function nextDay() {
    S.Farm.overnight(DAY_MINUTES - G.clock + C.CLOCK_START);   // the night, from the day's end to 06:00
    G.day += 1;
    if (G.day > C.DAY_COUNT) endGame();
    else beginDay();
  }

  function actLabelKey(day) {
    return "act." + actOf(day);
  }

  function dayCardText() {
    return Str.t("day.card", { day: G.day, total: C.DAY_COUNT }) + "  ·  " +
      Str.t(actLabelKey(G.day));
  }

  function save(reason) {
    if (S.Save && typeof S.Save.autosave === "function") S.Save.autosave(reason);
  }

  // Nuvem is sick from Day 13 until Day 16 decides, and hidden once she is lost.
  function applyNuvemState() {
    var lost = has("nuvem_lost");
    S.Entities.setSick(G.day >= 13 && !has("nuvem_saved") && !lost);
    S.Entities.setVisible("nuvem", !lost);
  }

  function beginDay() {
    G.today = newToday();
    G.night = false;
    G.popup = false;
    G.energy = C.ENERGY_MAX;
    G.tasks = buildTasks(G.day);
    setClock(C.CLOCK_START);
    S.Entities.wakeDog();
    applyNuvemState();
    save("dawn");
    G.hold = true;
    S.UI.dayCard(dayCardText(), function () { G.hold = false; });
  }

  function newGame() {
    G = freshState();
    cur = null;
    S.Farm.newGame();
    var sp = W.spawn(W.load("casa"), "from_patio");
    S.Entities.reset(C.CLOCK_START, "casa", sp.x, sp.y);
    applyNuvemState();
    beginDay();
  }

  function serialize() {
    var p = S.Entities.player();
    return {
      day: G.day, clock: G.clock, energy: G.energy, autoestima: G.autoestima,
      aprovacao: G.aprovacao, skills: copy(G.skills), flags: copy(G.flags),
      played: copy(G.played), reflected: copy(G.reflected), counts: copy(G.counts),
      notes: copy(G.notes), reflections: copy(G.reflections), nightQ: copy(G.nightQ),
      race: copy(G.race),
      tasks: G.tasks.map(function (t) { return { id: t.id, done: t.done }; }),
      today: copy(G.today), tut: G.tut, tutT: G.tutT, farm: S.Farm.serialize(),
      map: S.Entities.playerMap(), x: Math.round(p.x), y: Math.round(p.y)
    };
  }

  // Restores a save made by serialize(). Missing or odd fields fall back to defaults.
  function load(data) {
    var d = data && typeof data === "object" ? data : {};
    var sk = d.skills && typeof d.skills === "object" ? d.skills : {};
    var cn = d.counts && typeof d.counts === "object" ? d.counts : {};
    var td = d.today && typeof d.today === "object" ? d.today : {};
    G = freshState();
    cur = null;
    G.day = num(d.day, 1, 1, C.DAY_COUNT);
    G.clock = num(d.clock, C.CLOCK_START, C.CLOCK_START, CLOCK_MAX);
    G.energy = num(d.energy, C.ENERGY_MAX, 0, C.ENERGY_MAX);
    G.autoestima = num(d.autoestima, C.AUTOESTIMA_START, C.STAT_MIN, C.STAT_MAX);
    G.aprovacao = num(d.aprovacao, C.APROVACAO_START, C.STAT_MIN, C.STAT_MAX);
    SKILLS.forEach(function (k) { G.skills[k] = num(sk[k], 0, 0, C.SKILL_MAX); });
    G.flags = obj(d.flags);
    G.played = obj(d.played);
    G.reflected = obj(d.reflected);
    G.counts = {
      askedHelp: num(cn.askedHelp, 0, 0, 9999),
      pets: num(cn.pets, 0, 0, 99999)
    };
    G.notes = arr(d.notes, 300);
    G.reflections = arr(d.reflections, 100);
    G.nightQ = obj(d.nightQ);
    G.race = d.race && typeof d.race === "object" ? copy(d.race) : null;
    G.tasks = arr(d.tasks, 20).filter(function (t) {
      return t && typeof t.id === "string";
    }).map(function (t) {
      return { id: t.id, done: t.done === true };
    });
    Object.keys(G.today).forEach(function (k) {
      if (typeof td[k] === "boolean") G.today[k] = td[k];
    });
    G.tut = num(d.tut, 0, 0, TUTORIAL.length);
    G.tutT = num(d.tutT, 0, 0, 100000);
    S.Farm.load(d.farm);                      // a save without a farm starts a new one
    var mapId = W.ids.indexOf(d.map) !== -1 ? d.map : "casa";
    var sp = W.spawn(W.load(mapId), "from_patio");
    S.Entities.reset(Math.floor(G.clock), mapId,
      num(d.x, sp.x, 0, 99999), num(d.y, sp.y, 0, 99999));
    applyNuvemState();
  }

  // ---- Barn nights with Nuvem (Days 14-16) ----------------------------------

  // The night begins in a beat (see the scene files), which calls this.
  function startNight() {
    G.night = true;
    G.today.nightStarted = true;
  }

  // E at the pen. Only during the night, once a day.
  function startCare() {
    if (!G.night || G.today.careDone) {
      S.UI.toast(Str.t("care.later"));
      return;
    }
    S.Minigames.start("care", { day: G.day, skill: G.skills.cuidado }, onCare);
  }

  function onCare(res) {
    if (!res || res.cancelled) return;
    G.nightQ[G.day] = res.quality;
    G.today.careDone = true;
    completeTask("nuvem");
    if (res.skillUp) gainSkill("cuidado");
    finishNight();
  }

  // The night ends after a session, or at 23:00 with none (quality 0).
  function finishNight() {
    if (G.today.nightDone) return;
    if (!G.today.careDone) {
      G.nightQ[G.day] = 0;
      S.UI.toast(Str.t("care.missed"));
    }
    G.night = false;
    G.today.nightDone = true;
    if (G.day === 16) decideNuvem();
  }

  // Day 16: the three nights, and Cuidado skill, decide whether Nuvem survives.
  function decideNuvem() {
    var avg = ((G.nightQ[14] || 0) + (G.nightQ[15] || 0) + (G.nightQ[16] || 0)) / 3;
    var score = avg + Math.min(0.1, G.skills.cuidado * 0.01);
    setFlag(score >= C.CARE.PASS_RATIO ? "nuvem_saved" : "nuvem_lost");
  }

  // ---- Observation and the race ---------------------------------------------

  function nuvemSick() {
    return G.day >= 13 && !has("nuvem_saved") && !has("nuvem_lost");
  }

  // The reading for an observation key. Some readings add to Observação.
  function observeLine(key) {
    if (key === "observe.sky.basic") {
      if (!has("nonato_lesson")) return Str.t("observe.sky.basic");
      if (G.day !== 9) return Str.t("observe.sky.calm");
      if (G.clock < C.STORM_START) {
        setFlag("storm_seen");
        return Str.t("observe.sky.advanced");
      }
      return Str.t("observe.sky.storm");
    }
    if (key === "observe.nuvem.ok" && nuvemSick()) {
      if (!has("nuvem_noticed")) {
        setFlag("nuvem_noticed");
        gainSkill("observacao");
        return Str.t("observe.nuvem.noFood");
      }
      return Str.t("observe.nuvem.advanced");
    }
    return Str.t(key);
  }

  // O: Observar. Reads the nearest point, or Margarida when she is beside Acvi. Keeps a diary note
  // and shows the reading as narration.
  function observe() {
    var m = W.load(S.Entities.playerMap());
    var p = S.Entities.player();
    var plot = S.Farm.targetAt(m, p.x, p.y, p.dir, p.facing);
    if (plot) {
      S.Dialogue.say("", S.Farm.observeText(plot));
      return;
    }
    var hit = W.nearest(m, p.x, p.y, "observe");
    var key = hit ? hit.observe : null;
    if (!key && S.EntityLive.nearCow(C.OBSERVE_RANGE)) key = "observe.margarida";
    if (!key) {
      S.UI.toast(Str.t("observe.none"));
      return;
    }
    var line = observeLine(key);
    addNote(line);
    S.Dialogue.say("", line);
  }

  function startRace() {
    if (G.day !== 6) {
      S.UI.toast(Str.t("race.notToday"));
      return;
    }
    if (has("race_done")) {
      S.UI.toast(Str.t("race.done"));
      return;
    }
    S.Minigames.start("race", { day: G.day }, onRace);
  }

  function onRace(res) {
    if (!res || res.cancelled) return;
    applyEffects(res.delta, true);
    G.race = { time: res.time, place: res.place, shortcut: !!res.shortcut };
    setFlag("race_done");
    if (res.place <= 2) setFlag("race_good");
    completeTask("desafio");
    S.UI.toast(Str.t("task.done", { task: taskName("desafio") }));
  }

  // ---- Beats: scripted scenes ----------------------------------------------

  function addBeats(list) {
    for (var i = 0; i < list.length; i++) beats.push(list[i]);
  }

  function setScene(id, scene) {
    scenes[id] = scene;
  }

  function dayMatches(b) {
    if (b.day === undefined) return true;
    if (Array.isArray(b.day)) return b.day.indexOf(G.day) !== -1;
    return b.day === G.day;
  }

  function beatReady(b) {
    if (G.played[b.id] || !dayMatches(b)) return false;
    if (G.clock < (b.at || 0)) return false;
    if (b.by !== undefined && G.clock > b.by) {
      G.played[b.id] = true;
      return false;
    }
    if (b.map && !b.cut && S.Entities.playerMap() !== b.map) return false;
    return test(b.need);
  }

  function checkBeat() {
    for (var i = 0; i < beats.length; i++) {
      if (beatReady(beats[i])) {
        startBeat(beats[i]);
        return true;
      }
    }
    return false;
  }

  function startBeat(b) {
    G.played[b.id] = true;
    cur = { beat: b, phase: "cut", ids: [], waited: 0 };
    if (b.cut) cutTo(b.cut, stageBeat);
    else stageBeat();
  }

  // Puts the family in place. The scene waits for them, up to BEAT_WAIT seconds.
  function stageBeat() {
    var b = cur.beat;
    (b.stage || []).forEach(function (s) {
      S.Entities.stage(s[0], s[1], s[2]);
      cur.ids.push(s[0]);
    });
    cur.phase = "wait";
    cur.waited = 0;
  }

  function updateBeat(dt) {
    if (cur.phase !== "wait") return;
    cur.waited += dt;
    if (cur.waited >= BEAT_WAIT || S.Entities.allArrived(cur.ids)) {
      cur.phase = "scene";
      playBeatScene();
    }
  }

  function playBeatScene() {
    var b = cur.beat;
    if (!b.scene) {
      afterBeatScene();
      return;
    }
    S.Dialogue.play(b.scene, { onChoose: applyChoice, onEnd: afterBeatScene });
  }

  function afterBeatScene() {
    var b = cur ? cur.beat : null;
    if (!b) return;
    if (b.minigame) {
      var started = S.Minigames.start(b.minigame.kind, b.minigame.params || {}, function (res) {
        call(b.afterMini, res);
        finishBeat();
      });
      if (started) return;
    }
    finishBeat();
  }

  function finishBeat() {
    if (!cur) return;
    var b = cur.beat;
    cur.ids.forEach(function (id) { S.Entities.unstage(id); });
    if (b.meal) G.today[b.meal] = true;
    cur = null;
    call(b.after);
  }

  // Runs after a dialogue choice: its effects, its flags, and a diary line if it has one.
  function applyChoice(opt) {
    if (!opt) return;
    applyEffects(opt.effects, true);
    if (Array.isArray(opt.flags)) {
      opt.flags.forEach(function (f) { setFlag(f); });
    }
    if (opt.skill) gainSkill(opt.skill);
    if (opt.diary) {
      G.reflections.push({ day: G.day, clock: Math.floor(G.clock), text: opt.text });
    }
  }

  // The 20:00 diary: one of four pre-written sentences, each with a small bonus.
  function reflectionBeat() {
    var options = Str.list("reflect").map(function (text, i) {
      return { text: text, effects: REFLECT_EFFECTS[i], diary: true };
    });
    return {
      id: "reflect_d" + G.day,
      scene: { lines: [
        { speaker: "", key: "diary.reflectQuestion" },
        { choices: options }
      ] }
    };
  }

  function checkReflection() {
    if (G.clock < C.DIARY_AT || G.reflected[G.day]) return false;
    G.reflected[G.day] = true;
    startBeat(reflectionBeat());
    return true;
  }

  // ---- Moving Acvi ----------------------------------------------------------

  // Puts Acvi at a map and a spawn point, an anchor, or exact x and y.
  function placeAt(where) {
    var m = W.load(where.map), p;
    if (where.x !== undefined) p = { x: where.x, y: where.y };
    else if (where.anchor && W.anchor(m, where.anchor)) p = W.anchor(m, where.anchor);
    else p = W.spawn(m, where.spawn || "");
    S.Entities.place(where.map, p.x, p.y);
  }

  // Fades out, moves Acvi, and fades in. The world waits until the fade ends.
  function cutTo(where, after) {
    G.hold = true;
    S.UI.fade(function () {
      placeAt(where);
    }, function () {
      G.hold = false;
      call(after);
    });
  }

  // Walk gaps are taken by stepping on them. The Estrada stays closed until after the festa.
  function checkWalkExit() {
    var m = W.load(S.Entities.playerMap());
    var p = S.Entities.player();
    var ex = W.exitAt(m, p.x, p.y);
    if (!ex) return false;
    if (ex.to === "estrada") {
      S.UI.toast(Str.t("road.closed"));
      placeAt({ map: m.id, x: p.x + 16, y: p.y });
      return true;
    }
    var t = W.enter(ex);
    placeAt({ map: t.map.id, x: t.x, y: t.y });
    S.UI.toast(Str.t(t.map.nameKey));
    return true;
  }

  // ---- Frame ----------------------------------------------------------------

  // The first-day hints, shown one at a time.
  function tickTutorial(dt) {
    if (G.day !== 1 || G.tut >= TUTORIAL.length) return;
    G.tutT += dt;
    var step = TUTORIAL[G.tut];
    if (G.tutT >= step.at) {
      G.tut += 1;
      S.UI.toast(Str.t(step.key));
    }
  }

  function tickClock(dt) {
    var rate = G.night ? NIGHT_RATE : C.GAME_MIN_PER_SEC;
    var before = Math.floor(G.clock);
    var was = G.clock;
    G.clock = Math.min(G.clock + rate * dt, CLOCK_MAX);
    S.Farm.advance(G.clock - was);
    var now = Math.floor(G.clock);
    if (now !== before) S.Entities.setClock(now);
  }

  // Ends the day at 21:00, or on Days 14-16 once the barn night and the diary are done.
  // summarized is set once the end-of-day sequence starts, so a reload resumes it.
  function dayShouldEnd() {
    if (G.today.summarized) return true;
    if (NIGHT_DAYS[G.day]) return G.today.nightDone && G.reflected[G.day] === true;
    return G.clock >= C.SLEEP_AT;
  }

  // Called once per frame, when the UI is not modal. Beats run first, so a scene
  // is never skipped by the end of the day.
  function update(dt) {
    if (!G || G.ended) return;
    if (cur) {
      updateBeat(dt);
      return;
    }
    if (busy()) return;
    tickTutorial(dt);
    tickClock(dt);
    if (checkBeat() || checkReflection()) return;
    if (NIGHT_DAYS[G.day] && !G.today.nightStarted && G.clock >= C.DINNER_AT) {
      startNight();              // Act III: the barn night starts at dinner time
      return;
    }
    if (NIGHT_DAYS[G.day] && !G.today.nightDone && G.clock >= C.BARN_NIGHT_END) {
      finishNight();
      return;
    }
    if (dayShouldEnd()) {
      endDay();
      return;
    }
    if (checkWalkExit()) return;
    if (S.Entities.playerMap() === "campo") {   // the seed keys, on the farm only
      if (Inp.wasPressed("key1")) {
        Inp.consume("key1");
        chooseSeed("pumpkin");
      } else if (Inp.wasPressed("key2")) {
        Inp.consume("key2");
        chooseSeed("corn");
      }
    }
    if (Inp.wasPressed("action")) {
      Inp.consume("action");
      interact();
    } else if (Inp.wasPressed("observe")) {
      Inp.consume("observe");
      observe();
    }
  }

  // ---- Queries and endings --------------------------------------------------

  // True while a beat, card, fade, popup or wait holds the story still.
  function frozen() {
    return !G || cur !== null || G.hold || G.popup || G.ended;
  }

  // True while anything at all is on screen that should stop the clock.
  function busy() {
    return frozen() || S.Dialogue.isActive() || S.Minigames.isActive();
  }

  // Why the barrel cannot water the horta now (a prompt key), or null when it can.
  function waterLabel() {
    var c = S.Farm.bedCounts("horta");
    if (c.growing === 0) return "prompt.farm.noPlants";
    if (c.dry === 0) return "prompt.farm.allWatered";
    return G.energy < C.FARM.BARREL.energy ? "prompt.noEnergy" : null;
  }

  // Why the action at a point will not start now, as a prompt key, or null when it will.
  // The prompt then says so, rather than offering a key that E would only refuse.
  function blockedLabel(action) {
    if (action === "care") {
      if (G.today.careDone) return "prompt.done";
      return G.night ? null : "prompt.later";
    }
    if (action === "water") return waterLabel();
    if (action === "harvest") {
      if (S.Farm.matureCount("roca") === 0) return "prompt.farm.noRipe";
      return G.energy < C.FARM.SESSION.energy ? "prompt.noEnergy" : null;
    }
    var id = ACTION_TASK[action];
    var why = id ? blockReason(id) : null;
    return why ? BLOCK_LABEL[why] : null;
  }

  // The label for the nearest action (Margarida, then Bolota), with its world position, or null.
  function prompt() {
    if (!G) return null;
    var m = W.load(S.Entities.playerMap());
    var p = S.Entities.player();
    var plot = S.Farm.targetAt(m, p.x, p.y, p.dir, p.facing);
    if (plot) {
      return { text: S.Farm.describe(plot, G.energy).text, x: plot.tx * 16 + 8, y: plot.ty * 16 + 12 };
    }
    var hit = W.nearest(m, p.x, p.y, "act");
    if (hit && hit.prompt) return { text: Str.t(blockedLabel(hit.action) || hit.prompt), x: hit.x, y: hit.y };
    if (!hit && S.EntityLive.nearCow()) {
      var cow = S.Entities.actor("margarida");
      return { text: Str.t(blockedLabel("milk") || "prompt.milk"), x: cow.x, y: cow.y };
    }
    if (!hit && S.EntityLive.nearDog()) {
      var d = S.Entities.actor("bolota");
      return { text: Str.t("prompt.pet"), x: d.x, y: d.y };
    }
    return null;
  }

  function stats() {
    return {
      day: G.day, clock: Math.floor(G.clock), act: actOf(G.day), night: G.night,
      energy: G.energy, autoestima: G.autoestima, aprovacao: G.aprovacao,
      skills: copy(G.skills)
    };
  }

  // The task list. The Colheita line counts the mature plants harvested today.
  function tasks() {
    return G.tasks.map(function (t) {
      var name = taskName(t.id);
      var today = S.Farm.harvestedToday();
      if (t.id === "colheita" && today > 0) name += " · " + Str.t("task.counter", { n: today });
      return { id: t.id, name: name, done: t.done };
    });
  }

  function weather() {
    if (G.day === C.STORM_DAY && G.clock >= C.STORM_START && G.clock < C.STORM_END) {
      return "storm";
    }
    return C.WEATHER[G.day - 1] || "clear";
  }

  function lastReflection() {
    return G.reflections.length ? G.reflections[G.reflections.length - 1].text : null;
  }

  // "path" (study, Autoestima 60+), "best" (accepted the land with every condition),
  // or "open" for everything else.
  function resolveEnding() {
    if (has("festa_study") && G.autoestima >= C.AUTO_STUDY) return "path";
    var best = has("festa_accept") && has("nuvem_saved") && has("pai_talk_done") &&
      G.autoestima >= C.AUTO_STUDY && G.aprovacao >= BEST_APROV;
    return best ? "best" : "open";
  }

  function endGame() {
    if (G.ended) return;
    G.ended = true;
    S.UI.showEnding(resolveEnding(), lastReflection());
  }

  // Debug helper: sets an energy or stat value directly.
  function debugStat(name, value) {
    if (!G || ["energy", "autoestima", "aprovacao"].indexOf(name) === -1) return;
    G[name] = clamp(Number(value) || 0, 0, name === "energy" ? C.ENERGY_MAX : C.STAT_MAX);
  }

  // ---- Public API -----------------------------------------------------------

  S.Story = {
    newGame: newGame,
    load: load,
    serialize: serialize,
    update: update,
    prompt: prompt,
    stats: stats,
    tasks: tasks,
    weather: weather,
    notes: function () { return G ? G.notes : []; },
    reflections: function () { return G ? G.reflections : []; },
    lastReflection: lastReflection,
    tone: tone,
    has: has,
    setFlag: setFlag,
    startNight: startNight,
    addNote: addNote,
    addBeats: addBeats,
    setScene: setScene,
    busy: busy,
    frozen: frozen,
    finish: endGame,
    previewEnding: resolveEnding,
    debugClock: function (m) {
      if (!G) return;
      setClock(clamp(Math.floor(Number(m) || 0), 0, CLOCK_MAX));
    },
    taskDone: function (id) { var t = taskOf(id); return !!(t && t.done); },
    effect: function (e, quiet) { applyEffects(e, quiet !== false); },
    debugDay: function (n) {
      if (!G) return;
      G.day = clamp(Math.floor(Number(n) || 1), 1, C.DAY_COUNT);
      beginDay();
    },
    debugStat: debugStat
  };
})(window.Semente);
