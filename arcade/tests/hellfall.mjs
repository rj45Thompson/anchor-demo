// HELLFALL, Petr Klika's guest cabinet: it stands in the hall, PLAY opens the card, the card fits, BACK and Escape close it, PLAY opens Petr's site in a new tab.
// node arcade/tests/hellfall.mjs   (PW: playwright-core's index.mjs, OUT: where the stills go, PORT)   The site itself is never called: the test answers for it.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const PW = process.env.PW || 'playwright-core', { chromium } = await import(PW);
const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = process.env.OUT || ROOT + '/arcade/tests/out', PORT = +(process.env.PORT || 8941); fs.mkdirSync(OUT, { recursive: true });
const MIME = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png', wasm: 'application/wasm' };
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT)) { r.writeHead(403).end(); return; } if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f += '/index.html'; if (!fs.existsSync(f)) { r.writeHead(404).end(); return; } r.writeHead(200, { 'content-type': MIME[f.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise((go) => srv.listen(PORT, '127.0.0.1', go));
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--mute-audio'] });
let bad = 0; const ok = (c, m, x = '') => { console.log((c ? 'ok   ' : 'FAIL ') + m, x); if (!c) bad++; };
for (const [nm, w, h, touch] of [['upright', 390, 780, true], ['sideways', 844, 390, true], ['pc', 1280, 720, false]]) {
  const cx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch }), errs = [], asked = [];
  await cx.route(/hellfall\.online/, (r) => { asked.push({ url: r.request().url(), ref: r.request().headers().referer || '' }); r.fulfill({ contentType: 'text/html', body: '<title>stub</title><script>document.title = String(window.opener)</script>' }); });
  const p = await cx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`http://127.0.0.1:${PORT}/arcade/?offline&at=hellfall`);
  const f = async () => { for (const x of p.frames()) if (await x.evaluate(() => !!window.__arcade?.near).catch(() => false)) return x; return null; };
  let a = null; for (let i = 0; i < 120 && !a; i++) { a = await f(); if (!a) await p.waitForTimeout(500); }
  if (!a) { ok(false, nm + ': the hall opens'); await cx.close(); continue; }
  await p.waitForTimeout(5000);
  ok(await a.evaluate(() => __arcade.near) === 'hellfall', nm + ': stands at HELLFALL');
  ok(/HELLFALL/.test(await a.textContent('#hubAct')) && /by Petr Klika/.test(await a.textContent('#hubAct')), nm + ': the prompt names the game and the maker', await a.textContent('#hubAct'));
  await p.screenshot({ path: `${OUT}/hall-${nm}.png` });
  const open = async () => { if (touch) await a.tap('#hubAct'); else await p.keyboard.press('KeyE'); await p.waitForTimeout(900); }, shown = () => a.evaluate(() => { const c = document.querySelector('#guestCard'); return !!c && !c.hidden; });
  await open(); ok(await shown(), nm + ': PLAY opens the card');
  const t = await a.evaluate(() => document.querySelector('#guestCard .pctx').innerText.replace(/\s+/g, ' '));
  ok(/HELLFALL A game by Petr Klika\. It opens on Petr's own site\./.test(t) && /older players/.test(t) && /Needs a computer with a keyboard and mouse/.test(t), nm + ': the card says whose it is, where it opens and who it is for', t);
  ok(await a.evaluate(() => { const im = document.querySelector('#guestCard img'); return im.complete && im.naturalWidth > 0 && [...document.querySelectorAll('#guestCard :is(img,h2,p,a,button)')].every((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }) && [...document.querySelectorAll('#guestCard .pcb')].every((e) => e.getBoundingClientRect().height >= 44); }), nm + ': picture loaded, all of it on the screen, buttons at least 44 high');
  await p.screenshot({ path: `${OUT}/card-${nm}.png` });
  if (touch) await a.tap('#guestCard button'); else await p.keyboard.press('Escape');
  await p.waitForTimeout(300); ok(!await shown() && !asked.length, nm + ': ' + (touch ? 'BACK' : 'Escape') + ' closes it, the site was not called');
  await open(); const [tab] = await Promise.all([cx.waitForEvent('page', { timeout: 10000 }), touch ? a.tap('#guestGo') : a.click('#guestGo')]); await tab.waitForLoadState();
  ok(tab.url() === 'https://hellfall.online/' && await tab.title() === 'null', nm + ': PLAY opens the site in a new tab with no opener', tab.url());
  ok(asked.length === 1 && asked[0].url === 'https://hellfall.online/' && !asked[0].ref, nm + ': one plain request, no referrer, nothing added');
  await p.bringToFront(); await p.waitForTimeout(300); ok(!await shown() && /\/arcade\//.test(p.url()), nm + ': the hall is still there behind it');
  ok(!errs.length, nm + ': no page errors', errs.slice(0, 3).join(' | ')); await cx.close();
}
{ const p = await b.newPage(); let out = 0; await p.route(/hellfall\.online/, (r) => { out++; r.abort(); }); await p.goto(`http://127.0.0.1:${PORT}/arcade/play.html?g=hellfall`); let at = null; for (let i = 0; i < 90 && !at; i++) { await p.waitForTimeout(500); for (const x of p.frames()) at ||= await x.evaluate(() => window.__arcade?.near).catch(() => null); } ok(at === 'hellfall' && !out, 'a direct play link lands in the hall at the cabinet, and never opens the site by itself', at); }
await b.close(); srv.close(); console.log(bad ? `FAIL hellfall (${bad})` : 'ok   hellfall: all checks'); process.exit(bad ? 1 : 0);
