import test from 'node:test'; import assert from 'node:assert/strict';
import { kindAt, traitOf, noTwins, feetDrop, stand, KINDS } from './fans.js';
const row = (n, dx = 0.8) => Array.from({ length: n }, (_, i) => ({ x: i * dx, z: 0 }));
test('kindAt: nearest kind wins, nothing beyond range', () => { assert.equal(kindAt(2), 'near'); assert.equal(kindAt(20), 'block'); assert.equal(kindAt(100), 'painted'); assert.equal(kindAt(500), null); assert.ok(KINDS.near.tris > KINDS.block.tris && KINDS.block.tris > KINDS.painted.tris); });
test('traitOf: same inputs same answer, in range, adding people does not re-dress others', () => {
  for (let i = 0; i < 200; i++) { const a = traitOf(3, i, 1, 12); assert.equal(a, traitOf(3, i, 1, 12)); assert.ok(a >= 0 && a < 12); }
  const seen = new Set(Array.from({ length: 200 }, (_, i) => traitOf(3, i, 1, 12))); assert.ok(seen.size >= 10);
});
test('noTwins: no neighbour within r shares a look when enough looks exist', () => {
  const spots = row(60), ids = spots.map(() => 0);   // worst case: everyone the same
  const { ids: o, left } = noTwins(spots, ids, 12, { r: 1.7 }); assert.equal(left, 0);
  for (let i = 0; i < spots.length; i++) for (let j = i + 1; j < spots.length; j++) if (Math.abs(spots[i].x - spots[j].x) < 1.7) assert.notEqual(o[i], o[j], `${i} ${j}`);
  assert.deepEqual(noTwins(spots, ids, 12, { r: 1.7 }).ids, o);   // deterministic
});
test('noTwins: reports twins it cannot avoid instead of looping', () => { const r = noTwins(row(5, 0.1), [0, 0, 0, 0, 0], 2, { r: 1 }); assert.ok(r.left > 0); });
test('feetDrop: padding under painted feet is dropped, 3D feet at 0 stay, seat lowers', () => { assert.ok(Math.abs(feetDrop(0.1, 2, 1.5) + 0.3) < 1e-9); assert.equal(feetDrop(0, 1.8), 0); assert.equal(feetDrop(0, 1, 1, 0.45), -0.45); });
test('stand: puts people on the ground and drops those off their row / over a hole', () => {
  const g = (x, z) => (x > 10 ? NaN : x === 3 ? 1.0 : 0.4), s = [{ x: 0, z: 0, row: 1 }, { x: 1, z: 0, row: 1 }, { x: 2, z: 0, row: 1 }, { x: 3, z: 0, row: 1 }, { x: 11, z: 0, row: 1 }];
  const o = stand(s, g); assert.deepEqual(o.map((q) => q.x), [0, 1, 2]); assert.ok(o.every((q) => q.y === 0.4));
});
