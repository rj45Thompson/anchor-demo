// the first visit, COLD (cache off, a new browser each time): how long until the lobby's loading cover is gone, and whether anything of the Camera Deck or Puzzle Garden was fetched before that.   node arcade/tests/cold-start.mjs [runs=3]
import { serve, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import { globSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..'), runs = +(process.argv[2] || 3), SOUTH = /south\.js|\/scr-|decor\/garden|ui\/cam-(whomp|grabnight|rimriot|ringroll|beachkeeper|coconuts|cairn)/;
const srv = await serve([['/', ROOT + '/']]); let bad = 0; const times = [];
for (const [w, h] of [[390, 844], [844, 390], [390, 844]].slice(0, runs)) {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }), p = await c.newPage(); const cdp = await c.newCDPSession(p); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  const early = []; let gone = 0; p.on('request', (r) => { if (!gone && SOUTH.test(r.url())) early.push(r.url().replace(/^.*127.0.0.1:\d+/, '')); });
  const t0 = Date.now(); await p.goto(`http://127.0.0.1:${srv.address().port}/arcade/index.html?offline=1`, { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__arcade && window.__arcade.lobby && !document.querySelector('#load'), null, { timeout: 60000 }); gone = Date.now() - t0;
  times.push(gone); console.log(`${w}x${h}: loading cover gone after ${(gone / 1000).toFixed(1)} s; south files fetched before that: ${early.length}${early.length ? ' ' + early.slice(0, 4).join(' ') : ''}`);
  if (early.length) bad++; await b.close();
}
// the lazy south pieces: no page error when a south machine is the first thing the visit shows
for (const id of ['beachkeeper', 'popstackgarden']) { const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }); const c = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }), p = await c.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(String(e).slice(0, 120))); await p.goto(`http://127.0.0.1:${srv.address().port}/arcade/index.html?offline=1&at=${id}`); await sleep(9000);
  console.log(`?at=${id}: ${errs.length} page errors${errs.length ? ' ' + errs[0] : ''}`); if (errs.length) bad++; await b.close(); }
console.log(bad ? bad + ' FAILED' : 'cold start ok: ' + times.map((t) => (t / 1000).toFixed(1) + ' s').join(', ')); srv.close(); process.exit(bad ? 1 : 0);
