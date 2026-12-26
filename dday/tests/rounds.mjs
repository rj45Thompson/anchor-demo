// Every round in the air is drawn, ours and theirs.   node dday/tests/rounds.mjs
// three r175 sizes an instanced batch once, when it is first built, by mesh.count: at or under 1000 it gets a uniform buffer of just that many (InstanceNode.setup in three.webgpu.js).
// Built behind the title with nothing in the air, mesh.count was 1, and from then on only the newest round was seen. So: build with an empty sky, then fire, then count what is drawn.
import {readFileSync} from 'node:fs';
const src = (f) => readFileSync(new URL('../js/' + f, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
class Vec { distanceTo(o) { return Math.hypot(this.x - o.x, this.y - o.y, this.z - o.z); } constructor(x = 0, y = 0, z = 0) { Object.assign(this, {x, y, z}); } clone() { return new Vec(this.x, this.y, this.z); } copy(o) { return Object.assign(this, {x: o.x, y: o.y, z: o.z}); } set(x, y, z) { return Object.assign(this, {x, y, z}); } multiplyScalar(k) { this.x *= k; this.y *= k; this.z *= k; return this; } addScaledVector(d, k) { this.x += d.x * k; this.y += d.y * k; this.z += d.z * k; return this; } normalize() { return this.multiplyScalar(1 / (Math.hypot(this.x, this.y, this.z) || 1)); } }
class Geo { constructor() { this.instanceCount = undefined; } rotateX() {} translate() {} copy() { return this; } }
class InstGeo extends Geo { isInstancedBufferGeometry = true; }
class Mat { compose(p, q, s) { this.size = s.x; this.long = s.z; this.p = {...p}; return this; } makeScale(x) { this.size = x; return this; } }
class Batch { constructor(geometry, material, max) { Object.assign(this, {geometry, count: max, at: Array(max).fill(1), instanceMatrix: {setUsage() {}}}); this.instanceColor = {}; } setMatrixAt(i, m) { this.at[i] = m.size; this.tail = Math.min(this.tail ?? 1e9, m.long ? Math.hypot(m.p.x, m.p.y, m.p.z) - 46 * m.long : 1e9); } setColorAt() {} 
  build() { this.room = this.count <= 1000 ? Math.max(this.count, 1) : Infinity; }
  drawn() { const n = this.geometry.isInstancedBufferGeometry ? this.geometry.instanceCount : Math.max(1, this.count); return this.at.slice(0, Math.min(n, this.room)).filter((s) => s > 0).length; } }
const {streak, STREAK, oursPx} = await import('../js/rules.js');
const THREE = {Vector3: Vec, Matrix4: Mat, Color: class {}, Quaternion: class { setFromUnitVectors() { return this; } }, CylinderGeometry: Geo, BoxGeometry: Geo, BufferGeometry: Geo, InstancedBufferGeometry: InstGeo, InstancedMesh: Batch, MeshBasicMaterial: class {}};
let bad = 0; const check = (ok, text) => { console.log(ok ? 'ok  ' : 'FAIL', text); if (!ok) bad++; };
{ // ours
  const s = src('guns.js'), a = s.indexOf('export function makeRounds'), body = s.slice(a, s.indexOf('\n}\n', a) + 3).replace('export ', ''), made = [];
  const makeRounds = new Function('THREE', 'HIDDEN', 'GUN', 'AIR_DRIFT', 'streak', 'STREAK', 'oursPx', body + 'return makeRounds;')(THREE, {size: 0}, {speed: 880}, 0, streak, STREAK, oursPx), r = makeRounds({add: (m) => made.push(m)});
  r.update(0, null); made.forEach((m) => m.build());
  for (let i = 0; i < 60; i++) { r.spawn(new Vec(), new Vec(0, 0, -1), true); r.update(1 / 60, null); }
  const should = r.live.filter((b) => b.tracer && b.age * 880 >= 22 && b.burn > b.age * 880).length;
  check(should > 20 && made.length === 3 && made.every((m) => m.drawn() === should), `a second of our fire: ${should} tracers burning, drawn ${made.map((m) => m.drawn()).join(', ')}`);
  check(made.every((m) => m.tail > 5), `no streak reaches back to the gunner: the nearest ends ${made[0].tail.toFixed(0)} m in front of the gun`);
  r.live.length = 0; r.view = {eye: {x: 0, y: 0, z: 0}, look: {x: 0, y: 0, z: -1}, f: 338}; for (const x of [-.335, .335]) r.spawn(new Vec(x, -.235, -1.8), new Vec(0, 0, -1), true); for (const l of made) l.tail = 1e9;
  r.update(.034); check(made[0].tail < 1.6 && made[0].tail > 1, `a fresh streak starts at the gun: ${made[0].tail.toFixed(1)} m from the eye, the barrel is seen to end at 1.3`); r.view = null;
  for (let i = 0; i < 120; i++) r.update(1 / 60, null);
  check(made.every((m) => m.drawn() === 0), 'and none once they have burned out');
}
{ // theirs: the piece of combat.js that makes the batch and the piece that fills it
  const s = src('combat.js'), a = s.indexOf('  const geo = new THREE.BoxGeometry(0.11'), make = s.slice(a, s.indexOf('scene.add(tr);', a) + 14), c = s.indexOf('      let n = 0; const seen2'), fill = s.slice(c, s.indexOf('\n', s.indexOf('trDrawn = n;', c)));
  const run = new Function('THREE', 'HIDDEN', 'shots', 'scene', 'streak', make + '\nlet trDrawn = 0; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = {x: 1, y: 1, z: 1}, thin = new THREE.Vector3(), camP = {x: 0, y: 0, z: 0}, aimD = {x: 0, y: 0, z: -1}, innerHeight = 844, camera = {fov: 60}, fwd = 0, FAT = one, HIS = 0, THEIRS = 0, SLOW = 300; for (let i = 0; i < 1024; i++) tr.setMatrixAt(i, HIDDEN);\nreturn {tr, step(dt) {' + fill + '}};'), shots = [], t = run(THREE, {size: 0}, shots, {add() {}}, streak);
  t.step(0); t.tr.build();
  for (let i = 0; i < 30; i++) { shots.push({p: new Vec(40, 0, -700), d: new Vec(0, 0, 1), life: 1.3}); t.step(1 / 60); }
  check(shots.length === 30 && t.tr.drawn() === 30, `half a second of their fire: ${shots.length} rounds in the air, drawn ${t.tr.drawn()}`);
}
{ // on the glass: a thousand rounds past the gunner's head at every angle, none wider than 6 pixels and none from beside or behind him
  const f = 844 / 2 / Math.tan(Math.PI / 6), eye = {x: 0, y: 0, z: 0}, look = {x: 0, y: 0, z: -1}; let widest = 0, dropped = 0, close = 0, seed = 9; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 * 2 - 1;
  for (let i = 0; i < 1000; i++) { const p = new Vec(rnd() * 30, rnd() * 30, rnd() * 60), d = new Vec(rnd() * .3, rnd() * .3, 1).normalize(), k = streak(p, d, 3.5, 3.5, .11, {eye, look, f}); if (!k) { dropped++; continue; }
    for (let t = -3.5; t <= 3.5; t += .25) { const q = p.clone().addScaledVector(d, t), l = Math.hypot(q.x, q.y, q.z); if (l < 8 || q.z > 0) close++; widest = Math.max(widest, .11 * k / l * f); } }
  check(widest <= STREAK.px + .01 && !close && dropped > 100, `a thousand rounds past his head: widest ${widest.toFixed(1)} pixels, ${dropped} too near or behind are not drawn`);
}
{ // and ours can be seen all the way out
  const f = 390 / 2 / Math.tan(Math.PI / 6), view = {eye: {x: 0, y: 0, z: 0}, look: {x: 0, y: 0, z: -1}, f}, px = [100, 200, 300, 500, 800].map((z) => .4 * 1.8 * streak(new Vec(1, 0, -z), new Vec(0, 0, -1), 46, 0, .4 * 1.8, view, oursPx(z)) / (z - 46) * f);
  check(px.every((w) => w >= STREAK.far - .1 && w <= STREAK.px + .1), `one of our streaks at 100, 200, 300, 500 and 800 m: ${px.map((w) => w.toFixed(1)).join(', ')} pixels wide`);
}
process.exit(bad ? 1 : 0);
