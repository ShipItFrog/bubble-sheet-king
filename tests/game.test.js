'use strict';
var test = require('node:test'), assert = require('node:assert');
var C = require('../src/config.js'), Game = require('../src/game.js'), Ink = require('../src/ink.js'), R = require('../src/rng.js');
var B = require('./bots.js');

// Runs one exam. onAnswer(game, event, state) is called when the proctor announces an answer;
// state.sequence counts answers heard so far. The bot "takes" fillTime seconds per mark.
function run(seed, onAnswer, opt) {
  opt = opt || {};
  var g = Game.create(seed, opt.cfg || C), state = { sequence: 0 };
  Game.start(g);
  while (g.phase === 'exam') {
    var evs = Game.tick(g, 0.25);
    evs.forEach(function (e) {
      if (e.type === 'call' || e.type === 'return') {
        Game.tick(g, opt.fillTime || 0.5);
        if (g.phase === 'exam') onAnswer(g, e, state);
        state.sequence++;
      }
    });
    if (opt.submitEarly && Game.canSubmit(g)) Game.submit(g);
  }
  return Game.result(g);
}

// Fills through Game.draw so the game records when each mark was made
function fillWith(g, row, letter, o) {
  B.boxStrokes(C, row, C.OPTIONS.indexOf(letter), o).forEach(function (s) { Game.draw(g, s[0], s[1], s[2], s[3]); });
}

test('a perfect examinee gets every answer, near-full neatness and the top title', function () {
  for (var s = 0; s < 200; s++) {
    var res = run('perfect' + s, function (g, e) { fillWith(g, e.q - 1, e.ans); });
    assert.strictEqual(res.correct, 10, 'seed ' + s);
    assert.ok(res.neatness >= 95, 'seed ' + s + ' neatness ' + res.neatness);
    assert.ok(res.title.id === 'sweetheart', 'seed ' + s + ' title ' + res.title.id);
  }
});

test('an examinee who ignores question numbers gets caught by the skip (SHIFT)', function () {
  var caught = 0;
  for (var s = 0; s < 100; s++) {
    var res = run('shift' + s, function (g, e, st) { fillWith(g, st.sequence, e.ans); });
    if (res.shift) caught++;
    assert.ok(res.correct <= 8, 'seed ' + s + ' should lose at least two rows');
  }
  assert.strictEqual(caught, 100);
  var one = run('shift0', function (g, e, st) { fillWith(g, st.sequence, e.ans); });
  assert.strictEqual(one.title.id, 'shift');
});

test('half-filled boxes are read as too faint', function () {
  var res = run('lazy', function (g, e) { fillWith(g, e.q - 1, e.ans, { part: 0.5 }); });
  assert.strictEqual(res.correct, 0);
  assert.strictEqual(res.faints, 10);
  assert.strictEqual(res.title.id, 'faint');
});

test('a scribbler loses neatness, a sleeper leaves blanks', function () {
  var rng = R.mulberry32(5);
  var messy = run('messy', function (g, e) {
    var r = Ink.slotRect(C, e.q - 1, C.OPTIONS.indexOf(e.ans)), px = r.x + r.w / 2, py = r.y + r.h / 2;
    for (var i = 0; i < 16; i++) {
      var nx = r.x - 10 + rng() * (r.w + 20), ny = r.y - 6 + rng() * (r.h + 12);
      Game.draw(g, px, py, nx, ny); px = nx; py = ny;
    }
  });
  assert.ok(messy.neatness < 50, 'neatness ' + messy.neatness);
  var sleeper = run('sleep', function (g, e, st) { if (st.sequence < 7) fillWith(g, e.q - 1, e.ans); });
  assert.strictEqual(sleeper.blanks, 3);
  assert.strictEqual(sleeper.title.id, 'asleep');
});

test('nothing can be drawn before the start or after the bell, and early hand-in waits for the last answer', function () {
  var g = Game.create('lock', C);
  assert.deepStrictEqual(Game.draw(g, 100, 20, 120, 20), []);
  Game.start(g);
  assert.strictEqual(Game.canSubmit(g), false);
  while (g.t < g.lastAnswer) Game.tick(g, 0.5);
  assert.strictEqual(Game.submit(g), true);
  assert.strictEqual(g.phase, 'done');
  assert.deepStrictEqual(Game.draw(g, 100, 20, 120, 20), []);
});

test('marking time counts from the announcement of each answer', function () {
  var res = run('lat', function (g, e) { fillWith(g, e.q - 1, e.ans); }, { fillTime: 1.0 });
  assert.ok(res.avgLatency >= 1.0 && res.avgLatency < 1.3, 'latency ' + res.avgLatency);
});
