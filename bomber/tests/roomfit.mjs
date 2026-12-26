// The host's room on a phone, one page, no relays (the network file is swapped for a stand-in): options fold and unfold, a changed option is what the match plays, Start is on screen and hit by a tap.
// node roomfit.mjs [url]
import { chromium } from 'playwright-core';
const URL_ = process.argv[2] || 'http://localhost:8765/bomber/'; let bad = 0; const ok = (c, m) => { if (!c) bad = 1; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const FAKE = `export const selfId = 'p' + Math.random().toString(36).slice(2); export function joinRoom(cfg, code) { const ch = new BroadcastChannel('bb-test-' + code), me = selfId + '-' + Math.random().toString(36).slice(2), acts = {}, seen = new Set(); let gone = false;
  const post = (m) => { if (!gone) ch.postMessage({ ...m, from: me }); };
  const room = { onPeerJoin: null, onPeerLeave: null, makeAction(k) { const a = { onMessage: null, send(data, o) { post({ k, data, to: o?.target }); return Promise.resolve(); } }; acts[k] = a; return a; }, leave() { post({ bye: 1 }); gone = true; ch.close(); return Promise.resolve(); } };
  ch.onmessage = ({ data: m }) => { if (m.to && m.to !== me) return; if (m.bye) { if (seen.delete(m.from)) room.onPeerLeave?.(m.from); return; } if (!seen.has(m.from)) { seen.add(m.from); post({ here: 1, to: m.from }); room.onPeerJoin?.(m.from); } if (m.k) acts[m.k]?.onMessage?.(m.data, { peerId: m.from }); };
  setTimeout(() => post({ here: 1 }), 30); return room; }`;
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const hit = (p, id) => p.evaluate((q) => { const e = document.getElementById(q), r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.width > 0 && r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth && (t === e || e.contains(t)) ? '' : `box ${[r.left, r.top, r.right, r.bottom].map(Math.round)} of ${innerWidth}x${innerHeight}, a tap there hits ${t?.id || t?.className || 'nothing'}`; }, id);
const still = (p) => p.evaluate(() => Promise.race([Promise.all(document.getAnimations().filter((a) => a.effect.getComputedTiming().endTime < 5000).map((a) => a.finished)), new Promise((r) => setTimeout(r, 8000))]).then(() => {}));   // the panel has finished opening
for (const [w, h] of [[390, 844], [844, 390]]) { const at = `room ${w}x${h}`, c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }), errs = [];
  await c.route('**/npm/trystero@*/**', (r) => r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: FAKE })); const p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL_); await p.waitForFunction(() => !document.body.classList.contains('booting'), null, { timeout: 90000 }); await p.waitForTimeout(700);
  await p.tap('#mOnline'); await p.tap('#oHost'); ok(await p.waitForSelector('.roomcode', { timeout: 20000 }).then(() => true, () => false), `${at}: opens with a code`); await still(p); await p.waitForTimeout(400);
  let r = await hit(p, 'lGo'); ok(!r, `${at}: Start on screen and hit by a tap ${r}`); await p.screenshot({ path: `room-${w}x${h}.png` });
  const open = () => p.evaluate(() => !document.querySelector('.opts').hidden && document.querySelector('.opts').offsetHeight > 0);
  await p.tap('#optFold'); await p.waitForTimeout(300); const o1 = await open(); r = await hit(p, 'lGo'); ok(!r, `${at}: Start still there with the options open ${r}`);
  await p.locator('.seg[data-key="map"] button[data-v="2"]').tap(); await p.locator('.seg[data-key="target"] button[data-v="5"]').tap(); await p.locator('.seg[data-key="lights"] button[data-v="out"]').tap();
  await p.locator('#optFold').tap(); await p.waitForTimeout(300); const o2 = await open(), txt = await p.textContent('#optFold small'); ok(o1 && !o2, `${at}: options unfold and fold`); ok(/Snow Shrine.*First to 5.*Lights out/.test(txt), `${at}: the button says what is picked: ${txt}`);
  const s = await p.locator('#lGo').boundingBox(); await p.touchscreen.tap(s.x + s.width / 2, s.y + s.height / 2);
  ok(await p.waitForFunction(() => window.__bb.g?.t > 0.1 && !document.getElementById('menu').innerHTML, null, { timeout: 20000 }).then(() => true, () => false), `${at}: Start begins the match`);
  const g = await p.evaluate(() => ({ map: window.__bb.g.map, target: window.__bb.g.target, dark: window.__bb.g.dark })); ok(g.map === 2 && g.target === 5 && g.dark === true, `${at}: the match uses the changed options ${JSON.stringify(g)}`);
  ok(!errs.length, `${at}: no page errors ${errs.join(' | ')}`); await c.close(); }
await b.close(); process.exit(bad);
