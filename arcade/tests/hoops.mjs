// the hoops shot game's rules (hoops.js): meter, make window, scoring, tokens spent, streak payout, best score
import assert from 'node:assert';
import {balance, earn} from '../coins.js';
import {COST, BALLS, PERIOD, WIN_P, WIN_A, PAY_PERFECT, PAY_SMALL, meter, idealAim, spots, judge, scored, payout, begin, shoot, best} from '../hoops.js';
// meter: 0 -> 1 -> 0 over one period, always inside 0..1
assert.equal(meter(0), 0); assert.ok(Math.abs(meter(PERIOD / 2) - 1) < 1e-9); assert.ok(Math.abs(meter(PERIOD)) < 1e-9); assert.ok(Math.abs(meter(PERIOD * 0.25) - 0.5) < 1e-9);
for (let t = 0; t < 10; t += 0.037) { const m = meter(t); assert.ok(m >= 0 && m <= 1); }
// spots: five, each x and power used once and inside range
let seed = 7; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const sp = spots(rng); assert.equal(sp.length, BALLS); assert.equal(new Set(sp.map((s) => s.x)).size, BALLS); for (const s of sp) assert.ok(s.power > 0.4 && s.power < 0.9 && Math.abs(s.x) <= 0.6);
// aim points at the hoop: a ball on the left needs aim to the right
assert.ok(idealAim({x: -0.6}) > 0); assert.ok(idealAim({x: 0.6}) < 0); assert.equal(idealAim({x: 0}), 0);
// judge: middle swishes, edge makes, near the edge may rim in, otherwise misses read as short/long/left/right
const s0 = {x: 0, power: 0.6};
assert.equal(judge(s0, 0, 0.6).result, 'swish'); assert.equal(judge(s0, 0, 0.6).points, 3);
assert.equal(judge(s0, 0, 0.6 + WIN_P * 0.9).result, 'make'); assert.equal(judge(s0, 0, 0.6 + WIN_P * 0.9).points, 2);
assert.equal(judge(s0, 0.1, 0.6).result, 'swish'); assert.equal(judge(s0, WIN_A * 0.9, 0.6).result, 'make');
assert.equal(judge(s0, 0, 0.6 + WIN_P * 1.2, () => 0).result, 'rim-in'); assert.equal(judge(s0, 0, 0.6 + WIN_P * 1.2, () => 0.99).result, 'long');
assert.equal(judge(s0, 0, 0.3).result, 'short'); assert.equal(judge(s0, 0, 0.95).result, 'long'); assert.equal(judge(s0, -0.9, 0.6).result, 'left'); assert.equal(judge(s0, 0.9, 0.6).result, 'right');
assert.ok(scored('swish') && scored('make') && scored('rim-in') && !scored('short'));
// payout
assert.equal(payout(0), 0); assert.equal(payout(2), 0); assert.equal(payout(3), PAY_SMALL); assert.equal(payout(4), PAY_SMALL); assert.equal(payout(5), PAY_PERFECT);
// tokens: no token, no round
assert.equal(balance(), 0); let b = begin(rng); assert.deepEqual([b.ok, b.why], [false, 'no-tokens']); assert.equal(balance(), 0);
earn(10); b = begin(rng); assert.ok(b.ok); assert.equal(balance(), 10 - COST);
// a perfect round: five swishes -> 15 points, streak 5, +3 tokens, new best
let g = b.game; for (let k = 0; k < BALLS; k++) { const sp1 = g.spots[g.i]; const r = shoot(g, idealAim(sp1), sp1.power); assert.equal(r.result, 'swish'); }
assert.ok(g.over); assert.equal(g.score, 15); assert.equal(g.maxStreak, 5); assert.equal(g.paid, PAY_PERFECT); assert.equal(balance(), 10 - COST + PAY_PERFECT); assert.equal(best(), 15); assert.ok(g.newBest); assert.equal(shoot(g, 0, 0.5), null);
// a middling round: make, make, make, miss, miss -> streak 3 pays 1; score 6 is not a new best
b = begin(rng); g = b.game; const bal = balance();
for (let k = 0; k < 5; k++) { const sp1 = g.spots[g.i]; shoot(g, idealAim(sp1), k < 3 ? sp1.power + WIN_P * 0.8 : 0.0); }
assert.equal(g.makes, 3); assert.equal(g.score, 6); assert.equal(g.maxStreak, 3); assert.equal(g.paid, PAY_SMALL); assert.equal(balance(), bal + PAY_SMALL); assert.equal(best(), 15); assert.ok(!g.newBest);
// a broken streak does not pay: make, miss, make, miss, make
b = begin(rng); g = b.game; const bal2 = balance();
for (let k = 0; k < 5; k++) { const sp1 = g.spots[g.i]; shoot(g, idealAim(sp1), k % 2 ? 0 : sp1.power); }
assert.equal(g.maxStreak, 1); assert.equal(g.paid, 0); assert.equal(balance(), bal2);
console.log('hoops ok');
