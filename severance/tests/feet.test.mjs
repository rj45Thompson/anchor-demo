// node severance/tests/feet.test.mjs
// The big ones stand ON the floor: the lowest skin of their feet, coming at you and walking off, is neither buried nor in the air.
import { THREE, M, makeWorld, FLOORS, playBeat, report } from './rig.mjs';
const { ok, end } = report('feet');
const kinds = ['flayed', 'bloated', 'hollow', 'gaunt', 'cantor', 'warden'], p = new THREE.Vector3();
await M.ready(kinds);
const world = await makeWorld(false);
world.build(FLOORS[0]);
for (const kind of kinds) for (const how of ['coming', 'leaving']) {
  const lows = []; let n = 0, skin = null;
  playBeat(world, FLOORS[0], how === 'coming' ? { at: 26, fight: [{ kind, from: 'dark', after: 0, reach: 5 }] } : { at: 26, still: { kind, hold: 1 } }, { secs: 7, act: (g) => { g.rand = () => 0.1; }, each: (t, g, views) => {
    if (n++ % 4 || (how === 'coming' ? t < 2 || t > 5.5 : !g.monsters.some((m) => m.state === 'leave' && m.t > 1.4))) return;
    for (const v of views.values()) {
      if (!v.root.visible || v.dead) continue;
      v.root.updateMatrixWorld(true);
      if (!skin) {
        skin = [];
        const own = new Set(); for (const part of ['lFoot', 'rFoot']) v.b[part].traverse((o) => { if (o.isBone) own.add(o); });
        for (const m of v.meshes) { const { position: P, skinIndex: si, skinWeight: sw } = m.geometry.attributes, B = m.skeleton.bones; for (let i = 0; i < P.count; i += 4) { let s = 0; for (let j = 0; j < 4; j++) if (own.has(B[si.getComponent(i, j)])) s += sw.getComponent(i, j); if (s > 0.5) skin.push([m, i]); } }
      }
      lows.push(Math.min(...skin.map(([m, i]) => m.getVertexPosition(i, p).applyMatrix4(m.matrixWorld).y)));
    }
  } });
  lows.sort((a, b) => a - b);
  ok(`${kind} ${how}: its feet are on the floor`, lows.length > 20 && lows[0] > -0.06 && lows[lows.length >> 1] > -0.03 && lows[lows.length >> 1] < 0.04 && lows.at(-1) < 0.1, `lowest ${lows[0]?.toFixed(2)}, middle ${lows[lows.length >> 1]?.toFixed(2)}, highest ${lows.at(-1)?.toFixed(2)} m`);
}
end();
