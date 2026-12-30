// the FIND A GAME list, exactly: the GAME_AREA ids minus starfighter and 2048, none twice, no violent row above a family row, the areas in the board's order.   node arcade/tests/find-list-exact.mjs
import { serve, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import { globSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..'), { LIST_ORDER, VIOLENT } = await import('../wayfinding.js'), { GAME_AREA } = await import('../floor.js');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL ' + m); } };
const want = Object.keys(GAME_AREA).filter((g) => g !== 'starfighter' && g !== '2048').sort();
const srv = await serve([['/', ROOT + '/']]), b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu'] });
for (const [nm, w, h] of [['844x390', 844, 390], ['390x844', 390, 844]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }), p = await c.newPage(); p.on('pageerror', (e) => { bad++; console.log('PAGEERR', String(e).slice(0, 150)); });
  await p.goto(`http://127.0.0.1:${srv.address().port}/arcade/index.html?offline=1`); await p.waitForFunction(() => window.__sbfLobby && window.__sbfLobby.me, null, { timeout: 90000 }); await sleep(2000);
  await p.locator('#hubGames').tap(); await sleep(800);
  const rows = await p.evaluate(() => [...document.querySelectorAll('#amList .amGrp')].flatMap((g) => [...g.querySelectorAll('button')].map((b) => ({ id: b.dataset.cab, area: g.dataset.area }))));
  const ids = rows.map((r) => r.id);
  ok(new Set(ids).size === ids.length, nm + ': no game twice (' + ids.filter((x, i) => ids.indexOf(x) !== i).join(',') + ')');
  ok(JSON.stringify([...ids].sort()) === JSON.stringify(want), nm + ': the list is exactly the floor-plan games minus starfighter and 2048 (missing ' + want.filter((x) => !ids.includes(x)).join(',') + '; extra ' + ids.filter((x) => !want.includes(x)).join(',') + ')');
  ok(rows.length === want.length, nm + ': ' + rows.length + ' rows, want ' + want.length);
  let seenV = ''; for (const r of rows) { if (VIOLENT.has(r.id)) seenV ||= r.id; else ok(!seenV, nm + ': family row ' + r.id + ' stands below the violent ' + seenV); }
  const heads = rows.map((r) => r.area).filter((a, i, A) => i === 0 || a !== A[i - 1]); ok(new Set(heads).size === heads.length, nm + ': every area is one block (' + heads.join(',') + ')');
  const rk = heads.map((a) => LIST_ORDER.indexOf(a)); ok(rk.every((v, i) => v >= 0 && (i === 0 || v > rk[i - 1])), nm + ': areas follow the board order (' + heads.join(' > ') + ')');
  console.log(nm, rows.length, 'rows;', heads.join(' > ')); await c.close();
}
await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'find-list-exact ok'); process.exit(bad ? 1 : 0);
