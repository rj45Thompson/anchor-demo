// Which shader programs get compiled, and when, during a floor: node severance/tests/compile-trace.browser.mjs <floor> <base url> <WxH> [seconds]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || require('node:fs').globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0]);
const floor = process.argv[2] || '3', base = process.argv[3] || 'http://127.0.0.1:8895/severance/', [W, H] = (process.argv[4] || '844x390').split('x').map(Number), secs = +(process.argv[5] || 40);
const b = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true })).newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 120))); p.on('console', (m) => { if (m.type() === 'warning' && /prewarm|warm cut/.test(m.text())) console.log('WARN ' + m.text().slice(0, 200)); });
await p.goto(base + `?dev&go=${floor}${process.argv[6] || ''}`); await p.waitForFunction(() => window.__sev?.loaded, null, { timeout: 90000 }); await p.waitForSelector('#warn-go', { state: 'visible', timeout: 30000 });
await p.evaluate(() => {
  window.__tr = []; const seen = new Set(); let l = performance.now(); const t0 = l;
  const f = (t) => { const dt = t - l; l = t; const R = window.__sev.renderer, progs = R.info.programs || [], fresh = [];
    for (const g of progs) { const k = g.id + ':' + g.cacheKey; if (!seen.has(k)) { seen.add(k); fresh.push(g); } }
    if (fresh.length || dt > 100) { const sc = window.__sev.scene; let lights = 0, pts = 0, spots = 0, dirs = 0; sc.traverse((o) => { if (o.isLight && o.visible) { lights++; if (o.isPointLight) pts++; if (o.isSpotLight) spots++; if (o.isDirectionalLight) dirs++; } });
      const g = window.__sev.game; window.__tr.push({ t: +((t - t0) / 1000).toFixed(2), dt: +dt.toFixed(0), programs: progs.length, fresh: fresh.map((x) => ({ name: x.name, key: String(x.cacheKey).slice(0, 700) })), lights: { lights, pts, spots, dirs }, mons: g ? (g.monsters || []).map((m) => m.kind + ':' + m.state).join(',') : '-', views: [...(window.__sev.views?.keys?.() || [])].length }); }
    requestAnimationFrame(f); }; requestAnimationFrame(f); });
await p.click('#warn-go'); await p.waitForTimeout(800); for (let i = 0; i < 4; i++) { if (await p.locator('#how-skip').isVisible().catch(() => false)) { await p.click('#how-skip'); await p.waitForTimeout(500); } }
await p.waitForFunction(() => window.__sev.game, null, { timeout: 20000 }); await p.waitForTimeout(600); await p.waitForTimeout(secs * 1000);
const tr = await p.evaluate(() => window.__tr); console.log(`floor ${floor} ${W}x${H}: ${tr.length} events, errors ${errs.join('|') || 'none'}`);
for (const e of tr) { if (!e.fresh.length && e.dt < 250) continue; console.log(`t=${e.t}s frame ${e.dt}ms programs ${e.programs} (+${e.fresh.length}) lights ${JSON.stringify(e.lights)} monsters [${e.mons}] views ${e.views}`); for (const f of e.fresh) console.log(`    + ${f.name} :: ${f.key.replace(/\s+/g, ' ').slice(0, 260)}`); }
await b.close();
