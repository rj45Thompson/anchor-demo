// core/ragdoll in node: joints stay in their limits, nobody sinks through the floor or the wall, energy only falls, the same start gives the same fall, cost per body.   node core/ragdoll/ragdoll.test.mjs
import {Ragdoll, STEP} from './ragdoll.js';
import {HUMAN, posePoints, J, NP, RAD} from './human.js';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ragdoll:', m); } else console.log('ok   ' + m); };
const STAND = {lean: .05, t1: .15, k1: .2, t2: -.12, k2: .15, a1: .3, e1: .6, a2: .2, e2: .5};
const POSES = [STAND, {lean: .4, a1: 2.6, e1: .3, a2: -.6, e2: 1.2, t1: .5, k1: .4, t2: -.5, k2: .2}, {lean: .5, t1: .9, k1: 1.4, t2: -.8, k2: .3, a1: -.9, e1: 1.5, a2: .9, e2: 1.5}, {roll: Math.PI / 2, lean: .1, t1: .1, k1: .1, t2: 0, k2: .1}];
const yMin = (P) => { let m = Infinity; for (let i = 0; i < NP; i++) m = Math.min(m, P[i * 3 + 1] - RAD[i]); return m; };
const hits = [[9, 8, .4, .3, 1.9, -.45], [-8, 6, 1, -.3, 1.5, -.4], [3, 12, -.5, 0, 1.2, -.45], [14, 2, 0, 0, 1.5, -.45], [7, 6, 0, .3, 1.9, -.45], [-12, 8, 0, .3, 1.9, -.45], [12, 8, 0, .3, 1.9, -.45]];
const BOX = [-6, 6, -3.8, 3];

// 1. joints in limits, bones their length, nobody through the floor or the walls, energy only falls, it sleeps
for (const [pi, pose] of POSES.entries()) for (const [hi, h] of hits.entries()) {
  const r = new Ragdoll(HUMAN, posePoints(pose, 0, 0, -.45, 1), {box: BOX}); r.impulse(h[0], h[1], h[2], h[3], h[4], h[5], .5);
  let lim = 0, len = 0, sink = 0, out = 0, rise = 0, e0 = r.energy(), last = e0, peak = last, stepsN = 0;
  for (let i = 0; i < 900 && !r.asleep; i++) { r.step(); stepsN++; lim = Math.max(lim, r.limitError()); len = Math.max(len, r.lengthError()); sink = Math.min(sink, yMin(r.p));
    for (let k = 0; k < NP; k++) out = Math.max(out, BOX[0] - r.p[k * 3], r.p[k * 3] - BOX[1], BOX[2] - r.p[k * 3 + 2], r.p[k * 3 + 2] - BOX[3]);
    if (i % 20 === 19) { const e = r.energy(); rise = Math.max(rise, e - last * 1.02); last = e; } }
  let n = 0; while (!r.asleep && n++ < 3000) r.step();
  const tag = `pose ${pi} hit ${hi}`;
  const rest = r.limitError(), e1 = r.energy();
  ok(lim < .15 && rest < .02 && len < .06 && sink > -.03 && out < 1e-6 && e1 < e0 && rise < 260 && r.asleep, `${tag}: worst limit in flight ${lim.toFixed(2)} rad (at rest ${rest.toFixed(3)}), energy ${e0.toFixed(0)} -> ${e1.toFixed(0)}, bones ${len.toFixed(3)}, deepest ${sink.toFixed(3)}, past the wall ${out.toExponential(1)}, energy rise ${rise.toFixed(2)}, asleep ${r.asleep}`);
}
// 2. the same start gives the same fall (no randomness anywhere)
{ const run = () => { const r = new Ragdoll(HUMAN, posePoints(STAND, 0, 0, -.45, 1), {box: BOX}); r.impulse(9, 8, .4, .3, 1.9, -.45, .5); for (let i = 0; i < 400; i++) r.step(); return Array.from(r.p).join(','); };
  ok(run() === run(), 'the same start, the same fall (400 steps, identical to the last digit)'); }
// 3. a hit wakes a sleeping body
{ const r = new Ragdoll(HUMAN, posePoints(STAND, 0, 0, -.45, 1)); r.impulse(9, 8, .4, .3, 1.9, -.45, .5); let n = 0; while (!r.asleep && n++ < 4000) r.step(); const was = r.asleep; r.impulse(-5, 6, 0, r.p[3], r.p[4], r.p[5]); ok(was && !r.asleep, 'it sleeps when nothing moves and a hit wakes it'); }
// 4. cost per body per 60 Hz step
{ const N = 40, rs = Array.from({length: N}, (_, i) => { const r = new Ragdoll(HUMAN, posePoints(POSES[i % 4], 0, 0, -.45, 1), {box: BOX}); r.impulse(8 + i % 5, 7, .3, 0, 1.5, -.45, .5); return r; });
  const t0 = process.hrtime.bigint(); let steps = 0; for (let k = 0; k < 120; k++) for (const r of rs) if (!r.asleep) { r.step(); steps++; }
  const us = Number(process.hrtime.bigint() - t0) / 1000 / steps; ok(us < 250, `cost: ${us.toFixed(1)} microseconds per body per step while it moves (${steps} body-steps; the frame budget for 10 bodies at 60 Hz is ${(10 * us / 1000).toFixed(2)} ms)`); }
console.log(fails ? 'FAIL ' + fails : 'ok   all core/ragdoll checks pass'); process.exit(fails ? 1 : 0);
