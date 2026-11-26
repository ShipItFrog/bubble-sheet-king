'use strict';
var test = require('node:test'), assert = require('node:assert');
var C = require('../src/config.js'), Ink = require('../src/ink.js'), Reader = require('../src/reader.js'), R = require('../src/rng.js');
var B = require('./bots.js');

function si(row, opt) { return Ink.slotIndex(C, row, opt); }

test('a carefully filled box reads as that option, with no spill', function () {
  var ink = Ink.create(C);
  B.fillBox(ink, 2, 1);
  var row = Reader.read(ink)[2];
  assert.strictEqual(row.status, 'ok');
  assert.strictEqual(row.read, 'B');
  assert.ok(Ink.strength(ink, si(2, 1)) >= 0.95);
  assert.strictEqual(Ink.spill(ink, si(2, 1)), 0);
});

test('half a box is too faint to read', function () {
  var ink = Ink.create(C);
  B.fillBox(ink, 0, 3, { part: 0.5 });
  var row = Reader.read(ink)[0];
  assert.strictEqual(row.status, 'blank');
  assert.deepStrictEqual(row.faint, [3]);
});

test('two filled boxes in one row are a double mark', function () {
  var ink = Ink.create(C);
  B.fillBox(ink, 5, 0);
  B.fillBox(ink, 5, 2);
  var row = Reader.read(ink)[5];
  assert.strictEqual(row.status, 'double');
  assert.strictEqual(row.read, null);
});

test('erasing never goes below the residue of the darkest the box has been', function () {
  var ink = Ink.create(C);
  B.fillBox(ink, 1, 1);
  B.fillBox(ink, 1, 1, { tool: 'eraser', margin: 0 });
  B.fillBox(ink, 1, 1, { tool: 'eraser', margin: 0 });
  var s = ink.slots[si(1, 1)];
  for (var k = 0; k < s.dark.length; k++) assert.ok(s.dark[k] >= s.peak[k] * C.RESIDUE - 1e-6);
  assert.ok(s.erased);
  var row = Reader.read(ink)[1];
  assert.strictEqual(row.status, 'blank', 'a fully erased box is not read');
  assert.deepStrictEqual(row.faint, [1], 'but its ghost is still visible to the reader');
});

test('a box erased only at one end still reads, and counts as an eraser ghost', function () {
  var ink = Ink.create(C);
  B.fillBox(ink, 4, 0); // first answer A
  var box = Ink.markBox(C, 4, 0);
  Ink.stroke(ink, box.cx - box.a, box.cy, box.cx - box.a + 8, box.cy, 'eraser'); // half-hearted erase
  B.fillBox(ink, 4, 2); // then C
  var g = Reader.grade(ink, ['A', 'B', 'C', 'D', 'C', 'A', 'B', 'C', 'D', 'A']);
  assert.strictEqual(g.rows[4].status, 'double');
  assert.ok(g.rows[4].ghost);
  assert.strictEqual(g.erasedRead, 1);
});

test('a stroke that leaves its box lands in the neighbor box', function () {
  var ink = Ink.create(C);
  var a = Ink.markBox(C, 3, 1), b = Ink.markBox(C, 3, 2);
  Ink.stroke(ink, a.cx, a.cy, b.cx, b.cy, 'pencil');
  assert.ok(Ink.strength(ink, si(3, 2)) > 0);
  assert.ok(Ink.spill(ink, si(3, 1)) > 0 || Ink.spill(ink, si(3, 2)) > 0);
});

test('more pencil never makes a box lighter', function () {
  var rng = R.mulberry32(11), ink = Ink.create(C), box = Ink.markBox(C, 6, 3), prev = 0;
  for (var i = 0; i < 300; i++) {
    var x = box.cx + (rng() * 2 - 1) * box.a, y = box.cy + (rng() * 2 - 1) * box.b;
    Ink.stamp(ink, x, y, 'pencil');
    var s = Ink.strength(ink, si(6, 3));
    assert.ok(s >= prev - 1e-9);
    prev = s;
  }
});

test('a perfect sheet scores every row with near-full neatness', function () {
  var ink = Ink.create(C), key = ['B', 'D', 'A', 'C', 'B', 'A', 'D', 'C', 'A', 'B'];
  key.forEach(function (k, r) { B.fillBox(ink, r, C.OPTIONS.indexOf(k)); });
  var g = Reader.grade(ink, key);
  assert.strictEqual(g.correct, 10);
  assert.ok(g.neatness >= 95, 'neatness ' + g.neatness);
  assert.strictEqual(g.shift, null);
});

test('shift detection finds rows holding the next answer, and only those', function () {
  var key = ['A', 'B', 'C', 'D', 'A', 'B', 'C', 'D', 'A', 'B'];
  var reads = key.slice();
  reads[3] = key[4]; reads[4] = key[5]; // rows 4 and 5 hold the next answer
  assert.deepStrictEqual(Reader.detectShift(reads, key, 2), { from: 4, to: 5, dir: 1, rows: 2 });
  reads = key.slice();
  reads[6] = key[5]; reads[7] = key[6]; reads[8] = key[7]; // three rows hold the previous answer
  assert.deepStrictEqual(Reader.detectShift(reads, key, 2), { from: 7, to: 9, dir: -1, rows: 3 });
  assert.strictEqual(Reader.detectShift(key.slice(), key, 2), null);
  reads = key.slice(); reads[2] = key[3];
  assert.strictEqual(Reader.detectShift(reads, key, 2), null, 'one wrong row is not a shift');
});
