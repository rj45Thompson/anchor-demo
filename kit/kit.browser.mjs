// Browser smoke for the kit. Needs a BROWSER TURN (games-polish/GPU_TURNS.md). Env: PW = folder with node_modules/playwright-core, CHROME = chrome.exe
//   node kit/kit.browser.mjs [path-to-game-page, default kit/demo/index.html]
import { createRequire } from 'node:module'; import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { join, extname, dirname } from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import assert from 'node:assert/strict';
const require = createRequire(process.env.PW ? pathToFileURL(join(process.env.PW, 'x.js')).href : import.meta.url); const { chromium } = require('playwright-core');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), page0 = process.argv[2] || 'kit/demo/index.html';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json' };
const srv = createServer(async (q, r) => { try { const p = join(ROOT, decodeURIComponent(q.url.split('?')[0])), b = await readFile(p); r.writeHead(200, { 'content-type': T[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
const base = `http://127.0.0.1:${srv.address().port}/`, errs = [];
const br = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
try {
  const pg = await br.newPage({ viewport: { width: 900, height: 600 } }); pg.on('pageerror', (e) => errs.push(String(e))); pg.on('console', (m) => m.type() === 'error' && !/favicon/.test(m.text() + (m.location().url||'')) && errs.push(m.text() + ' ' + (m.location().url||'')));
  await pg.goto(base + page0 + '?short=1&seed=3'); await pg.waitForFunction(() => window.__kit, null, { timeout: 5000 });
  assert.ok(['count', 'play'].includes(await pg.evaluate(() => window.__kit.phase)), 'short=1 skips the menu');
  await pg.waitForFunction(() => window.__kit.phase === 'play', null, { timeout: 5000 }); // count-in skipped for short
  await pg.evaluate(() => window.__kit.tick(60 * 60)); assert.equal(await pg.evaluate(() => window.__kit.phase), 'results', 'match ends in results');
  await pg.waitForSelector('.kit-btns .kit-btn', { timeout: 5000 }); assert.ok(await pg.locator('.kit-btns .kit-btn').count() >= 2, 'result buttons are shown (PLAY AGAIN, or the ladder\'s NEXT / REMATCH)');
  const s0 = await pg.evaluate(() => window.__kit.seed()); await pg.locator('.kit-btns .kit-btn').first().click(); await pg.waitForFunction(() => window.__kit.phase === 'play' || window.__kit.phase === 'count');
  assert.notEqual(await pg.evaluate(() => window.__kit.seed()), s0, 'rematch uses a new seed');
  await pg.evaluate(() => window.__kit.pause()); assert.ok(await pg.locator('text=PAUSED').count(), 'pause panel'); await pg.click('text=RESUME');
  await pg.screenshot({ path: process.env.SHOT || undefined });
  assert.deepEqual(errs, [], 'no console errors: ' + errs.join(' | '));
  console.log('kit browser ok', page0);
} finally { await br.close(); srv.close(); }
