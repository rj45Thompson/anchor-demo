// The robot's own upgrades in numbers. node minebot/checks/improve.mjs   (20 seeds x rule sets x picks)
import {createWorld, step, save, IMPROVE, WAVES} from '../game.js';
const R = (list) => list.map(([c, a]) => ({c, a}));
const SETS = {
  good: R([['enemy_near', 'SHOOT'], ['hull_low', 'FLEE'], ['can_build', 'BUILD'], ['can_upgrade', 'UPGRADE'], ['can_improve', 'IMPROVE'], ['cargo_full', 'SELL'], ['always', 'MINE']]),
  middling: R([['enemy_near', 'SHOOT'], ['can_build', 'BUILD'], ['can_improve', 'IMPROVE'], ['cargo_full', 'SELL'], ['always', 'MINE']]),
};
const PICKS = {none: null, drill: 'drill', cargo: 'cargo', tracks: 'tracks', all: 'all'};
const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
for (const [sn, rules] of Object.entries(SETS)) {
  console.log(`\n== ${sn} rules`);
  console.log('pick     win%  waves  ore sold  earned $  unused $ (% of earned)  hull lost  deaths  session s');
  for (const [pn, pick] of Object.entries(PICKS)) {
    let win = 0; const waves = [], sold = [], earned = [], left = [], hull = [], deaths = [], secs = [], leftPct = [];
    for (let seed = 1; seed <= 20; seed++) {
      const w = createWorld(seed); let lost = 0, last = w.drone.hull;
      for (let i = 0; i < 1200 / 0.05 && !w.over; i++) {
        if (pick && !w.saving) { const k = pick === 'all' ? ['drill', 'cargo', 'tracks'].find((x) => !w.bot[x]) : (w.bot[pick] ? null : pick); if (k) save(w, k); }
        step(w, rules); if (w.drone.hull < last) lost += last - w.drone.hull; last = w.drone.hull;
      }
      if (w.over === 'won') win++; waves.push(w.wave); sold.push(w.sold); earned.push(w.earned); left.push(w.money); leftPct.push(w.money / Math.max(1, w.earned) * 100); hull.push(lost); deaths.push(w.deaths); secs.push(w.t);
    }
    console.log(`${pn.padEnd(8)} ${String(win * 5).padStart(4)}  ${avg(waves).toFixed(1).padStart(5)}  ${avg(sold).toFixed(0).padStart(8)}  ${avg(earned).toFixed(0).padStart(8)}  ${avg(left).toFixed(0).padStart(6)} (${avg(leftPct).toFixed(0)} %)       ${avg(hull).toFixed(0).padStart(8)}  ${avg(deaths).toFixed(1).padStart(6)}  ${avg(secs).toFixed(0).padStart(8)}`);
  }
}
