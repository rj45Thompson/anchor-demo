// The average gunner over the whole raid, from the rules alone: does a change to what counts as a hit make it too easy? He sees a fighter after 1.2 s, follows with a lagging, wandering
// aim, fires 1.4 s bursts inside 750 m. The clock runs on when the sky is empty, as in the game, so an easier raid is also a shorter one.
// node dday/tests/average.mjs [phone|pc] [drawn|8m] [health x] [aim error in degrees] [runs]
import * as R from '../js/rules.js';
export function raid({small = true, drawn = true, hp = 1, err = 1.7, runs = 40} = {}) {
  const dt = 1 / 60, ERR = err * R.D2R, base = {...R.ENEMY.hp}, sum = {fired: 0, hit: 0, kills: 0, came: 0, life: 0, dead: 0, secs: 0, dmg: 0, lost: 0};
  for (const k in base) R.ENEMY.hp[k] = Math.round(base[k] * hp);
  for (let run = 0; run < runs; run++) {
    const b = R.newBattle(1000 + run * 17), r = R.makeRandom(run + 5), size = drawn ? (d) => R.drawnSize(d, small) : undefined, met = new Map(); let look = null, seen = 0, wa = 0, we = 0, ta = 0, te = 0, shots = [], cool = 0, burst = 0, t = 0, az = 0, el = 0;
    for (; b.t < R.TARGET_AT && b.phase === 'run' && t < 500; t += dt) {
      const d0 = b.damage; R.stepBattle(b, dt); R.stepLull(b, dt); R.stepSky(b, dt, {az, el, half: small ? 0.75 : 0.74}); sum.dmg += Math.max(0, b.damage - d0);
      const live = b.enemies.filter((e) => e.state !== 'down').sort((x, y) => Math.hypot(...x.p) - Math.hypot(...y.p)), e = live[0];
      for (const x of live) if (Math.hypot(...x.p) < 750 && !met.has(x.id)) met.set(x.id, t);
      if (e && e.id !== look) { look = e.id; seen = 0; } seen += dt;
      if (Math.floor(t * 2) !== Math.floor((t - dt) * 2)) { ta = (r() + r() - 1) * ERR * 1.6; te = (r() + r() - 1) * ERR * 1.6; }
      wa += (ta - wa) * 3 * dt; we += (te - we) * 3 * dt; burst = (burst + dt) % 2.4; cool -= dt;
      if (e) {
        const d = Math.hypot(...e.p), q = e.p.map((c, i) => c + e.v[i] * d / R.GUN.speed * 0.75); az = Math.atan2(q[0], -q[2]) + wa; el = Math.atan2(q[1], Math.hypot(q[0], q[2])) + we;
        if (seen > 1.2 && d < 750 && burst < 1.4 && cool <= 0) { cool = 1 / R.GUN.rate; const dir = [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)]; for (let i = 0; i < 2; i++) { shots.push({p: [0, 0, 0], dir, l: 1.6}); sum.fired++; } }
      }
      shots = shots.filter((s) => { const a = s.p, c = a.map((x, i) => x + s.dir[i] * R.GUN.speed * dt); s.p = c; s.l -= dt; if (s.l <= 0) return false; const h = R.strike(b, a, c, size); if (!h) return true; sum.hit++; if (h.kill && met.has(h.id)) { sum.life += t - met.get(h.id); sum.dead++; } return false; });
    }
    sum.kills += b.kills; sum.came += met.size; sum.secs += t; if (b.phase === 'lost' || b.phase === 'falling') sum.lost++;
  }
  Object.assign(R.ENEMY.hp, base);
  return {rate: sum.hit / sum.fired * 100, kills: sum.kills / runs, came: sum.came / runs, life: sum.life / sum.dead, secs: sum.secs / runs, dmg: sum.dmg / runs, lost: sum.lost, runs};
}
if (process.argv[1]?.endsWith('average.mjs')) {
  const [form = 'phone', how = 'drawn', hp = 1, err = 1.7, runs = 40] = process.argv.slice(2), o = raid({small: form === 'phone', drawn: how !== '8m', hp: +hp, err: +err, runs: +runs});
  console.log(`${form.padEnd(5)} ${how.padEnd(5)} health x${hp} aim ${err}: rounds that hit ${o.rate.toFixed(1)} % | shot down ${o.kills.toFixed(1)} of ${o.came.toFixed(1)} that came near | one lives ${o.life.toFixed(1)} s after coming near | raid ${o.secs.toFixed(0)} s | ship damage ${o.dmg.toFixed(0)} | ship lost ${o.lost} of ${o.runs}`);
}
