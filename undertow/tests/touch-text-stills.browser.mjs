// the start card of Neon Undertow on a phone (both ways) and a computer: node undertow/tests/touch-text-stills.browser.mjs <base url> <out folder>
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || require('node:fs').globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0]);
const b = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
for (const [name, o] of [['phone-upright', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }], ['phone-sideways', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }], ['computer', { viewport: { width: 1280, height: 720 } }]]) {
  const ctx = await b.newContext(o), p = await ctx.newPage(); await p.goto(process.argv[2] + '/undertow/index.html'); await p.waitForTimeout(1800); await p.screenshot({ path: `${process.argv[3]}/undertow-start-${name}.png` }); await ctx.close();
}
await b.close(); console.log('done');
