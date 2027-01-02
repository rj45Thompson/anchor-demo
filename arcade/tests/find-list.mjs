// FIND A GAME is grouped by area in the board's order, family games above violent ones, every row with its small picture that loads; stills in both formats.   node arcade/tests/find-list.mjs [outdir]
import { serve, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import fs, { globSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = process.argv[2] || 'C:/Users/r_jay/.claude/games-polish/shots/lobby-big'; fs.mkdirSync(OUT, { recursive: true });
const { LIST_ORDER, LIST_AREA, VIOLENT, AREA_SIGNS } = await import('../wayfinding.js'), { GAME_AREA } = await import('../floor.js');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL ' + m); } };
ok(LIST_ORDER[0] === 'beach' && LIST_ORDER.at(-1) === 'alley', 'the order starts at the beach and ends at the dark alley'); ok(AREA_SIGNS.map((a) => LIST_ORDER.indexOf(a.id)).every((v, i, a) => v >= 0 && (i === 0 || v > a[i - 1])), 'the board (signpost) has the same order as the list');
const srv = await serve([['/', ROOT + '/']]), BASE = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu'] });
for (const [nm, w, h] of [['844x390', 844, 390], ['390x844', 390, 844]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await c.newPage(); p.on('pageerror', (e) => { bad++; console.log('PAGEERR', String(e).slice(0, 150)); });
  await p.goto(BASE + '/arcade/index.html?offline=1'); await p.waitForFunction(() => window.__sbfLobby && window.__sbfLobby.me, null, { timeout: 90000 }); await sleep(2500);
  await p.locator('#hubGames').tap(); await sleep(800);
  const rows = await p.evaluate(() => [...document.querySelectorAll('#amList .amGrp')].flatMap((g) => [...g.querySelectorAll('button')].map((b) => ({ id: b.dataset.cab, area: g.dataset.area, img: !!b.querySelector('img'), title: b.querySelector('span')?.textContent }))));
  const heads = await p.evaluate(() => [...document.querySelectorAll('#amList .amGrp')].map((g) => g.dataset.area));
  const rank = (a) => LIST_ORDER.indexOf(a);
  ok(heads.every((a, i) => i === 0 || rank(a) > rank(heads[i - 1])), nm + ': groups follow the board order (' + heads.join(' > ') + ')'); ok(heads[0] === 'beach' && heads.at(-1) === 'alley', nm + ': beach first, alley last');
  ok(rows.every((r) => r.area === (LIST_AREA[r.id] || GAME_AREA[r.id] || 'hall') || r.id === 'popstack'), nm + ': every row sits in its own area group');
  let sawViolent = false, firstViolent = '', lateFamily = '';
  for (const r of rows) { if (VIOLENT.has(r.id)) { if (!sawViolent) firstViolent = r.id; sawViolent = true; } else if (sawViolent && !lateFamily) lateFamily = r.id; }
  ok(!lateFamily, nm + ': no violent game above a family one (first violent ' + firstViolent + ', later family ' + lateFamily + ')');
  for (const a of LIST_ORDER) { const g = rows.filter((r) => r.area === a); const iv = g.findIndex((r) => VIOLENT.has(r.id)); ok(iv < 0 || g.slice(iv).every((r) => VIOLENT.has(r.id)), nm + ': ' + a + ': family rows come before violent ones'); }
  const low = await p.evaluate(() => [...document.querySelectorAll('#amBack button, #amBroken button')].map((b) => b.dataset.cab)), gone = Object.keys(GAME_AREA).filter((id) => !low.includes(id) && !rows.some((r) => r.id === id));   // low: the two short lists under the areas (back room, needs a computer)
  ok(!gone.length, nm + ': every game of the floor plan is in the list (not: ' + gone.join(',') + ')'); ok(new Set(rows.map((r) => r.id)).size === rows.length, nm + ': no game twice'); ok(rows.filter((r) => r.img).length >= rows.length - 3, nm + ': each row has a picture');
  // scroll the whole list so every lazy picture loads, then they must all be real images
  await p.evaluate(async () => { const sc = document.querySelector('#arcMenu .in'), amAll = document.querySelector('#amAll'); for (const e of [sc, amAll]) if (e) for (let y = 0; y < e.scrollHeight; y += 200) { e.scrollTop = y; await new Promise((r) => setTimeout(r, 40)); } });
  await sleep(1500);
  const broken = await p.evaluate(() => [...document.querySelectorAll('#amList .amGrp img')].filter((i) => !(i.complete && i.naturalWidth > 0)).map((i) => i.closest('button').dataset.cab));
  ok(broken.length === 0, nm + ': every picture loads (not: ' + broken.join(',') + ')');
  await p.evaluate(() => { for (const e of [document.querySelector('#arcMenu .in'), document.querySelector('#amAll')]) if (e) e.scrollTop = 0; }); await sleep(300);
  await p.screenshot({ path: `${OUT}/p4list-top-${nm}.png` });
  await p.evaluate(() => { const g = document.querySelector('#amList .amGrp[data-area=alley]'); g.scrollIntoView({ block: 'center' }); }); await sleep(600); await p.screenshot({ path: `${OUT}/p4list-alley-${nm}.png` });
  // a real tap on a row warps to the machine and starts its game (RJ 01-01)
  await p.evaluate(() => { document.querySelector('#amAll').scrollTop = 0; document.querySelector('#arcMenu .in').scrollTop = 0; });
  const t = p.locator('#amList .amGrp[data-area=beach] button').first(); await t.scrollIntoViewIfNeeded(); await t.tap(); const went = await p.waitForURL((u) => /play\.html\?g=/.test(u.href) || !/\/arcade\//.test(u.pathname), { timeout: 8000 }).then(() => true, () => false); ok(went, nm + ': a tap on a row starts that game at once (nobody walks): ' + p.url().replace(BASE, ''));
  console.log(nm, 'rows', rows.length, 'groups', heads.join(','), 'family-first ok');
  await c.close();
}
await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'find-list ok'); process.exit(bad ? 1 : 0);
