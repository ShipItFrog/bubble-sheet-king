/* Tuka answer sheet geometry and pencil marks.
   Each slot (one option of one question) owns a low-resolution darkness grid. The pencil adds
   darkness, the eraser removes it but never below RESIDUE of the darkest the cell has been,
   and a stroke that leaves its slot lands in the neighbor's grid, exactly like real graphite.
   The reader only ever looks at these grids, and the screen draws them, so what you see is
   what gets read. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TukaInk = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // zone per cell: 1 inside the mark box, 2 spill (farther than SPILL_TOL from the box), 0 the band between
  function layout(cfg) {
    var cols = Math.round(cfg.SLOT_W / cfg.CELL), rows = Math.round(cfg.SLOT_H / cfg.CELL);
    var a = cfg.MARK_W / 2, b = cfg.MARK_H / 2, half = a - b;
    var zone = new Uint8Array(cols * rows), insideCount = 0;
    for (var j = 0; j < rows; j++) {
      for (var i = 0; i < cols; i++) {
        var px = (i + 0.5) * cfg.CELL - cfg.SLOT_W / 2, py = (j + 0.5) * cfg.CELL - cfg.SLOT_H / 2;
        var dx = Math.max(Math.abs(px) - half, 0), dist = Math.sqrt(dx * dx + py * py) - b;
        if (dist <= 0) { zone[j * cols + i] = 1; insideCount++; }
        else if (dist > cfg.SPILL_TOL) zone[j * cols + i] = 2;
      }
    }
    return {
      cols: cols, rows: rows, zone: zone, insideCount: insideCount,
      width: cfg.LABEL_W + cfg.OPTIONS.length * cfg.SLOT_W, height: cfg.ROWS * cfg.SLOT_H,
    };
  }

  function slotRect(cfg, row, opt) {
    return { x: cfg.LABEL_W + opt * cfg.SLOT_W, y: row * cfg.SLOT_H, w: cfg.SLOT_W, h: cfg.SLOT_H };
  }

  // Center and half-size of the capsule mark box of a slot
  function markBox(cfg, row, opt) {
    var r = slotRect(cfg, row, opt);
    return { cx: r.x + r.w / 2, cy: r.y + r.h / 2, a: cfg.MARK_W / 2, b: cfg.MARK_H / 2 };
  }

  function create(cfg) {
    var lay = layout(cfg), n = cfg.ROWS * cfg.OPTIONS.length, slots = [];
    for (var s = 0; s < n; s++) {
      slots.push({ dark: new Float32Array(lay.cols * lay.rows), peak: new Float32Array(lay.cols * lay.rows), erased: false, dirty: true });
    }
    return { cfg: cfg, lay: lay, slots: slots };
  }

  function slotIndex(cfg, row, opt) { return row * cfg.OPTIONS.length + opt; }

  // One brush stamp at logical point (x, y). Returns the slot indices it touched.
  function stamp(ink, x, y, tool) {
    var cfg = ink.cfg, lay = ink.lay, nOpt = cfg.OPTIONS.length;
    var eraser = tool === 'eraser', r = eraser ? cfg.ERASER_R : cfg.PENCIL_R;
    var gain = eraser ? cfg.ERASER_GAIN : cfg.PENCIL_GAIN, touched = [];
    var o0 = Math.max(0, Math.floor((x - r - cfg.LABEL_W) / cfg.SLOT_W)), o1 = Math.min(nOpt - 1, Math.floor((x + r - cfg.LABEL_W) / cfg.SLOT_W));
    var r0 = Math.max(0, Math.floor((y - r) / cfg.SLOT_H)), r1 = Math.min(cfg.ROWS - 1, Math.floor((y + r) / cfg.SLOT_H));
    if (x + r < cfg.LABEL_W) return touched;
    for (var row = r0; row <= r1; row++) {
      for (var opt = o0; opt <= o1; opt++) {
        var rect = slotRect(cfg, row, opt), si = slotIndex(cfg, row, opt), slot = ink.slots[si], hit = false;
        var i0 = Math.max(0, Math.floor((x - r - rect.x) / cfg.CELL)), i1 = Math.min(lay.cols - 1, Math.floor((x + r - rect.x) / cfg.CELL));
        var j0 = Math.max(0, Math.floor((y - r - rect.y) / cfg.CELL)), j1 = Math.min(lay.rows - 1, Math.floor((y + r - rect.y) / cfg.CELL));
        for (var j = j0; j <= j1; j++) {
          for (var i = i0; i <= i1; i++) {
            var dx = rect.x + (i + 0.5) * cfg.CELL - x, dy = rect.y + (j + 0.5) * cfg.CELL - y, d2 = dx * dx + dy * dy;
            if (d2 >= r * r) continue;
            var k = j * lay.cols + i, f = gain * (1 - d2 / (r * r));
            if (eraser) {
              var floor = slot.peak[k] * cfg.RESIDUE, v = Math.max(floor, slot.dark[k] - f);
              if (v < slot.dark[k]) { slot.dark[k] = v; slot.erased = true; hit = true; }
            } else {
              var w = Math.min(1, slot.dark[k] + f);
              if (w > slot.dark[k]) { slot.dark[k] = w; if (w > slot.peak[k]) slot.peak[k] = w; hit = true; }
            }
          }
        }
        if (hit) { slot.dirty = true; touched.push(si); }
      }
    }
    return touched;
  }

  // Stamps along a segment, both ends included. Returns the touched slot indices (unique).
  function stroke(ink, x0, y0, x1, y1, tool) {
    var len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(len / ink.cfg.STAMP_STEP)), seen = {}, out = [];
    for (var s = 0; s <= n; s++) {
      var t = s / n, got = stamp(ink, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, tool);
      for (var g = 0; g < got.length; g++) if (!seen[got[g]]) { seen[got[g]] = 1; out.push(got[g]); }
    }
    return out;
  }

  // Mean darkness inside the mark box
  function strength(ink, si) {
    var slot = ink.slots[si], lay = ink.lay, sum = 0;
    for (var k = 0; k < slot.dark.length; k++) if (lay.zone[k] === 1) sum += slot.dark[k];
    return sum / lay.insideCount;
  }

  // Ink clearly outside the mark box (past the tolerance band), relative to the box's area
  function spill(ink, si) {
    var slot = ink.slots[si], lay = ink.lay, sum = 0;
    for (var k = 0; k < slot.dark.length; k++) if (lay.zone[k] === 2) sum += slot.dark[k];
    return sum / lay.insideCount;
  }

  return {
    layout: layout, slotRect: slotRect, markBox: markBox, create: create, slotIndex: slotIndex,
    stamp: stamp, stroke: stroke, strength: strength, spill: spill,
  };
});
