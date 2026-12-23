// Phone video of a kit game without any download: the game clock is stepped at a fixed rate, one screenshot per frame, joined by ffmpeg. Needs a browser turn.
//   PW=<playwright-core folder> FFMPEG=<ffmpeg.exe> node kit/video.mjs <page> <out.mp4> <seconds> <driver.js> [query] [fps]
// driver.js: one JS expression, a function (state, seat, frame) => input|null, run in the page; it may use closed-over variables.
import { createRequire } from 'node:module'; import { createServer } from 'node:http'; import { readFile, mkdir, rm } from 'node:fs/promises'; import { join, extname, dirname } from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { execFileSync } from 'node:child_process';
const require = createRequire(pathToFileURL(join(process.env.PW, 'x.js')).href); const { chromium } = require('playwright-core');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), T = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const srv = createServer(async (q, r) => { try { const p = join(ROOT, decodeURIComponent(q.url.split('?')[0])), b = await readFile(p); r.writeHead(200, { 'content-type': T[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
const [page, out, secs = 15, driverFile, query = '?players=1&cpu=0', fps = 30] = process.argv.slice(2), dir = join(dirname(out), '_frames_' + Date.now());
await mkdir(dir, { recursive: true }); const driver = await readFile(driverFile, 'utf8');
const br = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: (process.env.GLARGS || '').split(' ').filter(Boolean) });
try { const pg = await br.newPage({ viewport: { width: +(process.env.VW || 390), height: +(process.env.VH || 780) } }); await pg.goto(`http://127.0.0.1:${srv.address().port}/${page}${query}`); await pg.waitForFunction(() => window.__kit);
  await pg.evaluate((d) => { const K = window.__kit; K.manual(); const f = eval(d); let fr = 0; K.drive = (s, seat) => f(s, seat, fr); window.__fr = () => fr++; if (K.phase === 'menu') K.start(3); }, driver);
  let end = 0; const N = Math.round(secs * fps);
  for (let i = 0; i < N; i++) { await pg.evaluate((dt) => { window.__fr(); window.__kit.advance(dt * (window.__speed || 1)); }, 1 / fps); await pg.screenshot({ path: join(dir, `f${String(i).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 88 });
    if (await pg.evaluate(() => window.__kit.phase) === 'results') { end++; if (end > fps * 3) { var last = i + 1; break; } } }
  const n = last || N; execFileSync(process.env.FFMPEG, ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', join(dir, 'f%04d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', out]); console.log('video', out, n, 'frames', (n / fps).toFixed(1) + 's');
} finally { await br.close(); srv.close(); await rm(dir, { recursive: true, force: true }); }
