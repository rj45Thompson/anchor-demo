// 2 and 3 foes striking together, from both sides, with start offsets 0 to 0.6 s between them: the game must keep their blows' contact times at least 0.35 s apart (the later foe waits),
// so one answer at a time is enough. Printed: the smallest gap between two foes' contact times, and the share of damage a block raised 0.30 s after the first blow began lets through.
//   node brawler/tests/ironmulti.mjs      exit 1 if two contacts come closer than 0.35 s
import * as C from '../core.js';
C.setBelt(true);
const DT = 1 / 60; let bad = 0, worst = 9;
function run(n, sides, off, seed, block) {
  const g = C.newGame({seed}); C.enterArea(g, 'market', 20); const p = g.players[0]; p.hp = 1e9;
  g.fighters = g.fighters.filter((f) => f.player >= 0); g.spawnT = 1e9; g.spawned = 99; g.beaten.push('crumb');
  const foes = []; for (let i = 0; i < n; i++) { const side = sides[i % sides.length], f = C.spawnForTest(g, 'baker', p.x + side * (2.4 + i * 0.5), p.z + (i - 1) * 0.1); f.hp = f.max = 1e9; foes.push(f); }
  const contacts = []; let first = null, hp0 = p.hp;
  for (let t = 0; t < 6; t += DT) {
    foes.forEach((f, i) => { if (t >= i * off && f.state !== 'attack' && !f.goal) { f.goal = {move: ['jab', 'kick', 'upper'][i % 3], patience: 9}; f.think = 9; } });
    g.events = []; const late = first != null && t >= first + 0.3;
    C.step(g, DT, [block && late ? {block: true} : {}]);
    for (const e of g.events) if (e.type === 'swing' && e.id !== p.id) { if (first == null) first = t; contacts.push(t + e.wind); }
  }
  contacts.sort((a, b) => a - b); let gap = 9; for (let i = 1; i < contacts.length; i++) gap = Math.min(gap, contacts[i] - contacts[i - 1]);
  return {gap, loss: hp0 - p.hp, blows: contacts.length};
}
for (const n of [2, 3]) for (const sides of [[1], [-1], [1, -1]]) for (const off of [0, 0.15, 0.3, 0.6]) {
  let gap = 9, loss = 0, none = 0, blows = 0;
  for (let seed = 1; seed <= 12; seed++) { const r = run(n, sides, off, seed * 7, true), q = run(n, sides, off, seed * 7, false); gap = Math.min(gap, r.gap); loss += r.loss; none += q.loss; blows += r.blows; }
  worst = Math.min(worst, gap); const ok = gap >= 0.35 - 1e-3; if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${n} foes, sides ${sides.join('/')}, offset ${off.toFixed(2)} s: closest contacts ${gap > 8 ? '-' : gap.toFixed(2) + ' s'}, a block 0.3 s after the first blow lets ${(100 * loss / Math.max(1, none)).toFixed(0)}% of the damage through (${blows} blows)`);
}
console.log(bad ? `FAIL ${bad} combinations with two blows closer than 0.35 s` : `ok   every combination keeps its contacts >= 0.35 s apart (smallest ${worst.toFixed(2)} s)`); process.exit(bad ? 1 : 0);
