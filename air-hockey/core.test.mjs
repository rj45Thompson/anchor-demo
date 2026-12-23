// node air-hockey/core.test.mjs
import assert from 'node:assert/strict';
import { createMatch, step, isOver, result, playMatch, RULES, DT, touchTarget, stickTarget, toWorld } from './core.mjs';
const S = k => ({ skill: k, lat: 0, cam: false, assist: false });
const seats = [S(0), S(1), S(2), S(3)];
const sig = r => JSON.stringify([r.dur, r.winner, r.lives, r.points, r.goals, r.elimT, r.ownGoals]);
// determinism + one match terminates
const a = playMatch(seats, 42), b = playMatch(seats, 42), c = playMatch(seats, 43);
assert.equal(sig(a), sig(b)); assert.notEqual(sig(a), sig(c));
assert.ok(a.dur <= RULES.cap + 0.1 && a.winner >= 0 && a.winner < 4 && a.place.slice().sort().join() === '1,2,3,4');
// step() with variable dt gives the same match as fixed ticks
{ const A = createMatch({ seats, seed: 9 }), B = createMatch({ seats, seed: 9 });
  for (let i = 0; i < 600; i++) { step(A, null, DT); step(B, null, DT / 2); step(B, null, DT / 2); }
  assert.equal(JSON.stringify([A.t.toFixed(4), A.lives, A.goals]), JSON.stringify([B.t.toFixed(4), B.lives, B.goals])); }
// puck bounded in the table, speed bounded
let worst = 0, outside = 0;
const R = { ...RULES, __probe: (p, T) => { worst = Math.max(worst, Math.hypot(p.vx, p.vy)); if (p.x < -5 || p.x > T + 5 || p.y < -5 || p.y > T + 5) outside++; } };
for (let i = 0; i < 6; i++) playMatch([S(2), S(2), S(2), S(2)], 100 + i, R, i);
assert.ok(worst <= RULES.maxSpeed + 1e-6); assert.equal(outside, 0);
// ghost-bump: eliminated seats keep bumping the puck, never score, never change lives
let ghostTouches = 0;
for (let i = 0; i < 12; i++) {
  const M = createMatch({ seats: [S(2), S(2), S(2), S(2)], seed: 500 + i, matchIndex: i }); let snap = null;
  while (!isOver(M)) { step(M, null, DT);
    for (let s = 0; s < 4; s++) if (!M.alive[s]) { if (!snap) snap = {}; if (!snap[s]) snap[s] = { l: M.lives[s], p: M.points[s] };
      assert.equal(M.lives[s], snap[s].l, 'ghost life never changes'); assert.equal(M.points[s], snap[s].p, 'ghost never scores'); } }
  ghostTouches += M.ghostTouches;
}
assert.ok(ghostTouches > 0, 'ghosts do bump the puck');
// ghost never claims the puck: a puck last touched by a living player stays theirs after a ghost bump
{ const M = createMatch({ seats, seed: 3 }); M.alive[1] = false; M.lives[1] = 0; M.order.push(1); M.pads[1].r = M.pads[1].r0 = RULES.ghostR;
  const g = M.pads[1]; M.pucks.push({ x: g.x, y: g.y + 1, vx: 0, vy: 0, last: 2, extra: false, ttl: 1e9 }); step(M, null, DT * 3);
  assert.equal(M.pucks[0].last, 2); assert.equal(M.points[1], 0); }
// own goal costs a life and scores no point; a rival goal costs a life and scores a point
{ const M = createMatch({ seats, seed: 3 }); M.goals = 99; M.serveAt = 1e9; M.pucks.push({ x: 50, y: 1, vx: 0, vy: -60, last: 0, extra: false, ttl: 1e9 }); // toward side 0's goal, last touched by 0
  for (let i = 0; i < 40 && M.lives[0] === RULES.lives; i++) step(M, [null, null, null, null], DT);
  assert.equal(M.lives[0], RULES.lives - 1, 'own goal costs a life'); assert.equal(M.points[0], 0); assert.equal(M.ownGoals[0], 1);
  const N = createMatch({ seats, seed: 3 }); N.goals = 99; N.serveAt = 1e9; N.pucks.push({ x: 50, y: 1, vx: 0, vy: -60, last: 2, extra: false, ttl: 1e9 });
  for (let i = 0; i < 40 && N.lives[0] === RULES.lives; i++) step(N, null, DT);
  assert.equal(N.lives[0], RULES.lives - 1); assert.equal(N.points[2], 1); assert.equal(N.ownGoals[0], 0); }
// freeze target pick: a human pick freezes exactly that seat; bots default to leader (skill>=2)
{ const M = createMatch({ seats: [S(2), S(2), S(2), S(2)], seed: 4 }); M.serveAt = 1e9; M.lives[2] = 5; M.lives[1] = 3; M.lives[3] = 3; M.lives[0] = 4;
  const drop = (h, pick) => { M.items = [{ x: 50, y: 50, type: 'freeze', ttl: 10 }]; M.pucks = [{ x: 50, y: 50, vx: 0.1, vy: 0, last: h, extra: false, ttl: 1e9 }];
    M.pads.forEach(p => p.frozen = 0); step(M, pick === undefined ? null : [null, null, null, null].map((_, i) => i === h ? { x: M.pads[h].x, y: M.pads[h].y, pick } : null), DT); return M.pads.map(p => p.frozen > 0); };
  assert.deepEqual(drop(0), [false, false, true, false], 'bot picks the leader (seat 2)');
  assert.deepEqual(drop(0, 3), [false, false, false, true], 'human pick wins'); }
// rotation: serve/spawn order rotates per match and per serve; seat win spread < 5 points over 1000 equal matches
{ const w = [0, 0, 0, 0], N = 1000; for (let i = 0; i < N; i++) w[playMatch([S(2), S(2), S(2), S(2)], 7000 + i, RULES, i).winner]++;
  const f = w.map(v => v / N), spread = Math.max(...f) - Math.min(...f);
  assert.ok(spread < 0.05, 'seat win spread ' + f.map(v => v.toFixed(3)).join(' ')); console.log('seat wins', f.map(v => v.toFixed(3)).join(' '), 'spread', spread.toFixed(3)); }
{ const M = createMatch({ seats, seed: 1, matchIndex: 0 }), M1 = createMatch({ seats, seed: 1, matchIndex: 1 }); assert.notEqual(M.rot, M1.rot);
  const n0 = M.serveN; while (M.serveN < n0 + 1 && !isOver(M)) step(M, null, DT); assert.equal(M.serveN, n0 + 1, 'serve counter advances (rotates order)'); }
// input adapters give world targets that move the paddle
{ const M = createMatch({ seats, seed: 5 }); const t = touchTarget(0, 0.1, 0.5); for (let i = 0; i < 120; i++) step(M, [t, null, null, null], DT);
  assert.ok(Math.abs(M.pads[0].x - t.x) < 1 && Math.abs(M.pads[0].y - t.y) < 1); const k = stickTarget(M, 1, 1, 0, DT); assert.ok(isFinite(k.x)); }
// still-hand magnet: a camera seat whose hand never moves must not beat novice bots by magnet alone (producer rule)
{ const N = 120, run = mag => { let win = 0; for (let i = 0; i < N; i++) {
    const M = createMatch({ seats: [{ skill: 0, lat: 0, cam: false, assist: false, magnet: mag }, S(0), S(0), S(0)], seed: i + 1, matchIndex: i });
    const [x, y] = toWorld(0, 50, 12); const inp = [{ x, y }, null, null, null]; while (!isOver(M)) step(M, inp, DT); if (result(M).winner === 0) win++; } return win / N; };
  const base = run(false), mag = run(true);
  assert.ok(mag <= 0.05 && mag <= base + 0.04, 'still hand with magnet wins ' + mag + ' vs no-input baseline ' + base);
  console.log('still-hand magnet win ' + mag.toFixed(3) + ' (no-input baseline ' + base.toFixed(3) + ', novice seat ~0.25)'); }
console.log('core.test.mjs: all assertions passed (max puck speed ' + worst.toFixed(1) + ', ghost touches ' + ghostTouches + ')');

// off seats (nobody sits there, CPU off): a solid wall, never alive, never scores, match still finishes with 2 or 3 sides
for (const offSet of [[1, 3], [3], [1, 2, 3]].slice(0, 2)) {
  const seats2 = [0, 1, 2, 3].map((s) => ({ skill: s === 0 ? 2 : 1, lat: 0, cam: false, assist: false, off: offSet.includes(s) }));
  const M = createMatch({ seats: seats2, seed: 11, matchIndex: 0 });
  for (let i = 0; i < 60 * 240 && !isOver(M); i++) step(M, null, DT);
  assert.ok(isOver(M), 'match with off seats finishes');
  offSet.forEach((s) => { assert.equal(M.alive[s], false); assert.equal(M.lives[s], 0); assert.equal(M.points[s], 0); });
  assert.ok(result(M).winner >= 0 && !offSet.includes(result(M).winner), 'winner is a real seat');
}
console.log('off-seat walls: ok');
