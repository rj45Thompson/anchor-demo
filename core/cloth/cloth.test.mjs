// core/cloth in node, no browser: node core/cloth/cloth.test.mjs
import {Cloth, STEP} from './cloth.js';
import {makeClothMesh} from './three.js';

let bad = 0;
const check = (c, what) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + what); };
const run = (cloth, seconds) => { for (let i = 0; i < Math.round(seconds / STEP); i++) cloth.step(STEP); };
const finite = (cloth) => cloth.pos.every(Number.isFinite);
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const inside = (cloth, fn) => { for (let i = 0; i < cloth.count; i++) { const e = fn(cloth.pos[i * 3], cloth.pos[i * 3 + 1], cloth.pos[i * 3 + 2]); if (e > 0) return e; } return 0; };

// a cape: top row pinned across the shoulders
const cape = (opts = {}) => {
  const c = new Cloth({cols: 12, rows: 16, width: 0.6, height: 0.9, origin: [0, 1.5, 0], ...opts});
  c.pinTopEdge(-0.3, 1.5, 0, 0.3, 1.5, 0);
  return c;
};

// ---- the same inputs give the same cloth
{
  const a = cape({seed: 7}), b = cape({seed: 7}), d = cape({seed: 8});
  for (const c of [a, b, d]) { c.setWind(2, 0, 3, 0.8); run(c, 4); }
  check(same(a.pos, b.pos), 'determinism: same seed and inputs give identical points');
  check(!same(a.pos, d.pos), 'determinism: another seed gives another gust pattern');
}

// ---- hanging still
{
  const c = cape(); run(c, 8);
  const bottom = c.pos[(c.rows - 1) * c.cols * 3 + 1 + 5 * 3];
  check([0, 5, 11].every((i) => c.pos[i * 3] === (-0.3 + 0.6 * i / 11) || Math.abs(c.pos[i * 3] - (-0.3 + 0.6 * i / 11)) < 1e-6), 'pins: pinned points stay where they were put');
  check(c.maxSpeed() < 0.02, `settling: with no wind a cape comes to rest (fastest point ${c.maxSpeed().toFixed(4)} m/s)`);
  check(bottom < 1.5 - 0.9 * 0.97 && bottom > 1.5 - 0.9 * 1.12, `hanging: it hangs about its own length, no more (bottom at ${bottom.toFixed(3)} for 0.6 expected)`);
  check(c.maxStretch() < 0.1, `stretch: no link is more than 10% too long at rest (${(c.maxStretch() * 100).toFixed(1)}%)`);
}

// ---- wind
{
  const calm = cape(), windy = cape();
  windy.setWind(0, 0, 6, 0.6);
  run(calm, 4); run(windy, 4);
  const meanZ = (c) => { let s = 0; for (let i = 0; i < c.count; i++) s += c.pos[i * 3 + 2]; return s / c.count; };
  check(Math.abs(meanZ(calm)) < 0.03, `wind: without wind the cape stays flat (${meanZ(calm).toFixed(3)} m)`);
  check(meanZ(windy) > 0.12, `wind: a wind along +z carries it that way (${meanZ(windy).toFixed(3)} m)`);
  const flag = new Cloth({cols: 14, rows: 9, width: 1.4, height: 0.9, plane: 'xy'});
  flag.pinLeftEdge(0, 3, 0, 0, 2.1, 0);
  flag.setWind(0, 0, 5, 0.5); run(flag, 6);
  let far = 0; for (let c = 0; c < flag.cols; c++) far = Math.max(far, Math.abs(flag.pos[(4 * flag.cols + c) * 3 + 2]));
  check(flag.maxStretch() < 0.15 && far > 0.1, `flag: it streams out from its pole and does not tear (stretch ${(flag.maxStretch() * 100).toFixed(1)}%, billow ${far.toFixed(2)} m)`);
}

// ---- collision
{
  // a net pinned all round at 0.8 m, with a ball lifted up underneath it: the net must tent over the ball and never let it through
  const net = new Cloth({cols: 14, rows: 14, width: 1.2, height: 1.2, plane: 'xz', origin: [0, 0.8, -0.6]});
  for (let r = 0; r < 14; r++) for (let c = 0; c < 14; c++) if (r === 0 || c === 0 || r === 13 || c === 13) net.pin(net.index(c, r), net.pos[net.index(c, r) * 3], 0.8, net.pos[net.index(c, r) * 3 + 2]);
  const ball = net.addSphere(0.03, 0.3, 0.03, 0.5);
  let worst = 0;
  for (let i = 0; i < 480; i++) {
    net.moveSphere(ball, 0.03, 0.3 + Math.min(1, i / 120) * 0.1, 0.03);
    net.step(STEP);
    const by = ball.y; worst = Math.max(worst, inside(net, (x, y, z) => Math.max(0, 0.5 - Math.hypot(x - 0.03, y - by, z - 0.03) - 0.001)));
  }
  let top = -9; for (let i = 0; i < net.count; i++) top = Math.max(top, net.pos[i * 3 + 1]);
  check(worst === 0 && finite(net), `sphere: a ball pushed up under a net never gets through it (deepest ${(worst * 1000).toFixed(1)} mm)`);
  check(top > 0.88 && top < 1.0 && net.maxSpeed() < 0.3, `sphere: the net tents over the top and settles there (top ${top.toFixed(2)} m, speed ${net.maxSpeed().toFixed(2)})`);

  const c = cape({seed: 3});
  const body = c.addCapsule(0, 0.4, -0.1, 0, 1.45, -0.1, 0.18);
  c.setWind(0, 0, -4, 0.7);   // a wind pushing the cape into the body
  let worstBody = 0;
  for (let i = 0; i < 360; i++) { c.step(STEP); worstBody = Math.max(worstBody, inside(c, (x, y, z) => {
    const t = Math.min(1, Math.max(0, (y - 0.4) / 1.05)); return Math.max(0, 0.18 - Math.hypot(x, y - (0.4 + 1.05 * t), z + 0.1) - 0.0001);
  })); }
  check(worstBody < 0.01, `capsule: a cape blown into a body stays outside it (deepest ${(worstBody * 1000).toFixed(1)} mm)`);
  c.removeCollider(body);
  check(c.colliders.length === 0, 'collider: a collider can be removed');

  const floor = cape({floorY: 0.3, seed: 2});
  run(floor, 4);
  let low = 9; for (let i = 0; i < floor.count; i++) low = Math.min(low, floor.pos[i * 3 + 1]);
  check(low >= 0.3 - 1e-4, `floor: nothing goes through a floor (lowest ${low.toFixed(3)})`);
}

// ---- a character running: the pins move every frame
{
  const c = cape({seed: 5}); c.addCapsule(0, 0.4, -0.25, 0, 1.2, -0.25, 0.2); c.setWind(0, 0, -2, 0.3);
  let maxLag = 0;
  for (let i = 0; i < 1200; i++) {
    const x = Math.sin(i * 0.03) * 1, z = i * 0.05;   // 3 m/s forward, swerving a metre each way
    c.pinTopEdge(x - 0.3, 1.5, z, x + 0.3, 1.5, z);
    c.moveCapsule(c.colliders[0], x, 0.4, z - 0.25, x, 1.45, z - 0.25);
    c.step(STEP);
    for (let p = 0; p < c.count; p++) maxLag = Math.max(maxLag, Math.hypot(c.pos[p * 3] - x, c.pos[p * 3 + 1] - 1.5, c.pos[p * 3 + 2] - z));
  }
  check(finite(c) && maxLag < 2.2, `moving pins: a cape on a running body trails it by at most ${maxLag.toFixed(2)} m, never explodes`);
  check(c.maxStretch() < 0.3, `moving pins: stretch stays bounded while running (${(c.maxStretch() * 100).toFixed(1)}%)`);
}

// ---- which way is the front: the normals face the way the triangles are wound (front = +z for a hanging cloth, +y for a flat one)
{
  const hang = cape(), flat = new Cloth({cols: 5, rows: 5, plane: 'xz'});
  const n = hang.computeNormals(new Float32Array(hang.count * 3)), m = flat.computeNormals(new Float32Array(flat.count * 3));
  check(n[2] > 0.99 && m[1] > 0.99, 'normals: a hanging cloth faces +z and a flat one faces up, the same way its triangles face');
  const idx = hang.indices(), P = hang.pos, a0 = idx[0] * 3, b0 = idx[1] * 3, c0 = idx[2] * 3;
  const e1 = [P[b0] - P[a0], P[b0 + 1] - P[a0 + 1], P[b0 + 2] - P[a0 + 2]], e2 = [P[c0] - P[a0], P[c0 + 1] - P[a0 + 1], P[c0 + 2] - P[a0 + 2]];
  check(e1[0] * e2[1] - e1[1] * e2[0] > 0, 'triangles: wound counter-clockwise seen from the front');
}

// ---- tearing
{
  const c = cape(); c.setWind(0, 0, 3, 0.3);
  const n = c.cutBox(3, 6, 7, 11);
  run(c, 2);
  const mid = c.index(5, 8), edge = c.index(1, 8);
  check(n > 10, `tear: cutBox cuts the links around a patch (${n})`);
  check(c.cut(c.index(0, 0), c.index(1, 0)) > 0 && c.cut(0, 5) === 0, 'tear: cut() removes the links between two neighbours, and nothing for strangers');
  check(finite(c) && c._dist(mid, edge) > 0, 'tear: the cloth keeps running after a tear');
}

// ---- a long run
{
  const c = cape({seed: 11}); c.addSphere(0, 1, -0.2, 0.25); c.setWind(3, 1, 4, 1);
  for (let i = 0; i < 30000; i++) { if (i % 90 === 0) c.pinTopEdge(-0.3 + Math.sin(i) * 0.2, 1.5, 0, 0.3 + Math.sin(i) * 0.2, 1.5, 0); c.step(STEP); }
  check(finite(c) && c.maxStretch() < 0.4, `long run: 8 minutes of simulated time with jerked pins and gusts, still finite (stretch ${(c.maxStretch() * 100).toFixed(0)}%)`);
  const long = cape(); long.step(5);   // a frame hitch must not make it jump
  check(finite(long) && long.maxStretch() < 0.15, 'hitch: one 5-second frame is capped and does not blow up');
}

// ---- speed: a 12 x 16 cape with a body and wind
{
  const c = cape({seed: 1}); c.addCapsule(0, 0.4, -0.25, 0, 1.2, -0.25, 0.2); c.addSphere(0, 1.55, -0.25, 0.12); c.setWind(1, 0, 3, 0.5);
  for (let i = 0; i < 300; i++) c.step(STEP);   // warm up
  let us = 1e9;   // the best of five runs: another program on the machine can only make a run slower
  for (let r = 0; r < 5; r++) { const t0 = performance.now(); for (let i = 0; i < 1000; i++) c.step(STEP); us = Math.min(us, (performance.now() - t0)); }
  console.log(`  one step of a 12 x 16 cape (${c.links} links, 2 colliders, wind): ${us.toFixed(1)} microseconds here`);
  check(us < 75, `speed: under 75 us here, which is 0.3 ms on a CPU four times slower (${us.toFixed(1)} us)`);
}

// ---- the three.js adapter, with a stand-in for the parts of r128 it uses
{
  const made = [];
  class BufferAttribute { constructor(array, size) { Object.assign(this, {array, itemSize: size, needsUpdate: false}); } setUsage(u) { this.usage = u; return this; } }
  class BufferGeometry { constructor() { this.attributes = {}; this.disposed = false; } setAttribute(n, a) { this.attributes[n] = a; return this; } setIndex(i) { this.index = i; return this; } computeBoundingSphere() { this.sphere = true; } dispose() { this.disposed = true; } }
  class Mesh { constructor(g, m) { Object.assign(this, {geometry: g, material: m, frustumCulled: true}); made.push(this); } }
  const THREE = {BufferAttribute, BufferGeometry, Mesh, DynamicDrawUsage: 35048};
  const c = cape(); const m = makeClothMesh(THREE, c, {name: 'material'});
  c.setWind(0, 0, 4, 0.5); c.step(0.2); m.update();
  check(m.geometry.attributes.position.array === c.positions && m.geometry.attributes.position.needsUpdate, 'three adapter: the mesh draws straight from the cloth points, flagged for upload');
  check(m.geometry.attributes.normal.array.length === c.count * 3 && m.geometry.attributes.uv.array.length === c.count * 2 && m.geometry.index.array.length === 11 * 15 * 6, 'three adapter: it has normals, uvs and triangles');
  check(m.frustumCulled === false, 'three adapter: it is never culled by its stale starting box');
  m.dispose();
  check(m.geometry.disposed, 'three adapter: dispose() frees the geometry');
}

console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
