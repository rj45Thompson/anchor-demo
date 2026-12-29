// Gives back the GPU memory of a finished round's scene tree: every geometry, material and picture under `root` that is not in `keep` (the shared models and world pictures that the next round uses again).
// Disposing never breaks a later use (three uploads again), so a missed `keep` costs a re-upload, never a missing picture. No three import: it only calls .dispose() on what it finds.
export const MAPS = ['map', 'alphaMap', 'aoMap', 'bumpMap', 'emissiveMap', 'envMap', 'lightMap', 'metalnessMap', 'normalMap', 'roughnessMap', 'displacementMap'];
export function keepSet(items) { const k = new Set(); for (const x of items) { if (!x) continue; k.add(x); if (x.isMaterial) for (const p of MAPS) if (x[p]) k.add(x[p]); } return k; }
export function freeTree(root, keep = new Set()) {
  const n = { geometries: 0, materials: 0, textures: 0 }, seen = new Set(), once = (x) => { if (seen.has(x)) return false; seen.add(x); return true; };
  root.traverse((o) => {
    if (o.isInstancedMesh && o.dispose) o.dispose();
    if (o.geometry && !keep.has(o.geometry) && once(o.geometry)) { o.geometry.dispose(); n.geometries++; }
    for (const m of [].concat(o.material || [])) { if (!m || keep.has(m) || !once(m)) continue;
      for (const p of MAPS) { const t = m[p]; if (t && !keep.has(t) && t.dispose && once(t)) { t.dispose(); n.textures++; } }
      m.dispose(); n.materials++; }
  });
  return n;
}
