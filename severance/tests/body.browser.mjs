// Body control end to end, in headless system Chrome, with a fake camera that shows a moving person.
//   node severance/tools/make-person.mjs <person.mjpeg>          (once, about a minute)
//   node severance/tests/body.browser.mjs <person.mjpeg> <folder for screenshots> [base url]
// The real MediaPipe tracker loads from its CDN and reads the fake camera. A real body is not tested by this.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core');
const [person, shots] = process.argv.slice(2);
// PHONE=1 plays "Phone, propped up" on a portrait touch screen (give it a portrait mjpeg: W=480 H=640 make-person)
const phone = !!process.env.PHONE, tag = phone ? 'p' : '';
if (!person || !shots) throw new Error('give the mjpeg and a folder for the screenshots');
let base = process.argv[4], server = null;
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
const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=' + person, '--autoplay-policy=no-user-gesture-required', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const ctx = await browser.newContext(phone
    ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, permissions: ['camera'] }
    : { viewport: { width: 1280, height: 720 }, permissions: ['camera'] });
  const page = await ctx.newPage();
  const errors = [], uploads = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('request', (q) => { if (q.method() !== 'GET') uploads.push(q.method() + ' ' + q.url()); });
  await page.goto(base);
  await page.waitForTimeout(800);
  await page.click(phone ? '#play-phone' : '#play-webcam');
  ok('the permission screen says the picture stays on the device', await page.getByText('Your camera picture stays on this device').isVisible());
  await page.screenshot({ path: join(shots, tag + '20-camera-ask.png') });
  await page.click('#cam-go');
  await page.waitForFunction(() => window.__sev.state === 'calib', null, { timeout: 90000 });
  ok('the camera and the tracker start', true);
  const seen = await page.waitForFunction(() => window.__sev.body.source?.lm, null, { timeout: 60000 }).then(() => true, () => false);
  ok('MediaPipe finds the person in the camera picture', seen);
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(shots, tag + '21-calibrating.png') });
  const calibrated = await page.waitForFunction(() => window.__sev.state === 'play', null, { timeout: 120000 }).then(() => true, () => false);
  ok('raising both arms finishes the calibration and starts the game', calibrated);
  const ref = await page.evaluate(() => window.__sev.body.ref);
  ok('calibration measured an arm', ref && ref.arm > 0.08 && ref.arm < 0.6, JSON.stringify(ref));
  // bosses hang where a swinging arm will pass; only the hands can cut them
  await page.evaluate(() => {
    const api = window.__sev;
    api.bodyKills = 0;
    const gm = api.game;
    gm.phase = 'waves'; gm.spawned = 1; gm.waveT = 1e9; gm.stapleT = 1e9; gm.ents.length = 0;
    let side = 1;
    api.feeder = setInterval(() => {
      if (api.state !== 'play') return;
      api.bodyKills = gm.killCount;
      gm.strikes = 0;
      if (gm.ents.length) return;
      side = -side;
      const e = gm.make('steve', { x: api.W / 2 + side * Math.min(430, api.W * 0.3), y: 330, vx: 0, vy: 0 });
      e.g = 0; e.vr = 0; e.rot = 0; e.age = 1;
    }, 400);
  });
  let kills = 0, shot = false;
  for (let i = 0; i < 80 && kills < 6; i++) {
    await page.waitForTimeout(500);
    kills = await page.evaluate(() => window.__sev.game.killCount);
    if (kills >= 2 && !shot) { shot = true; await page.screenshot({ path: join(shots, tag + '22-body-cut.png') }); }
  }
  ok('the person\'s swinging arms cut bosses', kills >= 2, kills + ' cut');
  const perf = await page.evaluate(() => ({ detectMs: Math.round(window.__sev.body.source.ms), frames: window.__sev.body.source.frames }));
  console.log('      tracker', JSON.stringify(perf));
  await page.screenshot({ path: join(shots, tag + '23-body-play.png') });
  await page.evaluate(() => { clearInterval(window.__sev.feeder); const gm = window.__sev.game; gm.ents.length = 0; gm.strikes = 0; gm.throwStapler(0, 100); });
  await page.waitForTimeout(700);
  await page.screenshot({ path: join(shots, tag + '24-body-stapler.png') });
  const aimed = await page.evaluate(() => { const gm = window.__sev.game, s = gm.staplers[0]; return s && { d: Math.round(Math.hypot(s.tx - gm.head.x, s.ty - gm.head.y)), ok: gm.head.ok }; });
  ok('a stapler aims at the tracked head', aimed && aimed.ok && aimed.d < 160, JSON.stringify(aimed));
  await page.waitForFunction(() => !window.__sev.game.staplers.length, null, { timeout: 30000 });
  ok('a head that does not move gets stapled', await page.evaluate(() => window.__sev.game.strikes === 1));
  // nobody in the picture: the game holds still
  await page.evaluate(() => {
    const api = window.__sev, src = api.body.source, poll = src.poll.bind(src);
    api.realPoll = poll;
    src.poll = (now) => { const dt = poll(now); src.lm = null; return dt; };
  });
  await page.waitForFunction(() => window.__sev.body.tracker.lost > 1.2, null, { timeout: 30000 });
  const t0 = await page.evaluate(() => window.__sev.game.t);
  await page.waitForTimeout(1500);
  ok('the game waits while nobody is in the picture', await page.evaluate((t0) => window.__sev.game.t === t0, t0));
  await page.screenshot({ path: join(shots, tag + '25-body-lost.png') });
  await page.evaluate(() => { window.__sev.body.source.poll = window.__sev.realPoll; });
  await page.waitForFunction((t0) => window.__sev.game.t > t0 + 0.3, t0, { timeout: 30000 }).catch(() => {});
  ok('it carries on when they come back', await page.evaluate((t0) => window.__sev.game.t > t0, t0));
  await page.evaluate(() => window.__sev.setPause(true));
  await page.click('#recal');
  ok('Recalibrate goes back to calibration', await page.evaluate(() => window.__sev.state === 'calib'));
  await page.click('#calib-skip');
  ok('Skip resumes the same game', await page.evaluate(() => window.__sev.state === 'play' && window.__sev.game.strikes === 1));
  await page.evaluate(() => window.__sev.toTitle());
  ok('leaving turns the camera off', await page.evaluate(() => document.getElementById('cam').srcObject === null));
  ok('nothing was uploaded', !uploads.length, uploads.slice(0, 3).join(' | '));
  ok('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
  await ctx.close();
} finally {
  await browser.close();
  server?.close();
}
console.log(`body: ${pass + bad.length} checks, ${bad.length} failed.`);
process.exit(bad.length ? 1 : 0);
