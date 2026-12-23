// Two players on one big screen with two phones, end to end on the real PhonePad relay, in headless system Chrome.
// The pages come from this checkout (served under the live address, which the relay accepts as a game); REAL=1 plays the live site.
//   PW=<folder that has node_modules/playwright-core> node ogtd/tests/couch.browser.mjs [screenshot-dir]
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
const only = process.env.ONLY || '';

const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  args: ['--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const errors = [];
try {
  const tv = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  if (process.env.REAL !== '1') await tv.route(LIVE + 'ogtd/**', async (route) => {
    let rel = decodeURIComponent(new URL(route.request().url()).pathname.slice('/anchor-demo/'.length));
    if (rel.endsWith('/')) rel += 'index.html';
    try { await route.fulfill({ status: 200, body: await readFile(join(ROOT, rel)), contentType: TYPES[extname(rel)] || 'application/octet-stream' }); }
    catch { await route.fulfill({ status: 404, body: 'not found' }); }
  });
  const game = await tv.newPage();
  game.on('pageerror', (e) => errors.push('tv: ' + e.message));
  const shot = async (name) => { if (SHOTS) await game.screenshot({ path: join(SHOTS, name + '.png') }); };
  await game.goto(LIVE + 'ogtd/together.html');
  await game.waitForFunction(() => window.__mp?.phones?.code, null, { timeout: 90000, polling: 250 });
  const url = await game.evaluate(() => window.__mp.phones.join);
  check('the big screen shows a QR code and a 4-letter code', (await game.locator('.qrbox canvas').count()) === 1 && /^[A-Z]{4}$/.test(await game.locator('.qrbox .code').textContent()));
  check('Start waits for both phones', await game.locator('#bStart').isDisabled());

  const openPad = async (ctx) => {
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push('phone: ' + e.message));
    await p.goto(url, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => !document.getElementById('pad').hidden && document.querySelector('#controls .key'), null, { timeout: 25000, polling: 200 });
    return p;
  };
  const phoneCtx = () => browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  const ctxs = [await phoneCtx(), await phoneCtx()];
  let ph = [await openPad(ctxs[0])];
  await game.waitForFunction(() => window.__mp.phones.connected(0), null, { timeout: 15000, polling: 200 });
  ph.push(await openPad(ctxs[1]));
  await game.waitForFunction(() => window.__mp.phones.connected(1), null, { timeout: 15000, polling: 200 });
  check('two phones scan in as Player 1 and Player 2', (await ph[0].locator('#seatTag').textContent()) === 'Player 1' && (await ph[1].locator('#seatTag').textContent()) === 'Player 2');
  await wait(600);
  check('Start is ready with both phones in', !(await game.locator('#bStart').isDisabled()));
  await shot('couch-lobby');

  const touch = async (p, from, to, hold) => {
    const cdp = await p.context().newCDPSession(p);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from[0], y: from[1], id: 1 }] });
    if (to) { await wait(40); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: to[0], y: to[1], id: 1 }] }); }
    await wait(hold);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
  };
  const NAMES = { 0: 'A', 1: 'B', 2: 'X', 3: 'Y', 4: 'LB', 5: 'RB', 6: 'LT', 7: 'RT', 8: 'Back', 9: 'Start' };
  const press = async (p, b) => {
    const xy = await p.evaluate((n) => { const e = [...document.querySelectorAll('#controls .key')].find((k) => k.firstChild.textContent === n); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, NAMES[b]);
    await touch(p, xy, null, 130);
    await wait(450);
  };
  const stick = async (p, dx, dy) => { await touch(p, [150, 260], [150 + dx * 70, 260 + dy * 70], 190); await wait(450); };
  const st = () => game.evaluate(() => ({ state: window.__mp.state, paused: window.__mp.paused, view: window.__mp.stage.show,
    p: (window.__mp.m?.p || []).map((g, i) => ({ gold: g.gold, lives: g.lives, towers: g.towers.map((t) => t.type + '@' + t.cx + ',' + t.cy), wave: g.wave, phase: g.phase, fire: g.elem.fire, elems: Object.values(g.elem).reduce((a, b) => a + b, 0), picks: g.picks, cursor: [window.__mp.pilots[i].cx, window.__mp.pilots[i].cy], menu: window.__mp.pilots[i].menu })) }));

  await press(ph[0], 9);
  await game.waitForFunction(() => window.__mp.state === 'play', null, { timeout: 8000, polling: 200 });
  let s = await st();
  check('Start on a phone starts the match, two lanes', s.p.length === 2 && s.view === 'split');
  check('each player is asked for their element first', s.p.every((x) => x.menu === 'elements'));
  await wait(800);
  await shot('couch-elements');

  // player 1 takes fire (first in the list); player 2 moves one right in the list first
  await press(ph[0], 0);
  await stick(ph[1], 1, 0);
  await press(ph[1], 0);
  s = await st();
  check("player 1's phone picks player 1's element", s.p[0].fire === 1 && s.p[0].elems === 1);
  check("player 2's phone picks player 2's own element", s.p[1].fire === 0 && s.p[1].elems === 1, JSON.stringify(s.p[1]));

  const c0 = s.p[0].cursor, c1 = s.p[1].cursor;
  await stick(ph[1], 0, 1);
  s = await st();
  check("player 2's stick moves player 2's square one tile", s.p[1].cursor[0] === c1[0] && s.p[1].cursor[1] === c1[1] + 1, JSON.stringify(s.p[1].cursor));
  check("and not player 1's", String(s.p[0].cursor) === String(c0));

  await press(ph[0], 0);
  s = await st();
  check('A on player 1 builds a Watchtower in lane 1 for 100 gold', s.p[0].towers.length === 1 && s.p[0].gold === 150, JSON.stringify(s.p[0]));
  check('lane 2 is untouched by it', s.p[1].towers.length === 0 && s.p[1].gold === 250);
  await press(ph[1], 1);
  await press(ph[1], 0);
  s = await st();
  check('B then A on player 2 builds the other tower in lane 2', s.p[1].towers.length === 1 && !s.p[1].towers[0].startsWith('ARCHER'), s.p[1].towers.join());

  // upgrade from the phone
  await game.evaluate(() => { window.__mp.m.p[0].gold += 1000; });
  await wait(1500);
  await press(ph[0], 0);
  s = await st();
  check('A on a finished tower upgrades it (element upgrade first)', s.p[0].towers[0].startsWith('FIRE ARCHER'), s.p[0].towers.join());
  await wait(1500);
  await shot('couch-split');

  // the race rule, in the live page
  await press(ph[0], 5);
  await wait(1500);
  s = await st();
  check('RB calls the wave for both players', s.p[0].wave === 1 && s.p[1].wave === 1, JSON.stringify(s.p.map((x) => [x.wave, x.phase])));
  await wait(6000);
  console.log('lane 1 live waves before clearing:', await game.evaluate(() => JSON.stringify(Object.entries(window.__mp.m.p[0].live).map(([k, w]) => [k, w.left, w.spawned]))), 'wave', await game.evaluate(() => window.__mp.m.p[0].wave));
  await game.evaluate(() => { const a = window.__mp.m.p[0]; for (const w of Object.values(a.live)) w.left = 0; a.creeps = []; });
  await wait(700);
  s = await st();
  check('player 1 clears wave 1: the countdown starts for player 2 as well', s.p[0].phase === 'break' && s.p[1].phase === 'break', JSON.stringify(s.p.map((x) => [x.wave, x.phase])));

  await press(ph[1], 8);
  s = await st();
  check('Back on a phone switches the big screen to one lane', s.view === 0);
  await wait(900);
  await shot('couch-one');
  await press(ph[1], 8); await press(ph[1], 8);
  check('and round to both again', (await st()).view === 'split');

  await press(ph[0], 9);
  check('Start pauses', (await st()).paused);
  await press(ph[1], 9);
  check('and either phone goes on', !(await st()).paused);

  if (only !== 'quick') {
    // player 2 moves to a free tile and builds, to prove their hands still reach lane 2 after each kind of drop
    let dir = 1;
    const reaches = async (p) => {
      await game.evaluate(() => { window.__mp.m.p[1].gold += 1000; const q = window.__mp.pilots[1]; q.menu = null; q.choice = 0; });
      for (let i = 0; i < 8; i++) {
        const before = (await st()).p[1].cursor;
        await stick(p, 0, dir);
        const after = (await st()).p[1].cursor;
        if (String(after) !== String(before)) { dir = -dir; return true; }
        await wait(600);
      }
      return false;
    };
    const lane2 = async () => (await st()).p[1].towers.join('|');
    let keep = await lane2();
    const hide = (p, v) => p.evaluate((v) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }, v);

    await hide(ph[1], true);
    await game.waitForFunction(() => !window.__mp.phones.connected(1), null, { timeout: 15000, polling: 200 });
    await wait(700);
    check("a locked phone shows as dropped on that player's side, with the code to scan", /Player 2's phone dropped/.test(await game.locator('.pane.p1 .note').textContent()) && (await game.locator('.pane.p1 .note canvas').count()) === 1);
    await shot('couch-dropped');
    await hide(ph[1], false);
    check('unlocked: the same phone is Player 2 again and moves lane 2', await reaches(ph[1]));
    check('with the same towers as before the lock', (await lane2()) === keep);

    // a real lock drops the socket as well
    await hide(ph[1], true);
    await ph[1].evaluate(() => window.phonePad.link.ws.close());
    await wait(6000);
    await hide(ph[1], false);
    check('locked long enough to lose its connection: back in the same seat, moves lane 2', await reaches(ph[1]), JSON.stringify(await game.evaluate(() => window.__mp.phones.seats())));
    check('the phone still says Player 2', (await ph[1].locator('#seatTag').textContent()) === 'Player 2');

    await ph[1].reload();
    await ph[1].waitForFunction(() => !document.getElementById('pad').hidden, null, { timeout: 25000, polling: 200 });
    check('reloaded mid-game: still Player 2, moves lane 2', (await ph[1].locator('#seatTag').textContent()) === 'Player 2' && await reaches(ph[1]));

    await ph[1].close();
    await wait(3500);
    ph[1] = await openPad(ctxs[1]);
    check('tab closed and the QR scanned again: it gets player 2 back and moves lane 2', await reaches(ph[1]), JSON.stringify(await game.evaluate(() => window.__mp.phones.seats())));
    check('player 1 was never disturbed', await game.evaluate(() => window.__mp.phones.connected(0)));
    check('the match never stopped for any of it', (await st()).state === 'play');
  }

  // the end
  await game.evaluate(() => { const [a, b] = window.__mp.m.p; a.completed = 6; b.completed = 3; b.phase = 'lost'; b.lives = 0; });
  await game.waitForFunction(() => window.__mp.state === 'over', null, { timeout: 8000, polling: 200 });
  check('a castle falls with fewer waves cleared: the other player is named the winner', /Player 1 wins/.test(await game.locator('.modal.over').textContent()));
  await shot('couch-over');
  await wait(2800);
  await press(ph[0], 9);
  s = await st();
  check('Start on a phone is a rematch with fresh lanes', s.state === 'play' && s.p.every((x) => x.towers.length === 0 && x.gold === 250), JSON.stringify(s));
  // ---- versus: sending, income, and a stolen life, from the phones
  await game.evaluate(() => window.__mp.lobby());
  await game.getByText('Versus: send enemies').click();
  await game.waitForTimeout(500);
  await ph[0].waitForFunction(() => /Send enemy/.test(document.getElementById('controls').textContent), null, { timeout: 15000, polling: 200 });
  check('choosing Versus puts Send enemy on the phones', true);
  await wait(800);
  await press(ph[0], 9);
  await game.waitForFunction(() => window.__mp.state === 'play' && window.__mp.m.opts.kind === 'versus', null, { timeout: 8000, polling: 200 });
  s = await st();
  check('versus: maze lanes, 65 gold and 25 lives each', s.p.every((x) => x.gold >= 65 && x.lives === 25) && await game.evaluate(() => window.__mp.m.p.every((g) => g.board.kind === 'maze')));
  await press(ph[0], 0); await press(ph[1], 0);
  await press(ph[0], 0);
  s = await st();
  check('versus: a Watchtower costs 20', s.p[0].towers.length === 1 && s.p[0].gold === 45, JSON.stringify(s.p[0]));
  await press(ph[0], 7);
  check('versus: nothing to send before the first enemy unlocks', await game.evaluate(() => window.__mp.m.income[0] === 20 && /None of those/.test(window.__mp.pilots[0].msg)));
  await game.evaluate(() => { for (const shop of window.__mp.m.shop) for (const x of shop) x.stock = 5; });
  const before = await game.evaluate(() => window.__mp.m.p[0].gold);
  await press(ph[0], 7);
  await wait(900);
  let v = await game.evaluate(() => ({ income: window.__mp.m.income.slice(), inLane2: window.__mp.m.p[1].creeps.map((c) => c.kind + c.owner), gold: window.__mp.m.p[0].gold }));
  check("versus: RT on player 1's phone puts an enemy in player 2's lane", v.inLane2.includes('sent0'), JSON.stringify(v));
  check('versus: and raises player 1 income from 20 to 21, player 2 unchanged', v.income[0] === 21 && v.income[1] === 20);
  await press(ph[1], 6); await press(ph[1], 7);
  await wait(900);
  v = await game.evaluate(() => ({ income: window.__mp.m.income.slice(), inLane1: window.__mp.m.p[0].creeps.map((c) => c.kind + c.owner + c.ability) }));
  check('versus: LT then RT on player 2 sends the second enemy (a Sprinter) the other way', v.inLane1.includes('sent1fast') && v.income[1] === 22, JSON.stringify(v));
  await shot('couch-versus');
  await game.evaluate(() => { const g = window.__mp.m.p[1], c = g.creeps.find((q) => q.kind === 'sent'), b = g.board, last = b.points.length - 1; c.leg = last - 1; [c.x, c.y] = b.points[last]; delete c.wx; });
  await wait(900);
  s = await st();
  check('versus: it gets through: player 2 has 24 lives and player 1 has stolen one (26)', s.p[1].lives === 24 && s.p[0].lives === 26, JSON.stringify(s.p.map((x) => x.lives)));
  await game.evaluate(() => { const [a, b] = window.__mp.m.p; b.phase = 'lost'; b.lives = 0; });
  await game.waitForFunction(() => window.__mp.state === 'over', null, { timeout: 8000, polling: 200 });
  check('versus: the castle that runs out of lives loses', /Player 1 wins/.test(await game.locator('.modal.over').textContent()));
  check('no page errors', !errors.length, errors.join(' | '));
} catch (e) {
  check('the run finished', false, e.stack);
} finally {
  await browser.close();
}
const failed = results.filter((r) => !r).length;
console.log(`couch: ${results.length} checks, ${failed} failed.`);
process.exit(failed ? 1 : 0);
