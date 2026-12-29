// Gem Brawl: GL buffers stay flat over 5 matches in a row (B148). node puzzle/fight/tests_buffers.mjs
import { chromium } from 'file:///D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core/index.mjs';
import { createServer } from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.woff2': 'font/woff2' };
const srv = createServer((q, r) => { try { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (/[\\/]$/.test(f)) f += 'index.html'; r.setHeader('content-type', T[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f)); } catch { r.statusCode = 404; r.end(); } });
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const b = await chromium.launch({ channel: 'chrome', args: ['--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })).newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
await p.addInitScript(() => { window.__buf = 0; for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) { if (!C) continue; const cb = C.prototype.createBuffer, db = C.prototype.deleteBuffer; C.prototype.createBuffer = function () { window.__buf++;  return cb.apply(this, arguments); }; C.prototype.deleteBuffer = function (x) { if (x) window.__buf--; return db.apply(this, arguments); }; } });
await p.goto(`http://127.0.0.1:${srv.address().port}/puzzle/fight/index.html`);
const play = () => p.evaluate(() => { const x = [...document.querySelectorAll('button.big')].find((e) => e.offsetParent && /PLAY/.test(e.textContent)); if (x) x.click(); return !!x; });
await p.waitForFunction(() => [...document.querySelectorAll('button.big')].some((x) => x.offsetParent && /PLAY/.test(x.textContent)), null, { timeout: 60000 });
const n = []; for (let i = 0; i < 5; i++) { if (i) await p.evaluate(() => document.getElementById('again').click()); else await play(); await p.waitForTimeout(1500); await p.waitForFunction(() => window.__view && __view.boards().length > 1, null, { timeout: 60000 }); const n0 = await p.evaluate(() => window.__buf); for (let k = 0; k < 40; k++) { await p.keyboard.press(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space'][k % 4]); await p.waitForTimeout(250); } n.push(n0); ;  }
const grow = (Math.max(...n.slice(1)) - n[1]) / n[1]; const ok = grow <= .05 && !errs.length; console.log((ok ? 'ok   ' : 'FAIL ') + `buffers per match ${n.join(' ')} growth ${(grow * 100).toFixed(1)}% errors ${errs.length}`, errs.slice(0, 2).join(' | '));
await b.close(); srv.close(); process.exit(ok ? 0 : 1);
