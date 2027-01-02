// CHOOSE GAME in a real browser: the page and the lobby on four screens (pictures), games opened by touch, keyboard and controller, moving pictures, search, no sideways scroll.
//   node arcade/tests/choose-play.mjs <picture folder>      (through the browser turn)
const { serve, sleep } = await import(process.env.ARCADE_TEST_LIB);   // serve(root) and sleep(ms), from our own test tools
import fs, { globSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT || process.env.PW || 'playwright');
const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = process.argv[2] || path.join((await import('node:os')).tmpdir(), 'choose-shots'); fs.mkdirSync(OUT, { recursive: true });
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL ' + m); } };
const srv = await serve([['/', ROOT + '/']]), BASE = `http://127.0.0.1:${srv.address().port}`;
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--enable-unsafe-webgpu', '--mute-audio'] });
const SIZES = { phone: [390, 844, true], side: [844, 390, true], chromebook: [1366, 768, false], pc: [1920, 1080, false] };
const PAD = () => { const pad = { index: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), connected: true, mapping: 'standard', id: 'test' }; window.__pad = pad; navigator.getGamepads = () => [pad]; };
const tapPad = async (p, i) => { await p.evaluate((i) => { window.__pad.buttons[i] = { pressed: true, value: 1 }; }, i); await sleep(120); await p.evaluate((i) => { window.__pad.buttons[i] = { pressed: false, value: 0 }; }, i); await sleep(250); };
async function open(size, url, pad) {
  const [w, h, touch] = SIZES[size], c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch }), p = await c.newPage();
  p.on('pageerror', (e) => { bad++; console.log('PAGEERR', size, String(e).slice(0, 180)); });
  if (pad) await p.addInitScript(PAD);
  // the games themselves are not loaded here: an empty page in their place (this is about getting there)
  await p.route((u) => u.origin === BASE && !/^\/(arcade\/|void-titan\/(?!$)|audio\/|core\/|gameui\/|anim\/)/.test(u.pathname), (r) => r.request().isNavigationRequest() ? r.fulfill({ contentType: 'text/html', body: '<title>game</title>' }) : r.continue());
  await p.goto(BASE + url); return { c, p };
}
const ready = (p) => p.waitForFunction(() => window.__sbfLobby && window.__sbfLobby.me, null, { timeout: 90000 }).then(() => sleep(2500));
const inPage = async (p) => p.evaluate(() => ({ wide: document.querySelector('.chzScroll').scrollWidth - document.querySelector('.chzScroll').clientWidth + Math.max(0, document.documentElement.scrollWidth - innerWidth), cards: document.querySelectorAll('.chzCard').length, loaded: [...document.querySelectorAll('.chzPic img')].filter((i) => i.complete && i.naturalWidth > 0).length, live: window.__chooseLive || null }));

// 1. the page on four screens
for (const size of Object.keys(SIZES)) {
  const t0 = Date.now(), { c, p } = await open(size, '/arcade/choose/');
  await p.waitForFunction(() => [...document.querySelectorAll('.chzPic img')].some((i) => i.complete && i.naturalWidth > 0), null, { timeout: 15000 }); const first = Date.now() - t0;
  ok(first < 3000, size + ': first picture after ' + first + ' ms'); await sleep(3000);
  const s = await inPage(p); ok(s.wide === 0, size + ': scrolls sideways by ' + s.wide); ok(s.cards >= 55, size + ': cards ' + s.cards); ok(s.live && s.live.shown > 0, size + ': moving pictures ' + JSON.stringify(s.live)); ok(s.loaded < s.cards, size + ': pictures wait until they are in view (' + s.loaded + ' of ' + s.cards + ')');
  console.log(size, 'first picture', first, 'ms', JSON.stringify(s.live));
  await p.screenshot({ path: `${OUT}/page-${size}.png` });
  const a = await p.screenshot({ clip: { x: 0, y: 0, width: SIZES[size][0], height: SIZES[size][1] } }); await sleep(450); const z = await p.screenshot(); ok(!a.equals(z), size + ': the pictures move');
  await p.evaluate(() => document.querySelector('.chzSec[data-group=scary]').scrollIntoView()); await sleep(900); await p.screenshot({ path: `${OUT}/page-${size}-end.png` });
  await p.evaluate(() => document.querySelector('.chzSec[data-group=kids]').scrollIntoView()); await sleep(900); await p.screenshot({ path: `${OUT}/page-${size}-kids.png` });
  await c.close();
}
// still pictures when the device asks for less motion
{ const c = await b.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' }), p = await c.newPage(); await p.goto(BASE + '/arcade/choose/'); await sleep(2500); const a = await p.screenshot(); await sleep(600); ok(a.equals(await p.screenshot()), 'less motion: the pictures stand still'); await c.close(); }

// 2. open three games from the page: touch, keyboard, controller
{ const { c, p } = await open('phone', '/arcade/choose/'); await sleep(1500); await p.locator('.chzSec[data-group=together] .chzCard[data-cab=volley] .chzGo').tap(); await p.waitForURL(/\/volley\//, { timeout: 8000 }).catch(() => {}); ok(/\/volley\//.test(p.url()), 'page, touch: one tap starts Saltwater Slam ' + p.url()); await c.close(); }
{ const { c, p } = await open('chromebook', '/arcade/choose/'); await sleep(1500); await p.keyboard.type('claw'); await p.keyboard.press('Enter'); await p.waitForURL(/play3d\/claw/, { timeout: 8000 }).catch(() => {}); ok(/play3d\/claw/.test(p.url()), 'page, keyboard: type the name, Enter ' + p.url()); await c.close(); }
{ const { c, p } = await open('pc', '/arcade/choose/', true); await sleep(1500); await tapPad(p, 15); const want = await p.evaluate(() => document.activeElement.closest('.chzCard')?.dataset.cab); await tapPad(p, 0); await sleep(1500); ok(want && !p.url().endsWith('/arcade/choose/'), 'page, controller: right and A start ' + want + ' -> ' + p.url().replace(BASE, '')); await c.close(); }

// 3. in the lobby: the button on four screens, the list over the floor, three games by three hands, WALK THERE
const opened = async (p) => p.waitForFunction(() => !location.pathname.startsWith('/arcade/') || /play\.html/.test(location.pathname) || [...document.querySelectorAll('iframe')].some((f) => f.getClientRects().length), null, { timeout: 12000 }).then(() => true, () => false);
for (const size of Object.keys(SIZES)) {
  const { c, p } = await open(size, '/arcade/index.html?offline=1', size === 'pc'); await ready(p);
  await p.screenshot({ path: `${OUT}/lobby-${size}.png` });
  const r = await p.evaluate(() => { const e = document.querySelector('#hubGames'), q = e.getBoundingClientRect(); return { t: e.innerText.replace(/\s+/g, ' '), x: q.left, y: q.top, r: q.right, b: q.bottom, w: q.width, h: q.height, W: innerWidth, H: innerHeight, hit: e.contains(document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)) }; });
  ok(/CHOOSE GAME/.test(r.t) && r.hit && r.x >= 0 && r.r <= r.W && r.y >= 0 && r.b <= r.H, size + ': CHOOSE GAME is on the screen and on top ' + JSON.stringify(r)); ok(r.h >= 44, size + ': big enough ' + r.h);
  if (size === 'phone') ok(r.y > r.H * 0.6 && r.x > r.W * 0.4, 'phone: under the thumb');
  await (SIZES[size][2] ? p.locator('#hubGames').tap() : p.locator('#hubGames').click()); await sleep(3000);
  const s = await inPage(p); ok(s.cards >= 55 && s.wide === 0, size + ': the list over the lobby ' + JSON.stringify(s)); await p.screenshot({ path: `${OUT}/lobby-${size}-open.png` });
  if (size === 'phone') { await p.locator('.chzSec[data-group=together] .chzCard[data-cab=bomber] .chzGo').tap(); ok(await opened(p), 'lobby, touch: one tap starts Bakudan Bash ' + p.url().replace(BASE, '')); }
  if (size === 'side') { const before = await p.evaluate(() => window.__sbfLobby.me.x); await p.locator('.chzCard[data-cab=minebot] .chzWalk').tap(); await sleep(1200); const m = await p.evaluate(() => ({ near: window.__arcade.near, closed: document.querySelector('.chz').hidden, x: window.__sbfLobby.me.x })); ok(m.closed && m.near === 'minebot' && m.x !== before && /\/arcade\//.test(p.url()), 'lobby, WALK THERE stands you at the machine and starts nothing ' + JSON.stringify(m)); await p.screenshot({ path: `${OUT}/lobby-walked.png` }); }
  if (size === 'chromebook') {
    await p.keyboard.press('Escape'); ok(await p.evaluate(() => document.querySelector('.chz').hidden), 'Escape closes the list'); await p.keyboard.press('g'); await sleep(500); ok(await p.evaluate(() => !document.querySelector('.chz').hidden), 'G opens it');
    await p.keyboard.press('g'); await sleep(300); ok(await p.evaluate(() => document.querySelector('.chz').hidden), 'G closes it'); await p.keyboard.press('g'); await sleep(500);
    await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowLeft'); await p.keyboard.type('gem'); await p.keyboard.press('Enter'); ok(await opened(p), 'lobby, keyboard: G, type, Enter opens Gem Brawl ' + p.url().replace(BASE, ''));
  }
  if (size === 'pc') {
    await tapPad(p, 1); await tapPad(p, 3); ok(await p.evaluate(() => !document.querySelector('.chz').hidden), 'controller: B closes, Y opens'); await tapPad(p, 3); await sleep(400); ok(await p.evaluate(() => document.querySelector('.chz').hidden), 'controller: Y closes and it stays closed'); await tapPad(p, 3); await sleep(500);
    await tapPad(p, 15); const want = await p.evaluate(() => document.activeElement.closest('.chzCard')?.dataset.cab); await tapPad(p, 0); ok(await opened(p), 'lobby, controller: A starts ' + want + ' ' + p.url().replace(BASE, ''));
  }
  await c.close();
}
// ?machine= stands you at that machine (the page's WALK THERE), also where an old ?at= link goes elsewhere
for (const id of ['wobbletower', 'airhockey', 'guitar']) { const { c, p } = await open('chromebook', '/arcade/index.html?offline=1&machine=' + id); await ready(p); ok(await p.evaluate(() => window.__arcade.near) === id, '?machine=' + id + ': stands there (' + await p.evaluate(() => window.__arcade.near) + ')'); await c.close(); }
await b.close(); srv.close(); console.log(bad ? `${bad} of ${n} FAILED` : `choose-play: all ${n} checks ok`); process.exit(bad ? 1 : 0);
