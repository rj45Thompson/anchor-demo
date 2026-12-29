// Heartbeat Hold: pressing after GO (before the first thump) still counts; before: anyone not holding at .2 s was silently out for the whole thump.
import heart from './games/heartbeat.js'; import { SEATS } from './framework.js';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const dt = 1 / 60, blank = () => ({ a: false, h: false, x: 0, y: 0, n: 0 });
function run(pressAt) { const c = heart.make(7, SEATS); const t1 = c.t1 || 1.2; for (let f = 0; f < 60 * 5; f++) { const inp = [0, 1, 2, 3].map(blank); if (c.rt >= pressAt && c.rt < 4) inp[0].h = true; c.step(dt, inp); if (c.rt > 0.9 * (c.t1 || 9)) break; } return c; }
const c1 = run(.25); ok(c1.state[0] === 'hold', `pressed .25 s after GO: holding (state ${c1.state[0]})`);
const c2 = run(.6); ok(c2.state[0] === 'hold', `pressed .6 s after GO: holding (state ${c2.state[0]})`);
{ const c = heart.make(7, SEATS); let out = false; for (let f = 0; f < 60 * 4 && c.state[0] === 'wait'; f++) { c.step(dt, [0, 1, 2, 3].map(blank)); } ok(c.state[0] === 'out' && c.rt >= c.t1, `never pressed: out only at the first thump (rt ${c.rt.toFixed(2)}, t1 ${c.t1.toFixed(2)}), with a MISS event ${c.ev.some((e) => e[0] === 'bad' && e[1] === 0)}`); }
console.log(bad ? 'HEARTBEAT LATE TEST FAILED' : 'HEARTBEAT LATE TEST PASSED'); process.exit(bad ? 1 : 0);
