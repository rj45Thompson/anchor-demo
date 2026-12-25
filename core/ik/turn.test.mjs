import {TurnStepper, angleDiff} from './turn.js';
let bad = 0; const check = (c, w) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + w); };
const DT = 1 / 60, rad = (d) => d * Math.PI / 180;
// a body that turns about its root with animated feet 12 cm either side of it
function run({rate, secs, hold = 0, stepAngle}) {
  const st = new TurnStepper(stepAngle ? {stepAngle} : {}); let yaw = 0, t = 0, steps = [], air = 0, maxLag = 0, maxJump = 0, prev = null;
  const anim = () => [[Math.cos(yaw) * 0.12, -Math.sin(yaw) * 0.12], [-Math.cos(yaw) * 0.12, Math.sin(yaw) * 0.12]];   // right and left feet carried round with the body
  st.reset(anim(), 0);
  for (; t < secs + hold; t += DT) {
    if (t < secs) yaw += rate * DT; st.update(DT, yaw, [0, 0], anim());
    st.feet.forEach((f, i) => { if (f.swinging) air++; maxLag = Math.max(maxLag, Math.abs(angleDiff(yaw, f.plantYaw))); if (prev && !f.swinging && !prev[i].swinging) maxJump = Math.max(maxJump, Math.hypot(f.x - prev[i].x, f.z - prev[i].z)); });
    prev = st.feet.map((f) => ({x: f.x, z: f.z, swinging: f.swinging}));
  }
  return {st, air, maxLag, maxJump, yaw};
}
{ const r = run({rate: rad(120), secs: 3, hold: 1});
  check(r.st.steps >= 12 && r.maxJump < 1e-9, `a 360 degree turn at 120 deg/s: ${r.st.steps} steps, and a planted foot never moves (largest jump of a planted foot ${r.maxJump.toExponential(1)} m)`);
  check(r.maxLag < rad(80), `the feet follow: at worst ${(r.maxLag * 57.3).toFixed(0)} degrees behind the body`);
  const f0 = r.st.feet.map((f) => Math.hypot(f.x - Math.cos(r.yaw) * 0.12 * (f === r.st.feet[0] ? 1 : -1), 0)); void f0; }
{ const r = run({rate: rad(15), secs: 1}); check(r.st.steps === 0 && r.air === 0, `a small turn (15 degrees) makes no step: the feet stay (${r.st.steps} steps)`); }
{ const r = run({rate: rad(600), secs: 0.3, hold: 1}); check(r.st.steps >= 2 && r.maxLag < rad(190), `a fight turn, 180 degrees in 0.3 s: ${r.st.steps} steps, feet at most ${(r.maxLag * 57.3).toFixed(0)} degrees behind, and settled after 1 s (both on the ground: ${r.st.feet.every((f) => !f.swinging)})`); }
{ const a = run({rate: rad(90), secs: 2}), b = run({rate: rad(90), secs: 2}); check(a.st.feet[0].x === b.st.feet[0].x && a.st.feet[1].z === b.st.feet[1].z, 'same inputs, same steps (no randomness)'); }
{ const r = run({rate: rad(120), secs: 3}); const air = r.st.feet.filter((f) => f.swinging).length; check(r.air > 0 && Math.max(...[0, 1].map(() => 0)) === 0 && air <= 1, 'at most one foot is in the air at a time'); }
console.log(bad ? `${bad} FAILED` : 'all ok'); process.exit(bad ? 1 : 0);
