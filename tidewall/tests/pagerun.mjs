// Tidewall on the REAL page: a bot-played campaign fast-forwarded (30 ticks a frame, the real frame loop in between) through every phase an island
// change touches. It must see Island and the next Claim, no page error, no hint-strip contradiction (window.__hintBad), no stopped game.
//   node tidewall/tests/pagerun.mjs [url]     (run it in the browser turn line: node C:/Users/r_jay/.claude/games-polish/turn.mjs run browser <who> "<job>" 10 -- node tidewall/tests/pagerun.mjs)
import { chromium } from 'file:///D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core/index.mjs';
import { createServer } from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), arg = process.argv[2];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2' };
let srv = null, base = arg;
if (!arg) { srv = createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (/[\\/]$/.test(f)) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; r.end(); return; } r.setHeader('content-type', types[path.extname(f)] || 'application/octet-stream'); r.end(d); }); }).listen(0, '127.0.0.1'); await new Promise((r) => srv.once('listening', r)); base = `http://127.0.0.1:${srv.address().port}/tidewall/index.html`; }
const b = await chromium.launch({ channel: 'chrome', args: ['--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
let bad = 0; const check = (ok, what) => { if (!ok) { bad++; console.log('FAIL', what); } else console.log('ok  ', what); };
for (const [W, H] of [[844, 390], [390, 844]].filter(([w]) => !process.env.ONLY || process.env.ONLY === String(w))) {
  const c = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true }), p = await c.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 900)));
  p.on('requestfailed', (r) => errs.push('request failed ' + r.url().slice(-60))); p.on('response', (r) => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url().slice(-70)); });
  /* the picture check: a screenshot taken mid-run, the share of island-coloured pixels (not water, not flat grey) in the middle of the screen */
  const shots = [], cls = await c.newPage();
  await p.exposeFunction('__shot', async (tag) => { const buf = await p.screenshot(); const share = await cls.evaluate(async (b64) => { const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode(); const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const x = cv.getContext('2d'); x.drawImage(img, 0, 0); const x0 = Math.floor(img.width * 0.15), y0 = Math.floor(img.height * 0.25), w = Math.floor(img.width * 0.7), h = Math.floor(img.height * 0.45), d = x.getImageData(x0, y0, w, h).data; let n = 0, land = 0; for (let i = 0; i < d.length; i += 16) { const r = d[i], g = d[i + 1], bl = d[i + 2]; n++; const water = bl > r + 50 && bl > g + 25, grey = Math.abs(r - g) < 14 && Math.abs(g - bl) < 18; if (!water && !grey) land++; } return land / n; }, buf.toString('base64')); shots.push({ tag, share }); if (process.env.SHOTS) fs.writeFileSync(path.join(process.env.SHOTS, 'pr-' + W + 'x' + H + '-' + shots.length + '-' + tag + '.png'), buf); return share; });
  await p.goto(base); try { await p.waitForFunction(() => window.__game, null, { timeout: 120000 }); } catch (e) { console.log('FAIL the page never booted (120 s). errors: ' + JSON.stringify(errs.slice(0, 8)) + ' boot: ' + JSON.stringify(await p.evaluate(() => ({ boot: window.__boot && window.__boot.slice(-3), text: document.body.innerText.slice(0, 120) })).catch(() => null))); process.exit(1); } await p.waitForTimeout(2000);
  const seen = await p.evaluate(async () => {
    const g = window.__game, core = window.__core, phases = new Set(), maps = new Set(); g.menu.joined[0] = true; g.act({ kind: core.MenuActionKind.StartGame });
    for (let i = 0; i < 400 && (g.preparing || g.menu.screen === core.Screen.Setup); i++) await new Promise((r) => setTimeout(r, 50));
    const seq = [], present = g.present.bind(g); g.present = (e) => { if (e instanceof core.PhaseChanged) seq.push(e.phase); return present(e); };   // every phase change the HUD is shown
    g.controller.setBot(0, true); const pads = Array.from({ length: g.model.playerCount }, () => new core.PadInput()); let islands = 0, last = -1, claimsAfter = 0;
    for (let n = 0; n < 90000 && g.model.phase !== core.Phase.Victory && g.model.phase !== core.Phase.GameOver && maps.size < 4; n += 30) {
      for (let k = 0; k < 30; k++) g.controller.frame(pads); await new Promise((r) => requestAnimationFrame(r));
      const ph = g.model.phase; if (ph !== last) window.__due = 8; else if (window.__due > 0 && --window.__due === 0) await window.__shot('ph' + ph + '-r' + g.model.round); phases.add(ph); maps.add(g.model.mapName); if (ph !== last) { if (ph === core.Phase.Island) islands++; if (ph === core.Phase.Claim && last === core.Phase.Island) claimsAfter++; last = ph; }
    }
    for (let i = 0; i + 1 < seq.length; i++) if (seq[i] === core.Phase.Island && seq[i + 1] === core.Phase.Claim) claimsAfter++;
    return { phases: [...phases], maps: [...maps], islands, claimsAfter, stopped: !!g.stopped, hintBad: window.__hintBad || 0, hintFrames: window.__hintFrames || 0, hintFirst: window.__hintBadFirst || null };
  });
  const tag = W + 'x' + H;
  const low = shots.filter((x) => x.share < 0.15); check(shots.length >= 8 && low.length === 0, `${W}x${H}: the island is in the picture in every phase (${shots.length} pictures, ${low.length} under 15% island pixels${low.length ? ', first: ' + low[0].tag + ' ' + low[0].share.toFixed(2) : ''}; lowest ${Math.min(...shots.map((x) => x.share)).toFixed(2)})`);
  check(errs.length === 0, `${tag}: no page errors ${errs.slice(0, 2).join(' | ')}`); check(!seen.stopped, `${tag}: the game did not stop`);
  check(seen.islands >= 1 && seen.claimsAfter >= 1, `${tag}: an island was won and the next island's Claim followed (islands ${seen.islands}, maps ${seen.maps.join(',')})`);
  check(seen.hintBad === 0, `${tag}: the hint strip always belongs to the phase on screen (${seen.hintBad} bad of ${seen.hintFrames} frames${seen.hintFirst ? ', first: ' + seen.hintFirst : ''})`);
  await c.close();
}
await b.close(); if (srv) srv.close(); console.log(bad ? bad + ' FAILED' : 'all ok'); process.exitCode = bad ? 1 : 0;
