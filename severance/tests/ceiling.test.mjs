// node severance/tests/ceiling.test.mjs
// The one that drops from the ceiling lands once and stays down: its height is followed on every frame of the drop and the walk after it.
import { M, makeWorld, FLOORS, playBeat, report } from './rig.mjs';
const { ok, end } = report('ceiling');
await M.ready(['hollow', 'flayed', 'cantor', 'bloated', 'gaunt']);
const world = await makeWorld(false);
for (const [floor, s] of [[1, 10], [2, 29], [2, 88]]) {
  world.build(FLOORS[floor]);
  const beat = { at: s, fight: FLOORS[floor].beats.find((b) => b.at === s).fight.filter((x) => x.from === 'ceiling').map((x) => ({ ...x, after: 0.1 })) };
  let landed = -1, up = 0, upAt = 0, first = 0;
  playBeat(world, FLOORS[floor], beat, { secs: 3.4, each: (t, g, views) => {
    for (const v of views.values()) {
      if (!v.root.visible || v.dead) continue;
      const y = v.root.position.y;
      first ||= y;
      if (landed < 0) { if (y < 0.25) landed = t; } else if (y > up) { up = y; upAt = t; }
    }
  } });
  ok(`floor ${floor + 1} s=${s}: it starts under the ceiling and lands`, first > 1.7 && landed > 0, `${first.toFixed(2)} m, ${landed.toFixed(2)} s`);
  ok(`floor ${floor + 1} s=${s}: and does not go back up`, up < 0.25, `${up.toFixed(2)} m up at ${upAt.toFixed(2)} s, landed at ${landed.toFixed(2)} s`);
}
end();
