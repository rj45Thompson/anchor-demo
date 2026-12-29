// Browser: a first visit on a phone, then everyday words typed on the real page are accepted. usage: node words_everyday_page.mjs <playwright-core index.mjs url> <repo root>
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const [pw, root] = process.argv.slice(2); const { chromium } = await import(pw);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); try { const d = fs.statSync(f).isDirectory() ? path.join(f, 'index.html') : f; r.writeHead(200, { 'content-type': types[path.extname(d)] || 'application/octet-stream' }); r.end(fs.readFileSync(d)); } catch { r.writeHead(404); r.end(); } });
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); const port = srv.address().port;
const b = await chromium.launch({ channel: 'chrome', args: ['--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true })).newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); let bad = 0; const ck = (o, m) => { console.log((o ? 'ok   ' : 'FAIL ') + m); if (!o) bad++; };
const t0 = Date.now(); await p.goto(`http://127.0.0.1:${port}/puzzle/words/index.html`); await p.evaluate(() => localStorage.clear()); await p.reload();
await p.click('#menu button.big'); await p.waitForFunction(() => window.__word && __word.G, null, { timeout: 30000 }); ck(true, 'first visit: PLAY reaches a board in ' + (Date.now() - t0) + ' ms (cold, local server)');
const size = await p.evaluate(async () => (await (await fetch('wordlist.json')).json()).valid.length); ck(size > 50000, 'the page fetches the grown list: ' + size + ' accepted words');
await p.evaluate(() => { __word.cfg.ai = 0; });
const want = ['ate', 'more', 'the', 'and', 'her', 'his', 'was', 'are', 'for', 'one', 'cats', 'tree', 'went']; const got = {};
for (let n = 1; n <= 80 && Object.keys(got).length < want.length; n++) {
  await p.evaluate((n) => { __word.cfg.ai = 0; __word.level = n; __word.start(); }, n); await p.waitForTimeout(500);
  const L = await p.evaluate(() => ({ s: __word.G.lv.letters.join('').toLowerCase(), common: __word.G.lv.words.map((w) => w.w) }));
  for (const w of want) { if (got[w]) continue; const c = {}; for (const ch of L.s) c[ch] = (c[ch] || 0) + 1; if (![...w].every((ch) => c[ch]-- > 0)) continue; if (L.common.includes(w)) continue;
    const before = await p.evaluate((w) => (__word.G.bonusFound[w] !== undefined || __word.G.found[w] !== undefined), w); await p.keyboard.type(w); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
    const after = await p.evaluate((w) => (__word.G.bonusFound[w] !== undefined || __word.G.found[w] !== undefined), w); got[w] = { level: n, ok: !before && after }; }
}
for (const w of want) { if (!got[w]) { console.log('skip "' + w.toUpperCase() + '": no level 1-80 could lay it'); continue; } ck(got[w].ok, `"${w.toUpperCase()}" typed on a real board (level ${got[w].level}) is accepted`); }
ck(['ate', 'more'].every((w) => got[w] && got[w].ok), 'ATE and MORE both laid and accepted');
await p.evaluate(() => { __word.level = 1; __word.start(); }); await p.waitForTimeout(300); await p.keyboard.type('qzxqz'); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
ck(await p.evaluate(() => Object.keys(__word.G.bonusFound).length === 0 && Object.keys(__word.G.found).length === 0), 'a nonsense string typed on the page is still refused');
ck(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
await b.close(); srv.close(); process.exit(bad ? 1 : 0);
