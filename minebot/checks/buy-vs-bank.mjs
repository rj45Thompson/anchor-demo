// Is buying still the better way to win, and to bank more? Four ways to play, 60 seeds each. node minebot/checks/buy-vs-bank.mjs
import {createWorld, step, openImprovements, save} from '../game.js';
const S = {c: 'enemy_near', a: 'SHOOT'}, R = {c: 'hull_low', a: 'REPAIR'}, SE = {c: 'cargo_full', a: 'SELL'}, M = {c: 'always', a: 'MINE'};
const PLAYS = {
  'bank everything (starter rules, buys nothing)': [S, R, SE, M],
  'turrets only': [S, R, SE, {c: 'can_build', a: 'BUILD'}, M],
  'turrets + upgrades (the first two steps and the third)': [S, R, SE, {c: 'can_upgrade', a: 'UPGRADE'}, {c: 'can_build', a: 'BUILD'}, M],
  'everything (turrets, upgrades, robot improvements, second drone)': [S, R, SE, {c: 'can_upgrade', a: 'UPGRADE'}, {c: 'can_build', a: 'BUILD'}, {c: 'can_improve', a: 'IMPROVE'}, M],
};
const med = (a) => a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : '-';
for (const [name, rules] of Object.entries(PLAYS)) {
  const banked = []; let won = 0, base = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const w = createWorld(seed);
    for (let i = 0; i < 20 * 60 * 8 && !w.over; i++) { if (rules.some((r) => r.a === 'IMPROVE') && !w.saving) { const o = openImprovements(w); if (o.length) save(w, o[0]); } step(w, rules, 0.05); }
    if (w.over === 'won') { won++; banked.push(Math.floor(w.money)); base += w.base.hull; }
  }
  console.log(`${name}: won ${won}/60, banked when won: median ${med(banked)}, min ${banked.length ? Math.min(...banked) : '-'}, base hull left ${won ? Math.round(base / won) : '-'}`);
}
