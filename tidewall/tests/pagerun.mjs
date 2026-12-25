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
for (const [W, H] of [[844, 390], [390, 844]]) {
  const c = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true }), p = await c.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 900)));
  p.on('requestfailed', (r) => errs.push('request failed ' + r.url().slice(-60))); p.on('response', (r) => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url().slice(-70)); });
  await p.goto(base); try { await p.waitForFunction(() => window.__game, null, { timeout: 120000 }); } catch (e) { console.log('FAIL the page never booted (120 s). errors: ' + JSON.stringify(errs.slice(0, 8)) + ' boot: ' + JSON.stringify(await p.evaluate(() => ({ boot: window.__boot && window.__boot.slice(-3), text: document.body.innerText.slice(0, 120) })).catch(() => null))); process.exit(1); } await p.waitForTimeout(2000);
  const seen = await p.evaluate(async () => {
    const g = window.__game, core = window.__core, phases = new Set(), maps = new Set(); g.menu.joined[0] = true; g.act({ kind: core.MenuActionKind.StartGame });
    for (let i = 0; i < 400 && (g.preparing || g.menu.screen === core.Screen.Setup); i++) await new Promise((r) => setTimeout(r, 50));
    const seq = [], present = g.present.bind(g); g.present = (e) => { if (e instanceof core.PhaseChanged) seq.push(e.phase); return present(e); };   // every phase change the HUD is shown
    g.controller.setBot(0, true); const pads = Array.from({ length: g.model.playerCount }, () => new core.PadInput()); let islands = 0, last = -1, claimsAfter = 0;
    for (let n = 0; n < 90000 && g.model.phase !== core.Phase.Victory && g.model.phase !== core.Phase.GameOver && maps.size < 4; n += 30) {
      for (let k = 0; k < 30; k++) g.controller.frame(pads); await new Promise((r) => requestAnimationFrame(r));
      const ph = g.model.phase; phases.add(ph); maps.add(g.model.mapName); if (ph !== last) { if (ph === core.Phase.Island) islands++; if (ph === core.Phase.Claim && last === core.Phase.Island) claimsAfter++; last = ph; }
    }
    for (let i = 0; i + 1 < seq.length; i++) if (seq[i] === core.Phase.Island && seq[i + 1] === core.Phase.Claim) claimsAfter++;
    return { phases: [...phases], maps: [...maps], islands, claimsAfter, stopped: !!g.stopped, hintBad: window.__hintBad || 0, hintFrames: window.__hintFrames || 0, hintFirst: window.__hintBadFirst || null };
  });
  const tag = W + 'x' + H;
  check(errs.length === 0, `${tag}: no page errors ${errs.slice(0, 2).join(' | ')}`); check(!seen.stopped, `${tag}: the game did not stop`);
  check(seen.islands >= 1 && seen.claimsAfter >= 1, `${tag}: an island was won and the next island's Claim followed (islands ${seen.islands}, maps ${seen.maps.join(',')})`);
  check(seen.hintBad === 0, `${tag}: the hint strip always belongs to the phase on screen (${seen.hintBad} bad of ${seen.hintFrames} frames${seen.hintFirst ? ', first: ' + seen.hintFirst : ''})`);
  await c.close();
}
await b.close(); if (srv) srv.close(); console.log(bad ? bad + ' FAILED' : 'all ok'); process.exitCode = bad ? 1 : 0;
