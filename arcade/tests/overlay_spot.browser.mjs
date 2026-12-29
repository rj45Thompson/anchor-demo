// overlay.js reads the game's page (arcFit.spot) only when it changed, in play at most every 2 s. 12-28 numbers: old 8 calls in the first 8 s and 14 in the next 10 s; new 3 and 4. CLOSE still placed and works.
// node arcade/tests/overlay_spot.browser.mjs <repo dir> <label>   (inside a browser turn)
// overlay.js: arcFit.spot (the costly page read) must run rarely during play, and CLOSE must still be placed and work. usage: node overlay_spot.mjs <dir> <label>
import {startServe} from '../../kit/serve.mjs';
const {chromium} = await import('file:///D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core/index.mjs');
const [dir, label] = process.argv.slice(2), srv = await startServe({dir, minutes: 5}), base = srv.url.replace(/\/$/, '');
const browser = await chromium.launch({executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--ignore-gpu-blocklist']});
const ctx = await browser.newContext({viewport: {width: 1000, height: 600}}), page = await ctx.newPage(), errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 100)));
await page.addInitScript(() => { window.__spots = []; const t = setInterval(() => { const v = window.arcFit; if (v && v.spot && !v.spot.__w) { const o = v.spot; v.spot = function (...x) { window.__spots.push(Math.round(performance.now())); return o.apply(this, x); }; v.spot.__w = 1; } }, 5); });
await page.goto(base + '/arcade/play.html?g=whack'); await page.waitForTimeout(8000);
const n0 = await page.evaluate(() => window.__spots.length); await page.waitForTimeout(10000); const n1 = await page.evaluate(() => window.__spots.length);
const bar = await page.evaluate(() => { const b = document.querySelector('#arcTab'), c = document.querySelector('#arcClose'), r = (e) => e && e.getBoundingClientRect(); return {tab: r(b) && [Math.round(r(b).left), Math.round(r(b).top), r(b).width], closeShown: !!c && getComputedStyle(c).display !== 'none'}; });
await page.click('#arcTab').catch(() => {}); await page.waitForTimeout(600); const closeBox = await page.evaluate(() => { const r = document.querySelector('#arcClose').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), r.width]; });
const out = {label, spotsFirst8s: n0, spotsNext10s: n1 - n0, bar, closeBox, errs}; console.log(JSON.stringify(out));
await page.click('#arcClose').catch(() => {}); await page.waitForTimeout(3500); const left = !page.url().includes('play.html?g=whack') || await page.evaluate(() => document.querySelector('#arcGame')?.hidden !== false);
console.log('CLOSE works: ' + left); await browser.close(); await srv.stop(); process.exit(errs.length || !left ? 1 : 0);
