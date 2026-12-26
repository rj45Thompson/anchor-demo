// Longest frames while the bodies of a floor are built and wake up: node severance/tests/wake-frames.browser.mjs <floor> <base url> <WxH>
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || require('node:fs').globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0]);
const floor = process.argv[2] || '3', base = process.argv[3] || 'http://127.0.0.1:8888/severance/', [W, H] = (process.argv[4] || '844x390').split('x').map(Number);
const b = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true })).newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 120)));
await p.goto(base + `?dev&go=${floor}`); await p.waitForFunction(() => window.__sev?.loaded, null, { timeout: 90000 });
await p.waitForSelector('#warn-go', { state: 'visible', timeout: 30000 });
await p.evaluate(() => { window.__fr = []; let l = performance.now(); const f = (t) => { window.__fr.push([+(t - l).toFixed(1), +t.toFixed(0)]); l = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
const t0 = await p.evaluate(() => performance.now()); await p.click('#warn-go'); await p.waitForTimeout(800); for (let i = 0; i < 4; i++) { if (await p.locator('#how-skip').isVisible().catch(() => false)) { await p.click('#how-skip'); await p.waitForTimeout(500); } } await p.waitForFunction(() => window.__sev.game, null, { timeout: 20000 }); await p.waitForTimeout(40000);
const gate = await p.evaluate(() => ({ visibleAt: window.__sev.visibleAt, gateMs: window.__sev.gateMs, progsVisible: window.__sev.programsAtVisible, progsEnd: window.__sev.renderer.info.programs.length }));
const r = await p.evaluate((t0) => { const a = window.__fr.map((x) => x[0]).sort((x, y) => y - x); return { frames: a.length, top: window.__fr.filter((x) => x[0] > 30).map((x) => x[0] + 'ms@' + ((x[1] - t0) / 1000).toFixed(1) + 's'), over50: a.filter((x) => x > 50).length, reach: globalThis.__reachMs }; }, t0);
const after = await p.evaluate(([t0, va]) => window.__fr.filter((x) => x[1] > va && x[0] > 250).map((x) => x[0] + 'ms@' + ((x[1] - t0) / 1000).toFixed(1) + 's'), [t0, gate.visibleAt || 0]);
console.log(`  floor visible at ${((gate.visibleAt - t0) / 1000).toFixed(1)} s (cover up ${gate.gateMs} ms); frames over 250 ms after that: ${after.length ? after.join(' ') : 'none'}; shader programs: ${gate.progsVisible} when visible, ${gate.progsEnd} at the end`);
console.log(`floor ${floor} ${W}x${H}: ${r.frames} frames, longest ${r.top.join(' ')} ms, over 50 ms: ${r.over50}, reach ms ${JSON.stringify(r.reach)}, errors ${errs.join('|') || 'none'}`);
await b.close();
