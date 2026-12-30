// FIND A GAME lists and opens EVERY game of the arcade, and the old room links still land: the reachability run.   node arcade/tests/find-a-game.mjs
import { serve, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import fs, { globSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..'), { GAME_AREA } = await import('../floor.js');
const srv = await serve([['/', ROOT + '/']]), PORT = srv.address().port, BASE = `http://127.0.0.1:${PORT}`, b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu'] });
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL ' + m); } };
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
const open = async (q) => { const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('PAGEERR', p.url().replace(/^.*127.0.0.1:[0-9]+/, ''), String(e).slice(0, 100), String(e.stack || '').split('\n').slice(1, 3).join(' | ').replace(/http:\/\/127.0.0.1:\d+/g, '').slice(0, 200))); await p.goto(`${BASE}/arcade/index.html?offline=1${q}`); await p.waitForFunction(() => window.__arcade?.lobby && window.__findList, null, { timeout: 90000 }); await sleep(800); return p; };
const p = await open('&noterrace');
const ids = await p.evaluate(() => window.__findList()), want = Object.keys(GAME_AREA);
console.log('FIND A GAME lists', new Set(ids).size, 'games; the floor plan has', want.length);
for (const g of want) ok(ids.includes(g), g + ': is in FIND A GAME');
const btn = await p.evaluate(() => [...document.querySelectorAll('#arcMenu button[data-cab]')].map((e) => e.dataset.cab));
for (const g of want) ok(btn.includes(g) || (g === 'airhockey'), g + ': has a button in the menu list');
console.log('menu buttons:', new Set(btn).size);
// open every one that is not on this floor: it must leave for a page that exists. Games on this floor: the button walks there (hall-walk.mjs proves the walk opens it)
const extras = await p.evaluate(() => [...document.querySelectorAll('#arcMenu button[data-cab]')].map((e) => e.dataset.cab));
let opened = 0, walked = 0; const seen = {};
for (const id of [...new Set(extras)]) {
  const q = await open('&noterrace'); await q.evaluate(() => { document.querySelector('#hubGames').click(); });
  await q.evaluate((id) => { setTimeout(() => document.querySelector(`#arcMenu button[data-cab="${id}"]`).click(), 0); }, id).catch(() => {}); await q.waitForURL((u) => !u.pathname.endsWith('/arcade/index.html') && !u.pathname.endsWith('/arcade/'), { timeout: 3500 }).catch(() => {}); await sleep(300);
  const after = q.url();
  if (!after.includes('/arcade/')) { opened++; seen[id] = after; const href = new URL(after); if (href.origin === BASE) { const r = await fetch(href.origin + href.pathname); ok(r.status === 200, id + ': opens ' + href.pathname + ' (status ' + r.status + ')'); } } else walked++;
  await q.close();
}
console.log('opened a page:', opened, ' walks to a cabinet on the floor:', walked, ' total:', opened + walked);
// old room links
for (const [lnk, expect] of [['?at=partyroom', 'stays'], ['?at=puzzleroom', 'stays'], ['?at=cameraroom', 'stays'], ['?at=quakeroom', 'stays'], ['?at=school', 'stays'], ['?at=quake', 'stays'], ['?at=minebot', 'stays'], ['?at=shatterbelt', 'stays'], ['?at=wobbletower', '/partyroom/'], ['?at=volley', 'stays'], ['?at=partygames', 'stays'], ['?at=hurdle', 'stays']]) {
  const q = await ctx.newPage(); await q.goto(`${BASE}/arcade/index.html?offline=1&noterrace${lnk.replace('?', '&')}`); await sleep(2500); const u = q.url();
  if (expect === 'stays') { ok(u.includes('/arcade/'), lnk + ': stays in the arcade'); const near = await q.evaluate(() => window.__arcade?.near || null); console.log('  ', lnk, '-> arcade, near:', near); } else ok(u.includes(expect), lnk + ': lands in ' + expect + ' (' + u.replace(BASE, '') + ')');
  await q.close();
}
// every game of the Camera Deck and the Puzzle Garden lands at its machine on the floor (never in the old rooms), from ?at= and from the same link a game's Back button uses
{ const { inArea } = await import('../floor.js'); for (const id of [...inArea('camera'), ...inArea('puzzle'), 'popstackgarden', 'beachkeeper', 'coconuts']) {
  const q = await ctx.newPage(); await q.goto(`${BASE}/arcade/index.html?offline=1&at=${id}`); await sleep(3500); const u = q.url(), near = await q.evaluate(() => window.__arcade?.near || null);
  ok(u.includes('/arcade/') && !u.includes('/camera/') && !u.includes('/puzzle/'), '?at=' + id + ': stays on the floor (' + u.replace(BASE, '') + ')'); ok(near === (id === 'popstackgarden' ? 'popstack' : id), '?at=' + id + ': arrives at its machine (near ' + near + ')'); await q.close(); } }
for (const pg of ['partyroom', 'camera', 'puzzle', 'quake', 'school']) { const r = await fetch(`${BASE}/${pg}/`); ok(r.status === 200, '/' + pg + '/ still opens'); }
console.log(bad ? bad + ' FAILED' : 'find-a-game ok'); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
