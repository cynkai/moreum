/* =============================================================================
 * record.js — records the moving picture in the README from the real page
 * -----------------------------------------------------------------------------
 * Not needed to use it or to test it. Needs ffmpeg and a headless browser:
 *   npm i --no-save playwright-core && npx playwright-core install chromium-headless-shell
 *   node scripts/record.js en assets/moreum.gif           its own page
 *   node scripts/record.js en assets/site.gif site        moreum.js on somebody's site
 *
 * A tab bar cannot be recorded that way, and its faces are small. So the bar is drawn here,
 * larger than life. The name and the face in it are read from the page, which runs below with
 * its own code. The clock is moved on by hand, so that fifteen minutes pass in a second.
 * ========================================================================== */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright-core');

const lang = process.argv[2] === 'ko' ? 'ko' : 'en', out = process.argv[3] || 'moreum-' + lang + '.gif';
const own = process.argv[4] !== 'site';
const ROOT = path.join(__dirname, '..'), HOME = 'http://moreum.test/';
const PAGE = own ? '/index.html?lang=' + lang : lang === 'ko' ? '/demo.ko.html' : '/demo.html', ADDRESS = own ? 'cynkai.github.io/moreum' : 'example.org/notes-on-rain';
const FRAME = 80;                         // ms: 12.5 pictures a second, what a GIF can time exactly
const WIDE = 760, HIGH = 584, BAR = 102;  // the picture, and how much of it is the drawn bar
const S = 1000, MIN = 60 * S;
const TEXT = {
  en: { other: 'Something else', away: 'away for', times: ['5 seconds', '30 seconds', '3 minutes', '15 minutes'] },
  ko: { other: '다른 일', away: '자리를 비운 지', times: ['5초', '30초', '3분', '15분'] }
}[lang];

const STAGE = `<!DOCTYPE html><html lang="${lang}"><meta charset="utf-8"><style>
  * { box-sizing: border-box; }
  body { margin: 0; width: ${WIDE}px; height: ${HIGH}px; overflow: hidden; position: relative; color: #2b2540; font: 500 19px -apple-system, "Apple SD Gothic Neo", sans-serif; }
  #camera { position: absolute; inset: 0; transform-origin: 0 0; background: #fff; }
  .tabs { height: 58px; background: #cfcad9; display: flex; align-items: flex-end; padding: 0 10px; gap: 4px; }
  .tab { height: 48px; width: 262px; padding: 0 15px; display: flex; align-items: center; gap: 11px; border-radius: 12px 12px 0 0; color: #6a6279; white-space: nowrap; }
  .tab.front { background: #f6f4f9; color: #2b2540; }
  .tab img, .tab i { width: 32px; height: 32px; image-rendering: pixelated; }
  .tab i { border-radius: 8px; background: #b5aec4; transform: scale(.8); }
  .address { height: 44px; padding: 7px 14px; background: #f6f4f9; border-bottom: 1px solid #d9d5e1; }
  .address span { display: block; height: 30px; border-radius: 15px; padding: 0 16px; background: #e8e4ee; color: #6a6279; font-size: 15px; line-height: 30px; }
  iframe, .other { position: absolute; left: 0; top: ${BAR}px; width: ${WIDE}px; height: ${HIGH - BAR}px; border: 0; visibility: hidden; }
  .front-pet iframe, .front-other .other { visibility: visible; }
  .other { background: #fff; padding: 34px 40px; }
  .other b { display: block; height: 13px; margin: 0 0 17px; border-radius: 7px; background: #f0edf4; }
  ${own ? '' : 'body::after { content: ""; position: absolute; inset: 0; box-shadow: inset 0 0 0 1px #cfcad9; pointer-events: none; }'}
  #pointer { position: absolute; left: 0; top: 0; width: 26px; height: 26px; pointer-events: none; }
  #caption { position: absolute; left: 0; right: 0; top: 268px; text-align: center; opacity: 0; pointer-events: none; }
  #caption p { display: inline-block; min-width: 520px; margin: 0; padding: 26px 0 34px; border-radius: 26px; background: #fff; font-size: 25px; color: #6a6279; }
  #caption strong { display: block; font-size: 66px; line-height: 1.15; letter-spacing: -1.5px; color: #2b2540; }
</style><body>
  <div id="camera" class="front-pet">
    <div class="tabs"><div class="tab" id="petTab"><img alt=""><span></span></div><div class="tab" id="otherTab"><i></i><span>${TEXT.other}</span></div></div>
    <div class="address"><span></span></div>
    <iframe src="${PAGE}"></iframe>
    <div class="other">${[62, 88, 80, 91, 84, 47, 0, 86, 90, 78, 88, 35].map(w => `<b style="width:${w}%"></b>`).join('')}</div>
    <svg id="pointer" viewBox="0 0 26 26"><path d="M3 2v19l5.2-4.6 3.4 7.4 3.4-1.6-3.3-7.2h7z" fill="#2b2540" stroke="#fff" stroke-width="1.8"/></svg>
  </div>
  <div id="caption"><p>${TEXT.away}<strong></strong></p></div>
</body></html>`;

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'moreum-'));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  const context = await browser.newContext({ viewport: { width: WIDE, height: HIGH }, deviceScaleFactor: 2, colorScheme: 'light', timezoneId: 'Asia/Seoul' });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  await page.route(HOME + '**', route => {
    const file = new URL(route.request().url()).pathname;
    return file === '/' ? route.fulfill({ contentType: 'text/html', body: STAGE }) : route.fulfill({ path: path.join(ROOT, file) });
  });
  // A headless page is always in view. Whether the pet's tab is in front is said here.
  await page.addInitScript(() => { window.front = true; Object.defineProperty(document, 'visibilityState', { get: () => window.front ? 'visible' : 'hidden' }); });
  await page.clock.install({ time: new Date('2027-01-04T10:12:00+09:00') });
  await page.goto(HOME);
  await page.clock.pauseAt(new Date('2027-01-04T10:12:02+09:00'));
  const pet = page.frames()[1];

  let n = 0, at = [560, 420], zoom = 1;
  /** Moves the clock and everything that moves by itself on, and shows in the bar what a browser would show there. */
  async function skip(ms) {
    await page.clock.runFor(ms);
    await pet.evaluate(step => [document, ...[...document.querySelectorAll('[data-moreum-pet]')].map(p => p.shadowRoot)].flatMap(r => r.getAnimations()).forEach(a => {
      a.pause();
      const end = a.effect.getComputedTiming().endTime, next = (Number(a.currentTime) || 0) + step;
      if (next < end) a.currentTime = next; else a.finish();
    }), ms);
    const tab = await pet.evaluate(() => [document.title, document.querySelector('link[rel~="icon"]').href]);
    await page.evaluate(([title, icon]) => { document.querySelector('#petTab span').textContent = title; document.querySelector('#petTab img').src = icon; }, tab);
  }
  async function place() {
    await page.evaluate(([x, y, z]) => {
      document.getElementById('camera').style.transform = 'scale(' + z + ')';
      document.getElementById('pointer').style.transform = 'translate(' + x + 'px,' + y + 'px)';
    }, [at[0], at[1], zoom]);
  }
  async function shoot(ms, move) {
    const frames = Math.round(ms / FRAME);
    for (let i = 1; i <= frames; i++) {
      if (move) { const t = i / frames; await move(t * t * (3 - 2 * t)); await place(); }
      await skip(FRAME);
      await page.screenshot({ path: path.join(dir, String(n++).padStart(4, '0') + '.png') });
    }
  }
  /** The pointer goes somewhere, and the camera with it. The pet's eyes follow it as they follow yours. */
  function go(x, y, ms, closer) {
    const from = at.slice(), z = zoom, to = closer || 1;
    return shoot(ms, async t => {
      at = [from[0] + (x - from[0]) * t, from[1] + (y - from[1]) * t]; zoom = z + (to - z) * t;
      if (zoom === 1) await page.mouse.move(at[0], at[1]);
    });
  }
  async function front(who) {
    await page.evaluate(([who, address]) => {
      document.getElementById('camera').className = 'front-' + who;
      ['pet', 'other'].forEach(t => document.getElementById(t + 'Tab').classList.toggle('front', t === who));
      document.querySelector('.address span').textContent = address;
    }, [who, who === 'pet' ? ADDRESS : '']);
    await pet.evaluate(f => { window.front = f; document.dispatchEvent(new Event('visibilitychange')); }, who === 'pet');
  }
  const caption = text => page.evaluate(t => { const c = document.getElementById('caption'); c.style.opacity = t ? 1 : 0; if (t) c.querySelector('strong').textContent = t; }, text);

  // Off camera: it has seen you for some minutes. What stands above its bubble is scrolled away, the tab says its name.
  await front('pet'); await place();
  for (let i = 0; i < 12; i++) { await page.mouse.move(at[0] + i % 2, at[1]); await skip(30 * S); }
  if (own) await pet.evaluate(() => window.scrollTo(0, document.querySelector('.bubble').getBoundingClientRect().top - 13));

  // 1 — you are here, and leave
  await shoot(2160);
  await go(392, 40, 960);
  await front('other');
  await shoot(240);
  await go(392, 40, 480, 2);
  // 2 — away: only the tab is left to look at
  let gone = 240 + 480;
  for (const [i, s] of [5, 30, 180, 900].entries()) {
    await skip(s * S + 60 - gone); gone = s * S + 60;
    await caption(TEXT.times[i]);
    const hold = i === 3 ? 1440 : 960;
    await shoot(hold); gone += hold;
  }
  await caption('');
  // 3 — back
  await go(150, 40, 640);
  await front('pet');
  await shoot(lang === 'ko' ? 6000 : 6300);
  // 4 — asked, on its own page
  if (own) {
    const box = await pet.locator('#ask button').first().boundingBox();
    await go(box.x + box.width * 0.6, box.y + box.height * 0.6, 720);
    await page.mouse.click(at[0], at[1]);
    await shoot(4800);
  } else await shoot(2400);
  await browser.close();

  // Flat colours: a small palette without dithering is exact, and only what changed is stored again.
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(1000 / FRAME), '-i', path.join(dir, '%04d.png'),
    '-vf', 'split[a][b];[a]palettegen=max_colors=96:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', '-loop', '0', out]);
  if (!process.env.KEEP) fs.rmSync(dir, { recursive: true }); else console.log(dir);
  console.log(out + ': ' + n + ' frames, ' + (n * FRAME / 1000).toFixed(1) + ' s, ' + (fs.statSync(out).size / 1e6).toFixed(2) + ' MB');
})().catch(e => { console.error(e); process.exit(1); });
