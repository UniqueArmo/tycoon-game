'use strict';
/* Erzhammer – kleine synthetische Soundeffekte (WebAudio, keine Dateien) */
(function () {
  var G = window.G;
  var ctx = null, master = null, enabled = true, noiseBuf = null;
  var last = {};
  var GAPS = { thud: 0.07, clank: 0.12, pick: 0.05, drop: 0.05, coin: 0.06, pay: 0.07 };

  function ensure() {
    if (!ctx) {
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.45;
        master.connect(ctx.destination);
        var len = Math.floor(ctx.sampleRate * 0.4);
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        var d = noiseBuf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      } catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e2) { /* egal */ } }
  }

  function tone(f0, f1, dur, type, vol, delay) {
    var t = ctx.currentTime + (delay || 0);
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(dur, vol, cutoff) {
    var t = ctx.currentTime;
    var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf;
    f.type = 'lowpass'; f.frequency.value = cutoff;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t); s.stop(t + dur + 0.02);
  }

  function play(name) {
    if (!enabled || !ctx || ctx.state !== 'running' || (G.rt && G.rt.silent)) return;
    var now = ctx.currentTime, gap = GAPS[name] || 0;
    if (last[name] && now - last[name] < gap) return;
    last[name] = now;
    switch (name) {
      case 'thud': noise(0.14, 0.55, 700); tone(120, 50, 0.14, 'sine', 0.5); break;
      case 'clank': tone(520, 300, 0.06, 'square', 0.05); break;
      case 'pick': tone(520 + Math.random() * 120, 760, 0.05, 'triangle', 0.16); break;
      case 'drop': tone(360, 240, 0.06, 'triangle', 0.16); break;
      case 'ding': tone(880, 880, 0.12, 'sine', 0.25); tone(1320, 1320, 0.18, 'sine', 0.2, 0.08); break;
      case 'coin': tone(1050, 1400, 0.07, 'square', 0.07); break;
      case 'pay': tone(700, 500, 0.05, 'square', 0.06); break;
      case 'cash': tone(660, 660, 0.09, 'triangle', 0.25); tone(880, 880, 0.09, 'triangle', 0.25, 0.09); tone(1320, 1320, 0.22, 'triangle', 0.25, 0.18); break;
      case 'build': tone(392, 392, 0.1, 'triangle', 0.28); tone(523, 523, 0.1, 'triangle', 0.28, 0.1); tone(659, 659, 0.1, 'triangle', 0.28, 0.2); tone(784, 784, 0.28, 'triangle', 0.28, 0.3); break;
      case 'buy': tone(520, 780, 0.1, 'triangle', 0.28); tone(780, 1040, 0.14, 'triangle', 0.24, 0.09); break;
      case 'fail': tone(220, 110, 0.3, 'sawtooth', 0.18); noise(0.3, 0.3, 500); break;
      case 'deny': tone(180, 150, 0.1, 'square', 0.08); break;
      case 'truck': noise(0.5, 0.18, 260); tone(80, 60, 0.5, 'sawtooth', 0.08); break;
      case 'angry': tone(300, 200, 0.12, 'square', 0.08); tone(300, 200, 0.12, 'square', 0.08, 0.16); break;
      case 'tap': tone(600, 700, 0.04, 'triangle', 0.12); break;
    }
  }

  G.audio = {
    unlock: ensure,
    play: play,
    setEnabled: function (v) { enabled = !!v; }
  };
})();
