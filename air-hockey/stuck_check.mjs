import { createMatch, step, isOver, result, DT, RULES } from './core.mjs';
let worstStill = 0, worstNoTouch = 0, N = 30, ends = { cap: 0, last: 0 }, durs = [];
for (let s = 1; s <= N; s++) { const S = createMatch({ seats: [0, 1, 2, 3].map((i) => ({ skill: 1 + (i % 3), lat: 0, cam: false, assist: false, magnet: false, off: false })), seed: s * 7 + 1, rules: { ...RULES } }); let still = 0;
  while (!isOver(S)) { step(S, null, DT); const sp = S.pucks.length ? Math.max(...S.pucks.map((p) => Math.hypot(p.vx || 0, p.vy || 0))) : 99; still = sp < 4 && S.pucks.length ? still + DT : 0; worstStill = Math.max(worstStill, still); }
  worstNoTouch = Math.max(worstNoTouch, S.maxNoTouch || 0); durs.push(Math.round(S.t)); S.t >= S.R.cap ? ends.cap++ : ends.last++; }
console.log('matches', N, 'longest time the fastest puck was nearly still (s):', worstStill.toFixed(2), 'longest no-touch (s):', worstNoTouch.toFixed(1), 'ended by time cap', ends.cap, 'by last alive', ends.last, 'durations', Math.min(...durs), '-', Math.max(...durs));
