/* Tuka sound: everything is synthesized with Web Audio at runtime, no audio files. The proctor's
   voice is the device's own speech synthesis when it has one. Browsers only allow sound after a
   user gesture, so call TukaAudio.unlock() from the first tap, click or key. */
(function (root) {
  'use strict';

  var ctx = null, master = null, muted = false, noise = null, scratchP = null, scratchE = null;

  function unlock() {
    try {
      if (!ctx) {
        var AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : 0.6;
        master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended' || ctx.state === 'interrupted') ctx.resume();
      // a one-sample silent buffer inside the gesture is what finally wakes iOS
      var b = ctx.createBufferSource();
      b.buffer = ctx.createBuffer(1, 1, 22050);
      b.connect(ctx.destination);
      b.start(0);
    } catch (e) { /* no audio on this device */ }
  }

  function ready() { return !!ctx && ctx.state === 'running' && !muted; }

  function setMuted(m) {
    muted = !!m;
    if (master) master.gain.setTargetAtTime(muted ? 0 : 0.6, ctx.currentTime, 0.02);
    if (muted && root.speechSynthesis) { try { root.speechSynthesis.cancel(); } catch (e) { /* ignore */ } }
  }

  function tone(freq, start, dur, type, peak) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, start);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(peak || 0.3, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g);
    g.connect(master);
    o.start(start);
    o.stop(start + dur + 0.05);
    return o;
  }

  function noiseBuffer(seconds) {
    var n = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  // Two looping noise voices, silent until scratch() opens them: graphite (bright) and eraser (dull)
  function ensureScratch() {
    if (scratchP || !ctx) return;
    noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer(2);
    noise.loop = true;
    var bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 3200; bp.Q.value = 0.7;
    var lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 900;
    scratchP = ctx.createGain(); scratchP.gain.value = 0;
    scratchE = ctx.createGain(); scratchE.gain.value = 0;
    noise.connect(bp); bp.connect(scratchP); scratchP.connect(master);
    noise.connect(lp); lp.connect(scratchE); scratchE.connect(master);
    noise.start();
  }

  // Called on every pencil move with its speed (sheet units per second); fades out by itself
  function scratch(tool, speed) {
    if (!ready()) return;
    ensureScratch();
    var t = ctx.currentTime, v = Math.min(0.16, (speed || 0) * 0.0006);
    [[scratchP, tool === 'pencil'], [scratchE, tool === 'eraser']].forEach(function (p) {
      var g = p[0].gain;
      g.cancelScheduledValues(t);
      g.setTargetAtTime(p[1] ? v : 0, t, 0.015);
      g.setTargetAtTime(0, t + 0.07, 0.04);
    });
  }

  // The proctor's attention chime
  function ding() {
    if (!ready()) return;
    var t = ctx.currentTime;
    tone(1046.5, t, 0.25, 'sine', 0.12);
    tone(1568, t + 0.02, 0.2, 'sine', 0.05);
  }

  // School bell: the Westminster Quarters (public domain), played on a synthesized bell
  function bellNote(freq, start) {
    [[1, 0.22], [2, 0.09], [3, 0.05], [4.2, 0.03]].forEach(function (p) { tone(freq * p[0], start, 2.2 / p[0] + 0.4, 'sine', p[1]); });
  }
  function bell(kind) {
    if (!ready()) return;
    var E5 = 659.25, C5 = 523.25, D5 = 587.33, G4 = 392.0;
    var notes = kind === 'end' ? [E5, C5, D5, G4, 0, G4, D5, E5, C5] : [E5, C5, D5, G4];
    var t = ctx.currentTime + 0.05;
    notes.forEach(function (f, i) { if (f) bellNote(f, t + i * 0.55); });
  }

  // The scanner pulling the card through, one row at a time
  function readerRow(ok) {
    if (!ready()) return;
    var t = ctx.currentTime, src = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuffer(0.05);
    hp.type = 'highpass'; hp.frequency.value = 1800;
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    src.connect(hp); hp.connect(g); g.connect(master);
    src.start(t);
    tone(ok ? 140 : 95, t, 0.08, 'triangle', 0.18);
  }

  function result(good) {
    if (!ready()) return;
    var t = ctx.currentTime + 0.1;
    var seq = good ? [523.25, 659.25, 783.99, 1046.5] : [392, 349.23, 311.13];
    seq.forEach(function (f, i) { tone(f, t + i * 0.12, 0.8, good ? 'sine' : 'triangle', 0.16); });
  }

  // --- the proctor's voice
  var voices = [];
  function loadVoices() { try { voices = root.speechSynthesis ? root.speechSynthesis.getVoices() : []; } catch (e) { voices = []; } }
  if (root.speechSynthesis) {
    loadVoices();
    try { root.speechSynthesis.addEventListener('voiceschanged', loadVoices); } catch (e) { /* old browsers */ }
  }
  function pickVoice(lang) {
    var want = lang === 'zh' ? ['zh-TW', 'zh-HK', 'zh-CN', 'zh'] : ['en-US', 'en-GB', 'en'];
    for (var i = 0; i < want.length; i++) {
      for (var j = 0; j < voices.length; j++) {
        var vl = (voices[j].lang || '').replace('_', '-');
        if (vl === want[i] || vl.indexOf(want[i] + '-') === 0 || (want[i].length === 2 && vl.indexOf(want[i]) === 0)) return voices[j];
      }
    }
    return null;
  }
  function hasVoice(lang) { return !!root.speechSynthesis && !!pickVoice(lang); }

  function speak(text, lang) {
    if (muted || !root.speechSynthesis || !root.SpeechSynthesisUtterance) return;
    try {
      var u = new root.SpeechSynthesisUtterance(text), v = pickVoice(lang);
      u.lang = lang === 'zh' ? 'zh-TW' : 'en-US';
      if (v) u.voice = v;
      u.rate = lang === 'zh' ? 1.0 : 1.05;
      root.speechSynthesis.cancel(); // never queue behind an older line
      root.speechSynthesis.speak(u);
    } catch (e) { /* the text on screen is enough */ }
  }

  root.TukaAudio = {
    unlock: unlock, setMuted: setMuted, isMuted: function () { return muted; },
    scratch: scratch, ding: ding, bell: bell, readerRow: readerRow, result: result,
    speak: speak, hasVoice: hasVoice,
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
