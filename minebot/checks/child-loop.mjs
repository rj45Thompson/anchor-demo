// What a child really does: start with rules a third wrong (or a third left out), and after every loss accept the ONE lesson the game offers, then go again.
// Share that has won by try 1..4, 100 seeds.   node minebot/checks/child-loop.mjs
import { createWorld, step, ACTIONS, nextLesson, applyLesson } from '../game.js';
const lcg = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
const A = Object.keys(ACTIONS);
const GOOD = [{c: 'hull_low', a: 'REPAIR'}, {c: 'cargo_full', a: 'SELL'}, {c: 'enemy_close', a: 'SHOOT'}, {c: 'can_build', a: 'BUILD'}, {c: 'always', a: 'MINE'}];
const play = (rules, seed) => { const w = createWorld(seed); for (let i = 0; i < 20 * 60 * 8 && !w.over; i++) step(w, rules, 0.05); return w; };
for (const [label, mk] of [['a third of the rules wrong', (R) => GOOD.map((r) => (R() < 1 / 3 ? {c: r.c, a: A[Math.floor(R() * A.length)]} : r))],
  ['a third left out', (R) => GOOD.map((r) => (R() < 1 / 3 ? null : r)).filter(Boolean).concat([{c: 'always', a: 'MINE'}])]]) {
  const won = [0, 0, 0, 0]; let lessons = 0;
  for (let s = 1; s <= 100; s++) {
    const R = lcg(s * 13 + 5); const rules = mk(R).map((r) => ({...r}));
    for (let t = 0; t < 4; t++) {
      const w = play(rules, s * 7 + t);
      if (w.over === 'won') { for (let k = t; k < 4; k++) won[k]++; break; }
      const l = nextLesson(rules, w.wave); if (l) { applyLesson(rules, l); lessons++; }
    }
  }
  console.log(label + ': won by try 1/2/3/4 = ' + won.join(' / ') + ' of 100 (lessons given ' + lessons + ')');
}
