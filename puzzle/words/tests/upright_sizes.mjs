// Word Wheel upright result card: REPLAY and HOME at least 48 px high on screen, 14 px text. Browser test: node upright_sizes.mjs <pw url> <page url>
const [pw, url] = process.argv.slice(2); const { chromium } = await import(pw); const b = await chromium.launch({ channel: 'chrome' });
const p = await (await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true })).newPage(); await p.goto(url); await p.waitForTimeout(1800);
await p.evaluate(() => { window.__word.cfg.ai = 0; window.__word.start(); }); await p.waitForTimeout(800);
for (const w of await p.evaluate(() => window.__word.G.lv.words.map(x => x.w))) { await p.keyboard.type(w); await p.keyboard.press('Enter'); await p.waitForTimeout(60); } await p.waitForTimeout(2800);
const r = await p.evaluate(() => ['again', 'home'].map(i => { const e = document.getElementById(i), q = e.getBoundingClientRect(); return { i, h: q.height, fs: parseFloat(getComputedStyle(e).fontSize) * (q.height / e.offsetHeight) }; }));
let bad = 0; for (const x of r) { const ok = x.h >= 48 && x.fs >= 14; if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + x.i + ' height ' + x.h.toFixed(1) + ' px, text ' + x.fs.toFixed(1) + ' px'); }
await b.close(); process.exit(bad ? 1 : 0);
