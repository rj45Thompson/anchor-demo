// First visit: every game with an empty cache through arcade/play.html, phone upright and sideways; the files changed against origin/main come 2.5 s late. Fails on a page error, a file of ours missing, or a game that never draws. One still each, all on one sheet.
//   node arcade/tests/first-visit.mjs [game,game,...] [name of the sheet]      sheet: arcade/tests/out/<name>.png
import { serve, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs'; import fs, { globSync } from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { pathToFileURL } from 'node:url';
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = ROOT + '/arcade/tests/out'; fs.mkdirSync(OUT, { recursive: true });
const games = (process.argv[2] || 'wobbletower,sumo,minebot,airhockey,grabnight,ringroll,rimriot,whomp,hoops,skee,whack,claw').split(','), name = process.argv[3] || 'first-visit';
const late = new Set(execFileSync('git', ['diff', '--name-only', 'origin/main...HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim().split(/\r?\n/).map((f) => '/' + f)), srv = await serve([['/', ROOT + '/']]), base = `http://127.0.0.1:${srv.address().port}`;
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }), pics = []; let bad = 0;
const PLAY = ['.kit-play', '#menu button', '#cnt [data-n="1"]'];
const one = async (g, w, h) => {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }), p = await c.newPage(), errs = [], slow = new Set(), t0 = Date.now();
  p.on('pageerror', (e) => errs.push('error ' + String(e).slice(0, 160))); p.on('crash', () => errs.push('CRASH')); p.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(base) && !/favicon/.test(r.url())) errs.push(r.status() + ' ' + r.url().slice(base.length)); });
  await c.route((u) => late.has(u.pathname), async (r) => { slow.add(new URL(r.request().url()).pathname); await sleep(2500); await r.continue().catch(() => {}); });
  let drawn = 0, tapped = '';
  try { await p.goto(`${base}/arcade/play.html?g=${g}&offline`, { waitUntil: 'commit' });
    while (Date.now() - t0 < 26000) { await sleep(400);
      for (const f of p.frames().slice(1)) { try {
        if (!drawn && await f.evaluate(() => [...document.querySelectorAll('canvas')].some((q) => q.width > 200 && q.getBoundingClientRect().width > 200) && ![...document.querySelectorAll('#loading')].some((q) => q.getClientRects().length))) drawn = Date.now() - t0;
        if (!tapped) for (const s of PLAY) { const e = await f.$(s); if (e && await e.isVisible()) { const r = await e.boundingBox(); if (r && r.y > 0 && r.y < h && r.width > 20) { await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); tapped = `${s} at ${((Date.now() - t0) / 1000).toFixed(1)} s`; break; } } }
      } catch { /* the page is changing */ } }
      if (drawn && Date.now() - t0 > drawn + 7000) break; }
    const file = `${OUT}/${name}-${g}-${w}.png`; await p.screenshot({ path: file }); pics.push([g, w, h, file]);
  } catch (e) { errs.push('test ' + String(e).slice(0, 140)); }
  if (!drawn) errs.push('never drawn, at ' + p.url().slice(base.length)); if (errs.length) bad++;
  console.log(errs.length ? 'FAIL' : 'PASS', g.padEnd(12), `${w}x${h}`, `drawn ${(drawn / 1000).toFixed(1)} s, late files ${slow.size}, tapped ${tapped || '-'}`, [...new Set(errs)].join(' | ')); await c.close(); };
for (const g of games) { await one(g, 390, 780); await one(g, 844, 390); }
const s = await b.newPage({ viewport: { width: 1500, height: 900 } }); await s.setContent(`<body style="margin:8px;background:#222;color:#fff;font:14px sans-serif;display:flex;flex-wrap:wrap;gap:8px">${pics.map(([g, w, h, f]) => `<div>${g}<br><img style="height:${w < h ? 330 : 190}px" src="data:image/png;base64,${fs.readFileSync(f).toString('base64')}"></div>`).join('')}`); await sleep(500); await s.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
await b.close(); srv.close(); console.log(bad ? `FAIL ${bad}` : 'ALL PASS'); process.exit(bad ? 1 : 0);
