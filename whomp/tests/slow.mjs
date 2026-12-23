// a weak phone: 33 ms a frame for over 2 s takes the shadows and half the grass away, and normal frames do not
import { serve, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import { globSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = ROOT + '/ringroll/tests/out', srv = await serve([['/', ROOT + '/']]), b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage(); let bad = 0; p.on('pageerror', (e) => { bad++; console.log('ERROR', String(e).slice(0, 300)); });
await p.addInitScript(() => { const q = []; let T = 0; performance.now = () => T; window.requestAnimationFrame = (f) => q.push(f); window.__step = (n, ms = 1000 / 60) => { for (let i = 0; i < n; i++) { T += ms; for (const f of q.splice(0)) f(T); } }; });
await p.goto(`http://127.0.0.1:${srv.address().port}/whomp/index.html?seed=5`); await p.waitForFunction(() => document.querySelector('#cnt .btn')?.onclick, null, { timeout: 40000, polling: 200 }); await sleep(1500);
const v = await p.evaluate(() => { __step(3); document.querySelector('#cnt [data-n="1"]').click(); __step(400); const a = __whomp.thin, m = __whomp.mode(); __step(120, 33); return { mode: m, normal: a, slow: __whomp.thin }; });
const good = v.mode === 'play' && !v.normal && v.slow && !bad; console.log(good ? 'PASS' : 'FAIL', 'weak phone fallback', JSON.stringify(v)); await b.close(); srv.close(); process.exit(good ? 0 : 1);
