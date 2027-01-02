// the air hockey table in the hall and in the Party Room: real touch walks up to it, PLAY opens the game, Back stands at the same table   node arcade/tests/airhockey.mjs
import { serve, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import fs, { globSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = ROOT + '/arcade/tests/out'; fs.mkdirSync(OUT, { recursive: true });
const srv = await serve([['/', ROOT + '/']]), at = `http://127.0.0.1:${srv.address().port}/`, b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', m, x === undefined ? '' : JSON.stringify(x)); };
const ready = (p) => p.waitForFunction(() => window.__arcade && __arcade.hall && __arcade.hall.ready && __arcade.lobby.me, null, { timeout: 90000, polling: 300 });
for (const [room, key] of [['partyroom', 'airhockey'], ['arcade', 'hockeytable'], ['arcade', 'hockeytable1']]) for (const [nm, w, h] of [['l', 844, 390], ['p', 390, 844]]) {
  if (key === 'hockeytable1' && nm === 'p') continue;
  const id = `${room} ${key} ${nm}`, c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1.5 }), p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 250)));
  try {
    await p.goto(`${at}${room}/?offline&at=${key}`); await ready(p); await sleep(6000);
    const near = await p.evaluate(() => __arcade.near); ok(near === 'airhockey', `${id}: a player who comes back stands at the table`, near);
    await p.screenshot({ path: `${OUT}/ah-${room}-${key}-${nm}.png`, timeout: 90000 });
    if (key !== 'hockeytable1') { await p.goto(`${at}${room}/?offline`); await ready(p); await sleep(6000); if (room === 'partyroom') await p.screenshot({ path: `${OUT}/ah-${room}-start-${nm}.png`, timeout: 90000 });
      const n = await p.evaluate(() => { document.querySelector('#hubGames').click(); return document.querySelectorAll('.chzSec:not([data-group=last]) [data-cab="airhockey"]').length; }); ok(n === 1, `${id}: AIR HOCKEY is in the GAMES list once`, n);
      await p.evaluate(() => document.querySelector('.chz [data-cab="airhockey"] .chzGo').click()); }
    else await p.locator('#hubAct').tap();
    await p.waitForURL(/play\.html\?.*g=airhockey/, { timeout: 40000 }); ok(true, `${id}: the walk ends at the table and the game opens`); await sleep(5000);
    ok(p.frames().some((f) => /air-hockey/.test(f.url())), `${id}: the game itself is loaded`, p.url().replace(at, ''));
    await p.goBack().catch(() => {}); await sleep(1500); if (/play\.html/.test(p.url())) await p.goBack().catch(() => {}); await ready(p); await sleep(2500);
    ok(p.url().includes('/' + room + '/') && await p.evaluate(() => __arcade.near) === 'airhockey', `${id}: Back stands at the same table`, p.url().replace(at, ''));
  } catch (e) { ok(false, `${id}: ran through`, String(e).slice(0, 260) + ' ' + p.url().replace(at, '')); await p.screenshot({ path: `${OUT}/ah-fail-${room}-${nm}.png`, timeout: 90000 }).catch(() => {}); }
  ok(!errs.length, `${id}: no page errors`, errs); await c.close();
}
await b.close(); srv.close(); process.exit(bad ? 1 : 0);
