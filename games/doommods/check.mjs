// Headless Chrome plays every mod: start, move, shoot, switch weapon, pause, close and reopen.  node games/doommods/check.mjs [shots-dir] [mod ids]
// Needs playwright-core (set PLAYWRIGHT_DIR, or it is taken from the npx cache) and Chrome.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {existsSync, readdirSync, mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const find = () => {
  if (process.env.PLAYWRIGHT_DIR) return process.env.PLAYWRIGHT_DIR;
  const cache = path.join(process.env.LOCALAPPDATA || '', 'npm-cache', '_npx');
  for (const d of readdirSync(cache)) { const p = path.join(cache, d, 'node_modules', 'playwright-core'); if (existsSync(p)) return p; }
  throw new Error('playwright-core not found: set PLAYWRIGHT_DIR');
};
const {chromium} = createRequire(import.meta.url)(find());
const shots = process.argv[2] || path.join(tmpdir(), 'doommods');
mkdirSync(shots, {recursive: true});
const WARP = {none2: ['1'], none1: ['1', '1'], harmony: ['1'], rekkr: ['1', '1']};
const ids = process.argv[3] ? process.argv[3].split(',') : Object.keys(WARP);
const MIME = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.gz': 'application/octet-stream'};
const server = createServer(async (req, res) => {
  try {
    let p = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (p.endsWith(path.sep)) p += 'index.html';
    const body = await readFile(p);
    res.writeHead(200, {'content-type': MIME[path.extname(p)] || 'application/octet-stream', 'content-length': body.length});
    res.end(body);
  } catch { res.writeHead(404); res.end('no'); }
}).listen(0);
await new Promise((ok) => server.on('listening', ok));
const base = `http://127.0.0.1:${server.address().port}/games/doommods/`;
let bad = 0;
const check = (c, what) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + what); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({channel: 'chrome', headless: true, args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--autoplay-policy=no-user-gesture-required']});
const hold = async (page, sel, ms) => { const b = await page.locator(sel).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await sleep(ms); await page.mouse.up(); };
for (const id of ids) {
  const ctx = await browser.newContext({viewport: {width: 844, height: 390}, hasTouch: true, deviceScaleFactor: 1});
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => { errors.push(e.message); console.log('pageerror', e.message); });
  page.on('console', (m) => { if (process.env.V) console.log('console', m.text().slice(0, 200)); });
  const url = base + '?-warp&' + WARP[id].join('&') + '&-skill&2';
  await page.goto(url);
  await page.screenshot({path: path.join(shots, `${id}-1-start.png`)});
  await page.check(`input[value=${id}]`);
  await page.click('#start');
  await page.waitForFunction(() => window.__mods.state().running, null, {timeout: 120000});
  await sleep(6000);
  const shot = (n) => page.locator('#screen').screenshot({path: path.join(shots, `${id}-${n}.png`)});
  const pic = async () => (await page.locator('#screen').screenshot()).toString('base64');
  await page.screenshot({path: path.join(shots, `${id}-2-playing.png`)});
  const a = await pic();
  // move: the stick, pushed up (walk) then right (turn)
  const d = await page.locator('#dpad').boundingBox(), cx = d.x + d.width / 2, cy = d.y + d.height / 2;
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx, cy - 50); await sleep(1500);
  await page.mouse.move(cx + 50, cy - 10); await sleep(700); await page.mouse.up();
  await shot('3-moved');
  const b = await pic();
  check(a !== b, `${id}: the picture changes when the stick moves`);
  // shoot
  await hold(page, '#buttons [data-name=FIRE]', 700);
  await sleep(300); await shot('4-fired');
  const c = await pic();
  check(b !== c, `${id}: the picture changes when FIRE is held`);
  // weapon and map
  await hold(page, '#buttons [data-name=WEAPON]', 100); await sleep(900); await shot('5-weapon');
  await hold(page, '#buttons [data-name=MAP]', 150); await sleep(600); await shot('6-map');
  await hold(page, '#buttons [data-name=MAP]', 150); await sleep(400);
  const st = await page.evaluate(() => window.__mods.state());
  check(['up', 'right', 'fire'].every((k) => st.sent.includes(k)) && st.sent.some((k) => /^wheel/.test(k)) && st.sent.includes('map'), `${id}: stick, FIRE, WEAPON and MAP reach the game (${st.sent.join(',')})`);
  // pause: the game shows its own PAUSE and the controls are dead; a tap resumes
  const before = await pic();
  await page.click('#pause'); await sleep(600);
  const p1 = await pic(), n0 = (await page.evaluate(() => window.__mods.state().sent)).length;
  await shot('7-paused');
  const s1 = await page.evaluate(() => window.__mods.state());
  check(s1.paused && p1 !== before && s1.sent.length === n0, `${id}: PAUSE shows the game's own pause`);
  await page.mouse.click(420, 200); await sleep(700);
  const p3 = await pic();
  check(!(await page.evaluate(() => window.__mods.state().paused)) && p3 !== p1, `${id}: a tap resumes`);
  // menu key opens the game's menu
  await hold(page, '#menu [data-name=MENU]', 150); await sleep(700); await shot('8-menu');
  const m1 = await pic();
  check(m1 !== c, `${id}: MENU opens the game's menu`);
  await page.evaluate(() => window.arcadeLeave());
  check((await page.evaluate(() => indexedDB.databases())).some((d) => d.name === '/dwasm'), `${id}: saves and settings go to this browser's storage`);
  check(errors.length === 0, `${id}: no page errors ${errors.slice(0, 2).join(' | ')}`);
  await ctx.close();
  // close and reopen
  const ctx2 = await browser.newContext({viewport: {width: 844, height: 390}, hasTouch: true});
  const again = await ctx2.newPage();
  await again.goto(url);
  await again.check(`input[value=${id}]`);
  await again.click('#start');
  await again.waitForFunction(() => window.__mods.state().running, null, {timeout: 120000});
  await sleep(3000);
  await again.screenshot({path: path.join(shots, `${id}-9-reopened.png`)});
  check((await again.evaluate(() => window.__mods.state().running)), `${id}: opens again after closing`);
  await ctx2.close();
}
// bring your own file: a game WAD picked from the device is used instead of the shipped one, and no request carries it away
if (process.env.BYO_WAD) {
  const ctx = await browser.newContext({viewport: {width: 844, height: 390}, hasTouch: true}), page = await ctx.newPage(), reqs = [];
  page.on('request', (r) => reqs.push(r.method() + ' ' + r.url()));
  await page.goto(base + '?-warp&1&-skill&2');
  await page.setInputFiles('#byo-files', process.env.BYO_WAD);
  await page.click('#start');
  await page.waitForFunction(() => window.__mods.state().running, null, {timeout: 120000});
  await sleep(4000);
  await page.screenshot({path: path.join(shots, 'byo-playing.png')});
  check(reqs.every((r) => r.startsWith('GET ')) && !reqs.some((r) => /freedoom\d\.wad/.test(r)), 'bring your own file: used from the device, nothing sent, the shipped Freedoom not fetched');
  await ctx.close();
}
await browser.close(); server.close();
console.log(bad ? `${bad} FAILED` : 'all ok');
process.exit(bad ? 1 : 0);
