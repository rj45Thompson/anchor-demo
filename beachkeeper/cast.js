// The six throwers of Beach Keeper: each a kid of Saltwater Slam in his own shirt, size and gear, so you know him by his outline before he throws. Gear is made here from blocks; no files.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import * as beach from '../volley/world.js';

const TALL = 2.25;   // a kid of size 1, in the view's metres
// src: 0 boy, 1 girl, 2 ginger, 3 blonde. wide, tall, deep: his build. gear: [bone, [x, y, z, w, h, d, colour, turn about z]...] in metres of a size 1 kid standing at 0, facing +z
const ring = (y, r, w, h, a, b, n = 14, sx = 1, sz = 1) => Array.from({ length: n }, (_, i) => { const q = i / n * 6.2832; return [Math.sin(q) * r * sx, y, Math.cos(q) * r * sz, w, h, w, i % 2 ? a : b, 0, q]; });
export const LOOK = {
  ray: { src: 0, top: '#ff3b2e', trim: '#ffd23a', wide: 0.84, tall: 1.12, deep: 0.9, jump: 1.45, gear: { Head: [[0, 2.2, 0.02, 0.78, 0.2, 0.74, 0xe22a20], [0, 2.33, 0, 0.6, 0.14, 0.56, 0xe22a20], [0, 2.13, 0.52, 0.62, 0.07, 0.42, 0xffd23a]], Spine2: [-0.72, 0.72].flatMap((x) => [[x, 1.35, -0.42, 0.4, 1.2, 0.4, 0xf4f4ee], [x, 2.05, -0.42, 0.3, 0.24, 0.3, 0xe22a20], [x, 2.24, -0.42, 0.16, 0.18, 0.16, 0xe22a20], [x, 1.62, -0.42, 0.43, 0.14, 0.43, 0xe22a20], [x, 0.66, -0.42, 0.28, 0.2, 0.28, 0x3a3f4a], [x * 1.42, 0.86, -0.42, 0.24, 0.46, 0.12, 0xe22a20, x > 0 ? 0.4 : -0.4], [x * 0.5, 1.35, -0.45, 0.4, 0.16, 0.12, 0x3a3f4a]]) } },
  lola: { src: 3, top: '#ff8fc2', trim: '#ffffff', wide: 0.92, tall: 1.0, deep: 0.92, jump: 1.4, gear: { Head: [...ring(2.08, 0.72, 0.36, 0.08, 0xffe08a, 0xf2c558, 16), ...ring(2.08, 0.46, 0.34, 0.09, 0xffe08a, 0xf7d273, 12), [0, 2.24, 0, 0.66, 0.3, 0.62, 0xffe08a], [0, 2.15, 0, 0.7, 0.11, 0.66, 0xff4f94], [0.42, 2.24, 0.2, 0.24, 0.24, 0.12, 0xff4f94, 0.6]] } },
  bo: { src: 2, top: '#3f6fe8', trim: '#ffffff', wide: 1.5, tall: 1.04, deep: 1.4, jump: 1.25, gear: { Head: [[0, 2.24, 0, 0.62, 0.26, 0.62, 0xffffff], [0, 2.1, 0, 0.74, 0.1, 0.74, 0x274bb5]], Hips: ring(0.78, 0.5, 0.29, 0.3, 0xff5a3c, 0xffffff, 14, 1, 0.95) } },
  curly: { src: 1, top: '#ffc426', trim: '#7b3fd0', wide: 0.95, tall: 1.0, deep: 0.95, jump: 1.45, gear: { Head: [[0, 2.22, -0.1, 1.0, 0.62, 0.8, 0xff5fc8], [-0.55, 1.95, -0.1, 0.42, 0.56, 0.6, 0xff5fc8], [0.55, 1.95, -0.1, 0.42, 0.56, 0.6, 0xff5fc8], [0, 2.56, -0.08, 0.66, 0.22, 0.6, 0xff86d8], [-0.42, 2.44, 0.1, 0.36, 0.34, 0.36, 0xff86d8], [0.42, 2.44, 0.1, 0.36, 0.34, 0.36, 0xff86d8], [-0.74, 2.14, 0.05, 0.26, 0.34, 0.34, 0xe844ae], [0.74, 2.14, 0.05, 0.26, 0.34, 0.34, 0xe844ae], [0, 2.34, 0.32, 0.5, 0.2, 0.2, 0xe844ae]] } },
  pip: { src: 0, top: '#35d06a', trim: '#0d3b22', wide: 0.8, tall: 0.7, deep: 0.8, jump: 1.95, gear: { Head: [[0, 1.86, 0.4, 0.74, 0.34, 0.16, 0x13202c], [0, 1.86, 0.45, 0.58, 0.2, 0.14, 0x59e0ff], [0.5, 2.1, 0.22, 0.13, 0.95, 0.13, 0xff7a1a], [0.42, 1.66, 0.36, 0.3, 0.12, 0.12, 0xff7a1a], [0.5, 2.56, 0.22, 0.15, 0.16, 0.15, 0xffffff], [0, 1.88, 0, 0.8, 0.1, 0.76, 0x13202c]], LeftFoot: [[0.2, 0.06, 0.42, 0.42, 0.09, 0.72, 0xff7a1a]], RightFoot: [[-0.2, 0.06, 0.42, 0.42, 0.09, 0.72, 0xff7a1a]] } },
  cap: { src: 2, top: '#8a1f2b', trim: '#ffd23a', wide: 1.12, tall: 1.16, deep: 1.1, jump: 1.3, gear: { Head: [[0, 2.14, 0, 1.36, 0.14, 0.62, 0x17141f], [-0.6, 2.3, 0, 0.26, 0.36, 0.5, 0x17141f, 0.35], [0.6, 2.3, 0, 0.26, 0.36, 0.5, 0x17141f, -0.35], [0, 2.4, 0.02, 0.86, 0.46, 0.44, 0x17141f], [0, 2.68, 0, 0.46, 0.14, 0.36, 0x17141f], [0, 2.4, 0.26, 0.24, 0.22, 0.06, 0xffffff], [0, 2.26, 0.26, 0.14, 0.08, 0.06, 0xffffff], [0, 2.17, 0.32, 1.2, 0.05, 0.04, 0xffd23a], [0.44, 2.78, -0.12, 0.14, 0.62, 0.2, 0xff4a3a, -0.5], [0.0, 1.86, 0.42, 0.7, 0.07, 0.08, 0x17141f, 0.3], [0.2, 1.84, 0.44, 0.24, 0.2, 0.08, 0x17141f]], Spine2: [[-0.46, 1.42, 0, 0.36, 0.12, 0.42, 0xffd23a, 0.25], [0.46, 1.42, 0, 0.36, 0.12, 0.42, 0xffd23a, -0.25]] } },
};

function gear(parts, mat) {
  const gs = parts.map(([x, y, z, w, h, d, col, rz = 0, ry = 0]) => { const g = new T.BoxGeometry(w, h, d), c = new T.Color(col), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); g.deleteAttribute('uv'); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); g.translate(x, y, z); return g; });
  const m = new T.Mesh(mergeGeometries(gs), mat); m.frustumCulled = false; return m;
}
/** One thrower, not yet in the scene: { root, tilt, body, rest, bones, look, who, mats }. */
export function makeKid(who, models) {
  const look = LOOK[who], body = cloneSkinned(models[look.src].scene), mats = [];
  body.traverse((o) => { if (o.isMesh) { o.material = beach.teamMaterial(o.material, look); mats.push(o.material); o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } });
  const root = new T.Group(), tilt = new T.Group(), build = new T.Group(), fit = new T.Group(); fit.add(body); const b0 = new T.Box3().setFromObject(body), k = TALL / (b0.max.y - b0.min.y); fit.scale.setScalar(k); fit.position.y = -b0.min.y * k; build.add(fit); tilt.add(build); root.add(tilt);
  const rest = new Map(), bones = {}; body.traverse((o) => { if (o.isBone) { bones[o.name] = o; rest.set(o, { q: o.quaternion.clone(), p: o.position.clone() }); } });
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, emissive: 0xffffff, emissiveIntensity: 0.03 }); root.updateMatrixWorld(true);
  for (const [bone, parts] of Object.entries(look.gear)) { const m = gear(parts, mat); build.add(m); m.updateMatrixWorld(true); bones[beach.B(bone)]?.attach(m); }
  build.scale.set(look.wide, look.tall, look.deep); return { root, tilt, body, rest, bones, look, who, mats, x: 0, z: 0, yaw: 0, act: '', actT: 0, mood: 0, come: 1 };
}
