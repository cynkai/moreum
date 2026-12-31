'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), F = require('../js/face.js');

/** The squares that are dark, as "x y". */
function dark(state) {
  const squares = new Set(); let color;
  F.draw({ clearRect() {}, set fillStyle(c) { color = c; }, fillRect(x, y) { squares[color === '#2b2540' ? 'add' : 'delete'](x + ' ' + y); } }, 16, state);
  return squares;
}
/** How many dark parts there are that do not touch, not even at a corner. */
function parts(squares) {
  let n = 0;
  while (squares.size) {
    const next = [[...squares][0]]; n++; squares.delete(next[0]);
    while (next.length) {
      const [x, y] = next.pop().split(' ').map(Number);
      for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { const s = (x + a) + ' ' + (y + b); if (squares.delete(s)) next.push(s); }
    }
  }
  return n;
}

test('wherever it looks, its outline, its two eyes and its mouth stay apart', () => {
  for (const eyes of ['open', 'blink']) for (const mouth of ['line', 'smile', 'oh']) for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1])
    assert.equal(parts(dark({ lights: 4, eyes, mouth, look: [x, y] })), 4, [eyes, mouth, x, y].join(' '));
});

test('every light that goes out takes some of its colour', () => {
  const yellow = lights => { let n = 0, color; F.draw({ clearRect() {}, set fillStyle(c) { color = c; }, fillRect() { if (color === '#ffcf4d') n++; } }, 16, F.away(lights)); return n; };
  const all = [4, 3, 2, 1, 0].map(yellow);
  assert.ok(all.every((n, i) => !i || n < all[i - 1]), all.join(' ')); assert.equal(all[4], 0);
});
