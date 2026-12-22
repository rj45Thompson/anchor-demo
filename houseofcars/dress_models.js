// dress_models.js - the modelled marker posts, gate gantries and lot sign stands (models/*.glb, made in Tripo), fitted over the plain
// ones dress.js and app.js build. Each model is one object at one size; what the page needs is longer or wider, so the gantry is cut
// into its two ends, one bay of truss (repeated across the gate) and its banner, and the stand's frame is remapped round the panel.
// The plain boxes stay until a model is in, and for good if it does not load.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
/** a model's one mesh as plain float triangles in its own space: { tris: [[v, v, v], ...] with v = [x, y, z, u, w], material } */
async function load(THREE, file) {
  const scene = (await loader.loadAsync(new URL('./models/' + file, import.meta.url).href)).scene;
  scene.updateMatrixWorld(true);
  const tris = [], p = new THREE.Vector3();
  let material = null;
  scene.traverse((o) => {
    if (!o.isMesh) return;
    material = material || o.material;
    const g = o.geometry, pos = g.attributes.position, uv = g.attributes.uv, n = g.index ? g.index.count : pos.count;
    const at = (k) => { const i = g.index ? g.index.getX(k) : k; p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); return [p.x, p.y, p.z, uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0]; };
    for (let k = 0; k < n; k += 3) tris.push([at(k), at(k + 1), at(k + 2)]);
  });
  if (!tris.length) throw new Error(file + ' has no triangles');
  return { tris, material };
}
/** the triangles with v[axis] on the kept side of `at` (sign +1: at or above), cut cleanly along it */
function clip(tris, axis, at, sign) {
  const out = [];
  for (const t of tris) {
    const poly = [];
    for (let i = 0; i < 3; i++) {
      const a = t[i], b = t[(i + 1) % 3], da = (a[axis] - at) * sign, db = (b[axis] - at) * sign;
      if (da >= 0) poly.push(a);
      if ((da >= 0) !== (db >= 0)) { const f = da / (da - db); poly.push(a.map((x, j) => x + (b[j] - x) * f)); }
    }
    for (let i = 2; i < poly.length; i++) out.push([poly[0], poly[i - 1], poly[i]]);
  }
  return out;
}
/** triangles as a geometry, every corner through move(x, y, z) */
function geometry(THREE, parts) {
  const pos = [], uv = [];
  for (const [tris, move] of parts) for (const t of tris) for (const v of t) { pos.push(...move(v[0], v[1], v[2])); uv.push(v[3], v[4]); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals(); g.computeBoundingSphere();
  return g;
}

// measured on models/circuit-gantry.glb (its span is along z, its height y): where the pillars stand, where an end stops, the truss's
// underside, one bay of truss and the banner
const G = { pillar: 0.40, end: 0.352, truss: 0.713, bay: 0.29, banner: { half: 0.318, low: 0.47, mid: 0.601 }, height: 7.2 };
function lettering(THREE, anisotropy) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128;
  const g = c.getContext('2d');
  g.font = '800 92px "Chakra Petch", sans-serif'; g.textAlign = 'center'; g.fillStyle = '#14161a'; g.fillText('HOUSE OF CARS', 512, 98);
  g.fillStyle = '#f25827'; g.fillRect(150, 114, 724, 12);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy;
  return new THREE.MeshBasicNodeMaterial({ map: t, color: 0xb9b9b9, transparent: true, depthWrite: false });
}
async function gantries(THREE, toThree, root, plain, anisotropy) {
  const { tris, material } = await load(THREE, 'circuit-gantry.glb');
  const k = G.height / 0.823;
  const left = clip(tris, 2, -G.end, -1), right = clip(tris, 2, G.end, 1);
  const bay = clip(clip(clip(tris, 1, G.truss, 1), 2, -G.bay, 1), 2, G.bay, -1);
  const cloth = clip(clip(clip(clip(tris, 1, G.truss, -1), 1, G.banner.low, 1), 2, -G.banner.half, 1), 2, G.banner.half, -1);
  let depth = 0;
  for (const t of cloth) for (const v of t) depth = Math.max(depth, Math.abs(v[0]));
  const words = lettering(THREE, anisotropy), group = new THREE.Group(); group.name = 'gantry-models';
  for (const gate of plain.gates) {
    const out = gate.span / k - G.pillar, E = G.end + out, n = Math.max(1, Math.round(E / G.bay)), s = E / (n * G.bay);
    const wide = Math.min(2 * gate.span * 0.7, 14) / (2 * G.banner.half * k);
    // the model's span (z) onto the gate's (x)
    const to = (z, x, y) => [z * k, y * k, -x * k];
    const parts = [[left, (x, y, z) => to(z - out, x, y)], [right, (x, y, z) => to(z + out, x, y)], [cloth, (x, y, z) => to(z * wide, x, y)]];
    for (let i = 0; i < n; i++) { const c = -E + (i + 0.5) * 2 * E / n; parts.push([bay, (x, y, z) => to(c + z * s, x, y)]); }
    const one = new THREE.Group();
    const mesh = new THREE.Mesh(geometry(THREE, parts), material); mesh.castShadow = true; one.add(mesh);
    const w = 2 * G.banner.half * k * wide * 0.82;
    for (const flip of [0, Math.PI]) {
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 8), words);
      sign.position.set(0, G.banner.mid * k, (flip ? -1 : 1) * (depth * k + 0.04)); sign.rotation.y = flip; one.add(sign);
    }
    one.position.set(...toThree(gate.ground)); one.rotation.y = gate.rot; group.add(one);
  }
  root.add(group);
  for (const o of plain.gantry) o.visible = false;
}
async function posts(THREE, root, plain) {
  const { tris, material } = await load(THREE, 'circuit-marker-post.glb');
  const im = new THREE.InstancedMesh(geometry(THREE, [[tris, (x, y, z) => [x, y, z]]]), material, plain.postAt.length), m4 = new THREE.Matrix4();
  plain.postAt.forEach(([x, y, z], i) => im.setMatrixAt(i, m4.makeTranslation(x, y, z)));
  im.name = 'post-models'; im.castShadow = true; im.computeBoundingSphere(); root.add(im);
  for (const o of plain.posts) o.visible = false;
}
/** dress.js buildDressing's root, with the models in place of the plain posts and gantries. Resolves whatever happens. */
export async function dressModels(THREE, toThree, root, anisotropy) {
  const plain = root.userData.plain, said = (what) => (e) => console.warn('track: the ' + what + ' model did not load, the plain ones stay', e);
  await Promise.all([gantries(THREE, toThree, root, plain, anisotropy).catch(said('gantry')), posts(THREE, root, plain).catch(said('marker post'))]);
}

// measured on models/lot-display-stand.glb (its panel faces x, its width is along z, 1 tall): the white panel's half width and its
// bottom and top, the top of the base and the bottom of the frame. The white panel becomes the slide's 6.2 x 3.5 sign.
const S = { half: 0.231, low: 0.413, high: 0.987, base: 0.047, frame: 0.395, k: 5.5, deep: 3.5 };
function piece(v, from, to) {
  if (v <= from[0]) return to[0];
  for (let i = 1; i < from.length; i++) if (v <= from[i] || i === from.length - 1) return to[i - 1] + (v - from[i - 1]) * (to[i] - to[i - 1]) / (from[i] - from[i - 1]);
}
/** a maker of stands: () => a Mesh with a material of its own (the lot dims each stand by itself) */
export async function standMaker(THREE) {
  const { tris, material } = await load(THREE, 'lot-display-stand.glb');
  const yFrom = [0, S.base, S.frame, S.low, S.high, 1], yTo = [0, S.base * S.k, 0.85 - (S.low - S.frame) * S.k, 0.85, 4.35, 4.35 + (1 - S.high) * S.k];
  const wide = (z) => Math.abs(z) <= S.half ? z * 3.1 / S.half : Math.sign(z) * (3.1 + (Math.abs(z) - S.half) * S.k);
  // cut along every break of the mapping first, so no triangle straddles one and bends wrong
  let cut = tris;
  for (const [axis, at] of [...yFrom.slice(1, -1).map((y) => [1, y]), [2, -S.half], [2, S.half]]) cut = [...clip(cut, axis, at, -1), ...clip(cut, axis, at, 1)];
  const geo = geometry(THREE, [[cut, (x, y, z) => [-wide(z), piece(y, yFrom, yTo), x * S.deep - 0.1]]]);
  return () => { const m = new THREE.Mesh(geo, material.clone()); m.name = 'stand-model'; m.receiveShadow = true; return m; };
}
