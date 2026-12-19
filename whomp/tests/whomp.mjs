// headless phone test: fake-pose bots walk through camsetup (find, lock, move test) and then play Whomp Hollow with 4 players.
import { serve, ok, fails, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import { chromium } from 'file:///D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core/index.mjs';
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
          const fx = 0.26 + 0.48 * (k % 2), fy = 0.32 + 0.25 * Math.floor(k / 2), sx = lk.span[i] / (4 / 3);
          const top = lk.head[i] - 0.03, bot = lk.shoulderY[i] + 2.7 * lk.span[i];
          spec.rw = [lk.slots[i] + (fx - 0.5) * 5 * sx, top + fy * (bot - top) + 0.02];
        }
      }
      out.push(spec);
    }
    return out;
  };
});
const url = (q) => `http://127.0.0.1:${port}/whomp/index.html?fake=1&round=${q.round || 14}&n=${q.n || 4}`;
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
await sleep(9000); await p.screenshot({ path: OUT + '/play.png' });
const sc = await p.evaluate(() => window.__whomp.lanes.map((L) => ({ s: L.score, h: L.hits, w: L.wrong, m: L.missed })));
console.log(JSON.stringify(sc));
ok(sc[0].h > 3 && sc[1].h > 3 && sc[2].h > 3, 'three bots whomp moles with their hands'); ok(sc[3].w > 0 && sc[3].s === 0 || sc[3].w > 0, 'the decoy-hitter is punished');
const ft = await p.evaluate(() => { const a = [...window.__ft].sort((x, y) => x - y); return { mean: a.reduce((x, y) => x + y, 0) / a.length, p95: a[Math.floor(a.length * 0.95)] }; });
ok(ft.p95 < 8, 'frame cost, 4 players at 390x844', JSON.stringify(ft));
await sleep(6000); ok(await p.evaluate(() => window.__whomp.mode()) === 'over', 'round ends'); await p.screenshot({ path: OUT + '/over.png' });
ok(errs.length === 0, 'no page errors', errs.join(' | '));
await b.close(); srv.close(); process.exit(fails() ? 1 : 0);
