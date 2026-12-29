// Tidewall on the real page, phone size: a finger that is lost (app switch, call, rotation) never sends pointerup; every lost finger must be let go. usage: node tidewall/tests/blur_page.mjs [old]  ('old' serves tidewall/app/input.js from git origin/main to show the test fails there)
import { chromium } from 'file:///D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core/index.mjs';
import { createServer } from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { execSync } from 'child_process';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), old = process.argv[2] === 'old';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const srv = createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); try { if (old && u === '/tidewall/app/input.js') { r.setHeader('content-type', 'text/javascript'); return r.end(execSync('git show origin/main:tidewall/app/input.js', { cwd: root, maxBuffer: 1 << 26 })); } let f = path.join(root, u); if (/[\\/]$/.test(f)) f += 'index.html'; r.setHeader('content-type', types[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f)); } catch { r.statusCode = 404; r.end(); } });
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const b = await chromium.launch({ channel: 'chrome', args: ['--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), p = await c.newPage(), cdp = await c.newCDPSession(p); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
let bad = 0; const ck = (o, m) => { console.log((o ? 'ok   ' : 'FAIL ') + m); if (!o) bad++; };
await p.goto(`http://127.0.0.1:${srv.address().port}/tidewall/index.html`); await p.waitForFunction(() => window.__game && window.__game.input, null, { timeout: 120000 }); await p.waitForTimeout(1500);
const size = () => p.evaluate(() => window.__game.input.fingers.size);
const tp = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
for (const [what, fire] of [['blur (app switch)', () => p.evaluate(() => dispatchEvent(new Event('blur')))], ['pagehide', () => p.evaluate(() => dispatchEvent(new Event('pagehide')))], ['orientationchange (rotation)', () => p.evaluate(() => dispatchEvent(new Event('orientationchange')))]]) {
  await tp('touchStart', [[200, 400, 1]]); await tp('touchStart', [[200, 400, 1], [120, 500, 2]]); const a = await size(); await fire(); const z = await size(); await tp('touchEnd', []); await p.waitForTimeout(100);
  ck(a === 2 && z === 0, `${what}: two fingers down (${a}), after the event ${z} are still held`); }
ck(errs.length === 0, 'no page errors ' + errs.slice(0, 2).join(' | ')); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
