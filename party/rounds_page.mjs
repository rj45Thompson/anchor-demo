// Browser: a party of several rounds keeps its pictures. Each finished round gives back what it built (stage.clear -> freeTree) but never the shared models and world pictures. REV=<git rev> serves party/stage.js and party/world.js from that rev (the old, leaking code). usage: node party/rounds_page.mjs <playwright-core index.mjs url> <repo root> <outdir> [rounds=3]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { execSync } from 'node:child_process';
const [pw, root, OUT, N = '3'] = process.argv.slice(2); const { chromium } = await import(pw); fs.mkdirSync(OUT, { recursive: true });
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.css': 'text/css', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); try { if (process.env.REV && (u === '/party/stage.js' || u === '/party/world.js')) { r.writeHead(200, { 'content-type': 'text/javascript' }); return r.end(execSync('git show ' + process.env.REV + ':party/' + u.split('/').pop(), { cwd: root, maxBuffer: 1 << 26 })); } const f = path.join(root, u); const d = fs.statSync(f).isDirectory() ? path.join(f, 'index.html') : f; r.writeHead(200, { 'content-type': T[path.extname(d)] || 'application/octet-stream' }); r.end(fs.readFileSync(d)); } catch { r.writeHead(404); r.end(); } });
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const b = await chromium.launch({ channel: 'chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true })).newPage(); const errs = [], warns = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) warns.push(m.text().slice(0, 160)); });
let bad = 0; const ck = (o, m) => { console.log((o ? 'ok   ' : 'FAIL ') + m); if (!o) bad++; };
await p.goto(`http://127.0.0.1:${srv.address().port}/party/?results=1&cpu=1`); await p.waitForFunction(() => window.__party && __party.S && __party.mode, null, { timeout: 120000 }); await p.waitForTimeout(3000);
await p.evaluate(() => __party.start(1)); const rows = []; let round = 0, last = ''; const t0 = Date.now();
while (round < +N && Date.now() - t0 < 4 * 60000) {
  const st = await p.evaluate(() => ({ mode: __party.mode, id: __party.core?.id || __party.S?.mod?.id || '', mem: { ...__party.S.r.info.memory }, calls: __party.S.r.info.render.calls }));
  if (st.mode !== last) console.log('  mode', st.mode, st.id, Math.round((Date.now() - t0) / 1000) + ' s');
  if (st.mode === 'card') await p.evaluate(() => __party.skip());
  if (st.mode === 'play' && last !== 'play') { round++; await p.waitForTimeout(1500); const m = await p.evaluate(() => ({ ...__party.S.r.info.memory, calls: __party.S.r.info.render.calls })); await p.screenshot({ path: `${OUT}/round${round}.png` }); rows.push(m); console.log(`round ${round} playing: geometries ${m.geometries}, textures ${m.textures}, draw calls ${m.calls}`); }
  last = st.mode; await p.waitForTimeout(400);
}
ck(rows.length >= +N, `${rows.length} rounds reached play`);
ck(rows.every((r) => r.calls > 5), 'every round draws a real scene (draw calls ' + rows.map((r) => r.calls).join(', ') + ')');
if (rows.length >= 3) ck(rows.every((r, i) => r.textures <= rows[0].textures + 14 * i), `pictures in memory grow by at most 14 a round (textures ${rows.map((r) => r.textures).join(', ')}; geometries ${rows.map((r) => r.geometries).join(', ')} are printed only: every new game brings its own models). Old stage code gave textures 53, 88, 105`);
const tex = warns.filter((w) => /texture|dispose|disposed|image/i.test(w) && !/GL Driver Message/.test(w)); ck(!errs.length && !tex.length, `no page errors, no texture/dispose warnings (${errs.length} errors, ${tex.length} warnings ${tex.slice(0, 2).join(' | ')})`);
await b.close(); srv.close(); process.exit(bad ? 1 : 0);
