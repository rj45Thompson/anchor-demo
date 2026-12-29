// Tidewall menu, sideways and upright: the sound button lies on no seat card; OPTIONS open on a panel (STILLS=<dir> saves pictures). node tidewall/tests/menu_page.mjs
import { chromium } from 'file:///D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core/index.mjs';
import { createServer } from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), out = process.env.STILLS;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const srv = createServer((q, r) => { try { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (/[\\/]$/.test(f)) f += 'index.html'; r.setHeader('content-type', types[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f)); } catch { r.statusCode = 404; r.end(); } });
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const b = await chromium.launch({ channel: 'chrome', args: ['--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] }); let bad = 0; const ck = (o, m) => { console.log((o ? 'ok   ' : 'FAIL ') + m); if (!o) bad++; };
for (const [W, H] of [[844, 390], [390, 844]]) {
  const p = await (await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true })).newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`http://127.0.0.1:${srv.address().port}/tidewall/index.html`); await p.waitForFunction(() => window.__game, null, { timeout: 120000 }); await p.waitForTimeout(2000);
  await p.evaluate(async () => { const g = window.__game, core = window.__core; g.act({ kind: core.MenuActionKind.Confirm }); }).catch(() => {}); await p.mouse.click(W / 2, H / 2); await p.waitForTimeout(2500);
  const seats = () => p.evaluate(() => { const hud = window.__game.renderer.hud, sc = hud.s || 1, m = document.getElementById('arcMute'), r = m && getComputedStyle(m).display !== 'none' ? m.getBoundingClientRect() : null; return { mute: r && { l: r.left, t: r.top, r: r.right, b: r.bottom }, seats: hud.hits.filter((h) => h.kind === 'seat').map((h) => ({ l: h.x0 / sc, t: h.y0 / sc, r: h.x1 / sc, b: h.y1 / sc })), opts: hud.hits.find((h) => h.kind === 'opts') ? 1 : 0 }; });
  let st = await seats(); const hit = (q, m) => q.l < m.r && q.r > m.l && q.t < m.b && q.b > m.t;
  ck(st.seats.length === 4 && st.mute && !st.seats.some((q) => hit(q, st.mute)), `${W}x${H}: the sound button lies on no seat card (${st.seats.length} cards, button ${st.mute ? Math.round(st.mute.l) + ',' + Math.round(st.mute.t) : 'none'})`);
  if (out) await p.screenshot({ path: path.join(out, `${W}x${H}-menu.png`) });
  await p.evaluate(() => { const hud = window.__game.renderer.hud, sc = hud.s || 1, h = hud.hits.find((q) => q.kind === 'opts'); const c = document.querySelector('canvas'); const r = c.getBoundingClientRect(), x = (h.x0 + h.x1) / 2 / sc + r.left, y = (h.y0 + h.y1) / 2 / sc + r.top; for (const t of ['pointerdown', 'pointerup']) c.dispatchEvent(new PointerEvent(t, { clientX: x, clientY: y, pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true })); }); await p.waitForTimeout(1500);
  if (out) await p.screenshot({ path: path.join(out, `${W}x${H}-options.png`) });
  const r = { mute: null };
  ck(!errs.length, `${W}x${H}: no page errors ${errs[0] || ''}`); }
await b.close(); srv.close(); process.exit(bad ? 1 : 0);
