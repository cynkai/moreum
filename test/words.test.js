'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const W = require('../js/words.js');
const S = 1000, MIN = 60 * S, H = 60 * MIN, D = 24 * H, NOW = new Date(2027, 0, 3, 18, 42).getTime();
const LANGS = ['en', 'ko'];

/** Every sentence it can say, with what it knew when it said it. */
function everything(lang) {
  const out = [], add = (kind, facts, text) => out.push({ kind, facts, text });
  const lengths = [1, 3, 4.9, 5, 10, 59, 60, 61, 720, 3599, 3600, 3661, 11100, 86399, 86400, 90000, 187200, 1e6].map(s => s * S);
  for (const kind of ['hello', 'moved', 'clock', 'lost']) add(kind, {}, W.say(lang, kind, {}));
  for (const ms of lengths) {
    for (let pick = 0; pick < 4; pick++) add('back', { ms }, W.say(lang, 'back', { ms, from: NOW - ms, now: NOW }, pick));
    add('stopped', { ms }, W.say(lang, 'stopped', { ms, from: NOW - ms, now: NOW }));
  }
  for (const lights of [0, 1, 2, 3]) add('still', { lights }, W.say(lang, 'still', { lights }));
  for (const pets of [1, 2, 7, 40]) add('petted', { pets }, W.say(lang, 'petted', { pets, now: NOW }));
  for (const q of W.ask(lang)) for (const ms of [null, 10 * S, 12 * MIN, 30 * H]) for (const pets of [0, 1, 5]) for (const age of [MIN, 5 * H, 26 * H, 12 * D]) {
    const facts = { ms, pets, now: NOW, born: NOW - age, seen: age / 3, missing: age - age / 3 };
    add('answer ' + q.id, facts, W.answer(lang, q.id, facts));
  }
  return out;
}

// What a pet that was not there cannot know. "I was not there to miss you" is a denial and allowed.
const CLAIMS = {
  en: /\bI (?:really |also )?(?:missed|waited|worried|slept|dreamed|cried|played|got bored|was (?:so |very |a bit )?(?:lonely|sad|bored|alone|scared|hungry|happy|worried))\b|\bmissed you\b|\bfelt\b|\byou (?:were (?:working|busy|asleep|out(?! of my sight))|forgot me|left me)\b|\bwhere were you\b|\bfinally\b/i,
  ko: /보고 싶었(?:어|다)|외로웠|기다렸|심심했|슬펐|걱정했|무서웠|잤어|꿈|놀았|어디 갔(?:다|었)|왜 이제|드디어|그리웠/
};

test('it never says how it was while it could not see, nor what you did', () => {
  for (const lang of LANGS) for (const s of everything(lang)) assert.doesNotMatch(s.text, CLAIMS[lang], s.kind + ': ' + s.text);
});

test('the check above would notice', () => {
  for (const lie of ['I missed you!', 'I was so lonely.', 'I waited all day.', 'Finally! Where were you?']) assert.match(lie, CLAIMS.en);
  for (const lie of ['보고 싶었어!', '너무 외로웠어.', '하루 종일 기다렸어.', '왜 이제 왔어?']) assert.match(lie, CLAIMS.ko);
});

test('no number that is not in its record', () => {
  for (const lang of LANGS) for (const s of everything(lang)) {
    const f = s.facts, known = [W.moment(NOW, NOW, lang)];
    for (const k of ['ms', 'seen', 'missing']) if (f[k]) known.push(W.span[lang](f[k]));
    if (f.ms) known.push(W.moment(NOW - f.ms, NOW, lang)); if (f.born) known.push(W.moment(f.born, NOW, lang)); if (f.pets) known.push(String(f.pets));
    const allowed = known.join(' ').match(/\d+/g) || [];
    for (const n of s.text.match(/\d+/g) || []) assert.ok(allowed.includes(n), s.kind + ': ' + n + ' in “' + s.text + '”');
  }
});

test('every return names the size of the gap', () => {
  for (const lang of LANGS) for (const s of everything(lang)) if (s.kind === 'back' || s.kind === 'stopped') assert.ok(s.text.includes(W.span[lang](s.facts.ms)), s.text);
});

test('sentences are whole and short', () => {
  for (const lang of LANGS) for (const s of everything(lang)) {
    assert.doesNotMatch(s.text, /undefined|NaN|null|\{|\}|  /, s.text); assert.match(s.text, /[.?]$/, s.text);
    assert.ok(s.text.length <= 150, s.text.length + ': ' + s.text);
  }
});

test('what other pets say is begun and never finished', () => {
  for (const lang of LANGS) for (const slip of W.slips[lang]) { assert.doesNotMatch(slip, /[.!?]$/); if (lang === 'en') assert.doesNotMatch(slip, /missed you|lonely|all day/); else assert.doesNotMatch(slip, /(어|다)$/); }
});

test('both languages can say and answer the same', () => {
  const kinds = l => Object.keys(W.all.say[l]).sort().join(); assert.equal(kinds('en'), kinds('ko'));
  assert.deepEqual(W.ask('en').map(q => q.id), W.ask('ko').map(q => q.id));
});

test('lengths are rounded down, never up', () => {
  assert.deepEqual([999, 59999, 60000, 3599999, 3600000, 86399999, 86400000, 90000000].map(W.span.en),
    ['0 seconds', '59 seconds', '1 minute', '59 minutes', '1 hour', '23 hours 59 minutes', '1 day', '1 day 1 hour']);
  assert.deepEqual([3000, 720000, 11100000, 86400000, 187200000].map(W.span.ko), ['3초', '12분', '3시간 5분', '하루', '2일 4시간']);
});

test('days have names a person would use', () => {
  const at = (y, m, d, h, mi) => new Date(y, m, d, h, mi).getTime(), now = at(2027, 0, 1, 0, 5);
  assert.equal(W.moment(at(2026, 11, 31, 23, 58), now, 'en'), 'yesterday at 23:58'); assert.equal(W.moment(at(2026, 11, 28, 9, 3), now, 'en'), '28 December at 09:03');
  assert.equal(W.moment(at(2026, 11, 31, 23, 58), now, 'ko'), '어제 23:58'); assert.equal(W.moment(now, now, 'ko'), '00:05');
});
