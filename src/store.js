/* Tuka save data: settings and a few totals. If localStorage is missing or throws (private
   mode, blocked storage, itch iframe settings) the game keeps working from memory. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TukaStore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  var KEY = 'tuka.v1';

  function defaults() {
    return {
      settings: { sound: true, lang: '' },
      stats: { played: 0, best: 0, bestNeat: 0, titles: {} },
    };
  }

  function create(storage) {
    var mem = null;
    function backend() {
      if (storage !== undefined) return storage;
      try { return root.localStorage || null; } catch (e) { return null; }
    }
    function load() {
      var d = defaults();
      try {
        var s = backend(), raw = s ? s.getItem(KEY) : mem;
        if (raw) {
          var v = JSON.parse(raw);
          if (v && typeof v === 'object') {
            d.settings = Object.assign(d.settings, v.settings || {});
            d.stats = Object.assign(d.stats, v.stats || {});
          }
        }
      } catch (e) { /* broken JSON or blocked storage: start from defaults */ }
      return d;
    }
    function save(data) {
      var raw = JSON.stringify(data);
      mem = raw;
      try {
        var s = backend();
        if (s) s.setItem(KEY, raw);
      } catch (e) { /* keep the in-memory copy */ }
    }
    return { load: load, save: save };
  }

  return { KEY: KEY, defaults: defaults, create: create };
});
