// Films a fake player for tests/camera.browser.mjs: a rigged character from this repository (houseofcars) aiming,
// flicking a hand up to fire, then dropping it to reload, rendered headless and saved as an MJPEG that Chrome can use as its camera.
//   node severance/tools/make-person.mjs <out.mjpeg> [preview folder]
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { dirname, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || (require('node:fs').globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] || 'playwright-core'));
const out = process.argv[2], preview = process.argv[3];
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PAGE = `<!doctype html><script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.175.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.175.0/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(__W__, __H__); document.body.append(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9aa39a);
scene.add(new THREE.HemisphereLight(0xffffff, 0x555555, 2.4));
const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(1, 2, 3); scene.add(d);
const gltf = await new GLTFLoader().loadAsync('/houseofcars/data/meshes/fight/buyer.glb');
const m = gltf.scene; scene.add(m);
const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3());
m.scale.multiplyScalar(1.75 / size.y);
m.updateMatrixWorld(true);
const b2 = new THREE.Box3().setFromObject(m); m.position.y -= b2.min.y;
const bones = {}; m.traverse((o) => { if (o.isBone) bones[o.name.replace(/^mixamorig:?/, '')] = o; if (o.isSkinnedMesh) o.frustumCulled = false; });
m.updateMatrixWorld(true);
const rest = {}; for (const k in bones) rest[k] = bones[k].quaternion.clone();
const cam = new THREE.PerspectiveCamera(__W__ < __H__ ? 56 : 42, __W__ / __H__, 0.1, 20); cam.position.set(0, 1.35, __W__ < __H__ ? 4.1 : 3.7); cam.lookAt(0, 1.22, 0);
// point a bone's child direction along a world vector
function aim(name, child, dir) {
  const b = bones[name], c = bones[child];
  b.quaternion.copy(rest[name]); m.updateMatrixWorld(true);
  const p0 = b.getWorldPosition(new THREE.Vector3()), p1 = c.getWorldPosition(new THREE.Vector3());
  const cur = p1.sub(p0).normalize(), q = new THREE.Quaternion().setFromUnitVectors(cur, new THREE.Vector3(...dir).normalize());
  const pw = b.parent.getWorldQuaternion(new THREE.Quaternion());
  const bw = b.getWorldQuaternion(new THREE.Quaternion());
  b.quaternion.copy(pw.invert().multiply(q.multiply(bw)));
  m.updateMatrixWorld(true);
}
const dir = (a) => [Math.cos(a), Math.sin(a), 0.12];
window.pose = (L, R, LF, RF) => {
  aim('LeftArm', 'LeftForeArm', dir(L)); aim('LeftForeArm', 'LeftHand', dir(LF));
  aim('RightArm', 'RightForeArm', dir(R)); aim('RightForeArm', 'RightHand', dir(RF));
  r.render(scene, cam);
  return r.domElement.toDataURL('image/jpeg', 0.82);
};
window.names = Object.keys(bones);
window.ready = true;
</script>`;
const vw = process.env.W || 640, vh = process.env.H || 480;
const server = createServer(async (req, res) => {
  if (req.url === '/') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(PAGE.replaceAll('__W__', vw).replaceAll('__H__', vh)); }
  try { const b = await readFile(join(root, decodeURIComponent(req.url))); res.writeHead(200, { 'content-type': extname(req.url) === '.glb' ? 'model/gltf-binary' : 'application/octet-stream' }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage();
  page.on('console', (m) => console.log('page:', m.text()));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction('window.ready', null, { timeout: 60000 });
  const D = Math.PI / 180, fps = 30, frames = [];
  const smooth = (u) => u * u * (3 - 2 * u);
  // angles in the picture plane: 0 = picture right, 90 = up. The player's right arm is on the picture's left.
  // [left upper arm, right upper arm, left forearm, right forearm]
  const at = (t) => {
    let R, F;
    if (t < 10) { R = 200 + 32 * Math.sin(t * 1.25); F = R - 10; }                        // aiming about, slowly
    else if (t < 19) {                                                                     // a flick up every two seconds
      const s = (t - 10) % 2;
      const k = s < 0.9 ? 0 : s < 1.07 ? smooth((s - 0.9) / 0.17) : s < 1.35 ? 1 : 1 - smooth((s - 1.35) / 0.65);
      R = 205; F = 205 - 95 * k;
    } else if (t < 23) { R = 258; F = 264; }                                               // at the side: reload
    else { R = 200; F = 190; }
    return [-78, R, -82, F];
  };
  const dur = +(process.env.SECONDS || 20);
  for (let i = 0; i < dur * fps; i++) {
    if (preview && !(i === 30 || i === 150 || i === 333 || i === 630)) continue;
    const a = at(i / fps).map((v) => v * D);
    const url = await page.evaluate((a) => window.pose(a[0], a[1], a[2], a[3]), a);
    const buf = Buffer.from(url.split(',')[1], 'base64');
    if (preview) writeFileSync(join(preview, 'person-' + i + '.jpg'), buf); else frames.push(buf);
  }
  if (!preview) { writeFileSync(out, Buffer.concat(frames)); console.log('wrote', out, frames.length, 'frames'); }
} finally { await browser.close(); server.close(); }
