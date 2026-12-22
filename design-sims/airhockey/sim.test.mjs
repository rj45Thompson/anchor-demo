// node design-sims/airhockey/sim.test.mjs
import assert from 'node:assert/strict';
import { runMatch, runAll, RULES, buildPlan } from './sim.mjs';
const S = k => ({ skill: k, lat: 0, cam: false, assist: false });
const seats = [S(0), S(1), S(2), S(3)];
// determinism: same seed -> identical result
const a = runMatch(seats, 42), b = runMatch(seats, 42), c = runMatch(seats, 43);
assert.equal(JSON.stringify([a.dur, a.winner, a.lives, a.points, a.goals, a.elimT]), JSON.stringify([b.dur, b.winner, b.lives, b.points, b.goals, b.elimT]));
assert.notEqual(JSON.stringify([a.dur, a.goals]), JSON.stringify([c.dur, c.goals]), 'different seed should differ');
// one match terminates within cap, and ends with a winner or a counted tie/cap
assert.ok(a.dur <= RULES.cap + 0.1 && a.winner >= 0 && a.winner < 4);
assert.ok(a.place.slice().sort().join() === '1,2,3,4');
// physics sanity via a probe: puck stays inside the table and speed bounded (hook counts per-step violations)
let worst = 0, outside = 0;
const R = { ...RULES, __probe: (p, T) => { const sp = Math.hypot(p.vx, p.vy); if (sp > worst) worst = sp; if (p.x < -RULES.puckR * 2 || p.x > T + RULES.puckR * 2 || p.y < -RULES.puckR * 2 || p.y > T + RULES.puckR * 2) outside++; } };
for (let i = 0; i < 6; i++) runMatch([S(2), S(2), S(2), S(2)], 100 + i, R);
assert.ok(worst <= RULES.maxSpeed + 1e-6, 'puck speed bounded, saw ' + worst);
assert.equal(outside, 0, 'puck never leaves the table (goals remove it within 2 radii)');
// a small batch is deterministic as a whole
const x = runAll(24, 7), y = runAll(24, 7);
assert.equal(JSON.stringify(x.res.map(r => [r.dur, r.winner])), JSON.stringify(y.res.map(r => [r.dur, r.winner])));
assert.equal(buildPlan(1000).length, 1000);
console.log('sim.test.mjs: all assertions passed (max puck speed ' + worst.toFixed(1) + ')');
