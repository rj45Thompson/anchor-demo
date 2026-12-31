// Walking styles laid over a game's own movement. A style is the DIFFERENCE between a person who walks "like a heavy man" and the same person walking
// plainly (100STYLE, one actor for all of it), bone by bone, step phase by step phase. Added on top of any walk, run or guard it gives that body the posture and
// the shoulder swing, while the feet stay where the game's own clip and speed put them. The actor's own habits (his head hangs a little) cancel out.
// That is for the spine and the head. The arms are taken as they were recorded: two very different arm poses do not add up to a third.
//   const lib = await loadClips(styleUrl('neutral'), styleUrl('heavyset'));  const st = makeStyle(lib, 'heavyset', gameLib.walk);
//   actor.poseMod = (P) => st.apply(P, {phase, walk: 0..1, t, body: 0..1, arms: 0..1});
//   wholeStyle(lib, 'heavyset', gameLib.walk, gameLib.stand): whole walk and idle clips (the style's own legs) for bodies with no other movement.
// The files (anim/clips/styles/, one per style or gesture, 'neutral' always needed) are made by anim/tools/styles_pack.mjs. No three.js in here.
export const styleUrl = (name) => new URL(`./clips/styles/${name}.json`, import.meta.url);
const B = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];
const N = B.length, POSE = 3 + N * 4, UP = 13, STEPS = 32;   // UP: bones 1..13 are the upper body
const at = (b) => 3 + b * 4;

function qmul(o, i, ax, ay, az, aw, bx, by, bz, bw) {
  const x = aw * bx + ax * bw + ay * bz - az * by, y = aw * by - ax * bz + ay * bw + az * bx, z = aw * bz + ax * by - ay * bx + az * bw, w = aw * bw - ax * bx - ay * by - az * bz, n = 1 / (Math.hypot(x, y, z, w) || 1);
  o[i] = x * n; o[i + 1] = y * n; o[i + 2] = z * n; o[i + 3] = w * n;
}
function mix(o, i, A, a, C, c, k) {   // the short way round
  const s = A[a] * C[c] + A[a + 1] * C[c + 1] + A[a + 2] * C[c + 2] + A[a + 3] * C[c + 3] < 0 ? -k : k, j = 1 - k;
  const x = A[a] * j + C[c] * s, y = A[a + 1] * j + C[c + 1] * s, z = A[a + 2] * j + C[c + 2] * s, w = A[a + 3] * j + C[c + 3] * s, n = 1 / (Math.hypot(x, y, z, w) || 1);
  o[i] = x * n; o[i + 1] = y * n; o[i + 2] = z * n; o[i + 3] = w * n;
}
/** The pose of a looping clip at u (0..1 of the cycle). */
export function poseAt(clip, u, out = new Float32Array(POSE)) {
  const F = clip.frames, x = (((u % 1) + 1) % 1) * F, a = Math.floor(x) % F, b = (a + 1) % F, k = x - Math.floor(x), P = clip.pose;
  for (let i = 0; i < 3; i++) out[i] = P[a * POSE + i] * (1 - k) + P[b * POSE + i] * k;
  for (let j = 0; j < N; j++) mix(out, at(j), P, a * POSE + at(j), P, b * POSE + at(j), k);
  return out;
}
// how far a foot is in front of the hip, in leg lengths (hips -> thigh -> shin, each half a leg)
function footAhead(P, side) {
  const h = at(0), t = at(B.indexOf(side + 'UpLeg')), s = at(B.indexOf(side + 'Leg')), q = [0, 0, 0, 1], ahead = (Q) => 2 * (Q[1] * -Q[2]) + 2 * (Q[3] * -Q[0]);   // z of the vector (0,-1,0) turned by Q
  qmul(q, 0, P[h], P[h + 1], P[h + 2], P[h + 3], P[t], P[t + 1], P[t + 2], P[t + 3]); const thigh = ahead(q);
  qmul(q, 0, q[0], q[1], q[2], q[3], P[s], P[s + 1], P[s + 2], P[s + 3]); return (thigh + ahead(q)) / 2;
}
/** Where in its cycle (0..1) a walk has the left foot farthest in front: two walks are in step when these are laid on each other. */
export function stepPhase(clip) {
  let c = 0, s = 0; const n = 48, P = new Float32Array(POSE);
  for (let i = 0; i < n; i++) { poseAt(clip, i / n, P); const d = footAhead(P, 'Left') - footAhead(P, 'Right'), a = i / n * Math.PI * 2; c += d * Math.cos(a); s += d * Math.sin(a); }
  return ((Math.atan2(s, c) / (Math.PI * 2)) % 1 + 1) % 1;
}
function meanPose(clip) {
  const n = 24, sum = new Float32Array(POSE), P = new Float32Array(POSE), first = poseAt(clip, 0);
  for (let i = 0; i < n; i++) { poseAt(clip, i / n, P); for (let k = 0; k < 3; k++) sum[k] += P[k] / n;
    for (let j = 0; j < N; j++) { const o = at(j), g = P[o] * first[o] + P[o + 1] * first[o + 1] + P[o + 2] * first[o + 2] + P[o + 3] * first[o + 3] < 0 ? -1 : 1; for (let k = 0; k < 4; k++) sum[o + k] += g * P[o + k]; } }
  for (let j = 0; j < N; j++) { const o = at(j), l = 1 / (Math.hypot(sum[o], sum[o + 1], sum[o + 2], sum[o + 3]) || 1); for (let k = 0; k < 4; k++) sum[o + k] *= l; }
  return sum;
}
const ID = [0, 0, 0, 1];

/** base: the game's own plain walk; its phase 0 becomes the style's phase 0. */
export function makeStyle(lib, name, base) {
  const W = lib[`s_${name}_walk`], I = lib[`s_${name}_idle`], NW = lib.s_neutral_walk, NI = lib.s_neutral_idle;
  if (!W || !I || !NW || !NI) throw new Error('style: not in this pack: ' + name);
  const b0 = stepPhase(base), dW = stepPhase(W) - b0, dN = stepPhase(NW) - b0, S = new Float32Array(POSE), Q = new Float32Array(POSE), mean = meanPose(NI), nI = Math.min(80, I.frames);
  const walkD = new Float32Array(STEPS * UP * 4), idleD = new Float32Array(nI * UP * 4);
  const put = (D, f, S, Q) => { for (let j = 1; j <= UP; j++) { const o = at(j); if (j > 5) { D.set(S.subarray(o, o + 4), (f * UP + j - 1) * 4); continue; } qmul(D, (f * UP + j - 1) * 4, S[o], S[o + 1], S[o + 2], S[o + 3], -Q[o], -Q[o + 1], -Q[o + 2], Q[o + 3]); } };
  for (let f = 0; f < STEPS; f++) put(walkD, f, poseAt(W, f / STEPS + dW, S), poseAt(NW, f / STEPS + dN, Q));
  for (let f = 0; f < nI; f++) put(idleD, f, poseAt(I, f / nI, S), mean);
  const A = new Float32Array(4), C = new Float32Array(4), look = (D, n, u, j, o) => { const x = (((u % 1) + 1) % 1) * n, a = Math.floor(x) % n; mix(o, 0, D, (a * UP + j - 1) * 4, D, (((a + 1) % n) * UP + j - 1) * 4, x - Math.floor(x)); };
  return {
    name, seconds: I.duration,
    /** phase: the game's step phase 0..1; walk: 1 stepping, 0 standing; t: seconds, for the standing part; body, arms: how much. */
    apply(P, {phase = 0, walk = 0, t = 0, body = 1, arms = 1}) {
      for (let j = 1; j <= UP; j++) {
        const w = j <= 5 ? body : arms; if (w < 0.004) continue;
        if (walk < 0.996) look(idleD, nI, t / I.duration, j, A);
        if (walk > 0.004) { look(walkD, STEPS, phase, j, C); if (walk < 0.996) mix(A, 0, A, 0, C, 0, walk); else A.set(C); }
        const o = at(j); if (j > 5) { mix(P, o, P, o, A, 0, w); continue; }
        mix(A, 0, ID, 0, A, 0, w); qmul(P, o, A[0], A[1], A[2], A[3], P[o], P[o + 1], P[o + 2], P[o + 3]);
      }
    },
  };
}

/** The style's own legs under the game's own upper body, in step with `base`: play it where the game played `base`, with apply() on top. speed and duration are the style's. */
export function styledLegs(lib, name, base, rename = 'legs_' + name) {
  const W = lib[`s_${name}_walk`], b0 = stepPhase(base), dW = stepPhase(W) - b0, F = W.frames, pose = new Float32Array(F * POSE), S = new Float32Array(POSE), Q = new Float32Array(POSE);
  for (let f = 0; f < F; f++) { poseAt(W, f / F + dW, S); poseAt(base, f / F, Q); S.set(Q.subarray(at(1), at(UP + 1)), at(1)); pose.set(S, f * POSE); }
  return {name: rename, fps: W.fps, frames: F, loop: true, duration: W.duration, speed: W.speed, pose};
}

/** Whole clips: the style as `body` of a plain person whose neck and spine stand like `base`. out: {walk, idle}. */
export function wholeStyle(lib, name, base, stand, k = 1) {
  const st = makeStyle(lib, name, base), I = lib[`s_${name}_idle`], legs = styledLegs(lib, name, base, 'walk_' + name), P = new Float32Array(POSE);
  for (let f = 0; f < legs.frames; f++) { P.set(legs.pose.subarray(f * POSE, (f + 1) * POSE)); st.apply(P, {phase: f / legs.frames, walk: 1, body: k, arms: 1}); legs.pose.set(P, f * POSE); }
  const m = meanPose(stand), F = I.frames, pose = new Float32Array(F * POSE);
  for (let f = 0; f < F; f++) { poseAt(I, f / F, P); P.set(m.subarray(at(1), at(UP + 1)), at(1)); st.apply(P, {t: f / F * I.duration, body: k, arms: 1}); pose.set(P, f * POSE); }
  return {walk: legs, idle: {name: 'idle_' + name, fps: I.fps, frames: F, loop: true, duration: I.duration, speed: 0, pose}};
}
