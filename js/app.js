/* =============================================================================
 * app.js — it lives in this tab
 * -----------------------------------------------------------------------------
 * What it can notice, all of it:
 *   the tab comes into view or goes out of view      (visibilitychange, pagehide)
 *   something moves in the tab                       (pointer, keys, scrolling)
 *   it did not run although the tab was in view      (its own heartbeat, once a second)
 * While it is out of view it notices nothing. Only its lights run out, up there in the tab.
 * ========================================================================== */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var KEY = 'moreum', KEY_LANG = 'moreum_lang';
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---- texts of the page (what it says itself stands in words.js) ----------- */
  var PAGE = {
    en: {
      name: 'Moreum', line: 'A pet that does not know what happened while you were away, and says so.',
      tip: 'Now go to another tab for ten seconds, and watch my face up there. Then come back.',
      tipPhone: 'Now go to another app for ten seconds. Then come back.',
      pet: 'Pet it', lights: 'Sure that you are here: {n} of 4', day: 'Today, as far as it knows',
      sums: 'seen {seen} · no record {missing}', sumsAll: 'seen {seen}', now: 'now', seen: 'seen', missing: 'no record',
      foot: 'It knows when this tab is in front and when something moves in it. That stays in this browser, and it has no way to send it anywhere. Moreum (모름) is Korean for “not knowing”.',
      noStore: 'This browser does not let it keep anything. When you close the tab, it forgets.',
      forget: 'Let it forget everything', sure: 'It will forget that it ever saw you. Go on?', lang: '한국어', code: 'Source code', own: 'Put it on your own site', ownPage: 'demo.html'
    },
    ko: {
      name: '모름이', line: '당신이 없는 동안의 일은 모르고, 모른다고 말하는 아이.',
      tip: '이제 다른 탭에 10초만 가 보세요. 위쪽 탭의 얼굴을 지켜보다가 돌아오세요.',
      tipPhone: '이제 다른 앱에 10초만 갔다가 돌아와 보세요.',
      pet: '쓰다듬기', lights: '당신이 여기 있다는 확신: 4칸 중 {n}칸', day: '오늘, 아는 데까지',
      sums: '본 시간 {seen} · 기록 없음 {missing}', sumsAll: '본 시간 {seen}', now: '지금', seen: '봄', missing: '기록 없음',
      foot: '이 탭이 앞에 있는지, 그 안에서 뭔가 움직이는지만 압니다. 기록은 이 브라우저에만 남고, 어디로도 보낼 방법이 없습니다.',
      noStore: '이 브라우저에서는 아무것도 간직할 수 없습니다. 탭을 닫으면 잊습니다.',
      forget: '모두 잊게 하기', sure: '당신을 본 적이 있다는 것까지 모두 잊습니다. 계속할까요?', lang: 'English', code: '소스 코드', own: '내 사이트에 넣기', ownPage: 'demo.ko.html'
    }
  };
  function stored(key) { try { return window.localStorage.getItem(key); } catch (e) { return null; } }
  var lang = (function () {
    var asked = /[?&]lang=(en|ko)\b/.exec(window.location.search), kept = stored(KEY_LANG);
    return asked ? asked[1] : PAGE[kept] ? kept : /^ko\b/i.test(window.navigator.language || '') ? 'ko' : 'en';
  })();
  var t = PAGE[lang];
  function fill(text, values) { return text.replace(/\{(\w+)\}/g, function (all, k) { return values[k]; }); }

  /* ---- state ---------------------------------------------------------------- */
  var clock = function () { return Date.now(); };
  var first = Memory.load(stored(KEY), clock()), memory = first.m, lost = first.lost;
  var inView = false, keeps = true;
  var sign = clock();            // the last sign of you
  var since = clock();           // out of view since
  var lastGap = null;            // the last time it has no record of
  var shown = { lights: Memory.LIGHTS, eyes: 'open', mouth: 'line', look: [0, 0] };
  var fading = null, mood = null;

  function save() {
    try { window.localStorage.setItem(KEY, JSON.stringify(Memory.prune(memory, clock()))); keeps = true; }
    catch (e) { keeps = false; }
  }
  function midnight() { var d = new Date(clock()); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function facts() {
    var now = clock(), all = Memory.totals(memory, now);
    return { now: now, born: memory.born, ms: lastGap && lastGap.ms, pets: Memory.petsSince(memory, midnight()), seen: all.seen, missing: all.missing };
  }

  /* ---- drawing -------------------------------------------------------------- */
  function face() { Face.draw($('face').getContext('2d'), 256, shown); }
  function tab(state, title) { $('icon').href = Face.icon(state); document.title = title; }
  function lights(n) {
    shown.lights = n;
    Array.prototype.forEach.call($('lights').children, function (l, i) { l.className = i < n ? 'on' : ''; });
    $('lights').setAttribute('aria-label', fill(t.lights, { n: n }));
  }
  function day() {
    var now = clock(), parts = Memory.stretch(memory, midnight(), now), seen = Memory.sum(parts, true), missing = Memory.sum(parts, false);
    var strip = $('strip'); strip.textContent = '';
    parts.forEach(function (p) {
      var i = document.createElement('i'); i.className = p.seen ? 'seen' : ''; i.style.flexGrow = p.to - p.from;
      i.title = Words.moment(p.from, now, lang) + ' – ' + Words.moment(p.to, now, lang) + ': ' + (p.seen ? t.seen : t.missing);
      strip.appendChild(i);
    });
    $('dayStart').textContent = Words.moment(Math.max(memory.born, midnight()), now, lang);
    $('daySums').textContent = fill(missing >= 1000 ? t.sums : t.sumsAll, { seen: Words.span[lang](seen), missing: Words.span[lang](missing) });
    $('dayNow').textContent = t.now;
  }
  function page() {
    document.documentElement.lang = lang;
    $('name').textContent = t.name; $('line').textContent = t.line; $('dayTitle').textContent = t.day;
    $('forget').textContent = t.forget; $('lang').textContent = t.lang; $('code').textContent = t.code; $('own').textContent = t.own; $('own').href = t.ownPage; $('pet').setAttribute('aria-label', t.pet);
    var phone = window.matchMedia && window.matchMedia('(pointer: coarse)').matches, met = memory.seen.length > 1 || memory.older > 0;
    $('tip').textContent = phone ? t.tipPhone : t.tip; $('tip').hidden = met; $('ask').hidden = !met;
    $('foot').textContent = keeps ? t.foot : t.noStore;
  }

  /* ---- speaking ------------------------------------------------------------- */
  var speech = 0, saying = '';
  function hush() { window.clearTimeout(speech); $('says').textContent = saying; }
  /** Types a sentence. `slip` is what other pets say: it begins with that, stops, and takes it back. */
  function say(text, slip) {
    window.clearTimeout(speech);
    saying = text; $('heard').textContent = text;
    if (calm || !inView) { hush(); return; }
    var steps = [], i;
    if (slip) {
      for (i = 1; i <= slip.length; i++) steps.push([slip.slice(0, i), 55]);
      steps[steps.length - 1][1] = 750;
      for (i = slip.length - 1; i >= 0; i--) steps.push([slip.slice(0, i), 22]);
      steps[steps.length - 1][1] = 350;
    }
    for (i = 1; i <= text.length; i++) steps.push([text.slice(0, i), 24]);
    (function next() {
      var step = steps.shift(); if (!step) return;
      $('says').textContent = step[0];
      speech = window.setTimeout(next, step[1]);
    })();
  }

  /* ---- moods ---------------------------------------------------------------- */
  function show(eyes, mouth, ms) {
    window.clearTimeout(mood); shown.eyes = eyes; shown.mouth = mouth; face();
    if (ms) mood = window.setTimeout(rest, ms);
  }
  function rest() { var n = shown.lights; show(n === 0 ? 'shut' : n < 3 ? 'blink' : 'open', n === 4 ? 'smile' : 'line'); }
  function blink() {
    if (inView && shown.eyes === 'open') show('blink', shown.mouth, 140);
    window.setTimeout(blink, 2600 + Math.random() * 3600);
  }
  function hop() { var r = $('pet'); r.classList.remove('hop'); void r.offsetWidth; r.classList.add('hop'); }

  /* ---- noticing ------------------------------------------------------------- */
  function arrive() {
    if (inView) return;
    var now = clock(), kept = stored(KEY);
    if (kept) { var other = Memory.load(kept, now); if (!other.lost) memory = Memory.merge(memory, other.m); }
    var isFirst = !memory.seen.length, gap = Memory.look(memory, now), n = memory.seen.length;
    inView = true; sign = now; window.clearTimeout(fading);
    lights(Memory.LIGHTS); save(); page(); day();
    tab({ lights: 4, eyes: 'open', mouth: 'smile' }, t.name);
    if (lost) { lost = false; say(Words.say(lang, 'lost', {})); rest(); return; }
    if (isFirst) { say(Words.say(lang, 'hello', {})); rest(); return; }
    if (gap) meet(gap, n); else rest();
  }
  /** You are back: four lights, three times, as on the board it comes from. */
  function meet(gap, n) {
    if (gap.ms) lastGap = gap;
    $('lights').classList.remove('greet'); void $('lights').offsetWidth; $('lights').classList.add('greet');
    show('open', 'oh', 1400); hop();
    // The first time, and then now and again. Every time would make it a trick.
    var slips = Words.slips[lang], slip = null;
    if (gap.why === 'away' && gap.ms >= 5000) slip = n === 2 ? slips[0] : n % 5 === 0 ? slips[n / 5 % slips.length] : null;
    var kind = gap.why === 'away' ? 'back' : gap.why;
    say(Words.say(lang, kind, { ms: gap.ms, from: gap.from, now: clock() }, n), slip);
  }
  function depart() {
    if (!inView) return;
    inView = false; since = clock();
    Memory.leave(memory, since); save(); hush(); window.clearTimeout(mood);
    fade();
  }
  /** Out of view: one light after the other goes out, up in the tab. */
  function fade() {
    window.clearTimeout(fading); if (inView) return;
    var gone = clock() - since, n = Memory.lights(gone, true), wait = Memory.untilNext(gone, true);
    lights(n); tab(Face.away(n), (n ? '●●●●'.slice(0, n) + '○○○○'.slice(n) : '?') + ' ' + t.name);
    if (wait !== null) fading = window.setTimeout(fade, wait + 50);
  }
  function heartbeat() {
    // Browsers have been seen to change this without telling. Better to look than to be wrong about it.
    if ((document.visibilityState === 'visible') !== inView) { if (inView) depart(); else arrive(); }
    if (!inView) return;
    var now = clock(), gap = Memory.beat(memory, now);
    if (gap) { sign = now; lights(Memory.LIGHTS); meet(gap, memory.seen.length); page(); }
    var n = Memory.lights(now - sign, false);
    if (n !== shown.lights) { lights(n); rest(); say(Words.say(lang, 'still', { lights: n })); }
    if (Math.floor(now / 1000) % 5 === 0) save();
    day();
  }
  function moved() {
    if (!inView) return;
    sign = clock();
    if (shown.lights < Memory.LIGHTS) { lights(Memory.LIGHTS); rest(); say(Words.say(lang, 'moved', {})); }
  }
  function follow(e) {
    moved();
    var box = $('face').getBoundingClientRect(), dx = e.clientX - (box.left + box.width / 2), dy = e.clientY - (box.top + box.height / 2);
    var look = [Math.abs(dx) < box.width / 2 ? 0 : dx < 0 ? -1 : 1, Math.abs(dy) < box.height / 2 ? 0 : dy < 0 ? -1 : 1];
    if (look[0] !== shown.look[0] || look[1] !== shown.look[1]) { shown.look = look; face(); }
  }

  /* ---- wiring --------------------------------------------------------------- */
  Words.ask(lang).forEach(function (q) {
    var b = document.createElement('button'); b.type = 'button'; b.textContent = q.text;
    b.addEventListener('click', function () { say(Words.answer(lang, q.id, facts())); });
    $('ask').appendChild(b);
  });
  $('pet').addEventListener('click', function () {
    var now = clock(); if (!Memory.pet(memory, now)) return;
    save(); show('glad', 'smile', 1500); hop(); say(Words.say(lang, 'petted', { pets: Memory.petsSince(memory, midnight()), now: now }));
  });
  $('forget').addEventListener('click', function () {
    if (!window.confirm(t.sure)) return;
    try { window.localStorage.removeItem(KEY); } catch (e) { /* nothing was kept */ }
    memory = Memory.fresh(clock()); lastGap = null; inView = false; arrive();
  });
  $('lang').addEventListener('click', function () {
    try { window.localStorage.setItem(KEY_LANG, lang === 'ko' ? 'en' : 'ko'); } catch (e) { /* then only by address */ }
    window.location.href = window.location.pathname + (stored(KEY_LANG) ? '' : '?lang=' + (lang === 'ko' ? 'en' : 'ko'));
  });
  ['pointermove', 'pointerdown'].forEach(function (name) { window.addEventListener(name, follow, { passive: true }); });
  ['keydown', 'wheel', 'touchmove'].forEach(function (name) { window.addEventListener(name, moved, { passive: true }); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') arrive(); else depart(); });
  window.addEventListener('pagehide', depart);
  window.addEventListener('pageshow', function (e) { if (e.persisted && document.visibilityState === 'visible') arrive(); });
  window.addEventListener('storage', function (e) {
    if (e.key !== KEY) return;
    if (e.newValue === null) { memory = Memory.fresh(clock()); return; }
    var other = Memory.load(e.newValue, clock()); if (!other.lost) memory = Memory.merge(memory, other.m);
  });
  window.setInterval(heartbeat, 1000);

  page(); lights(0); blink();
  if (document.visibilityState === 'visible') arrive();
  else { since = Memory.last(memory) || clock(); fade(); face(); }
})();
