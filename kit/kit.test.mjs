// node kit/kit.test.mjs  - no browser needed
import assert from 'node:assert/strict';
import { mulberry32 } from './rng.js'; import { newMatch, stepMatch, scoresOf, winnersOf } from './match.js'; import { play, playMany } from './sim.js'; import { readQuery } from './short.js';
import { rules } from './demo/rules.js';
const a = mulberry32(5), b = mulberry32(5); assert.deepEqual([a(), a(), a()], [b(), b(), b()], 'same seed, same numbers');
const r1 = play(rules, { seed: 3, seats: ['cpu', 'cpu'] }), r2 = play(rules, { seed: 3, seats: ['cpu', 'cpu'] }); assert.deepEqual(r1.scores, r2.scores, 'deterministic match');
assert.ok(r1.over && !r1.stuck && Math.abs(r1.seconds - 30) < 0.1, 'ends at the time limit');
const short = play(rules, { seed: 3, seats: ['cpu', 'cpu'], short: true }); assert.ok(short.seconds < 9, 'short is short');
const m = newMatch(rules, { seed: 1, seats: ['human', 'cpu'] }); for (let i = 0; i < 90; i++) stepMatch(m, [{ grab: i === 60 }]); assert.ok(scoresOf(m).length === 2);
assert.deepEqual(winnersOf([3, 3, 1]), [0, 1], 'ties list every winner');
const t0 = Date.now(), many = playMany(rules, 1000, { seats: ['cpu', 'cpu', 'cpu'], short: true }); const ms = Date.now() - t0;
assert.equal(many.stuck, 0); assert.ok(many.wins.every((w) => w > 0.15), 'no seat dominates: ' + many.wins); assert.ok(ms < 20000, 'a thousand matches in seconds: ' + ms);
assert.deepEqual(readQuery('?short=1&seed=7&players=3&cpu=1'), { short: true, attract: false, seed: 7, players: 3, cpu: 1, rung: 0 });
console.log('kit ok: 1000 short matches in', ms, 'ms, wins', many.wins.map((w) => w.toFixed(2)).join('/'));
