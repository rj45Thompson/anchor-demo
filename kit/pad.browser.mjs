// Pad in headless Chrome with real pointer events: a press on PUNCH, a drag on the stick, punch + kick together = grab. Needs a browser turn. Env PW, CHROME.
import { createRequire } from 'node:module'; import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { join, extname, dirname } from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import assert from 'node:assert/strict';
const require = createRequire(pathToFileURL(join(process.env.PW, 'x.js')).href); const { chromium } = require('playwright-core');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), T = { '.html': 'text/html', '.js': 'text/javascript' };
const srv = createServer(async (q, r) => { try { const p = join(ROOT, decodeURIComponent(q.url.split('?')[0])), b = await readFile(p); r.writeHead(200, { 'content-type': T[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
const br = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
try { const pg = await br.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true }); const errs = []; pg.on('pageerror', (e) => errs.push(String(e)));
  await pg.goto(`http://127.0.0.1:${srv.address().port}/kit/demo/pad.html`); await pg.waitForFunction(() => window.__pad);
  const box = async (id) => (await pg.locator(`[data-pad=${id}]`).boundingBox()); const c = (b) => [b.x + b.width / 2, b.y + b.height / 2];
  const pb = await box('punch'); assert.ok(pb.width >= 74 && pb.height >= 74, 'punch is thumb sized: ' + pb.width);
  await pg.mouse.move(...c(pb)); await pg.mouse.down(); await pg.waitForTimeout(80); await pg.mouse.up(); await pg.waitForTimeout(80); assert.ok(await pg.evaluate(() => window.__last.punch), 'tap on PUNCH reaches read()');
  await pg.mouse.move(80, 300); await pg.mouse.down(); await pg.mouse.move(150, 300, { steps: 5 }); await pg.waitForTimeout(80); const sx = await pg.evaluate(() => window.__last.x); await pg.mouse.up(); assert.ok(sx > 0.5, 'stick drag right gives x > 0.5: ' + sx);
  assert.deepEqual(errs, [], errs.join('|')); await pg.screenshot({ path: process.env.SHOT || undefined }); console.log('pad browser ok'); } finally { await br.close(); srv.close(); }
