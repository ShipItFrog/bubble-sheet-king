/* Tuka drawing. The printed card (paper, pink boxes, numbers, letters) is drawn once per size
   into a cache; pencil marks are drawn straight from the ink grids, one small tile per slot,
   scaled up with smoothing so the graphite looks soft. What you see is what the reader reads. */
(function (root) {
  'use strict';
  var Ink = root.TukaInk, R = root.TukaRng;

  var PAD = 10, PRINT = '#d9467a', PAPER = '#fbf7ec', GRAPHITE = [46, 46, 56];
  var FONT = 'system-ui, -apple-system, "Segoe UI", "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';

  function create(canvas, cfg) {
    var lay = Ink.layout(cfg), tiles = [], n = cfg.ROWS * cfg.OPTIONS.length, rng = R.mulberry32(20261116);
    for (var s = 0; s < n; s++) {
      var c = document.createElement('canvas');
      c.width = lay.cols; c.height = lay.rows;
      var g = c.getContext('2d'), grain = new Float32Array(lay.cols * lay.rows);
      for (var k = 0; k < grain.length; k++) grain[k] = 0.82 + rng() * 0.18;
      tiles.push({ c: c, g: g, img: g.createImageData(lay.cols, lay.rows), grain: grain, has: false });
    }
    return { canvas: canvas, ctx: canvas.getContext('2d'), cfg: cfg, lay: lay, tiles: tiles, W: lay.width + PAD * 2, H: lay.height + PAD * 2, scale: 1, ox: 0, oy: 0, dpr: 1, cache: null };
  }

  function capsule(ctx, b) {
    var half = b.a - b.b;
    ctx.beginPath();
    ctx.moveTo(b.cx - half, b.cy - b.b);
    ctx.lineTo(b.cx + half, b.cy - b.b);
    ctx.arc(b.cx + half, b.cy, b.b, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(b.cx - half, b.cy + b.b);
    ctx.arc(b.cx - half, b.cy, b.b, Math.PI / 2, Math.PI * 1.5);
    ctx.closePath();
  }

  // The printed card in sheet units (origin at the first row's top-left)
  function paintPrint(ctx, cfg, lay) {
    var W = lay.width, H = lay.height, rng = R.mulberry32(7);
    ctx.fillStyle = PAPER;
    ctx.fillRect(-PAD, -PAD, W + PAD * 2, H + PAD * 2);
    for (var i = 0; i < 260; i++) { // paper grain
      ctx.fillStyle = 'rgba(120,100,70,' + (0.03 + rng() * 0.05).toFixed(3) + ')';
      ctx.fillRect(-PAD + rng() * (W + PAD * 2), -PAD + rng() * (H + PAD * 2), 0.6 + rng(), 0.6 + rng());
    }
    for (var r = 0; r < cfg.ROWS; r++) {
      if (r % 2) { ctx.fillStyle = 'rgba(217,70,122,0.07)'; ctx.fillRect(0, r * cfg.SLOT_H, W, cfg.SLOT_H); }
    }
    ctx.strokeStyle = PRINT;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(0, 0, W, H);
    ctx.beginPath();
    ctx.moveTo(cfg.LABEL_W, 0); ctx.lineTo(cfg.LABEL_W, H);
    for (var gline = 5; gline < cfg.ROWS; gline += 5) { ctx.moveTo(0, gline * cfg.SLOT_H); ctx.lineTo(W, gline * cfg.SLOT_H); }
    ctx.stroke();
    ctx.fillStyle = PRINT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 15px ' + FONT;
    for (r = 0; r < cfg.ROWS; r++) ctx.fillText(String(r + 1), cfg.LABEL_W / 2, r * cfg.SLOT_H + cfg.SLOT_H / 2 + 0.5);
    ctx.lineWidth = 1.2;
    ctx.font = '600 12px ' + FONT;
    for (r = 0; r < cfg.ROWS; r++) {
      for (var o = 0; o < cfg.OPTIONS.length; o++) {
        var b = Ink.markBox(cfg, r, o);
        capsule(ctx, b);
        ctx.stroke();
        ctx.fillText(cfg.OPTIONS[o], b.cx, b.cy + 0.5);
      }
    }
  }

  function updateTile(v, ink, si) {
    var t = v.tiles[si], slot = ink.slots[si], d = t.img.data, has = false;
    for (var k = 0; k < slot.dark.length; k++) {
      var a = slot.dark[k];
      if (a > 0) has = true;
      d[k * 4] = GRAPHITE[0]; d[k * 4 + 1] = GRAPHITE[1]; d[k * 4 + 2] = GRAPHITE[2];
      d[k * 4 + 3] = Math.round(255 * Math.min(1, a * t.grain[k]));
    }
    t.g.putImageData(t.img, 0, 0);
    t.has = has;
    slot.dirty = false;
  }

  // Pencil marks in sheet units
  function paintInk(ctx, v, ink) {
    var cfg = v.cfg, nOpt = cfg.OPTIONS.length;
    ctx.imageSmoothingEnabled = true;
    for (var si = 0; si < ink.slots.length; si++) {
      if (ink.slots[si].dirty) updateTile(v, ink, si);
      if (!v.tiles[si].has) continue;
      var r = Ink.slotRect(cfg, Math.floor(si / nOpt), si % nOpt);
      ctx.drawImage(v.tiles[si].c, r.x, r.y, r.w, r.h);
    }
  }

  function resize(v) {
    var c = v.canvas, cssW = c.clientWidth, cssH = c.clientHeight, dpr = Math.min(root.devicePixelRatio || 1, 3);
    if (!cssW || !cssH) return;
    c.width = Math.round(cssW * dpr);
    c.height = Math.round(cssH * dpr);
    v.dpr = dpr;
    v.scale = Math.min(c.width / v.W, c.height / v.H);
    v.ox = Math.round((c.width - v.W * v.scale) / 2);
    v.oy = Math.round((c.height - v.H * v.scale) / 2);
    var cache = document.createElement('canvas');
    cache.width = Math.ceil(v.W * v.scale);
    cache.height = Math.ceil(v.H * v.scale);
    var g = cache.getContext('2d');
    g.setTransform(v.scale, 0, 0, v.scale, PAD * v.scale, PAD * v.scale);
    paintPrint(g, v.cfg, v.lay);
    v.cache = cache;
  }

  // Client (CSS pixel) position to sheet units
  function toSheet(v, clientX, clientY) {
    var rect = v.canvas.getBoundingClientRect();
    var x = (clientX - rect.left) * (v.canvas.width / rect.width), y = (clientY - rect.top) * (v.canvas.height / rect.height);
    return { x: (x - v.ox) / v.scale - PAD, y: (y - v.oy) / v.scale - PAD };
  }

  function stamp(ctx, cfg, row, kind) {
    var x = cfg.LABEL_W / 2, y = row * cfg.SLOT_H + cfg.SLOT_H / 2;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.6;
    if (kind === 'ok') {
      ctx.strokeStyle = 'rgba(206,32,41,0.85)';
      ctx.beginPath(); ctx.moveTo(x - 9, y + 1); ctx.lineTo(x - 3, y + 8); ctx.lineTo(x + 11, y - 10); ctx.stroke();
    } else if (kind === 'bad') {
      ctx.strokeStyle = 'rgba(206,32,41,0.85)';
      ctx.beginPath(); ctx.moveTo(x - 9, y - 9); ctx.lineTo(x + 9, y + 9); ctx.moveTo(x + 9, y - 9); ctx.lineTo(x - 9, y + 9); ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(110,110,110,0.75)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  // ov: { scanY, marks: [{ row, kind }], banner }
  function draw(v, ink, ov) {
    var ctx = v.ctx, c = v.canvas;
    if (!v.cache) resize(v);
    if (!v.cache) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 12 * v.dpr;
    ctx.shadowOffsetY = 4 * v.dpr;
    ctx.drawImage(v.cache, v.ox, v.oy);
    ctx.restore();
    ctx.setTransform(v.scale, 0, 0, v.scale, v.ox + PAD * v.scale, v.oy + PAD * v.scale);
    paintInk(ctx, v, ink);
    if (!ov) return;
    var cfg = v.cfg, W = v.lay.width;
    (ov.marks || []).forEach(function (m) { stamp(ctx, cfg, m.row, m.kind); });
    if (ov.scanY != null) {
      var grd = ctx.createLinearGradient(0, ov.scanY - 14, 0, ov.scanY + 14);
      grd.addColorStop(0, 'rgba(60,220,140,0)');
      grd.addColorStop(0.5, 'rgba(60,220,140,0.45)');
      grd.addColorStop(1, 'rgba(60,220,140,0)');
      ctx.fillStyle = grd;
      ctx.fillRect(-PAD, ov.scanY - 14, W + PAD * 2, 28);
    }
    if (ov.banner) {
      ctx.font = '800 30px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      var tw = ctx.measureText(ov.banner).width + 36, cy = v.lay.height / 2;
      ctx.fillStyle = 'rgba(43,54,49,0.88)';
      ctx.fillRect(W / 2 - tw / 2, cy - 30, tw, 60);
      ctx.fillStyle = '#f2b33d';
      ctx.fillText(ov.banner, W / 2, cy + 1);
    }
  }

  // The card with its marks, drawn into any context at the given scale (for the result image)
  function paintCard(ctx, v, ink, x, y, scale) {
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, x + PAD * scale, y + PAD * scale);
    paintPrint(ctx, v.cfg, v.lay);
    paintInk(ctx, v, ink);
    ctx.restore();
  }

  root.TukaRender = { PAD: PAD, create: create, resize: resize, toSheet: toSheet, draw: draw, paintCard: paintCard, stamp: stamp, FONT: FONT };
})(typeof globalThis !== 'undefined' ? globalThis : this);
