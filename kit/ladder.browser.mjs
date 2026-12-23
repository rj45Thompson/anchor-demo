// Ladder in the browser: PLAY: <rival> on the menu, a win saves and offers NEXT, reload keeps it, a loss offers REMATCH. Needs a browser turn. Env PW, CHROME.
import { createRequire } from 'node:module'; import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { join, extname, dirname } from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import assert from 'node:assert/strict';
const require = createRequire(pathToFileURL(join(process.env.PW, 'x.js')).href); const { chromium } = require('playwright-core');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), T = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const srv = createServer(async (q, r) => { try { const p = join(ROOT, decodeURIComponent(q.url.split('?')[0])), b = await readFile(p); r.writeHead(200, { 'content-type': T[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
const base = `http://127.0.0.1:${srv.address().port}/kitgames/sumo/index.html`, br = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
try { const ctx = await br.newContext({ viewport: { width: 390, height: 780 } }), pg = await ctx.newPage(), errs = []; pg.on('pageerror', (e) => errs.push(String(e)));
  await pg.goto(base); await pg.waitForFunction(() => window.__kit); await pg.waitForSelector('text=PLAY: PIP'); 
  const finish = async (won) => { await pg.evaluate((won) => { const s = window.__kit.state; s.blobs.forEach((b, i) => { if (won ? i > 0 : i === 0) { b.alive = false; b.out = s.t; b.kos = 0; } }); }, won); await pg.evaluate(() => window.__kit.tick(240)); };
  await pg.click('text=PLAY: PIP'); await pg.waitForFunction(() => ['count', 'play'].includes(window.__kit.phase)); assert.equal(await pg.evaluate(() => window.__kit.state.blobs.length), 2, 'rung 1 has one rival');
  await finish(false); await pg.waitForSelector('text=REMATCH PIP'); assert.ok(await pg.locator('text=/PIP WON/').count(), 'loss line');
  await pg.click('text=REMATCH PIP'); await pg.waitForFunction(() => ['count', 'play'].includes(window.__kit.phase)); await finish(true);
  assert.equal(await pg.locator('text=NEXT: ROSIE').count(), 0, 'the win moment holds the panel back for a beat'); await pg.waitForSelector('text=NEXT: ROSIE', { timeout: 4000 });
  assert.deepEqual(await pg.evaluate(() => JSON.parse(localStorage.getItem('kit-sumo-ladder'))), { v: 1, r: 1, c: [true, false, false, false, false, false] }, 'saved');
  await pg.reload(); await pg.waitForSelector('text=PLAY: ROSIE'); assert.deepEqual(errs, [], errs.join('|')); await pg.screenshot({ path: process.env.SHOT || undefined }); console.log('ladder browser ok'); } finally { await br.close(); srv.close(); }
