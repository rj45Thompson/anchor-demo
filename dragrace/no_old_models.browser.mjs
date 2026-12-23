// The strip must not load any of the six real-make car models (12-23, RJ's rule: no real car brands). Loads the strip, starts a run and lists every request:
// none may be a listing_*.glb. Also the garage and the story pictures: no old file names.
//   PW=<playwright-core folder> URL=http://127.0.0.1:8814/dragrace/ node dragrace/no_old_models.browser.mjs
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
const require = createRequire(process.env.PW ? pathToFileURL(join(process.env.PW, 'x.js')).href : import.meta.url);
let pw; try { pw = require('playwright-core'); } catch { pw = require('playwright'); }
const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-http-cache'] });
const OLD = /listing_(bmw|rolls|audi|bentley|mercedes|porsche)|rolls_royce|bmw_i8|mercedes_amg|porsche_911|bentley_flying|audi_s7|car-import|car-supercar|tripo_import|tripo_supercar/i;   // the six real-make models and the two generic cars that read as one make
let ok = true; const check = (label, good, d = '') => { if (!good) ok = false; console.log(`${good ? 'ok  ' : 'FAIL'} ${label}${d ? ': ' + d : ''}`); };
for (const [w, h] of [[844, 390], [1000, 520]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: w < 900, isMobile: w < 900 });
  const seen = []; page.on('request', (r) => seen.push(r.url()));
  await page.goto(process.env.URL || 'https://rj45thompson.github.io/anchor-demo/dragrace/');
  await page.waitForFunction(() => document.body.classList.contains('inrun'), null, { timeout: 150000 });
  await page.waitForTimeout(2500); await page.locator('#dstart').click({ force: true });
  await page.waitForFunction(() => window.HOC.state.run && window.HOC.state.run.tree && window.HOC.state.run.tree.green, null, { timeout: 90000 }).catch(() => {});
  await page.keyboard.down('KeyW'); await page.waitForTimeout(5000);
  const bad = seen.filter((u) => OLD.test(u));
  check(`${w}x${h}: ${seen.length} requests, none for the six real-make models`, !bad.length, bad.slice(0, 3).join(' | '));
  await page.close();
}
await browser.close(); process.exit(ok ? 0 : 1);
