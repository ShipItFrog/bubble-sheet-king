/* Tuka result sharing: a text line and a result card image drawn on a canvas.
   navigator.share may be blocked inside itch's iframe, so the page also shows the image
   (long-press to save) and a copy button. */
(function (root) {
  'use strict';

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function stampKind(row) { return row.correct ? 'ok' : row.status === 'blank' ? 'blank' : 'bad'; }

  // r: game result, view: TukaRender view, S: strings for the language
  function image(r, view, ink, S, lang, url) {
    var Render = root.TukaRender, F = Render.FONT, W = 600, H = 860;
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    var g = c.getContext('2d');
    g.fillStyle = '#2b3631';
    g.fillRect(0, 0, W, H);
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#f2b33d';
    g.font = '800 46px ' + F;
    g.fillText(S.name, 36, 74);
    g.fillStyle = '#f3efe4';
    g.font = '700 26px ' + F;
    g.fillText(S.scoreLine(r), 36, 118);
    var title = lang === 'zh' ? r.title.zh : r.title.en;
    g.font = '800 30px ' + F;
    var tw = g.measureText(title).width + 44;
    roundRect(g, 36, 138, tw, 52, 26);
    g.fillStyle = '#d9467a';
    g.fill();
    g.fillStyle = '#ffffff';
    g.textBaseline = 'middle';
    g.fillText(title, 58, 165);
    var top = 214, boxW = W - 72, boxH = H - top - 64, scale = Math.min(boxW / view.W, boxH / view.H);
    var cx = Math.round(36 + (boxW - view.W * scale) / 2);
    Render.paintCard(g, view, ink, cx, top, scale);
    g.save();
    g.setTransform(scale, 0, 0, scale, cx + Render.PAD * scale, top + Render.PAD * scale);
    r.rows.forEach(function (row, i) { Render.stamp(g, view.cfg, i, stampKind(row)); });
    g.restore();
    g.fillStyle = '#b9c2bb';
    g.font = '500 20px ' + F;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillText(url.replace(/^https?:\/\//, ''), W / 2, H - 24);
    return c;
  }

  root.TukaShare = { image: image, stampKind: stampKind };
})(typeof globalThis !== 'undefined' ? globalThis : this);
