// node severance/tests/noclip.test.mjs
// No hand and no foot goes into the walls, claws and toes included. The real creatures play real fights at the walls of the real first floor; on
// every other frame the SKIN of their hands and feet (not the bones) is held against the wall. The bones alone were always clear: the skin
// goes on for up to 0.42 m past the wrist and the ankle.
import { THREE, M, makeWorld, FLOORS, playBeat, report } from './rig.mjs';
const { ok, end } = report('noclip');
const FACE = 0.42;   // the wall you see stands this far in from the edge of the cell (0.36, and up to 0.11 of relief)
const LIMIT = 0.08;
await M.ready(['flayed', 'hollow', 'cantor']);
const world = await makeWorld(false);

// how deep a point is in the solid part of the level
function depth(world, x, z) {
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
// some 40 points of skin on each hand and foot
const skins = new Map();
function skinOf(v) {
  if (skins.has(v)) return skins.get(v);
  const out = [];
  for (const part of ['lHand', 'rHand', 'lFoot', 'rFoot']) {
    const own = new Set(); v.b[part].traverse((o) => { if (o.isBone) own.add(o); });
    for (const mesh of v.meshes) {
      const { position: P, skinIndex: si, skinWeight: sw } = mesh.geometry.attributes, B = mesh.skeleton.bones, list = [];
      for (let i = 0; i < P.count; i++) { let s = 0; for (let j = 0; j < 4; j++) if (own.has(B[si.getComponent(i, j)])) s += sw.getComponent(i, j); if (s > 0.5) list.push(i); }
      for (let k = 0; k < list.length; k += Math.max(1, list.length / 40)) out.push([mesh, list[k | 0], part]);
    }
  }
  skins.set(v, out);
  return out;
}

// where it was worst before: the sleeper at the start of a creep, and the ones out of the dark, near the corners
const CASES = [[12, 'sleep', 1], [18, 'sleep', 1], [20, 'sleep', -1], [36, 'sleep', -1], [43, 'sleep', 1], [34, 'dark', -1], [36, 'dark', 1], [20, 'low', -1], [12, 'side-l', -1], [16, 'door-r', 1]];
const p = new THREE.Vector3();
world.build(FLOORS[0]);
for (const kind of (process.argv[2] || 'flayed,hollow,cantor').split(',')) {
  let deepest = 0, what = '', deep = 0, frames = 0;
  for (const [s, from, lane] of CASES) {
    const beat = from === 'sleep' ? { at: s, creep: { kind, length: 7 } } : { at: s, fight: [{ kind, from, after: 0, reach: 3 }] };
    let n = 0;
    playBeat(world, FLOORS[0], beat, { secs: 4.5, dt: 1 / 30, lane, each: (t, g, views) => {
      if (n++ % 2) return;
      for (const v of views.values()) {
        if (!v.root.visible || v.dead) continue;
        v.root.updateMatrixWorld(true); frames++;
        let worst = 0, wp = '';
        for (const [mesh, i, part] of skinOf(v)) { mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld); const d = depth(world, p.x, p.z); if (d > worst) { worst = d; wp = part; } }
        if (worst > LIMIT) deep++;
        if (worst > deepest) { deepest = worst; what = `${wp}, s=${s} from ${from} lane ${lane} at ${t.toFixed(2)} s`; }
      }
    } });
    skins.clear();
  }
  console.log(`  ${kind}: deepest ${deepest.toFixed(2)} m, ${deep} of ${frames} frames over the limit`);
  ok(`${kind}: no claw or toe more than ${LIMIT * 100} cm in the wall`, deepest <= LIMIT, `${deepest.toFixed(2)} m (${what}), ${deep} frames`);
}
end();
