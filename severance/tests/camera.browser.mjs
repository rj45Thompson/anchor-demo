// DON'T MOVE with a camera and a microphone, end to end, in headless system Chrome: the real MediaPipe tracker reads a
// fake camera (a rigged character moving an arm) and the real microphone code reads a fake mic (silence, then a loud yell).
//   SECONDS=26 node severance/tools/make-person.mjs <person.mjpeg>     (once)
//   node severance/tests/camera.browser.mjs <person.mjpeg> <folder for screenshots and the wav> [base url]
// A real body and a real voice are not tested by this.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { dirname, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || (require('node:fs').globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] || 'playwright-core'));
const [person, shots] = process.argv.slice(2);
if (!person || !shots) throw new Error('give the mjpeg and a folder');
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
// a microphone track: seven seconds of quiet room, then a second and a half of yelling, looping
const rate = 16000, secs = 10, pcm = Buffer.alloc(44 + rate * secs * 2);
pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + rate * secs * 2, 4); pcm.write('WAVEfmt ', 8);
pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22); pcm.writeUInt32LE(rate, 24); pcm.writeUInt32LE(rate * 2, 28); pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34);
pcm.write('data', 36); pcm.writeUInt32LE(rate * secs * 2, 40);
for (let i = 0; i < rate * secs; i++) {
  const t = i / rate, loud = t > 7 && t < 8.6;
  const v = loud ? 0.85 * Math.sin(t * 2 * Math.PI * (430 + 90 * Math.sin(t * 9))) : 0.001 * (Math.random() - 0.5);
  pcm.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
}
const wav = join(shots, 'fake-mic.wav');
writeFileSync(wav, pcm);
let pass = 0; const bad = [];
const ok = (label, cond, detail = '') => { console.log((cond ? '  ok  ' : 'FAIL  ') + label + (detail ? '  (' + detail + ')' : '')); if (cond) pass++; else bad.push(label); };
const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=' + person, '--use-file-for-fake-audio-capture=' + wav,
    '--autoplay-policy=no-user-gesture-required', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
});
const until = (p, fn, arg, ms = 40000) => p.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
try {
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 640 }, permissions: ['camera', 'microphone'] });
  const page = await ctx.newPage();
  const errors = [], uploads = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('request', (q) => { if (q.method() !== 'GET') uploads.push(q.method() + ' ' + q.url()); });
  await page.addInitScript(() => { try { localStorage.setItem('severance.camtut', 'true'); localStorage.setItem('severance.dmtut', 'true'); } catch {} });
  await page.goto(base);
  ok('the game loads', await until(page, () => window.__sev?.loaded && window.__sev.cameraMode, null, 90000));
  await page.click('#play');
  await page.click('#warn-go');
  ok('the permission screen says nothing is saved or uploaded', await page.getByText('Nothing is saved or uploaded').isVisible());
  await page.click('#cam-go');
  ok('the camera starts and calibration opens', await until(page, () => window.__sev.state === 'calib' || window.__sev.state === 'play', null, 90000));
  ok('the microphone is on', await page.evaluate(() => window.__sev.mic.on));
  ok('MediaPipe finds the person', await until(page, () => window.__sev.cameraMode.source?.lm, null, 60000));
  if (await page.evaluate(() => window.__sev.state === 'calib')) await page.click('#calib-skip').catch(() => {});
  ok('the game is on, in camera mode', await until(page, () => window.__sev.state === 'play' && window.__sev.mode === 'camera'));
  await page.evaluate(() => {
    const api = window.__sev, gm = api.game;
    gm.heardCool = 9999;
    gm.plan = Object.assign({}, gm.plan, { beats: [{ at: gm.s, fight: [{ kind: 'flayed', from: 'dark', after: 0, reach: 1e9 }] }, { at: 999, scare: 'none' }] });
    gm.beat = 0; gm.hold = 0;
    api.log = { strokes: 0, maxMotion: 0, maxNoise: 0, minNoise: 1 };
    const real = api.stroke;
    api.stroke = (a, b, k) => { api.log.strokes++; return real(a, b, k); };
    api.sampler = setInterval(() => {
      api.log.maxMotion = Math.max(api.log.maxMotion, api.motion() || 0);
      api.log.maxNoise = Math.max(api.log.maxNoise, api.mic.level);
      api.log.minNoise = Math.min(api.log.minNoise, api.mic.level);
    }, 100);
  });
  ok('a monster comes out in camera play', await until(page, () => window.__sev.game.monsters[0]?.state === 'coming'));
  await page.evaluate(() => { window.__sev.game.monsters[0].u = 0.6; });
  ok('a fast swing of the arm is a slash', await until(page, () => window.__sev.log.strokes > 0, null, 90000));
  await page.screenshot({ path: join(shots, '40-camera-fight.png') });
  ok('moving the arm reads as movement', await until(page, () => window.__sev.log.maxMotion > 0.03, null, 30000), String(await page.evaluate(() => window.__sev.log.maxMotion)));
  ok('a yell reads as a scream', await until(page, () => window.__sev.log.maxNoise > 0.78, null, 40000), String(await page.evaluate(() => window.__sev.log.maxNoise)));
  ok('a quiet room reads as quiet', await until(page, () => window.__sev.log.minNoise < 0.2, null, 30000), String(await page.evaluate(() => window.__sev.log.minNoise)));
  // a yell is only kept from a moment when the game itself is silent, so give it one
  await page.evaluate(() => { const gm = window.__sev.game; gm.monsters = []; gm.enc = null; gm.freeze = null; gm.phase = 'walk'; gm.hold = 999; gm.hp = 5; gm.beat = 0; gm.heardCool = 9999; gm.plan = Object.assign({}, gm.plan, { beats: [{ at: 999, scare: 'none' }] }); gm.s = 1; });
  ok('the yell is kept in memory to play back', await until(page, () => !!window.__sev.mic.clip, null, 60000));
  ok('and plays back', await page.evaluate(() => window.__sev.mic.repeat() === true));
  await page.evaluate(() => {
    const api = window.__sev, src = api.cameraMode.source, poll = src.poll.bind(src);
    api.realPoll = poll;
    src.poll = (now) => { const dt = poll(now); src.lm = null; return dt; };
  });
  ok('it notices when you leave the picture', await until(page, () => window.__sev.cameraMode.body.lost > 1.2, null, 30000));
  const t0 = await page.evaluate(() => window.__sev.game.stats.time);
  await page.waitForTimeout(1500);
  ok('and waits for you', await page.evaluate((t0) => window.__sev.game.stats.time === t0, t0));
  await page.evaluate(() => { window.__sev.cameraMode.source.poll = window.__sev.realPoll; });
  ok('it carries on when you are back', await until(page, (t0) => window.__sev.game.stats.time > t0, t0));
  await page.evaluate(() => { clearInterval(window.__sev.sampler); window.__sev.toTitle(); });
  ok('leaving turns the camera off', await page.evaluate(() => document.getElementById('cam').srcObject === null));
  ok('and the microphone', await page.evaluate(() => !window.__sev.mic.on && !window.__sev.mic.clip));
  ok('nothing was uploaded', !uploads.length, uploads.slice(0, 3).join(' | '));
  ok('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
  await ctx.close();
} finally {
  await browser.close();
  server?.close();
}
console.log(`camera: ${pass + bad.length} checks, ${bad.length} failed.`);
process.exit(bad.length ? 1 : 0);
