// node severance/tests/furniture.test.mjs
// The furniture of all three floors as the game lays it out (it is the same every time): nothing sticks into a wall, nothing stands where
// you walk, and no tall creature walks its head through something that hangs. Sizes are the models' own.
import { THREE, M, makeWorld, FLOORS, KINDS, playBeat, report } from './rig.mjs';
const { ok, end } = report('furniture');
await M.ready(['flayed', 'bloated', 'hollow', 'gaunt', 'cantor', 'warden']);
const world = await makeWorld(true), p = new THREE.Vector3();
const FACE = 0.36;   // where the wall you see begins, in from the edge of the cell
// how deep in the wall a point is
function depth(x, z) {
  const has = (i, j) => world.keys.has(i + ',' + j), cx = Math.round(x / 4), cz = Math.round(z / 4);
  let d = 0;
  if (!has(cx, cz)) {
    d = 9;
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) if (has(i, j)) d = Math.min(d, Math.hypot(Math.max(0, Math.abs(x - i * 4) - 2), Math.max(0, Math.abs(z - j * 4) - 2)) + FACE);
    return d;
  }
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!has(cx + dx, cz + dz)) d = Math.max(d, dx * (x - cx * 4) + dz * (z - cz * 4) - 2 + FACE);
  return d;
}
let long = 0;
for (const plan of FLOORS) {
  world.build(plan);
  const line = []; for (let s = 0; s <= world.length; s += 0.1) line.push(world.frameAt(s).pos);
  const kinds = { floor: 0, wall: 0, ceiling: 0 }, hung = [];
  for (const q of world.zones.props) {
    const where = q.floor ? 'floor' : q.o.position.y > 2.5 ? 'ceiling' : 'wall'; kinds[where]++;
    q.o.updateMatrixWorld(true);
    let s0 = 0, best = 9; line.forEach((l, i) => { const d = Math.hypot(l.x - q.x, l.z - q.z); if (d < best) { best = d; s0 = i / 10; } });
    const near = line.slice(Math.max(0, s0 * 10 - 25 | 0), s0 * 10 + 25);
    let deep = 0, way = 9, bottom = 9, bare = 0;
    q.o.traverse((m) => {
      if (!m.isMesh) return;
      const a = m.geometry.attributes.position;
      for (let i = 0; i < a.count; i += 3) {
        p.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld);
        deep = Math.max(deep, depth(p.x, p.z)); bottom = Math.min(bottom, p.y);
        if (i % 9 === 0) for (const l of near) way = Math.min(way, Math.hypot(l.x - p.x, l.z - p.z));
        // no part of a thing on the floor may be outside the circles that keep bodies off it (but for the corners of a crate)
        if (q.floor && i % 9 === 0) bare = Math.max(bare, Math.min(...world.obstacles.map((o) => Math.hypot(o.x - p.x, o.z - p.z) - o.r)));
      }
    });
    const what = `floor ${plan.number}, ${where} piece at s=${s0.toFixed(1)}`;
    // a mask hangs ON the wall: its back is let into it on purpose
    ok(what + ': not in the wall', deep <= (where === 'wall' ? 0.16 : 0.05), deep.toFixed(2) + ' m');
    if (where !== 'ceiling') ok(what + ': not where you walk', way >= 0.5, way.toFixed(2) + ' m from the line');
    if (q.floor) ok(what + ': bodies are kept off all of it', bare < 0.22, bare.toFixed(2) + ' m of it is open');
    if (q.spots) long++;
    if (where === 'ceiling') hung.push({ q, bottom, s: s0 });
  }
  console.log(`  floor ${plan.number}: ${kinds.floor} on the floor, ${kinds.wall} on the walls, ${kinds.ceiling} hanging (at ${hung.map((h) => h.s.toFixed(1)).join(', ')})`);
  // the fights near something that hangs, with the real bodies
  for (const beat of plan.beats) {
    if (!(beat.fight || []).length && !beat.still && !beat.creep) continue;
    const close = hung.filter((h) => h.s > beat.at - 1 && h.s < beat.at + 13);
    if (!close.length || ![...(beat.fight || []), beat.still, beat.creep].some((x) => x && KINDS[x.kind].height > 1.8)) continue;
    let hit = 0, what = '';
    playBeat(world, plan, { ...beat, freeze: undefined }, { secs: 11, act: (g) => { g.hp = 5; }, each: (t, g, views) => {
      for (const v of views.values()) if (v.root.visible && !v.dead) {
        v.root.updateMatrixWorld(true);
        for (const k of ['headTop', 'head', 'neck', 'chest', 'lArm', 'rArm']) { if (!v.b[k]) continue; v.b[k].getWorldPosition(p); for (const h of close) if (p.y > h.bottom - 0.05 && Math.hypot(p.x - h.q.x, p.z - h.q.z) < h.q.o.userData.radius + 0.1) { hit++; what ||= `${v.kind}'s ${k} at ${t.toFixed(1)} s, the piece at s=${h.s.toFixed(1)}`; } }
      }
    } });
    ok(`floor ${plan.number} s=${beat.at}: nobody walks through what hangs there`, !hit, `${what}, ${hit} times`);
  }
}
ok('the lab benches are there, in the room and along the wall', long >= 4, long);
end();
