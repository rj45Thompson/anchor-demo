// smooth_car.mjs - repair a Meshy car that renders crumpled: its baked normal, metal/roughness and clearcoat maps paint dents and
// chrome blotches over the body, and its normals are faceted. Drops the three maps (plain factors and one even clear coat instead), recomputes the
// normals across UV seams (kept sharp past CREASE_DEG) and prunes what is no longer used. The base colour and the wheels' nodes
// are untouched. Run again after tools/import_models.py rewrites the file (then tools/glb_sizes.py for data/glb_bytes.json).
//   node tools/smooth_car.mjs <node_modules with @gltf-transform> data/meshes/listing_<key>.glb
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const [modules, file] = process.argv.slice(2);
if (!file) throw new Error('usage: node tools/smooth_car.mjs <node_modules> <car.glb>');
const req = createRequire(resolve(modules, '_.js'));
const load = (m) => import(pathToFileURL(req.resolve(m)).href);
const { NodeIO } = await load('@gltf-transform/core');
const { ALL_EXTENSIONS, KHRMaterialsClearcoat } = await load('@gltf-transform/extensions');
const { prune } = await load('@gltf-transform/functions');

const CREASE_DEG = 50, METAL = 0.45, ROUGH = 0.3, COAT = 1, COAT_ROUGH = 0.1;   // AUTHORED: an even gloss paint under an even clear coat
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(file);

const coat = doc.createExtension(KHRMaterialsClearcoat);
for (const m of doc.getRoot().listMaterials()) {
  m.setNormalTexture(null).setMetallicRoughnessTexture(null).setMetallicFactor(METAL).setRoughnessFactor(ROUGH);
  m.setExtension('KHR_materials_clearcoat', coat.createClearcoat().setClearcoatFactor(COAT).setClearcoatRoughnessFactor(COAT_ROUGH));
}

const cos = Math.cos(CREASE_DEG * Math.PI / 180);
const unit = (v) => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
for (const mesh of doc.getRoot().listMeshes()) {
  const prims = mesh.listPrimitives(), welded = new Map();          // position -> the face normals around it
  const data = prims.map((p) => {
    const pos = p.getAttribute('POSITION'), idx = p.getIndices();
    const P = Array.from({ length: pos.getCount() }, (_, i) => pos.getElement(i, []));
    const own = P.map(() => [0, 0, 0]), keys = P.map((v) => v.join());
    const n = idx ? idx.getCount() : P.length;
    for (let t = 0; t < n; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => (idx ? idx.getScalar(t + k) : t + k));
      const u = [0, 1, 2].map((k) => P[b][k] - P[a][k]), w = [0, 1, 2].map((k) => P[c][k] - P[a][k]);
      const f = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];   // length = twice the area
      const fu = unit(f);
      for (const i of [a, b, c]) {
        for (let k = 0; k < 3; k++) own[i][k] += f[k];
        if (!welded.has(keys[i])) welded.set(keys[i], []);
        welded.get(keys[i]).push([f, fu]);
      }
    }
    return { p, own, keys };
  });
  for (const { p, own, keys } of data) {
    const nrm = p.getAttribute('NORMAL');
    own.forEach((o, i) => {
      const me = unit(o), sum = [0, 0, 0];
      for (const [f, fu] of welded.get(keys[i]) || []) if (fu[0] * me[0] + fu[1] * me[1] + fu[2] * me[2] > cos) for (let k = 0; k < 3; k++) sum[k] += f[k];
      nrm.setElement(i, unit(sum[0] || sum[1] || sum[2] ? sum : me));
    });
  }
}
await doc.transform(prune({ keepAttributes: true, keepLeaves: true }));
await io.write(file, doc);
console.log('smoothed ' + file);
