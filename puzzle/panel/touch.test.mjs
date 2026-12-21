// Browser test: a sideways drag on a block swaps it (touch path through the tilted 3D board). usage: node touch.test.mjs <playwright index.mjs url> <page url>
const [pw, url] = process.argv.slice(2); const { chromium } = await import(pw);
const b = await chromium.launch({ channel: 'chrome', args: ['--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(url); await p.evaluate(() => { __pop.cfg.hu = 1; __pop.cfg.ai = 1; __pop.start(); }); await p.waitForFunction(() => __pop.G, null, { timeout: 20000 }); await p.waitForTimeout(1500);
const snap = () => p.evaluate(() => JSON.stringify(__pop.G.players[0].grid.map(r => r.map(c => c ? c.t : -1))));
let swaps = 0; for (const y of [560, 600, 640, 680]) { const before = await snap(); await p.mouse.move(120, y); await p.mouse.down(); await p.mouse.move(200, y, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(120); if (await snap() !== before) swaps++; }
console.log('errors', errs.length ? errs.join('|') : 'none', 'swaps', swaps + '/4'); await b.close(); process.exit(errs.length || swaps < 2 ? 1 : 0);
