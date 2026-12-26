// Coin Rain put an item object in the event's 3rd slot; the cue pitch became NaN (AudioParam page errors). Only a positive finite number may change the pitch.
import { cueRate } from './framework.js'; import { GAMES } from './main_games.mjs'; import { rng, SEATS } from './framework.js';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
ok(cueRate(['good', 0, {}]) === undefined, 'an object in slot 3 gives no rate'); ok(cueRate(['good', 0, NaN]) === undefined, 'NaN gives no rate'); ok(Math.abs(cueRate(['good', 0, 3]).rate - 1.14) < 1e-9, 'a combo count of 3 gives rate 1.14'); ok(cueRate(['good', 0]) === undefined, 'no slot gives no rate');
// every game, bots only: every cue rate the main loop would send is finite or absent
let badRates = 0, total = 0; for (const mod of GAMES) { const r = rng(5), c = mod.make(77, SEATS); c.sk = [0, 1, 2, 3]; const inp = [0, 1, 2, 3].map(() => ({})); let t = 0; while (!c.done && t < 40) { for (let i = 0; i < SEATS; i++) Object.assign(inp[i], { a: false, h: false, x: 0, y: 0, cell: -1 }, c.bot(i, t, r)); c.step(1 / 30, inp); t += 1 / 30; for (const e of c.ev.splice(0)) { const o = cueRate(e); total++; if (o && !isFinite(o.rate)) badRates++; } } }
ok(badRates === 0, `${total} events of 22 games: ${badRates} non-finite rates`);
console.log(bad ? 'CUE RATE TEST FAILED' : 'CUE RATE TEST PASSED'); process.exit(bad ? 1 : 0);
