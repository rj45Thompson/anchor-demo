// Fewer draw items: the fixed parts of a model or a mount, baked into one mesh per material. A draw item costs the CPU the same whether it is a
// rivet or a wing, and the first-wave phone scene had 332 of them. Parts that move on their own (flash, tongues, lights) are not merged.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// group's descendants (meshes only) -> a new Group with one mesh per material. The parts' transforms are baked relative to `group` itself.
// unify: {mat, from: Set of materials}: every mesh using one of `from` is baked into one mesh with `mat`, tinted by vertex colour from its own material
export function mergeGroup(group, keep = () => false, unify = null) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const byMat = new Map(), out = new THREE.Group(), rest = [];
  group.traverse((o) => {
    if (o === group || !o.isMesh || keep(o)) { if (o !== group && o.isMesh) rest.push(o); return; }
    const g = (o.geometry.index ? o.geometry : o.geometry).clone();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    let mat = o.material;
    if (unify && unify.from.has(mat)) {
      const c = mat.color, n = g.attributes.position.count, arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      mat = unify.mat;
    }
    const list = byMat.get(mat) || byMat.set(mat, []).get(mat);
    list.push(g);
  });
  for (const [mat, list] of byMat) {
    // every geometry in a merge must carry the same attributes
    const names = ['position', 'normal', 'uv', 'color'].filter((n) => list.every((g) => g.attributes[n]));
    for (const g of list) for (const n of Object.keys(g.attributes)) if (!names.includes(n)) g.deleteAttribute(n);
    const idx = list.filter((g) => g.index).length;
    if (idx && idx !== list.length) for (const g of list) if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    let merged = null;
    try { merged = list.length === 1 ? list[0] : mergeGeometries(list, false); } catch (e) { console.warn('D-Day: could not merge parts', e); }
    if (!merged) { for (const g of list) { const m = new THREE.Mesh(g, mat); out.add(m); } continue; }
    out.add(new THREE.Mesh(merged, mat));
  }
  for (const m of rest) out.add(m.clone());
  return out;
}
