// CPU speed must not depend on the screen's refresh rate (review PARTY-2): bots only, same seeds at 30, 60 and 120 Hz; mean CPU score within 8 %.
import { rng, SEATS } from './framework.js'; import { GAMES } from './main_games.mjs';
let bad = 0;
for (const id of ['sprint', 'balloon', 'pit']) { const mod = GAMES.find((g) => g.id === id), mean = {};
  for (const hz of [30, 60, 120]) { let tot = 0, n = 0; for (let s = 1; s <= 40; s++) { const r = rng(s + 7), c = mod.make(s * 131 + 17, SEATS); c.sk = [0, 1, 2, 3]; c.dt = 1 / hz; let t = 0; const inp = [0, 1, 2, 3].map(() => ({}));
      while (!c.done && t < 90) { for (let i = 0; i < SEATS; i++) Object.assign(inp[i], { a: false, h: false, x: 0, y: 0, cell: -1 }, c.bot(i, t, r)); c.step(1 / hz, inp); t += 1 / hz; } tot += c.score.reduce((a, b) => a + b, 0); n += 4; } mean[hz] = tot / n; }
  const lo = Math.min(...Object.values(mean)), hi = Math.max(...Object.values(mean)), okk = (hi - lo) / hi < .08; console.log((okk ? 'ok   ' : 'FAIL ') + id.padEnd(8) + ' mean CPU score at 30/60/120 Hz: ' + [30, 60, 120].map((h) => mean[h].toFixed(1)).join(' / ')); if (!okk) bad++; }
console.log(bad ? 'REFRESH RATE TEST FAILED' : 'REFRESH RATE TEST PASSED'); process.exit(bad ? 1 : 0);
