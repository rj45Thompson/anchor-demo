// No frame between the green light and 4 s after it may be more than 90 % dark (12-23: a stand behind the film camera made the launch picture black).
//   PW=<playwright-core folder> URL=https://rj45thompson.github.io/anchor-demo/dragrace/ node dragrace/launch_dark.browser.mjs [width height]
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
const require = createRequire(process.env.PW ? pathToFileURL(join(process.env.PW, 'x.js')).href : import.meta.url);
let pw; try { pw = require('playwright-core'); } catch { pw = require('playwright'); }
const W = +(process.argv[2] || 844), H = +(process.argv[3] || 390), MOBILE = W < 900;
const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-http-cache'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, hasTouch: MOBILE, isMobile: MOBILE });
await page.goto(process.env.URL || 'https://rj45thompson.github.io/anchor-demo/dragrace/');
await page.waitForFunction(() => document.body.classList.contains('inrun'), null, { timeout: 150000 });
await page.waitForTimeout(2500); await page.locator('#dstart').click({ force: true });
await page.waitForFunction(() => window.HOC.state.run && window.HOC.state.run.tree && window.HOC.state.run.tree.green, null, { timeout: 90000 });
await page.keyboard.down('KeyW');
const shots = []; const t0 = Date.now();
while (Date.now() - t0 < 4000) { shots.push([Date.now() - t0, (await page.screenshot({ type: 'jpeg', quality: 40 })).toString('base64')]); await page.waitForTimeout(250); }
const dark = await page.evaluate(async (S) => { const out = []; for (const [t, b64] of S) { const bm = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))])); const c = new OffscreenCanvas(bm.width, bm.height), g = c.getContext('2d'); g.drawImage(bm, 0, 0); const d = g.getImageData(0, 0, bm.width, bm.height).data; let n = 0, k = 0; for (let i = 0; i < d.length; i += 4) { n++; if (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11 < 40) k++; } out.push([t, +(k / n).toFixed(2)]); } return out; }, shots);
const worst = Math.max(...dark.map((x) => x[1])); let ok = worst <= 0.9;
console.log(`${ok ? 'ok  ' : 'FAIL'} no frame in the first 4 s after the green is more than 90 % dark: worst ${(worst * 100).toFixed(0)} %`, JSON.stringify(dark.map((x) => x[1])));
await browser.close(); process.exit(ok ? 0 : 1);
