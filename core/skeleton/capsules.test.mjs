import {skeletonCapsules, SETS, PARTS} from './capsules.js';
let bad = 0; const check = (c, w) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + w); };
// a stand-in skeleton: objects with a name and a 4x4 matrixWorld (column major, position in 12..14), and traverse()
const mk = (name, x, y, z) => { const e = new Array(16).fill(0); e[0] = e[5] = e[10] = e[15] = 1; e[12] = x; e[13] = y; e[14] = z; return {name, matrixWorld: {elements: e}}; };
const pose = (dx = 0) => [['mixamorig:Hips', 0, 1, 0], ['mixamorig:Spine', 0, 1.1, 0], ['mixamorig:Spine1', 0, 1.25, 0], ['mixamorig:Spine2', 0, 1.4, 0], ['mixamorig:Neck', 0, 1.55, 0], ['mixamorig:Head', 0, 1.7, 0], ['mixamorig:HeadTop_End', 0, 1.92, 0],
  ['mixamorig:LeftShoulder', 0.1, 1.5, 0], ['mixamorig:LeftArm', 0.2, 1.5, 0], ['mixamorig:LeftForeArm', 0.45, 1.5, 0], ['mixamorig:LeftHand', 0.7, 1.5, 0],
  ['mixamorig:LeftUpLeg', 0.1, 0.95, 0], ['mixamorig:LeftLeg', 0.1, 0.5, 0], ['mixamorig:LeftFoot', 0.1, 0.08, 0], ['mixamorig:LeftToeBase', 0.1, 0.02, 0.15]].map(([n, x, y, z]) => mk(n, x + dx, y, z));
const root = {traverse(f) { for (const b of this.b) f(b); }, b: pose()};
const sk = skeletonCapsules(root);
check(Math.abs(sk.unit - 0.22) < 1e-9, 'unit: the head height comes from Head to HeadTop_End');
check(['head', 'neck', 'chest', 'belly', 'waist', 'hips', 'shoulderL', 'upperArmL', 'forearmL', 'thighL', 'shinL', 'footL'].every((n) => sk.byName[n]) && !sk.byName.shoulderR && !sk.byName.handL, 'parts: the bones that exist give parts, missing bones are skipped');
check(sk.byName.head.type === 'sphere' && Math.abs(sk.byName.head.y - 1.81) < 1e-9, 'head: a sphere half a head up from the head bone');
check(sk.byName.forearmL.ax === 0.45 && sk.byName.forearmL.bx === 0.7, 'capsules read the bone positions');
for (const b of root.b) b.matrixWorld.elements[12] += 5;   // the same bones, moved by the animation
sk.update();
check(sk.byName.forearmL.ax === 5.45, 'update(): follows the bones');
check(sk.depth(5.45, 1.5, 0, 0).depth > 0.07 && sk.depth(5, 3, 0, 0).depth === 0, 'depth(): a point on a limb is inside it, a point in the air is clear');
check(sk.depth(5.45, 1.5, 0, 0).part === 'forearmL' || sk.depth(5.45, 1.5, 0, 0).part === 'upperArmL' || sk.depth(5.45, 1.5, 0, 0).part, 'depth(): says which part');
const up = skeletonCapsules(root, {set: 'upper'});
check(!up.byName.thighL && up.byName.neck, 'set upper: no legs, for hair and capes');
check(skeletonCapsules(root, {radiusScale: 2}).byName.neck.r === 2 * sk.byName.neck.r, 'radiusScale fattens everything');
let threw = false; try { skeletonCapsules({traverse() {}}); } catch (e) { threw = true; } check(threw, 'a rig with no head says so');
check(PARTS.length === SETS.full.length, 'sets: full lists every part');
console.log(bad ? `${bad} FAILED` : 'all ok'); process.exit(bad ? 1 : 0);
