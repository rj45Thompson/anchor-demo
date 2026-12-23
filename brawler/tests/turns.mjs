// The gang takes turns, and block has weight. Four Butchers around one player: never two attacking at once, starts at least 0.7 s apart.
// Blocked blows: block-stun and push-back grow with the blow (light < medium < heavy) and the blocker cannot swing out of it.   node brawler/tests/turns.mjs
import * as C from '../core.js';
const DT = 1 / 60; let bad = 0; const check = (c, w) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + w); };
{ const g = C.newGame({seed: 31}); g.spawnT = 1e9; const p = g.players[0]; p.hp = 1e6; for (const [dx, dz] of [[2.2, 0.2], [-2.2, 0], [1.6, -0.6], [-1.6, 0.6]]) C.spawnForTest(g, 'baker', p.x + dx, p.z + dz);
  let maxAt = 0, starts = [], prev = new Map();
  for (let t = 0; t < 40; t += DT) { C.step(g, DT, [{block: (t * 60 | 0) % 40 < 30}]); const att = g.fighters.filter((f) => f.team === 1 && f.state === 'attack'); maxAt = Math.max(maxAt, att.length);
    for (const f of att) if (!prev.get(f.id)) starts.push(t); for (const f of g.fighters.filter((q) => q.team === 1)) prev.set(f.id, f.state === 'attack'); }
  const gaps = starts.slice(1).map((v, i) => v - starts[i]).filter((x) => x > 0.0001); const minGap = Math.min(...gaps, 9);
  check(maxAt <= 1 && starts.length >= 5, `four Butchers: at most ${maxAt} attacking at once, ${starts.length} blows in 40 s`);
  check(minGap >= 0.65, `and their blows start at least ${minGap.toFixed(2)} s apart (0.7 s turn gap)`); }
{ const g = C.newGame({seed: 33}); C.addPlayer(g, 'dez'); C.addPlayer(g, 'mags'); g.spawnT = 1e9; g.players.forEach((q, i) => { q.hp = 1e6; q.x += i * 0.7; }); const p = g.players[0];
  for (const [dx, dz] of [[2.4, 0.2], [-2.4, 0], [1.8, -0.6], [-1.8, 0.6], [3, 0.1], [-3, -0.3]]) C.spawnForTest(g, 'baker', p.x + dx, p.z + dz);
  let maxAt = 0; for (let t = 0; t < 40; t += DT) { C.step(g, DT, g.players.map(() => ({block: (t * 60 | 0) % 40 < 30}))); maxAt = Math.max(maxAt, g.fighters.filter((f) => f.team === 1 && f.state === 'attack').length); }
  check(maxAt >= 2 && maxAt <= 3, `three heroes: up to ${maxAt} Butchers attack at once (one per hero), the street is not tame`); }
const guard = (move) => { const g = C.newGame({seed: 32}); g.spawnT = 1e9; g.fighters.filter((f) => f.team === 1).forEach((f) => { f.state = 'ko'; f.x += 50; }); const p = g.players[0]; p.hp = 1e5; p.face = 1;
  const e = C.spawnForTest(g, 'baker', p.x + 1.0, p.z); e.face = -1; Object.assign(e, {state: 'attack', move, t: C.MOVES[move].a, hits: []}); Object.assign(p, {state: 'block', t: 0.6, face: 1}); C.damage(g, p, 12, -1, 2, false, e); e.state = 'ko'; e.hp = 0; e.x += 50;
  const push = Math.abs(p.vx), stun = p.bstun; let freeAt = null; for (let t = 0; t < 1; t += 1 / 240) { C.step(g, 1 / 240, [{block: true, move: ((t * 240 | 0) % 20 < 10) ? 'jab' : 'cross'}]); if (p.state === 'attack' && freeAt === null) freeAt = t; } return {push, stun, freeAt}; };
const a = guard('jab'), b = guard('hook'), c = guard('upper');
check(a.push < b.push && b.push < c.push, `push-back grows with the blow: ${a.push.toFixed(1)} < ${b.push.toFixed(1)} < ${c.push.toFixed(1)} m/s`);
check(a.stun < b.stun && b.stun < c.stun, `block-stun grows: ${a.stun.toFixed(2)} < ${b.stun.toFixed(2)} < ${c.stun.toFixed(2)} s`);
check(a.freeAt !== null && c.freeAt !== null && c.freeAt > a.freeAt + 0.1, `the blocker swings out after the stun: ${a.freeAt?.toFixed(2)} s after a jab, ${c.freeAt?.toFixed(2)} s after an uppercut`);
console.log(bad ? `FAIL ${bad}` : 'ok   turns and block weight'); process.exit(bad ? 1 : 0);
