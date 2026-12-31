/* =============================================================================
 * face.js — draws it, 16 by 16 squares
 * -----------------------------------------------------------------------------
 * The same picture stands on the page and in the tab. How far its body is filled is how sure
 * it is that you are here: four quarters for four lights. Empty is not sad, only empty.
 *
 *   Face.draw(ctx, size, { lights: 0..4, eyes: 'open'|'blink'|'shut'|'glad', mouth: 'line'|'smile'|'oh', look: [x, y] })
 *   Face.icon(state) → a picture for <link rel="icon">
 * ========================================================================== */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(); else root.Face = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // # outline, o body (filled from below, three rows for each light)
  var BODY = [
    '................',
    '................',
    '................',
    '................',
    '....########....',
    '..##oooooooo##..',
    '.#oooooooooooo#.',
    '.#oooooooooooo#.',
    '#oooooooooooooo#',
    '#oooooooooooooo#',
    '#oooooooooooooo#',
    '#oooooooooooooo#',
    '#oooooooooooooo#',
    '.#oooooooooooo#.',
    '.##oooooooooo##.',
    '...##########...'
  ];
  // The sprout on its head: straight while it is sure, a question mark when it is not.
  var SPROUT = {
    sure: [[7, 0], [8, 0], [7, 1], [8, 1], [8, 2], [8, 3]],
    unsure: [[6, 0], [7, 0], [8, 0], [9, 1], [8, 2], [8, 3]]
  };
  var EYES = {
    open: [[4, 8], [5, 8], [4, 9], [5, 9], [10, 8], [11, 8], [10, 9], [11, 9]],
    blink: [[4, 9], [5, 9], [10, 9], [11, 9]],
    shut: [[3, 9], [4, 9], [5, 9], [10, 9], [11, 9], [12, 9]],
    glad: [[3, 9], [4, 8], [5, 9], [10, 9], [11, 8], [12, 9]]
  };
  var MOUTH = {
    line: [[7, 12], [8, 12]],
    smile: [[6, 11], [7, 12], [8, 12], [9, 11]],
    oh: [[7, 11], [8, 11], [7, 12], [8, 12]]
  };
  var CHEEKS = [[2, 10], [3, 10], [12, 10], [13, 10]];
  var INK = '#2b2540', FULL = '#ffcf4d', EMPTY = '#fffdf6', CHEEK = '#ff9d7a';

  function draw(ctx, size, state) {
    var c = size / 16, lights = state.lights, look = state.look || [0, 0];
    function put(x, y, color) { ctx.fillStyle = color; ctx.fillRect(x * c, y * c, c, c); }
    ctx.clearRect(0, 0, size, size);
    BODY.forEach(function (row, y) {
      for (var x = 0; x < 16; x++) {
        if (row[x] === '#') put(x, y, INK);
        else if (row[x] === 'o') put(x, y, y >= 15 - Math.ceil(lights * 2.5) ? FULL : EMPTY);
      }
    });
    SPROUT[lights > 1 ? 'sure' : 'unsure'].forEach(function (p) { put(p[0], p[1], INK); });
    if (state.eyes === 'glad') CHEEKS.forEach(function (p) { put(p[0], p[1], CHEEK); });
    var moves = state.eyes === 'open' || state.eyes === 'blink';
    EYES[state.eyes].forEach(function (p) { put(p[0] + (moves ? look[0] : 0), p[1] + (moves ? look[1] : 0), INK); });
    // The mouth goes up and down with the eyes, or they would run into each other.
    MOUTH[state.mouth || 'line'].forEach(function (p) { put(p[0], p[1] + (moves ? look[1] : 0), INK); });
  }

  /** What it looks like when nobody can be seen: the eyes close with the last light. */
  function away(lights) { return { lights: lights, eyes: lights === 0 ? 'shut' : lights < 3 ? 'blink' : 'open', mouth: 'line' }; }

  function icon(state) {
    var canvas = document.createElement('canvas'); canvas.width = canvas.height = 32;
    draw(canvas.getContext('2d'), 32, state);
    return canvas.toDataURL('image/png');
  }

  return { draw: draw, icon: icon, away: away };
});
