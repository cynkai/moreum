'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { open, ROOT } = require('./page.js'), W = require('../js/words.js');
const S = 1000, MIN = 60 * S, H = 60 * MIN;
/** Away for `ms` and back, until it has finished speaking. */
const gone = (tab, ms) => tab.hide().wait(ms).show().wait(12 * S);

test('the first visit: it knows one thing, and says what to try', () => {
  const tab = open().wait(5 * S);
  assert.equal(tab.says(), 'Hello. I know one thing so far: you are here.');
  assert.equal(tab.title(), 'Moreum'); assert.equal(tab.lights(), 4);
  assert.equal(tab.elements.tip.hidden, false); assert.equal(tab.elements.ask.hidden, true);
});

test('out of view its lights run out up in the tab, and it says nothing', () => {
  const tab = open().wait(5 * S), before = tab.said.length; tab.hide();
  const seen = [1, 6, 31, 181, 901].map((s, i, all) => { tab.wait((s - (all[i - 1] || 0)) * S); return tab.title(); });
  assert.deepEqual(seen, ['●●●● Moreum', '●●●○ Moreum', '●●○○ Moreum', '●○○○ Moreum', '? Moreum']);
  assert.ok(tab.said.slice(before).every(x => x === 'Hello. I know one thing so far: you are here.'));
});

test('back: it begins as other pets do, takes it back, and says how much is missing', () => {
  for (const lang of ['en', 'ko']) {
    const tab = open({ lang }).wait(5 * S), from = tab.said.length; gone(tab, 12 * S);
    const typed = tab.said.slice(from), slip = W.slips[lang][0];
    assert.ok(typed.includes(slip), 'begins with “' + slip + '”');
    assert.ok(typed.lastIndexOf('') > typed.indexOf(slip), 'and takes it back to nothing');
    assert.ok(tab.says().includes(W.span[lang](12 * S)), tab.says());
    for (const x of typed) assert.doesNotMatch(x, /missed you|보고 싶었어/);
    assert.equal(tab.title(), lang === 'ko' ? '모름이' : 'Moreum'); assert.equal(tab.lights(), 4);
    assert.equal(tab.elements.tip.hidden, true); assert.equal(tab.elements.ask.hidden, false);
  }
});

test('leaving in the middle of a slip does not leave it standing', () => {
  const tab = open().wait(5 * S).hide().wait(20 * S).show().wait(500);
  assert.match(tab.says(), /^I m/);
  tab.hide(); assert.match(tab.says(), /20 seconds/);
});

test('it does not do that every time', () => {
  const tab = open().wait(5 * S); gone(tab, 20 * S); const from = tab.said.length; gone(tab, 20 * S);
  const slips = tab.said.slice(from).filter(x => W.slips.en.includes(x)); assert.equal(slips.length, 0);
});

test('closed and opened again: it goes on from the last thing it saw', () => {
  const first = open().wait(10 * S).close();
  const tab = open({ store: first.store, at: first.now() + 3 * H }).wait(12 * S);
  assert.match(tab.says(), /The last thing I know is from 14:00\. Then 3 hours of nothing/);
});

test('a computer asleep: it does not take that time for time with you', () => {
  const tab = open().wait(10 * S).wait(40 * MIN, true).wait(12 * S);
  assert.match(tab.said.join('\n'), /I did not run for 40 minutes/);
});

test('nothing moves: it becomes less sure, and a movement is enough', () => {
  const tab = open().wait(61 * S); assert.equal(tab.lights(), 3); tab.wait(4 * S);
  assert.equal(tab.says(), 'The tab is in front. Whether you are, I cannot tell.');
  tab.wait(30 * MIN); assert.equal(tab.lights(), 0); assert.equal(tab.says(), 'I do not know whether you are here.');
  tab.move(5, 5).wait(3 * S); assert.equal(tab.lights(), 4); assert.equal(tab.says(), 'Something moved. So you are here.');
});

test('answers come from the record', () => {
  const tab = open().wait(5 * S); gone(tab, 12 * MIN);
  const answer = n => tab.ask(n).wait(8 * S).says();
  assert.equal(answer(0), 'I was not there to miss you. My record has a hole, that is all: 12 minutes.');
  assert.equal(answer(3), 'I have nothing on record that would tell. You could pet me.');
  tab.elements.pet.click(); tab.wait(3 * S); assert.match(tab.says(), /I noticed that\. 14:1\d, it is on record\./);
  tab.elements.pet.click(); tab.wait(3 * S); assert.equal(tab.says(), 'That was number 2 today. All on record.');
  assert.equal(answer(3), 'You petted me 2 times today. That is what I can vouch for.');
  assert.match(answer(4), /I first saw you today at 14:00\. I have seen you for \d+ (?:seconds|minutes?), and my record lacks 12 minutes\./);
});

test('a memory it cannot read, a clock set back, a browser that keeps nothing', () => {
  assert.match(open({ store: new Map([['moreum', '{broken']]) }).wait(8 * S).says(), /I cannot read it any more/);
  const tab = open().wait(10 * S).hide(); tab.setClock(tab.now() - 2 * H).show().wait(12 * S);
  assert.equal(tab.says(), 'My clock says it is earlier than it was. How long you were gone, I cannot tell.');
  const none = open({ blocked: true }).wait(5 * S);
  assert.match(none.says(), /^Hello/); assert.match(none.elements.foot.textContent, /does not let it keep anything/);
  assert.match(gone(none, 20 * S).says(), /20 seconds/);
});

test('open twice: what the other tab saw is no gap', () => {
  const a = open().wait(10 * S), b = open({ store: a.store, at: a.now() }).wait(5 * S);
  a.hide().wait(MIN); b.wait(MIN); a.hearFrom(b).show().wait(12 * S);
  assert.doesNotMatch(a.said.slice(-400).join('\n'), /1 minute/);
});

test('two windows side by side: a touch in one is not lost when the other saves', () => {
  const a = open().wait(3 * S), b = open({ store: a.store, at: a.now() }).wait(3 * S); a.wait(3 * S);
  b.elements.pet.click(); a.hearFrom(b).wait(10 * S);
  assert.equal(JSON.parse(a.store.get('moreum')).pets.length, 1);
});

test('a browser that does not tell: it looks for itself', () => {
  const tab = open({ visible: false }).wait(3 * S); assert.equal(tab.says(), '');
  tab.quietly('visible').wait(5 * S); assert.match(tab.says(), /^Hello/);
  tab.quietly('hidden').wait(40 * S); assert.equal(tab.title(), '●●○○ Moreum');
});

test('it forgets when asked to, all of it', () => {
  const tab = open().wait(5 * S); gone(tab, MIN); tab.elements.forget.click(); tab.wait(5 * S);
  assert.match(tab.says(), /^Hello/); assert.equal(tab.elements.tip.hidden, false);
  assert.equal(JSON.parse(tab.store.get('moreum')).seen.length, 1);
});

test('without motion it speaks at once and does not begin with what it has to take back', () => {
  const tab = open({ calm: true }); assert.match(tab.says(), /^Hello/); tab.hide().wait(20 * S).show();
  assert.match(tab.says(), /20 seconds/); assert.ok(!tab.said.some(x => W.slips.en.includes(x)));
});

test('language: by the browser, by the address, and every element has its text', () => {
  assert.match(open({ lang: 'ko-KR' }).wait(5 * S).says(), /^안녕/); assert.match(open({ lang: 'fr' }).wait(5 * S).says(), /^Hello/);
  assert.match(open({ lang: 'fr', search: '?lang=ko' }).wait(5 * S).says(), /^안녕/);
  assert.equal(open({ lang: 'en' }).elements.own.href, 'demo.html'); assert.equal(open({ lang: 'ko' }).elements.own.href, 'demo.ko.html');
  const tab = open({ lang: 'ko' }); for (const id of ['name', 'line', 'tip', 'dayTitle', 'foot', 'forget', 'lang', 'code', 'own']) assert.ok(tab.elements[id].textContent, id);
});

test('it has no way to send anything', () => {
  const page = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), code = ['memory', 'words', 'face', 'app'].map(f => fs.readFileSync(path.join(ROOT, 'js', f + '.js'), 'utf8')).join('\n');
  assert.doesNotMatch(code, /fetch|XMLHttp|WebSocket|EventSource|sendBeacon|importScripts|https?:|Notification/);
  const policy = /Content-Security-Policy" content="([^"]+)"/.exec(page)[1];
  assert.match(policy, /default-src 'none'/); assert.doesNotMatch(policy, /connect-src|https?:|\*|unsafe/);
  // One address stands in the page, and it is a link that a person has to follow. The page loads nothing from elsewhere.
  const addresses = [...page.matchAll(/<(\w+)\b[^>]*?\s(?:src|srcset|href|action)="((?:https?:)?\/\/[^"]+)"/g)].map(m => m[1] + ' ' + m[2]);
  assert.deepEqual(addresses, ['a https://github.com/cynkai/moreum']);
});
