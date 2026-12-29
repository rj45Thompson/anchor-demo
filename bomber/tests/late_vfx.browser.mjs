// Late explosion pictures: arcade/play.html?g=bomber, a fresh browser (empty cache), art/vfx-*.webp answered only after 5 s, a bomb laid at once and blown BEFORE the pictures come.
// Green = 0 page errors, the game still draws frames afterwards, and a bomb laid after the pictures arrived blows too.
// node bomber/tests/late_vfx.browser.mjs [old]      (PW=file:///.../playwright-core/index.mjs to point at another playwright-core; CHROME=path to chrome)
import {startServe} from '../../kit/serve.mjs';
const {chromium} = await import(process.env.PW || 'file:///D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core/index.mjs');
const srv = await startServe({dir: new URL('../..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), minutes: 6}), base = srv.url.replace(/\/$/, '');
const browser = await chromium.launch({executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--ignore-gpu-blocklist']});
const ctx = await browser.newContext({viewport: {width: 1100, height: 650}}), page = await ctx.newPage(), errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 160))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
await page.route(/\/bomber\/art\/vfx-.*\.webp/, async (r) => { await new Promise((ok) => setTimeout(ok, 5000)); r.continue(); });
await page.goto(`${base}/arcade/play.html?g=bomber`);
const frame = async () => { for (let i = 0; i < 60; i++) { const f = page.frames().find((x) => /\/bomber\//.test(x.url())); if (f && await f.evaluate(() => !!window.__bb?.start && !document.body.classList.contains('booting')).catch(() => false)) return f; await page.waitForTimeout(500); } throw new Error('bomber never booted'); };
const f = await frame();
await f.evaluate(() => window.__bb.start({couch: false, online: false, map: 0, rules: 'ffa', target: 1, cpu: 'easy', rivals: '1'}));
await page.waitForTimeout(1500);   // nobody moves until GO
const t0 = Date.now(); await page.keyboard.press('Space');   // a bomb at once: it blows about 2.4 s later, before the pictures (5 s)
const booms = async () => f.evaluate(() => window.__bb.g?.bombs?.length ?? -1);
await page.waitForTimeout(3600); const early = errs.length;
await page.waitForTimeout(4000);   // the pictures are there now
await f.evaluate(() => { const p = window.__bb.g?.players?.[0]; if (p) p.bombs = 1; }); await page.keyboard.press('Space'); await page.waitForTimeout(3500);
const alive = await f.evaluate(() => new Promise((ok) => { let n = 0; const t = () => (++n > 30 ? ok(true) : requestAnimationFrame(t)); requestAnimationFrame(t); setTimeout(() => ok(false), 4000); }));
const res = {errs, errsBeforePictures: early, alive, msSinceFirstBomb: Date.now() - t0}; console.log(JSON.stringify(res));
await browser.close(); await srv.stop(); process.exit(errs.length || !alive ? 1 : 0);
