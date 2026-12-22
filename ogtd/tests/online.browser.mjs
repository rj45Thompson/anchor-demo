// Two devices, a 4-letter code, no big screen: a laptop-size page hosts and a phone-size page joins, over the real public network
// that the live game uses. Pages come from this checkout under the live address; REAL=1 plays the live site.
//   PW=<folder that has node_modules/playwright-core> node ogtd/tests/online.browser.mjs [screenshot-dir]
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, extname } from 'node:path';

const require = createRequire(process.env.PW ? pathToFileURL(join(process.env.PW, 'x.js')).href : import.meta.url);
const pw = require('playwright-core');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const LIVE = 'https://rj45thompson.github.io/anchor-demo/';
const SHOTS = process.argv[2] || null;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.ogg': 'audio/ogg', '.woff2': 'font/woff2' };
const results = [];
const check = (label, ok, detail = '') => { results.push(!!ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${detail !== '' ? `: ${detail}` : ''}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [];

const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  args: ['--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
try {
  const open = async (name, opt, hash = '') => {
    const c = await browser.newContext(opt);
    if (process.env.REAL !== '1') await c.route(LIVE + 'ogtd/**', async (route) => {
      let rel = decodeURIComponent(new URL(route.request().url()).pathname.slice('/anchor-demo/'.length));
      if (rel.endsWith('/')) rel += 'index.html';
      try { await route.fulfill({ status: 200, body: await readFile(join(ROOT, rel)), contentType: TYPES[extname(rel)] || 'application/octet-stream' }); }
      catch { await route.fulfill({ status: 404, body: 'not found' }); }
    });
    const p = await c.newPage();
    p.on('pageerror', (e) => errors.push(name + ': ' + e.message));
    await p.goto(LIVE + 'ogtd/online.html' + hash);
    await p.waitForFunction(() => window.__mp, null, { timeout: 90000, polling: 250 });
    return p;
  };
  const PC = { viewport: { width: 1280, height: 720 } }, PHONE = { viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true };
  const A = await open('host', PC);
  let B = await open('guest', PHONE);
  const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: join(SHOTS, name + '.png') }); };
  const until = async (p, fn, arg, ms = 15000) => p.waitForFunction(fn, arg, { timeout: ms, polling: 200 }).then(() => true, () => false);
  const tapCell = async (p, cx, cy, touch) => {
    const [x, y] = await p.evaluate(([cx, cy]) => { const b = window.__mp.m.p[window.__mp.seat].board; return b.kind === 'maze' ? window.__mp.view.screen((cx + 1) * b.cell, (cy + 1) * b.cell) : window.__mp.view.screen((cx + 0.5) * b.tile, (cy + 0.5) * b.tile); }, [cx, cy]);
    if (touch) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y);
  };
  const press = async (loc, touch) => { if (touch) await loc.tap(); else await loc.click(); };
  const build = async (p, cx, cy, touch) => {
    await tapCell(p, cx, cy, touch);
    await press(p.locator('#sheet [data-tower="ARCHER"]'), touch);
    await press(p.locator('#bBuild'), touch);
  };
  await shot(B, 'online-menu');

  await A.locator('#bHost').click();
  await A.waitForFunction(() => window.__mp.code, null, { timeout: 10000 });
  const code = await A.locator('.bigcode').textContent();
  check('host gets a 4-letter code', /^[A-Z]{4}$/.test(code), code);
  check('Start waits for the friend', await A.locator('#bStart').isDisabled());
  await B.locator('#code').fill(code.toLowerCase());
  await B.locator('#bJoin').tap();
  const t0 = Date.now();
  check('the friend types the code and the two devices connect', await until(A, () => window.__mp.linked, null, 60000) && await until(B, () => window.__mp.linked, null, 30000), `${Math.round((Date.now() - t0) / 1000)} s`);
  await wait(600);
  await shot(A, 'online-host');

  // ---- race
  await A.locator('#bStart').click();
  check('Start puts both devices in the game', await until(B, () => window.__mp.state === 'play', null));
  await A.locator('.modal.pick [data-el="fire"]').click();
  await B.locator('.modal.pick [data-el="water"]').tap();
  check('each picks their own element', await until(B, () => window.__mp.m.p[1].elem.water === 1 && window.__mp.m.p[0].elem.fire === 1, null));
  await wait(500);
  await build(A, 2, 5, false);
  check('the host builds in the host lane, and the friend sees it', await until(B, () => window.__mp.m.p[0].towers.length === 1 && window.__mp.m.p[1].towers.length === 0, null));
  await build(B, 2, 8, true);
  check('the friend taps a tile on the phone and builds in their own lane', await until(A, () => window.__mp.m.p[1].towers.some((t) => t.cx === 2 && t.cy === 8), null));
  const gold = await A.evaluate(() => window.__mp.m.p.map((g) => g.gold));
  check('each paid from their own gold', gold[0] === 150 && gold[1] === 150, JSON.stringify(gold));
  await B.locator('#bCall').tap();
  check('Next wave on the friend\u2019s phone starts wave 1 for both', await until(A, () => window.__mp.m.p.every((g) => g.wave === 1), null));
  check('enemies walk on the friend\u2019s screen', await until(B, () => window.__mp.m.p[1].creeps.length > 3, null));
  await wait(2500);
  await shot(B, 'online-race-phone'); await shot(A, 'online-race-pc');
  await B.locator('#bPeek').tap();
  check('Their lane shows the other castle', await until(B, () => window.__mp.peek === true, null));
  await B.locator('#bPeek').tap();

  // ---- the phone drops and comes back to the same lane
  const before = await A.evaluate(() => window.__mp.m.p[1].towers.map((q) => q.type + '@' + q.cx + ',' + q.cy).join());
  await B.reload();
  await B.waitForFunction(() => window.__mp, null, { timeout: 90000, polling: 250 });
  check('the friend reloads mid-game and is back in the same lane with the same towers', await until(B, (t) => window.__mp.state === 'play' && window.__mp.linked && window.__mp.seat === 1 && window.__mp.m.p[1].towers.map((q) => q.type + '@' + q.cx + ',' + q.cy).join() === t, before, 75000));
  await B.evaluate(() => [...document.querySelectorAll('.modal.pick button')].find((b) => /Later|Close/.test(b.textContent))?.click());

  // ---- the end of a race
  await A.evaluate(() => { const [a, b] = window.__mp.m.p; a.completed = 6; b.completed = 3; b.phase = 'lost'; b.lives = 0; });
  check('race over: the host is told they won', await until(A, () => /You win/.test(document.querySelector('.modal.over')?.textContent || ''), null));
  check('and the friend is told the host won', await until(B, () => /Your friend wins/.test(document.querySelector('.modal.over')?.textContent || ''), null));

  // ---- versus, same code
  await A.getByText('Change the game').click();
  await A.getByText('Versus: send enemies').click();
  await A.locator('#bStart').click();
  check('same code, now versus: both devices start it', await until(B, () => window.__mp.state === 'play' && window.__mp.m.opts.kind === 'versus', null));
  await A.locator('.modal.pick [data-el="fire"]').click();
  await B.locator('.modal.pick [data-el="water"]').tap();
  await wait(700);
  await build(B, 6, 6, true);
  check('versus: a Watchtower costs the friend 20', await until(A, () => window.__mp.m.p[1].towers.length === 1 && window.__mp.m.p[1].towers[0].invested === 20, null));
  await A.evaluate(() => { for (const shop of window.__mp.m.shop) for (const x of shop) x.stock = 5; });
  await wait(600);
  await B.locator('#bSend').tap();
  check('versus: Send on the friend\u2019s phone puts an enemy in the host\u2019s lane and raises the friend\u2019s income', await until(A, () => window.__mp.m.income[1] === 21 && window.__mp.m.p[0].creeps.some((c) => c.kind === 'sent' && c.owner === 1), null));
  await A.locator('#bSend').click();
  check('versus: and the host can send back', await until(B, () => window.__mp.m.income[0] === 21 && window.__mp.m.p[1].creeps.some((c) => c.kind === 'sent' && c.owner === 0), null));
  await wait(1500);
  await shot(B, 'online-versus-phone'); await shot(A, 'online-versus-pc');
  await A.evaluate(() => { const g = window.__mp.m.p[0], c = g.creeps.find((q) => q.kind === 'sent'), b = g.board, last = b.points.length - 1; c.leg = last - 1; [c.x, c.y] = b.points[last]; delete c.wx; });
  check('versus: it gets through: the host has 24 lives and the friend has stolen one', await until(B, () => window.__mp.m.p[0].lives === 24 && window.__mp.m.p[1].lives === 26, null));

  // ---- a third device with the code
  const C = await open('third', PHONE, '#' + code);
  check('a third device with the same code is told the game is full', await until(C, () => /already has two players/.test(document.body.textContent), null, 60000));
  await C.context().close();
  check('and the two players carry on', await A.evaluate(() => window.__mp.linked));

  // ---- the friend leaves altogether
  await B.context().close();
  check('the friend closes the game: the host is told', await until(A, () => !window.__mp.linked && /friend dropped/.test(document.querySelector('.away')?.textContent || ''), null, 45000));
  const t1 = await A.evaluate(() => window.__mp.m.t);
  await wait(1500);
  check('and the match is paused until they are back', (await A.evaluate(() => window.__mp.m.t)) === t1);
  B = await open('guest-again', PHONE, '#' + code);
  check('they open the link again and are back in the same match', await until(B, () => window.__mp.state === 'play' && window.__mp.linked && window.__mp.m.p[0].lives === 24, null, 75000));
  // every new monster kind, packed and unpacked as a guest receives it, is drawn as a painted sprite on the friend's phone
  {
    const n = await B.evaluate(async () => {
      const S = await import('/anchor-demo/ogtd/rules/sim.js'), M = await import('/anchor-demo/ogtd/rules/match.js'), N = await import('/anchor-demo/ogtd/mp/snap.js'), T = await import('/anchor-demo/ogtd/rules/threat.js');
      const kinds = [...Object.keys(T.TYPES).filter((k) => k !== 'grunt'), ...T.BOSSES.map((b) => b.id)], m = M.newMatch({ kind: 'race' }), g = m.p[0];
      kinds.forEach((type, i) => { const c = S.spawnCreep(g, { wave: 1, armor: 'fire', hp: 1000, type, rank: type.startsWith('boss') ? 'boss' : 'wave', fly: type === 'flyer' || type === 'bossWyrm', spd: 1 }); c.stunUntil = 1e9; const l = g.board.legs[i % 3]; c.x = l.ax + (l.bx - l.ax) * ((i % 5) / 5); c.y = l.ay + (l.by - l.ay) * ((i % 5) / 5); });
      const guest = N.unpack(JSON.parse(JSON.stringify(N.pack(m, [[], []]))), null, true), v = window.__mp.view;
      v.reset(); v.setBoard(guest.p[0].board); v.sync(guest.p[0], 0.016, 1);
      return [[...v.creeps.values()].filter((e) => e.sprite).length, kinds.length];
    });
    check('a guest snapshot with all 13 new kinds is drawn as painted sprites on the friend\'s phone', n && n[0] === n[1], JSON.stringify(n));
  }
  check('no page errors', !errors.length, errors.join(' | '));
} catch (e) {
  check('the run finished', false, e.stack);
} finally {
  await browser.close();
}
const failed = results.filter((r) => !r).length;
console.log(`online: ${results.length} checks, ${failed} failed.`);
process.exit(failed ? 1 : 0);
