// Tidewall on the real page, both formats: ?round=10 played by the bot to the ALL ISLANDS SAVED card; a picture of it goes to STILLS (a folder). usage: STILLS=<dir> node tidewall/tests/victory_still.mjs
import { chromium } from 'file:///D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core/index.mjs';
import { createServer } from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), out = process.env.STILLS || '.';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const srv = createServer((q, r) => { try { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (/[\\/]$/.test(f)) f += 'index.html'; r.setHeader('content-type', types[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f)); } catch { r.statusCode = 404; r.end(); } });
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const b = await chromium.launch({ channel: 'chrome', args: ['--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] }); let bad = 0;
for (const [W, H] of [[844, 390], [390, 844]]) {
  const p = await (await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true })).newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.exposeFunction('__still', async (tag) => { await p.screenshot({ path: path.join(out, `${W}x${H}-${tag}.png`) }); });
  await p.goto(`http://127.0.0.1:${srv.address().port}/tidewall/index.html?round=10`); await p.waitForFunction(() => window.__game, null, { timeout: 120000 }); await p.waitForTimeout(1500);
  const r = await p.evaluate(async () => { const g = window.__game, core = window.__core; g.menu.joined[0] = true; g.act({ kind: core.MenuActionKind.StartGame }); for (let i = 0; i < 400 && (g.preparing || g.menu.screen === core.Screen.Setup); i++) await new Promise((r) => setTimeout(r, 50));
    g.controller.setBot(0, true); const pads = Array.from({ length: g.model.playerCount }, () => new core.PadInput()); let n = 0, lastPh = -1, shots = 0; for (; n < 120000 && g.model.phase !== core.Phase.Victory && g.model.phase !== core.Phase.GameOver; n += 30) { if (g.model.phase === 0 && lastPh !== 0 && n > 0 && shots < 2) { await new Promise((r) => setTimeout(r, 3500)); await window.__still('arrival' + (++shots) + '-round' + g.model.round); } lastPh = g.model.phase; for (let k = 0; k < 30; k++) g.controller.frame(pads); await new Promise((r) => requestAnimationFrame(r)); }
    return { phase: g.model.phase, victory: g.model.phase === core.Phase.Victory, round: g.model.round, ticks: n }; });
  await p.waitForTimeout(3500); await p.screenshot({ path: path.join(out, `${W}x${H}-victory.png`) }); const txt = await p.evaluate(() => document.body.innerText.slice(0, 300)).catch(() => '');
  console.log(`${W}x${H}: ${JSON.stringify(r)} errors ${errs.length}${errs.length ? ' ' + errs[0] : ''}; page text: ${txt.replace(/\s+/g, ' ').slice(0, 120)}`); if (errs.length || !r.victory) bad++; }
await b.close(); srv.close(); process.exit(bad ? 1 : 0);
