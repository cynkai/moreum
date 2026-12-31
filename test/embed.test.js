'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { site, CODE } = require('./site.js'), W = require('../js/words.js'), F = require('../js/face.js');
const S = 1000, MIN = 60 * S, H = 60 * MIN, D = 24 * H;
const ROOT = path.join(__dirname, '..');

test('away: the tab wears its face, and the lights go out one by one', () => {
  const s = site().wait(3 * S).hide();
  assert.equal(s.title(), 'Notes on rain'); assert.deepEqual(s.icons(), ['/drop.svg']);        // not at once: a glance elsewhere is nothing
  const seen = [2, 6, 31, 181, 901].map((t, i, all) => { s.wait((t - (all[i - 1] || 0)) * S); assert.equal(s.icons().length, 1); assert.match(s.icons()[0], /^data:image\/svg/); return s.title(); });
  assert.deepEqual(seen, ['●●●● Notes on rain', '●●●○ Notes on rain', '●●○○ Notes on rain', '●○○○ Notes on rain', '? Notes on rain']);
});

test('back: your icons and your title are as they were, at once', () => {
  const yours = [{ rel: 'icon', href: '/a.svg', type: 'image/svg+xml' }, { rel: 'Shortcut Icon', href: '/b.ico' }, { rel: 'apple-touch-icon', href: '/c.png' }, { rel: 'stylesheet', href: '/d.css' }];
  const s = site({ icons: yours }).wait(S), before = s.head.children.map(l => l.rel + ' ' + l.href);
  for (const ms of [500, 3 * S, 40 * S, 2 * H]) { s.hide().wait(ms).show(); assert.deepEqual(s.head.children.map(l => l.rel + ' ' + l.href), before, ms + ' ms'); assert.equal(s.title(), 'Notes on rain'); s.wait(20 * S); }
});

test('a page that names no icon gets the one a browser would take', () => {
  const s = site({ icons: [] }).wait(S); s.hide().wait(10 * S); assert.match(s.icons()[0], /^data:/); s.show(); assert.deepEqual(s.icons(), ['/favicon.ico']);
  s.wait(30 * S).hide().wait(2 * MIN); assert.equal(s.icons().length, 1); assert.match(s.icons()[0], /^data:/); s.show(); assert.deepEqual(s.icons(), ['/favicon.ico']);
});

test('a title that your page changes in the meantime is yours, not its own', () => {
  const s = site().wait(S).hide().wait(2 * S).rename('(1) Notes on rain').wait(5 * S); assert.equal(s.title(), '●●●○ (1) Notes on rain'); s.show(); assert.equal(s.title(), '(1) Notes on rain');
  s.wait(20 * S).hide().wait(7 * S).rename('(2) Notes on rain').show(); assert.equal(s.title(), '(2) Notes on rain');
  const around = site({ title: 'Win $& now? Yes' }).wait(S).hide().wait(3 * S); around.rename('(1) ' + around.title()).wait(4 * S); assert.equal(around.title(), '●●●○ (1) Win $& now? Yes');
  around.rename('(2) ' + around.title()).show(); assert.equal(around.title(), '(2) (1) Win $& now? Yes');
  const none = site({ title: '' }).wait(S).hide().wait(40 * S); assert.equal(none.title(), '●●○○'); none.show(); assert.equal(none.title(), '');
});

test('it begins as other pets do, takes it back, and says how long it has no record of', () => {
  for (const lang of ['en', 'ko']) {
    const s = site({ lang }).wait(S).gone(12 * S), slip = W.slips[lang][0];
    assert.ok(s.said.includes(slip), 'begins'); assert.ok(s.said.lastIndexOf('') > s.said.indexOf(slip), 'takes it back');
    for (const x of s.said) assert.doesNotMatch(x, /missed you|보고 싶었어/);
    assert.equal(s.says(), W.say(lang, 'back', { ms: 12 * S })); assert.equal(s.said.at(-1), s.says());
    s.wait(12 * S); assert.equal(s.corner(), null, 'and it goes away by itself');
  }
});

test('it says nothing here that it would not say at home, where every sentence is held to the rule', () => {
  for (const lang of ['en', 'ko']) for (const first of [false, true]) for (const ms of [5, 59.9, 60, 61, 720, 3599, 3600, 3660, 11100, 86399, 86400, 90000, 187200, 1e6].map(s => Math.round(s * S))) {
    const s = site({ lang }).wait(S); if (!first) s.gone(6 * S).wait(20 * S); if (!first && ms < MIN) continue;
    const text = s.gone(ms).says(), like = 12 * MIN, home = ms < MIN ? [W.say(lang, 'back', { ms })] : [0, 1].map(pick => W.say(lang, 'back', { ms: like }, pick).replace(W.span[lang](like), W.span[lang](ms)));
    assert.ok(home.includes(text), ms + ': ' + text);
  }
});

test('its face is the same as at home', () => {
  const colours = { '#2b2540': '#', '#ffcf4d': 'y', '#fffdf6': 'w' };
  const home = state => { const rows = Array.from({ length: 16 }, () => Array(16).fill(' ')); let c; F.draw({ clearRect() {}, set fillStyle(v) { c = v; }, fillRect(x, y) { rows[y][x] = colours[c]; } }, 16, state); return rows.map(r => r.join('')).join('\n'); };
  const here = paths => { const rows = Array.from({ length: 16 }, () => Array(16).fill(' ')); for (const [fill, d] of paths) for (const [, x, y, n] of d.matchAll(/M(\d+) (\d+)h(\d+)v1h-\3z/g)) for (let i = 0; i < +n; i++) rows[y][+x + i] = colours[fill]; return rows.map(r => r.join('')).join('\n'); };
  const s = site().wait(S).hide();
  [2, 6, 31, 181, 901].forEach((t, i, all) => { s.wait((t - (all[i - 1] || 0)) * S); assert.equal(here([...decodeURIComponent(s.icons()[0]).matchAll(/fill="([^"]+)" d="([^"]+)"/g)].map(m => [m[1], m[2]])), home(F.away(4 - i))); });
  const paths = () => s.part('svg').children.map(p => [p.getAttribute('fill'), p.getAttribute('d')]);
  s.show().wait(500); assert.equal(here(paths()), home({ lights: 4, eyes: 'open', mouth: 'oh' })); s.wait(6 * S); assert.equal(here(paths()), home({ lights: 4, eyes: 'open', mouth: 'smile' }));
});

test('it does not get in the way: once for a short absence, then only for a minute or more', () => {
  const s = site().wait(S); assert.equal(s.gone(4 * S).corner(), null, '4 seconds are not worth a word'); assert.ok(s.gone(20 * S).corner());
  s.wait(20 * S); assert.equal(s.gone(40 * S).corner(), null); assert.ok(s.gone(2 * MIN).corner());
  s.part('button').fire('click'); assert.equal(s.corner(), null, 'sent away');
  s.gone(3 * MIN); assert.ok(s.corner()); s.hide(); assert.equal(s.corner(), null, 'nobody there to speak to');
});

test('whoever reads is not hurried', () => {
  const s = site().wait(S).gone(2 * MIN); s.part('div', 'box').fire('mouseenter'); s.wait(5 * MIN); assert.ok(s.corner());
  s.part('div', 'box').fire('mouseleave'); s.wait(3 * S); assert.equal(s.corner(), null);
});

test('opened in the background: whom it has not met it cannot miss, not even by mistake', () => {
  const s = site({ visible: false }).wait(10 * MIN); assert.equal(s.title(), 'Notes on rain'); assert.deepEqual(s.icons(), ['/drop.svg']);
  s.show().wait(5 * S); assert.equal(s.corner(), null); assert.ok(s.gone(MIN).corner());
});

test('a clock that is set back, a script that stands there twice', () => {
  const s = site().wait(S).hide().wait(30 * S).setClock(-2 * H).show().wait(5 * S); assert.equal(s.corner(), null); assert.equal(s.title(), 'Notes on rain');
  const two = site(); two.put(); two.wait(S).gone(MIN); assert.equal(two.html.children.filter(c => c.hasAttribute('data-moreum-pet')).length, 1);
});

test('the options, and the language of the page it stands on', () => {
  assert.match(site({ data: { lang: 'ko' } }).wait(S).gone(MIN).says(), /기록이 없어/); assert.match(site({ lang: 'ko-KR' }).wait(S).gone(MIN).says(), /기록이 없어/);
  assert.match(site({ lang: 'de' }).wait(S).gone(MIN).says(), /without a record/); assert.match(site({ lang: '', browser: 'ko' }).wait(S).gone(MIN).says(), /기록이 없어/);
  const quiet = site({ data: { say: 'no' } }).wait(S).hide().wait(MIN); assert.equal(quiet.title(), '●●○○ Notes on rain'); assert.equal(quiet.show().wait(5 * S).corner(), null);
  assert.ok(site({ data: { side: 'left' } }).wait(S).gone(MIN).part('div', 'left')); assert.equal(site().wait(S).gone(MIN).part('div', 'left'), null);
  assert.equal(site().wait(S).gone(MIN).part('a').href, 'https://cynkai.github.io/moreum/'); assert.equal(site({ data: { link: 'no' } }).wait(S).gone(MIN).part('a'), null);
});

test('without motion it says it at once, and does not begin with what it has to take back', () => {
  const s = site({ calm: true }).wait(S).hide().wait(20 * S).show().wait(400); assert.equal(s.says(), W.say('en', 'back', { ms: 20 * S })); assert.deepEqual(s.said, [s.says()]);
});

test('it changes nothing on the page as long as the visitor is there', () => {
  const s = site(), before = JSON.stringify([s.html.attributes, s.head.children.map(l => [l.rel, l.href]), s.title()]); s.wait(H);
  assert.equal(JSON.stringify([s.html.attributes, s.head.children.map(l => [l.rel, l.href]), s.title()]), before); assert.equal(s.corner(), null);
});

test('it sends nothing, keeps nothing, and leaves no name behind', () => {
  const code = CODE.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(code, /fetch|XMLHttp|WebSocket|EventSource|sendBeacon|\bimport\b|cookie|[sS]torage|indexedDB|postMessage|innerHTML|eval|Function\(/);
  assert.deepEqual([...code.matchAll(/https?:\/\/[^'" ]+/g)].map(m => m[0]).filter(u => !u.startsWith('http://www.w3.org/')), ['https://cynkai.github.io/moreum/']);
  assert.equal(site().wait(S).gone(MIN).newNames(), 0);
});

test('it is read correctly on a page that does not name its encoding', () => {
  // Without a mark at its start, such a page reads the file in its own old encoding, and ● and every Korean letter break.
  assert.deepEqual([...fs.readFileSync(path.join(ROOT, 'moreum.js')).subarray(0, 3)], [0xEF, 0xBB, 0xBF], 'the byte order mark at the start of moreum.js is gone');
});

test('the line in the READMEs loads this very file', () => {
  const hash = 'sha384-' + crypto.createHash('sha384').update(fs.readFileSync(path.join(ROOT, 'moreum.js'))).digest('base64');
  for (const f of ['README.md', 'README.ko.md']) {
    const line = /<script src="https:\/\/cdn\.jsdelivr\.net\/gh\/cynkai\/moreum@(\d+\.\d+\.\d+)\/moreum\.js" integrity="([^"]+)" crossorigin="anonymous" defer><\/script>/.exec(fs.readFileSync(path.join(ROOT, f), 'utf8'));
    assert.ok(line, f + ' has the line');
    assert.equal(line[2], hash, 'moreum.js has changed. A published version never changes: raise the version in both READMEs, put this hash there, and tag it.');
  }
});
