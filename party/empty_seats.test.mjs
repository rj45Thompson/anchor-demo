// With CPU players off, only seats with a person play, score and stand on the podium. Empty seats are not hit, not given the bomb, and win nothing.
import { GAMES } from './main_games.mjs'; import { SEATS, rng, Match } from './framework.js'; import { boot } from './test_harness.mjs';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const dt = 1 / 30, blank = () => ({ a: false, h: false, x: 0, y: 0, n: 0, cell: -1 });
for (const g of GAMES) { let hurt = 0, sc = 0, fin = true, act = 0; for (const seed of [3, 11, 29]) { const c = g.make(seed, SEATS); c.sk = [3, 3, 3, 3]; c.kidCpu = [0, 0, 0, 0]; c.off = [false, false, true, true]; const r = rng(seed + 5); let t = 0;
    for (let f = 0; f < 30 * ((g.secs || 40) * 2 + 30) && !c.done; f++) { t += dt; const inp = [0, 1, 2, 3].map(blank); for (const i of [0, 1]) { const b = c.bot(i, t, r); Object.assign(inp[i], b); if (b.n === undefined) inp[i].n = b.a ? 1 : 0; } c.step(dt, inp); for (const e of c.ev.splice(0)) if ((e[1] === 2 || e[1] === 3) && (e[0] === 'hit' || e[0] === 'boom')) hurt++; }
    fin = fin && c.done; if (g.id === 'pillow' || g.id === 'potato') sc += c.score[2] + c.score[3]; act += c.score[0] + c.score[1]; }
  ok(fin, `${g.id}: the round ends by itself with two empty seats`); if (g.id === 'pillow' || g.id === 'potato') ok(hurt === 0 && sc === 0, `${g.id}: empty seats are never hit or given the bomb, and score 0 (${hurt} events, score ${sc})`); }
{ const m = new Match([GAMES[0]], 1); const pts = m.record([10, 20, 99, 98], [true, true, false, false]); ok(pts.join() === '3,4,0,0' && m.total.join() === '3,4,0,0', `Match.record: two players share 4/3 points, empty seats 0 (${pts})`); }
globalThis.__fakeFam = null; const w = await boot({ query: '?game=pillow&players=2', fps: 30 }); w.pad(0); w.pad(1);
const got = await w.until(() => w.P.mode === 'res', 120); const res = w.$('res').textContent;
ok(got, 'the result screen came'); ok(/RED/.test(res) && /BLUE/.test(res) && !/GOLD/.test(res) && !/LIME/.test(res), `podium and totals name only the two people: "${res.replace(/\s+/g, ' ').slice(0, 90)}"`);
console.log(bad ? 'EMPTY SEATS TEST FAILED' : 'EMPTY SEATS TEST PASSED'); process.exit(bad ? 1 : 0);
