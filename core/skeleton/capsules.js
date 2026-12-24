// core/skeleton/capsules.js: capsules and a skull sphere made from a humanoid skeleton, once, for everyone who needs a body shape:
// hair and cloth (keep out of the body), the clipping checker (is a limb inside a wall), ragdoll and hit tests.
// No three.js import: it reads bones through `root.traverse` and `bone.matrixWorld.elements` (any three.js version, r128 on).
// Bone names are Mixamo's (Head, HeadTop_End, Neck, Spine, Spine1, Spine2, LeftShoulder, LeftArm, LeftForeArm, LeftHand, LeftUpLeg, LeftLeg,
// LeftFoot, LeftToeBase, Hips), with or without a "mixamorig:" prefix. A part whose bones are missing is skipped.
//
//   const sk = skeletonCapsules(root);          // after the model is loaded, any pose
//   each frame, after the animation and root.updateMatrixWorld(true):   sk.update();
//   sk.colliders  -> [{type:'capsule', ax,ay,az, bx,by,bz, r, name} | {type:'sphere', x,y,z, r, name}], live objects (cloth.js and strands.js read this format)
//   sk.byName.forearmL.bx ...  sk.unit = head height in metres (head bone to top of skull)

const norm = (n) => n.replace(/^mixamorig\d*[:_]?/, '').replace(/^.*:/, '');

// name, from bone, to bone, radius in head heights. 'sphere' parts take the centre `up` of the way from the first bone to the second.
// 'face' is made in the code below, not from two bones: a capsule from the chin to the forehead, in front of the skull sphere, facing the way the shoulders face.
export const PARTS = [
  ['head', 'sphere', 'Head', 'HeadTop_End', 0.46, 0.5],
  ['neck', 'capsule', 'Neck', 'Head', 0.40],
  ['chest', 'capsule', 'Spine2', 'Neck', 0.80],
  ['belly', 'capsule', 'Spine1', 'Spine2', 0.85],
  ['waist', 'capsule', 'Spine', 'Spine1', 0.80],
  ['hips', 'capsule', 'Hips', 'Spine', 0.90],
  ['shoulderL', 'capsule', 'LeftShoulder', 'LeftArm', 0.50], ['shoulderR', 'capsule', 'RightShoulder', 'RightArm', 0.50],
  ['upperArmL', 'capsule', 'LeftArm', 'LeftForeArm', 0.42], ['upperArmR', 'capsule', 'RightArm', 'RightForeArm', 0.42],
  ['forearmL', 'capsule', 'LeftForeArm', 'LeftHand', 0.34], ['forearmR', 'capsule', 'RightForeArm', 'RightHand', 0.34],
  ['handL', 'sphere', 'LeftHand', 'LeftHandMiddle1', 0.30, 1.0], ['handR', 'sphere', 'RightHand', 'RightHandMiddle1', 0.30, 1.0],
  ['thighL', 'capsule', 'LeftUpLeg', 'LeftLeg', 0.58], ['thighR', 'capsule', 'RightUpLeg', 'RightLeg', 0.58],
  ['shinL', 'capsule', 'LeftLeg', 'LeftFoot', 0.40], ['shinR', 'capsule', 'RightLeg', 'RightFoot', 0.40],
  ['footL', 'capsule', 'LeftFoot', 'LeftToeBase', 0.30], ['footR', 'capsule', 'RightFoot', 'RightToeBase', 0.30],
];
/** Named sets: 'upper' for hair and capes (head to hands), 'full' for everything (checker, ragdoll). */
export const SETS = {
  upper: ['head', 'face', 'neck', 'chest', 'belly', 'shoulderL', 'shoulderR', 'upperArmL', 'upperArmR', 'forearmL', 'forearmR'],
  full: ['face', ...PARTS.map((p) => p[0])],
};

export function skeletonCapsules(root, {set = 'full', parts = null, radiusScale = 1} = {}) {
  const bones = {};
  root.traverse((o) => { if (o.matrixWorld && o.name) { const n = norm(o.name); if (!(n in bones)) bones[n] = o; } });
  if (!bones.Head || !bones.HeadTop_End) throw new Error('skeletonCapsules: needs a Head and a HeadTop_End bone');
  const P = (b) => { const e = b.matrixWorld.elements; return [e[12], e[13], e[14]]; };
  const a0 = P(bones.Head), b0 = P(bones.HeadTop_End), unit = Math.hypot(a0[0] - b0[0], a0[1] - b0[1], a0[2] - b0[2]);
  const want = new Set(parts || SETS[set] || SETS.full);
  const list = [], byName = {}, colliders = [];
  for (const [name, kind, from, to, r, up] of PARTS) {
    if (!want.has(name) || !bones[from] || !bones[to]) continue;
    const c = kind === 'sphere' ? {type: 'sphere', x: 0, y: 0, z: 0, r: r * unit * radiusScale, name} : {type: 'capsule', ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, r: r * unit * radiusScale, name};
    const part = {name, kind, from: bones[from], to: bones[to], up: up ?? 0.5, c};
    list.push(part); byName[name] = c; colliders.push(c);
  }
  let face = null;
  if (want.has('face') && bones.LeftArm && bones.RightArm) {
    const c = {type: 'capsule', ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, r: 0.2 * unit * radiusScale, name: 'face'};
    face = c; list.push({name: 'face', kind: 'face', c}); byName.face = c; colliders.push(c);
  }
  const sk = {unit, parts: list, colliders, byName, bones,
    /** Read the bones into the colliders. Call once per frame, after the pose is final and root.updateMatrixWorld(true). */
    update() {
      if (face) {   // forward = left x up (a character facing +z has its left hand on +x)
        const h = bones.Head.matrixWorld.elements, t = bones.HeadTop_End.matrixWorld.elements, L = bones.LeftArm.matrixWorld.elements, R = bones.RightArm.matrixWorld.elements;
        let ux = t[12] - h[12], uy = t[13] - h[13], uz = t[14] - h[14]; const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
        const lx = L[12] - R[12], ly = L[13] - R[13], lz = L[14] - R[14];
        let fx = ly * uz - lz * uy, fy = lz * ux - lx * uz, fz = lx * uy - ly * ux; const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
        const U = unit; face.ax = h[12] + fx * 0.3 * U + ux * 0.08 * U; face.ay = h[13] + fy * 0.3 * U + uy * 0.08 * U; face.az = h[14] + fz * 0.3 * U + uz * 0.08 * U;   // the chin
        face.bx = h[12] + fx * 0.36 * U + ux * 0.8 * U; face.by = h[13] + fy * 0.36 * U + uy * 0.8 * U; face.bz = h[14] + fz * 0.36 * U + uz * 0.8 * U;   // the forehead
      }
      for (const p of list) {
        if (p.kind === 'face') continue;
        const a = p.from.matrixWorld.elements, b = p.to.matrixWorld.elements, c = p.c;
        if (p.kind === 'sphere') { c.x = a[12] + (b[12] - a[12]) * p.up; c.y = a[13] + (b[13] - a[13]) * p.up; c.z = a[14] + (b[14] - a[14]) * p.up; }
        else { c.ax = a[12]; c.ay = a[13]; c.az = a[14]; c.bx = b[12]; c.by = b[13]; c.bz = b[14]; }
      }
      return sk;
    },
    /** Deepest a point of radius pr is inside any part (metres, 0 = clear), and which part. For the checker: feed it limb or camera points. */
    depth(x, y, z, pr = 0, skip = null) {
      let worst = 0, who = null;
      for (const c of colliders) {
        if (skip && skip.has(c.name)) continue;
        let cx, cy, cz;
        if (c.type === 'sphere') { cx = c.x; cy = c.y; cz = c.z; }
        else {
          const abx = c.bx - c.ax, aby = c.by - c.ay, abz = c.bz - c.az, l2 = abx * abx + aby * aby + abz * abz;
          let t = l2 > 0 ? ((x - c.ax) * abx + (y - c.ay) * aby + (z - c.az) * abz) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
          cx = c.ax + abx * t; cy = c.ay + aby * t; cz = c.az + abz * t;
        }
        const d = c.r + pr - Math.hypot(x - cx, y - cy, z - cz);
        if (d > worst) { worst = d; who = c.name; }
      }
      return {depth: worst, part: who};
    },
  };
  return sk.update();
}
