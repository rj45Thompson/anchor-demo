// Whoever clears Spin Street has at least $30 (the cheapest gear) for the first buy: the last foe drops what is missing as one coin bag; a richer player gets no bag.   node brawler/tests/coinbag.mjs [runs]
import * as C from '../core.js';
const DT = 1 / 60, RUNS = +process.argv[2] || 100;
function bot(g, p, clock) {
  let e = null, bd = 1e9;
  for (const f of g.fighters) if (f.team === 1 && f.state !== 'ko' && !f.away) { const d = Math.abs(f.x - p.x) + Math.abs(f.z - p.z) * 2; if (d < bd) { bd = d; e = f; } }
  if (!e) return {x: 0.6};
  const dx = e.x - p.x, dz = e.z - p.z, beat = Math.floor(clock / 0.14) % 2 === 0;
  for (const f of g.fighters) {
    if (f.team !== 1 || f.state !== 'attack' || Math.abs(f.z - p.z) > 1) continue;
    const m = C.moveOf(f.kind, f.move), until = m.a - f.t, near = Math.abs(f.x - p.x) < m.reach * C.KINDS[f.kind].size + 0.5;
    if (near && until < 0.14 && f.t < m.b) { if ((f.x > p.x) !== (p.face > 0)) return {x: Math.sign(f.x - p.x) * 0.3}; return {block: true}; }
  }
  if (Math.abs(dz) > 0.4 || Math.abs(dx) > 1.3) return {x: Math.abs(dx) > 1.15 ? Math.sign(dx) : 0, z: Math.abs(dz) > 0.2 ? Math.sign(dz) : 0};
  if ((dx > 0) !== (p.face > 0)) return {x: Math.sign(dx) * 0.3};
  return Math.floor(clock / 2.3) % 3 === 2 ? {kick: beat} : {punch: beat};
}

let low = 0, bags = 0, min = 1e9, sum = 0, rich = 0;
for (let s = 1; s <= RUNS; s++) {
  const g = C.newGame({seed: s * 7919}), p = g.players[0]; C.enterArea(g, 'spin', 4); p.hp = 1e9;
  let t = 0, done = null, bagSeen = false, at = null;
  for (; t < 400; t += DT) {   // thirteen men now
    const inp = bot(g, p, t); if (p.x < 3 || p.x > C.AREAS.spin.length - 3) inp.x = Math.sign(C.AREAS.spin.length / 2 - p.x) * 0.6;
    if (done != null) { const c = g.coins.filter((q) => q.value).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0]; if (c) { inp.x = Math.sign(c.x - p.x) * 0.9; inp.z = Math.sign(c.z - p.z) * 0.5; delete inp.punch; } }
    p.hp = 1e9; C.step(g, DT, [inp]);   // food cuts his health back to the bar: this bot only counts money
    if (g.coins.some((c) => c.bag)) bagSeen = true;
    if (done == null && g.spawned >= C.AREAS.spin.total && !g.fighters.some((f) => f.team === 1 && f.state !== 'ko')) at = g.money + g.coins.reduce((a, c) => a + (c.value || 0), 0);
    if (done == null && g.spawned >= C.AREAS.spin.total && !g.fighters.some((f) => f.team === 1 && f.state !== 'ko')) done = t;
    if (done != null && t - done > 8) break;
  }
  const total = at ?? 0;   // money in hand plus coins on the floor at the moment the last foe falls (the floor is cleared when you leave the street)
  min = Math.min(min, total); sum += total; if (bagSeen) bags++; if (total < 30) { low++; console.log('  run', s, 'total', total); }
}
console.log(`${RUNS} runs: money + coins on the floor when the last Spin Street foe falls: min ${min}, mean ${(sum / RUNS).toFixed(0)}; under $30 in ${low}; a bag dropped in ${bags} runs`);
console.log(low === 0 ? 'ok   everybody who clears Spin Street can afford the first buy' : `FAIL ${low} runs under $30`); process.exit(low ? 1 : 0);
