/* Test helpers: the scripted pencil from src/bot.js, drawn straight into an ink sheet. */
'use strict';
var Ink = require('../src/ink.js'), Bot = require('../src/bot.js');

function fillBox(ink, row, opt, o) {
  var tool = (o && o.tool) || 'pencil';
  Bot.boxStrokes(ink.cfg, row, opt, o).forEach(function (s) { Ink.stroke(ink, s[0], s[1], s[2], s[3], tool); });
}

module.exports = { boxStrokes: Bot.boxStrokes, fillBox: fillBox };
