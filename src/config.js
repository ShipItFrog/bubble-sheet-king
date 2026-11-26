/* Tuka tuning: every threshold the reader, the pencil and the proctor use lives here.
   Values were settled after playtesting. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TukaConfig = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  return {
    VERSION: 'tuka-v0.1', // seeds the answer keys; change it only when the keys should change
    URL: 'https://shipitfrog.itch.io/bubble-sheet-king', // the itch page must be created at exactly this URL

    // Answer sheet in logical units; the canvas scales them to the screen.
    ROWS: 10,
    OPTIONS: ['A', 'B', 'C', 'D'],
    LABEL_W: 40, // row-number column
    SLOT_W: 70,
    SLOT_H: 44,
    MARK_W: 46, // capsule-shaped mark box centered in each slot
    MARK_H: 22,
    CELL: 2, // ink mask resolution: one cell per 2 units

    // Pencil and eraser
    PENCIL_R: 5,
    PENCIL_GAIN: 0.5,
    ERASER_R: 7,
    ERASER_GAIN: 0.6,
    RESIDUE: 0.3, // erasing never goes below 30% of the darkest a cell has been
    STAMP_STEP: 1.5,

    // Reader thresholds. Half a box filled is about 0.6, so it reads as too faint.
    T_MARK: 0.65,
    T_FAINT: 0.25,
    FULL_FILL: 0.9, // strength that counts as a perfectly filled box for neatness
    SPILL_TOL: 3, // ink within this many units of the box edge is not counted as spill
    SPILL_FULL: 0.6, // mess ratio at which an answer's neatness drops to zero
    MESS_OTHER: 0.5, // weight of ink left inside the row's other boxes (eraser ghosts included)

    // Proctor
    LEAD_IN: 2.5, // seconds from the start bell to the first call
    FIRST_GAP: 6.0,
    LAST_GAP: 4.0,
    SKIP_GAP: 3.0, // "skip question k for now" is short
    END_GRACE: 8.0, // seconds from the last call to the end bell
    SKIPS: 1, // SHIFT: times per exam the proctor skips a question and comes back to it
    SKIP_RETURN_AFTER: 2, // calls between the skip and the return
    SHIFT_RUN: 2, // consecutive rows off by one before the report calls it a shift

    // Titles
    NEAT_TITLE: 90,
    SPILL_TITLE: 0.4,
    FAST_TITLE: 1.5, // seconds from a call to a finished mark, on average
  };
});
