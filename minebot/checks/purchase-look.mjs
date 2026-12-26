// The look after a purchase: a still 1 s into the look for a turret, the double turret and the second drone, and one still 2 s after it in normal play.
// node minebot/checks/purchase-look.mjs <base url> <out folder>   (software renderer)
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || require('node:fs').globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0]);
const base = process.argv[2] || 'http://127.0.0.1:8891/minebot/', out = process.argv[3] || '.';
const b = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const RULES = [{c: 'enemy_near', a: 'SHOOT'}, {c: 'hull_low', a: 'REPAIR'}, {c: 'cargo_full', a: 'SELL'}, {c: 'can_upgrade', a: 'UPGRADE'}, {c: 'can_build', a: 'BUILD'}, {c: 'can_improve', a: 'IMPROVE'}, {c: 'always', a: 'MINE'}];
const SC = { turret: (w) => { w.wave = 3; w.turrets.length = 0; }, elite: (w) => { w.wave = 5; w.turrets.length = 0; for (const a of [-0.9, -0.3, 0.3, 0.9]) w.turrets.push({ x: 100 + Math.cos(a) * 46, y: 200 + Math.sin(a) * 46, lvl: 1, up: true }); }, drone: (w) => { w.wave = 6; w.turrets.length = 0; for (const a of [-0.9, -0.3, 0.3, 0.9]) w.turrets.push({ x: 100 + Math.cos(a) * 46, y: 200 + Math.sin(a) * 46, lvl: 2, up: true }); } };
for (const [W, H] of [[844, 390], [390, 844]]) for (const kind of Object.keys(SC)) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 100)));
  await p.goto(base); await p.waitForFunction(() => window.__minebot, null, { timeout: 120000 });
  await p.locator('#start').tap(); await p.waitForTimeout(500); if (process.env.FACE_SIGN) await p.evaluate((sg) => { window.__minebot.view.faceSign = sg; }, Number(process.env.FACE_SIGN)); await p.addStyleTag({ content: '#teach{display:none!important}' });
  await p.evaluate(([k, R, f]) => { const m = window.__minebot, w = m.w; m.rules.length = 0; m.rules.push(...R); w.nextWave = w.t + 999; w.pirates.length = 0; w.ore.length = 0; (new Function('w', 'return (' + f + ')(w)'))(w); }, [kind, RULES, SC[kind].toString()]);
  await p.waitForTimeout(500);   // the game sees the injected turrets as new and looks at one: tap it away, then the money arrives
  await p.evaluate(() => { if (window.__minebot.look) document.querySelector('#app').dispatchEvent(new Event('pointerdown')); }); await p.waitForTimeout(300);
  await p.evaluate(([k]) => { const w = window.__minebot.w; if (k === 'turret') w.money = 100; else if (k === 'elite') w.money = 450; else { w.money = 1000; w.saving = 'second'; } }, [kind]);
  const got = await p.waitForFunction(() => window.__minebot.look && window.__minebot.look.t >= 0.6, null, { timeout: 90000, polling: 40 }).then(() => true, () => false);
  if (got) { await p.evaluate(() => { window.__lookHold = true; }); await p.waitForTimeout(1200); }   // frozen 0.6 s in, the camera has arrived
  // does the whole thing fit? project the model's extreme points (barrel tip to tail, ground to top) and read the margins
  const fit = got ? await p.evaluate(([kind]) => { const v = window.__minebot.view, P = v.parts(), c = P.cam, V = P.bot.position.constructor, el = document.querySelector('#cv3').getBoundingClientRect(); let pts = [];
    if (kind === 'drone' && P.bot2) { const q = P.bot2.position; for (const dx of [-1.7, 1.7]) for (const dz of [-1.7, 1.7]) for (const y of [0, 3.2]) pts.push([q.x + dx, y, q.z + dz]); }
    else { const f = v.focusOf('turret'); if (!f) return null; const cy = Math.cos(f.yaw), sy = -Math.sin(f.yaw); for (const [d, y] of [[2.2, 1.3], [-0.7, 1.3], [0, 0], [0, 2.0]]) pts.push([f.x + cy * d, y, f.z + sy * d]); }
    const xs = [], ys = []; for (const q of pts) { const r = new V(q[0], q[1], q[2]).project(c); xs.push((r.x * 0.5 + 0.5)); ys.push((1 - (r.y * 0.5 + 0.5))); }
    return { l: Math.min(...xs).toFixed(2), r: Math.max(...xs).toFixed(2), t: Math.min(...ys).toFixed(2), b: Math.max(...ys).toFixed(2) }; }, [kind]) : null;
  if (fit) console.log(`${W}x${H} ${kind} box in frame: left ${fit.l} right ${fit.r} top ${fit.t} bottom ${fit.b}  (need 0.05..0.95 sideways)`);
  if (kind === 'drone' && got) console.log('  facing:', JSON.stringify(await p.evaluate(() => { const P = window.__minebot.view.parts(), b = P.bot2, c = P.cam; const fx = Math.cos(b.rotation.y), fz = -Math.sin(b.rotation.y), dx = c.position.x - b.position.x, dz = c.position.z - b.position.z, n = Math.hypot(dx, dz); return { yaw: +b.rotation.y.toFixed(2), camDotForward: +((dx * fx + dz * fz) / n).toFixed(2), scale: +b.scale.x.toFixed(2) }; })));
  const lbl = await p.locator('#lookLbl').innerText().catch(() => '?');
  if (got) await p.screenshot({ path: `${out}/look-${kind}-${W}x${H}.png` });
  let after = false; if (kind === 'elite') { await p.evaluate(() => { window.__lookHold = false; }); await p.waitForFunction(() => !window.__minebot.look, null, { timeout: 30000, polling: 80 }).catch(() => {}); await p.waitForTimeout(2000); await p.screenshot({ path: `${out}/after-${kind}-${W}x${H}.png` }); after = true; }
  console.log(`${W}x${H} ${kind}: look ${got ? 'shown' : 'NOT SHOWN'} label "${lbl.replace(/\n/g, ' / ')}"${after ? ' after-still taken' : ''} errors ${errs.join('|') || 'none'}`);
  await ctx.close();
}
await b.close();
