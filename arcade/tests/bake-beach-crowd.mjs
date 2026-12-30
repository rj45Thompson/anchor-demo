// Run again (after the stands or the crowd change) with: node C:/Users/r_jay/.claude/games-polish/turn.mjs run browser <session> "bake beach crowd" 5 -- node arcade/tests/bake-beach-crowd.mjs   (writes arcade/ui/beach-crowd.webp and prints the quad numbers for terrace.js CROWD_PIC)
import { serve } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import { globSync } from 'node:fs'; import fs from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = ROOT + '/arcade/ui/beach-crowd.webp';
const srv = await serve([['/', ROOT + '/']]), base = `http://127.0.0.1:${srv.address().port}`;
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
const p = await (await b.newContext({ viewport: { width: 1024, height: 768 } })).newPage(); p.on('console', (m) => /error/i.test(m.type()) && console.log('page:', m.text()));
await p.route('**/__bake.html', (r) => r.fulfill({ contentType: 'text/html', body: `<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.175.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.175.0/examples/jsm/"}}</script><canvas id=c></canvas>` }));
await p.goto(base + '/__bake.html');
const res = await p.evaluate(async (budget) => {
  const T = await import('three'), { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'), { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js'), { dressBeach } = await import('/party/dressbeach.js');
  const gl = new GLTFLoader(); gl.setMeshoptDecoder(MeshoptDecoder); const files = new Map(), loadOnce = (u) => { if (!files.has(u)) files.set(u, gl.loadAsync(u)); return files.get(u); };
  const r = new T.WebGLRenderer({ canvas: document.getElementById('c'), antialias: false, alpha: true }), live = new T.Group(), ticks = [];
  // the same stands as terrace.js built them: the party's block without its own floor, sea and sign
  const beach = await dressBeach({ T, live: (fn) => ticks.push(fn), add: (o) => { o.position.set(57.5, 0.9, -7.2); live.add(o); }, load: loadOnce, light: false });
  // only the stands, their boards, the people and the flags: a palm or parasol in the picture hung in the air on the terrace (12-30)
  for (const o of [...beach.group.children]) { let bench = false; o.traverse((k) => { if (k.position && Math.abs(k.position.z + 6.15) < 0.01 && k.position.x > -9 && k.position.x < 9) bench = true; }); const pr = o.geometry && o.geometry.parameters || {};
    const people = o.isInstancedMesh && (o.geometry.getAttribute('aHue') || (o.geometry.type === 'BufferGeometry' && o.count > 20)), board = o.geometry && o.geometry.type === 'PlaneGeometry' && pr.width === 4.2, flags = o.isInstancedMesh && !people && o.position.lengthSq() === 0 && !(o.geometry.type === 'BoxGeometry' && o.count === 42);
    if (!(bench || people || board || flags)) beach.group.remove(o); }
  beach.cheer(1e6); ticks.forEach((f) => f(2, 0.03)); live.updateWorldMatrix(true, true);
  // the picture exactly as terrace.js baked it: orthographic, from the south, nearly level, hemisphere + one sun, clear alpha 0, 2048 wide
  const tmp = new T.Scene(), dl = new T.DirectionalLight(0xffffff, 1.6); dl.position.set(20, 40, 60); tmp.add(new T.HemisphereLight(0xffffff, 0xd8c8a0, 2.6), dl); tmp.add(live); live.updateMatrixWorld(true);
  const ANG = 0.1;   // the height a player on the terrace looks from: from 0.5 rad above, the picture stood in the sky
  const box = new T.Box3().setFromObject(beach.group), ctr = box.getCenter(new T.Vector3()), dir = new T.Vector3(0, Math.sin(ANG), Math.cos(ANG)), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
  cam.position.copy(ctr).addScaledVector(dir, 120); cam.lookAt(ctr); cam.updateMatrixWorld(true);
  const inv = cam.matrixWorldInverse, lo = new T.Vector3(1e9, 1e9, 1e9), hi = new T.Vector3(-1e9, -1e9, -1e9), q = new T.Vector3();
  for (let i = 0; i < 8; i++) { q.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(inv); lo.min(q); hi.max(q); }
  const w = hi.x - lo.x, h = hi.y - lo.y; cam.left = lo.x; cam.right = hi.x; cam.top = hi.y; cam.bottom = lo.y; cam.updateProjectionMatrix();
  const W = 2048, H = Math.max(64, Math.round(W * h / w)), rt = new T.WebGLRenderTarget(W, H, { samples: 4, type: T.FloatType });
  r.setClearColor(0x000000, 0); r.setRenderTarget(rt); r.clear(); r.render(tmp, cam);
  const f = new Float32Array(W * H * 4); await r.readRenderTargetPixelsAsync(rt, 0, 0, W, H, f);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), id = g.createImageData(W, H), enc = (v) => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = ((H - 1 - y) * W + x) * 4, d = (y * W + x) * 4; id.data[d] = enc(Math.min(1, f[s])); id.data[d + 1] = enc(Math.min(1, f[s + 1])); id.data[d + 2] = enc(Math.min(1, f[s + 2])); id.data[d + 3] = Math.round(255 * Math.min(1, f[s + 3])); }
  g.putImageData(id, 0, 0);
  let qa = 0.9, url; do { url = cv.toDataURL('image/webp', qa); qa -= 0.05; } while (url.length * 0.75 > budget && qa > 0.2);
  const mid = new T.Vector3((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, (lo.z + hi.z) / 2).applyMatrix4(cam.matrixWorld);
  return { url, W, H, w, h, pos: mid.toArray(), quat: cam.quaternion.toArray(), q: qa };
}, 140 * 1024);
fs.writeFileSync(OUT, Buffer.from(res.url.split(',')[1], 'base64'));
console.log('webp', fs.statSync(OUT).size, 'bytes', res.W + 'x' + res.H, 'q', res.q.toFixed(2)); console.log('CROWD_PIC', JSON.stringify({ w: res.w, h: res.h, pos: res.pos, quat: res.quat }));
await b.close(); srv.close(); process.exit(0);
