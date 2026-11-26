/* Tuka optical mark reader. Pure functions over the ink grids:
   - read: what the machine sees in each row (one mark, none, or a double mark)
   - grade: compares that with the proctor's answers and scores neatness
   - detectShift: finds runs of rows that hold the neighbor's answer (the SHIFT trap) */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TukaReader = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  var Ink = typeof module === 'object' && module.exports ? require('./ink.js') : root.TukaInk;

  function read(ink) {
    var cfg = ink.cfg, rows = [];
    for (var r = 0; r < cfg.ROWS; r++) {
      var strengths = [], marked = [], faint = [];
      for (var o = 0; o < cfg.OPTIONS.length; o++) {
        var v = Ink.strength(ink, Ink.slotIndex(cfg, r, o));
        strengths.push(v);
        if (v >= cfg.T_MARK) marked.push(o);
        else if (v >= cfg.T_FAINT) faint.push(o);
      }
      var status = marked.length === 1 ? 'ok' : marked.length === 0 ? 'blank' : 'double';
      rows.push({ strengths: strengths, marked: marked, faint: faint, status: status, read: status === 'ok' ? cfg.OPTIONS[marked[0]] : null });
    }
    return rows;
  }

  // Everything in the row that is not the answer's box: ink clearly outside every box,
  // plus a share of the ink left inside the other boxes (eraser ghosts included)
  function rowMess(ink, r, ai) {
    var cfg = ink.cfg, m = 0;
    for (var o = 0; o < cfg.OPTIONS.length; o++) {
      var si = Ink.slotIndex(cfg, r, o);
      m += Ink.spill(ink, si);
      if (o !== ai) m += cfg.MESS_OTHER * Ink.strength(ink, si);
    }
    return m;
  }

  // dir +1: the row holds the next question's answer (marked too early);
  // dir -1: it holds the previous one's. Returns the longest run of at least runLen rows.
  function detectShift(reads, key, runLen) {
    var best = null, n = key.length;
    for (var dir = -1; dir <= 1; dir += 2) {
      var start = -1, count = 0, last = -1;
      for (var i = 0; i <= n; i++) {
        var j = i + dir, state = 'miss';
        if (i < n && j >= 0 && j < n && reads[i] !== null) {
          if (reads[i] === key[j] && reads[i] !== key[i]) state = 'hit';
          else if (key[j] === key[i] && reads[i] === key[i]) state = 'neutral';
        }
        if (state === 'hit') { if (start < 0) start = i; count++; last = i; continue; }
        if (state === 'neutral' && start >= 0) continue;
        if (start >= 0 && count >= runLen && (!best || count > best.rows)) best = { from: start + 1, to: last + 1, dir: dir, rows: count };
        start = -1; count = 0; last = -1;
      }
    }
    return best;
  }

  function grade(ink, key) {
    var cfg = ink.cfg, rows = read(ink), out = [];
    var correct = 0, neatSum = 0, messSum = 0, doubles = 0, faints = 0, blanks = 0, erasedRead = 0;
    for (var r = 0; r < cfg.ROWS; r++) {
      var row = rows[r], ans = key[r], ai = cfg.OPTIONS.indexOf(ans);
      var ok = row.status === 'ok' && row.read === ans;
      var mess = rowMess(ink, r, ai);
      var fill = Math.min(1, row.strengths[ai] / cfg.FULL_FILL);
      var neat = ok ? fill * (1 - Math.min(1, mess / cfg.SPILL_FULL)) : 0;
      var ghost = row.marked.some(function (o) { return o !== ai && ink.slots[Ink.slotIndex(cfg, r, o)].erased; });
      var faint = row.status === 'blank' && row.faint.length > 0;
      if (ok) correct++;
      if (row.status === 'double') doubles++;
      if (row.status === 'blank') blanks++;
      if (faint) faints++;
      if (ghost) erasedRead++;
      neatSum += neat;
      messSum += mess;
      out.push({ q: r + 1, answer: ans, read: row.read, status: row.status, correct: ok, faint: faint, ghost: ghost, neat: neat, mess: mess, strengths: row.strengths });
    }
    return {
      rows: out, correct: correct, total: cfg.ROWS, neatness: Math.round(100 * neatSum / cfg.ROWS),
      doubles: doubles, faints: faints, blanks: blanks, erasedRead: erasedRead, messAvg: messSum / cfg.ROWS,
      shift: detectShift(out.map(function (x) { return x.read; }), key, cfg.SHIFT_RUN),
    };
  }

  return { read: read, grade: grade, rowMess: rowMess, detectShift: detectShift };
});
