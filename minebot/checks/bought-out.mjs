// When is everything bought, and how much money sits unused? node minebot/checks/bought-out.mjs  (20 seeds, a good rule set, 10 waves)
import {createWorld, step, WAVES, WAVE_LEN, FIRST_WAVE} from '../game.js';
const RULES = [{c: 'enemy_near', a: 'SHOOT'}, {c: 'hull_low', a: 'FLEE'}, {c: 'can_build', a: 'BUILD'}, {c: 'can_upgrade', a: 'UPGRADE'}, {c: 'cargo_full', a: 'SELL'}, {c: 'always', a: 'MINE'}];
const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
const tAll = [], wAll = [], left = [], earned = [], over = [], t4 = [];
for (let seed = 1; seed <= 20; seed++) {
  const w = createWorld(seed); let all = null, wv = null, four = null;
  for (let i = 0; i < 1200 / 0.05 && !w.over; i++) {
    step(w, RULES);
    if (four === null && w.turrets.length >= 4) four = w.t;
    if (all === null && w.turrets.length >= 4 && w.turrets.every((t) => t.up)) { all = w.t; wv = w.wave; }
  }
  tAll.push(all ?? 9999); wAll.push(wv ?? 99); left.push(Math.floor(w.money)); earned.push(Math.floor(w.earned)); over.push(w.over); t4.push(four ?? 9999);
}
const f = (a, u = '') => `median ${med(a)}${u}, worst ${Math.max(...a)}${u}, best ${Math.min(...a)}${u}`;
console.log('end states:', [...new Set(over)].join(','), '| waves last', WAVES, 'x', WAVE_LEN, 's, first wave at', FIRST_WAVE, 's');
console.log('4 turrets standing at (s):', f(t4.map((x) => Math.round(x)), ' s'));
console.log('everything bought (4 turrets + 4 upgrades) at (s):', f(tAll.map((x) => Math.round(x)), ' s'), '= minute', (med(tAll) / 60).toFixed(1));
console.log('wave when everything is bought:', f(wAll));
console.log('money unused at the end:', f(left, ' $'), '| earned in the shift:', f(earned, ' $'));
