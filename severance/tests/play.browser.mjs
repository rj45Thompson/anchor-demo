// Plays the game in headless system Chrome through ?dev (real clicks and real touches) and saves frames.
//   node severance/tests/play.browser.mjs <folder for screenshots> [base url]
// Without a base url it serves the repository itself on a free port. three.js comes from its CDN.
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
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.glb': 'model/gltf-binary' };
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
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  args: ['--autoplay-policy=no-user-gesture-required', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const wait = (p, ms) => p.waitForTimeout(ms);
const until = (p, fn, arg, ms = 40000) => p.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
// put a fight in front of the player: these monsters, standing still until the test says otherwise
const stage = (p, specs, s = 6) => p.evaluate(([specs, s]) => {
  const api = window.__sev, gm = api.game;
  gm.s = s; gm.beat = 1; gm.phase = 'walk'; gm.hold = 0; gm.hp = 5; gm.ammo = 8; gm.reloadT = 0; gm.monsters = [];
  gm.plan = Object.assign({}, gm.plan, { beats: [{ at: 0, scare: 'none' }, { at: s, fight: specs }, { at: 999, fight: specs }] });
}, [specs, s]);
const freezeAt = (p, u) => p.evaluate((u) => {
  for (const m of window.__sev.game.monsters) { m.u = u; m.reach = 1e9; m.t = 1; }
}, u);
const screenOf = (p, zone, i = 0) => p.evaluate(([zone, i]) => {
  const api = window.__sev, v = [...api.views.values()].filter((x) => !x.dead)[i];
  const z = v.targets([]).find((t) => t.zone === zone);
  const q = { x: (z.a[0] + z.b[0]) / 2, y: (z.a[1] + z.b[1]) / 2, z: (z.a[2] + z.b[2]) / 2 };
  if (/Arm|Leg/.test(zone)) { q.x = z.a[0] * 0.25 + z.b[0] * 0.75; q.y = z.a[1] * 0.25 + z.b[1] * 0.75; q.z = z.a[2] * 0.25 + z.b[2] * 0.75; }
  const e = api.camera.position.clone().set(q.x, q.y, q.z).project(api.camera);
  return { x: (e.x + 1) / 2 * innerWidth, y: (1 - e.y) / 2 * innerHeight };
}, [zone, i]);
const t = (kind, from = 'dark') => ({ kind, from, after: 0, reach: 6 });
try {
  // ---------- desktop, ?dev ----------
  let page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(base + '?dev');
  ok('the models load and Clock in lights up', await until(page, () => window.__sev?.ready, null, 90000));
  await wait(page, 1200);
  await page.screenshot({ path: join(shots, '01-title.png') });
  await page.click('#play');
  ok('a photosensitivity warning comes before play', await page.getByText('photosensitive').isVisible());
  await wait(page, 300);
  await page.screenshot({ path: join(shots, '02-warning.png') });
  await page.click('#warn-go');
  ok('with ?dev the game starts without a camera', await page.evaluate(() => window.__sev.state === 'play'));
  ok('you walk by yourself', await until(page, () => window.__sev.game.s > 1.2));
  await page.screenshot({ path: join(shots, '03-walk.png') });

  await stage(page, [t('manager')]);
  ok('something comes out of the dark', await until(page, () => window.__sev.game.monsters[0]?.state === 'coming' && window.__sev.views.size === 1));
  await freezeAt(page, 0.97);
  await wait(page, 1500);
  await page.screenshot({ path: join(shots, '04b-manager-close.png') });
  ok('the flashlight backs off a face that is close', await page.evaluate(() => window.__sev.world.flash.intensity < 25 && window.__sev.world.under.intensity > 1.5));
  await freezeAt(page, 0.62);
  await wait(page, 1500);
  await page.screenshot({ path: join(shots, '04-manager.png') });
  let p = await screenOf(page, 'lArm');
  await page.mouse.click(p.x, p.y);
  let hit = await until(page, () => Object.keys(window.__sev.game.monsters[0].lost).length > 0 || window.__sev.game.stats.hits > 0, null, 8000);
  let r = await page.evaluate(() => ({ lost: window.__sev.game.monsters[0].lost, stats: window.__sev.game.stats }));
  ok('a click on it is a hit', hit && r.stats.hits === 1, JSON.stringify(r));
  ok('shooting the arm takes a limb off', Object.keys(r.lost).length === 1, JSON.stringify(r.lost));
  await wait(page, 700);
  await freezeAt(page, 0.66);
  await page.evaluate(() => { const m = window.__sev.game.monsters[0]; m.crawling = false; m.stagger = 0; });
  await wait(page, 900);
  p = await screenOf(page, 'head');
  await page.mouse.click(p.x, p.y);
  ok('a click on the head kills it', await until(page, () => window.__sev.game.stats.kills === 1, null, 10000));
  ok('and the head comes off', await page.evaluate(() => window.__sev.game.stats.headshots === 1));
  await wait(page, 450);
  await page.screenshot({ path: join(shots, '05-headshot.png') });

  await stage(page, [t('rebecca')], 9);
  await until(page, () => window.__sev.game.monsters[0]?.state === 'coming');
  await page.evaluate(() => { window.__sev.game.monsters[0].u = 0.99; window.__sev.game.monsters[0].reach = 1; });
  ok('one that reaches you lunges', await until(page, () => window.__sev.game.monsters[0]?.state === 'strike', null, 15000));
  await wait(page, 350);
  await page.screenshot({ path: join(shots, '06-lunge.png') });
  ok('and takes a heart', await until(page, () => window.__sev.game.hp === 4, null, 20000));
  await wait(page, 250);
  ok('the lens cracks', await page.evaluate(() => window.__sev.lens.cracks.length > 0));
  await wait(page, 500);
  await page.screenshot({ path: join(shots, '07-bitten.png') });
  ok('the cracks are gone within a few seconds', await until(page, () => window.__sev.lens.cracks.length === 0, null, 12000));

  await stage(page, [t('temp')], 12);
  await until(page, () => window.__sev.game.monsters[0]?.state === 'coming');
  await freezeAt(page, 0.1);
  await page.evaluate(() => { window.__sev.game.ammo = 0; });
  await page.click('#dev-reload');
  ok('the Reload button reloads', await until(page, () => window.__sev.game.ammo === 8, null, 20000));

  await stage(page, [t('karl')], 15);
  ok('a floor boss appears', await until(page, () => window.__sev.game.boss?.state === 'coming'));
  await page.evaluate(() => { const b = window.__sev.game.boss; b.u = 0.76; b.reach = 1; });
  ok('he winds up a swing', await until(page, () => window.__sev.game.boss?.state === 'swipe', null, 15000));
  await page.evaluate(() => { window.__sev.game.ease = 5; });
  await wait(page, 900);
  await page.screenshot({ path: join(shots, '08-boss-swipe.png') });
  const way = await page.evaluate(() => window.__sev.game.boss.swipe);
  ok('the dodge buttons appear', await page.locator('#dev-dodge').isVisible());
  await page.click(`[data-dodge="${way}"]`);
  await page.evaluate(() => { const gm = window.__sev.game; gm.ease = 1; gm.boss.t = 1.45; });
  ok('dodging the right way saves you', await until(page, () => window.__sev.game.stats.dodges === 1, null, 15000));
  ok('no heart lost', await page.evaluate(() => window.__sev.game.hp === 5));

  for (const [kind, file] of [['door', '09-door'], ['figure', '10-figure'], ['blackout', '11-blackout']]) {
    await page.evaluate((kind) => {
      const gm = window.__sev.game;
      gm.monsters = []; gm.phase = 'walk'; gm.hold = 0; gm.s = 20; gm.beat = 0;
      gm.plan = Object.assign({}, gm.plan, { beats: [{ at: 20, scare: kind }, { at: 999, scare: 'none' }] });
    }, kind);
    await wait(page, kind === 'blackout' ? 900 : 1100);
    await page.screenshot({ path: join(shots, file + '.png') });
    await wait(page, 2400);
  }

  await page.evaluate(() => {
    const gm = window.__sev.game;
    gm.monsters = []; gm.phase = 'walk'; gm.hold = 0; gm.s = 14; gm.beat = 0;
    gm.plan = Object.assign({}, gm.plan, { beats: [{ at: 14, scare: 'eyes' }, { at: 999, scare: 'none' }] });
  });
  ok('eyes open in the dark', await until(page, () => window.__sev.eyes?.group.visible, null, 10000));
  await wait(page, 700);
  await page.screenshot({ path: join(shots, '11b-eyes.png') });
  await wait(page, 3200);
  await page.evaluate(() => {
    const gm = window.__sev.game;
    gm.hold = 0; gm.beat = 0;
    gm.plan = Object.assign({}, gm.plan, { beats: [{ at: 14, scare: 'fakeout' }, { at: 999, scare: 'none' }] });
  });
  ok('a fake-out blows paper past your face with nobody there', await until(page, () => window.__sev.lens.papers.length > 5 && window.__sev.game.monsters.length === 0, null, 10000));
  await wait(page, 350);
  await page.screenshot({ path: join(shots, '11c-fakeout.png') });
  await wait(page, 2800);

  await page.keyboard.press('Escape');
  ok('Esc pauses', await page.evaluate(() => window.__sev.state === 'pause'));
  await wait(page, 300);
  await page.screenshot({ path: join(shots, '12-pause.png') });
  await page.click('#opt-blood2');
  ok('blood can be switched off', await page.evaluate(() => window.__sev.gore.blood === false));
  await page.click('#opt-blood2');
  await page.click('#resume');

  await page.evaluate(() => {
    const gm = window.__sev.game;
    gm.monsters = []; gm.phase = 'clear'; gm.phaseT = 3.5; gm.beat = gm.plan.beats.length;
  });
  ok('beating a floor brings the lift memo', await page.locator('#memo').waitFor({ state: 'visible', timeout: 20000 }).then(() => true, () => false));
  await page.screenshot({ path: join(shots, '13-memo.png') });
  await page.click('#memo-go');
  ok('the lift goes to 27', await until(page, () => window.__sev.game.floor === 1 && window.__sev.state === 'play'));

  await stage(page, [t('temp')], 6);
  await until(page, () => window.__sev.game.monsters[0]?.state === 'coming');
  await page.evaluate(() => { const gm = window.__sev.game; gm.hp = 1; gm.monsters[0].u = 0.99; gm.monsters[0].reach = 1; });
  ok('the last heart ends on the results', await page.locator('#over').waitFor({ state: 'visible', timeout: 40000 }).then(() => true, () => false));
  await page.screenshot({ path: join(shots, '14-terminated.png') });
  await page.click('#again');
  ok('coming back from the dead restarts the floor', await until(page, () => window.__sev.state === 'play' && window.__sev.game.hp === 5 && window.__sev.game.floor === 1));
  ok('no errors on desktop', !errors.length, errors.slice(0, 3).join(' | '));
  await page.close();

  // ---------- phone, portrait, ?dev, real touches ----------
  let ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true });
  page = await ctx.newPage();
  const errs2 = [];
  page.on('pageerror', (e) => errs2.push(String(e)));
  await page.goto(base + '?dev');
  ok('phone: the models load', await until(page, () => window.__sev?.ready, null, 90000));
  await wait(page, 800);
  await page.screenshot({ path: join(shots, '20-phone-title.png') });
  await page.tap('#play');
  await page.tap('#warn-go');
  await wait(page, 1500);
  await stage(page, [t('temp')], 6);
  await until(page, () => window.__sev.game.monsters[0]?.state === 'coming' && window.__sev.views.size === 1);
  await freezeAt(page, 0.7);
  await wait(page, 1800);
  await page.screenshot({ path: join(shots, '21-phone-monster.png') });
  p = await screenOf(page, 'head');
  await page.touchscreen.tap(p.x, p.y);
  ok('phone: a tap on its head kills it', await until(page, () => window.__sev.game.stats.kills === 1, null, 10000));
  ok('no errors on the phone', !errs2.length, errs2.slice(0, 3).join(' | '));
  await ctx.close();

  // ---------- without ?dev there is no tap or mouse play ----------
  page = await browser.newPage({ viewport: { width: 900, height: 600 } });
  await page.goto(base);
  await until(page, () => window.__sev?.ready, null, 90000);
  await page.click('#play');
  await page.click('#warn-go');
  ok('without ?dev, playing asks for a camera', await page.getByText('This game needs a camera').isVisible());
  ok('and says the picture stays on the device', await page.getByText('stays on this device').isVisible());
  await wait(page, 400);
  await page.screenshot({ path: join(shots, '30-needs-camera.png') });
  await page.mouse.click(450, 40);
  ok('and a click starts nothing', await page.evaluate(() => window.__sev.game === null));
  await page.close();
} finally {
  await browser.close();
  server?.close();
}
console.log(`play: ${pass + bad.length} checks, ${bad.length} failed.`);
process.exit(bad.length ? 1 : 0);
