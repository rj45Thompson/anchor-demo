import { rng } from './framework.js'; import g0 from './games/oddone.js';
const g = g0; let rounds = 0, wins = [0,0,0,0], bad = 0;
for (let seed = 1; seed <= 30; seed++) { const core = g.make(seed * 13 + 1, 4), r = rng(seed + 7); core.sk = [1, 0, 2, 3]; const raw = core.bot; let t = 0, q = [], nextAt = 0, lastRound = core.round; const inp = [0,1,2,3].map(() => ({ a: false, h: false, x: 0, y: 0, cell: -1 }));
  const DIR = (from, to) => { const fx = from % 3, fy = Math.floor(from / 3), tx = to % 3, ty = Math.floor(to / 3), out = []; const dx = ((tx - fx + 3) % 3), dy = ((ty - fy + 3) % 3); for (let k = 0; k < (dx === 2 ? 1 : dx); k++) out.push({ x: dx === 2 ? -1 : 1 }); for (let k = 0; k < (dy === 2 ? 1 : dy); k++) out.push({ y: dy === 2 ? -1 : 1 }); return out; };
  let lastScore = 0; while (!core.done && t < 90) { if (core.round !== lastRound) { q = []; lastRound = core.round; rounds++; }
    for (let i = 0; i < 4; i++) Object.assign(inp[i], { a: false, h: false, x: 0, y: 0, cell: -1 }); for (let i = 1; i < 4; i++) Object.assign(inp[i], raw(i, t, r));
    if (!process.env.TAP && q.length) { if (t >= nextAt) { Object.assign(inp[0], q.shift()); nextAt = t + .22; } } else if (process.env.TAP) { Object.assign(inp[0], raw(0, t, r)); } else { const o = raw(0, t, r); if (o.cell !== undefined && o.cell >= 0) { q = DIR(core.cur[0], o.cell); q.push({ a: true }); if (t >= nextAt) { Object.assign(inp[0], q.shift()); nextAt = t + .22; } } }
    const s0 = core.score[0]; core.step(1/30, inp); if (core.score[0] < s0) bad++; t += 1/30; if (core.win >= 0 && core.pause > .85) wins[core.win]++; } }
console.log('pad flag', 0, 'rounds', rounds, 'wins', wins, 'badtaps(pad)', bad);
