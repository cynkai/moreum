/* Real tabs in a real browser, nothing pretended: opens a page, goes to another tab, comes back, and reads the icon that
 * the browser itself holds for the tab. No window, nothing to install, a profile that is thrown away.
 *   node test/real-tabs.js            takes any Chromium browser it finds, or the one in BROWSER; needs Node 22           */
'use strict';
const { spawn } = require('node:child_process'), fs = require('node:fs'), http = require('node:http'), os = require('node:os'), path = require('node:path'), assert = require('node:assert/strict');
const ROOT = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const BROWSERS = [process.env.BROWSER, '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Whale.app/Contents/MacOS/Whale'];
const sleep = ms => new Promise(r => setTimeout(r, ms));

// The files of this folder, and a page of somebody who names neither an icon nor an encoding, but has a favicon.ico like most.
const DOT = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const server = http.createServer((q, r) => {
  const name = decodeURIComponent(new URL(q.url, 'http://x').pathname), file = path.join(ROOT, name === '/' ? 'index.html' : name);
  if (name === '/plain.html') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<!DOCTYPE html><html lang="ko"><title>Plain</title><script src="/moreum.js" defer></script><p>Plain'); }
  if (name === '/favicon.ico') { r.writeHead(200, { 'content-type': 'image/png' }); return r.end(DOT); }
  if (!file.startsWith(ROOT + path.sep) || !TYPES[path.extname(file)] || !fs.existsSync(file)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(file)] }); r.end(fs.readFileSync(file));
});

/** Opens `url` in a browser of its own → { pet, tab(), ask(js), leave(), back(), until(what, test), close() } */
async function open(binary, url) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'moreum-tabs-')), port = path.join(dir, 'DevToolsActivePort');
  const child = spawn(binary, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--no-first-run', '--no-default-browser-check', '--window-size=1000,800', url], { stdio: 'ignore' });
  const close = async () => { child.kill('SIGKILL'); await sleep(300); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); };
  try {
    for (let i = 0; i < 120 && !fs.existsSync(port); i++) await sleep(250);
    const at = 'http://127.0.0.1:' + fs.readFileSync(port, 'utf8').split('\n')[0], list = async () => (await fetch(at + '/json/list')).json();
    let own; for (let i = 0; i < 80 && !own; i++) { own = (await list()).find(t => t.type === 'page' && t.url === url); if (!own) await sleep(125); }
    const socket = new WebSocket(own.webSocketDebuggerUrl), waiting = new Map(); let n = 0;
    await new Promise((yes, no) => { socket.onopen = yes; socket.onerror = no; });
    socket.onmessage = m => { const d = JSON.parse(m.data); if (waiting.has(d.id)) { waiting.get(d.id)(d.result); waiting.delete(d.id); } };
    const ask = expression => new Promise(r => { waiting.set(++n, r); socket.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression, returnByValue: true } })); }).then(r => r.result.value);
    const tab = async () => { const t = (await list()).find(x => x.id === own.id); return { title: await ask('document.title'), icon: t.faviconUrl || '', view: await ask('document.visibilityState') }; };
    return {
      ask, tab, close,
      leave: () => fetch(at + '/json/new?about:blank', { method: 'PUT' }), back: () => fetch(at + '/json/activate/' + own.id),
      async until(what, test, ms) {
        let last; for (const end = Date.now() + (ms || 12000); Date.now() < end; await sleep(60)) { last = await tab(); if (await test(last)) return last; }
        throw new Error('waited in vain for: ' + what + '\n  the tab: ' + JSON.stringify(last).slice(0, 300));
      }
    };
  } catch (e) { await close(); throw e; }
}

async function home(binary, at) {
  const t = await open(binary, at + '/?lang=en');
  try {
    const here = await t.until('its face in the tab', x => x.view === 'visible' && x.title === 'Moreum' && x.icon.startsWith('data:image/png'));
    await t.leave();
    const four = await t.until('four lights', x => x.title === '●●●● Moreum'); assert.equal(four.view, 'hidden');
    const three = await t.until('the first light out', x => x.title === '●●●○ Moreum' && x.icon !== here.icon && x.icon !== four.icon);
    await t.back();
    await t.until('its first words', async x => x.view === 'visible' && x.title === 'Moreum' && x.icon === here.icon && /^I m/.test(await t.ask('document.getElementById("says").textContent')));
    await t.until('the truth', async () => /^Missing: \d+ seconds\. I have no record of that time\./.test(await t.ask('document.getElementById("says").textContent')));
    return 'home: hidden, a light out, the icon in the tab changed (' + here.icon.length + ' → ' + three.icon.length + ' characters), back and honest';
  } finally { await t.close(); }
}
async function elsewhere(binary, at, page, title, icon, slip, truth) {
  const t = await open(binary, at + page), corner = 'var p = document.querySelector("[data-moreum-pet]"); p ? p.shadowRoot.querySelector("p:not(.whole)").textContent : null';
  try {
    const before = await t.until('the page as it is', x => x.view === 'visible' && x.title === title && x.icon.startsWith(icon || at + '/favicon.ico'));
    await t.leave();
    const yellow = x => (decodeURIComponent(x.icon).match(/#ffcf4d" d="([^"]*)/) || ['', ''])[1].length;
    const four = await t.until('its face in the tab of that page', x => x.view === 'hidden' && x.title === '●●●● ' + title && x.icon.startsWith('data:image/svg') && yellow(x));
    await t.until('the first light out', x => x.title === '●●●○ ' + title && yellow(x) && yellow(x) < yellow(four));
    await t.back();
    const after = await t.until('icon and title given back', x => x.view === 'visible' && x.title === title && x.icon === before.icon, 3000);
    await t.until('its first words', async () => (await t.ask(corner)) === slip);
    await t.until('the truth', async () => truth.test(await t.ask(corner)));
    await t.until('it to go away by itself', async () => (await t.ask(corner)) === null, 15000);
    return page + ': wore its face while hidden, gave back ' + (icon ? 'the icon' : 'favicon.ico') + ' and the title “' + after.title + '”, spoke, and left';
  } finally { await t.close(); }
}

server.listen(0, '127.0.0.1', async () => {
  const binary = BROWSERS.find(b => b && fs.existsSync(b)), at = 'http://127.0.0.1:' + server.address().port;
  if (!binary) { console.error('no Chromium browser found; name one in BROWSER'); process.exit(1); }
  console.log(binary);
  const all = await Promise.allSettled([home(binary, at),
    elsewhere(binary, at, '/demo.html', 'Notes on rain', 'data:image/svg', 'I missed y', /^Missing: \d+ seconds\. I have no record of that time\. You are here now, that much I know\.$/),
    elsewhere(binary, at, '/plain.html', 'Plain', '', '보고 싶었', /^\d+초 비었어\. 그동안은 기록이 없어\. 지금은 네가 여기 있어\. 그건 알아\.$/)]);
  all.forEach(r => console.log(r.status === 'fulfilled' ? '✔ ' + r.value : '✖ ' + r.reason.message));
  server.close(); process.exit(all.every(r => r.status === 'fulfilled') ? 0 : 1);
});
