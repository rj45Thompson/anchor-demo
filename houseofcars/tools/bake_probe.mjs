// Bakes the day strip's light probe (fx.js physicalSky's PMREM at 64 px a face) into data/sky_probe.bin.gz. Needs a real GPU browser.
//   PW=<folder with playwright-core> URL=http://127.0.0.1:PORT/houseofcars/index.html?drag=only node houseofcars/tools/bake_probe.mjs
// File: u32 w, u32 h, u32 size, u32 jsonLength, json {dir, gain, ground}, then w*h*4 half floats; all gzip. app.js loads it only if dir/gain/ground match the live ones.
import { createRequire } from 'module'; import fs from 'fs'; import zlib from 'zlib'; import { fileURLToPath } from 'url'; import path from 'path';
const require = createRequire(process.env.PW + '/'); const { chromium } = require('playwright-core');
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', process.env.MODE === 'night' ? 'night_probe.bin.gz' : 'sky_probe.bin.gz');
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 } })).newPage();
p.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 200)));
await p.goto(process.env.URL, { waitUntil: 'commit' });
await p.waitForFunction(() => !!(window.HOC && window.HOC.renderer && window.HOC.TRACK), null, { timeout: 120000, polling: 200 });
const NIGHT = process.env.MODE === 'night';
const r = await p.evaluate(async ([base, night]) => {
  const R = window.HOC.renderer; let t, info;
  if (night) { const THREE = await import('three/webgpu'), nt = await import(base + 'night.js'); t = nt.buildNightProbe(THREE, R, nt.NIGHT_PROBE_SIZE); info = { key: nt.NIGHT_PROBE_KEY }; }
  else {
    const fx = await import(base + 'fx.js'), ue = await import(base + 'ue_space.js');
    const L = (await (await fetch(base + 'data/track_lights.json')).json()).directional;
    const dir = ue.toThreePoint(ue.rotatorAxes(L.rotation)[0].map((v) => v * 100)), ground = window.HOC.TRACK.landscape_material.ground_col, gain = 0.32;
    t = fx.physicalSky(R, dir, gain, ground, null, 64).env; info = { dir: dir.map((v) => +v.toFixed(5)), gain, ground };
  }
  const w = t.image.width, h = t.image.height;
  await new Promise((r) => requestAnimationFrame(() => r()));
  // WebGPU copies rows in multiples of 256 bytes (32 half-float pixels): a width that is not one is read in two overlapping strips
  const d = new Uint16Array(w * h * 4);
  if (w % 32 === 0) d.set(await R.backend.copyTextureToBuffer(t, 0, 0, w, h, 0));
  else {
    const o = w - 320, A = await R.backend.copyTextureToBuffer(t, 0, 0, 320, h, 0), B = await R.backend.copyTextureToBuffer(t, o, 0, 320, h, 0);
    for (let y = 0; y < h; y++) { d.set(A.subarray(y * 1280, y * 1280 + 1280), y * w * 4); d.set(B.subarray(y * 1280 + (320 - o) * 4, y * 1280 + 1280), y * w * 4 + 320 * 4); }
  }
  const u = new Uint8Array(d.buffer); let s = '';
  for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
  return { w, h, info, b64: btoa(s) };
}, [new URL('.', p.url()).href, NIGHT]);
const info = r.info, js = Buffer.from(JSON.stringify(info)), head = Buffer.alloc(16);
head.writeUInt32LE(r.w, 0); head.writeUInt32LE(r.h, 4); head.writeUInt32LE(64, 8); head.writeUInt32LE(js.length, 12);
const raw = Buffer.concat([head, js, Buffer.from(r.b64, 'base64')]), gz = zlib.gzipSync(raw, { level: 9 });
fs.writeFileSync(out, gz); console.log(out, r.w + 'x' + r.h, 'raw', raw.length, 'gz', gz.length, JSON.stringify(info)); await b.close();
