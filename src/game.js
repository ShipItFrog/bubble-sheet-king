/* Tuka exam state machine. The clock is passed in (tick), so tests and the bots can run an
   exam without real time. Phases: ready -> exam -> done. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TukaGame = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  var node = typeof module === 'object' && module.exports;
  var Ink = node ? require('./ink.js') : root.TukaInk;
  var P = node ? require('./proctor.js') : root.TukaProctor;
  var Reader = node ? require('./reader.js') : root.TukaReader;
  var Titles = node ? require('./titles.js') : root.TukaTitles;

  function create(seedStr, cfg) {
    var sched = P.schedule(seedStr, cfg);
    return {
      cfg: cfg, seed: seedStr, sched: sched, ink: Ink.create(cfg), phase: 'ready', t: 0, fired: 0,
      tool: 'pencil', answerAt: P.answerTimes(sched), lastAnswer: P.lastAnswerTime(sched),
      markedAt: sched.key.map(function () { return null; }),
    };
  }

  function start(g) { g.phase = 'exam'; g.t = 0; g.fired = 0; }

  // Advances the clock; returns the script events that happened, plus { type: 'end' } at the bell
  function tick(g, dt) {
    if (g.phase !== 'exam') return [];
    g.t += dt;
    var out = [], ev = g.sched.events;
    while (g.fired < ev.length && ev[g.fired].t <= g.t) out.push(ev[g.fired++]);
    if (g.t >= g.sched.end) { g.phase = 'done'; out.push({ type: 'end', t: g.sched.end }); }
    return out;
  }

  function canSubmit(g) { return g.phase === 'exam' && g.t >= g.lastAnswer; }

  function submit(g) {
    if (!canSubmit(g)) return false;
    g.phase = 'done';
    return true;
  }

  // A pencil or eraser segment in sheet units. Records when each answer's box first reads as a mark.
  function draw(g, x0, y0, x1, y1) {
    if (g.phase !== 'exam') return [];
    var touched = Ink.stroke(g.ink, x0, y0, x1, y1, g.tool), cfg = g.cfg, nOpt = cfg.OPTIONS.length;
    for (var i = 0; i < touched.length; i++) {
      var si = touched[i], row = Math.floor(si / nOpt), opt = si % nOpt;
      if (g.markedAt[row] !== null || g.answerAt[row] === null || g.t < g.answerAt[row]) continue;
      if (cfg.OPTIONS[opt] === g.sched.key[row] && Ink.strength(g.ink, si) >= cfg.T_MARK) g.markedAt[row] = g.t;
    }
    return touched;
  }

  function avgLatency(g) {
    var sum = 0, n = 0;
    for (var r = 0; r < g.markedAt.length; r++) {
      if (g.markedAt[r] === null) continue;
      sum += g.markedAt[r] - g.answerAt[r];
      n++;
    }
    return n ? sum / n : null;
  }

  function result(g) {
    var gr = Reader.grade(g.ink, g.sched.key), extra = { avgLatency: avgLatency(g) };
    gr.avgLatency = extra.avgLatency;
    gr.title = Titles.pick(gr, extra, g.cfg);
    return gr;
  }

  return { create: create, start: start, tick: tick, canSubmit: canSubmit, submit: submit, draw: draw, avgLatency: avgLatency, result: result };
});
