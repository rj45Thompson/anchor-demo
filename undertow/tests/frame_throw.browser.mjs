// A throw inside one frame must not stop the game (12-28). Red on the old loop (frames stop), green when requestAnimationFrame is asked first.
// node undertow/tests/frame_throw.browser.mjs <repo dir> undertow/ "start()"    (inside a browser turn)
// one throw inside a frame must not stop the game: usage node framethrow.mjs <dir> <path e.g. /undertow/> <startJs>
import {startServe} from '../../kit/serve.mjs';
const {chromium} = await import('file:///D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core/index.mjs');
const [dir, path, startJs = ''] = process.argv.slice(2), srv = await startServe({dir, minutes: 5}), base = srv.url.replace(/\/$/, '');
const browser = await chromium.launch({executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--ignore-gpu-blocklist']});
const page = await (await browser.newContext({viewport: {width: 900, height: 600}})).newPage(), errs = [];
page.on('pageerror', (e) => errs.push(String(e).slice(0, 100)));
await page.addInitScript(() => { window.__fr = 0; const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { if (f.name === 'frame') window.__fr++; return f(t); });
  window.__arm = () => { const o = CanvasRenderingContext2D.prototype.fillRect; let n = 0; CanvasRenderingContext2D.prototype.fillRect = function (...a) { if (n++ === 40) { CanvasRenderingContext2D.prototype.fillRect = o; throw new Error('INJECTED'); } return o.apply(this, a); }; };
  window.__armGL = () => { const o = Math.min; /* 3D game: throw from the next call of a page-side function is not reachable; see caller */ }; });
await page.goto(base + '/' + path); await page.waitForTimeout(6000); if (startJs) await page.evaluate(startJs).catch(() => {}); await page.waitForTimeout(1500);
const a = await page.evaluate(() => window.__fr); await page.evaluate(() => window.__arm()); await page.waitForTimeout(2500); const b = await page.evaluate(() => window.__fr); await page.waitForTimeout(1500); const c = await page.evaluate(() => window.__fr);
console.log(JSON.stringify({before: a, afterThrow: b, later: c, errs})); const ok = errs.some((e) => /INJECTED/.test(e)) && c - b > 30; console.log(ok ? 'GREEN: frames continue after a throw' : 'RED: frames stopped (or no throw reached)'); await browser.close(); await srv.stop(); process.exit(ok ? 0 : 1);
