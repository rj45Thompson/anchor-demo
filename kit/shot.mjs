// Screenshot of a kit game after playing it with a driver. Needs a browser turn. Env PW, CHROME.
//   node kit/shot.mjs <page> <out.png> <ticks> "<js: (state)=>input or null, evaluated per step>" [w h] [query]
import { createRequire } from 'node:module'; import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { join, extname, dirname } from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire(pathToFileURL(join(process.env.PW, 'x.js')).href); const { chromium } = require('playwright-core');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), T = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const srv = createServer(async (q, r) => { try { const p = join(ROOT, decodeURIComponent(q.url.split('?')[0])), b = await readFile(p); r.writeHead(200, { 'content-type': T[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
const [page, out, ticks, driver, w = 390, h = 780, query = '?short=1&seed=3'] = process.argv.slice(2);
const br = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
try { const pg = await br.newPage({ viewport: { width: +w, height: +h } }); const errs = []; pg.on('pageerror', (e) => errs.push(String(e)));
  await pg.goto(`http://127.0.0.1:${srv.address().port}/${page}${query}`); await pg.waitForFunction(() => window.__kit); if (process.env.MENU) { await new Promise((r) => setTimeout(r, +(process.env.WAIT || 2500))); await pg.screenshot({ path: out }); console.log('menu', out); await br.close(); srv.close(); process.exit(0); } await pg.evaluate(() => { if (window.__kit.phase === 'menu') window.__kit.start(5); }); await pg.waitForFunction(() => ['count', 'play'].includes(window.__kit.phase)); await pg.evaluate(() => { window.__kit.tick(0); });
  await pg.evaluate(([n, d]) => { const f = eval(d); for (let i = 0; i < n && window.__kit.phase === 'play'; i++) window.__kit.tick(1, [f(window.__kit.state)]); }, [+ticks, driver]);
  await new Promise((r) => setTimeout(r, +(process.env.WAIT || 1500))); await pg.screenshot({ path: out }); console.log('shot', out, errs.join('|')); } finally { await br.close(); srv.close(); }
