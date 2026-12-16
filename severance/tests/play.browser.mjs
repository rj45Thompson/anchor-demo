// Plays the game in headless system Chrome with a real mouse and real touches, and saves frames.
//   node severance/tests/play.browser.mjs <folder for screenshots> [base url]
// Without a base url it serves the repository itself on a free port.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core');
const shots = process.argv[2];
if (!shots) throw new Error('give a folder for the screenshots');
let base = process.argv[3], server = null;
if (!base) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp' };
  server = createServer(async (req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    try { const b = await readFile(join(root, p)); res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' }); res.end(b); }
    catch { res.writeHead(404); res.end(); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}/severance/`;
}
let pass = 0; const bad = [];
const ok = (label, cond, detail = '') => { console.log((cond ? '  ok  ' : 'FAIL  ') + label + (detail ? '  (' + detail + ')' : '')); if (cond) pass++; else bad.push(label); };
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const wait = (p, ms) => p.waitForTimeout(ms);
const still = (page, kind, extra = '') => page.evaluate(([kind, extra]) => {
  const gm = window.__sev.game;
  gm.phase = 'waves'; gm.spawned = 1; gm.waveT = 1e9; gm.stapleT = 1e9; gm.ents.length = 0; gm.staplers.length = 0;
  const e = gm.make(kind, { x: gm.W / 2, y: 450, vx: 0, vy: 0 }); e.g = 0; e.vr = 0; e.rot = 0; e.age = 1; e.k = Object.assign({}, e.k, { zig: false });
  if (extra) new Function('e', 'gm', extra)(e, gm);
}, [kind, extra]);
try {
  // ---------- desktop, mouse ----------
  let page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(base + '?seed=11');
  await wait(page, 2600);
  await page.screenshot({ path: join(shots, '01-title.png') });
  ok('the title shows the logo', await page.locator('.logo').evaluate((e) => e.complete && e.naturalWidth > 0));
  await page.click('#play-pointer');
  await wait(page, 500);
  ok('play starts a game', await page.evaluate(() => window.__sev.state === 'play' && !!window.__sev.game));

  await still(page, 'steve');
  await wait(page, 2400);
  await page.screenshot({ path: join(shots, '02-steve.png') });
  await page.mouse.move(300, 330);
  await wait(page, 120);
  for (let x = 300; x <= 1000; x += 70) { await page.mouse.move(x, 330 - (x - 300) * 0.02); await wait(page, 12); }
  await wait(page, 160);
  await page.screenshot({ path: join(shots, '03-cut.png') });
  let r = await page.evaluate(() => ({ left: window.__sev.game.ents.length, saved: window.__sev.game.saved, pieces: window.__sev.gore.pieces.filter((p) => !p.limb).length }));
  ok('a fast mouse swing cuts Steve', r.left === 0 && r.saved >= 185000, JSON.stringify(r));
  ok('his body splits into two pieces', r.pieces >= 2, JSON.stringify(r));
  await wait(page, 500);
  await page.screenshot({ path: join(shots, '04-falling.png') });

  // the pieces can be cut again
  await page.evaluate(() => { for (const p of window.__sev.gore.pieces) { p.vx = p.vy = p.vr = 0; p.age = 1; if (!p.limb) { p.x = window.__sev.game.W / 2; p.y = 250; } } });
  const before = await page.evaluate(() => window.__sev.gore.pieces.filter((p) => p.gen > 1 && !p.limb).length);
  await page.evaluate(() => { const a = window.__sev; a.bladeSegs('again', [[a.game.W / 2 - 500, 250, a.game.W / 2 + 500, 250]]); });
  r = await page.evaluate(() => window.__sev.gore.pieces.filter((p) => p.gen > 1 && !p.limb).length);
  ok('a piece in the air can be cut again', before === 0 && r >= 2, String(r));
  ok('words fall out of Steve', await page.evaluate(() => window.__sev.gore.words.length > 0));

  await still(page, 'dog');
  await page.evaluate(() => { const gm = window.__sev.game, e = gm.ents[0]; window.__sev.gore.pieces.length = 0; gm.swipe('dogtest', e.x - 500, e.y, e.x + 500, e.y); gm.rest('dogtest'); });
  await wait(page, 700);
  await page.screenshot({ path: join(shots, '04b-biscuit.png') });
  r = await page.evaluate(() => ({ s: window.__sev.game.strikes, p: window.__sev.gore.pieces.length, g: window.__sev.gore.ghosts.length }));
  ok('slicing Biscuit is a strike, and he is never shown in pieces', r.s === 1 && r.p === 0 && r.g === 1, JSON.stringify(r));
  await page.evaluate(() => { window.__sev.game.strikes = 0; window.__sev.gore.ghosts.length = 0; });

  await page.mouse.move(380, 330);
  await wait(page, 300);
  await still(page, 'pam');
  await wait(page, 400);
  for (let x = 380; x <= 900; x += 14) { await page.mouse.move(x, 330); await wait(page, 70); }
  r = await page.evaluate(() => window.__sev.game.ents.length);
  ok('moving slowly over a boss does not cut her', r === 1);

  await page.evaluate(() => { const gm = window.__sev.game; gm.ents.length = 0; gm.throwStapler(0, 100); });
  await wait(page, 900);
  await page.screenshot({ path: join(shots, '05-stapler.png') });
  await wait(page, 1500);
  r = await page.evaluate(() => window.__sev.game.strikes);
  ok('a stapler hits a head that stays put', r === 1);
  await page.evaluate(() => { window.__sev.game.throwStapler(0, 100); });
  await page.keyboard.down('ArrowRight'); await wait(page, 520); await page.keyboard.up('ArrowRight');
  await wait(page, 1900);
  r = await page.evaluate(() => ({ s: window.__sev.game.strikes, d: window.__sev.game.dodges }));
  ok('moving the head with the arrow keys dodges it', r.s === 1 && r.d === 1, JSON.stringify(r));

  await page.keyboard.press('Escape');
  ok('Esc pauses', await page.evaluate(() => window.__sev.state === 'pause'));
  await wait(page, 250);
  await page.screenshot({ path: join(shots, '06-pause.png') });
  await page.click('#resume');
  ok('Back to work resumes', await page.evaluate(() => window.__sev.state === 'play'));

  await page.evaluate(() => {
    const gm = window.__sev.game;
    gm.ents.length = 0; gm.staplers.length = 0; gm.strikes = 0; gm.q = 3; gm.spec = Object.assign({}, gm.spec, { boss: 'ceo' }); gm.phase = 'boss';
    gm.f.staplers = false;
    gm.bossEnt = gm.make('ceo'); gm.bossEnt.minionT = 1e9; gm.events.push({ type: 'boss', kind: 'ceo' });
  });
  await wait(page, 3200);
  for (let i = 0; i < 6; i++) {
    const b = await page.evaluate(() => { const e = window.__sev.game.bossEnt; return { x: e.x * innerHeight / 1000, y: e.y * innerHeight / 1000 }; });
    await page.mouse.move(b.x - 330, b.y + (i % 2 ? 60 : -60));
    await wait(page, 330);
    for (let k = 1; k <= 8; k++) { await page.mouse.move(b.x - 330 + k * 85, b.y + (i % 2 ? 60 - k * 15 : -60 + k * 15)); await wait(page, 10); }
    await page.mouse.move(40, 700); await wait(page, 260);
  }
  r = await page.evaluate(() => { const e = window.__sev.game.bossEnt; return e && { hp: e.hp, max: e.maxHp }; });
  ok('the CEO takes cut after cut and is still standing', r && r.hp < r.max && r.hp > 0, JSON.stringify(r));
  await page.screenshot({ path: join(shots, '07-ceo.png') });
  await page.evaluate(() => { const gm = window.__sev.game, e = gm.bossEnt; e.hp = 1; e.cool = 0; gm.swipe('t', e.x - 500, e.y, e.x + 500, e.y); });
  await wait(page, 350);
  await page.screenshot({ path: join(shots, '08-ceo-down.png') });
  ok('the last cut finishes him', await page.evaluate(() => !window.__sev.game.bossEnt));

  // the end of a fiscal year
  await page.evaluate(() => { const gm = window.__sev.game; gm.ents.length = 0; gm.phase = 'cleared'; gm.phaseT = 0.2; gm.q = 3; });
  await page.locator('#year').waitFor({ state: 'visible', timeout: 15000 });
  await page.screenshot({ path: join(shots, '08b-year.png') });
  ok('closing Q4 offers another year or retirement', await page.locator('#year-quit').isVisible());
  await page.click('#year-more');
  ok('Work another year starts year 2 at Q1', await page.evaluate(() => window.__sev.state === 'play' && window.__sev.game.year === 2 && window.__sev.game.q === 0));

  // a quarter boss hiding behind the intern
  await page.evaluate(() => {
    const gm = window.__sev.game;
    gm.ents.length = 0; gm.phase = 'boss'; gm.f.staplers = false;
    gm.bossEnt = gm.make('consult'); gm.bossEnt.minionT = 1e9; gm.bossEnt.age = 3.6;
  });
  await wait(page, 2300);
  await page.screenshot({ path: join(shots, '08c-shield.png') });
  ok('the Consultant puts the intern between you and him', await page.evaluate(() => window.__sev.game.ents.some((e) => e.kind === 'intern' && e.orbit)));

  await still(page, 'intern', 'gm.strikes = 2;');
  await wait(page, 500);
  await page.screenshot({ path: join(shots, '09a-intern.png') });
  await page.evaluate(() => { const gm = window.__sev.game, e = gm.ents[0]; gm.swipe('t2', e.x - 500, e.y, e.x + 500, e.y); });
  await wait(page, 3500);
  await page.screenshot({ path: join(shots, '09-let-go.png') });
  ok('the third strike opens the results', await page.locator('#over').isVisible());
  ok('the results name the money saved', /\$/.test(await page.locator('#over-saved').textContent()));
  await page.click('#again');
  await wait(page, 400);
  ok('Reapply starts again with no strikes', await page.evaluate(() => window.__sev.state === 'play' && window.__sev.game.strikes === 0));
  await page.keyboard.press('Escape');
  await page.click('#opt-blood2');
  await page.click('#resume');
  await page.evaluate(() => window.__sev.gore.clear());
  await still(page, 'karl', 'e.hp = 1;');
  await page.evaluate(() => { const gm = window.__sev.game, e = gm.ents[0]; gm.swipe('t3', e.x - 500, e.y + 30, e.x + 500, e.y - 30); });
  await wait(page, 400);
  await page.screenshot({ path: join(shots, '10-blood-off.png') });
  r = await page.evaluate(() => ({ drops: window.__sev.gore.drops.length, paper: window.__sev.gore.paper.length, lens: window.__sev.gore.lens.length }));
  ok('with blood off there is no blood, only paperwork', r.drops === 0 && r.lens === 0 && r.paper > 0, JSON.stringify(r));
  ok('no errors on desktop', !errors.length, errors.slice(0, 3).join(' | '));
  await page.close();

  // ---------- phone, portrait, real touches ----------
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  page = await ctx.newPage();
  const errs2 = [];
  page.on('pageerror', (e) => errs2.push(String(e)));
  await page.goto(base + '?seed=5');
  await wait(page, 2200);
  await page.screenshot({ path: join(shots, '11-phone-title.png') });
  await page.tap('#play-pointer');
  await wait(page, 2500);
  await still(page, 'brad');
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await touch('touchStart', 20, 390);
  for (let x = 20; x <= 370; x += 50) { await touch('touchMove', x, 390 - (x - 20) * 0.1); await wait(page, 14); }
  await touch('touchEnd');
  await wait(page, 200);
  await page.screenshot({ path: join(shots, '12-phone-cut.png') });
  r = await page.evaluate(() => ({ left: window.__sev.game.ents.length, saved: window.__sev.game.saved }));
  ok('a finger swipe cuts Brad on a phone', r.left === 0 && r.saved >= 410000, JSON.stringify(r));
  await page.evaluate(() => { window.__sev.game.throwStapler(0, 100); });
  const h = await page.evaluate(() => ({ x: window.__sev.head.x * innerHeight / 1000, y: window.__sev.head.y * innerHeight / 1000 }));
  await touch('touchStart', h.x, h.y);
  for (let k = 1; k <= 10; k++) { await touch('touchMove', h.x + k * 14, h.y); await wait(page, 40); }
  await touch('touchEnd');
  await wait(page, 2300);
  r = await page.evaluate(() => ({ s: window.__sev.game.strikes, d: window.__sev.game.dodges }));
  ok('dragging the YOU head dodges a stapler on a phone', r.s === 0 && r.d === 1, JSON.stringify(r));
  ok('no errors on the phone', !errs2.length, errs2.slice(0, 3).join(' | '));
  await ctx.close();
} finally {
  await browser.close();
  server?.close();
}
console.log(`play: ${pass + bad.length} checks, ${bad.length} failed.`);
process.exit(bad.length ? 1 : 0);
