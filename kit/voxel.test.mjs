// node kit/voxel.test.mjs
import assert from 'node:assert/strict'; import { Vox } from './voxel.js';
const one = new Vox().set(0, 0, 0, 0xff0000), a = one.arrays({ jitter: 0 });
assert.equal(a.position.length / 3, 24, 'one cube = 6 faces x 4 corners'); assert.equal(a.index.length, 36); assert.ok(a.color.every((c, i) => (i % 3 === 0 ? c === 1 : c === 0)), 'no neighbours: full colour, no shade');
const two = new Vox().set(0, 0, 0, 0xffffff).set(1, 0, 0, 0xffffff), b = two.arrays({ jitter: 0 }); assert.equal(b.position.length / 3, 40, 'two cubes: the touching faces are gone (10 faces)');
const block = new Vox().box(0, 0, 0, 3, 3, 3, 0x888888), c = block.arrays({ jitter: 0 }); assert.equal(c.position.length / 3, 6 * 16 * 4, 'a 4x4x4 block shows only its outside faces');
const step = new Vox().box(0, 0, 0, 3, 0, 3, 0xffffff).set(1, 1, 1, 0xffffff), d = step.arrays({ jitter: 0 }), min = Math.min(...d.color), max = Math.max(...d.color); assert.ok(max === 1 && min < 1, 'a cube standing on a floor darkens the floor corners it touches (ambient shade): ' + min);
const ct = new Vox().text([['#.', '.#']], { '#': 0xff00ff }); assert.equal(ct.count, 2, 'text layers: # is a voxel, . is empty');
const j1 = new Vox().box(0, 0, 0, 5, 5, 5, 0x808080).arrays({ jitter: 0.1, seed: 2 }), j2 = new Vox().box(0, 0, 0, 5, 5, 5, 0x808080).arrays({ jitter: 0.1, seed: 2 }); assert.deepEqual(j1.color, j2.color, 'same seed, same uneven colours'); assert.ok(new Set(j1.color.map((x) => x.toFixed(3))).size > 3, 'colours are uneven');
const bb = new Vox().box(2, 5, 2, 5, 8, 5, 1).bounds(); assert.deepEqual(bb, { min: [2, 5, 2], max: [5, 8, 5] });
// the grid of neighbours must give exactly what the plain questions to the map give: the same heap with no room for a grid (?plain) and with it, 120 random heaps, some at negative places, some with holes
{ let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let k = 0; k < 120; k++) { const v = new Vox(), R = 3 + (r() * 22 | 0), off = (r() * 600 | 0) - 300; for (let i = 0; i < 4; i++) { const p = [0, 1, 2].map(() => (r() * R | 0) + off); v.box(...p, ...p.map((x) => x + (r() * R | 0)), r() * 0xffffff | 0); } for (let i = 0; i < R * 6; i++) { const p = [0, 1, 2].map(() => (r() * R * 2 | 0) + off); if (r() < 0.5) v.set(...p, 9); else v.clear(...p); }
  const o = { seed: k, center: [false, true, 'bottom'][k % 3] }; assert.deepEqual(v.arrays(o), v.arrays({ ...o, grid: false }), 'heap ' + k); } assert.equal(new Vox().arrays().position.length, 0, 'an empty heap is no error'); }
console.log('voxel ok');
