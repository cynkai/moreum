/* Just enough of a browser tab to live in: a page, a clock that is moved by hand, and a store.
 *   const tab = open({ lang: 'en' });  tab.wait(5000);  tab.hide();  tab.show();  tab.says()   */
'use strict';
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const ROOT = path.join(__dirname, '..');
const FILES = ['js/memory.js', 'js/words.js', 'js/face.js', 'js/app.js'].map(f => [f, fs.readFileSync(path.join(ROOT, f), 'utf8')]);
const IDS = [...fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/\sid="(\w+)"/g)].map(m => m[1]);

function open(options) {
  const o = Object.assign({ lang: 'en', at: new Date(2027, 0, 3, 14, 0).getTime(), store: new Map(), visible: true, blocked: false }, options);
  let now = o.at, nextId = 1, timers = [];
  const handlers = {}, on = (where, name, f) => (handlers[where + name] = handlers[where + name] || []).push(f);
  const fire = (where, name, e) => (handlers[where + name] || []).forEach(f => f(Object.assign({ type: name }, e)));
  const later = (f, ms, every) => { timers.push({ id: nextId, at: now + Math.max(0, ms || 0), f, every }); return nextId++; };
  const cancel = id => { timers = timers.filter(t => t.id !== id); };

  const said = [];                               // everything that ever stood in the bubble
  function element(id) {
    const own = {}, classes = new Set(), attributes = {}; let text = '';
    const el = {
      id, style: {}, children: [], hidden: false, href: '', title: '', offsetWidth: 1, width: 256, height: 256,
      classList: { add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c) },
      setAttribute: (k, v) => { attributes[k] = v; }, getAttribute: k => attributes[k],
      appendChild: c => { el.children.push(c); return c; },
      addEventListener: (name, f) => { (own[name] = own[name] || []).push(f); }, click: () => (own.click || []).forEach(f => f({})),
      getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }), toDataURL: () => 'data:image/png;' + el.drawn,
      getBoundingClientRect: () => ({ left: 100, top: 100, width: 200, height: 200 })
    };
    Object.defineProperty(el, 'textContent', { get: () => text, set: v => { text = String(v); el.children = []; if (id === 'says') said.push(text); } });
    if (id === 'lights') el.children = [0, 1, 2, 3].map(() => ({ className: '' }));
    return el;
  }
  const elements = Object.fromEntries(IDS.map(id => [id, element(id)]));
  const store = {
    getItem: k => { if (o.blocked) throw new Error('blocked'); return o.store.has(k) ? o.store.get(k) : null; },
    setItem: (k, v) => { if (o.blocked) throw new Error('blocked'); o.store.set(k, String(v)); },
    removeItem: k => { if (o.blocked) throw new Error('blocked'); o.store.delete(k); }
  };
  const document = {
    visibilityState: o.visible ? 'visible' : 'hidden', title: '', documentElement: {},
    getElementById: id => elements[id] || null, createElement: () => element(''), addEventListener: (n, f) => on('document', n, f)
  };
  const window = {
    localStorage: store, location: { search: o.search || '', pathname: '/', href: '' }, navigator: { language: o.lang }, confirm: () => true,
    matchMedia: q => ({ matches: q.includes('reduced-motion') ? !!o.calm : q.includes('coarse') ? !!o.phone : false }),
    addEventListener: (n, f) => on('window', n, f), setTimeout: (f, ms) => later(f, ms), clearTimeout: cancel, setInterval: (f, ms) => later(f, ms, ms)
  };
  class Clock extends Date { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } }
  const box = vm.createContext({ window, document, self: window, Date: Clock, Math: Object.assign(Object.create(Math), { random: () => 0.5 }), console });
  // In a page every script sees what the others left on `window`.
  FILES.forEach(([name, code]) => { vm.runInContext(code, box, { filename: name }); Object.assign(box, { Memory: window.Memory, Words: window.Words, Face: window.Face }); });

  const tab = {
    said, elements, store: o.store, now: () => now,
    says: () => elements.says.textContent, title: () => document.title,
    lights: () => elements.lights.children.filter(l => l.className === 'on').length,
    /** Moves the clock on; timers run at their time. `asleep`: they do not run at all, as when a computer sleeps. */
    wait(ms, asleep) {
      const end = now + ms;
      if (asleep) { now = end; timers.forEach(t => { if (t.at < now) t.at = now; }); return tab; }
      for (let i = 0; i < 1e6; i++) {
        const t = timers.filter(x => x.at <= end).sort((a, b) => a.at - b.at || a.id - b.id)[0]; if (!t) break;
        now = Math.max(now, t.at); if (t.every) t.at = now + t.every; else cancel(t.id); t.f();
      }
      now = end; return tab;
    },
    hide() { document.visibilityState = 'hidden'; fire('document', 'visibilitychange'); return tab; },
    show() { document.visibilityState = 'visible'; fire('document', 'visibilitychange'); return tab; },
    quietly(state) { document.visibilityState = state; return tab; },
    close() { fire('window', 'pagehide', {}); timers = []; return tab; },
    move(x, y) { fire('window', 'pointermove', { clientX: x || 0, clientY: y || 0 }); return tab; },
    hearFrom(other) { fire('window', 'storage', { key: 'moreum', newValue: other.store.get('moreum') || null }); return tab; },
    ask(n) { elements.ask.children[n].click(); return tab; },
    setClock(at) { now = at; timers.forEach(t => { t.at = Math.max(at, Math.min(t.at, at + 1000)); }); return tab; }
  };
  return tab;
}
module.exports = { open, ROOT };
