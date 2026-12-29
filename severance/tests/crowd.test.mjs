// node severance/tests/crowd.test.mjs
// No two big creatures stand in each other. Every fight of every level with two or more big ones is played with the real bodies, once left
// alone and once with a player who cuts back, and the distance between any two chests that can be seen is measured on every frame.
import { THREE, M, makeWorld, FLOORS, KINDS, Game, playBeat, report } from './rig.mjs';
const { ok, end } = report('crowd');
const CHEST = 0.56;   // two chests of the widest pair are this wide together, at the shoulder blades (measured on the skin: 0.17 to 0.31 each)
await M.ready(['flayed', 'bloated', 'hollow', 'gaunt', 'cantor', 'warden']);
const world = await makeWorld(false), a = new THREE.Vector3(), b = new THREE.Vector3();
for (const plan of FLOORS) {
  world.build(plan);
  for (const beat of plan.beats) {
    if ((beat.fight || []).filter((x) => !KINDS[x.kind].small).length < 2) continue;
    for (const [how, seed] of [['left alone', 5], ['left alone', 8], ['cut back', 5], ['cut back', 8]]) {
      let min = 9, what = '', close = 0, n = 0, most = 0;
      const act = how === 'cut back' ? (g, t) => { if (Math.round(t * 60) % 40 === 0) { const m = g.monsters.filter((x) => x.state === 'coming' || x.state === 'strike').sort((x, y) => y.u - x.u)[0]; if (m && m.u > 0.5) g.slash(m.id, [['lArm', 'rArm', 'torso'][n++ % 3]]); } } : (g) => { g.hp = 5; };
      const g = playBeat(world, plan, beat, { secs: 14, dt: 1 / 60, seed, act, each: (t, g, views) => {
        const up = [...views.values()].filter((v) => v.root.visible && !v.dead);
        most = Math.max(most, up.length);
        for (const v of up) v.root.updateMatrixWorld(true);
        for (let i = 0; i < up.length; i++) for (let j = 0; j < i; j++) {
          up[i].b.chest.getWorldPosition(a); up[j].b.chest.getWorldPosition(b);
          if (Math.abs(a.y - b.y) > 0.9) continue;   // one of them is still up under the ceiling, or flat on the floor
          const d = Math.hypot(a.x - b.x, a.z - b.z);
          if (d < CHEST) close++;
          if (d < min) { min = d; what = `${up[i].kind} and ${up[j].kind} at ${t.toFixed(2)} s`; }
        }
        return g.phase === 'clear' || g.phase === 'dead';
      } });
      const label = `floor ${plan.number} s=${beat.at} ${how} (seed ${seed})`;
      console.log(`  ${label}: nearest ${min.toFixed(2)} m, ${what}; ${close} frames too close, ${most} at once`);
      ok(label + ': no two chests in each other', close === 0, `${min.toFixed(2)} m, ${what}, ${close} frames`);
    }
  }
}
// and the rule behind it: the fourth waits until a place is free, and then it comes
{
  const g = new Game({ seed: 2 }); g.drain();
  g.plan = { beats: [{ at: 0, fight: ['flayed', 'gaunt', 'hollow', 'bloated'].map((kind) => ({ kind, from: 'dark', after: 0, reach: 1 })) }, { at: 999, scare: 'none' }] };
  g.step(0.02); g.hp = 99;
  for (let i = 0; i < 100; i++) g.step(0.02);
  const live = g.monsters.filter((m) => m.state !== 'dead'), wait = live.find((m) => m.slot === -1);
  ok('three places, one waits', new Set(live.map((m) => m.slot)).size === 4 && !!wait && wait.state === 'coming' && wait.u <= 0.7, live.map((m) => m.slot).join());
  for (let i = 0; i < 200 && wait && wait.state !== 'strike'; i++) { g.hp = 99; g.step(0.02); }
  ok('a place comes free: the one that waited takes it and comes', wait?.slot >= 0 && wait.state === 'strike');
}
end();
