'use strict';
var test = require('node:test'), assert = require('node:assert');
var C = require('../src/config.js'), P = require('../src/proctor.js');

test('the same seed gives the same exam', function () {
  assert.deepStrictEqual(P.schedule('abc', C), P.schedule('abc', C));
  assert.notDeepStrictEqual(P.schedule('abc', C).key, P.schedule('abd', C).key);
});

test('every question is answered exactly once, in a strictly timed script', function () {
  for (var s = 0; s < 300; s++) {
    var sc = P.schedule('seed' + s, C), seen = {};
    sc.events.forEach(function (e, i) {
      if (i > 0) assert.ok(e.t > sc.events[i - 1].t);
      if (e.type !== 'skip') {
        assert.ok(!seen[e.q], 'answered twice: ' + e.q);
        seen[e.q] = 1;
        assert.strictEqual(e.ans, sc.key[e.q - 1]);
      }
    });
    assert.strictEqual(Object.keys(seen).length, C.ROWS);
    assert.ok(sc.end > sc.events[sc.events.length - 1].t);
  }
});

test('neighboring answers differ, so a shifted row is never right by accident', function () {
  for (var s = 0; s < 300; s++) {
    var key = P.schedule('n' + s, C).key;
    for (var i = 1; i < key.length; i++) assert.notStrictEqual(key[i], key[i - 1]);
  }
});

test('the skipped question comes back after SKIP_RETURN_AFTER calls, never at the very end', function () {
  var ks = {};
  for (var s = 0; s < 300; s++) {
    var sc = P.schedule('k' + s, C), ev = sc.events;
    var si = ev.findIndex(function (e) { return e.type === 'skip'; });
    var ri = ev.findIndex(function (e) { return e.type === 'return'; });
    assert.ok(si >= 0 && ri > si);
    assert.strictEqual(ev[si].q, sc.skipQ);
    assert.strictEqual(ri - si - 1, C.SKIP_RETURN_AFTER);
    assert.ok(ri < ev.length - 1);
    ks[sc.skipQ] = 1;
  }
  assert.deepStrictEqual(Object.keys(ks).map(Number).sort(function (a, b) { return a - b; }), [3, 4, 5, 6, 7]);
});

test('without skips the proctor reads in order', function () {
  var cfg = Object.assign({}, C, { SKIPS: 0 }), sc = P.schedule('plain', cfg);
  assert.strictEqual(sc.skipQ, null);
  assert.deepStrictEqual(sc.events.map(function (e) { return e.q; }), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});

test('an exam lasts about a minute', function () {
  for (var s = 0; s < 50; s++) {
    var end = P.schedule('len' + s, C).end;
    assert.ok(end >= 55 && end <= 75, 'end ' + end);
  }
});
