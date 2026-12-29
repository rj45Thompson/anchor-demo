// The floating number over a fruit is the TRUE change of its score (not a fixed +1/+2), and nothing when the score did not change.
import { boot } from './test_harness.mjs'; import { GAMES } from './main_games.mjs'; 
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
globalThis.__fakeFam = null; const w = await boot({ query: '?game=whack&players=2', fps: 30 }); w.pad(0); w.pad(1);
await w.until(() => w.P.mode === 'play', 40); const seen = [];
const core = w.P.core; const nums = () => document.body.kids.map((e) => e.textContent).filter((t) => /^[+-]?\d+$/.test(t)); core.cpu = 0;
let k0 = document.body.kids.length; core.score[0] += 3; core.ev.push(['good', 0, 0, 3]); await w.frame(); const a1 = document.body.kids.slice(k0).map((e) => e.textContent);   /* a gold mole: +3 given */
ok(a1.includes('+3'), `a 'good' event with 3 points given floats +3 (new: ${JSON.stringify(a1)})`);
await w.frame(); k0 = document.body.kids.length; core.ev.push(['good', 1, 0, 0]); await w.frame(); const a2 = document.body.kids.slice(k0).map((e) => e.textContent).filter((t) => /^[+-]?\d+$/.test(t)); ok(a2.length === 0, `a 'good' event with no change of score floats nothing (new: ${JSON.stringify(a2)})`);
console.log(bad ? 'FLOATS TEST FAILED' : 'FLOATS TEST PASSED'); process.exit(bad ? 1 : 0);
