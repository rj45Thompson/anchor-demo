// Neon Undertow's start text: a phone is told the touch controls from the very first paint (the scripts are held back on purpose), a computer the keyboard ones.
// node undertow/tests/touch-text.browser.mjs <base url of the folder that holds undertow/>
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || require('node:fs').globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0]);
const base = process.argv[2];
const b = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
let bad = 0;
for (const [name, ctxOpts, want, not] of [['phone upright', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, 'thumb', 'WASD'], ['phone sideways', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }, 'thumb', 'WASD'], ['computer', { viewport: { width: 1280, height: 720 } }, 'WASD', 'thumb']]) {
  const ctx = await b.newContext(ctxOpts), p = await ctx.newPage();
  await p.route('**/arcade/again.js', async (r) => { await new Promise((q) => setTimeout(q, 2500)); r.continue(); });   // the scripts that block the page arrive late
  await p.goto(base + '/undertow/index.html', { waitUntil: 'commit' }); await p.waitForTimeout(900);
  const early = await p.evaluate(() => { const e = document.getElementById('how'); return e ? { text: e.innerText, scripted: typeof window.AU === 'object' } : null; });
  await p.waitForTimeout(3200); const late = await p.evaluate(() => document.getElementById('how').innerText);
  const ok = early && early.text.includes(want) && !early.text.includes(not) && late.includes(want) && !late.includes(not);
  if (!ok) bad++; console.log(`${name.padEnd(15)} first paint: "${early ? early.text.slice(0, 60) : 'no text yet'}..."  later: "${late.slice(0, 40)}..."  ${ok ? 'ok' : 'FAIL'}`);
  await ctx.close();
}
await b.close(); process.exit(bad ? 1 : 0);
