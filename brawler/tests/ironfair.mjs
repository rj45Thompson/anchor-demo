// RJ's rule: no unavoidable hits. For every move of every foe: the player answers R = 0.30 s after the move begins (0.25 is a fast person) with a block, a step back, a sidestep or a jump.
// A move is FAIR if some answer works in 95% of starts: block = at most half the damage, the others = no damage. A slam (the big one) must be fully avoidable by a step, a sidestep or a jump.
//   node brawler/tests/ironfair.mjs [kind] [R]        exit 1 if any move has no working answer
import * as C from '../core.js';
C.setBelt(true);
const BEHIND = !!process.env.BEHIND, DT = 1 / 60, only = process.argv[2], R = +process.argv[3] || 0.30, K = 24; let bad = 0;
function start(kind, move, seed) {
  const g = C.newGame({seed}); C.enterArea(g, 'market', 20); const p = g.players[0]; p.hp = 1e9;
  g.fighters = g.fighters.filter((f) => f.player >= 0); g.spawnT = 1e9; g.spawned = 99;
  const dx = 4.5 + (seed % 7) * 0.3, b = C.spawnForTest(g, kind, p.x + (BEHIND ? -p.face * dx : (seed % 2 ? dx : -dx)), p.z + ((seed % 3) - 1) * 0.25); b.hp = b.max = 1e9; 
  for (let i = 0; i < 60 * 12; i++) {
    if (b.state !== 'attack') { b.goal = {move, patience: 9}; b.think = 9; }
    C.step(g, DT, [{}]);
    if (b.state === 'attack' && b.move === move && b.t < DT * 1.6) return {g, bid: b.id};
  }
  return null;
}
function replay(s, answer) {
  const g = structuredClone(s.g), p = g.players[0], b = g.fighters.find((f) => f.id === s.bid), hp0 = p.hp;
  for (let t = 0; t < 1.8; t += DT) {
    const late = t >= R, away = Math.sign(p.x - b.x) || 1;
    const inp = !late ? {} : answer === 'block' ? {block: true} : answer === 'back' ? {x: away} : answer === 'side' ? {z: p.z > 2.5 ? -1 : 1} : answer === 'jump' ? {jump: true, x: away * 0.6} : {};
    C.step(g, DT, [inp]);
  }
  return hp0 - p.hp;
}
console.log(`${BEHIND ? 'FOES BEHIND the player (a block does not cover them; they get 0.15 s more wind-up). ' : ''}R = ${R} s. Share of starts where the answer works (block: at most half the damage; others: no damage)`);
for (const [kind, k] of Object.entries(C.KINDS)) {
  if (!k.team || (only && only !== kind)) continue;
  for (const move of [...new Set(k.moves)]) {
    if (C.MOVES[move]?.dmg === 0) continue;
    const r = {none: 0, block: 0, back: 0, side: 0, jump: 0}; let n = 0, full = 0;
    for (let seed = 1; seed < 200 && n < K; seed++) {
      const s = start(kind, move, seed * 17); if (!s) continue; n++;
      const d0 = replay(s, 'none'); if (d0 <= 0) { for (const a of ['block', 'back', 'side', 'jump']) r[a]++; r.none++; continue; }   // it missed anyway
      if (replay(s, 'block') <= d0 * 0.55) r.block++; for (const a of ['back', 'side', 'jump']) if (replay(s, a) <= 0) r[a]++;
    }
    if (!n) { console.log(`${kind}.${move}: never started`); continue; }
    const mo = C.moveOf ? C.moveOf(kind, move) : C.MOVES[move], big = move === 'slam' || move === 'breaker', ok = big ? Math.max(r.back, r.side, r.jump) : Math.max(BEHIND ? 0 : r.block, r.back, r.side, r.jump);
    const fair = ok / n >= 0.95; if (!fair) bad++;
    console.log(`${fair ? 'ok  ' : 'FAIL'} ${kind}.${move}`.padEnd(22) + ` wind-up ${mo.a.toFixed(2)} s dmg ${String(mo.dmg).padStart(2)}  ` + ['block', 'back', 'side', 'jump'].map((a) => `${a} ${(100 * r[a] / n).toFixed(0)}%`).join('  ') + `  (n ${n})`);
  }
}
console.log(bad ? `FAIL ${bad} moves have no working answer` : 'ok   every move has an answer'); process.exit(bad ? 1 : 0);
