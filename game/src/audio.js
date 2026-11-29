// audio.js — all sound is synthesised with WebAudio, no audio files.
// The context is created on the first user gesture (click or key), so the
// game never needs autoplay permission and ships zero sound assets.
(function () {
  'use strict';
  window.EF = window.EF || {};

  var ctx = null;
  var master = null;
  var muted = false;

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch (e) {
      return false;
    }
  }

  // A short burst of filtered noise: the body of punches, blocks and booms.
  function noiseBurst(duration, filterFreq, gainValue, type) {
    if (!ctx || muted) return;
    var len = Math.max(1, Math.floor(ctx.sampleRate * duration));
    var buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource();
    src.buffer = buffer;
    var filter = ctx.createBiquadFilter();
    filter.type = type || 'lowpass';
    filter.frequency.value = filterFreq;
    var gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start();
  }

  // A pitched oscillator blip with a falling envelope.
  function tone(freqStart, freqEnd, duration, gainValue, type) {
    if (!ctx || muted) return;
    var osc = ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freqStart, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), ctx.currentTime + duration);
    var gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start();
    osc.stop(ctx.currentTime + duration + 0.02);
  }

  // ---- synth music loop (no audio files) ----
  // A tiny step sequencer: a minor-key bass riff + hats, scheduled with
  // lookahead. 'menu' is slow and sparse, 'fight' is driving; intensity
  // (0..1, raised when either fighter is low on health) adds a lead line
  // and louder hats. WebAudio oscillators only — zero assets.
  var music = null; // { kind, intensity, step, nextTime, timer }
  var BASS = [55, 0, 55, 65.41, 55, 0, 49, 58.27, 55, 0, 55, 65.41, 82.41, 73.42, 65.41, 49];
  var LEAD = [220, 0, 261.63, 0, 329.63, 0, 261.63, 0, 220, 0, 196, 0, 164.81, 196, 220, 261.63];

  function musicNote(freq, time, dur, gainValue, type) {
    if (!ctx || muted) return;
    var osc = ctx.createOscillator();
    osc.type = type || 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    var gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(gainValue, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  function musicTick() {
    if (!music || !ctx) return;
    var stepDur = music.kind === 'menu' ? 0.30 : 0.21; // ~100 / ~143 bpm 8ths
    while (music.nextTime < ctx.currentTime + 0.12) {
      var s = music.step % 16;
      var t = music.nextTime;
      var b = BASS[s];
      if (b) musicNote(b, t, stepDur * 0.9, music.kind === 'menu' ? 0.10 : 0.16, 'triangle');
      if (music.kind === 'fight') {
        noiseBurstAt(t, 0.03, 8000, 0.05 + 0.06 * music.intensity, 'highpass');
        var lead = LEAD[s];
        if (lead && music.intensity > 0.25) musicNote(lead, t, stepDur * 0.8, 0.05 + 0.05 * music.intensity, 'square');
      }
      music.step += 1;
      music.nextTime += stepDur;
    }
  }

  function noiseBurstAt(time, duration, filterFreq, gainValue, type) {
    if (!ctx || muted) return;
    var len = Math.max(1, Math.floor(ctx.sampleRate * duration));
    var buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource();
    src.buffer = buffer;
    var filter = ctx.createBiquadFilter();
    filter.type = type || 'lowpass';
    filter.frequency.value = filterFreq;
    var gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(time);
  }

  function startMusic(kind) {
    ensureContext();
    if (!ctx) return;
    if (music && music.kind === kind) return;
    stopMusic();
    music = { kind: kind, intensity: 0, step: 0, nextTime: ctx.currentTime + 0.05, timer: null };
    music.timer = setInterval(musicTick, 30);
  }
  function stopMusic() {
    if (music && music.timer) clearInterval(music.timer);
    music = null;
  }
  function setMusicIntensity(v) { if (music) music.intensity = Math.max(0, Math.min(1, v)); }

  var audio = {
    unlock: function () { ensureContext(); },
    isReady: function () { return !!ctx; },
    toggleMute: function () { muted = !muted; return muted; },
    isMuted: function () { return muted; },
    startMusic: startMusic,
    stopMusic: stopMusic,
    setMusicIntensity: setMusicIntensity,

    // A light jab: short thump.
    punchLight: function () { ensureContext(); noiseBurst(0.09, 900, 0.5); tone(180, 70, 0.09, 0.35, 'triangle'); },
    // A heavy slam: deeper, longer, louder.
    punchHeavy: function () { ensureContext(); noiseBurst(0.16, 500, 0.8); tone(120, 40, 0.18, 0.6, 'triangle'); },
    // A blocked hit: metallic clink, no body thump.
    blockClink: function () { ensureContext(); tone(2400, 1500, 0.08, 0.25, 'square'); noiseBurst(0.05, 6000, 0.2, 'highpass'); },
    // A special firing: rising whoosh.
    specialWhoosh: function () { ensureContext(); noiseBurst(0.35, 2400, 0.4, 'bandpass'); tone(220, 880, 0.3, 0.18, 'sawtooth'); },
    // A special landing: crackling burst.
    specialHit: function () { ensureContext(); noiseBurst(0.3, 1400, 0.7); tone(320, 60, 0.28, 0.5, 'sawtooth'); },
    // A jump: soft airy rise.
    jump: function () { ensureContext(); noiseBurst(0.12, 1800, 0.12, 'bandpass'); },
    // Round start bell: two clear chimes.
    roundBell: function () { ensureContext(); tone(880, 880, 0.4, 0.3, 'sine'); setTimeout(function () { tone(880, 880, 0.5, 0.3, 'sine'); }, 180); },
    // K.O.: a deep boom plus a falling tone.
    koBoom: function () { ensureContext(); noiseBurst(0.7, 300, 1.0); tone(90, 28, 0.7, 0.8, 'sine'); },
    // Menu click.
    uiClick: function () { ensureContext(); tone(660, 520, 0.07, 0.25, 'square'); },
    // Match win fanfare: three rising notes.
    winFanfare: function () {
      ensureContext();
      var notes = [523, 659, 784];
      notes.forEach(function (f, i) { setTimeout(function () { tone(f, f, 0.3, 0.3, 'triangle'); }, i * 140); });
    }
  };

  window.EF.audio = audio;
})();
