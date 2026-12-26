// scenery_worker.js - the scenery's numbers made off the main thread (12-24: the boot's CPU profile at x4 had the tree layout, the hills, the grass textures and the tree
// geometry at 2-3 s of the main thread in buildDragStrip). Everything here is a pure function of (seed, quality, groundColour) in scenery.js; the page asks for it at the top of
// app.js and buildScenery(THREE, opts, pre) takes the result instead of computing it. Messages: { seed, quality, groundColour } -> { L, det, macro, H, trees }
import { layoutTrees, grassDetailPixels, grassMacroPixels, hillGeometryData, treeGeometryData, QUALITY } from './scenery.js';
export function sceneryData(seed, quality, groundColour) {
  const Q = QUALITY[quality], geoQ = quality === 'low' ? 'low' : 'high', trees = {};
  const L = layoutTrees(seed, quality);
  for (const v of Q.variants) if (L.perVariant[v] > 0) trees[v] = treeGeometryData(v, geoQ);
  return { L, det: grassDetailPixels(seed, Q.grassPx), macro: grassMacroPixels(seed, 256), H: hillGeometryData(seed, quality, groundColour), trees };
}
const bufs = (o, out = new Set(), seen = new Set()) => {
  if (!o || typeof o !== 'object' || seen.has(o)) return out; seen.add(o);
  if (ArrayBuffer.isView(o)) { out.add(o.buffer); return out; }
  for (const k of Object.keys(o)) bufs(o[k], out, seen);
  return out;
};
if (typeof self !== 'undefined' && typeof document === 'undefined' && typeof self.postMessage === 'function' && typeof WorkerGlobalScope !== 'undefined') {
  self.onmessage = (e) => {
    try { const r = sceneryData(e.data.seed, e.data.quality, e.data.groundColour); self.postMessage({ ok: true, r }, [...bufs(r)]); }
    catch (err) { self.postMessage({ ok: false, error: String(err && err.stack || err) }); }
  };
}
