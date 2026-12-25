// A film strip of one knock-off, for looking at the feel. Needs a browser turn. Env PW, CHROME. node kitgames/sumo/strip.mjs out.png [seed]
import { createRequire } from 'node:module'; import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { join, extname, dirname } from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire(pathToFileURL(join(process.env.PW, 'x.js')).href); const { chromium } = require('playwright-core');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), T = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml' };
const srv = createServer(async (q, r) => { try { const p = join(ROOT, decodeURIComponent(q.url.split('?')[0])), b = await readFile(p); r.writeHead(200, { 'content-type': T[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
const br = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true }), frames = [];
try {
  const pg = await br.newPage({ viewport: { width: 700, height: 700 } }); await pg.goto(`http://127.0.0.1:${srv.address().port}/kitgames/sumo/index.html?short=1&seed=${process.argv[3] || 4}&players=1&cpu=2`);
  await pg.waitForFunction(() => window.__kit?.phase === 'play'); const raf = () => pg.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const alive = () => pg.evaluate(() => window.__kit.state.blobs.filter((b) => b.alive).length);
  let a0 = await alive(), shots = 0, after = 0;
  for (let i = 0; i < 3000 && shots < 8; i++) { await pg.evaluate(() => window.__kit.tick(2)); const a = await alive();
    if (a < a0) after = 1; const near = await pg.evaluate(() => window.__kit.state.events.length === 0 && window.__kit.state.blobs.some((b) => b.alive && Math.hypot(b.x, b.y) > window.__kit.state.R - 1.8));
    if (after || near) { await raf(); frames.push((await pg.screenshot({ type: 'jpeg', quality: 70 })).toString('base64')); shots++; if (after) after++; } if (after > 5) break; }
  const sp = await br.newPage({ viewport: { width: 350 * 4, height: 350 * 2 } }); await sp.setContent('<body style="margin:0;display:flex;flex-wrap:wrap;background:#000">' + frames.map((f) => `<img style="width:350px;height:350px" src="data:image/jpeg;base64,${f}">`).join('') + '</body>');
  await sp.screenshot({ path: process.argv[2] || 'strip.png' }); console.log('frames', frames.length);
} finally { await br.close(); srv.close(); }
