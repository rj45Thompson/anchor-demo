// headless phone test: fake-pose bots walk through camsetup (find, lock, move test) and then play Whomp Hollow with 4 players.
import { serve, ok, fails, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import { globSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const PWC = globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0];
const { chromium } = await import(PWC ? pathToFileURL(PWC + '/index.mjs').href : 'playwright-core');
import path from 'node:path'; const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = process.argv[2] || ROOT + '/rimriot/tests/out';
import fs from 'node:fs'; fs.mkdirSync(OUT, { recursive: true });
const srv = await serve([['/', ROOT + '/']]), port = srv.address().port;
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
const p = await c.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 200))); p.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && errs.push(m.text().slice(0, 200)));
await p.addInitScript(() => {
  const XS = [0.125, 0.375, 0.625, 0.875], S = 0.05, N = +(new URLSearchParams(location.search).get('n') || 4);
  window.__pose = (now) => {
    const out = [], st = window.__setup, T = now / 1000;
    for (let i = 0; i < N; i++) {
      const x = XS[i], y = 0.42, spec = { x, y, s: S };
      if (st && st.step === 'test' && st.tests[i] && !st.tests[i].done) {
        const m = st.tests[i].move.id;
        if (m === 'raise') { spec.lw = [x - 0.06, 0.2]; spec.rw = [x + 0.06, 0.2]; }
        if (m === 'left') spec.lw = [x - 0.14, 0.5];
        if (m === 'right') spec.rw = [x + 0.14, 0.5];
        if (m === 'swing') { spec.rw = [x + 0.08, 0.25 + 0.4 * (0.5 + 0.5 * Math.sin(T * 14))]; spec.lw = [x - 0.08, 0.6]; }
      } else if (window.__rim && window.__rim.mode() === 'play') {
        const E = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * k * (10 - 15 * k + 6 * k * k)), ph = (T + i * 0.37) % 2.2, y0 = y + 2.6 * S, d = 5 * S * E(ph / 0.42) * (1 - E((ph - 0.6) / 0.9));   // a real arm: from rest to rest, 1.9 shoulder widths in 0.42 s, 30 camera pictures a second (it was a jerk of even speed at 60)
        spec.rw = [x + S, y0 - d];
      }
      out.push(spec);
    }
    return out;
  };
});
const url = (q) => `${process.env.BASE || 'http://127.0.0.1:' + port}/rimriot/index.html?fake=1&n=${q.n || 4}`;
await p.goto(url({})); await sleep(2500);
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
ok(await p.evaluate(() => { const r = document.getElementById('cs-go').getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.id; }) === 'cs-go', 'PLAY button is tappable');
await p.evaluate(() => document.getElementById('cs-go').click()); await sleep(500);
ok(await p.evaluate(() => window.__rim?.mode()) === 'play', 'game starts after setup');
await sleep(1000); await p.screenshot({ path: OUT + '/play.png' }); await sleep(6000);
const sc = await p.evaluate(() => window.__rim.lanes.map((L) => ({ s: L.score, m: L.made, left: L.left })));
console.log(JSON.stringify(sc));
ok(sc.every((x) => x.m >= 1 && x.left < 5), 'all four players score with a push-up throw');
const ft = await p.evaluate(() => { const a = [...window.__ft].sort((x, y) => x - y); return { mean: a.reduce((x, y) => x + y, 0) / a.length, p95: a[Math.floor(a.length * 0.95)] }; });
ok(ft.p95 < 25, 'frame cost, 4 players at 390x844', JSON.stringify(ft));
ok(await p.waitForFunction(() => window.__rim.mode() === 'over', null, { timeout: 40000 }).then(() => true, () => false), 'round ends after 5 balls each'); await p.screenshot({ path: OUT + '/over.png' });
ok(errs.length === 0, 'no page errors', errs.join(' | '));
await b.close(); srv.close(); process.exit(fails() ? 1 : 0);
