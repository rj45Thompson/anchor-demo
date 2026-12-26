// A player who teaches everything: what is bought when, how much money is left, who wins. node minebot/checks/buy-all.mjs  (60 seeds)
import {createWorld, step, WAVES, openImprovements, save} from '../game.js';
const RULES = [{c: 'enemy_near', a: 'SHOOT'}, {c: 'hull_low', a: 'REPAIR'}, {c: 'cargo_full', a: 'SELL'}, {c: 'can_upgrade', a: 'UPGRADE'}, {c: 'can_build', a: 'BUILD'}, {c: 'can_improve', a: 'IMPROVE'}, {c: 'always', a: 'MINE'}];
const med = (a) => a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : '-';
const won = [], lost = [], second = [], elite = [], waveEnd = [];
for (let seed = 1; seed <= 60; seed++) {
  const w = createWorld(seed); let s2 = null, el = null;
  for (let i = 0; i < 20 * 60 * 8 && !w.over; i++) {
    if (!w.saving) { const o = openImprovements(w); if (o.length) save(w, o[0]); }
    step(w, RULES, 0.05);
    if (s2 === null && w.drone2) s2 = w.wave;
    if (el === null && w.turrets.length >= 4 && w.turrets.every((t) => t.lvl > 1)) el = w.wave;
  }
  (w.over === 'won' ? won : lost).push(Math.round(w.money)); second.push(s2 ?? 99); elite.push(el ?? 99); waveEnd.push(w.wave);
}
console.log(`won ${won.length}/60, money left at the end: won median ${med(won)} (min ${Math.min(...won)}, max ${Math.max(...won)}), lost median ${med(lost)}`);
console.log(`second drone bought at wave: median ${med(second)} worst ${Math.max(...second)} | all four turrets double-barrelled at wave: median ${med(elite)} worst ${Math.max(...elite)}`);
