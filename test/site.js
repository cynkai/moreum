/* Just enough of somebody's website to put moreum.js on: a head with icons, a title, and a clock that is moved by hand.
 *   const s = site({ lang: 'en' });  s.leave(12000).back();  s.title();  s.icon();  s.says()                        */
'use strict';
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const CODE = fs.readFileSync(path.join(__dirname, '..', 'moreum.js'), 'utf8');

function site(options) {
  const o = Object.assign({ lang: 'en', title: 'Notes on rain', icons: ['/drop.svg'], visible: true, data: {}, calm: false }, options);
  let now = new Date(2027, 0, 3, 14, 0).getTime(), nextId = 1, timers = [], text = o.title;
  const handlers = {}, said = [];

  class Element {
    constructor(tag) { this.localName = tag; this.children = []; this.parentNode = null; this.attributes = {}; this.own = {}; this.className = ''; this.words = ''; this.rel = ''; this.href = ''; this.namespaceURI = 'ns'; }
    get textContent() { return this.words + this.children.map(c => c.textContent).join(''); }
    set textContent(v) { this.children = []; this.words = String(v); if (this.spoken) said.push(this.words); }
    get classList() {
      const all = () => this.className.split(' ').filter(Boolean);
      return { add: c => { this.className = [...all().filter(x => x !== c), c].join(' '); }, remove: c => { this.className = all().filter(x => x !== c).join(' '); } };
    }
    appendChild(c) { c.remove(); c.parentNode = this; this.children.push(c); return c; }
    remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(c => c !== this); this.parentNode = null; }
    setAttribute(k, v) { this.attributes[k] = String(v); if (k === 'aria-hidden' && this.localName === 'p') this.spoken = true; }
    getAttribute(k) { return k in this.attributes ? this.attributes[k] : null; }
    hasAttribute(k) { return k in this.attributes; }
    addEventListener(name, f) { (this.own[name] = this.own[name] || []).push(f); }
    fire(name) { (this.own[name] || []).forEach(f => f({ type: name })); }
    attachShadow() { this.shadow = new Element('shadow'); return this.shadow; }
    find(tag, className) { for (const c of this.children) { if (c.localName === tag && (!className || c.className.split(' ').includes(className))) return c; const d = c.find(tag, className); if (d) return d; } return null; }
  }
  const html = new Element('html'), head = html.appendChild(new Element('head')), script = new Element('script');
  html.lang = o.lang; Object.entries(o.data).forEach(([k, v]) => script.setAttribute('data-' + k, v));
  o.icons.forEach(href => Object.assign(head.appendChild(new Element('link')), typeof href === 'string' ? { rel: 'icon', href } : href));

  const document = {
    currentScript: script, documentElement: html, head, visibilityState: o.visible ? 'visible' : 'hidden',
    get title() { return text.replace(/\s+/g, ' ').trim(); }, set title(v) { text = String(v); },
    querySelectorAll: () => head.children.filter(l => l.localName === 'link' && l.rel.toLowerCase().split(' ').includes('icon')),
    createElement: tag => new Element(tag), createElementNS: (ns, tag) => new Element(tag),
    addEventListener: (name, f) => (handlers[name] = handlers[name] || []).push(f)
  };
  const window = { addEventListener: document.addEventListener };
  const later = (f, ms) => { timers.push({ id: nextId, at: now + Math.max(0, ms || 0), f }); return nextId++; };
  class Clock extends Date { static now() { return now; } }
  const box = vm.createContext({ document, window, navigator: { language: o.browser || 'fr-FR' }, matchMedia: () => ({ matches: o.calm }), Date: Clock, Math, CSSStyleSheet: class { replaceSync() {} },
    setTimeout: later, clearTimeout: id => { timers = timers.filter(t => t.id !== id); } });
  const names = Object.keys(box).length;
  const put = () => vm.runInContext(CODE, box, { filename: 'moreum.js' });
  put();

  const corner = () => html.children.find(c => c.hasAttribute('data-moreum-pet')) || null;
  const see = state => { document.visibilityState = state; (handlers.visibilitychange || []).forEach(f => f({})); };
  const s = {
    said, head, html, put, corner, newNames: () => Object.keys(box).length - names,
    /** Moves the clock on; what was put off until then happens at its time. */
    wait(ms) {
      const end = now + ms;
      for (let i = 0; i < 1e5; i++) { const t = timers.filter(x => x.at <= end).sort((a, b) => a.at - b.at || a.id - b.id)[0]; if (!t) break; now = Math.max(now, t.at); timers = timers.filter(x => x !== t); t.f(); }
      now = end; return s;
    },
    hide() { see('hidden'); return s; }, show() { see('visible'); return s; },
    /** Away for so long, back, and until it has finished speaking. */
    gone(ms) { return s.hide().wait(ms).show().wait(6000); },
    title: () => document.title, rename: t => { document.title = t; return s; },
    icons: () => document.querySelectorAll().map(l => l.href),
    says: () => { const c = corner(); return c ? c.shadow.children.at(-1).find('p', 'whole').textContent : null; },
    part: (tag, className) => corner() && corner().shadow.find(tag, className),
    setClock(ms) { now += ms; return s; }
  };
  return s;
}
module.exports = { site, CODE };
