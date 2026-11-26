/* Tuka scripted pencil, shared by the tests and the ?debug=1 screenshots.
   boxStrokes plans how a careful person fills a mark box: back-and-forth lines inside it with
   the pencil kept on the paper. Returns segments [x0, y0, x1, y1] in sheet units. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TukaBot = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  var Ink = typeof module === 'object' && module.exports ? require('./ink.js') : root.TukaInk;

  // o.margin keeps the pencil's center that far inside the edge; o.passes 2 adds vertical lines;
  // o.part < 1 fills only the left part of the box.
  function boxStrokes(cfg, row, opt, o) {
    o = o || {};
    var m = o.margin != null ? o.margin : 2.5, step = o.spacing || 3, passes = o.passes || 2, part = o.part || 1;
    var box = Ink.markBox(cfg, row, opt), half = box.a - box.b, lines = [], dir = 1;
    var left = box.cx - box.a, right = left + 2 * box.a * part;
    for (var y = box.cy - box.b + m; y <= box.cy + box.b - m + 1e-9; y += step) {
      var dy = y - box.cy, hw = half + Math.sqrt(Math.max(0, (box.b - m) * (box.b - m) - dy * dy));
      var x0 = box.cx - hw, x1 = Math.min(box.cx + hw, right);
      lines.push(dir > 0 ? [x0, y, x1, y] : [x1, y, x0, y]);
      dir = -dir;
    }
    if (passes > 1) {
      for (var x = left + m; x <= Math.min(box.cx + box.a - m, right) + 1e-9; x += step) {
        var dx = Math.max(0, Math.abs(x - box.cx) - half), hh = Math.sqrt(Math.max(0, (box.b - m) * (box.b - m) - dx * dx));
        lines.push([x, box.cy - hh, x, box.cy + hh]);
      }
    }
    var out = [];
    for (var i = 0; i < lines.length; i++) {
      if (i > 0) out.push([lines[i - 1][2], lines[i - 1][3], lines[i][0], lines[i][1]]);
      out.push(lines[i]);
    }
    return out;
  }

  return { boxStrokes: boxStrokes };
});
