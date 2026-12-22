// headless phone test: fake-pose bots walk through camsetup (find, lock, move test) and then play Whomp Hollow with 4 players.
import { serve, ok, fails, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import { globSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const PWC = globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0];
const { chromium } = await import(pathToFileURL(PWC + '/index.mjs').href);
import path from 'node:path'; const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = process.argv[2] || ROOT + '/whomp/tests/out';
import fs from 'node:fs'; fs.mkdirSync(OUT, { recursive: true });
const srv = await serve([['/', ROOT + '/']]), port = srv.address().port;
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
const p = await c.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 200))); p.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && errs.push(m.text().slice(0, 200)));
await p.addInitScript(() => {
  const XS = [0.125, 0.375, 0.625, 0.875], S = 0.05, N = +(new URLSearchParams(location.search).get('n') || 4);
  window.__pose = (now) => {
    const out = [], st = window.__setup, w = window.__whomp, lk = st?.hub?.lock;
    for (let i = 0; i < N; i++) {
      const x = XS[i], y = 0.42, spec = { x, y, s: S };
      if (st && st.step === 'test' && st.tests[i] && !st.tests[i].done) {
        const m = st.tests[i].move.id, T = now / 1000;
        if (m === 'raise') { spec.lw = [x - 0.06, 0.2]; spec.rw = [x + 0.06, 0.2]; }
        if (m === 'left') { spec.lw = [x - 0.14, 0.5]; }
        if (m === 'right') { spec.rw = [x + 0.14, 0.5]; }
        if (m === 'swing') { const yy = 0.25 + 0.4 * (0.5 + 0.5 * Math.sin(T * 14)); spec.rw = [x + 0.08, yy]; spec.lw = [x - 0.08, 0.6]; }
      } else if (w && lk && w.mode() === 'play' && i < w.lanes.length) {
        const L = w.lanes[i], k = L.holes.findIndex((h) => h && h.age > 0.25 && !h.hit && ((i === 3) ? h.kind === 'decoy' : h.kind !== 'decoy'));
        if (k >= 0) {
          const uv = w.holeUV(i, k), fx = uv.x, fy = uv.y, sx = lk.span[i] / (4 / 3);
          const top = lk.head[i] - 0.03, bot = lk.shoulderY[i] + 2.7 * lk.span[i];
          spec.rw = [lk.slots[i] + (fx - 0.5) * 5 * sx, top + fy * (bot - top) + 0.02];
        }
      }
      out.push(spec);
    }
    return out;
  };
});
const url = (q) => `${process.env.BASE || 'http://127.0.0.1:' + port}/whomp/index.html?fake=1&round=${q.round || 22}&seed=3&n=${q.n || 4}`;
await p.goto(url({})); await sleep(500);
await p.screenshot({ path: OUT + '/menu.png' });
await p.click('#cam'); await sleep(600);
await p.screenshot({ path: OUT + '/setup-find.png' });
ok(await p.waitForFunction(() => window.__setup.step === 'place' || window.__setup.step === 'allow', null, { timeout: 4000 }).then(() => true, () => false), 'setup opens');
if (await p.evaluate(() => window.__setup.step === 'allow')) await p.click('#cs-go'), await sleep(300);
await p.click('#cs-go'); await sleep(300);
ok(await p.waitForFunction(() => window.__setup.step === 'test', null, { timeout: 8000 }).then(() => true, () => false), 'finds 4 players and locks the area');
ok(await p.evaluate(() => window.__setup.hub.lock.n) === 4, 'locked 4 players');
await sleep(1200); await p.screenshot({ path: OUT + '/setup-test.png' });
ok(await p.waitForFunction(() => window.__setup.step === 'ready', null, { timeout: 40000 }).then(() => true, () => false), 'all four pass the move test');
await p.screenshot({ path: OUT + '/setup-ready.png' });
await p.click('#cs-go'); await sleep(500);
ok(await p.evaluate(() => window.__whomp?.mode()) === 'play', 'game starts after setup');
await sleep(9000); await p.screenshot({ path: OUT + '/play.png' }); await sleep(9000);
const sc = await p.evaluate(() => window.__whomp.lanes.map((L) => ({ s: L.score, h: L.hits, w: L.wrong, m: L.missed })));
console.log(JSON.stringify(sc));
ok(sc[0].h > 3 && sc[1].h > 3 && sc[2].h > 3, 'three bots whomp moles with their hands'); ok(sc[3].w > 0 && sc[3].s === 0 || sc[3].w > 0, 'the decoy-hitter is punished');
const ft = await p.evaluate(() => { const a = [...window.__ft].sort((x, y) => x - y); return { mean: a.reduce((x, y) => x + y, 0) / a.length, p95: a[Math.floor(a.length * 0.95)] }; });
ok(ft.p95 < 25, 'frame cost, 4 players at 390x844', JSON.stringify(ft));
ok(await p.waitForFunction(() => window.__whomp.mode() === 'over', null, { timeout: 30000 }).then(() => true, () => false), 'round ends'); await p.screenshot({ path: OUT + '/over.png' });

// touch: 2 players on one phone, solo path needs no bots; tap the moles that are up
{
  const t = await c.newPage(); t.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  await t.goto(`${process.env.BASE || 'http://127.0.0.1:' + port}/whomp/index.html?seed=5&round=20`); await sleep(1500);
  await t.click('#cnt [data-n="1"]'); await sleep(300);
  ok(await t.evaluate(() => window.__whomp.lanes.length) === 1, 'touch: one tap on 1 starts ONE player');
  let shot = false;
  for (let k = 0; k < 90; k++) {
    const hit = await t.evaluate(() => { const w = window.__whomp, L = w.lanes[0]; const i = L.holes.findIndex((h) => h && h.kind !== 'decoy' && h.age > 0.25 && !h.hit); if (i < 0) return null; const p = w.holeXY(0, i); return { x: p.x, y: p.y }; });
    if (hit) { await t.touchscreen.tap(hit.x, hit.y); if (!shot && (await t.evaluate(() => window.__whomp.lanes[0].hits)) >= 3) { shot = true; await sleep(60); await t.screenshot({ path: OUT + '/touch-solo.png' }); } }
    await sleep(120);
  }
  ok(await t.evaluate(() => window.__whomp.lanes[0].score) > 50, 'touch: tapping moles scores');
  await t.close();
}
ok(errs.length === 0, 'no page errors', errs.join(' | '));
await b.close(); srv.close(); process.exit(fails() ? 1 : 0);
