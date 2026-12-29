// node severance/tests/leaving.test.mjs
// The one that lets you go walks off down the corridor, round its corners, and is far away before it is taken out.
import { THREE, M, makeWorld, FLOORS, playBeat, report } from './rig.mjs';
const { ok, end } = report('leaving');
await M.ready(['flayed', 'hollow', 'gaunt', 'bloated']);
const world = await makeWorld(false);
for (const plan of FLOORS) for (const beat of plan.beats.filter((b) => b.still)) {
  world.build(plan);
  let slow = 0, far = 0, last = null, away = 0, spin = 0, yaw = null, n = 0;
  playBeat(world, plan, beat, { secs: 14, act: (g) => { g.rand = () => 0.1; }, each: (t, g, views) => {
    for (const v of views.values()) {
      const m = g.monsters.find((x) => x.id === v.id);
      if (m?.state !== 'leave') continue;
      const q = v.root.position; n++;
      if (last) {
        const sp = Math.hypot(q.x - last.x, q.z - last.z) * 60; if (m.t > 1.2 && sp < 1.3) slow++;
        const dy = v.root.rotation.y - yaw; spin = Math.max(spin, Math.abs(Math.atan2(Math.sin(dy), Math.cos(dy))));
        // once it has turned it looks the way it walks
        if (m.t > 2) { const dir = Math.atan2(q.x - last.x, q.z - last.z) - v.root.rotation.y; away = Math.max(away, Math.abs(Math.atan2(Math.sin(dir), Math.cos(dir)))); }
      }
      last = q.clone(); yaw = v.root.rotation.y; far = Math.hypot(q.x - world.camera.position.x, q.z - world.camera.position.z);
    }
    return g.phase === 'clear';
  } });
  const what = `floor ${plan.number} s=${beat.at}`;
  ok(what + ': it left', n > 100, n);
  ok(what + ': it never walks on the spot against a wall', slow < 6, slow + ' frames');
  ok(what + ': it is far off when it goes', far > 4.6, far.toFixed(2) + ' m');
  ok(what + ': it faces the way it walks and never spins', away < 0.8 && spin < 0.15, `${away.toFixed(2)} off, ${spin.toFixed(2)} in a frame`);
}
{   // the figure far ahead on floor 2: there is wall on both sides of it
  const s = FLOORS[1].beats.find((b) => b.scare === 'figure').at;
  world.build(FLOORS[1]);
  const f = world.frameAt(s + 7.5), out = { x: 0, z: 0 }; let deep = 0, lit = 0, t = 0;
  for (; !M.crossing(t).gone && t < 5; t += 1 / 60) {
    const c = M.crossing(t), p = f.pos.clone().addScaledVector(f.right, c.x + Math.sign(c.x) * 0.45);   // its hands and feet reach this far
    if (!c.seen) continue;
    world.push(p.x, p.z, 0, out); deep = Math.max(deep, Math.hypot(out.x, out.z)); if (!c.dark) lit++;
  }
  ok('the figure never touches a wall', deep === 0, deep.toFixed(2));
  ok('and is there to be seen for about a second and a half, inside the two seconds you stand still', lit > 60 && t < 2, `${lit} frames, ${t.toFixed(2)} s`);
}
end();
