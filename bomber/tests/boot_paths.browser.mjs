// Bomber boot and input paths (12-28 review): a WebGPU adapter whose device fails -> one more try on a fresh canvas with WebGL 2 (the game still starts);
// the thumbstick lets go on pagehide. node bomber/tests/boot_paths.browser.mjs
import {startServe} from '../../kit/serve.mjs';
const {chromium} = await import(process.env.PW || 'file:///D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core/index.mjs');
const srv = await startServe({dir: new URL('../..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), minutes: 5}), base = srv.url.replace(/\/$/, '');
const browser = await chromium.launch({executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--ignore-gpu-blocklist']});
let bad = 0; const ok = (n, g, x = '') => { console.log((g ? 'ok   ' : 'FAIL ') + n + ' ' + x); if (!g) bad++; };
{ const ctx = await browser.newContext({viewport: {width: 900, height: 600}, hasTouch: true}), page = await ctx.newPage(), errs = []; page.on('pageerror', (e) => errs.push(String(e).slice(0, 140)));
  await page.addInitScript(() => { Object.defineProperty(navigator, 'gpu', {value: {requestAdapter: async () => ({requestDevice: async () => { throw new Error('no device'); }, features: new Set(), limits: {}})}, configurable: true}); });
  await page.goto(base + '/bomber/'); await page.waitForFunction(() => window.__bb || document.querySelector('#boot')?.textContent.includes('cannot show'), null, {timeout: 40000}).catch(() => {});
  const r = await page.evaluate(() => ({bb: !!window.__bb, backend: window.__bb?.backend, boot: document.querySelector('#boot')?.textContent || ''}));
  ok('adapter present but device fails: the game still boots on WebGL 2', r.bb && r.backend === 'WebGL 2', JSON.stringify(r).slice(0, 160));
  if (r.bb) { await page.waitForFunction(() => !document.body.classList.contains('booting'), null, {timeout: 30000}).catch(() => {});
    await page.evaluate(() => window.__bb.start({couch: false, online: false, map: 0, rules: 'ffa', target: 1, cpu: 'easy', rivals: '1'})); await page.waitForTimeout(1500);
    const was = await page.evaluate(() => { const z = document.querySelector('#stickZone'); z.dispatchEvent(new PointerEvent('pointerdown', {pointerId: 7, clientX: 200, clientY: 300, bubbles: true, cancelable: true})); return document.querySelector('#stick').classList.contains('on'); });
    await page.evaluate(() => dispatchEvent(new Event('pagehide'))); const now = await page.evaluate(() => document.querySelector('#stick').classList.contains('on'));
    ok('thumbstick down, then pagehide lets go', was === true && now === false, `before ${was} after ${now}`); }
  ok('0 page errors', errs.length === 0, errs.join(' | ')); await ctx.close(); }
{ const b2 = await chromium.launch({executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--disable-3d-apis', '--disable-gpu']}), p2 = await (await b2.newContext()).newPage();   // no WebGL at all: a plain line, not a page stuck on LOADING
  await p2.goto(base + '/bomber/'); await p2.waitForTimeout(8000); const t = await p2.evaluate(() => document.querySelector('#boot')?.textContent || '');
  ok('no WebGL at all: the loading page says it cannot show the game', /cannot show Bakudan Bash/.test(t), JSON.stringify(t).slice(0, 120)); await b2.close(); }
await browser.close(); await srv.stop(); process.exit(bad ? 1 : 0);
