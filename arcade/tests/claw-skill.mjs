// the claw skill grab's rules (play3d/claw/skill.js): mash meter, timing wheel, difficulty per prize
import assert from 'node:assert';
import {PRIZES, SECRET} from '../clawprizes.js';
import {GAIN, DECAY, ARM, MASH_TIME, WHEEL_TIME, difficulty, createSkill, inZone, dist, rng} from '../play3d/claw/skill.js';
const byW = [...PRIZES].sort((a, b) => a.weight - b.weight), D = (p) => difficulty(p);
// tighter zone and higher meter target for heavier prizes; the secret is the hardest on both, and its window in time is the shortest
for (let i = 1; i < byW.length; i++) if (byW[i].weight > byW[i - 1].weight) { assert.ok(D(byW[i]).width < D(byW[i - 1]).width, byW[i].id + ' tighter than ' + byW[i - 1].id); assert.ok(D(byW[i]).target > D(byW[i - 1]).target); }
const ds = PRIZES.map(D), win = (p) => D(p).width / D(p).speed, sd = D(SECRET);
assert.ok(sd.secret && ds.every((x) => sd.width < x.width && sd.target > x.target), 'secret is hardest');
assert.ok(PRIZES.every((p) => win(SECRET) < win(p)), 'secret has the shortest time window');
assert.ok(win(SECRET) >= 0.08, 'but a human can still hit it (>= 80 ms)'); assert.ok(Math.max(...ds.map((x) => x.target)) < 1 && sd.target < 1);
assert.ok(PRIZES.every((p) => D(p).width >= 0.1 && D(p).width <= 0.34));
// the dial wraps
assert.ok(Math.abs(dist(0.95, 0.05) - 0.1) < 1e-9); assert.ok(inZone(0.99, {center: 0.02, width: 0.1})); assert.ok(!inZone(0.5, {center: 0.02, width: 0.1}));
// a seeded stream is repeatable and the zone stays on the dial
assert.equal(rng(7)(), rng(7)()); for (let s = 1; s < 50; s++) { const z = createSkill(PRIZES[0], s).zone; assert.ok(z.center >= 0.2 && z.center <= 0.8); }
// mash at a human rate: 6 presses/s fills a normal prize (weight 2, the bear) in about 1.5 s
const bear = PRIZES.find((p) => p.id === 'bear');
function mash(sk, hz, maxT = 10) { const step = 1 / 120; let acc = 0, t = 0; while (sk.phase === 'mash' && t < maxT) { acc += hz * step; while (acc >= 1) { acc -= 1; sk.press(); } sk.tick(step); t += step; } return t; }
let sk = createSkill(bear, 3), t = mash(sk, 6); assert.equal(sk.phase, 'wheel'); assert.ok(t > 1.2 && t < 1.9, 'bear fills in ' + t.toFixed(2) + ' s');
const tHeavy = mash(createSkill(PRIZES.find((p) => p.id === 'robot'), 3), 6), tSecret = mash(createSkill(SECRET, 3), 6), tLight = mash(createSkill(PRIZES.find((p) => p.id === 'duck'), 3), 6);
assert.ok(tLight < t && t < tHeavy && tHeavy < tSecret && tSecret < MASH_TIME, [tLight, t, tHeavy, tSecret].map((x) => x.toFixed(2)).join(' '));
// too slow a mash never fills it (leak wins), and the meter decays when idle
assert.ok(2 * GAIN < DECAY, 'a lazy 2 presses/s cannot fill'); sk = createSkill(bear, 1); mash(sk, 2, 20); assert.equal(sk.result, 'weak'); assert.equal(sk.phase, 'lose');
sk = createSkill(bear, 1); for (let i = 0; i < 3; i++) sk.press(); const l0 = sk.level; for (let i = 0; i < 60; i++) sk.tick(1 / 60); assert.ok(sk.level < l0 && Math.abs(l0 - sk.level - DECAY) < 1e-6, 'idle decay'); for (let i = 0; i < 600; i++) { sk.tick(1 / 60); if (sk.result) break; } assert.ok(sk.level >= 0);
// the wheel: ignores the mash that is still going, then a perfect press wins, a press out of the arc loses
function toWheel(p, seed) { const s = createSkill(p, seed); mash(s, 6); return s; }
sk = toWheel(bear, 11); assert.equal(sk.phase, 'wheel'); assert.ok(!sk.armed); sk.press(); sk.press(); assert.equal(sk.phase, 'wheel', 'presses before the needle moves are ignored'); assert.equal(sk.result, null);
const run = (s, until) => { for (let i = 0; i < 20000 && !s.result; i++) { if (until(s)) return true; s.tick(1 / 240); } return false; };
sk = toWheel(bear, 11); run(sk, (s) => s.armed); assert.ok(run(sk, (s) => dist(s.needle, s.zone.center) < 0.004)); sk.press(); assert.equal(sk.result, 'win'); assert.equal(sk.phase, 'win');
for (const p of [...PRIZES, SECRET]) { const s = toWheel(p, 5); run(s, (x) => x.armed); assert.ok(run(s, (x) => dist(x.needle, x.zone.center) < 0.5 * x.zone.width * 0.1 + 0.002), p.id); s.press(); assert.equal(s.result, 'win', p.id + ' perfect press'); }
sk = toWheel(bear, 11); run(sk, (s) => s.armed); assert.ok(run(sk, (s) => dist(s.needle, s.zone.center) > 0.45)); sk.press(); assert.equal(sk.result, 'miss'); assert.equal(sk.phase, 'lose');
sk = toWheel(bear, 11); run(sk, (s) => s.armed); for (let i = 0; i < 6 * 240 + 5; i++) sk.tick(1 / 240); assert.equal(sk.result, 'miss', 'no press at all in WHEEL_TIME'); const lv = sk.presses; sk.press(); assert.equal(sk.presses, lv, 'nothing counts after the result');
// the arc edge: just inside wins, just outside loses
for (const [off, res] of [[0.49, 'win'], [0.51, 'miss']]) { sk = toWheel(bear, 2); sk.needle = 0; sk.armed = true; sk.zone.center = (sk.needle + off * sk.zone.width) % 1; sk.press(); assert.equal(sk.result, res); }
// determinism: the same seed and the same press times give the same result
const play = (seed) => { const s = createSkill(PRIZES[3], seed); mash(s, 6); let n = 0; while (!s.result && n++ < 100000) { s.tick(1 / 120); if (s.armed && Math.abs(((s.needle - s.zone.center) % 1 + 1) % 1) < 0.01) s.press(); } return [s.result, s.zone.center, s.t.toFixed(4)].join('|'); };
assert.equal(play(9), play(9)); assert.notEqual(play(9).split('|')[1], play(10).split('|')[1]);
console.log('claw-skill ok');
