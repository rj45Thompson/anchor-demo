/* core/ragdoll/human.js: the 15-point human skeleton as DATA for core/ragdoll/ragdoll.js, and posePoints() (joint angles -> the 15 points: a ragdoll starts from the pose it is in).
   The numbers are void-titan's (a figure about 2.6 tall at scale 1); copied, that game's file is untouched. */
export const JN = ['pel', 'chs', 'hed', 'shL', 'elL', 'haL', 'shR', 'elR', 'haR', 'hpL', 'knL', 'ftL', 'hpR', 'knR', 'ftR'];
export const J = Object.fromEntries(JN.map((n, i) => [n, i]));
export const NP = JN.length;
export const DIMS = {hipW: .16, pelUp: .12, thigh: .6, shin: .58, spine: .74, shW: .3, shDrop: .1, neck: .34, ua: .46, fa: .44};
export const RAD = JN.map(n => n === 'hed' ? .22 : n === 'haL' || n === 'haR' || n === 'ftL' || n === 'ftR' ? .07 : n === 'chs' ? .16 : .1);
export const HINGE_MAX = 2.8, FOLD_MAX = 2.55;
export const HUMAN = {
 names: JN, rad: RAD,
 bones: [['pel', 'hpL'], ['pel', 'hpR'], ['hpL', 'hpR'], ['pel', 'chs'], ['chs', 'shL'], ['chs', 'shR'], ['shL', 'shR'], ['chs', 'hed'],
  ['shL', 'elL'], ['elL', 'haL'], ['shR', 'elR'], ['elR', 'haR'], ['hpL', 'knL'], ['knL', 'ftL'], ['hpR', 'knR'], ['knR', 'ftR']],
 braces: [['shL', 'hpL'], ['shR', 'hpR'], ['shL', 'hpR'], ['shR', 'hpL'], ['chs', 'hpL'], ['chs', 'hpR'], ['hed', 'shL'], ['hed', 'shR']].map(([a, b]) => [a, b, .86, 1.1]),
 hinges: [['hpL', 'knL', 'ftL', 'p', -HINGE_MAX, 0], ['hpR', 'knR', 'ftR', 'p', -HINGE_MAX, 0], ['shL', 'elL', 'haL', 'c', 0, HINGE_MAX], ['shR', 'elR', 'haR', 'c', 0, HINGE_MAX]],
 cones: [['chs', 'hed', 'c', [.2, 1, 0], .7], ['hpL', 'knL', 'p', [.55, -1, -.12], 1.4], ['hpR', 'knR', 'p', [.55, -1, .12], 1.4],
  ['shL', 'elL', 'c', [.35, -.55, -.55], 2.35], ['shR', 'elR', 'c', [.35, -.55, .55], 2.35]],
 frames: {p: ['hpL', 'hpR'], c: ['shL', 'shR']}, spine: ['pel', 'chs'], root: 'pel', mass: {pel: .5, chs: .6}, foldMax: FOLD_MAX,
};
// the 11 bodies, for drawing: [name, from, to, frame]
export const BODIES = [['pelvis', 'hpL', 'hpR', 'p'], ['spine', 'pel', 'chs', 'c'], ['head', 'chs', 'hed', 'c'],
 ['uarmL', 'shL', 'elL', 'c'], ['farmL', 'elL', 'haL', 'c'], ['uarmR', 'shR', 'elR', 'c'], ['farmR', 'elR', 'haR', 'c'],
 ['thighL', 'hpL', 'knL', 'p'], ['shinL', 'knL', 'ftL', 'p'], ['thighR', 'hpR', 'knR', 'p'], ['shinR', 'knR', 'ftR', 'p']];

/* ---- poses: joint angles -> the 15 points (UC-SBF31 1: every clip is a pose; the ragdoll starts from the pose it is in) ----
   P: lean (spine forward), tilt (head on spine), t1/t2 thigh angle forward of straight down (1 = left, 2 = right), k1/k2 knee bend,
   a1/a2 upper arm forward of straight down, e1/e2 elbow bend, o1/o2 arm out to the side, sp leg splay, tw shoulder twist,
   roll (whole body about its side axis, for lying down), air (true: hang the body at y, else its lowest point rests on y).
   Facing f = +1 looks along +x; the right side is then +z. f = -1 is the same body turned round (a rotation, never a mirror). */
export function posePoints(P, x, y, z, f, s = 1, out = new Float64Array(NP * 3)) {
 const D = DIMS, S = Math.sin, C = Math.cos, L = [];   // local points: [forward, up, side]
 const set = (n, a) => {L[J[n]] = a};
 const add = (a, d, k) => [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k];
 const nrm = d => {const l = Math.hypot(d[0], d[1], d[2]) || 1; return [d[0] / l, d[1] / l, d[2] / l]};
 const sp = P.sp ?? .06;
 set('pel', [0, 0, 0]);
 for (const [sd, t, k, hp, kn, ft] of [[-1, P.t1 ?? 0, P.k1 ?? 0, 'hpL', 'knL', 'ftL'], [1, P.t2 ?? 0, P.k2 ?? 0, 'hpR', 'knR', 'ftR']]) {
  const h = [0, -D.pelUp, sd * D.hipW], kp = add(h, nrm([S(t), -C(t), sd * sp]), D.thigh), fp = add(kp, nrm([S(t - k), -C(t - k), sd * sp * .5]), D.shin);
  set(hp, h); set(kn, kp); set(ft, fp)}
 const lean = P.lean ?? 0, up = [S(lean), C(lean), 0], fw = [C(lean), -S(lean), 0], tw = P.tw ?? 0, side = nrm([-S(tw) * C(lean), S(tw) * S(lean), C(tw)]);
 const ch = add([0, 0, 0], up, D.spine); set('chs', ch);
 const ht = lean + (P.tilt ?? 0); set('hed', add(ch, [S(ht), C(ht), 0], D.neck));
 for (const [sd, a, e, o, sh, el, ha] of [[-1, P.a1 ?? 0, P.e1 ?? 0, P.o1 ?? .15, 'shL', 'elL', 'haL'], [1, P.a2 ?? 0, P.e2 ?? 0, P.o2 ?? .15, 'shR', 'elR', 'haR']]) {
  const sp0 = add(add(ch, up, -D.shDrop), side, sd * D.shW);
  const dir = (ang) => {const c = C(o), so = S(o); const d = [fw[0] * S(ang) - up[0] * C(ang), fw[1] * S(ang) - up[1] * C(ang), fw[2] * S(ang) - up[2] * C(ang)];
   return nrm([d[0] * c + side[0] * sd * so, d[1] * c + side[1] * sd * so, d[2] * c + side[2] * sd * so])};
  const ep = add(sp0, dir(a), D.ua), hp = add(ep, dir(a + e), D.fa); set(sh, sp0); set(el, ep); set(ha, hp)}
 // roll the whole body about its side axis, round the pelvis (lying down, getting up)
 const r = P.roll || 0, cr = C(r), sr = S(r);
 if (r) for (const p of L) {const a = p[0], b = p[1]; p[0] = a * cr - b * sr; p[1] = a * sr + b * cr}
 let base = 0;
 if (!P.air) {let lo = Infinity; L.forEach((p, i) => {lo = Math.min(lo, p[1] * s - RAD[i] * s)}); base = -lo}
 L.forEach((p, i) => {out[i * 3] = x + f * p[0] * s; out[i * 3 + 1] = y + base + p[1] * s; out[i * 3 + 2] = z + f * p[2] * s});
 return out}

