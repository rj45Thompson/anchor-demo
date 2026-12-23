// node, no browser: the vote's dice, pair, nudge, tie and determinism
import {TWISTS, rng, pickPair, Vote, NUDGE} from '../votes.js';
let bad = 0; const ok = (n, g, i = '') => { console.log((g ? 'ok   ' : 'FAIL ') + n, i); if (!g) bad++; };
ok('four twists', TWISTS.length === 4);
let distinct = true, seen = new Set();
for (let s = 1; s <= 200; s++) for (let r = 0; r < 12; r++) { const [a, b] = pickPair(s, r); if (a === b || a < 0 || b < 0 || a > 3 || b > 3) distinct = false; seen.add(a); seen.add(b); }
ok('two random DISTINCT cards, every twist turns up', distinct && seen.size === 4);
const run = (seed, room, pick) => { const v = new Vote(seed, room); if (pick !== undefined) v.choose(pick); for (let t = 0; t < 400 && !v.done; t++) v.tick(1 / 30); return v; };
const a = run(5, 3, 0), b = run(5, 3, 0);
ok('deterministic: same seed, same winner and counts', a.winner === b.winner && a.count.join() === b.count.join(), a.count);
ok('the vote resolves by itself at 0 s', a.done && (a.winner === 0 || a.winner === 1));
let nudged = 0, n = 0; for (let s = 1; s <= 200; s++) { const v = run(s, 2, 1); n++; if (v.winner === 1) nudged++; }
const base = (() => { let w = 0; for (let s = 1; s <= 200; s++) if (run(s, 2).winner === 1) w++; return w; })();
ok('the player\'s pick wins clearly more often than not (strong nudge)', nudged / n > .75 && nudged > base, `${nudged}/${n} vs ${base}/200 without a pick`);
const t = new Vote(1, 1); t.count = [5, 5]; const w = t.resolve(); ok('a tie is decided by the seeded coin', w === 0 || w === 1);
const t2 = new Vote(1, 1), t3 = new Vote(1, 1); ok('no votes at all: seeded coin, same every time', t2.resolve() === t3.resolve());
const e = new Vote(9, 9); e.tick(.1); e.resolve(); const w1 = e.winner; e.resolve(); e.choose(0); ok('resolve is final (leaving through the door cannot change it)', e.winner === w1 && e.done);
const sum = new Vote(3, 3); for (let i = 0; i < 90; i++) sum.tick(1 / 30); ok('meter shares add to 1', Math.abs(sum.share(0) + sum.share(1) - 1) < 1e-9);
console.log(bad ? 'FAILED' : 'PASS votes unit'); process.exit(bad ? 1 : 0);
