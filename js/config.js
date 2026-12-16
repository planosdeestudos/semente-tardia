/* Semente Tardia - balance numbers, timings and sizes.
 * Every tunable value lives here. Player-facing text lives in strings.js.
 * Clock values are minutes since midnight (360 = 06:00).
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  S.Config = {
    // ---- Rendering --------------------------------------------------------
    VIEW_W: 480,              // internal resolution (pixels)
    VIEW_H: 270,
    TILE: 16,                 // tile size (pixels)
    MAX_DT: 0.05,             // largest simulated frame step (seconds)
    CAMERA_LERP: 7,           // camera follow speed
    FADE_SECONDS: 0.3,        // fade out, then fade in
    TOAST_SECONDS: 2.2,       // how long a small notice stays on screen

    // ---- Storage ----------------------------------------------------------
    SAVE_VERSION: 1,
    SAVE_KEY: "semente.save.v1",
    SETTINGS_KEY: "semente.settings.v1",
    SETTINGS_DEFAULTS: {
      volume: 0.6,
      muted: false,
      textSpeed: "normal",    // "slow" | "normal" | "fast"
      shake: true,
      contrast: false,
      largeText: false,
      lightning: true         // subtle flashes during storms
    },

    // ---- Calendar and clock -----------------------------------------------
    DAY_COUNT: 21,
    FESTA_DAY: 21,            // Festa da Colheita
    CLOCK_START: 360,         // 06:00 morning briefing
    LUNCH_AT: 720,            // 12:00
    DINNER_AT: 1140,          // 19:00
    DIARY_AT: 1200,           // 20:00
    SLEEP_AT: 1260,           // 21:00 the day ends
    BARN_NIGHT_END: 1380,     // 23:00, end of the barn session on Days 14-16
    GAME_MIN_PER_SEC: 3,      // in-game minutes per real second of free time

    // ---- Weather ----------------------------------------------------------
    WEATHER: [                // index 0 = Day 1
      "clear", "clear", "cloudy", "clear", "clear", "cloudy", "clear",
      "cloudy", "cloudy", "rain", "clear", "cloudy", "clear", "clear",
      "cloudy", "clear", "cloudy", "clear", "clear", "clear", "clear"
    ],
    STORM_DAY: 9,
    STORM_START: 840,         // 14:00, thunderstorm on Day 9
    STORM_END: 1020,          // 17:00
    LIGHTNING_MIN: 5,         // seconds between subtle flashes
    LIGHTNING_MAX: 11,
    RAIN_DROPS: 80,
    CLOUD_COUNT: 4,
    DAYLIGHT: [               // full-screen tint as [minute, r, g, b, alpha]
      [360, 242, 170, 100, 0.22],
      [480, 255, 255, 255, 0],
      [1040, 255, 255, 255, 0],
      [1110, 242, 166, 90, 0.25],
      [1200, 43, 45, 66, 0.4],
      [1440, 30, 32, 56, 0.6]
    ],

    // ---- Player stats -----------------------------------------------------
    ENERGY_MAX: 100,
    AUTOESTIMA_START: 45,
    APROVACAO_START: 40,
    STAT_MIN: 0,
    STAT_MAX: 100,
    SKILL_MAX: 10,
    AUTO_LOW: 30,             // below: slumped, slower, thought bubbles
    AUTO_HIGH: 70,            // above: stands tall
    AUTO_STUDY: 60,           // needed to be offered the study ending
    AUTO_LOW_SPEED: 0.92,     // walking speed factor below AUTO_LOW
    APROV_SHARP: 35,          // Seu Joaquim speaks sharply below this
    APROV_WARM: 65,           // and warmly, rarely, above this
    BUBBLE_MIN_SEC: 18,       // thought bubble interval (real seconds)
    BUBBLE_MAX_SEC: 30,
    BUBBLE_SECONDS: 3.5,      // how long a thought bubble stays

    // ---- Movement and interaction -----------------------------------------
    WALK_SPEED: 46,           // pixels per second
    BOLOTA_SPEED: 58,         // the dog catches up quickly
    FOLLOW_GAP: 14,           // Bolota keeps about this distance behind Acvi
    MUD_FACTOR: 0.6,          // speed multiplier on mud
    CARRY_FACTOR: 0.7,        // speed multiplier while carrying buckets
    CARE_WALK_FACTOR: 0.45,   // speed multiplier near Nuvem during care
    INTERACT_RANGE: 18,       // pixels from Acvi to an interaction point
    OBSERVE_RANGE: 26,        // how far Observar reaches
    PRESSURE_RADIUS: 80,      // Seu Joaquim this close adds pressure

    // ---- Simple actions ---------------------------------------------------
    PAUSA: { minutes: 30, energy: 10, autoestima: 2 },   // rest under the mango tree
    PET: { autoestima: 1, cooldownMin: 10 },             // petting Bolota
    TALK_CIDA: { autoestima: 3 },                        // kitchen talk, once a day
    HELP: { minutes: 5, autoestima: -6, aprovacao: -3 }, // "Pedir ajuda"

    // ---- Tasks: time, energy, skill trained, helper sibling, mini-game ----
    TASKS: {
      ordenha:  { minutes: 60, energy: 20, skill: "ordenha",  helper: "rafael", game: "milk" },
      lenha:    { minutes: 45, energy: 25, skill: "lenha",    helper: "tiago",  game: "wood" },
      colheita: { minutes: 60, energy: 25, skill: "colheita", helper: "bruna",  game: "harvest" },
      cerca:    { minutes: 45, energy: 15, skill: "cerca",    helper: "tiago",  game: "fence" },
      galinhas: { minutes: 15, energy: 5,  skill: null,       helper: null,     game: null },
      horta:    { minutes: 30, energy: 10, skill: null,       helper: null,     game: null },
      nuvem:    { minutes: 0,  energy: 15, skill: "cuidado",  helper: null,     game: "care" }
    },

    // ---- Mini-games -------------------------------------------------------
    BAR: {                    // Barra de ritmo (milking and wood)
      ZONE_BASE: 22,          // green zone width, as a % of the bar
      ZONE_PER_SKILL: 1.5,
      ZONE_PER_AUTOESTIMA: 0.1, // per point of Autoestima away from 50
      ZONE_MIN: 12,
      ZONE_MAX: 45,
      PERFECT_SHARE: 0.4,     // a hit this close to the centre is "Perfeito!"
      PRESSURE_FACTOR: 0.95,  // zone multiplier while Seu Joaquim watches
      SPEED_START: 0.55,      // sweeps per second on Day 1
      SPEED_PER_DAY: 0.015    // added for each later day
    },
    MILK: { STRIKES: 6, MISS_AUTOESTIMA: -2, TIME_LIMIT: 80 },
    WOOD: { LOGS: 5, ZONE_FACTOR: 0.8, MISS_AUTOESTIMA: -1, TIME_LIMIT: 70 },   // the wood zone is narrower
    HARVEST: {                // Colheita
      COLS: 5,                // the grid of one farm bed (farm.js), the same on the map
      ROWS: 4,
      TIME_LIMIT: 75,         // seconds
      OVER_YIELD: 0.5,        // share of a full yield that an overripe plant gives at skill 0
      OVER_PER_SKILL: 0.03,   // extra overripe yield per Colheita point
      PICK_SECONDS: 4.0,      // one harvest at skill 0
      PICK_SECONDS_MAX: 3.4,  // one harvest at skill 10
      GREEN_ENERGY: 5,        // energy cost of picking a green plot
      GREEN_AUTOESTIMA: -3,   // Autoestima cost of picking a green plot
      SHAKE_SECONDS: 2,       // ripe plots shake this long when Observar is used
      SHAKE_PER_OBS: 0.3,     // plus this much per Observação point
      SHAKE_COOLDOWN: 6       // seconds between two Observar shakes
    },
    FARM: {                   // The farm cycle on the campo map (farm.js)
      SEEDS_START: { pumpkin: 4, corn: 4 },
      PREPARE: { minutes: 5, energy: 2 },   // Arar a terra: raw ground to prepared soil
      PLANT: { minutes: 3, energy: 2 },     // one seed into one prepared plot
      WATER: { minutes: 5, energy: 2 },     // water one plot by hand
      BARREL: { minutes: 30, energy: 10 },  // "Regar a horta": every planted horta plot at once
      SESSION: { minutes: 30, energy: 10 }, // a harvest session that is not the day's task
      NIGHT_FACTOR: 0.5,      // growth speed overnight, as a share of the daytime speed
      DRY: { pumpkin: 0.55, corn: 0.3 },    // growth speed without water (watered = 1)
      RIPE_UNITS: 2,          // items from one mature plant (overripe gives less, see OVER_YIELD)
      // Growth thresholds in growth minutes: a planted seed is "seed" until sprout,
      // then "sprout", "growing", "ripe" (mature) and "over" (overripe).
      STAGES: {
        pumpkin: { sprout: 120, growing: 700, mature: 2400, over: 3500 },
        corn:    { sprout: 100, growing: 500, mature: 1700, over: 2200 }
      },
      // Crops already in the roça when the game starts (the story says they are ready).
      START_CROPS: {
        roca: [ { i: 19, kind: "pumpkin" }, { i: 0, kind: "corn" }, { i: 1, kind: "corn" }, { i: 2, kind: "corn" } ]
      }
    },
    FENCE: {                  // Consertar a cerca
      SLOTS_MIN: 4,
      SLOTS_MAX: 6,
      SKILL_PER_SLOT: 3,      // each 3 Cerca points widen the chance of an extra slot
      SHOW_SECONDS: 4,
      SHOW_PER_OBS: 0.3,      // extra seconds of display per Observação point
      WRONG_AUTOESTIMA: -1,
      SKILLUP_MAX_WRONG: 2,   // a repair with at most this many wrong keys is a skill-up
      TIME_LIMIT: 80          // seconds for the whole repair
    },
    CARE: {                   // Cuidado with Nuvem (Days 14-16)
      BPM: 60,                // beats per minute of the calming ring
      BEAT_LEAD: 1.5,         // seconds before the first beat
      ACALM_SECONDS: 40,      // phase 1: soothe
      MEDICAR_SECONDS: 30,    // phase 2: time limit for the doses
      DEMO_SECONDS: 9,        // length of Rafael's rushed attempt on Day 15
      WINDOW_BASE: 0.24,      // seconds either side of a beat for a good press
      WINDOW_PER_SKILL: 0.012,
      START_AGITATION: 60,    // scale 0 to 100
      CALM_GOOD: 8,           // agitation removed by a good press
      RUSH_AGITATION: 12,     // agitation added by a rushed or repeated press
      MISS_BEAT_AGITATION: 3, // agitation added when a beat passes with no good press
      WALK_AGITATION: 7,      // agitation added per second of fast walking nearby
      WALK_SPEED_LIMIT: 30,   // pixels per second; faster than this counts as rushing
      WALK_NEAR: 64,          // pixels from Nuvem within which fast walking counts
      DOSES: 3,
      DOSE_SPEED: 0.6,        // passes per second for the dose marker
      DOSE_ZONE: 0.14,        // target width as a share of the line
      DOSE_PER_SKILL: 0.008,  // extra target width per Cuidado point
      DOSE_GAP: 1.2,          // seconds between two doses
      CALM_WEIGHT: 0.5,       // quality = calm x weight + precision x (1 - weight)
      SKILL_QUALITY: 0.6,     // a session at this quality or better is a skill-up
      PASS_RATIO: 0.55        // share of the best possible quality Nuvem needs (story.js)
    },
    WATER: {                  // Desafio da água (Day 6)
      RACE_SCALE: 8.9,        // race seconds per real second of walking; the shortcut (230 px at 32 px/s) lands near 64 s
      SIBLINGS: { rafael: 61, bruna: 66, tiago: 73 },   // fixed race times
      FINISH_RADIUS: 10,      // px from the trough that counts as finished
      WALK_CAP: 60,           // real seconds allowed for the walk
      PLACE_AUTOESTIMA: [6, 4, 2, 0]   // Autoestima for 1st to 4th place
    },

    MINI: {                   // shared by all minigames
      PRESS_GAP: 0.3,         // seconds between two strikes; faster presses are ignored
      RESULT_WAIT: 0.5        // seconds before the result card can be closed
    },

    // ---- Dialogue ---------------------------------------------------------
    TYPE_SPEED: { slow: 22, normal: 40, fast: 90 }     // characters per second
  };
})(window.Semente);
