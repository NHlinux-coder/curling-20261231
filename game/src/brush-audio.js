// brush-audio.js — every sound is synthesised with WebAudio: granite clack,
// ice slide, brush swish, score chime. No audio files, no network.
(function (root) {
  'use strict';
  var ctx = null, master = null, slideGain = null, slideFilter = null, muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9;
    master.connect(ctx.destination);
    // Looping filtered noise = stone rumbling over pebbled ice.
    var len = ctx.sampleRate * 2;
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    var last = 0;
    for (var i = 0; i < len; i++) {
      var white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;      // brownish, low rumble
      data[i] = last * 3.2;
    }
    var src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    slideFilter = ctx.createBiquadFilter(); slideFilter.type = 'lowpass'; slideFilter.frequency.value = 420;
    slideGain = ctx.createGain(); slideGain.gain.value = 0;
    src.connect(slideFilter); slideFilter.connect(slideGain); slideGain.connect(master);
    src.start();
    return true;
  }

  function noiseBurst(dur, freq, gain, type) {
    if (!ensure()) return;
    var len = Math.max(1, (ctx.sampleRate * dur) | 0);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource(); src.buffer = buf;
    var f = ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = 1.1;
    var g = ctx.createGain(); g.gain.value = gain;
    src.connect(f); f.connect(g); g.connect(master); src.start();
  }

  function tone(freq, dur, gain, type, when, slideTo) {
    if (!ensure()) return;
    var t = ctx.currentTime + (when || 0);
    var o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }

  root.BrushAudio = {
    unlock: ensure,
    setMuted: function (m) { muted = m; if (master) master.gain.value = m ? 0 : 0.9; return muted; },
    isMuted: function () { return muted; },
    // speed 0..650, sweep 0..1 — called each frame while a stone slides.
    slide: function (speed, sweep) {
      if (!ctx || !slideGain) return;
      var t = ctx.currentTime;
      var level = Math.min(0.34, speed / 650 * 0.34) + sweep * 0.10;
      slideGain.gain.setTargetAtTime(speed > 4 ? level : 0, t, 0.08);
      slideFilter.frequency.setTargetAtTime(340 + speed * 0.9 + sweep * 900, t, 0.08);
    },
    clack: function (impact) {
      var k = Math.min(1, impact / 320);
      noiseBurst(0.07, 2400 + k * 1600, 0.25 + k * 0.5, 'bandpass');
      tone(1180 + k * 700, 0.16, 0.10 + k * 0.16, 'triangle');
      tone(640, 0.10, 0.08 + k * 0.10, 'sine');
    },
    release: function () { noiseBurst(0.18, 900, 0.16, 'lowpass'); tone(210, 0.22, 0.10, 'sine', 0, 130); },
    sweepSwish: function () { noiseBurst(0.13, 3200, 0.07, 'highpass'); },
    hog: function () { tone(392, 0.18, 0.14, 'square'); tone(311, 0.26, 0.14, 'square', 0.16); },
    score: function (points) {
      var notes = [523.25, 659.25, 783.99, 1046.5];
      for (var i = 0; i < Math.min(2 + points, 4); i++) tone(notes[i], 0.5, 0.16, 'triangle', i * 0.11);
    },
    blank: function () { tone(440, 0.3, 0.10, 'triangle'); tone(440, 0.34, 0.10, 'triangle', 0.2); },
    click: function () { tone(880, 0.06, 0.08, 'triangle'); },
    win: function () {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach(function (f, i) { tone(f, 0.7, 0.16, 'triangle', i * 0.14); });
    },
  };
})(window);
