// Minebot B147: live WebGL buffers (created minus deleted) must stay flat in play. Old code: 732 at 21 s, 1972 at 81 s (about +1,270 a minute); fixed: 348 flat for 400 s.
// node minebot/tests/gl_leak.browser.mjs <repo dir> <seconds>   (inside a browser turn; the last list shows who made the buffers still alive)
// usage: node glleak.mjs <dir> <seconds>   counts WebGL buffers created minus deleted in minebot, and the stacks of the creators
import {startServe} from '../../kit/serve.mjs';
const {chromium} = await import('file:///D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core/index.mjs');
const [dir, secs = '70'] = process.argv.slice(2), srv = await startServe({dir, minutes: 12}), base = srv.url.replace(/\/$/, '');
const b = await chromium.launch({executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio']});
const p = await (await b.newContext({viewport: {width: 844, height: 390}, hasTouch: true, isMobile: true})).newPage(), errs = [];
p.on('pageerror', (e) => errs.push(String(e).slice(0, 100)));
await p.addInitScript(() => { Error.stackTraceLimit = 60; const G = window.__gl = {made: 0, del: 0, live: new Map()}; for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) { if (!C) continue;
  const cb = C.prototype.createBuffer, db = C.prototype.deleteBuffer;
  C.prototype.createBuffer = function () { const o = cb.call(this); G.made++; G.live.set(o, this.canvas.width + 'x' + this.canvas.height + ' ' + (this.canvas.id||'') + ' | ' + (new Error().stack || '').split('\n').slice(2, 30).filter((s) => !/three.module/.test(s)).slice(0, 3).map((s) => s.trim().replace(/https?:\/\/[^/]+\//, '')).join(' < ')); return o; };
  C.prototype.deleteBuffer = function (o) { G.del++; G.live.delete(o); return db.call(this, o); }; } });
await p.goto(base + '/minebot/'); await p.waitForTimeout(6000);
const snap = () => p.evaluate(() => ({live: window.__gl.made - window.__gl.del}));
const marks = []; const t0 = Date.now(); let i = 0;
while ((Date.now() - t0) / 1000 < +secs) { await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /^\s*(play|start|go|run|resume|again|continue)/i.test(x.textContent) && x.offsetParent); if (b) b.click(); }).catch(() => {}); await p.waitForTimeout(2500); if (++i % 16 === 0) marks.push([Math.round((Date.now() - t0) / 1000), (await snap()).live]); }
marks.push([Math.round((Date.now() - t0) / 1000), (await snap()).live]);
const top = await p.evaluate(() => { const m = new Map(); for (const s of window.__gl.live.values()) m.set(s, (m.get(s) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]).slice(0, 4); });
console.log(JSON.stringify({marks, errs, top}, null, 1)); await b.close(); await srv.stop();
