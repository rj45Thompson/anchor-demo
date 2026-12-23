// The ?short=1 game as rules: five small waves, an elite pack in wave 4, ends in a real win or loss.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../rules/sim.js';
import { planWave } from '../rules/threat.js';
import { newCoop, stepCoop } from '../rules/coop.js';

const G = (o = {}) => S.newGame({ short: true, seed: 7, ...o });
test('SHORT-01 the short game: 5 waves, 20 lives, 900 gold, short breaks', () => {
  const g = G(); assert.equal(g.last, 5); assert.equal(g.lives, 20); assert.equal(g.gold, 900); assert.equal(g.timer, 5);
  assert.equal(S.breakBefore(g, 1), 5); assert.equal(S.breakBefore(g, 3), 8); assert.ok(!S.newGame().opts.short);
});
test('SHORT-02 wave 4 brings one elite pack, other waves none; half the usual monsters, poured out fast', () => {
  const g = G(), p = (n) => planWave(S.waveInfo(g, n), n, 1, { short: true }), full = (n) => planWave(S.waveInfo(g, n), n, 1);
  assert.ok(p(4).queue.some((q) => q.rank === 'elite')); for (const n of [1, 2, 3, 5]) assert.ok(!p(n).queue.some((q) => q.rank !== 'wave'));
  for (const n of [1, 3, 5]) assert.ok(p(n).queue.length < full(n).queue.length * 0.7, 'wave ' + n);
  assert.ok(p(3).queue.reduce((a, q) => a + q.gap, 0) <= 6);
});
function play(g, build) {
  if (build) { let n = 0; for (let cy = 0; cy < g.board.rows && n < 9; cy++) for (let cx = 0; cx < g.board.cols && n < 9; cx++) { if (S.canPlace(g, cx, cy)) continue; if (g.board.path.some((p) => { const [a, c] = p.split(',').map(Number); return Math.abs(a - cx) + Math.abs(c - cy) === 2; }) && (cx + cy) % 2 === 0 && S.command(g, { c: 'build', type: 'CANNON', cx, cy }).ok) n++; } }
  for (let i = 0; i < 400 * S.HZ && !g.won && g.phase !== 'lost'; i++) { S.step(g); g.events.length = 0; }
  return g;
}
test('SHORT-03 a player who does nothing loses inside the game, one who builds wins (the normal win and loss paths)', () => {
  const idle = play(G(), false); assert.equal(idle.phase, 'lost'); assert.ok(idle.t < 120, 'lost after ' + idle.t);   // at 3x that is about 35 s of wall-clock
  const win = play(G(), true); assert.ok(win.won, 'completed ' + win.completed); assert.equal(win.completed, 5);
});
test('SHORT-04 co-op short: the result is c.over, with the same path as any co-op game', () => {
  const c = newCoop({ players: 2, short: true, seed: 7 }); assert.equal(c.g.last, 5); assert.equal(c.g.lives, 20);
  for (let i = 0; i < 300 * S.HZ && !c.over; i++) { stepCoop(c); c.g.events.length = 0; }
  assert.ok(c.over && c.over.won === false);
});
