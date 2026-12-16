// Camera play end to end, in headless system Chrome, with a fake camera that films a person aiming, flicking and reloading.
//   node severance/tools/make-person.mjs <person.mjpeg>     (once; SECONDS=26)
//   node severance/tests/camera.browser.mjs <person.mjpeg> <folder for screenshots> [base url]
// The real MediaPipe tracker loads from its CDN and reads the fake camera. A real body is not tested by this.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core');
const [person, shots] = process.argv.slice(2);
if (!person || !shots) throw new Error('give the mjpeg and a folder for the screenshots');
let base = process.argv[4], server = null;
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
const gpu = process.env.SWIFTSHADER ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=' + person, '--autoplay-policy=no-user-gesture-required', ...gpu],
});
const until = (p, fn, arg, ms = 40000) => p.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
try {
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 640 }, permissions: ['camera'] });
  const page = await ctx.newPage();
  const errors = [], uploads = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('request', (q) => { if (q.method() !== 'GET') uploads.push(q.method() + ' ' + q.url()); });
  await page.goto(base);
  ok('the game loads', await until(page, () => window.__sev?.ready && window.__sev.cameraMode, null, 90000));
  await page.click('#play');
  await page.click('#warn-go');
  ok('the permission screen says the picture stays on the device', await page.getByText('stays on this device').isVisible());
  await page.click('#cam-go');
  ok('the camera starts and calibration opens', await until(page, () => window.__sev.state === 'calib', null, 90000));
  ok('MediaPipe finds the person', await until(page, () => window.__sev.cameraMode.source?.lm, null, 60000));
  await page.waitForTimeout(700);
  await page.screenshot({ path: join(shots, '40-calibrate.png') });
  if (await page.evaluate(() => window.__sev.state === 'calib')) await page.click('#calib-skip');
  ok('after calibration (or Skip) the game is on, in camera mode', await until(page, () => window.__sev.state === 'play' && window.__sev.mode === 'camera'));
  await page.evaluate(() => {
    const api = window.__sev, gm = api.game;
    gm.plan = Object.assign({}, gm.plan, { beats: [{ at: 999, scare: 'none' }] });
    api.log = { aims: [], reloads: 0, fps: 0 };
    const reload = gm.reload.bind(gm);
    gm.reload = () => { api.log.reloads++; return reload(); };
    let last = 0;
    api.sampler = setInterval(() => {
      const a = api.cameraMode.gun?.aim;
      if (a) api.log.aims.push([+a.x.toFixed(2), +a.y.toFixed(2)]);
      const f = api.cameraMode.cam.frames; api.log.fps = f - last; last = f;
      gm.ammo = Math.max(gm.ammo, 2);
    }, 1000);
  });
  ok('the arm gives an aim point', await until(page, () => !!window.__sev.cameraMode.gun.aim, null, 40000));
  await until(page, () => window.__sev.log.aims.length > 3, null, 40000);
  await page.screenshot({ path: join(shots, '41-aiming.png') });
  ok('a flick of the hand fires the gun', await until(page, () => window.__sev.game.stats.shots >= 1, null, 80000));
  ok('dropping the hand reloads', await until(page, () => window.__sev.log.reloads >= 1, null, 80000));
  const log = await page.evaluate(() => ({ n: window.__sev.log.aims.length, spread: new Set(window.__sev.log.aims.map(String)).size, shots: window.__sev.game.stats.shots, fps: window.__sev.log.fps, ms: Math.round(window.__sev.cameraMode.cam.ms) }));
  ok('the aim follows the arm around', log.spread > 2, JSON.stringify(log));
  // a monster, and the fear meter
  await page.evaluate(() => {
    const gm = window.__sev.game;
    gm.plan = Object.assign({}, gm.plan, { beats: [{ at: gm.s, fight: [{ kind: 'manager', from: 'dark', after: 0, reach: 500 }] }, { at: 999, scare: 'none' }] });
    gm.beat = 0; gm.hold = 0;
  });
  ok('a monster comes out in camera play', await until(page, () => window.__sev.game.monsters[0]?.state === 'coming'));
  await page.evaluate(() => { window.__sev.game.monsters[0].u = 0.6; });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: join(shots, '42-camera-fight.png') });
  // nobody in the picture: the game holds still
  await page.evaluate(() => {
    const api = window.__sev, src = api.cameraMode.source, poll = src.poll.bind(src);
    api.realPoll = poll;
    src.poll = (now) => { const dt = poll(now); src.lm = null; return dt; };
  });
  ok('the game notices when you leave the picture', await until(page, () => window.__sev.cameraMode.gun.lost > 1.2, null, 30000));
  const t0 = await page.evaluate(() => window.__sev.game.stats.time);
  await page.waitForTimeout(1500);
  ok('and waits for you', await page.evaluate((t0) => window.__sev.game.stats.time === t0, t0));
  await page.screenshot({ path: join(shots, '43-come-back.png') });
  await page.evaluate(() => { window.__sev.cameraMode.source.poll = window.__sev.realPoll; });
  ok('it carries on when you are back', await until(page, (t0) => window.__sev.game.stats.time > t0, t0));
  await page.evaluate(() => { clearInterval(window.__sev.sampler); window.__sev.toTitle(); });
  ok('leaving turns the camera off', await page.evaluate(() => document.getElementById('cam').srcObject === null));
  ok('nothing was uploaded', !uploads.length, uploads.slice(0, 3).join(' | '));
  ok('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
  await ctx.close();
} finally {
  await browser.close();
  server?.close();
}
console.log(`camera: ${pass + bad.length} checks, ${bad.length} failed.`);
process.exit(bad.length ? 1 : 0);
