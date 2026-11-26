/* Tuka page wiring: menu, the exam clock, pencil input, the scanner animation and results.
   Debug params (with ?debug=1): seed=S fixed exam, auto=N fill the first N answers perfectly,
   shiftbot=1 fill in the order heard (falls into the SHIFT trap), at=T jump the clock to T
   seconds, end=1 jump to the end, still=1 skip animations, panel=0 hide the debug line. */
(function (root) {
  'use strict';
  var C = root.TukaConfig, Game = root.TukaGame, T = root.TukaStrings, Store = root.TukaStore;
  var A = root.TukaAudio, View = root.TukaRender, Share = root.TukaShare, Bot = root.TukaBot;

  var params = new URLSearchParams(location.search), DEBUG = params.get('debug') === '1';
  var STILL = DEBUG && params.get('still') === '1';
  var store = Store.create(), data = store.load();
  var $ = function (id) { return document.getElementById(id); };

  var app = { lang: pickLang(), g: null, view: null, last: 0, paused: false, phase: 'menu', heard: [], say: '', pointers: {}, reading: null, result: null, heardCount: 0, image: null };

  function pickLang() {
    var p = params.get('lang');
    if (p === 'zh' || p === 'en') return p;
    if (data.settings.lang === 'zh' || data.settings.lang === 'en') return data.settings.lang;
    var n = (navigator.languages && navigator.languages[0]) || navigator.language || '';
    return /^zh/i.test(n) ? 'zh' : 'en';
  }
  function S() { return T[app.lang]; }
  function persist(change) { data = store.load(); change(data); store.save(data); }

  // ---------------------------------------------------------------- exam lifecycle
  function newExam() {
    var seed = DEBUG && params.get('seed') ? params.get('seed') : String(Math.floor(Math.random() * 1e9));
    app.g = Game.create(seed, C);
    app.phase = 'menu';
    app.heard = [];
    app.heardCount = 0;
    app.reading = null;
    app.result = null;
    app.image = null;
    app.say = S().ready;
    setTool('pencil');
    renderAll();
  }

  function startExam() {
    A.unlock();
    A.speak(S().sayStart, app.lang); // inside the tap: this is what lets iOS speak later
    A.bell('start');
    Game.start(app.g);
    app.phase = 'exam';
    app.last = performance.now();
    hideModal();
    renderAll();
  }

  function onScript(e) {
    var s = S();
    if (e.type === 'end') { endExam(); return; }
    if (e.type === 'call') { app.say = s.call(e.q, e.ans); A.speak(s.sayCall(e.q, e.ans), app.lang); }
    else if (e.type === 'skip') { app.say = s.skip(e.q); A.speak(s.saySkip(e.q), app.lang); }
    else if (e.type === 'return') { app.say = s.ret(e.q, e.ans); A.speak(s.sayRet(e.q, e.ans), app.lang); }
    app.heard.push(e);
    A.ding();
    if (e.type !== 'skip') {
      if (DEBUG) debugAutoFill(e, app.heardCount);
      app.heardCount++;
    }
    renderHud();
  }

  function endExam() {
    app.pointers = {};
    A.scratch(null, 0);
    A.bell('end');
    A.speak(S().sayPenDown, app.lang);
    app.phase = 'reading';
    app.say = S().penDown;
    app.result = Game.result(app.g);
    recordStats(app.result);
    app.reading = { t0: performance.now() + (STILL ? -1e6 : 1300), shown: 0 };
    renderAll();
    if (STILL) finishReading();
  }

  function submitEarly() { if (Game.submit(app.g)) endExam(); }

  function recordStats(r) {
    persist(function (d) {
      var st = d.stats;
      st.played++;
      st.best = Math.max(st.best || 0, r.correct);
      st.bestNeat = Math.max(st.bestNeat || 0, r.correct === r.total ? r.neatness : 0);
      st.titles = st.titles || {};
      st.titles[r.title.id] = (st.titles[r.title.id] || 0) + 1;
    });
  }

  // The scanner pulls the card through: one row every 150 ms, then the results
  function stepReading(now) {
    var rd = app.reading;
    if (!rd || rd.done || now < rd.t0) return;
    var shown = Math.min(C.ROWS, Math.floor((now - rd.t0) / 150) + 1);
    while (rd.shown < shown) { A.readerRow(app.result.rows[rd.shown].correct); rd.shown++; }
    if (rd.shown >= C.ROWS && now - rd.t0 > C.ROWS * 150 + 500) finishReading();
  }

  function finishReading() {
    if (app.reading.done) return;
    app.reading.shown = C.ROWS;
    app.reading.done = true;
    app.phase = 'result';
    A.result(app.result.correct >= 8);
    showResult();
    renderHud();
  }

  // ---------------------------------------------------------------- frame loop
  function overlay(now) {
    if (app.phase === 'exam' || app.phase === 'menu') return null;
    var rd = app.reading, ov = { marks: [] };
    if (!rd) return ov;
    if (now < rd.t0 && !rd.done) { ov.banner = S().penDown; return ov; }
    for (var r = 0; r < rd.shown; r++) ov.marks.push({ row: r, kind: Share.stampKind(app.result.rows[r]) });
    if (!rd.done) ov.scanY = Math.min(rd.shown, C.ROWS) * C.SLOT_H;
    return ov;
  }

  function frame(now) {
    if (app.phase === 'exam' && !app.paused) {
      var dt = Math.min(0.25, Math.max(0, (now - app.last) / 1000));
      var evs = Game.tick(app.g, dt);
      for (var i = 0; i < evs.length; i++) onScript(evs[i]);
      renderTimer();
    }
    app.last = now;
    if (app.phase === 'reading') stepReading(now);
    View.draw(app.view, app.g.ink, overlay(now));
    root.requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------- pencil input
  function setTool(t) {
    if (app.g) app.g.tool = t;
    $('btn-pencil').classList.toggle('on', t === 'pencil');
    $('btn-eraser').classList.toggle('on', t === 'eraser');
    $('btn-pencil').setAttribute('aria-pressed', String(t === 'pencil'));
    $('btn-eraser').setAttribute('aria-pressed', String(t === 'eraser'));
  }

  function setupInput() {
    var cv = $('sheet');
    cv.addEventListener('pointerdown', function (e) {
      if (e.button > 0) return;
      A.unlock();
      if (app.phase !== 'exam') return;
      e.preventDefault();
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* not capturable */ }
      var p = View.toSheet(app.view, e.clientX, e.clientY);
      app.pointers[e.pointerId] = { x: p.x, y: p.y, t: performance.now() };
      Game.draw(app.g, p.x, p.y, p.x, p.y);
    });
    cv.addEventListener('pointermove', function (e) {
      var st = app.pointers[e.pointerId];
      if (!st || app.phase !== 'exam') return;
      e.preventDefault();
      var list = (e.getCoalescedEvents && e.getCoalescedEvents()) || [];
      if (!list.length) list = [e];
      var dist = 0;
      for (var i = 0; i < list.length; i++) {
        var p = View.toSheet(app.view, list[i].clientX, list[i].clientY);
        Game.draw(app.g, st.x, st.y, p.x, p.y);
        dist += Math.hypot(p.x - st.x, p.y - st.y);
        st.x = p.x; st.y = p.y;
      }
      var now = performance.now();
      A.scratch(app.g.tool, dist / Math.max(0.008, (now - st.t) / 1000));
      st.t = now;
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) {
      cv.addEventListener(n, function (e) { delete app.pointers[e.pointerId]; });
    });
    // no pinch-zoom or page scroll while drawing (iOS ignores touch-action in some cases)
    $('stage').addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });
    document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
    document.addEventListener('keydown', function (e) {
      A.unlock();
      if (e.key === 'e' || e.key === 'E') setTool('eraser');
      else if (e.key === 'p' || e.key === 'P') setTool('pencil');
    });
    ['pointerup', 'touchend', 'click', 'keydown'].forEach(function (n) { document.addEventListener(n, A.unlock, true); });
  }

  // ---------------------------------------------------------------- HUD and modals
  function renderTimer() {
    var g = app.g, f = app.phase === 'exam' ? Math.min(1, g.t / g.sched.end) : app.phase === 'menu' ? 0 : 1;
    $('timefill').style.width = (f * 100).toFixed(1) + '%';
    $('btn-submit').disabled = !(app.phase === 'exam' && Game.canSubmit(g));
  }

  function renderHud() {
    var s = S();
    document.documentElement.lang = s.htmlLang;
    document.title = s.name;
    $('hud-name').textContent = s.name;
    // A long name (English) would squeeze the time bar on 360-390px phones, so it gets its own row.
    $('hud').classList.toggle('wrap', s.name.length > 8);
    $('hud-count').textContent = app.heardCount + '/' + C.ROWS;
    $('say').textContent = app.say;
    var h = $('heard');
    h.textContent = '';
    app.heard.forEach(function (e) {
      var sp = document.createElement('span');
      sp.textContent = e.type === 'skip' ? e.q + '→' : e.q + e.ans;
      if (e.type === 'skip') sp.className = 'skip';
      h.appendChild(sp);
    });
    $('btn-pencil').textContent = s.pencil;
    $('btn-eraser').textContent = s.eraser;
    $('btn-submit').textContent = s.submit;
    $('btn-lang').textContent = s.langButton;
    $('btn-sound').textContent = A.isMuted() ? '🔇' : '🔊';
    $('btn-sound').setAttribute('aria-label', A.isMuted() ? s.soundOff : s.soundOn);
    renderTimer();
  }

  function renderAll() {
    renderHud();
    if (app.phase === 'menu') showMenu();
    else if (app.phase === 'result') showResult();
  }

  function showModal(html, onBind) {
    $('modal-card').innerHTML = html;
    $('modal').hidden = false;
    if (onBind) onBind();
  }
  function hideModal() { $('modal').hidden = true; }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function showMenu() {
    var s = S(), st = data.stats;
    var html = '<h1>' + esc(s.name) + '</h1><p>' + esc(s.tagline) + '</p><ol>' +
      s.rules.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ol>' +
      (st.played ? '<p class="muted">' + esc(s.stats(st)) + '</p>' : '') +
      '<div class="stack"><button class="primary" id="m-start">' + esc(s.start) + '</button>' +
      '<button id="m-lang">' + (app.lang === 'zh' ? 'English' : '中文') + '</button></div>';
    showModal(html, function () {
      $('m-start').onclick = startExam;
      $('m-lang').onclick = toggleLang;
    });
  }

  function statusText(row, s) {
    if (row.correct) return s.status.ok;
    if (row.status === 'double') return s.status.double + (row.ghost ? '(' + s.status.ghost + ')' : '');
    if (row.status === 'blank') return row.faint ? s.status.faint : s.status.blank;
    return s.status.wrong + ' ' + s.readAs(row.read);
  }

  function showResult() {
    var s = S(), r = app.result, title = app.lang === 'zh' ? r.title.zh : r.title.en;
    if (!app.image) app.image = Share.image(r, app.view, app.g.ink, s, app.lang, C.URL).toDataURL('image/png');
    var report = r.rows.map(function (row) {
      return '<span class="' + (row.correct ? 'ok' : 'bad') + '">' + row.q + '. ' + row.answer + ' ' + esc(statusText(row, s)) + '</span>';
    }).join('');
    var html = '<p class="muted">' + esc(s.titleLabel) + '</p><h2><span class="title-badge">' + esc(title) + '</span></h2>' +
      '<p class="score">' + esc(s.scoreLine(r)) + '</p>' +
      (r.shift ? '<p class="shift">' + esc(s.shiftNote(r.shift)) + '</p>' : '') +
      '<div class="stack"><button class="primary" id="r-again">' + esc(s.again) + '</button>' +
      (navigator.share ? '<button id="r-share">' + esc(s.share) + '</button>' : '') +
      '<button id="r-copy">' + esc(s.copy) + '</button></div>' +
      '<h3>' + esc(s.reportTitle) + '</h3><div class="report">' + report + '</div>' +
      '<img class="result-img" alt="" src="' + app.image + '"><p class="muted">' + esc(s.saveHint) + '</p>';
    showModal(html, function () {
      $('r-again').onclick = function () { newExam(); };
      $('r-copy').onclick = function () { copyText(s.shareText(r, C.URL), $('r-copy'), s); };
      if ($('r-share')) $('r-share').onclick = function () { shareResult(r, s); };
    });
  }

  function copyText(text, btn, s) {
    function done() { btn.textContent = s.copied; }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done, fallback); return; }
    } catch (e) { /* fall through */ }
    fallback();
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { /* nothing more to try */ }
      document.body.removeChild(ta);
    }
  }

  function shareResult(r, s) {
    var text = s.shareText(r, C.URL);
    fetch(app.image).then(function (res) { return res.blob(); }).then(function (blob) {
      var file = new File([blob], 'bubble-sheet-king.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file], text: text });
      return navigator.share({ text: text });
    }).catch(function () { copyText(text, $('r-copy'), s); });
  }

  function toggleLang() {
    app.lang = app.lang === 'zh' ? 'en' : 'zh';
    persist(function (d) { d.settings.lang = app.lang; });
    if (app.phase === 'menu') app.say = S().ready;
    app.image = null;
    renderAll();
  }

  function toggleSound() {
    A.setMuted(!A.isMuted());
    persist(function (d) { d.settings.sound = !A.isMuted(); });
    renderHud();
  }

  // ---------------------------------------------------------------- debug helpers
  function debugAutoFill(e, index) {
    var n = +params.get('auto') || 0, shiftbot = params.get('shiftbot') === '1';
    if (!n && !shiftbot) return;
    if (!shiftbot && index >= n) return;
    var row = shiftbot ? index : e.q - 1;
    Bot.boxStrokes(C, row, C.OPTIONS.indexOf(e.ans)).forEach(function (sg) { Game.draw(app.g, sg[0], sg[1], sg[2], sg[3]); });
  }

  function debugJump() {
    var at = params.get('end') === '1' ? app.g.sched.end + 0.01 : +params.get('at') || 0;
    if (!at) return;
    startExam();
    while (app.phase === 'exam' && app.g.t < at) {
      var evs = Game.tick(app.g, Math.min(0.1, at - app.g.t + 1e-6));
      for (var i = 0; i < evs.length; i++) onScript(evs[i]);
    }
    renderTimer();
  }

  function debugPanel() {
    if (!DEBUG || params.get('panel') === '0') return;
    var el = $('debug');
    el.hidden = false;
    el.textContent = 'seed=' + app.g.seed + ' key=' + app.g.sched.key.join('') + ' skip=' + app.g.sched.skipQ + ' end=' + app.g.sched.end;
  }

  // ---------------------------------------------------------------- start
  A.setMuted(!data.settings.sound);
  setupInput();
  $('btn-pencil').onclick = function () { setTool('pencil'); };
  $('btn-eraser').onclick = function () { setTool('eraser'); };
  $('btn-submit').onclick = submitEarly;
  $('btn-lang').onclick = toggleLang;
  $('btn-sound').onclick = toggleSound;
  app.view = View.create($('sheet'), C);
  newExam();
  View.resize(app.view);
  if (root.ResizeObserver) new root.ResizeObserver(function () { View.resize(app.view); }).observe($('stage'));
  else root.addEventListener('resize', function () { View.resize(app.view); });
  document.addEventListener('visibilitychange', function () {
    app.paused = document.hidden;
    if (document.hidden) A.scratch(null, 0);
    app.last = performance.now();
  });
  if (DEBUG) { debugJump(); debugPanel(); }
  root.TukaApp = { app: app, startExam: startExam };
  root.requestAnimationFrame(frame);
})(typeof globalThis !== 'undefined' ? globalThis : this);
