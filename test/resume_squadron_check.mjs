// Resume Squadron (games/resume-arkanoid.html): menu, play, pause, boss, end screen, at desktop and phone size.
//   node test/resume_squadron_check.mjs        (needs playwright-core; or set PLAYWRIGHT_CORE to its index.mjs as a file:// URL)
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, d) => {
    if (e) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript' }[path.extname(f)] || 'application/octet-stream' }); r.end(d);
  });
}).listen(0);
let bad = 0;
const ok = (cond, what) => { console.log((cond ? 'ok   ' : 'FAIL ') + what); if (!cond) bad++; };
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const [W, H, touch] of [[1280, 720, false], [412, 860, true]]) {
  const tag = `${W}x${H}:`, pg = await b.newPage({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(`http://127.0.0.1:${srv.address().port}/games/resume-arkanoid.html`);
  await pg.waitForTimeout(1500);
  const go = await pg.locator('#go').boundingBox();
  ok(go && go.y + go.height <= H && go.height >= 36, `${tag} START is on screen and big enough to press`);
  await pg.click('#go'); await pg.evaluate(() => __g.god());
  await pg.waitForTimeout(6200);
  ok(await pg.evaluate(() => __g.state === 'play' && __g.foes > 0), `${tag} the first job arrives as enemies`);
  const rows = await pg.evaluate(() => new Set([...document.querySelectorAll('#lives i')].map(e => Math.round(e.getBoundingClientRect().top))).size);
  ok(rows === 1, `${tag} the hull lights are on one line`);
  await pg.keyboard.press('Escape');
  ok(await pg.evaluate(() => __g.state === 'paused'), `${tag} Esc pauses`);
  await pg.keyboard.press('Escape');
  ok(await pg.evaluate(() => __g.state === 'play'), `${tag} Esc resumes`);
  await pg.evaluate(() => __g.toBoss());
  await pg.waitForTimeout(7500);
  ok(await pg.evaluate(() => __g.boss && __g.boss.parts.length === 4), `${tag} the boss arrives with four guns`);
  await pg.evaluate(() => __g.finish());
  await pg.waitForFunction(() => __g.state === 'over', null, { timeout: 40000 }).catch(() => {});
  ok(await pg.evaluate(() => __g.state === 'over' && document.querySelectorAll('#endList li').length === 17), `${tag} beating it shows all 17 jobs`);
  ok(await pg.evaluate(() => __g.rounds() === 0), `${tag} no bullets are left hanging`);
  ok(!errs.length, `${tag} no page errors ${errs.join(' | ')}`);
  await pg.close();
}
await b.close(); srv.close();
process.exit(bad ? 1 : 0);
