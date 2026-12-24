// How hard is it? A simulated middling player: sees a fighter after 1.2 s, tracks it with a lagging, wandering aim, fires in bursts inside 750 m, uses the gun that can reach.
// node dday/tests/middling.mjs [aim error in degrees]   prints kills and damage per attack, averaged over 40 runs
import {newBattle, stepBattle, strike, WAVES, GUN, D2R, makeRandom} from '../js/rules.js';
const ERR = (+process.argv[2] || 1.7) * D2R, dt = 1 / 60, N = 40, UNTIL = 185;
const sum = WAVES.map(() => ({kills: 0, dmg: 0, n: 0})); let lost = 0;
for (let run = 0; run < N; run++) {
  const b = newBattle(1000 + run * 17), r = makeRandom(run + 5); let look = null, seen = 0, fire = 0, wa = 0, we = 0, ta = 0, te = 0, shots = []; let cool = 0, burst = 0;
  for (let t = 0; t < UNTIL && b.phase === 'run'; t += dt) {
    const k0 = b.kills, d0 = b.damage; stepBattle(b, dt);
    const live = b.enemies.filter((e) => e.state !== 'down').sort((a, c) => Math.hypot(...a.p) - Math.hypot(...c.p)), e = live[0];
    if (e && e.id !== look) { look = e.id; seen = 0; } seen += dt;
    if (Math.floor(t * 2) !== Math.floor((t - dt) * 2)) { ta = (r() + r() - 1) * ERR * 1.6; te = (r() + r() - 1) * ERR * 1.6; }
    wa += (ta - wa) * 3 * dt; we += (te - we) * 3 * dt; burst = (burst + dt) % 2.4; cool -= dt;
    if (e && seen > 1.2 && Math.hypot(...e.p) < 750 && burst < 1.4 && cool <= 0) {
      cool = 1 / GUN.rate; const d = Math.hypot(...e.p), tf = d / GUN.speed, lead = 0.75, q = e.p.map((c, i) => c + e.v[i] * tf * lead);
      const az = Math.atan2(q[0], -q[2]) + wa, el = Math.atan2(q[1], Math.hypot(q[0], q[2])) + we, dir = [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)];
      shots.push({p: [0, 0, 0], dir, l: 1.6}, {p: [0, 0, 0], dir, l: 1.6});
    }
    shots = shots.filter((s) => { const a = s.p, c = a.map((x, i) => x + s.dir[i] * GUN.speed * dt); s.p = c; s.l -= dt; return s.l > 0 && !strike(b, a, c); });
    const w = Math.max(0, b.wave - 1); sum[w].kills += b.kills - k0; sum[w].dmg += b.damage - d0;
  }
  if (b.phase !== 'run') lost++;
}
for (let i = 0; i < 4; i++) console.log(`attack ${i + 1}: ${(sum[i].kills / N).toFixed(1)} of ${WAVES[i].n} shot down, ship damage ${(sum[i].dmg / N).toFixed(1)}`);
console.log(`runs lost in the first ${UNTIL} s: ${lost} of ${N}`);
