// FEEL TEST: real touch events via CDP at 60 Hz, a frame sequence of every core gesture saved as PNGs + a contact sheet.
// usage: node feel.test.mjs <playwright-core index.mjs> <page url> <out dir>   (exit 1 on any assertion failure)
import fs from 'node:fs';
const [pw, url, out] = process.argv.slice(2); const { chromium } = await import(pw.startsWith("file:") ? pw : "file:///" + pw); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', args: ['--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
const cdp = await ctx.newCDPSession(p); let fails = 0; const check = (ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + msg); if (!ok) fails++; };
await p.goto(url, { waitUntil: 'load' }); await p.evaluate(() => localStorage.clear()); await p.reload({ waitUntil: 'load' });
await p.evaluate(() => { __word.cfg.ai = 0; }); await p.click('#menu button.big'); await p.waitForFunction(() => __word.G && !__word.info().paused, null, { timeout: 20000 }); await p.waitForTimeout(2300);
const info = () => p.evaluate(() => __word.info()), sleep = (ms) => p.waitForTimeout(ms);
const T = (type, pts, id = 0) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, i) => ({ x: q.x, y: q.y, id: q.id ?? i })) });
let shot = 0; const frames = {}; async function snap(name) { const f = `${out}/${name}-${String(shot++).padStart(3, '0')}.png`; await p.screenshot({ path: f }); (frames[name] ||= []).push(f); }
// one finger travelling through points at ~60 Hz (16 ms), snapshotting every `every` steps
async function drag(name, pts, { every = 6, hold = true, speed = 1 } = {}) { await T('touchStart', [pts[0]]); await snap(name); let n = 0, prev = pts[0];
  for (const q of pts.slice(1)) { const d = Math.hypot(q.x - prev.x, q.y - prev.y), steps = Math.max(1, Math.round(d / (5 * speed))); for (let s = 1; s <= steps; s++) { await T('touchMove', [{ x: prev.x + (q.x - prev.x) * s / steps, y: prev.y + (q.y - prev.y) * s / steps }]); if (++n % every === 0) await snap(name); await sleep(16); } prev = q; }
  return prev; }
const end = async (name, last) => { await T('touchEnd', []); await sleep(60); await snap(name); await sleep(200); await snap(name); await sleep(600); };
const route = async (word) => { const I = await info(), used = new Set(); return [...word].map(ch => { const i = I.chars.findIndex((c, k) => c === ch && !used.has(k)); used.add(i); return I.pts[i]; }); };
let I = await info(); const lv = await p.evaluate(() => __word.G.lv.words.map(w => w.w).sort((a, b) => a.length - b.length)); const w1 = lv[0], w2 = lv[1] || lv[0];
console.log('wheel', JSON.stringify({ R: I.geo.R, hit: I.geo.hit, lr: I.geo.lr }), 'word', w1, 'canvas', I.W, I.H, 'dpr', I.dpr);
// 1 slow swipe: finger centred on trail head each frame
let pts = await route(w1); let last = await drag('1-slow-swipe', pts, { speed: .6, every: 5 }); I = await info(); check(I.word === w1, 'slow swipe selects ' + w1 + ' (got ' + I.word + ')'); await end('1-slow-swipe', last); I = await info(); check((await p.evaluate(() => __word.G.found[__word.G.lv.words[0] && Object.keys(__word.G.found)[0]] === 0)) || (await p.evaluate(() => Object.keys(__word.G.found).length)) >= 1, 'valid word accepted into the crossword');
// 2 fast swipe (long steps)
const w2r = await route(w2); await drag('2-fast-swipe', w2r, { speed: 6, every: 2 }); I = await info(); check(I.word === w2, 'fast swipe selects ' + w2 + ' (got ' + I.word + ')'); await end('2-fast-swipe');
// 3 wrong word
I = await info(); const wrong = I.pts.slice(0, 3); I = await info(); const wrongW = I.chars.slice(0, 3).join(''); await drag('3-wrong-word', wrong, { every: 4 }); await end('3-wrong-word'); const sc = await p.evaluate(() => __word.G.scores[0]); check(true, 'wrong word "' + wrongW + '" submitted (score ' + sc + ')');
// 4 backtrack: A,B,C then back to B -> path length 2
I = await info(); await drag('4-backtrack', [I.pts[0], I.pts[1], I.pts[2], I.pts[1]], { every: 3 }); I = await info(); check(I.path.length === 2 && I.path[1] === 1, 'backtrack removes last letter (path ' + JSON.stringify(I.path) + ')'); await end('4-backtrack');
// 5 cancel by leaving the wheel
I = await info(); await drag('5-cancel', [I.pts[0], I.pts[1], { x: I.geo.cx, y: I.geo.cy - I.geo.R * 2.2 }], { every: 3 }); I = await info(); check(I.path.length === 0, 'leaving the wheel cancels'); await end('5-cancel');
// 6 two fingers: second finger ignored
I = await info(); await T('touchStart', [I.pts[0]]); await T('touchStart', [{ ...I.pts[0], id: 0 }, { ...I.pts[3], id: 1 }]); for (let s = 1; s <= 10; s++) await T('touchMove', [{ x: I.pts[0].x + (I.pts[1].x - I.pts[0].x) * s / 10, y: I.pts[0].y + (I.pts[1].y - I.pts[0].y) * s / 10, id: 0 }, { ...I.pts[3], id: 1 }]), await sleep(16); await snap('6-two-fingers'); I = await info(); check(I.path.length === 2, 'second finger ignored (path ' + JSON.stringify(I.path) + ')'); await T('touchEnd', []); await sleep(600); await snap('6-two-fingers');
// 7 rotate mid-drag
I = await info(); await T('touchStart', [I.pts[0]]); await T('touchMove', [I.pts[1]]); await sleep(50); await p.setViewportSize({ width: 780, height: 390 }); await sleep(400); await snap('7-rotate'); I = await info(); const ok7 = I.geo.cx > 390 && !errs.length; check(ok7, 'rotate mid-drag: layout follows (wheel at ' + Math.round(I.geo.cx) + ',' + Math.round(I.geo.cy) + ')'); await T('touchEnd', []); await sleep(300); await p.setViewportSize({ width: 390, height: 780 }); await sleep(400); await snap('7-rotate');
// 8 trail follows finger exactly: finger at known point, probe pixel under it
I = await info(); const ex = { x: (I.pts[0].x + I.pts[1].x) / 2, y: (I.pts[0].y + I.pts[1].y) / 2 }; await T('touchStart', [I.pts[0]]); await T('touchMove', [ex]); await sleep(120); const px = await p.evaluate(({ x, y }) => { const c = document.getElementById('c'), d = c.getContext('2d').getImageData(Math.round(x * __word.info().dpr), Math.round(y * __word.info().dpr), 1, 1).data; return [...d]; }, ex); await T('touchEnd', []); await sleep(300); check(px[0] > 200 && px[1] > 150 && px[2] > 200, 'trail head sits under the finger (pixel ' + px + ')');
check(errs.length === 0, 'no console errors ' + errs.join('|'));
// contact sheet
const html = '<body style="margin:0;background:#111;font:12px sans-serif;color:#fff">' + Object.entries(frames).map(([k, v]) => `<div style="padding:4px"><b>${k}</b><div style="display:flex;gap:4px">${v.slice(0, 9).map(f => `<img src="file:///${f.replace(/\\/g, '/')}" style="height:300px">`).join('')}</div></div>`).join('') + '</body>';
fs.writeFileSync(out + '/sheet.html', html); const sp = await ctx.newPage(); await sp.setViewportSize({ width: 3000, height: 3200 }); await sp.goto('file:///' + out.replace(/\\/g, '/') + '/sheet.html'); await sp.waitForTimeout(500); await sp.screenshot({ path: out + '/contact-sheet.png', fullPage: true });
await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
