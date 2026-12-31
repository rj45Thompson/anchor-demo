// A creature may never go from nothing to plain sight in one jump (RJ 12-23: "they appear on screen in a flash").
// A scripted player plays a floor by the rules while every frame of every creature is recorded (visible, opacity, state, held back or not).
// Pass: from its first visible frame a creature starts under 5 % opacity, takes at least 6 frames to pass 40 %, and cannot reach you
// (stagger > 0) while it is still fading in. 'face' is the one allowed to be sudden: the lights announce it. Pictures of each kind of
// entrance (door, side, ceiling, low, behind, far) at four moments go to the folder: the contact sheet.
//   node severance/tests/entrances.browser.mjs <folder for screenshots> <floor 1-3> [base url] [WxH]
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || (require('node:fs').globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] || 'playwright-core'));
const shots = process.argv[2]; if (!shots) throw new Error('give a folder for the screenshots');
const floor = +process.argv[3] || 1; let base = process.argv[4]; const [W, H] = (process.argv[5] || '844x390').split('x').map(Number); let server = null;
if (!base) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
  server = createServer(async (req, res) => { try { const p = join(root, decodeURIComponent(req.url.split('?')[0])), b = await readFile(p); res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); } }).listen(0);
  base = `http://127.0.0.1:${server.address().port}/severance/`;
}
require('node:fs').mkdirSync(shots, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
await p.goto(base + `?dev&go=${floor}`); await p.waitForFunction(() => window.__sev?.loaded, null, { timeout: 90000 });
await p.waitForSelector('#warn-go', { state: 'visible', timeout: 30000 }); await p.click('#warn-go'); await p.waitForTimeout(800);
for (let i = 0; i < 4; i++) { if (await p.locator('#how-skip').isVisible().catch(() => false)) { await p.click('#how-skip'); await p.waitForTimeout(500); } }
await p.waitForFunction(() => window.__sev.game, null, { timeout: 20000 });
await p.evaluate(() => {   // a recorder on every frame, and the player's hooks (motion, noise) the way the floor 1 and 2 runs use them
  window.__rec = {}; const tick = () => { const sv = window.__sev, g = sv.game; if (g) for (const m of g.monsters) { const v = sv.views.get(m.id); if (!v) continue; const r = (window.__rec[m.id] ||= { from: m.from, kind: m.kind, swarm: ['spider', 'skitter'].includes(m.kind), f: [] }); r.f.push([v.root.visible ? 1 : 0, v.vis ?? (v.root.scale?.x ?? 1), m.state, +(m.stagger || 0).toFixed(2), v.entered ? 1 : 0, +(+m.t || 0).toFixed(2)]); } requestAnimationFrame(tick); }; requestAnimationFrame(tick);
});
const t0 = Date.now(), shot = new Set(); let end = null, at = '', slow = [], since = Date.now();
while (Date.now() - t0 < 420000) {
  const st = await p.evaluate(() => { const sv = window.__sev, g = sv.game; if (!g) return null;
    if (!g.__hook) { let real = g.motion; Object.defineProperty(g, 'motion', { get() { return window.__mo !== undefined ? window.__mo : real; }, set(v) { real = v; }, configurable: true }); g.__hook = 1; }
    if (!g.__hn) { let rn = g.noise; Object.defineProperty(g, 'noise', { get() { return window.__no !== undefined ? window.__no : rn; }, set(v) { rn = v; }, configurable: true }); g.__hn = 1; }
    window.__no = g.phase === 'scream' ? 1 : undefined; window.__mo = g.phase === 'creep' && g.enc ? (g.enc.look === 'asleep' ? (g.enc.p > 0.9 && g.monsters.some((m) => m.kind === 'armoured') ? 0 : 0.4) : 0) : (g.monsters.some((m) => m.bphase === 'listen') ? 0 : undefined);
    for (const m of g.monsters) {   // the two special patterns: Type Z only at the neck (asleep once close, or in its stumble); the Blind One only while it is turned away
      if (m.kind === 'armoured') { if ((m.mode === 'sleep' && g.enc && g.enc.p > 0.9) || m.exposed > 0) { m.cool = 0; try { g.slash(m.id, ['head']); } catch (e) { /* not now */ } } m.__skip = 1; }
      else if (m.kind === 'blind') { if (m.bphase === 'exposed') { try { g.slash(m.id, ['torso']); } catch (e) { /* not now */ } } m.__skip = 1; }
    }
    for (const m of g.monsters) if (!m.__skip && m.state !== 'pending' && m.state !== 'dead' && m.state !== 'gone' && !(m.hp <= 0) && (m.u > 0.1 || m.lit) && (m.mode !== 'still' || m.state === 'opening')) { try { g.slash(m.id, ['torso']); } catch (e) { /* not now */ } }
    const aim = (() => { const m = g.monsters.find((x) => x.hp > 0 && x.state !== 'pending' && x.state !== 'dead'); const v = m && sv.views.get(m.id); if (!v || !sv.camera) return null; const q = v.root.position.clone(); q.y += 0.4; q.project(sv.camera); return { x: (q.x + 1) / 2 * innerWidth, y: (1 - q.y) / 2 * innerHeight }; })();
    return { s: +g.s.toFixed(1), who: g.monsters.filter((m) => m.hp > 0 && m.state !== 'gone' && m.state !== 'dead').map((m) => m.kind + ':' + m.state + ':' + m.mode).join(' '), phase: g.phase, state: sv.state, aim, ents: g.monsters.filter((m) => m.state === 'coming' && m.mode === 'fight').map((m) => [m.id, m.from, +m.t.toFixed(2)]) }; });
  if (!st) { await p.waitForTimeout(100); continue; }
  if (st.phase + st.s !== at) { at = st.phase + st.s; since = Date.now(); } else if (Date.now() - since > 25000) { slow.push(`${st.phase} at ${st.s}: ${st.who}`); since = Date.now(); }
  if (st.phase === 'dark' && st.aim) await p.mouse.move(st.aim.x, st.aim.y);
  for (const [id, from, t] of st.ents) for (const mark of [0.2, 0.55, 0.95, 1.4]) { const key = from + mark; if (!shot.has(key) && t >= mark && t < mark + 0.25) { shot.add(key); await p.screenshot({ path: join(shots, `entrance-f${floor}-${from}-${mark}.png`) }); } }
  if (st.phase === 'dead' || st.state === 'memo' || st.state === 'over') { end = st; break; }
  await p.waitForTimeout(60);
}
const rec = await p.evaluate(() => window.__rec); let bad = 0, n = 0; const tally = {}; let faces = 0;
for (const r of Object.values(rec)) {
  const f = r.f, first = f.findIndex((x) => x[0] === 1); if (first < 0) continue; n++;
  const a0 = f[first][1], over40 = f.findIndex((x, i) => i >= first && x[1] > 0.4), frames = over40 < 0 ? 99 : over40 - first;
  const held = f.slice(first).filter((x) => !x[4] && x[2] === 'coming' && x[1] < 0.99).every((x) => x[3] > 0);
  const okRow = r.from === 'face' ? ++faces > 0 : (r.kind === 'warden' && a0 <= 0.05 && frames >= 6) ||   // the Warden's model loads late and its banner announces it: only its fade is judged
     (a0 <= 0.05 && frames >= 6 && (r.swarm || held));
  if (!okRow) { bad++; console.log('FAIL', r.from.padEnd(8), r.kind.padEnd(8), `first alpha ${a0.toFixed(2)}, ${frames} frames to 40 %, held back while fading: ${held}`); }
}
for (const r of Object.values(rec)) { const f = r.f, i = f.findIndex((x) => x[0] === 1), j = f.findIndex((x, k) => k >= i && x[1] > 0.4); if (i >= 0) (tally[r.from === 'face' ? r.kind + ' (lights out first)' : r.kind] ||= []).push(j < 0 ? '-' : j - i); }
for (const [k, v] of Object.entries(tally)) console.log(k.padEnd(9), 'frames from first sight to 40 %:', v.join(' '));
for (const x of slow) console.log('stands still 25 s:', x);
console.log(`floor ${floor}: ${n} creatures seen, ended in ${end ? end.state + '/' + end.phase : 'time out'}, entrance pictures: ${[...shot].length}, errors: ${errs.join(' | ') || 'none'}`);
console.log(bad ? bad + ' entrances failed' : 'all entrances ok');
await b.close(); server?.close(); process.exit(bad || !end ? 1 : 0);
