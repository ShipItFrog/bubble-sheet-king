/* Tuka proctor: from a seed, the answer key and the timed script of what gets read out.
   Neighboring answers always differ, so a row holding its neighbor's answer is a clear
   sign of a shifted sheet. With SKIPS = 1 the proctor skips one question, reads the next
   SKIP_RETURN_AFTER, then comes back to it: the classic way a sheet gets shifted. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TukaProctor = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  var R = typeof module === 'object' && module.exports ? require('./rng.js') : root.TukaRng;

  function schedule(seedStr, cfg) {
    var rng = R.mulberry32(R.hashString(cfg.VERSION + '|' + seedStr)), n = cfg.ROWS, nOpt = cfg.OPTIONS.length;
    var key = [];
    for (var i = 0; i < n; i++) {
      var o;
      do { o = R.randInt(rng, nOpt); } while (i > 0 && cfg.OPTIONS[o] === key[i - 1]);
      key.push(cfg.OPTIONS[o]);
    }

    // Script: calls in order, with at most one skip-and-return (questions are 1-based)
    var script = [], skipQ = null, ret = cfg.SKIP_RETURN_AFTER;
    if (cfg.SKIPS > 0 && n - ret - 1 >= 3) skipQ = 3 + R.randInt(rng, n - ret - 3);
    for (var q = 1; q <= n; q++) {
      if (q === skipQ) { script.push({ type: 'skip', q: q }); continue; }
      script.push({ type: 'call', q: q, ans: key[q - 1] });
      if (skipQ !== null && q === skipQ + ret) script.push({ type: 'return', q: skipQ, ans: key[skipQ - 1] });
    }

    // Timing: answers get faster from FIRST_GAP to LAST_GAP; a skip notice is followed by SKIP_GAP
    var m = script.length, t = cfg.LEAD_IN;
    for (var e = 0; e < m; e++) {
      if (e > 0) {
        var gap = script[e - 1].type === 'skip' ? cfg.SKIP_GAP : cfg.FIRST_GAP + (cfg.LAST_GAP - cfg.FIRST_GAP) * (e - 1) / Math.max(1, m - 2);
        t += gap;
      }
      script[e].t = Math.round(t * 1000) / 1000;
    }
    return { seed: seedStr, key: key, events: script, skipQ: skipQ, end: Math.round((t + cfg.END_GRACE) * 1000) / 1000 };
  }

  // Time each question's answer was announced (call or return), by row index
  function answerTimes(sched) {
    var times = sched.key.map(function () { return null; });
    sched.events.forEach(function (e) { if (e.type !== 'skip') times[e.q - 1] = e.t; });
    return times;
  }

  function lastAnswerTime(sched) {
    var t = 0;
    sched.events.forEach(function (e) { if (e.type !== 'skip' && e.t > t) t = e.t; });
    return t;
  }

  return { schedule: schedule, answerTimes: answerTimes, lastAnswerTime: lastAnswerTime };
});
