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
process.exit(bad ? 1 : 0);
