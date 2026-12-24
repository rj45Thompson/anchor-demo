import {solveTwoBone, FootPlanter, Biped} from './ik.js';
let bad = 0; const check = (c, w) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + w); };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// ---- two bones
{ const root = [0, 1, 0], l1 = 0.45, l2 = 0.43; let worstLen = 0, worstMiss = 0, n = 0;
  for (let i = 0; i < 2000; i++) { const a = i * 0.37, t = [Math.sin(a) * 0.5, 0.35 + (i % 50) / 50 * 0.5, Math.cos(a * 1.3) * 0.5], r = solveTwoBone(root, t, l1, l2, [0, 1, 1]);
    worstLen = Math.max(worstLen, Math.abs(dist(root, r.mid) - l1), Math.abs(dist(r.mid, r.end) - l2));
    if (dist(root, t) < (l1 + l2) * 0.99) { worstMiss = Math.max(worstMiss, dist(r.end, t)); n++; } }
  check(worstLen < 1e-9, `bones: both lengths are kept in 2000 poses (error ${worstLen.toExponential(1)} m)`);
  check(worstMiss < 1e-9 && n > 1000, `reach: a reachable target is met exactly (${n} of them, miss ${worstMiss.toExponential(1)} m)`);
  const far = solveTwoBone(root, [3, 1, 0], l1, l2, [0, 1, 1]); check(far.reach < 0.5 && Math.abs(far.end[1] - 1) < 1e-6 && far.end[0] > 0.85 && Math.abs(dist(root, far.end) - (l1 + l2) * 0.9999) < 1e-9, 'too far: the leg stretches straight toward the target and says reach < 1');
  const k1 = solveTwoBone(root, [0, 0.3, 0], l1, l2, [0, 1, 5]), k2 = solveTwoBone(root, [0, 0.3, 0], l1, l2, [0, 1, -5]);
  check(k1.mid[2] > 0.1 && k2.mid[2] < -0.1, 'pole: the knee leans toward the pole, either side');
  const deg = [solveTwoBone(root, root, l1, l2, [0, 0, 1]), solveTwoBone(root, [0, 0.1, 0], l1, l2, [0, 0.5, 0]), solveTwoBone(root, [0, 0.1, 0], l1, l2, root)];
  check(deg.every((r) => r.mid.every(Number.isFinite) && r.end.every(Number.isFinite)), 'degenerate: target on the root, pole on the line, pole on the root: no NaN');
}
// ---- walking: a gait in the animation (feet move back under the body while down, swing forward in the air), a stair case in the real world
function walk({stairs, secs = 8, speed = 1.2, useIK = true}) {
  const ground = stairs ? (x, z) => (x < 2 ? 0 : Math.min(0.9, Math.floor((x - 2) / 0.28) * 0.17 + 0.17)) : () => 0;
  const bip = new Biped(), floorOf = (x) => ground(x, 0);
  let smoothY = 0, x = 0, t = 0, maxSlide = 0, penetration = 0, float = 0, stretch = 0, minHipDrop = 0, planted = {L: null, R: null}, frames = 0;
  const stride = 0.7, period = stride / speed * 2, DT = 1 / 60;
  for (; t < secs; t += DT) {
    x += speed * DT;
    smoothY += (ground(x, 0) - smoothY) * Math.min(1, 7 * DT); const rootY = smoothY;   // the game lets the root follow the ground under the body, smoothed
    const footAnim = (phase) => {   // 0..1 gait: the first half the foot is down and slides back relative to the body, the second half it swings forward and up
      const p = phase % 1, back = p < 0.5 ? stride / 2 - stride * (p / 0.5) : -stride / 2 + stride * ((p - 0.5) / 0.5), up = p < 0.5 ? 0 : Math.sin((p - 0.5) / 0.5 * Math.PI) * 0.12;
      return [x + back, rootY + 0.09 + up, 0];
    };
    const ph = t / period, L = footAnim(ph), R = footAnim(ph + 0.5);
    bip.update(DT, {left: L, right: R}, rootY, ground);
    const hip = [x, rootY + 0.95 + bip.drop, 0.0];
    for (const [name, f, a] of [['L', bip.left, L], ['R', bip.right, R]]) {
      const target = useIK ? f.target : a;
      const sol = solveTwoBone([hip[0], hip[1], 0.1 * (name === 'L' ? -1 : 1)], target, 0.52, 0.52, [target[0] + 1, hip[1] - 0.2, 0]);
      stretch = Math.max(stretch, 1 - sol.reach);
      const solEnd = sol.end; const g = ground(solEnd[0], solEnd[2]) + 0.09;
      penetration = Math.max(penetration, g - solEnd[1]); if (f.on && f.w > 0.95) float = Math.max(float, solEnd[1] - g);
      if (f.on && f.w > 0.95) { if (planted[name]) maxSlide = Math.max(maxSlide, dist(planted[name], solEnd)); planted[name] = solEnd.slice(); } else planted[name] = null;
    }
    minHipDrop = Math.min(minHipDrop, bip.drop); frames++;
  }
  return {maxSlide, penetration, float, stretch, drop: minHipDrop};
}
{ const flat = walk({stairs: false}), st = walk({stairs: true}), noIk = walk({stairs: true, useIK: false});
  check(flat.maxSlide < 1e-3 && flat.penetration < 1e-3 && flat.float < 1e-3, `flat ground: planted feet slide ${(flat.maxSlide * 1000).toFixed(2)} mm (under 1 mm), below the floor by at most ${(flat.penetration * 1000).toFixed(2)} mm, above it by ${(flat.float * 1000).toFixed(2)} mm`);
  check(st.maxSlide < 2e-3 && st.penetration < 0.02 && st.float < 0.02, `stairs (17 cm treads): planted feet slide ${(st.maxSlide * 1000).toFixed(2)} mm, go below the tread by ${(st.penetration * 1000).toFixed(0)} mm at most, float ${(st.float * 1000).toFixed(0)} mm at most`);
  check(noIk.penetration > st.penetration * 2 || noIk.penetration > 0.05, `without IK the same walk puts a foot ${(noIk.penetration * 100).toFixed(0)} cm into a stair (with IK ${(st.penetration * 100).toFixed(1)} cm)`);
  check(st.stretch < 0.02, `reach: legs are not stretched to their limit on the stairs (${(st.stretch * 100).toFixed(1)}% short at worst)`);
  const down = (() => { const g = (x) => (x < 3 ? 0 : -0.17 * Math.min(4, Math.floor((x - 3) / 0.28) + 1)); const b = new Biped(); let drop = 0; for (let t = 0; t < 3; t += 1 / 60) { b.update(1 / 60, {left: [3.1, 0.09, 0], right: [3.2, 0.09, 0]}, 0, (x) => g(x)); drop = Math.min(drop, b.drop); } return drop; })();
  check(down < -0.05 && down > -0.2, `hips drop: standing with both feet on a lower step, the hips go down ${(-down * 100).toFixed(0)} cm`);
}
{ // speed
  const bip = new Biped(), g = (x, z) => Math.floor(x / 0.28) * 0.17; const hip = [0, 1, 0]; let out = {};
  let us = 1e9; for (let r = 0; r < 8; r++) { const t0 = performance.now(); for (let i = 0; i < 5000; i++) { const x = (i % 400) * 0.01; bip.update(1 / 60, {left: [x, 0.1 + (i % 30) * 0.004, 0], right: [x + 0.3, 0.1, 0]}, 0, g); solveTwoBone(hip, bip.left.target, 0.45, 0.45, [1, 1, 0], out); solveTwoBone(hip, bip.right.target, 0.45, 0.45, [1, 1, 0], out); } us = Math.min(us, (performance.now() - t0) / 5000 * 1000); }
  check(us < 25, `speed: two feet planted and two legs solved ${us.toFixed(2)} us here (x4 = ${(us * 4).toFixed(1)} us; budget 100 us for the whole figure incl. bones)`);
}
console.log(bad ? `${bad} FAILED` : 'all ok'); process.exit(bad ? 1 : 0);
