/* minionskin.js - the minions' real bodies (RJ 12-13 "All characters and monsters should have AAA animations"): two rigged, textured
   models with their own walk and run, and library stance, swing and flinch clips. minions.js still decides everything on its 15 points;
   this draws a skinned body over them: clips while it stands, runs or strikes, the bones aimed along the points while it tumbles. */
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {J} from './ragdoll.js';

// bone -> [the point it starts at, the point it points to], parents first
const AIM = [['Spine', 'pel', 'chs'], ['Neck', 'chs', 'hed'], ['LeftArm', 'shL', 'elL'], ['LeftForeArm', 'elL', 'haL'], ['RightArm', 'shR', 'elR'], ['RightForeArm', 'elR', 'haR'],
  ['LeftUpLeg', 'hpL', 'knL'], ['LeftLeg', 'knL', 'ftL'], ['RightUpLeg', 'hpR', 'knR'], ['RightLeg', 'knR', 'ftR']];
const CHILD = {Spine: ['Spine1', 'Spine2', 'Neck'], Neck: ['Head'], LeftArm: ['LeftForeArm'], LeftForeArm: ['LeftHand'], RightArm: ['RightForeArm'], RightForeArm: ['RightHand'],
  LeftUpLeg: ['LeftLeg'], LeftLeg: ['LeftFoot'], RightUpLeg: ['RightLeg'], RightLeg: ['RightFoot']};
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _w = new THREE.Quaternion(), _p = new THREE.Quaternion();

/* template: {scene, clips: {run, walk, idle, strike, hit}}, height: how tall the body stands (world units) */
export function makeSkin(template, height) {
  const body = SkeletonUtils.clone(template.scene), root = new THREE.Group();
  const box = new THREE.Box3().setFromObject(template.scene), k = height / (box.max.y - box.min.y);
  body.scale.setScalar(k); body.position.y = -box.min.y * k; root.add(body);
  const mats = [];
  body.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.castShadow = true; o.frustumCulled = false; mats.push(o.material); } });
  const bone = n => body.getObjectByName('mixamorig' + n) || body.getObjectByName('mixamorig:' + n);
  const mixer = new THREE.AnimationMixer(body), acts = {};
  for (const n in template.clips) if (template.clips[n]) acts[n] = mixer.clipAction(template.clips[n]);
  let cur = null, fresh = true;
  function play(name, speed, once, dt) {
    const next = acts[name];
    // minions-janky-popping: the very first clip starts at full weight; faded in, it blended with the bind pose (arms out) for its first frames
    if (next !== cur) { next.reset(); next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); next.clampWhenFinished = true; if (!fresh) next.fadeIn(.12); fresh = false; next.play(); if (cur) cur.fadeOut(.12); cur = next; }
    next.timeScale = speed; mixer.update(dt);
  }
  // tumbling: each bone turns so it lies along its two points, the hips sit on the pelvis point
  function aim(P) {
    if (cur) { mixer.stopAllAction(); cur = null; }
    const at = (n, v) => v.set(P[J[n] * 3], P[J[n] * 3 + 1], P[J[n] * 3 + 2]);
    root.rotation.set(0, root.rotation.y, 0); root.updateMatrixWorld(true);
    const hips = bone('Hips'); at('pel', _a); root.position.add(_a.sub(hips.getWorldPosition(_b))); root.updateMatrixWorld(true);
    for (const [n, from, to] of AIM) {
      const b = bone(n), c = b && (CHILD[n] || []).map(bone).find(Boolean); if (!c) continue;
      c.getWorldPosition(_a).sub(b.getWorldPosition(_b)).normalize(); at(to, _b); const d = _b.clone().sub(at(from, new THREE.Vector3())).normalize();
      _q.setFromUnitVectors(_a, d); b.getWorldQuaternion(_w); b.parent.getWorldQuaternion(_p);
      b.quaternion.copy(_p.invert().multiply(_q.multiply(_w))); b.updateMatrixWorld(true);
    }
  }
  return {
    root, play, aim,
    glow(v) { for (const m of mats) if (m.emissive) { if (!m.userData.e) m.userData.e = m.emissive.clone(); m.emissive.copy(m.userData.e).addScalar(v); } },
    fade(a) { for (const m of mats) { m.transparent = a < 1; m.opacity = a; m.depthWrite = a > .5; } },
    dispose() { mixer.stopAllAction(); for (const m of mats) m.dispose(); },
  };
}
