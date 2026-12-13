// perf: a slow device sheds effects step by step; a fast one never does
import {createPerf, STEPS} from './perf.js';
let bad = 0;
const ok = (c, what) => { if (!c) { bad++; console.log('FAIL ' + what); } };
const run = (p, dt, secs, hidden) => { let q = 0; for (let t = 0; t < secs; t += dt) q = p.frame(dt, hidden); return q; };
ok(run(createPerf(), 1 / 60, 60) === 0, '60 fps never sheds');
ok(run(createPerf(), 1 / 50, 60) === 0, '50 fps never sheds');
ok(run(createPerf(), 1 / 20, 2) === 0, 'a short stall does not shed');
ok(run(createPerf(), 1 / 20, 4) === 1, '20 fps for a few seconds sheds one step');
ok(run(createPerf(), 1 / 20, 60) === STEPS, 'and no further than the last step');
ok(run(createPerf(), 1 / 2, 6, true) === 0, 'a background tab sheds nothing');
{ const p = createPerf(); run(p, 1 / 20, 4); ok(run(p, 1 / 60, 30) === 1, 'a step taken stays taken'); }
console.log(bad ? 'FAIL perf' : 'PASS perf: a slow device sheds effects, a fast one keeps them'); process.exit(bad ? 1 : 0);
