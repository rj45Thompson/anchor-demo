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

// ---- makeFans itself, with a stand-in for THREE (no GL): checks the data that goes to the GPU ----
import { makeFans } from './fans.js';
function fakeT() {
  const made = { InstancedMesh: 0 };
  class V { constructor() { this.x = this.y = this.z = this.w = 0; } set(x, y, z, w) { this.x = x; this.y = y; this.z = z; this.w = w; return this; } setScalar() { return this; } }
  class Geo { constructor() { this.attributes = {}; } setAttribute(k, v) { this.attributes[k] = v; } }
  class Obj { constructor() { this.position = new V(); this.rotation = new V(); this.scale = new V(); this.matrix = {}; } updateMatrix() {} }
  class IM { constructor(g, m, n) { made.InstancedMesh++; this.geometry = g; this.count = n; this.instanceMatrix = { array: new Float32Array(n * 16) }; } setMatrixAt() {} }
  class Attr { constructor(a, n) { this.array = a; this.itemSize = n; } }
  const T = { BufferGeometry: Geo, Float32BufferAttribute: Attr, InstancedBufferAttribute: Attr, Object3D: Obj, InstancedMesh: IM, MeshLambertMaterial: class {}, MeshDepthMaterial: class {}, Vector3: V, Vector4: V, Color: class { constructor() { this.r = this.g = this.b = 0; } }, RGBADepthPacking: 1 };
  return { T, made };
}
const stands = () => Array.from({ length: 160 }, (_, i) => ({ x: (i % 40) * 0.84, y: 0, z: -Math.floor(i / 40) * 0.9, ry: 0, s: 1.3, row: Math.floor(i / 40) }));
test('makeFans: no neighbour within twinR has the same shirt; deterministic; same seats and one draw', () => {
  const run = (o) => { const { T, made } = fakeT(), f = makeFans(T, stands(), o); return { f, made, C1: f.mesh.geometry.attributes.aC1.array }; };
  const a = run({ seed: 7 }), b = run({ seed: 7 });
  assert.deepEqual(Array.from(a.C1), Array.from(b.C1));   // deterministic
  assert.equal(a.f.list.length, 160); assert.equal(a.made.InstancedMesh, 1);   // same seats, one draw
  const sp = stands(); let twins = 0;
  for (let i = 0; i < 160; i++) for (let j = i + 1; j < 160; j++) if ((sp[i].x - sp[j].x) ** 2 + (sp[i].z - sp[j].z) ** 2 < 1.0 && a.C1[i * 4 + 1] === a.C1[j * 4 + 1]) twins++;
  assert.equal(twins, 0);
  assert.notDeepEqual(Array.from(a.C1), Array.from(run({ seed: 8 }).C1));
});
