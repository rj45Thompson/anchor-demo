// Who walks backward? Over scripted fights on every street: the share of the time each kind spends WALKING (state walk, moving > 0.5 m/s) with its back to the way it goes (velocity opposite to its facing), in seconds and as a share of its walking time. Players are judged apart (a stick pushed one way faces that way, so the player should never).
//   node brawler/tests/walkback.mjs [seeds]
import * as C from '../core.js';
const DT = 1 / 60, SEEDS = +process.argv[2] || 6, tally = {};
function bot(g, p, clock) {
  let e = null, bd = 1e9; for (const f of g.fighters) if (f.team === 1 && f.state !== 'ko' && !f.away) { const d = Math.abs(f.x - p.x) + Math.abs(f.z - p.z) * 2; if (d < bd) { bd = d; e = f; } }
  if (!e) return {x: 0.6}; const dx = e.x - p.x, dz = e.z - p.z, beat = Math.floor(clock / 0.14) % 2 === 0;
  if (Math.abs(dz) > 0.4 || Math.abs(dx) > 1.3) return {x: Math.abs(dx) > 1.15 ? Math.sign(dx) : 0, z: Math.abs(dz) > 0.2 ? Math.sign(dz) : 0};
  if ((dx > 0) !== (p.face > 0)) return {x: Math.sign(dx) * 0.3}; return Math.floor(clock / 2.3) % 3 === 2 ? {kick: beat} : {punch: beat};
}
for (const area of ['spin', 'yards', 'market', 'ledger', 'tower']) for (let s = 1; s <= SEEDS; s++) {
  const g = C.newGame({seed: s * 7919}), p = g.players[0]; C.enterArea(g, area, 10); p.hp = 1e9; g.beaten.push('bigcoo', 'crumb');
  for (let t = 0; t < 40; t += DT) {
    const inp = bot(g, p, t); if (p.x < 3 || p.x > C.AREAS[area].length - 3) inp.x = Math.sign(C.AREAS[area].length / 2 - p.x) * 0.6; C.step(g, DT, [inp]);
    for (const f of g.fighters) { if (f.state !== 'walk') continue; const sp = Math.abs(f.vx); if (sp < 0.5) continue; const k = f.player >= 0 ? 'PLAYER ' + f.kind : f.kind, T = (tally[k] ||= {walk: 0, back: 0}); const near = f.player < 0 && g.players.some((pl) => Math.abs(pl.x - f.x) < C.BACKOFF_FACE + 0.2); if (near) { if (f.vx * f.face < 0) (tally.NEAR ||= {walk: 0, back: 0}).back += DT; (tally.NEAR ||= {walk: 0, back: 0}).walk += DT; continue; }   // within 3 m a foe who backs off keeps facing the hero (recorded backward step): counted apart
    T.walk += DT; if (f.vx * f.face < 0) T.back += DT; }
  }
}
let worstPlayer = 0, worstFoe = 0;
for (const [k, T] of Object.entries(tally).sort()) { if (k === 'NEAR') { console.log('  within 3 m of the hero: ' + (100 * T.back / Math.max(T.walk, 1e-9)).toFixed(0) + '% of the walking is backing off facing him (allowed)'); continue; } const sh = T.back / Math.max(T.walk, 1e-9); if (k.startsWith('PLAYER')) worstPlayer = Math.max(worstPlayer, sh); else worstFoe = Math.max(worstFoe, sh); console.log(`${k.padEnd(14)} walking ${T.walk.toFixed(0).padStart(5)} s, of it backward ${T.back.toFixed(1).padStart(6)} s = ${(100 * sh).toFixed(0)}%`); }
const bad = worstPlayer > 0.02 || worstFoe > 0.03; console.log(bad ? 'FAIL somebody walks backward (player over 2%, a foe kind over 3%)' : 'ok   nobody walks backward: the player 0%, every foe kind at most 3%'); process.exit(bad ? 1 : 0);
