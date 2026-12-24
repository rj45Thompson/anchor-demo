// RJ 12-14 "it looks bad. make it super cool... high detail for PC, lighter LOD models for phones": every town building has a light phone model and a
// richer PC one. The town is Boss Ripper's own place; the arcade's machines are not in it.
import {readFileSync, existsSync, statSync} from 'node:fs';
import {HD} from '../../../townmodels.js';
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL ' + m); } };
const here = new URL('../../../', import.meta.url), size = (p) => existsSync(new URL(p, here)) ? statSync(new URL(p, here)).size : 0;
const tris = (p) => { const b = readFileSync(new URL(p, here)), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))); return j.meshes.reduce((a, m) => a + m.primitives.reduce((s, q) => s + j.accessors[q.indices].count / 3, 0), 0); };
for (const n of HD) {
  const lo = 'town/' + n + '.glb', hi = 'town/hd/' + n + '.glb';
  ok(size(lo) > 0 && size(hi) > size(lo) * 2 && size(hi) < 3e6, n + ': a light phone model and a richer PC model under 3 MB');
  ok(size(hi) && tris(lo) >= 18000 && tris(hi) >= tris(lo) * 2.5, n + ': PC has 2.5x the triangles, and the phone one is not crumpled (18k+)');
}
console.log(bad ? `FAIL lobby town (${bad})` : `ok   lobby town: ${HD.length} buildings in two qualities`); process.exit(bad ? 1 : 0);
