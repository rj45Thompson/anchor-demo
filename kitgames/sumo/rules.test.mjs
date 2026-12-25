// node kitgames/sumo/rules.test.mjs
import assert from 'node:assert/strict'; import { playMany, play } from '../../kit/sim.js'; import { rules, plateRadius, R0, R_MIN } from './rules.js';
for (const n of [2, 3, 4]) {
  const r = playMany(rules, 400, { seats: Array(n).fill('cpu') });
  console.log(n + ' blobs', 'secs avg', r.avgSeconds.toFixed(1), 'min', r.minSeconds.toFixed(1), 'max', r.maxSeconds.toFixed(1), 'wins', r.wins.map((w) => w.toFixed(2)).join('/'), 'ties', r.ties, 'stuck', r.stuck, r.ms + 'ms');
  assert.equal(r.stuck, 0, 'every round ends'); assert.ok(r.minSeconds > 4, 'no instant rounds');
  assert.ok(r.avgSeconds > 15 && r.avgSeconds < 90, 'round length 15-90 s: ' + r.avgSeconds);
  r.wins.forEach((w) => assert.ok(Math.abs(w - 1 / n) < 0.09, 'seat win share near ' + 1 / n + ': ' + r.wins));
}
assert.ok(plateRadius(0) === R0 && plateRadius(75) <= 1.2 + 1e-9 && Math.abs(plateRadius(1e6) - 1.2) < 1e-9 && plateRadius(30) < plateRadius(10), 'plate shrinks to a floor, then to nothing after 60 s');
const short = play(rules, { seed: 2, seats: ['cpu', 'cpu', 'cpu'], short: true }); assert.ok(short.seconds <= 41, 'short rounds are short: ' + short.seconds);
const idle = play(rules, { seed: 1, seats: ['human', 'human'], script: () => null }); assert.ok(idle.over && idle.seconds < 125, 'nobody moving still ends');
console.log('sumo ok');
// controls (pure): pull back and release flicks the other way; keyboard charge flicks on release
const { read, aim } = await import('./controls.js'); const io = { keys: new Set(), pointer: { x: 0, y: 0, down: false, pressed: false }, pads: [] }, st = { blobs: [{ x: 0, y: 5 }] };
io.pointer = { x: 300, y: 300, down: true, pressed: true }; read(0, io, st); io.pointer = { x: 300, y: 380, down: true, pressed: false }; read(0, io, st); io.pointer = { x: 300, y: 380, down: false, pressed: false };
const f = read(0, io, st).flick; assert.ok(f.y < -0.5 && Math.abs(f.x) < 0.01, 'pull down = flick up: ' + JSON.stringify(f));
io.keys.add('KeyW'); for (let i = 0; i < 30; i++) read(1, io, st); io.keys.delete('KeyW'); assert.ok(read(1, io, st).flick, 'keyboard release flicks');
console.log('controls ok');
// lobby-master criteria: fair seats, a beginner wins sometimes but clearly less than half, doing nothing is not a tactic
const share = (ai, n, N = 1500) => { const r = playMany({ ...rules, ai }, N, { seats: Array(n).fill('cpu'), seed: 5000 }); return r.wins[0] || 0; };
const four = playMany(rules, 2000, { seats: Array(4).fill('cpu'), seed: 9000 }); four.wins.forEach((w) => assert.ok(Math.abs(w - 0.25) < 0.03, 'seat share within 3 points of 25%: ' + four.wins));
const beginner = (s, i, rng, dt) => { const a = rules.ai(s, i, rng, dt); if (!a) return null; return rng() < 0.85 ? a : rng() < 0.5 ? null : { flick: { x: Math.cos(rng() * 6.28), y: Math.sin(rng() * 6.28) } }; };   // aims, but 15% of the time flicks wildly or hesitates
const nothing = () => null, mixed = (a) => (s, i, rng, dt) => (i === 0 ? a(s, i, rng, dt) : rules.ai(s, i, rng, dt));
const b = share(mixed(beginner), 2), n0 = share(mixed(nothing), 4);
console.log('beginner vs good 1v1 win share', b.toFixed(2), '| doing nothing vs 3 good', n0.toFixed(2));
assert.ok(b > 0.04 && b < 0.45, 'beginner wins sometimes, clearly under half: ' + b); assert.ok(n0 < 0.12, 'doing nothing is not a tactic: ' + n0);
console.log('balance ok');
// RIVALS default to EASY: an aiming-but-sloppy beginner should win about 40% of 1v1s against it (and clearly less against normal)
const vs = (lvl) => { const ai = (s, i, rng, dt) => { if (i !== 0) return rules.ai(s, i, rng, dt); const L = s.level; s.level = 1; const a = rules.ai(s, i, rng, dt); s.level = L; if (!a) return null; return rng() < 0.85 ? a : rng() < 0.5 ? null : { flick: { x: Math.cos(rng() * 6.28), y: Math.sin(rng() * 6.28) } }; }; return (playMany({ ...rules, ai, init: (c) => rules.init({ ...c, level: lvl }) }, 1200, { seats: ['cpu', 'cpu'], seed: 5000 }).wins[0] || 0); };
const easy = vs(0), normal = vs(1); console.log('sloppy beginner vs EASY rival', easy.toFixed(2), '| vs NORMAL', normal.toFixed(2)); assert.ok(easy > 0.28 && easy < 0.55, 'easy rival: beginner wins about 40%: ' + easy); assert.ok(normal < easy);
const er4 = playMany(rules, 800, { seats: Array(4).fill('cpu'), seed: 400, opts: { erode: true } }); console.log('4 blobs with the rim eating away: avg', er4.avgSeconds.toFixed(0), 's, wins', er4.wins.map((w) => w.toFixed(2)).join('/'), 'stuck', er4.stuck); assert.equal(er4.stuck, 0); er4.wins.forEach((w) => assert.ok(Math.abs(w - 0.25) < 0.06, 'fair with bites: ' + er4.wins));
console.log('levels ok');

// no hit without a warning: a CPU flick that is not a warned shove may never point at a rival standing within 4 m (it would bump it unannounced)
{ const { newMatch, stepMatch } = await import('../../kit/match.js'); let flicks = 0, bad = 0;
  for (let seed = 1; seed <= 120; seed++) for (const lv of [0, 1, 2]) { const m = newMatch(rules, { seed, seats: ['cpu', 'cpu', 'cpu', 'cpu'], level: lv, opts: { rounds: 3, erode: true, lively: 3 } });
    while (!m.over && m.t < 300) { const before = m.state.blobs.map((b) => ({ x: b.x, y: b.y })); stepMatch(m, null);
      for (const e of m.state.events) if (e.type === 'flick' && !e.shove) { flicks++; const me = before[e.seat]; if (before.some((o, j) => j !== e.seat && m.state.blobs[j].alive && Math.hypot(o.x - me.x, o.y - me.y) < 4 && ((o.x - me.x) * e.dx + (o.y - me.y) * e.dy) / (Math.hypot(o.x - me.x, o.y - me.y) || 1) > 0.7)) bad++; }
      m.state.events.length = 0; } }
  console.log('unwarned flicks at a rival:', bad, 'of', flicks, 'non-shove flicks'); if (bad) { console.error('FAIL: a CPU flick can hit without a warning'); process.exit(1); } }
