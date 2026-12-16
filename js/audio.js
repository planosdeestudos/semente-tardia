/* Semente Tardia - sound effects, synthesized with the Web Audio API.
 * No audio files: each sound is a short tone or a burst of noise built in code.
 * The game plays fully when sound is muted, blocked, or unsupported.
 * Usage: S.Audio.play("pop"). Names: blip, move, confirm, pop, milkMiss, thud,
 * chop, pluck (takes a step number), fall, chime, perfect, good, rustle, tick,
 * dose, splash, thought, pressure, thunder, bell.
 */
window.Semente = window.Semente || {};

(function (S) {
  "use strict";

  var ctx = null;                  // AudioContext, created on the first user gesture
  var master = null;               // master gain: carries volume and mute
  var noiseBuf = null;             // one shared buffer of white noise
  var failed = false;              // true when the browser has no usable audio
  var volume = S.Config.SETTINGS_DEFAULTS.volume;
  var muted = S.Config.SETTINGS_DEFAULTS.muted;
  var lastPlayed = {};             // sound name -> time, so one sound does not stack
  var MIN_GAP = 0.05;              // seconds between repeats of the same sound

  function applyGain() {
    if (!master) return;
    master.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.03);
  }

  // Builds the audio graph once. Browsers only allow audio after a user gesture.
  function ensure() {
    if (ctx) return true;
    if (failed) return false;
    var Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) {
      failed = true;
      return false;
    }
    try {
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : volume;
      master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);   // one second of noise
      var data = noiseBuf.getChannelData(0);
      for (var i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      return true;
    } catch (err) {
      ctx = null;
      master = null;
      failed = true;
      return false;
    }
  }

  // A tone that glides from f0 to f1 and fades out over dur seconds.
  function tone(type, f0, f1, when, dur, vol) {
    var osc = ctx.createOscillator();
    var env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, when);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, when + dur);
    env.gain.setValueAtTime(0.0001, when);
    env.gain.exponentialRampToValueAtTime(vol, when + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(env);
    env.connect(master);
    osc.start(when);
    osc.stop(when + dur + 0.02);
  }

  // A burst of filtered noise: rustle, thud, thunder.
  function noise(when, dur, vol, filterType, freq) {
    var src = ctx.createBufferSource();
    var filter = ctx.createBiquadFilter();
    var env = ctx.createGain();
    src.buffer = noiseBuf;
    src.loop = dur > 0.9;
    filter.type = filterType;
    filter.frequency.value = freq;
    env.gain.setValueAtTime(0.0001, when);
    env.gain.exponentialRampToValueAtTime(vol, when + Math.min(0.02, dur * 0.2));
    env.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    src.connect(filter);
    filter.connect(env);
    env.connect(master);
    src.start(when, Math.random() * 0.5);
    src.stop(when + dur + 0.05);
  }

  // Each recipe receives its start time and an optional argument.
  var RECIPES = {
    blip: function (t) {
      tone("square", 880, 880, t, 0.05, 0.035);
    },
    move: function (t) {
      tone("triangle", 520, 520, t, 0.04, 0.03);
    },
    confirm: function (t) {
      tone("square", 660, 660, t, 0.05, 0.04);
      tone("square", 990, 990, t + 0.06, 0.07, 0.04);
    },
    pop: function (t) {                                 // milking hit
      tone("sine", 620, 260, t, 0.09, 0.25);
    },
    milkMiss: function (t) {                            // milking miss
      tone("triangle", 180, 120, t, 0.16, 0.18);
    },
    thud: function (t) {                                // log split
      tone("sine", 140, 60, t, 0.18, 0.45);
      noise(t, 0.08, 0.22, "lowpass", 900);
    },
    chop: function (t) {
      noise(t, 0.05, 0.3, "highpass", 2400);
      tone("sine", 160, 70, t, 0.14, 0.35);
    },
    pluck: function (t, step) {                         // memory key, pitch by position
      var notes = [523.25, 587.33, 659.25, 783.99, 880];
      var f = notes[(step || 0) % notes.length];
      tone("triangle", f, f, t, 0.28, 0.22);
    },
    fall: function (t) {                                // plank falls
      tone("sawtooth", 200, 90, t, 0.25, 0.1);
      noise(t, 0.12, 0.18, "bandpass", 1200);
    },
    chime: function (t) {                               // petting Bolota
      tone("sine", 1046.5, 1046.5, t, 0.6, 0.16);
      tone("sine", 1568, 1568, t + 0.04, 0.5, 0.08);
    },
    perfect: function (t) {
      tone("triangle", 880, 880, t, 0.1, 0.18);
      tone("triangle", 1320, 1320, t + 0.07, 0.18, 0.18);
    },
    good: function (t) {
      tone("triangle", 660, 660, t, 0.12, 0.16);
    },
    rustle: function (t) {                              // harvest
      noise(t, 0.2, 0.14, "highpass", 2000);
    },
    tick: function (t) {                                // care beat
      tone("sine", 1800, 1800, t, 0.025, 0.05);
    },
    dose: function (t) {
      tone("triangle", 440, 440, t, 0.12, 0.16);
      tone("triangle", 660, 660, t + 0.1, 0.18, 0.16);
    },
    splash: function (t) {                              // water reaches the trough
      noise(t, 0.4, 0.3, "bandpass", 900);
    },
    thought: function (t) {                             // thought bubble appears
      tone("sine", 330, 294, t, 0.25, 0.07);
    },
    pressure: function (t) {                            // Seu Joaquim is watching
      tone("sine", 196, 196, t, 0.12, 0.06);
      tone("sine", 196, 196, t + 0.2, 0.12, 0.06);
    },
    thunder: function (t) {
      noise(t, 2.6, 0.7, "lowpass", 170);
      noise(t + 0.15, 1.6, 0.35, "lowpass", 90);
    },
    bell: function (t) {                                // the old cowbell
      tone("sine", 880, 880, t, 1.6, 0.22);
      tone("sine", 1320, 1320, t, 1.2, 0.1);
      tone("sine", 1760, 1760, t, 0.8, 0.05);
    }
  };

  function play(name, arg) {
    if (muted || !ctx) return;
    var recipe = RECIPES[name];
    if (!recipe) return;
    try {
      var now = ctx.currentTime;
      if (lastPlayed[name] !== undefined && now - lastPlayed[name] < MIN_GAP) return;
      lastPlayed[name] = now;
      recipe(now + 0.01, arg);
    } catch (err) {
      // Sound is optional: a failing sound must never stop the game.
    }
  }

  // Called on the first key press or click. Resumes audio if the browser suspended it.
  function unlock() {
    if (!ensure()) return;
    if (ctx.state === "suspended") {
      var p = ctx.resume();
      if (p && p.catch) p.catch(function () {});
    }
  }

  function setVolume(v) {
    volume = Math.max(0, Math.min(1, v));
    applyGain();
  }

  function setMuted(m) {
    muted = !!m;
    applyGain();
  }

  S.Audio = {
    unlock: unlock,
    play: play,
    setVolume: setVolume,
    getVolume: function () { return volume; },
    setMuted: setMuted,
    isMuted: function () { return muted; },
    toggleMute: function () {
      setMuted(!muted);
      return muted;
    }
  };
})(window.Semente);
