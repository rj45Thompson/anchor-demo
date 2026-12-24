// the bone adapter, with a skeleton from anim/ (needs a three.js: tries the vendored 0.182, skips if it cannot find one)
let THREE; try { THREE = await import('../../volley/vendor/build/three.module.min.js'); } catch { console.log('skip: no three.js found'); process.exit(0); }
const {makeSkeleton} = await import('../../anim/anim.js'); const {FigureIK, reachHand, aimTwoBone} = await import('./three.js');
let bad = 0; const check = (c, w) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + w); };
const rig = () => { const {root: sk, bones} = makeSkeleton(THREE); const root = new THREE.Group(); root.add(sk); root.updateMatrixWorld(true); return {root, bones}; };
const pos = (b) => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld);
{ const {root, bones} = rig(); const hip = pos(bones.RightArm), L1 = pos(bones.RightArm).distanceTo(pos(bones.RightForeArm)), L2 = pos(bones.RightForeArm).distanceTo(pos(bones.RightHand));
  const t = hip.clone().add(new THREE.Vector3(-0.2, -0.1, 0.35));   // a point in front of the right shoulder, within reach
  reachHand(THREE, root, 'Right', t.toArray(), 1);
  check(pos(bones.RightHand).distanceTo(t) < 1e-4, `hand: the right hand lands on the target (miss ${(pos(bones.RightHand).distanceTo(t) * 1000).toFixed(3)} mm)`);
  check(Math.abs(pos(bones.RightArm).distanceTo(pos(bones.RightForeArm)) - L1) < 1e-5 && Math.abs(pos(bones.RightForeArm).distanceTo(pos(bones.RightHand)) - L2) < 1e-5, 'hand: both arm bones keep their length');
  reachHand(THREE, root, 'Right', t.toArray(), 0); }
{ const {root, bones} = rig(); const ground = (x, z) => (z > 0.1 ? 0.2 : 0); const fig = new FigureIK(THREE, root, ground);
  for (let i = 0; i < 30; i++) { root.position.set(0, 0, 0.02 * i); root.updateMatrixWorld(true); fig.update(1 / 60, 0); }
  for (const n of ['LeftFoot', 'RightFoot']) { const p = pos(bones[n]), g = ground(p.x, p.z) + fig.biped.left.ankle; check(p.y >= g - 0.01, `feet: ${n} is not below the ground (${((p.y - g) * 100).toFixed(1)} cm above)`); }
  check(fig.biped.drop <= 0, 'feet: the hip drop is zero or down, never up'); }
{ const {root, bones} = rig(); const before = pos(bones.LeftFoot).clone(); const fig = new FigureIK(THREE, root, () => 0); fig.enabled = false; fig.update(1 / 60, 0);
  check(pos(bones.LeftFoot).distanceTo(before) < 1e-9, 'off: with IK disabled nothing moves'); }
console.log(bad ? `${bad} FAILED` : 'all ok'); process.exit(bad ? 1 : 0);
