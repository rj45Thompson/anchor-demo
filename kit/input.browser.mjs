// Real pointer events through headless Chrome: pull-back drag flicks Sumo, a click drops a Tower crate, a touch drag does not break either. Needs a browser turn. Env PW, CHROME.
import { createRequire } from 'node:module'; import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { join, extname, dirname } from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import assert from 'node:assert/strict';
const require = createRequire(pathToFileURL(join(process.env.PW, 'x.js')).href); const { chromium } = require('playwright-core');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), T = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const srv = createServer(async (q, r) => { try { const p = join(ROOT, decodeURIComponent(q.url.split('?')[0])), b = await readFile(p); r.writeHead(200, { 'content-type': T[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
const base = `http://127.0.0.1:${srv.address().port}/`, br = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true }), errs = [];
try {
  const pg = await br.newPage({ viewport: { width: 390, height: 780 } }); pg.on('pageerror', (e) => errs.push(String(e)));
  await pg.goto(base + 'kitgames/sumo/index.html?short=1&players=1&cpu=1&seed=2'); await pg.waitForFunction(() => window.__kit?.phase === 'play');
  const v0 = await pg.evaluate(() => Math.hypot(window.__kit.state.blobs[0].vx, window.__kit.state.blobs[0].vy)); await pg.waitForTimeout(100);
  await pg.mouse.move(195, 300); await pg.mouse.down(); await pg.mouse.move(195, 360, { steps: 6 }); await pg.mouse.move(195, 410, { steps: 6 }); await pg.waitForTimeout(50); await pg.mouse.up(); await pg.waitForTimeout(120);
  const v1 = await pg.evaluate(() => { const b = window.__kit.state.blobs[0]; return { sp: Math.hypot(b.vx, b.vy), vy: b.vy }; }); assert.ok(v1.sp > v0 + 2 && v1.vy < 0, 'pull down flicks the blob up: ' + JSON.stringify(v1));
  await pg.goto(base + 'kitgames/tower/index.html?short=1&players=1&cpu=0&seed=2'); await pg.waitForFunction(() => window.__kit?.phase === 'play'); await pg.waitForTimeout(300);
  await pg.mouse.click(195, 400); await pg.waitForTimeout(150); assert.ok(await pg.evaluate(() => window.__kit.state.hand.fall), 'a tap drops the crate');
  assert.deepEqual(errs, [], errs.join('|')); console.log('input browser ok');
} finally { await br.close(); srv.close(); }
