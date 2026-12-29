// CoreFall on a stand-in Mixamo skeleton (real three.js bones): it keeps bone lengths, moves down under gravity, stays above the floor, joints near limits.   node brawler/tests/corefall.test.mjs
import {createRequire} from 'module'; const require = createRequire(import.meta.url);
globalThis.window = globalThis; const T = require('../../three.min.js'); const THREE = T.Vector3 ? T : globalThis.THREE;
const {CoreFall} = await import('../corefall.js');
let bad = 0; const check = (c, w) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + w); };
const bone = (name, x, y, z, parent) => { const b = new THREE.Bone(); b.name = 'mixamorig:' + name; b.position.set(x, y, z); if (parent) parent.add(b); return b; };
const root = new THREE.Group(), hips = bone('Hips', 0, 1, 0, root); root.add(hips);
const sp = bone('Spine', 0, .1, 0, hips), sp1 = bone('Spine1', 0, .15, 0, sp), sp2 = bone('Spine2', 0, .15, 0, sp1), neck = bone('Neck', 0, .15, 0, sp2), head = bone('Head', 0, .1, 0, neck); bone('HeadTop_End', 0, .2, 0, head);
for (const [S, x] of [['Left', .2], ['Right', -.2]]) { const sh = bone(S + 'Shoulder', x / 2, .1, 0, sp2), a = bone(S + 'Arm', x / 2, 0, 0, sh), f = bone(S + 'ForeArm', x, -.25, 0, a), h = bone(S + 'Hand', x * .3, -.25, 0, f);
  const u = bone(S + 'UpLeg', x * .45, -.05, 0, hips), l = bone(S + 'Leg', 0, -.45, 0, u), ft = bone(S + 'Foot', 0, -.45, 0, l); bone(S + 'ToeBase', 0, -.05, .15, ft); }
root.updateMatrixWorld(true);
const len = (a, b) => root.getObjectByName('mixamorig:' + a).getWorldPosition(new THREE.Vector3()).distanceTo(root.getObjectByName('mixamorig:' + b).getWorldPosition(new THREE.Vector3()));
const L0 = [len('LeftUpLeg', 'LeftLeg'), len('LeftArm', 'LeftForeArm'), 1];
const fall = new CoreFall(THREE, root, {x: -8, y: 5, z: 0}, {g: 18});
let low = 9, bad2 = 0, lim = 0; for (let i = 0; i < 240; i++) { fall.update(1 / 60); const v = new THREE.Vector3(); for (const n of ['Head', 'LeftFoot', 'LeftHand', 'RightHand', 'Hips']) { root.getObjectByName('mixamorig:' + n).getWorldPosition(v); if (v.y < low) { low = v.y; globalThis.lowN = n + ' at step ' + i; } if (!isFinite(v.x + v.y + v.z)) bad2++; } lim = Math.max(lim, fall.r.limitError()); }
const L1 = [len('LeftUpLeg', 'LeftLeg'), len('LeftArm', 'LeftForeArm'), 1];
check(bad2 === 0, 'no NaN in any bone over 4 s');
check(low > -0.05, 'no bone sinks below the floor (lowest ' + low.toFixed(3) + ' ' + globalThis.lowN + ')');
check(L0.every((l, i) => Math.abs(l - L1[i]) < 1e-6), 'bone lengths are untouched (only rotations and the hips move)');
check(lim < .15, 'joint limits held (worst ' + lim.toFixed(3) + ' rad)');
const hp = root.getObjectByName('mixamorig:Hips').getWorldPosition(new THREE.Vector3()); check(hp.x < -1 && hp.y < .6, 'hips went the way it was hit and came down (' + hp.x.toFixed(2) + ', ' + hp.y.toFixed(2) + ')');
import {JN} from '../../core/ragdoll/human.js';
{ const names = {hed: 'Head', haL: 'LeftHand', ftL: 'LeftFoot', elR: 'RightForeArm', knL: 'LeftLeg', pel: 'Hips'}, v = new THREE.Vector3(); let worst = 0, wn = '';
  for (const [pn, bn] of Object.entries(names)) { root.getObjectByName('mixamorig:' + bn).getWorldPosition(v); const i = JN.indexOf(pn), d = Math.hypot(v.x - fall.r.p[i * 3], v.y - fall.r.p[i * 3 + 1], v.z - fall.r.p[i * 3 + 2]); if (d > worst) { worst = d; wn = pn; } }
  console.log('drift: worst bone vs its solver point ' + worst.toFixed(3) + ' m at ' + wn); }
// ---- getting up: a fake Actor whose clip rises from lying (hips turned 90 degrees) to standing over 1.2 s
{ const rest = {}; root.traverse((o) => { if (o.isBone) rest[o.name.replace('mixamorig:', '')] = {q: o.quaternion.clone(), p: o.position.clone()}; });
  const actor = {state: 'ragdoll', loose: {fill() {}}, tracks: [], t: 0, clip: null, play(n) { this.clip = n; this.t = 0; }, update(dt) { this.t += dt; const u = Math.min(1, this.t / 1.2);
    for (const n in rest) { const b = root.getObjectByName('mixamorig:' + n); b.quaternion.copy(rest[n].q); b.position.copy(rest[n].p); }
    const h = root.getObjectByName('mixamorig:Hips'); h.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2 * (1 - u))); h.position.y = rest.Hips.p.y * (0.25 + 0.75 * u); root.updateMatrixWorld(true); }};
  const names = ['Hips', 'LeftFoot', 'RightFoot', 'Head'], pos = () => names.map((n) => root.getObjectByName('mixamorig:' + n).getWorldPosition(new THREE.Vector3()));
  for (let i = 0; i < 40; i++) fall.update(1 / 60);   // lying by now
  const r = fall.getUp(actor, {x: root.position.x, z: root.position.z}); root.updateMatrixWorld(true);
  check(r.clip === 'getup_back' || r.clip === 'getup_front', 'a clip is chosen from chest up / back up: ' + r.clip);
  let clipPrev = pos(), clipWorst = 0, prev = pos(), worst = 0, wn = '', rootPos = root.position.clone(); const off = {...r.off}; let frames = 0;
  for (let i = 0; i < 90; i++) {   // the view's frame: the sideways offset melts at 2 m/s, the actor animates, the blend runs
    const d = Math.hypot(off.x, off.z), st = Math.min(d, 2 / 60); if (d > 1e-4) { off.x -= off.x / d * st; off.z -= off.z / d * st; }
    actor.update(1 / 60); const clipNow = pos(); clipWorst = Math.max(clipWorst, ...clipNow.map((q, k) => q.distanceTo(clipPrev[k]))); clipPrev = clipNow; fall.blend(1 / 60); const now = pos(); now.forEach((q, k) => { const j = q.distanceTo(prev[k]); if (i > 0 && j > worst) { worst = j; wn = names[k] + ' frame ' + i; } }); prev = now; frames++; }
  console.log('(the clip alone moves up to ' + (clipWorst * 100).toFixed(1) + ' cm a frame)'); console.log('getup: blend of ' + (0.35 * 60).toFixed(0) + ' frames, worst one-frame move ' + (worst * 100).toFixed(1) + ' cm at ' + wn);
  check(worst < 0.05, 'feet and hips never jump more than 5 cm in one frame through the get-up (' + (worst * 100).toFixed(1) + ' cm)');
  check(!fall.blending, 'the blend ends after 0.35 s'); }
process.exit(bad ? 1 : 0);
