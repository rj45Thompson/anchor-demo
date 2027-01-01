// "Your picture stays on this phone": with a person in front of the camera, nothing may leave the page, in setup and in play   node gameui/camprivacy.browser.mjs <person.mjpeg> [one game]
import { serve, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs'; import { globSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '..'), srv = await serve([['/', ROOT + '/']]), base = `http://127.0.0.1:${srv.address().port}/`; let bad = 0;
const ok = (c, m, x = '') => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', m, x); };
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${process.argv[2]}`] });
const MAY = [base, 'https://cdn.jsdelivr.net/npm/', 'https://storage.googleapis.com/mediapipe-models/', 'https://fonts.g', 'blob:' + base, 'data:'];
for (const g of ['rimriot', 'ringroll', 'whomp', 'air-hockey', 'grabnight'].filter((g) => !process.argv[3] || process.argv[3] === g)) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), req = [], t = g + ': '; let ws = 0;
  c.on('request', (r) => req.push({ m: r.method(), u: r.url(), n: (r.postDataBuffer() || '').length }));
  await c.addInitScript(() => { const n = window.__n = { cam: 0, rtc: 0, ws: 0, beacon: 0, post: 0, rec: 0 }, wrap = (o, k, f) => { const C = o[k]; if (C) o[k] = new Proxy(C, { construct(T, a) { n[f]++; return new T(...a); } }); };
    wrap(window, 'RTCPeerConnection', 'rtc'); wrap(window, 'WebSocket', 'ws'); wrap(window, 'WebTransport', 'ws'); wrap(window, 'MediaRecorder', 'rec'); const sb = navigator.sendBeacon.bind(navigator); navigator.sendBeacon = (...a) => { n.beacon++; return sb(...a); };
    const md = navigator.mediaDevices, gu = md.getUserMedia.bind(md); md.getUserMedia = (...a) => { n.cam++; return gu(...a); }; });
  const p = await c.newPage(); p.on('websocket', () => ws++); await p.goto(base + g + '/index.html');
  if (g === 'grabnight') {   // the first page and a round by touch must not ask for a camera; only PLAY WITH CAMERA may
    const asks = () => p.evaluate(() => window.__n.cam); await p.waitForFunction(() => window.__gn?.mode === 'card', null, { timeout: 60000 }); await sleep(3000); const first = await asks(); await p.locator('#touch').tap(); await p.waitForFunction(() => window.__gn.mode === 'play' && window.__gn.G.t > 2, null, { timeout: 30000 }); const round = await asks();
    await p.evaluate(() => window.__gn.home()); await sleep(500); ok(first === 0 && round === 0 && await asks() === 0, t + 'asks for no camera on its first page, in a round by touch, or back on the first page', `${first} ${round}`); }
  const btn = p.locator(g === 'air-hockey' ? '#mc' : '#cam'); await btn.waitFor({ timeout: 60000 }); await sleep(1500); await btn.tap(); await sleep(400); await p.locator('#cs-go').tap();
  await p.waitForFunction(() => window.__setup.step === 'place', null, { timeout: 60000 }); await p.locator('#cs-go').tap();
  const seen = await p.waitForFunction(() => window.__setup.hub.poll(performance.now()).some(Boolean), null, { timeout: 40000 }).then(() => true, () => false); await sleep(5000);
  const f1 = await p.evaluate(() => window.__setup.hub.frames);
  // the move test needs a moving person: start the round with the pose that was found
  await p.evaluate(async () => { const { lockFrom } = await import('../gameui/camsetup.js'), s = window.__setup, ps = s.hub.poll(performance.now()); const h = s.hub; s.close(); s.o.onReady(h, lockFrom([ps.find(Boolean)], 1)); });
  await sleep(12000); const v = await p.evaluate(() => ({ n: window.__n, f: window.__setup.hub.frames, on: window.__setup.o && document.querySelector('#cs').hidden, keys: Object.entries({ ...localStorage }).map(([k, x]) => k + ':' + x.length) }));
  ok(seen && f1 > 20 && v.f > f1 + 20 && v.on, t + 'the camera sees a person in setup and in play', `${f1} then ${v.f} pictures`);
  const out = req.filter((r) => !['GET', 'HEAD'].includes(r.m) || r.n || r.u.length > 400 && !r.u.startsWith('data:') || !MAY.some((k) => r.u.startsWith(k)));
  ok(!out.length, t + `${req.length} requests, none carries anything out`, JSON.stringify(out.slice(0, 5)).slice(0, 500));
  ok(!ws && !v.n.ws && !v.n.rtc && !v.n.beacon && !v.n.rec, t + 'no socket, call, beacon or recording', JSON.stringify(v.n)); ok(!v.keys.some((k) => +k.split(':').pop() > 400), t + 'nothing big is stored', v.keys.join(' '));
  if (g === 'rimriot') { await p.evaluate(() => fetch('/x', { method: 'POST', body: 'test' }).catch(() => {})); await sleep(300); ok(req.some((r) => r.m === 'POST' && r.n === 4), 'check of the check: a sent body is noticed'); }
  await c.close(); }
await b.close(); srv.close(); process.exit(bad ? 1 : 0);
