// Coconuts: the second place, an ice cove at night. The breaker and your hands stay; round them it is icebergs for palms, snow for sand, a snowed-in jetty, northern lights, falling snow, and penguins who watch.
//   const C = cove(T, V, SURF); C.show(true or false) goes there or back to the beach; C.fit(upright); C.tick(t, dt) while it is shown. Built at the first visit, from small cubes (kit/voxel.js).
import { Vox } from '../kit/voxel.js';
const lin = (h) => [16, 8, 0].reduce((o, k) => o | Math.round(255 * ((h >> k & 255) / 255) ** 2.2) << k, 0), K = Object.fromEntries(Object.entries({ snow: 0xffffff, snow2: 0xe2f2ff, ice: 0xa8e2ff, ice2: 0x74c4f4, ice3: 0x4a9fe2, deep: 0x2c74c4, coat: 0x1c2540, coat2: 0x2a3658, belly: 0xffffff, beak: 0xffa52b, eye: 0xffffff, scarf: 0xef4136, scarf2: 0xffc928 }).map(([k, h]) => [k, lin(h)]));
let sd = 3; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;

/** An iceberg: a few leaning towers, blue below, clear in the middle, snow on every ledge. w, h in cubes. */
function berg(T, w, h, size, seed, hole = 0) {
  sd = seed; const v = new Vox(), peaks = Array.from({ length: 4 }, (_, i) => ({ x: (i - 1.5) * w * 0.42 + (rnd() - 0.5) * 2, z: (rnd() - 0.5) * 3, h: h * (i === 1 ? 1 : 0.42 + 0.4 * rnd()), r: w * (0.3 + 0.1 * rnd()) })), D = 6, top = (x, z) => { let m = 0; for (const p of peaks) { const d = Math.max(Math.abs(x - p.x), Math.abs(z - p.z) * 1.2, (Math.abs(x - p.x) + Math.abs(z - p.z)) * 0.72); m = Math.max(m, p.h * Math.min(1, 1.5 * (1 - d / (p.r * 1.7)))); } return Math.floor(m / 2) * 2; };
  for (let x = -w; x <= w; x++) for (let z = -D; z <= D; z++) { const t = top(x, z); if (t < 1) continue; const inside = Math.min(top(x + 1, z), top(x - 1, z), top(x, z + 1), top(x, z - 1)); for (let y = Math.max(0, Math.min(inside, t) - 3); y < t; y++) { if (hole && Math.hypot((x - 1) / hole, (y - 1) / (hole * 1.3)) < 1) continue; const u = y / h, c = y >= t - 1 ? (rnd() < 0.3 ? K.snow2 : K.snow) : (y + (x >> 2)) % 5 === 0 ? K.ice : u < 0.12 ? K.deep : u < 0.4 ? (rnd() < 0.3 ? K.ice2 : K.ice3) : rnd() < 0.25 ? K.ice : K.ice2; v.set(x, y, z, c); } }
  return v.geometry(T, { size, jitter: 0.05, center: 0 });
}
function penguin(T, scarf) {
  const v = new Vox(); for (let y = 0; y < 15; y++) { const r = y < 9 ? 3.6 + 0.9 * Math.sin(y / 9 * 3.1) : y < 14 ? 3.2 : 2.2; for (let x = -5; x < 5; x++) for (let z = -5; z < 5; z++) if (Math.hypot(x + 0.5, z + 0.5) < r) v.set(x, y, z, z > 0 && Math.abs(x + 0.5) < (y < 9 ? 2.6 : y < 11 ? 2 : 0) ? K.belly : (x + y) % 5 ? K.coat : K.coat2); }
  for (const s of [-1, 1]) { for (let y = 3; y < 9; y++) v.set(s > 0 ? 4 + (y < 5) : -5 - (y < 5), y, 0, K.coat2); v.box(s > 0 ? 1 : -3, -1, 1, s > 0 ? 2 : -2, -1, 4, K.beak); v.set(s > 0 ? 1 : -2, 12, 3, K.eye); v.set(s > 0 ? 1 : -2, 12, 2, K.eye); }
  v.box(-1, 10, 3, 0, 10, 5, K.beak); for (let x = -4; x < 4; x++) for (let z = -4; z < 4; z++) { const d = Math.hypot(x + 0.5, z + 0.5); if (d > 2.6 && d < 4.1) v.set(x, 9, z, (x + z) & 1 ? scarf : K.snow); } v.box(2, 6, 4, 3, 8, 4, scarf);
  return v.geometry(T, { size: 0.062, jitter: 0.04, center: 0 });
}

export function cove(T, V, SURF) {
  const root = new T.Group(), vox = new T.MeshLambertMaterial({ vertexColors: true }), m4 = new T.Matrix4(), tint = new T.Color(); V.scene.add(root); vox.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * vec3(0.20, 0.27, 0.36);\n#include <opaque_fragment>'); }; vox.customProgramCacheKey = () => 'cove';
  const add = (g, x, y, z, ry = 0, k = 1) => { const o = new T.Mesh(g, vox); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(k); root.add(o); return o; }, seaY = (z) => -0.75 + 0.115 * (SURF - z);
  const big = [berg(T, 14, 34, 0.24, 21), berg(T, 14, 30, 0.24, 77)].map((g) => add(g, 0, 0, 0)), arch = add(berg(T, 20, 26, 0.34, 5, 7), 0, 0, 0), far = [[-17, -27, 11], [19, -30, 12], [-7.5, -36, 9], [31, -33, 13], [-32, -32, 14]].map(([x, z, w], i) => add(berg(T, w, 11 + w, 0.36, 31 + i * 9), x, seaY(SURF + z), SURF + z, i));
  const pals = [K.scarf, K.scarf2, K.scarf, K.scarf2].map((c, i) => Object.assign(add(penguin(T, c), 0, 0, 0), { hop: i * 1.7 }));
  // snow for the sand: soft drifts with a few sparks
  const c = document.createElement('canvas'); c.width = c.height = 256; { const g = c.getContext('2d'); g.fillStyle = '#dcebff'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 520; i++) { g.fillStyle = ['#ffffff', '#c4dbf8', '#eaf4ff', '#b4cff2'][(rnd() * 4) | 0]; const w = 8 + 8 * ((rnd() * 4) | 0); g.fillRect(8 * ((rnd() * 32) | 0), 8 * ((rnd() * 32) | 0), w, 8); } }
  const snowT = new T.CanvasTexture(c); snowT.colorSpace = T.SRGBColorSpace; const sand = V.P.sandMat, sandT = sand.map; snowT.wrapS = snowT.wrapT = T.RepeatWrapping; snowT.repeat.copy(sandT.repeat); snowT.magFilter = T.NearestFilter;
  // northern lights: three curtains that fold and drift
  const sky = new T.Mesh(new T.PlaneGeometry(130, 46), new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: T.AdditiveBlending, uniforms: { uT: { value: 0 }, uX: { value: 1 } }, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vU; uniform float uT, uX;
void main() { vec2 u = floor(vU * vec2(260.0, 92.0)) / vec2(260.0, 92.0); vec3 c = vec3(0.0); float x = (u.x - 0.5) * uX;
  for (int i = 0; i < 3; i++) { float k = float(i), b = 0.30 + 0.15 * k + 0.07 * sin(x * (7.0 + 3.0 * k) + uT * (0.22 + 0.07 * k) + k * 2.0) + 0.03 * sin(x * 23.0 - uT * 0.4 + k), d = u.y - b, a = step(0.0, d) * exp(-d * (7.0 - k)) * smoothstep(-0.012, 0.03, d);
    float r = 0.55 + 0.45 * sin(x * (70.0 + 20.0 * k) + sin(uT * 0.5 + k) * 3.0) * sin(x * 31.0 + uT * 0.3); c += a * r * mix(vec3(0.16, 1.0, 0.58), vec3(0.62, 0.30, 1.0), clamp(d * 4.0 + 0.16 * k, 0.0, 1.0)) * (0.85 - 0.18 * k); }
  c *= smoothstep(0.0, 0.12, u.x) * smoothstep(1.0, 0.88, u.x) * smoothstep(1.0, 0.8, u.y); gl_FragColor = vec4(c, 1.0); }` })); sky.position.set(0, 22, SURF - 45); sky.renderOrder = -1; root.add(sky);
  const N = 150, flakes = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: 0xf2f8ff, transparent: true, opacity: 0.85, depthWrite: false }), N), fl = Array.from({ length: N }, () => ({ x: (rnd() - 0.5) * 16, y: rnd() * 8, z: SURF + 5 - rnd() * 10, v: 0.5 + 0.5 * rnd(), k: rnd() * 6, s: 0.018 + 0.03 * rnd() })); flakes.frustumCulled = false; flakes.renderOrder = 8; root.add(flakes);
  const C = { on: false }; root.visible = false;
  C.fit = (por) => { const p = (o, x, z, ry, k = 1) => { o.position.set(x, seaY(Math.min(z, SURF)), z); o.rotation.y = ry; o.scale.setScalar(k); }; p(big[0], por ? -5.3 : -10.4, SURF - 3.2, 0.3, por ? 0.85 : 1); p(big[1], por ? 5.6 : 10.8, SURF - 3.6, -0.35, por ? 0.85 : 1); p(arch, por ? 1.6 : 4.5, SURF - 24, -0.2, por ? 0.8 : 1); sky.material.uniforms.uX.value = por ? 1.7 : 1; sky.position.y = por ? 27 : 20;
    const at = por ? [[-1.52, 2.1], [-1.9, 1.3], [1.5, 2.2], [1.95, 1.4]] : [[-4.9, 2.2], [-5.8, 1.5], [4.8, 2.1], [5.6, 1.4]]; pals.forEach((o, i) => { o.userData.y = 0.06; o.position.set(at[i][0], 0.06, SURF + at[i][1]); o.rotation.y = -Math.sign(at[i][0]) * 0.35; o.scale.setScalar(por ? 0.8 : 1.05); }); };
  C.show = (on) => { if (on === C.on) return; C.on = on; root.visible = on; const s = V.P.shore.children; s[2].visible = s[3].visible = !on; V.boats.forEach((b) => { b.visible = !on; }); V.P.gulls[0].root && (V.P.gulls[0].root.visible = !on); sand.map = on ? snowT : sandT; sand.needsUpdate = true; V.paintJetty(on ? (b, i) => (b[1] > 0.9 ? [0xffffff, 0xe4f1ff, 0xf4faff][i % 3] : b[6] === 0x9a5f2c || b[1] > 0.5 ? 0x7fa4cc : 0x4a648c) : null); };
  C.tick = (t, dt, cheer) => { sky.material.uniforms.uT.value = t; fl.forEach((d, i) => { d.y -= d.v * dt; if (d.y < -0.2) d.y = 7.6; m4.makeScale(d.s, d.s, d.s).setPosition(d.x + 0.4 * Math.sin(t * 0.7 + d.k), d.y, d.z); flakes.setMatrixAt(i, m4); }); flakes.instanceMatrix.needsUpdate = true; pals.forEach((o) => { const w = t * (3 + 3 * cheer) + o.hop; o.position.y = o.userData.y + Math.max(0, Math.sin(w * 1.3)) * 0.3 * cheer; o.rotation.z = Math.sin(w) * 0.1; }); };
  return C;
}
