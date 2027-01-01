// shared headless core for pick-the-answer rounds (answers on left/right/up/down). q(r,n) -> {p:prompt, ink?, ch:[4 labels], ok:index}
import { rng } from '../framework.js';
const DIR = (i) => (i.x < -.5 ? 0 : i.x > .5 ? 1 : i.y < -.5 ? 2 : i.y > .5 ? 3 : -1);
export function quizCore(seed, secs, q, acc) { const r = rng(seed); const c = { score: [0, 0, 0, 0], done: false, t: 0, qt: 0, n: 0, lock: [0, 0, 0, 0], ans: [-1, -1, -1, -1], first: true, ev: [], idle: [1, 1, 1, 1], cur: q(r, 0), _b: [0, 0, 0, 0] };
  const nq = () => { c.n++; c.cur = q(r, c.n); c.qt = 0; c.ans = [-1, -1, -1, -1]; c.first = true; c._b = [0, 0, 0, 0]; };
  c.limit = () => (c.ans.some((a) => a >= 0) ? null : [Math.max(0, 5 - c.qt), 5]);   /* a question runs out after 5 s: the time bar shows it */
  c.step = (dt, inp) => { if (c.done) return; c.t += dt; const lead = c.n === 0 ? (c.cur.ink ? 2.9 : .8) : 0, wait = c.t <= lead; if (!wait) c.qt += dt;   /* the first question's clock starts when the sign has shown it (Colour Clash: after the one-sign hint) */
    for (let i = 0; i < 4; i++) { if (wait) break; c.lock[i] = Math.max(0, c.lock[i] - dt); const tap = inp[i].cell >= 0, d = tap ? inp[i].cell : DIR(inp[i]), was = c.idle[i] || tap; c.idle[i] = d < 0 || tap ? 1 : 0; if (d < 0 || !was || c.lock[i] > 0 || c.ans[i] >= 0) continue; c.ans[i] = d;
      if (d === c.cur.ok) { c.score[i] += (c.first ? 2 : 1) + Math.max(0, 40 - c.t) * .0001; c.ev.push([c.first ? 'pop' : 'good', i, d]); c.first = false; } else { c.score[i] = Math.max(0, c.score[i] - 1); c.lock[i] = 1; c.ans[i] = -1; c.ev.push(['bad', i, d]); } }
    const solved = c.ans.filter((a) => a === c.cur.ok).length; if (c.qt > 5 || solved === 4 || (!c.first && c.qt > 1.2 + ((c._f = c._f || c.qt), 0) && c.ans.every((a, i) => a >= 0 || c.lock[i] > 0) )) nq(); if (c.t >= secs) c.done = true; };
  c.bot = (i, t, r2) => { if (c.ans[i] >= 0 || c.lock[i] > 0) return { x: 0, y: 0 }; if (!c._b[i]) c._b[i] = c.qt + (1.0 + (c.sk ? c.sk[i] : i) * .1 + ((seed * 3 + i * 7) % 10) * .03) * (.6 + r2() * .8); if (c.qt < c._b[i] || Math.floor(t * 30) % 2) return { x: 0, y: 0 };
    const d = r2() < acc - (c.sk ? c.sk[i] : i) * .015 ? c.cur.ok : Math.floor(r2() * 4); return [{ x: -1 }, { x: 1 }, { y: -1 }, { y: 1 }][d]; };
  return c; }
export const QPOS = [[-3.6, 0], [3.6, 0], [0, 1.6], [0, -1.6]]; // left right up down, in view
