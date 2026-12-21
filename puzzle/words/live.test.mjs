// Browser regression for Word Wheel: swipes/taps from the very first frames must not throw, and rivals must not score in the first 10 s.
// usage: node live.test.mjs <playwright-core index.mjs url> <page url>
const [pw, url] = process.argv.slice(2); const { chromium } = await import(pw);
const b = await chromium.launch({ channel: 'chrome', args: ['--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(url, { waitUntil: 'load' }); await p.click('#menu button.big').catch(() => {});
const t0 = Date.now(); while (Date.now() - t0 < 3000) { await p.mouse.move(195, 650); await p.mouse.down(); await p.mouse.move(150, 620, { steps: 3 }); await p.mouse.move(240, 690, { steps: 3 }); await p.mouse.up(); await p.waitForTimeout(40); }
await p.waitForFunction(() => window.__word && __word.G, null, { timeout: 20000 }); await p.waitForTimeout(3000);
const early = await p.evaluate(() => ({ scores: __word.G.scores, tick: __word.G.tick })); await p.waitForTimeout(9000); const late = await p.evaluate(() => __word.G.scores);
console.log('errors:', errs.length ? errs.join(' | ') : 'none', '| at ~7s', JSON.stringify(early), '| at ~16s', JSON.stringify(late));
await b.close(); process.exit(errs.length || early.scores.slice(1).some(s => s > 0) ? 1 : 0);
