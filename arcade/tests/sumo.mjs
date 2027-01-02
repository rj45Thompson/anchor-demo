// FRUIT SUMO's cabinet in the hall: a player who comes back stands at it, its picture shows, PLAY opens the game   node arcade/tests/sumo.mjs   (stills -> OUT)
import { serve, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import fs, { globSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = process.env.OUT || ROOT + '/arcade/tests/out'; fs.mkdirSync(OUT, { recursive: true });
const srv = await serve([['/', ROOT + '/']]), b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
let bad = 0; const ok = (c, m, x = '') => { console.log((c ? 'ok   ' : 'FAIL ') + m, x); if (!c) bad++; };
for (const [nm, w, h] of [['l', 844, 390], ['p', 390, 844]]) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })).newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`http://127.0.0.1:${srv.address().port}/arcade/?at=sumo`); await p.waitForFunction(() => window.__arcade?.near, null, { timeout: 60000 }); await sleep(5000);
  ok(await p.evaluate(() => __arcade.near) === 'sumo', nm + ': stands at FRUIT SUMO', await p.evaluate(() => __arcade.near));
  await p.screenshot({ path: `${OUT}/sumo-hall-${nm}.png` });
  ok(await p.evaluate(() => { document.querySelector('#hubGames').click(); return document.querySelectorAll('.chzSec:not([data-group=last]) [data-cab="sumo"]').length; }) === 1, nm + ': in the GAMES list once');
  await p.evaluate(() => document.querySelector('.chz [data-cab="sumo"] .chzGo').click());
  await p.waitForURL(/g=sumo|sumo3d/, { timeout: 40000 }); await sleep(9000); await p.screenshot({ path: `${OUT}/sumo-open-${nm}.png` });
  ok(true, nm + ': the game opens', p.url().replace(/.*:\d+/, '')); ok(!errs.length, nm + ': no page errors', errs.slice(0, 3).join(' | ')); await p.context().close();
}
await b.close(); srv.close(); process.exit(bad ? 1 : 0);
