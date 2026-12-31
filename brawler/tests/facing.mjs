// RJ: "enemies stuck facing backwards". Whenever an enemy is on their feet and not mid-blow, they must face the nearest player (more than half a unit away) within a quarter second.
// Since 569d3345 / e1adb2c0 (RJ 12-25: nobody walks backward) one thing is different: a foe who makes room from farther than BACKOFF_FACE (3 m) turns and WALKS that way. So facing away counts unless he is really walking where he looks.
import * as C from '../core.js';
const DT = 1 / 60; let worst = 0, who = '';
for (const area of ['spin', 'yards', 'market', 'ledger', 'tower']) for (const seed of [1, 2, 3]) {
  const g = C.newGame({seed, area}); g.beaten = ['bigcoo', 'crumb', 'auditor']; g.players[0].x = 10; const p = g.players[0];
  const away = new Map();
  for (let t = 0; t < 60 * 70; t++) {
    const x = Math.sin(t / 130) * 0.9, z = Math.cos(t / 90) * 0.5, jab = t % 25 === 0, kick = t % 140 === 0;
    p.hp = Math.max(p.hp, 60);
    C.step(g, DT, [{x, z, punch: jab, kick}]);
    for (const f of g.fighters) {
      if (f.team !== 1) continue;
      const free = ['idle', 'walk', 'block'].includes(f.state);
      const dx = p.x - f.x;
      const bad = free && Math.abs(dx) > 0.5 && p.state !== 'ko' && Math.sign(dx) !== f.face && !(f.state === 'walk' && !f.goal && Math.abs(dx) > C.BACKOFF_FACE && f.vx * f.face > 0.05);
      const a = bad ? (away.get(f.id) || 0) + DT : 0; away.set(f.id, a);
      if (a > worst) { worst = a; who = `${area} seed ${seed} ${f.kind} ${f.state} t=${t}`; }
    }
  }
}
const ok = worst < 0.25;
console.log((ok ? 'ok   ' : 'FAIL ') + `enemies on their feet face the player: longest time facing away ${worst.toFixed(2)} s (${who})`);
process.exit(ok ? 0 : 1);
