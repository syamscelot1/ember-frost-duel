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

  var audio = {
    unlock: function () { ensureContext(); },
    isReady: function () { return !!ctx; },
    toggleMute: function () { muted = !muted; return muted; },
    isMuted: function () { return muted; },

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
