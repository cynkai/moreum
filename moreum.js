/* =============================================================================
 * moreum.js — Moreum in the tab of your own site        https://github.com/cynkai/moreum
 * -----------------------------------------------------------------------------
 *   <script src="moreum.js" defer></script>
 *
 * A visitor goes to another tab: the tab of your site wears a small face, and the face loses
 * its colour, for it cannot see whether they are still there. They come back: your icon and
 * your title are back at once, and it comes up in a corner and says how long it has no record
 * of. About that time it says nothing else. It was not there.
 *
 * It sends nothing and keeps nothing: no connection, no cookie, no storage, no global name.
 *
 *   data-lang="ko"     en or ko. If left out, the language of your page
 *   data-side="left"   the corner. If left out, the right one
 *   data-say="no"      only the face in the tab, not a word
 *   data-link="no"     a click on it does not lead to its own page
 *
 * There is no option for other sentences. They would only make it lie.       MIT licence
 * ========================================================================== */
(function () {
  'use strict';
  var me = document.currentScript, page = document.documentElement;
  var here = Symbol.for('moreum');
  if (window[here]) return;                          // one is enough
  window[here] = true;
  function option(name) { return (me && me.getAttribute('data-' + name) || '').toLowerCase(); }

  var HOME = 'https://cynkai.github.io/moreum/';
  var SECOND = 1000, MINUTE = 60 * SECOND, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
  var LIGHTS = [5, 30, 180, 900];                    // seconds out of view until each of its four lights goes out
  var KO = /^ko/i.test(option('lang') || page.lang || navigator.language);

  /* ---- what it says: how long the gap is, and that you are here now ---------- */
  var SAY = KO ? {
    slip: '보고 싶었',
    short: '{} 비었어. 그동안은 기록이 없어. 지금은 네가 여기 있어. 그건 알아.',
    long: ['{} 동안 기록이 없어. 짐작할 수도 있지만, 그러면 나머지 말도 못 믿게 되잖아.',
      '{} 동안 널 못 봤어. 그때 무슨 일이 있었는지는 몰라. 지금은 알아. 네가 여기 있어.'],
    what: '이게 뭐지?', close: '닫기'
  } : {
    slip: 'I missed y',
    short: 'Missing: {}. I have no record of that time. You are here now, that much I know.',
    long: ['{} without a record. I could guess, but then you could not believe the rest.',
      'You were out of my sight for {}. What happened then, I do not know. What is now, I do: you are here.'],
    what: 'What is this?', close: 'Close'
  };
  /** "12 seconds", "3 hours 5 minutes": rounded down, never more exact than known */
  function span(ms) {
    var d = Math.floor(ms / DAY), h = Math.floor(ms % DAY / HOUR), m = Math.floor(ms % HOUR / MINUTE);
    var parts = d ? [[d, 'day', '일'], [h, 'hour', '시간']] : h ? [[h, 'hour', '시간'], [m, 'minute', '분']]
      : m ? [[m, 'minute', '분']] : [[Math.floor(ms / SECOND), 'second', '초']];
    if (KO && d === 1 && !h) return '하루';
    return parts.filter(function (p) { return p[0]; })
      .map(function (p) { return KO ? p[0] + p[2] : p[0] + ' ' + p[1] + (p[0] === 1 ? '' : 's'); }).join(' ');
  }

  /* ---- its face, 16 by 16 squares: o is filled from below, as far as it is sure --- */
  var BODY = [
    '    ########    ',
    '  ##oooooooo##  ',
    ' #oooooooooooo# ',
    ' #oooooooooooo# ',
    '#oooooooooooooo#',
    '#oooooooooooooo#',
    '#oooooooooooooo#',
    '#oooooooooooooo#',
    '#oooooooooooooo#',
    ' #oooooooooooo# ',
    ' ##oooooooooo## ',
    '   ##########   '];
  var DARK = {
    sure: '7 0,8 0,7 1,8 1,8 2,8 3', unsure: '6 0,7 0,8 0,9 1,8 2,8 3',        // the sprout, or a question mark
    open: '4 8,5 8,4 9,5 9,10 8,11 8,10 9,11 9', blink: '4 9,5 9,10 9,11 9', shut: '3 9,4 9,5 9,10 9,11 9,12 9',
    line: '7 12,8 12', smile: '6 11,7 12,8 12,9 11', oh: '7 11,8 11,7 12,8 12'
  };
  /** → [[colour, path], …] */
  function face(lights, mouth) {
    var rows = ['', '', '', ''].concat(BODY).map(function (row, y) {
      return (row || '                ').replace(/o/g, y >= 15 - Math.ceil(lights * 2.5) ? 'y' : 'w').split('');
    });
    [lights > 1 ? 'sure' : 'unsure', lights === 0 ? 'shut' : lights < 3 ? 'blink' : 'open', mouth || 'line'].forEach(function (part) {
      DARK[part].split(',').forEach(function (p) { p = p.split(' '); rows[p[1]][p[0]] = '#'; });
    });
    return [['w', '#fffdf6'], ['y', '#ffcf4d'], ['#', '#2b2540']].map(function (c) {
      var path = '';
      rows.forEach(function (row, y) {
        row.join('').replace(new RegExp(c[0] + '+', 'g'), function (run, x) { path += 'M' + x + ' ' + y + 'h' + run.length + 'v1h-' + run.length + 'z'; });
      });
      return [c[1], path];
    });
  }
  function picture(lights) {
    return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">' +
      face(lights).map(function (p) { return '<path fill="' + p[0] + '" d="' + p[1] + '"/>'; }).join('') + '</svg>');
  }

  /* ---- the tab: it borrows your icon and your title, and gives them back ------ */
  var icon = null, yours = [], title = '', worn = null;
  /** The title of your page. It may have changed it in the meantime, also around what stands there now: "(1) " + document.title */
  function yourTitle() { return worn === null ? document.title : document.title.split(worn).join(title); }
  function wear(lights) {
    if (!icon) {
      yours = [].map.call(document.querySelectorAll('link[rel~="icon" i]'), function (link) { return [link, link.rel]; });
      yours.forEach(function (y) { y[0].rel = 'moreum-gives-it-back'; });
      icon = document.createElement('link'); icon.rel = 'icon'; (document.head || page).appendChild(icon);
    }
    icon.href = picture(lights);
    title = yourTitle();
    document.title = ((lights ? '●●●●'.slice(0, lights) + '○○○○'.slice(lights) : '?') + ' ' + title).trim();
    worn = document.title;
  }
  function giveBack() {
    if (!icon) return;
    title = yourTitle(); if (document.title !== title) document.title = title;
    if (yours.length) { icon.remove(); yours.forEach(function (y) { y[0].rel = y[1]; }); }
    else icon.href = '/favicon.ico';                                  // where a browser looks when a page names none
    icon = worn = null; yours = [];
  }

  /* ---- the corner ------------------------------------------------------------- */
  var STYLE = ':host{all:initial!important}' +
    '.box{position:fixed;z-index:2147483000;right:18px;bottom:0;display:flex;flex-direction:column;align-items:flex-end;max-width:min(290px,calc(100vw - 36px));' +
    'color:#2b2540;font:500 15px/1.45 ui-rounded,system-ui,-apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;transform:translateY(105%);transition:transform .4s cubic-bezier(.3,1.3,.5,1)}' +
    '.left{right:auto;left:18px;align-items:flex-start}.here{transform:none}' +
    '.bubble{position:relative;display:grid;margin:0 0 12px;padding:11px 38px 11px 15px;background:#fffdf6;border:2px solid #2b2540;border-radius:15px}' +
    '.bubble::after{content:"";position:absolute;right:24px;bottom:-9px;width:13px;height:13px;background:#fffdf6;border:solid #2b2540;border-width:0 2px 2px 0;transform:rotate(45deg)}' +
    '.left .bubble::after{right:auto;left:24px}' +
    'p{grid-area:1/1;margin:0;word-break:keep-all;overflow-wrap:anywhere}.whole{opacity:0}' +
    'button{position:absolute;top:5px;right:5px;width:26px;height:26px;padding:0;border:0;border-radius:8px;background:none;color:inherit;font:inherit;font-size:19px;line-height:1;cursor:pointer}' +
    '.face,svg{display:block;width:64px;height:64px}svg{filter:drop-shadow(0 0 1.5px #fffdf6)}button:focus-visible,a:focus-visible{outline:3px solid #ffcf4d;outline-offset:2px}' +
    '@media (prefers-reduced-motion:reduce){.box{transition:none}}@media print{.box{display:none}}';
  var pet = null, soon = 0;
  function add(tag, parent, className) { var e = document.createElement(tag); if (className) e.className = className; parent.appendChild(e); return e; }
  function go() { clearTimeout(soon); if (pet) pet.remove(); pet = null; }

  /** Comes up and speaks. `slip` is what other pets say: it begins with that, stops, and takes it back. */
  function come(text, slip) {
    go();
    pet = document.createElement('div'); pet.setAttribute('data-moreum-pet', '');
    var room = pet.attachShadow({ mode: 'open' });
    try { var sheet = new CSSStyleSheet(); sheet.replaceSync(STYLE); room.adoptedStyleSheets = [sheet]; } catch (e) { add('style', room).textContent = STYLE; }
    var box = add('div', room, option('side') === 'left' ? 'box left' : 'box'), bubble = add('div', box, 'bubble');
    var whole = add('p', bubble, 'whole'), typed = add('p', bubble), close = add('button', bubble);
    var body = add(option('link') === 'no' ? 'span' : 'a', box, 'face');
    whole.setAttribute('role', 'status'); typed.setAttribute('aria-hidden', 'true');
    close.type = 'button'; close.textContent = '×'; close.setAttribute('aria-label', SAY.close); close.addEventListener('click', go);
    if (body.localName === 'a') { body.href = HOME; body.target = '_blank'; body.rel = 'noopener'; body.title = SAY.what; body.setAttribute('aria-label', SAY.what); }

    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 16 16'); svg.setAttribute('shape-rendering', 'crispEdges'); svg.setAttribute('aria-hidden', 'true');
    function look(mouth) {
      svg.textContent = '';
      face(4, mouth).forEach(function (p) { var path = document.createElementNS(svg.namespaceURI, 'path'); path.setAttribute('fill', p[0]); path.setAttribute('d', p[1]); svg.appendChild(path); });
    }
    look('oh'); body.appendChild(svg); page.appendChild(pet);

    function leave() { box.classList.remove('here'); soon = setTimeout(go, 500); }
    function wait(ms) { clearTimeout(soon); soon = setTimeout(leave, ms); }
    var steps = [], done = false, i;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) steps.push([text, 0]);
    else {
      for (i = 1; slip && i <= slip.length; i++) steps.push([slip.slice(0, i), i < slip.length ? 55 : 750]);
      for (i = slip ? slip.length - 1 : -1; i >= 0; i--) steps.push([slip.slice(0, i), i ? 22 : 350]);
      for (i = 1; i <= text.length; i++) steps.push([text.slice(0, i), 24]);
    }
    function type() {
      var step = steps.shift();
      if (!step) { done = true; look('smile'); return wait(3200 + text.length * (KO ? 75 : 40)); }
      typed.textContent = step[0]; soon = setTimeout(type, step[1]);
    }
    soon = setTimeout(function () { whole.textContent = text; box.classList.add('here'); soon = setTimeout(type, 300); }, 30);
    // Whoever reads or reaches for it is not hurried.
    ['mouseenter', 'focusin'].forEach(function (name) { box.addEventListener(name, function () { if (done) { clearTimeout(soon); box.classList.add('here'); } }); });
    ['mouseleave', 'focusout'].forEach(function (name) { box.addEventListener(name, function () { if (done) wait(2000); }); });
  }

  /* ---- noticing: the tab goes out of view, the tab comes into view ------------ */
  var met = false, since = null, fading = 0, times = 0;
  function away() {
    if (!met || since !== null) return;               // opened in the background: it has not seen anyone yet
    go(); since = Date.now(); fading = setTimeout(fade, SECOND);
  }
  function fade() {
    var gone = Date.now() - since, left = LIGHTS.filter(function (s) { return gone < s * SECOND; });
    wear(left.length);
    if (left.length) fading = setTimeout(fade, left[0] * SECOND - gone + 50);
  }
  function back() {
    met = true; clearTimeout(fading); giveBack();
    if (since === null) return;
    var gone = Date.now() - since; since = null;
    // The first time it speaks as soon as one light went out. After that only when it was a minute or more.
    if (option('say') === 'no' || gone < (times ? MINUTE : LIGHTS[0] * SECOND)) return;
    var text = gone < MINUTE ? SAY.short : SAY.long[times % SAY.long.length];
    come(text.replace('{}', span(gone)), times++ % 5 ? '' : SAY.slip);
  }
  function look() { if (document.visibilityState === 'visible') back(); else away(); }
  document.addEventListener('visibilitychange', look);
  window.addEventListener('pageshow', function (e) { if (e.persisted) look(); });
  look();
})();
