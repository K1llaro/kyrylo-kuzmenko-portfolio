/* ============================================================
   tape.js — a small generative loop, built with the Web Audio API.
   No audio files. Drums, bass, pad and vinyl hiss are synthesised.
   Tempo 84 BPM, key A minor. Exposes window.Tape.
   ============================================================ */
(function () {
  "use strict";

  var AC = window.AudioContext || window.webkitAudioContext;
  var BPM = 84;
  var STEP = 60 / BPM / 4; /* one sixteenth note */

  /* Am7 — Fmaj7 — Cmaj7 — G7 */
  var CHORDS = [
    [57, 60, 64, 67],
    [53, 57, 60, 64],
    [48, 52, 55, 59],
    [55, 59, 62, 65]
  ];

  var ctx = null;
  var master = null;
  var tone = null;
  var analyser = null;
  var spectrum = null;
  var waveData = null;
  var reverb = null;
  var delay = null;
  var noiseBuffer = null;

  var timer = null;
  var nextTime = 0;
  var step = 0;
  var playing = false;

  var clockBase = 0;
  var clockFrom = 0;

  var levels = { low: 0, mid: 0, high: 0 };

  function hz(note) {
    return 440 * Math.pow(2, (note - 69) / 12);
  }

  function makeNoise(seconds) {
    var length = Math.floor(ctx.sampleRate * seconds);
    var buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  /* Hiss plus sparse crackle, so the loop sounds like an old tape. */
  function makeVinyl(seconds) {
    var length = Math.floor(ctx.sampleRate * seconds);
    var buffer = ctx.createBuffer(2, length, ctx.sampleRate);

    for (var ch = 0; ch < 2; ch++) {
      var data = buffer.getChannelData(ch);

      for (var i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.055;
      }

      for (var c = 0; c < 70; c++) {
        var at = Math.floor(Math.random() * length);
        var amp = 0.08 + Math.random() * 0.5;
        var tail = 1 + Math.floor(Math.random() * 34);
        for (var k = 0; k < tail && at + k < length; k++) {
          data[at + k] += (Math.random() * 2 - 1) * amp * (1 - k / tail);
        }
      }
    }
    return buffer;
  }

  function makeImpulse(seconds, decay) {
    var length = Math.floor(ctx.sampleRate * seconds);
    var buffer = ctx.createBuffer(2, length, ctx.sampleRate);

    for (var ch = 0; ch < 2; ch++) {
      var data = buffer.getChannelData(ch);
      for (var i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    return buffer;
  }

  function build() {
    ctx = new AC();
    noiseBuffer = makeNoise(1);

    master = ctx.createGain();
    master.gain.value = 0.0001;

    tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 6800;
    tone.Q.value = 0.4;

    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.knee.value = 12;
    comp.ratio.value = 3.5;
    comp.attack.value = 0.004;
    comp.release.value = 0.24;

    analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.8;
    spectrum = new Uint8Array(analyser.frequencyBinCount);
    waveData = new Uint8Array(analyser.fftSize);

    reverb = ctx.createConvolver();
    reverb.buffer = makeImpulse(2.6, 2.4);
    var reverbOut = ctx.createGain();
    reverbOut.gain.value = 0.5;
    reverb.connect(reverbOut);
    reverbOut.connect(tone);

    delay = ctx.createDelay(1);
    delay.delayTime.value = STEP * 3;
    var feedback = ctx.createGain();
    feedback.gain.value = 0.3;
    var delayOut = ctx.createGain();
    delayOut.gain.value = 0.38;
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(delayOut);
    delayOut.connect(tone);

    tone.connect(comp);
    comp.connect(master);
    master.connect(analyser);
    analyser.connect(ctx.destination);

    /* slow tape wobble */
    var wobble = ctx.createOscillator();
    var wobbleDepth = ctx.createGain();
    wobble.frequency.value = 0.09;
    wobbleDepth.gain.value = 240;
    wobble.connect(wobbleDepth);
    wobbleDepth.connect(tone.frequency);
    wobble.start();

    /* running vinyl bed */
    var vinyl = ctx.createBufferSource();
    vinyl.buffer = makeVinyl(4);
    vinyl.loop = true;
    var highpass = ctx.createBiquadFilter();
    highpass.type = "highpass";
    highpass.frequency.value = 260;
    var vinylGain = ctx.createGain();
    vinylGain.gain.value = 0.45;
    vinyl.connect(highpass);
    highpass.connect(vinylGain);
    vinylGain.connect(tone);
    vinyl.start();
  }

  /* ---------- voices ---------- */

  function kick(t) {
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(134, t);
    osc.frequency.exponentialRampToValueAtTime(46, t + 0.2);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.8, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    osc.connect(gain);
    gain.connect(tone);
    osc.start(t);
    osc.stop(t + 0.34);
  }

  function snare(t, level) {
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    var band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 1900;
    band.Q.value = 0.9;
    var gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(level, t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);
    src.connect(band);
    band.connect(gain);
    gain.connect(tone);
    gain.connect(reverb);
    src.start(t);
    src.stop(t + 0.22);

    var body = ctx.createOscillator();
    var bodyGain = ctx.createGain();
    body.type = "triangle";
    body.frequency.setValueAtTime(196, t);
    bodyGain.gain.setValueAtTime(0.0001, t);
    bodyGain.gain.exponentialRampToValueAtTime(level * 0.45, t + 0.005);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    body.connect(bodyGain);
    bodyGain.connect(tone);
    body.start(t);
    body.stop(t + 0.12);
  }

  function hat(t, level) {
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    var high = ctx.createBiquadFilter();
    high.type = "highpass";
    high.frequency.value = 7400;
    var gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(level, t + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    src.connect(high);
    high.connect(gain);
    gain.connect(tone);
    src.start(t);
    src.stop(t + 0.06);
  }

  function bass(t, note, length) {
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    var low = ctx.createBiquadFilter();
    osc.type = "triangle";
    osc.frequency.value = hz(note);
    low.type = "lowpass";
    low.frequency.setValueAtTime(620, t);
    low.frequency.exponentialRampToValueAtTime(190, t + length);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.26, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(low);
    low.connect(gain);
    gain.connect(tone);
    osc.start(t);
    osc.stop(t + length + 0.02);
  }

  function pad(t, notes, length) {
    for (var n = 0; n < notes.length; n++) {
      for (var layer = 0; layer < 2; layer++) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        var low = ctx.createBiquadFilter();
        osc.type = layer === 0 ? "sawtooth" : "triangle";
        osc.frequency.value = hz(notes[n]);
        osc.detune.value = layer === 0 ? -7 : 7;
        low.type = "lowpass";
        low.frequency.value = 1150;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.03, t + 0.55);
        gain.gain.setValueAtTime(0.03, t + Math.max(0.6, length - 0.4));
        gain.gain.exponentialRampToValueAtTime(0.0001, t + length + 0.7);
        osc.connect(low);
        low.connect(gain);
        gain.connect(tone);
        gain.connect(reverb);
        osc.start(t);
        osc.stop(t + length + 0.8);
      }
    }
  }

  function bell(t, note) {
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = hz(note);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.11, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.15);
    osc.connect(gain);
    gain.connect(tone);
    gain.connect(reverb);
    gain.connect(delay);
    osc.start(t);
    osc.stop(t + 1.2);
  }

  function schedule(at, t) {
    var chord = CHORDS[Math.floor(at / 8) % 4];
    var bar = at % 16;
    var twoBars = Math.floor(at / 16) % 2;

    if (bar === 0 || bar === 10) kick(t);
    if (bar === 8) snare(t, 0.3);
    if (bar === 14 && twoBars === 1) snare(t, 0.12);

    if (bar % 2 === 0) hat(t, bar % 4 === 2 ? 0.085 : 0.045);

    if (bar === 0 || bar === 6 || bar === 10 || bar === 14) {
      bass(t, chord[0] - 24, STEP * 1.7);
    }

    if (bar === 0 || bar === 8) {
      pad(t, chord, STEP * 8);
    }

    if (bar === 3 || bar === 11) {
      bell(t, chord[(at >> 1) % 4] + 12);
    }
    if (bar === 6 && twoBars === 0) {
      bell(t, chord[2] + 24);
    }
  }

  function pump() {
    if (!ctx) return;
    var horizon = ctx.currentTime + 0.2;
    var guard = 0;

    while (nextTime < horizon && guard < 32) {
      schedule(step, nextTime);
      nextTime += STEP;
      step = (step + 1) % 32;
      guard++;
    }
  }

  function start() {
    if (!ctx) build();
    if (ctx.state === "suspended" && ctx.resume) ctx.resume();

    playing = true;
    clockBase = 0;
    clockFrom = performance.now();

    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), ctx.currentTime);
    master.gain.linearRampToValueAtTime(0.8, ctx.currentTime + 0.6);

    step = 0;
    nextTime = ctx.currentTime + 0.08;

    clearInterval(timer);
    timer = setInterval(pump, 40);
    pump();
  }

  function stop() {
    if (!playing) return;
    playing = false;
    clockBase += performance.now() - clockFrom;
    clearInterval(timer);
    timer = null;

    if (!ctx) return;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), ctx.currentTime);
    master.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.28);

    setTimeout(function () {
      if (!playing && ctx && ctx.state === "running" && ctx.suspend) ctx.suspend();
    }, 420);
  }

  function readLevels() {
    if (!analyser) return levels;

    analyser.getByteFrequencyData(spectrum);
    var low = 0;
    var mid = 0;
    var high = 0;
    var i;

    for (i = 1; i < 7; i++) low += spectrum[i];
    for (i = 7; i < 32; i++) mid += spectrum[i];
    for (i = 32; i < 96; i++) high += spectrum[i];

    low = low / 6 / 255;
    mid = mid / 25 / 255;
    high = high / 64 / 255;

    levels.low += (low - levels.low) * 0.4;
    levels.mid += (mid - levels.mid) * 0.4;
    levels.high += (high - levels.high) * 0.4;

    return levels;
  }

  function toggle() {
    if (!AC) return Promise.resolve(false);

    try {
      if (playing) {
        stop();
        return Promise.resolve(false);
      }
      start();
      return Promise.resolve(true);
    } catch (error) {
      playing = false;
      return Promise.resolve(false);
    }
  }

  window.Tape = {
    supported: !!AC,
    toggle: toggle,
    isPlaying: function () { return playing; },
    levels: readLevels,
    wave: function () {
      if (!analyser) return null;
      analyser.getByteTimeDomainData(waveData);
      return waveData;
    },
    clock: function () {
      var ms = clockBase + (playing ? performance.now() - clockFrom : 0);
      return ms / 1000;
    },
    get step() { return step; }
  };
})();
