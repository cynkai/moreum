/* =============================================================================
 * memory.js — what it saw, and nothing else
 * -----------------------------------------------------------------------------
 * The memory is a list of times at which its tab was in view: [from, to]. What lies between
 * two of them is a gap. A gap is never filled, not even with "nothing happened".
 *
 *   look(m, now)   the tab comes into view   → the gap that ends here, or null
 *   beat(m, now)   once a second, in view    → a gap, if it did not run in the meantime
 *   leave(m, now)  the tab goes out of view
 *
 * Pure functions: the time always comes from outside. Works in the browser and in Node.
 * ========================================================================== */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(); else root.Memory = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var SECOND = 1000, DAY = 24 * 60 * 60 * SECOND;
  var PATIENCE = 5 * SECOND;      // a heartbeat may be this late before the time in between counts as not seen
  var BLINK = SECOND;             // out of view for less than this is no gap
  var KEEP = 7 * DAY;             // older times are added up and forgotten one by one

  // Seconds without a sign of you until each of the four lights goes out.
  var AWAY = [5, 30, 180, 900];       // out of view: nothing can be seen at all
  var STILL = [60, 180, 600, 1800];   // in view, but nothing moves: the tab is there, are you?
  var LIGHTS = 4;

  function fresh(now) { return { v: 1, born: now, seen: [], pets: [], older: 0 }; }
  function last(m) { return m.seen.length ? m.seen[m.seen.length - 1][1] : null; }

  function look(m, now) {
    var at = last(m);
    if (at === null) { m.seen.push([now, now]); return null; }
    if (now < at) {
      // The clock was set back. How long this took cannot be known, and what lies "in the future" cannot be kept.
      m.seen = m.seen.filter(function (s) { return s[0] < now; }).map(function (s) { return [s[0], Math.min(s[1], now)]; });
      m.pets = m.pets.filter(function (p) { return p <= now; });
      m.born = Math.min(m.born, now);
      m.seen.push([now, now]);
      return { from: null, to: now, ms: null, why: 'clock' };
    }
    if (now - at < BLINK) { m.seen[m.seen.length - 1][1] = now; return null; }
    m.seen.push([now, now]);
    return { from: at, to: now, ms: now - at, why: 'away' };
  }

  function beat(m, now) {
    var at = last(m);
    if (at !== null && now >= at && now - at <= PATIENCE) { m.seen[m.seen.length - 1][1] = now; return null; }
    var gap = look(m, now);
    if (gap && gap.why === 'away') gap.why = 'stopped';   // in view, and yet it did not run: a computer asleep, for example
    return gap;
  }

  function leave(m, now) {
    var at = last(m);
    if (at !== null && now >= at && now - at <= PATIENCE) m.seen[m.seen.length - 1][1] = now;
  }

  /** Remembers a touch, but a stroke with the mouse is one touch, not twenty. */
  function pet(m, now) {
    var before = m.pets[m.pets.length - 1];
    if (before !== undefined && now - before >= 0 && now - before < 1500) return false;
    m.pets.push(now);
    return true;
  }

  function lights(ms, away) {
    var out = (away ? AWAY : STILL).filter(function (s) { return ms >= s * SECOND; }).length;
    return LIGHTS - out;
  }
  /** Milliseconds until the next light goes out, or null when all are out. */
  function untilNext(ms, away) {
    var next = (away ? AWAY : STILL).filter(function (s) { return ms < s * SECOND; })[0];
    return next === undefined ? null : next * SECOND - ms;
  }

  /** From `start` (or its birth) until now, without a hole: [{ from, to, seen }] */
  function stretch(m, start, now) {
    var from = Math.max(start, m.born), out = [], at = from;
    m.seen.forEach(function (s) {
      var a = Math.max(s[0], from), b = Math.min(s[1], now);
      if (b < a || b < from || a > now) return;
      if (a > at) out.push({ from: at, to: a, seen: false });
      if (b > a) out.push({ from: a, to: b, seen: true });
      at = Math.max(at, b);
    });
    if (now > at) out.push({ from: at, to: now, seen: false });
    return out;
  }
  function sum(parts, seen) {
    return parts.reduce(function (n, p) { return n + (p.seen === seen ? p.to - p.from : 0); }, 0);
  }
  /** Since birth: how long it saw, and how long it has no record of. */
  function totals(m, now) {
    var seen = m.older + m.seen.reduce(function (n, s) { return n + s[1] - s[0]; }, 0);
    return { seen: seen, missing: Math.max(0, now - m.born - seen) };
  }
  function petsSince(m, start) { return m.pets.filter(function (p) { return p >= start; }).length; }
  /** The longest gap since `start`, or null. */
  function longestGap(m, start, now) {
    return stretch(m, start, now).filter(function (p) { return !p.seen && p.to < now; })
      .sort(function (a, b) { return (b.to - b.from) - (a.to - a.from); })[0] || null;
  }

  function prune(m, now) {
    var kept = [];
    m.seen.forEach(function (s, i) {
      if (s[1] < now - KEEP && i < m.seen.length - 1) m.older += s[1] - s[0]; else kept.push(s);
    });
    m.seen = kept;
    m.pets = m.pets.filter(function (p) { return p >= now - KEEP; });
    return m;
  }

  /** The same pet in two tabs: each knows what it saw, together they know both. */
  function merge(a, b) {
    var all = a.seen.concat(b.seen).sort(function (x, y) { return x[0] - y[0]; }), seen = [];
    all.forEach(function (s) {
      var l = seen[seen.length - 1];
      if (l && s[0] - l[1] < BLINK) l[1] = Math.max(l[1], s[1]); else seen.push([s[0], s[1]]);
    });
    var pets = a.pets.concat(b.pets).sort(function (x, y) { return x - y; })
      .filter(function (p, i, all) { return !i || p !== all[i - 1]; });
    return { v: 1, born: Math.min(a.born, b.born), seen: seen, pets: pets, older: Math.max(a.older, b.older) };
  }

  /** Reads a stored memory. One that cannot be read is not guessed at: { m: a fresh one, lost: true }. */
  function load(text, now) {
    if (text === null || text === undefined) return { m: fresh(now), lost: false };
    try {
      var m = JSON.parse(text), number = function (n) { return typeof n === 'number' && isFinite(n); };
      var fine = m && m.v === 1 && number(m.born) && number(m.older) && Array.isArray(m.seen) && Array.isArray(m.pets)
        && m.pets.every(number)
        && m.seen.every(function (s, i) { return Array.isArray(s) && number(s[0]) && number(s[1]) && s[0] <= s[1] && (!i || s[0] >= m.seen[i - 1][1]); });
      if (fine) return { m: { v: 1, born: m.born, seen: m.seen, pets: m.pets, older: m.older }, lost: false };
    } catch (e) { /* falls through */ }
    return { m: fresh(now), lost: true };
  }

  return { LIGHTS: LIGHTS, AWAY: AWAY, STILL: STILL, PATIENCE: PATIENCE, fresh: fresh, last: last, look: look, beat: beat, leave: leave,
    pet: pet, lights: lights, untilNext: untilNext, stretch: stretch, sum: sum, totals: totals, petsSince: petsSince,
    longestGap: longestGap, prune: prune, merge: merge, load: load };
});
