// phones only: a model's surface pictures (normal, roughness, metalness, ao) are brought down to 512 the moment it is loaded, before they reach the graphics chip,
// and the big originals are let go. They were nearly half of the hall's picture memory and nobody sees the difference on a phone. The colour pictures stay as they are.
const DETAIL = ['normalMap', 'roughnessMap', 'metalnessMap', 'aoMap'], KEEP = ['map', 'emissiveMap', 'alphaMap'];
export function detailSources(root, max = 512) {   // the pictures used ONLY for surface detail and larger than max
  const out = new Set(), keep = new Set();
  root.traverse((o) => { for (const m of [].concat(o.material || [])) { for (const k of KEEP) if (m[k]) keep.add(m[k].source); for (const k of DETAIL) { const s = m[k] && m[k].source, d = s && s.data; if (d && Math.max(d.width || 0, d.height || 0) > max) out.add(s); } } });
  for (const s of keep) out.delete(s);
  return [...out];
}
export async function lighten(root, {max = 512, shrink = shrinkBitmap} = {}) {
  await Promise.all(detailSources(root, max).map(async (s) => { const old = s.data; try { const k = max / Math.max(old.width, old.height); const d = await shrink(old, Math.max(1, Math.round(old.width * k)), Math.max(1, Math.round(old.height * k))); if (d && s.data === old) { s.data = d; s.needsUpdate = true; if (old.close) old.close(); } } catch (_) { /* keep the original */ } }));
  return root;
}
const shrinkBitmap = (b, w, h) => typeof ImageBitmap !== 'undefined' && b instanceof ImageBitmap ? createImageBitmap(b, {resizeWidth: w, resizeHeight: h, resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none'}) : null;
export function lightLoader(loader, opts) {   // loadAsync goes through load, so both are covered
  if (!loader || loader.light) return loader; loader.light = true; const load = loader.load.bind(loader);
  loader.load = (url, ok, prog, err) => load(url, (g) => { (g && g.scene ? lighten(g.scene, opts) : Promise.resolve()).then(() => ok && ok(g), () => ok && ok(g)); }, prog, err);
  return loader;
}
