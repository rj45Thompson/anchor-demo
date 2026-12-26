// The crowned players are exactly the winners the results screen names (rank 0 of the real final scores), all 22 rounds, both formats, played to their natural end with bots (ties included when they happen).
import { boot } from './test_harness.mjs'; import { startEnd, figOf } from './endfx.js'; import { GAMES } from './main_games.mjs'; import { rank, rng, SEATS } from './framework.js';
let bad = 0, ties = 0, n = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
for (const [vw, vh] of [[844, 390], [390, 844]]) for (const mod of GAMES) { const w = await boot({ query: `?game=${mod.id}&cpu=1&oven=1`, fps: 30, w: vw, h: vh }); await w.until(() => w.P.mode === 'play', 60); await w.until(() => w.P.core.t > 1, 30); const c = w.P.core, v = w.P.view, S = w.P.S; const r = rng(99), inp = [0, 1, 2, 3].map(() => ({}));
  let t = c.t; while (!c.done && t < 90) { for (let i = 0; i < SEATS; i++) Object.assign(inp[i], { a: false, h: false, x: 0, y: 0, cell: -1 }, c.bot(i, t, r)); c.step(1 / 30, inp); t += 1 / 30; }
  const pl = rank(c.score), winners = [0, 1, 2, 3].filter((i) => pl[i] === 0); if (winners.length > 1) ties++;
  const fx = startEnd(S, v, c, pl, () => {}, mod); const crowned = fx ? fx.items.filter((o) => o.lead).map((o) => o.seat).sort() : []; n++;
  const named = winners.join(','), got = crowned.join(','); ok(got === named, `${mod.id.padEnd(9)} ${vw}x${vh}: results name seat(s) ${named} (scores ${c.score.map((x) => Math.floor(x)).join('/')}), crowned seat(s) ${got}`); if (fx) fx.dispose(); }
console.log(`${n} rounds, ${ties} ties`); console.log(bad ? 'CROWN WINNER TEST FAILED' : 'CROWN WINNER TEST PASSED'); process.exit(bad ? 1 : 0);
