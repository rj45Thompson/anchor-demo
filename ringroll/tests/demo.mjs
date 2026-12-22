// frames of the grader hooks: whomp ?demo=hit and claw ?demo=target. Writes PNGs to ringroll/tests/out.
import { serve, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import { globSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path'; import fs from 'node:fs';
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = ROOT + '/ringroll/tests/out'; fs.mkdirSync(OUT, { recursive: true });
const srv = await serve([['/', ROOT + '/']]), BASE = 'http://127.0.0.1:' + srv.address().port;
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
const c = await b.newContext({ viewport: { width: 915, height: 412 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
const p = await c.newPage();
await p.goto(BASE + '/whomp/index.html?demo=hit'); await sleep(1200); await p.click('#cnt [data-n="1"]'); await sleep(900);
for (let i = 0; i < 6; i++) { await sleep(300); await p.screenshot({ path: `${OUT}/demo-hit-${i}.png` }); }
await p.goto(BASE + '/arcade/play3d/claw/index.html?demo=target'); await sleep(6000); await p.screenshot({ path: OUT + '/demo-target.png' });
await b.close(); srv.close();
