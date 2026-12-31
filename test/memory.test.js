'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const M = require('../js/memory.js');
const S = 1000, MIN = 60 * S, H = 60 * MIN, D = 24 * H, T = Date.UTC(2027, 0, 3, 5);

/** In view from `from` to `to`, with a heartbeat every second. */
function stay(m, from, to) { M.look(m, from); for (let t = from + S; t <= to; t += S) M.beat(m, t); M.leave(m, to); }
const missing = (m, now) => M.totals(m, now).missing;

test('the first look is no return: nothing is missing yet', () => {
  assert.equal(M.look(M.fresh(T), T), null);
});

test('time out of view stays missing, to the millisecond', () => {
  const m = M.fresh(T); stay(m, T, T + 10 * S);
  const gap = M.look(m, T + 10 * S + 12 * MIN);
  assert.deepEqual(gap, { from: T + 10 * S, to: T + 10 * S + 12 * MIN, ms: 12 * MIN, why: 'away' });
  assert.equal(missing(m, T + 10 * S + 12 * MIN), 12 * MIN);
});

test('whatever you do, it never remembers a moment it did not see', () => {
  let seed = 7; const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let round = 0; round < 60; round++) {
    const m = M.fresh(T); let now = T, seen = 0; const truth = [];
    for (let i = 0; i < 12; i++) {
      const there = Math.round(random() * 90) * S, gone = Math.round(2 + random() * 5000) * S;
      stay(m, now, now + there); truth.push([now, now + there]); seen += there; now += there + gone;
    }
    const inside = s => truth.some(t => s[0] >= t[0] && s[1] <= t[1]);
    assert.ok(m.seen.every(inside), 'round ' + round);
    assert.equal(M.totals(m, now).seen, seen);
    assert.equal(missing(m, now), now - T - seen);
  }
});

test('a computer asleep with the tab in view: that time is missing, too', () => {
  const m = M.fresh(T); stay(m, T, T + 5 * S);
  const gap = M.beat(m, T + 5 * S + 40 * MIN);
  assert.equal(gap.why, 'stopped'); assert.equal(gap.ms, 40 * MIN);
  assert.equal(M.totals(m, T + 5 * S + 40 * MIN).seen, 5 * S);
});

test('a heartbeat that is a little late is no gap', () => {
  const m = M.fresh(T); M.look(m, T);
  assert.equal(M.beat(m, T + M.PATIENCE), null);
  assert.equal(M.beat(m, T + 2 * M.PATIENCE + 1).why, 'stopped');
});

test('a clock that was set back: it does not say how long, and keeps nothing from the future', () => {
  const m = M.fresh(T); stay(m, T, T + MIN); M.pet(m, T + MIN);
  const gap = M.look(m, T - H);
  assert.equal(gap.why, 'clock'); assert.equal(gap.ms, null);
  assert.ok(m.seen.every(s => s[1] <= T - H)); assert.equal(m.pets.length, 0); assert.ok(m.born <= T - H);
});

test('four lights: quick to go when nothing can be seen, slow when only nothing moves', () => {
  assert.deepEqual([0, 4.9, 5, 30, 180, 899, 900, 1e6].map(s => M.lights(s * S, true)), [4, 4, 3, 2, 1, 1, 0, 0]);
  assert.deepEqual([0, 59, 60, 180, 600, 1800].map(s => M.lights(s * S, false)), [4, 4, 3, 2, 1, 0]);
  assert.equal(M.untilNext(0, true), 5 * S); assert.equal(M.untilNext(6 * S, true), 24 * S); assert.equal(M.untilNext(H, true), null);
});

test('the day is told without a hole and without an overlap', () => {
  const midnight = T, m = M.fresh(T - 3 * H);
  stay(m, T - 2 * H, T - H); stay(m, T - 10 * S, T + 20 * S); stay(m, T + H, T + H + 30 * S);
  const parts = M.stretch(m, midnight, T + 2 * H);
  assert.equal(parts[0].from, midnight); assert.equal(parts[parts.length - 1].to, T + 2 * H);
  parts.forEach((p, i) => { assert.ok(p.to > p.from); if (i) { assert.equal(p.from, parts[i - 1].to); assert.notEqual(p.seen, parts[i - 1].seen); } });
  assert.equal(M.sum(parts, true), 50 * S); assert.equal(M.sum(parts, false), 2 * H - 50 * S);
});

test('old days are forgotten one by one, but not how long they were', () => {
  const m = M.fresh(T); stay(m, T, T + MIN); stay(m, T + D, T + D + MIN); const now = T + 9 * D; M.look(m, now);
  const before = M.totals(m, now); M.prune(m, now);
  assert.equal(m.seen.length, 1); assert.deepEqual(M.totals(m, now), before);
});

test('one stroke is one touch', () => {
  const m = M.fresh(T);
  assert.deepEqual([0, 300, 1400, 1600].map(d => M.pet(m, T + d)), [true, false, false, true]);
});

test('the same pet in two tabs knows what both saw', () => {
  const a = M.fresh(T), b = M.fresh(T + S); stay(a, T, T + 10 * S); stay(b, T + 5 * S, T + 20 * S); stay(b, T + MIN, T + MIN + 5 * S); M.pet(a, T + 3 * S); M.pet(b, T + 6 * S);
  const both = M.merge(a, b);
  assert.deepEqual(both.seen, [[T, T + 20 * S], [T + MIN, T + MIN + 5 * S]]);
  assert.equal(both.pets.length, 2); assert.equal(both.born, T); assert.deepEqual(M.merge(b, a), both);
  assert.deepEqual(M.merge(both, both), both);
});

test('a memory that cannot be read is not guessed at', () => {
  const m = M.fresh(T); stay(m, T, T + 5 * S);
  assert.deepEqual(M.load(JSON.stringify(m), T + H), { m, lost: false });
  assert.equal(M.load(null, T).lost, false);
  for (const bad of ['', '{', '[]', 'null', '{"v":2}', '{"v":1,"born":1,"older":0,"seen":[[5,1]],"pets":[]}', '{"v":1,"born":1,"older":0,"seen":[[1,5],[2,9]],"pets":[]}', '{"v":1,"born":"x","older":0,"seen":[],"pets":[]}'])
    assert.equal(M.load(bad, T).lost, true, bad);
});
