// node party/pad_check.mjs [runs]: Number Rush / Odd One Out, seat 0 = a careful human at CPU level 1, as a finger tapper vs as a pad player (real cursor moves, STEP s per press), vs 3 CPUs. Win share must not differ by more than 10 points.
import { rng, lagBots } from './framework.js';
const N = +process.argv[2] || 150, STEP = +process.argv[3] || .22;
const F = ['numberrush', 'oddone'];
function run(g, seed, pad) {
  const core = g.make(seed, 4), r = rng(seed + 7); core.sk = [1, 0, 2, 3]; const raw0 = core.bot, raw = (i, t, rr) => { if (i !== 0) return raw0(i, t, rr); const pf = core.pad; core.pad = 0; const o = raw0(i, t, rr); core.pad = pf; return o; }; let t = 0; const dt = 1 / 30; const inp = [0, 1, 2, 3].map(() => ({ a: false, h: false, x: 0, y: 0, cell: -1 }));
  let q = [], nextAt = 0, tgt = -1, lastRound = core.round; const DIR = (from, to) => { const fx = from % 3, fy = Math.floor(from / 3), tx = to % 3, ty = Math.floor(to / 3), out = []; const dx = ((tx - fx + 3) % 3), dy = ((ty - fy + 3) % 3); for (let k = 0; k < (dx === 2 ? 1 : dx); k++) out.push({ x: dx === 2 ? -1 : 1 }); for (let k = 0; k < (dy === 2 ? 1 : dy); k++) out.push({ y: dy === 2 ? -1 : 1 }); return out; };
  while (!core.done && t < 90) {
    if (core.round !== undefined && core.round !== lastRound) { q = []; lastRound = core.round; }   // a real player re-plans when the round changes
    for (let i = 0; i < 4; i++) Object.assign(inp[i], { a: false, h: false, x: 0, y: 0, cell: -1 });
    for (let i = 1; i < 4; i++) Object.assign(inp[i], raw(i, t, r));
    if (!pad) Object.assign(inp[0], raw(0, t, r));
    else if (q.length) { if (t >= nextAt) { Object.assign(inp[0], q.shift()); nextAt = t + STEP; } }
    else { const o = raw(0, t, r); if (o.cell !== undefined && o.cell >= 0) { q = DIR(core.cur[0], o.cell); q.push({ a: true }); if (t >= nextAt) { Object.assign(inp[0], q.shift()); nextAt = t + STEP; } } }
    core.step(dt, inp); t += dt; }
  const s = core.score, top = Math.max(...s), w = s.map((v, i) => (v === top ? i : -1)).filter((i) => i >= 0); return w.includes(0) ? 1 / w.length : 0; }
for (const f of F) { const g = (await import('./games/' + f + '.js')).default; let a = 0, b = 0; for (let s = 1; s <= N; s++) { a += run(g, s * 13 + 1, false); b += run(g, s * 13 + 1, true); } const ta = Math.round(a / N * 100), pb = Math.round(b / N * 100); console.log(f.padEnd(11), 'tapper', ta + '%', 'pad', pb + '%', 'gap', ta - pb, ta - pb > 10 ? 'HELP THE PAD' : 'ok'); }
