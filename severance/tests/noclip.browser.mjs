// A creature may never go from nothing to plain sight in one jump (RJ 12-23: "they appear on screen in a flash").
// A scripted player plays a floor by the rules while every frame of every creature is recorded (visible, opacity, state, held back or not).
// Pass: from its first visible frame a creature starts under 5 % opacity, takes at least 6 frames to pass 40 %, and cannot reach you
// (stagger > 0) while it is still fading in. 'face' is the one allowed to be sudden: the lights announce it. Pictures of each kind of
// entrance (door, side, ceiling, low, behind, far) at four moments go to the folder: the contact sheet.
//   node severance/tests/noclip.browser.mjs <folder for screenshots> <floor 1-3> [base url] [WxH]
// Plays a floor with the scripted player and runs core/noclip on every frame: how many frames a body part of any creature was inside a wall, the floor,
// the ceiling, the camera or another creature, worst first, with a picture of each worst case, and the player's torch against the walls.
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
  server = createServer(async (req, res) => { try { const u = decodeURIComponent(req.url.split('?')[0]), p = join(root, u.endsWith('/') ? u + 'index.html' : u), b = await readFile(p); res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); } }).listen(0);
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
await p.evaluate(async () => {   // core/noclip on every frame (+ the player's hooks: motion, noise, as the entrance test)
  const { createNoclip } = await import('/core/noclip/noclip.js');
  const nc = createNoclip(); window.__nc = nc; const sv = window.__sev;
  const V = sv.camera.position.constructor, q = new V(), dir = new V();
  const tick = () => {
    const g = sv.game;
    if (g && sv.state === 'play') {
      const bodies = [];
      for (const m of g.monsters) {
        const v = sv.views.get(m.id); if (!v || !v.root.visible || m.state === 'pending') continue;
        v.root.updateMatrixWorld(true); const pts = [];
        for (const [k, bone] of Object.entries(v.b)) { if (!bone) continue; bone.getWorldPosition(q); const nd = q.clone().project(sv.camera); pts.push({ vis: nd.z < 1 && Math.abs(nd.x) < 1 && Math.abs(nd.y) < 1 && q.distanceTo(sv.camera.position) < 9, x: q.x, y: q.y, z: q.z, r: (/arm|hand|leg|foot|shin|calf/i.test(k) ? 0.07 : 0.11) * (v.size || 1), part: k }); }
        // the ends of the claws and toes: the skin goes on for up to 0.42 m past the wrist and the ankle (the walls only: a claw may reach for the lens; in the picture only: behind the lens nobody pays for keeping them out)
        const tips = []; for (const tp of v.tips || []) { v.tipAt(tp, q); const nd = q.clone().project(sv.camera); if (!(nd.z < 1 && Math.abs(nd.x) < 1 && Math.abs(nd.y) < 1 && q.distanceTo(sv.camera.position) < 9)) continue;
          tips.push({ vis: true, x: q.x, y: 1, z: q.z, r: 0.01, part: tp.part + ' tip' });
          const o = sv.world.push(q.x, q.z, 0.01, { x: 0, z: 0 }), d = Math.hypot(o.x, o.z); if (d > (window.__tipWorst?.d || 0)) window.__tipWorst = { d: +d.toFixed(3), kind: m.kind, part: tp.part, from: m.from, state: m.state, t: +m.t.toFixed(2), u: +m.u.toFixed(2), s: +g.s.toFixed(1), slot: m.slot, away: +q.distanceTo(sv.camera.position).toFixed(1) }; }
        if (tips.length) { window.__tips = (window.__tips || 0) + tips.length; bodies.push({ id: 1e6 + m.id, label: m.kind, state: 'claws-and-toes', solid: false, points: tips }); }
        const entering = v.entT !== undefined && !v.entered;
        bodies.push({ id: m.id, label: m.kind, state: m.state === 'dead' ? 'death' : entering ? 'entrance' : m.state + (m.crawling ? '-crawl' : ''), points: pts });
      }
      sv.camera.getWorldDirection(dir);
      const c = sv.camera.position;
      bodies.push({ id: 1e9, label: 'player', state: 'torch', solid: false, points: [{ x: c.x + dir.x * 0.6, y: c.y - 0.2 + dir.y * 0.6, z: c.z + dir.z * 0.6, r: 0.1, part: 'torch' }] });
      nc.sample({ world: { push: (x, z, r, o) => sv.world.push(x, z, r, o), floorY: 0.0 }, camera: { x: c.x, y: c.y, z: c.z, near: sv.camera.near }, bodies, t: performance.now() / 1000 });
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});
const t0 = Date.now(), shot = new Set(); let end = null;
while (Date.now() - t0 < 420000) {
  const st = await p.evaluate(() => { const sv = window.__sev, g = sv.game; if (!g) return null;
    if (!g.__hook) { let real = g.motion; Object.defineProperty(g, 'motion', { get() { return window.__mo !== undefined ? window.__mo : real; }, set(v) { real = v; }, configurable: true }); g.__hook = 1; }
    if (!g.__hn) { let rn = g.noise; Object.defineProperty(g, 'noise', { get() { return window.__no !== undefined ? window.__no : rn; }, set(v) { rn = v; }, configurable: true }); g.__hn = 1; }
    window.__no = g.phase === 'scream' ? 1 : undefined; window.__mo = g.phase === 'creep' && g.enc ? (g.enc.look === 'asleep' ? (g.enc.p > 0.9 ? 0 : 0.4) : 0) : (g.monsters.some((m) => m.bphase === 'listen') ? 0 : undefined);
    for (const m of g.monsters) {   // the two special patterns: Type Z only at the neck (asleep once close, or in its stumble); the Blind One only while it is turned away
      if (m.kind === 'armoured') { if ((m.mode === 'sleep' && g.enc && g.enc.p > 0.9) || m.exposed > 0) { m.cool = 0; try { g.slash(m.id, ['head']); } catch (e) { /* not now */ } } m.__skip = 1; }
      else if (m.kind === 'blind') { if (m.bphase === 'exposed') { try { g.slash(m.id, ['torso']); } catch (e) { /* not now */ } } m.__skip = 1; }
    }
    for (const m of g.monsters) if (!m.__skip && m.state !== 'pending' && m.state !== 'dead' && m.state !== 'gone' && !(m.hp <= 0) && (m.u > 0.1 || m.lit) && (m.mode !== 'still' || m.state === 'opening')) { try { g.slash(m.id, ['torso']); } catch (e) { /* not now */ } }
    const aim = (() => { const m = g.monsters.find((x) => x.hp > 0 && x.state !== 'pending' && x.state !== 'dead'); const v = m && sv.views.get(m.id); if (!v || !sv.camera) return null; const q = v.root.position.clone(); q.y += 0.4; q.project(sv.camera); return { x: (q.x + 1) / 2 * innerWidth, y: (1 - q.y) / 2 * innerHeight }; })();
    return { phase: g.phase, state: sv.state, aim, ents: g.monsters.filter((m) => m.state === 'coming' && m.mode === 'fight').map((m) => [m.id, m.from, +m.t.toFixed(2)]) }; });
  if (!st) { await p.waitForTimeout(100); continue; }
  if (st.phase === 'dark' && st.aim) await p.mouse.move(st.aim.x, st.aim.y);
  for (const key of await p.evaluate(() => window.__nc.takePending())) await p.screenshot({ path: join(shots, `noclip-f${floor}-${key.replace(/[^a-z0-9-]+/gi, '_')}.png`) });
  if (st.phase === 'dead' || st.state === 'memo' || st.state === 'over') { end = st; break; }
  await p.waitForTimeout(60);
}
const rep = await p.evaluate(() => window.__nc.report(10));
console.log(`floor ${floor} ${W}x${H}: ${rep.frames} frames, ${rep.hitFrames} with a body part clipping (${(100 * rep.hitFrames / Math.max(1, rep.frames)).toFixed(1)} %), VISIBLE (in the picture, < 9 m): ${rep.visHitFrames} (${(100 * rep.visHitFrames / Math.max(1, rep.frames)).toFixed(1)} %), ${rep.all} kinds of clipping, errors: ${errs.join(' | ') || 'none'}`);
for (const r of rep.top) console.log(`  ${r.label.padEnd(9)} ${r.state.padEnd(12)} ${r.kind.padEnd(8)} ${String(r.frames).padStart(5)} frames, deepest ${r.max.toFixed(2)} m (${r.part})`);
for (const l of rep.byLabel) console.log(`  per creature ${l.label.padEnd(9)} ${String(l.frames).padStart(6)} part-frames, visible ${String(l.visFrames).padStart(6)}, deepest ${l.max.toFixed(2)} m`);
console.log('reach sampling ms per body:', JSON.stringify(await p.evaluate(() => globalThis.__reachMs || null)));
require('node:fs').writeFileSync(join(shots, `noclip-f${floor}-${W}x${H}.json`), JSON.stringify(rep, null, 1));
const tipRow = [...rep.top, ...(await p.evaluate(() => [...window.__nc.rows.values()]))].filter((r) => r.state === 'claws-and-toes').sort((x, y) => y.max - x.max)[0], tipN = await p.evaluate(() => window.__tips || 0);
const tipBad = !tipN || (tipRow && tipRow.max > 0.12);
console.log(`claws and toes: ${tipN} points looked at, deepest in a wall ${(tipRow?.max || 0).toFixed(2)} m${tipBad ? '  FAIL' : '  ok'}`, JSON.stringify(await p.evaluate(() => window.__tipWorst || null)));
await b.close(); server?.close(); process.exit(tipBad ? 1 : 0);
