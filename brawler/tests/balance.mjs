// Street difficulty: a careful scripted player (blocks, punishes) plays each street from the start, N seeds, up to 150 s. Prints how many clear it (boss down), how many die, and where the damage came from.
//   node brawler/tests/balance.mjs [seeds]      (the duel.mjs bot)
import * as C from '../core.js';
const DT = 1 / 60, SEEDS = +process.argv[2] || 20;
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
export function street(area, seed) {
  const g = C.newGame({seed}), p = g.players[0]; C.enterArea(g, area, 4); const A = C.AREAS[area];
  const dmg = {}; let t = 0, hp0 = p.hp, peak = 0;
  for (; t < 150; t += DT) {
    const hpb = p.hp; g.events = [];
    const inp = bot(g, p, t); if (p.x < 3 || p.x > A.length - 3) inp.x = Math.sign(A.length / 2 - p.x) * 0.6;
    C.step(g, DT, [inp]);
    for (const e of g.events) if (e.type === 'hit' && e.id === p.id) { const by = e.by ?? e.src; }
    if (p.hp < hpb) { const near = g.fighters.filter((f) => f.team === 1 && f.state === 'attack').map((f) => f.kind); const k = near[0] || '?'; dmg[k] = (dmg[k] || 0) + (hpb - p.hp); }
    peak = Math.max(peak, g.fighters.filter((f) => f.team === 1 && f.state === 'attack').length);
    if (p.state === 'ko' || p.hp <= 0) return {res: 'dead', t, dmg, peak, hp: p.hp};
    if (!A.boss || g.beaten.includes(A.boss)) { if (g.spawned >= (g.progress[area] || A.total) && !g.fighters.some((f) => f.team === 1 && f.state !== 'ko')) return {res: 'clear', t, dmg, peak, hp: p.hp}; }
  }
  return {res: 'timeout', t, dmg, peak, hp: p.hp};
}
if (process.argv[1]?.endsWith('balance.mjs')) {
  for (const area of ['yards', 'market', 'ledger', 'tower']) {
    let clear = 0, dead = 0, to = 0, hp = 0, rat = 0, all = 0, bossDead = 0; const tot = {};
    for (let s = 1; s <= SEEDS; s++) { const r = street(area, s * 7919); if (r.res === 'clear') clear++; else if (r.res === 'dead') dead++; else to++; hp += r.hp; for (const [k, v] of Object.entries(r.dmg)) { tot[k] = (tot[k] || 0) + v; all += v; } }
    console.log(`${area.padEnd(7)} clear ${clear}/${SEEDS}  dead ${dead}  timeout ${to}  mean hp left ${(hp / SEEDS).toFixed(0)}  damage by: ${Object.entries(tot).map(([k, v]) => k + ' ' + (100 * v / (all || 1)).toFixed(0) + '%').join(', ')}`);
  }
}
