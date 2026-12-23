// every game, seat 0 presses everything at random for 20 s (30 runs each): exceptions, NaN scores, a round that never ends, a human that scores less than doing nothing
import { rng, lagBots } from './framework.js';
const F = ['sprint', 'coinrain', 'echotiles', 'potato', 'redlight', 'quickmaths', 'colorclash', 'cakestack', 'balloon', 'hurdle', 'rps', 'heartbeat', 'swim', 'pitstop', 'limbo', 'balance', 'whack', 'boulder', 'magnet', 'pillow', 'numberrush', 'oddone'];
console.log('game        errors NaN  neverEnds  random-vs-idle score');
for (const f of F) { const g = (await import('./games/' + f + '.js')).default; let err = 0, nan = 0, never = 0, rs = 0, is = 0; const N = 30;
  for (let s = 1; s <= N; s++) for (const mode of ['random', 'idle']) { try { const core = g.make(s * 5 + 1, 4), r = rng(s + 99); core.sk = [3, 0, 1, 2]; if (g.lag) { core.lagBase = g.lag; lagBots(core); } const inp = [0, 1, 2, 3].map(() => ({ a: false, h: false, x: 0, y: 0 })); let t = 0; const dt = 1 / 30;
    while (!core.done && t < 120) { for (let i = 0; i < 4; i++) { Object.assign(inp[i], { a: false, h: false, x: 0, y: 0 }); if (i) Object.assign(inp[i], core.bot(i, t, r)); else if (mode === 'random') { const k = r(); inp[0].a = k < .25; inp[0].h = r() < .5; inp[0].x = r() < .3 ? (r() < .5 ? -1 : 1) : 0; inp[0].y = r() < .3 ? (r() < .5 ? -1 : 1) : 0; } } core.step(dt, inp); t += dt; }
    if (!core.done) never++; if (core.score.some((x) => !Number.isFinite(x))) nan++; if (mode === 'random') rs += core.score[0]; else is += core.score[0]; } catch (e) { err++; } }
  console.log(g.id.padEnd(11), String(err).padStart(5), String(nan).padStart(4), String(never).padStart(9), '   ', (rs / N).toFixed(1), 'vs', (is / N).toFixed(1), rs < is - 0.01 ? '  random WORSE than idle' : ''); }
