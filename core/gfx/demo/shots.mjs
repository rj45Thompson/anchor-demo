// stills and frame times of core/gfx in installed Chrome: node core/gfx/demo/shots.mjs <out dir> [stills|times|check] [filter]   (PLAYWRIGHT = path of playwright-core/index.mjs)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright-core'), ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..'), [out = '.', what = 'stills', only = ''] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0); await new Promise((r) => srv.once('listening', r));
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu', '--ignore-gpu-blocklist'] }), rows = []; let bad = 0;
const FX = ['street', 'beams', 'hangar', 'beach', 'pool', 'sea', 'upscale'], PC = { width: 1920, height: 1080, dpr: 1 }, PHONE = { width: 844, height: 390, dpr: 2 }, jobs = [];
if (what === 'stills') for (const f of FX) { for (const gl of [0, 1]) jobs.push([f, { on: 1, gl, t: 6 }, PC]); jobs.push([f, { on: 0, gl: 0, t: 6 }, PC], [f, { on: 1, gl: 0, t: 6 }, PHONE]); }
else if (what === 'check') for (const f of FX) { for (const gl of [0, 1]) jobs.push([f, { on: 1, gl, t: 6, three: '0.182.0' }, PC]); if (['hangar', 'beach'].includes(f)) for (const gl of [0, 1]) jobs.push([f, { on: 1, gl, t: 6, log: 1 }, PC]); }
else for (const f of FX) for (const size of [PC, PHONE]) for (const gl of [0, 1]) for (const v of f === 'upscale' ? [{ on: 0, scale: 1 }, { on: 1, scale: 0.67 }, { on: 1, scale: 0.5 }] : f === 'street' ? [{ on: 0 }, { on: 1 }, { on: 1, mirror: 0.33, every: 2, drops: 0.4 }, { on: 1, mirror: 0, drops: 0.4 }] : [{ on: 0 }, { on: 1 }]) jobs.push([f, { ...v, gl }, size]);
if (process.env.EXTRA) { jobs.length = 0; for (const e of process.env.EXTRA.split(' ')) { const o = Object.fromEntries(new URLSearchParams(e)), f = o.fx; delete o.fx; const ph = o.phone; delete o.phone; jobs.push([f, { t: 6, ...o }, ph ? PHONE : PC]); } }   // EXTRA="fx=street&gl=1 fx=pool&phone=1": just these
for (const [f, o, s] of jobs) {
  const name = [f, ...Object.entries(o).map(([k, v]) => k + v), s.width].join('_'); if (only && !new RegExp(only).test(name)) continue;
  const c = await b.newContext({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: s.dpr }), p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errs.push(m.text()); });
  try {
    await p.goto(`http://localhost:${srv.address().port}/core/gfx/demo/index.html?` + new URLSearchParams({ fx: f, shot: 1, ...o })); await p.waitForFunction(() => window.gfxReady, null, { timeout: 60000 }); await p.waitForTimeout(what === 'times' ? 1200 : 400);
    if (what === 'times') { const m = await p.evaluate(() => gfx.measure()); rows.push({ name, backend: await p.evaluate(() => gfx.backend), ...m }); await p.evaluate(() => gfx.dispose()); console.log(JSON.stringify(rows.at(-1))); } else { await p.screenshot({ path: path.join(out, name + '.png') }); console.log(name, await p.evaluate(() => gfx.backend + ' r' + gfx.three)); }
  } catch (e) { errs.push('FAILED ' + e.message.split('\n')[0]); }
  if (errs.length) { bad++; console.log('  ! ' + name + ' ' + [...new Set(errs)].slice(0, 4).join('\n    ').slice(0, 1500)); } await c.close();
}
if (rows.length) fs.writeFileSync(path.join(out, process.env.EXTRA ? 'times-extra.json' : 'times.json'), JSON.stringify(rows, null, 1)); await b.close(); srv.close(); console.log(bad ? bad + ' with messages' : 'no messages'); process.exit(bad ? 1 : 0);
