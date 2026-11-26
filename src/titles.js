/* Tuka titles: the first rule that matches wins. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TukaTitles = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // g: Reader.grade result; s: extra stats ({ avgLatency }); c: config
  var LIST = [
    { id: 'sweetheart', zh: '讀卡機的夢中情人', en: "The Scanner's Sweetheart", test: function (g, s, c) { return g.correct === g.total && g.neatness >= c.NEAT_TITLE; } },
    { id: 'shift', zh: '整排錯位', en: 'Shifted by One', test: function (g) { return !!g.shift; } },
    { id: 'double', zh: '雙劃記收藏家', en: 'Double Mark Collector', test: function (g) { return g.doubles >= 2; } },
    { id: 'faint', zh: '隱形墨水', en: 'Invisible Ink', test: function (g) { return g.faints >= 2; } },
    { id: 'ghost', zh: '橡皮擦救不了你', en: 'Beyond the Eraser', test: function (g) { return g.erasedRead >= 1; } },
    { id: 'spill', zh: '出格藝術家', en: 'Outside-the-Box Artist', test: function (g, s, c) { return g.messAvg >= c.SPILL_TITLE; } },
    { id: 'asleep', zh: '鐘響才醒來', en: 'Woke Up at the Bell', test: function (g) { return g.blanks >= 2; } },
    { id: 'flash', zh: '閃電劃記手', en: 'Lightning Marker', test: function (g, s, c) { return g.correct === g.total && s.avgLatency !== null && s.avgLatency <= c.FAST_TITLE; } },
    { id: 'steady', zh: '穩穩的', en: 'Steady Hand', test: function (g) { return g.correct >= 8; } },
    { id: 'again', zh: '再接再厲', en: 'Next Time', test: function () { return true; } },
  ];

  function pick(g, s, c) {
    for (var i = 0; i < LIST.length; i++) if (LIST[i].test(g, s, c)) return LIST[i];
    return LIST[LIST.length - 1];
  }

  return { LIST: LIST, pick: pick };
});
