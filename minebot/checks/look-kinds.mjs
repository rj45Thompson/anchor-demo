// Every purchase kind once: in the middle of its look the looked-at thing is shown and inside the picture. Both formats. node minebot/checks/look-kinds.mjs <base url> <out folder>
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || require('node:fs').globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0]);
const base = process.argv[2] || 'http://127.0.0.1:8893/minebot/', out = process.argv[3] || '.';
const b = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const KINDS = { turret: (w) => w.turrets.push({ x: 150, y: 130 }), up: (w) => { const t = w.turrets[0]; t.lvl = 1; t.up = true; }, elite: (w) => { w.turrets[1].lvl = 2; w.turrets[1].up = true; }, drone: (w) => { w.drone2 = { x: 170, y: 210, hull: 100, cargo: 0, second: true, act: 'MINE', rule: -1, fire: null }; }, drill: (w) => { w.bot.drill = true; }, cargo: (w) => { w.bot.cargo = true; }, tracks: (w) => { w.bot.tracks = true; } };
let bad = 0;
for (const [W, H] of [[844, 390], [390, 844]]) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 100)));
  await p.goto(base); await p.waitForFunction(() => window.__minebot, null, { timeout: 120000 }); await p.locator('#start').tap(); await p.waitForTimeout(500); 
  await p.evaluate(() => { const m = window.__minebot, w = m.w; m.rules.length = 0; m.rules.push({ c: 'always', a: 'MINE' }); m.redraw(); w.nextWave = w.t + 9999; w.wave = 6; w.pirates.length = 0; w.money = 0; w.turrets.length = 0; for (const a of [-0.9, -0.3, 0.3]) w.turrets.push({ x: 100 + Math.cos(a) * 46, y: 200 + Math.sin(a) * 46 }); });
  const settle = async () => { await p.waitForTimeout(700); for (let i = 0; i < 6; i++) { const on = await p.evaluate(() => !!window.__minebot.look); if (!on) break; await p.evaluate(() => document.querySelector('#app').dispatchEvent(new Event('pointerdown'))); await p.waitForTimeout(350); } };
  await settle(); await p.evaluate(() => { window.__minebot.w.wave = 7; });   // the set-up turrets used this wave's 'new turret' look
  for (const kind of Object.keys(KINDS)) {
    await p.evaluate((k) => { window.__lookHold = false; }, kind);
    await p.evaluate(([k, f]) => { (new Function('w', 'return (' + f + ')(w)'))(window.__minebot.w); }, [kind, KINDS[kind].toString()]);
    const got = await p.waitForFunction((k) => window.__minebot.look && window.__minebot.look.kind === k && window.__minebot.look.t >= 0.5, kind, { timeout: 60000, polling: 30 }).then(() => true, () => false);
    if (!got) { console.log(`${W}x${H} ${kind}: NO LOOK`); bad++; await settle(); continue; }
    await p.evaluate(() => { window.__lookHold = true; }); await p.waitForTimeout(1000);
    const pr = await p.evaluate(() => { const v = window.__minebot.view, k = window.__minebot.look.kind; return { ...v.lookProbe(), kind: k, label: document.querySelector('#lookLbl b').textContent, rays: ['turret', 'up', 'elite'].includes(k) ? v.lookFreeRays() : null, box: ['drone', 'drill', 'cargo', 'tracks'].includes(k) ? v.lookBoxFrac() : null }; });
    const inside = kind === 'tracks' || (pr.sx > 0.1 && pr.sx < 0.9 && pr.sy > 0.2 && pr.sy < 0.8), robotKind = ['drill', 'cargo', 'tracks'].includes(kind), shown = kind === 'drone' ? pr.bot2Shown : robotKind ? pr.botShown && !false : pr.turretsShown === 'target only';
    const rect = await p.evaluate(() => { const r = window.__minebot.view.lookPartRect(), c = document.querySelector('#cv3').getBoundingClientRect(), l = document.querySelector('#lookLbl').getBoundingClientRect(); return r ? { part: { x0: r.x0 * c.width, x1: r.x1 * c.width, y0: r.y0 * c.height, y1: r.y1 * c.height }, cap: { x0: l.left - c.left, x1: l.right - c.left, y0: l.top - c.top, y1: l.bottom - c.top }, H: c.height, W: c.width } : null; });
    const overlap = rect ? !(rect.part.x1 < rect.cap.x0 || rect.part.x0 > rect.cap.x1 || rect.part.y1 < rect.cap.y0 || rect.part.y0 > rect.cap.y1) : false;
    const over = await p.evaluate(() => { const t = document.querySelector('#teach'), b = document.querySelector('#banner'); t.hidden = false; b.textContent = 'SAVING FOR'; return [t, b].map((e) => getComputedStyle(e).visibility); });   // a teach card or a banner that arrives during the look must not sit on it
    const smallPx = await p.evaluate(() => { const b = document.querySelector('#banner'); b.innerHTML = 'SAVING FOR<small>the line under it</small>'; return parseFloat(getComputedStyle(b.querySelector('small')).fontSize); });
    const clear = over.every((v) => v === 'hidden') && smallPx >= 14, cropped = rect ? (rect.part.y0 < 0 || rect.part.y1 > rect.H || rect.part.x0 < 0 || rect.part.x1 > rect.W) : false;   // the part's whole box inside the picture
    const legsOnly = kind === 'tracks', raysOk = !pr.rays || pr.rays.free >= 4, sizeOk = legsOnly || !pr.box || (pr.box.heightFrac >= 0.22 && pr.box.heightFrac <= 0.50 && pr.box.inside);
    if (!(inside && shown && pr.k > 0.95 && raysOk && sizeOk) || overlap || !clear || cropped) bad++;
    console.log(`${W}x${H} ${kind.padEnd(6)} label "${pr.label}" centre at ${pr.sx},${pr.sy} ${inside ? 'inside' : 'OUTSIDE'}, shown=${shown} (robot ${pr.botShown}, drone2 ${pr.bot2Shown}, turrets ${pr.turretsShown}), camera ${pr.k}${pr.rays ? `, rays free ${pr.rays.free}/5 (side ${pr.rays.az}) ${raysOk ? 'ok' : 'BLOCKED'}` : ''}${rect ? `, caption ${overlap ? 'OVERLAPS the thing' : 'clear of it'} (thing y ${Math.round(rect.part.y0)}-${Math.round(rect.part.y1)}, caption from ${Math.round(rect.cap.y0)})` : ''}${clear ? '' : `, TEACH CARD OR BANNER STILL VISIBLE (banner small line ${smallPx}px)`}${cropped ? ', THING IS CROPPED BY THE PICTURE EDGE' : ''}${pr.box ? `, robot ${Math.round(pr.box.heightFrac * 100)}% of the height, width ${Math.round(pr.box.widthFrac * 100)}% (box corners), inside=${pr.box.inside} ${sizeOk ? 'ok' : 'OFF-TARGET'}` : ''}`);
    await p.screenshot({ path: `${out}/kind-${kind}-${W}x${H}.png` });
    await p.evaluate(() => { window.__lookHold = false; }); await settle();
  }
  // the HUD after the last purchase (a realistic countdown): rows
  await p.evaluate(() => { const w = window.__minebot.w; w.nextWave = w.t + 55; w.money = 9522; }); await p.waitForTimeout(900);
  const rows = await p.evaluate(() => { const tops = [...document.querySelectorAll('#hud .stat')].map((e) => e.getBoundingClientRect().top).sort((x, y) => x - y); let r = 0, last = -99; for (const t of tops) { if (t - last > 20) r++; last = Math.max(last, t); } return r; });
  await p.screenshot({ path: `${out}/hud-final-${W}x${H}.png` }); console.log(`${W}x${H}: HUD after the last purchase: ${rows} row(s)`); if (!(W > H) && rows > 2) bad++;
  // two things at once: the green texts must come one after another
  await p.evaluate(() => { const w = window.__minebot.w; w.wave = 8; w.turrets.push({ x: 140, y: 270 }); w.turrets[2].lvl = 1; w.turrets[2].up = true; });
  await p.waitForFunction(() => window.__minebot.look, null, { timeout: 30000, polling: 30 }).catch(() => {}); await settle(); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/after-queue-a-${W}x${H}.png` }); await p.waitForTimeout(800); await p.screenshot({ path: `${out}/after-queue-b-${W}x${H}.png` });
  console.log(`${W}x${H}: errors ${errs.join('|') || 'none'}`);
  await ctx.close();
}
await b.close(); process.exit(bad ? 1 : 0);
