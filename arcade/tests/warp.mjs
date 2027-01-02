// CHOOSE GAME on a Chromebook: G opens the list, and every game puts you THERE (the list itself: choose-play.mjs) at once (nobody walks), then the game starts. A far click on a machine warps too, a near one walks.
//   node arcade/tests/warp.mjs [picture folder]      three pages at once, about a minute
import { serve, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs'; import fs, { globSync } from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = process.argv[2] || 'C:/Users/r_jay/.claude/games-polish/shots/warp'; fs.mkdirSync(OUT, { recursive: true });
const { PLACED, MACHINES } = await import('../places.js'), { AREA_SIGNS } = await import('../wayfinding.js'), { areaAt } = await import('../floor.js');
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL ' + m); } };
const srv = await serve([['/', ROOT + '/']]), BASE = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--mute-audio'] });
const UA = 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
async function room() {
  const c = await b.newContext({ viewport: { width: 1366, height: 641 }, userAgent: UA }), p = await c.newPage(); p.on('pageerror', (e) => { bad++; console.log('PAGEERR', String(e).slice(0, 180)); });
  // the games themselves are not loaded here: an empty page in their place (this test is about getting there)
  await p.route(/127\.0\.0\.1:\d+\/(?!arcade\/|void-titan\/(?!index|\?))[^?]*(\/|index\.html)(\?.*)?$/, (r) => r.request().isNavigationRequest() ? r.fulfill({ contentType: 'text/html', body: '<title>game</title>' }) : r.continue());
  await p.goto(BASE + '/arcade/index.html?offline=1'); await p.waitForFunction(() => window.__sbfLobby && window.__sbfLobby.me, null, { timeout: 90000 }); await sleep(1500); return p;
}
const me = (p) => p.evaluate(() => { const m = window.__sbfLobby.me; return { x: m.x, z: m.z }; }), far = (m, s) => Math.hypot(m.x - s.front.x, m.z - s.front.z);
const list = [...PLACED, ...MACHINES].filter((s) => !s.twin && !s.cab.poster), third = (k) => list.filter((_, i) => i % 2 === k);
async function games(k) {
  const p = await room();
  for (const s of third(k)) { const id = s.cab.id; 
    await p.evaluate(() => window.__sbfLobby.place(0, 2.6, Math.PI)); await sleep(60); await p.keyboard.press('g');
    ok(await p.evaluate(() => !document.querySelector('.chz').hidden), id + ': G opens the games'); await p.evaluate((i) => document.querySelector(`.chz [data-cab="${i}"] .chzGo`).click(), id);
    await sleep(60); const m = await me(p); ok(far(m, s) < 0.6, `${id}: stands at its machine at once (${far(m, s).toFixed(1)} m away)`); let st; for (let i = 0; i < 24; i++) { await sleep(120);   // Boss Ripper fades out first and leaves the page
      st = await p.evaluate(() => ({ url: location.pathname, frame: [...document.querySelectorAll('iframe')].some((f) => f.getClientRects().length), card: [...document.querySelectorAll('#profile,#coinCard,#hoopsCard,#guestCard,#hoops,#coins,#hoopGo')].some((e) => !e.hidden && e.getClientRects().length), ride: !!(window.__sbfLobby && window.__sbfLobby.riding) })).catch(() => ({ url: 'left' }));
      if (!st.url.startsWith('/arcade/') || st.frame || st.card || st.ride) break; }
    ok(!st.url.startsWith('/arcade/') || st.frame || st.card || st.ride || s.cab.slide, id + ': the game or its card opens (' + JSON.stringify(st) + ')');
    if (st.frame && await p.evaluate(() => { const g = window.__arcade.game; g.close(); return !g.cab; }).catch(() => false)) { await sleep(120); continue; }   // the same page goes on: a new one for every game was too much for one browser
    for (let i = 0; i < 4; i++) try { await p.goto(BASE + '/arcade/index.html?offline=1'); break; } catch { await sleep(400); }   // the page was just leaving for the game by itself
    await p.waitForFunction(() => window.__sbfLobby && window.__sbfLobby.me, null, { timeout: 60000 }); await sleep(250); }
  await p.context().close();
}
await Promise.all([games(0), games(1)]); await b.close(); srv.close(); console.log(bad ? `${bad} of ${n} FAILED` : `warp: all ${n} checks ok, ${list.length} machines`); process.exit(bad ? 1 : 0);
