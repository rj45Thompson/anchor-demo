/* summonfall.js - rj-ragdoll-summons (RJ 12-16 "I want Ragdoll working on everything"): a summon whose time ends leaves a body on the deck.
   Use case. Actor: a player whose turret, treant or clones are up. 1. the time runs out -> the model is still there on the next frame, falling.
   2. a clone -> a Verlet ragdoll of its own rig; the treant -> it topples from its foot; the turret -> it breaks into pieces that drop and roll.
   3. a moment at rest -> the pieces shrink away and nothing is left. Alt: the fight ends -> every body is cleared at once.
   View only: the sim removes a summon exactly as before and nothing here reaches it. */
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {makeSkin} from './minionskin.js';
import {Ragdoll, posePoints, J} from './ragdoll.js';
import {expired} from './summonends.js';

const REST = {clone: 2.2, treant: 2.4, turret: 2}, OUT = .4, CAP = 8;

// rj-ragdoll-turret-open-shells: the model is hollow, so the far wall of a cut piece is seen from behind; it draws as bare gunmetal, no texture, no glow
const INSIDE = new THREE.MeshStandardMaterial({color: 0x454951, emissive: 0x15171b, metalness: .5, roughness: .6, side: THREE.BackSide});

function pieces(src) {
  // the turret's triangles sorted into a 2 x 3 x 2 grid of cells: each cell that holds any becomes one loose piece, centred on itself
  src.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(src), size = box.getSize(new THREE.Vector3()), out = [], v = new THREE.Vector3();
  src.traverse(o => {
    if (!o.isMesh) return;
    const g = o.geometry, P = g.attributes.position, U = g.attributes.uv, I = g.index, n = I ? I.count : P.count, cells = new Map();
    for (let i = 0; i < n; i += 3) {
      const tri = [], c = new THREE.Vector3();
      for (let k = 0; k < 3; k++) { const j = I ? I.getX(i + k) : i + k; v.fromBufferAttribute(P, j).applyMatrix4(o.matrixWorld); c.add(v); tri.push(v.x, v.y, v.z, U ? U.getX(j) : 0, U ? U.getY(j) : 0); }
      c.divideScalar(3);
      const cell = (a, m) => Math.min(m - 1, Math.floor((c[a] - box.min[a]) / (size[a] || 1) * m)), key = cell('x', 2) + 2 * cell('y', 3) + 6 * cell('z', 2);
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(...tri);
    }
    const front = o.material.clone(); front.side = THREE.FrontSide;   // rj-ragdoll-turret-open-shells: the skin draws outward only; INSIDE draws what a cut opens
    for (const a of cells.values()) {
      const m = a.length / 5, pos = new Float32Array(m * 3), uv = new Float32Array(m * 2), geo = new THREE.BufferGeometry();
      for (let i = 0; i < m; i++) { pos.set(a.slice(i * 5, i * 5 + 3), i * 3); uv.set(a.slice(i * 5 + 3, i * 5 + 5), i * 2); }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.computeBoundingBox(); const mid = geo.boundingBox.getCenter(new THREE.Vector3()); geo.translate(-mid.x, -mid.y, -mid.z); geo.computeVertexNormals();
      out.push({geo, mid, mat: front});
    }
  });
  if (!out.length) throw new Error('summoned-turret.glb gave no pieces');
  return out;
}

export function createSummonFalls({scene, loader, ready, floor, box, puff, coarse, dirty, tint}) {
  const falls = [], v = new THREE.Vector3();
  let prev = [], turretParts = null, rig = null;
  loader.load('props/shadow-clone.glb', gl => {
    rig = {scene: gl.scene, clips: {}};
    const warm = body(); warm.skin.root.visible = false; scene.add(warm.skin.root); if (dirty) dirty();   // its shader is linked before the first clone falls
  }, undefined, e => console.error('summon fall: shadow-clone.glb failed to load', e));
  function body() {
    const skin = makeSkin(rig, 2.5);
    skin.root.traverse(o => { if (o.isMesh) tint(o.material); });
    return {skin};
  }
  function begin(s) {
    const {k, x} = s;
    if (k === 'clone') {
      if (!rig) return null;
      const {skin} = body(), f = x > 0 ? -1 : 1, sc = 2.5 / 2.35;
      const r = new Ragdoll(posePoints({}, s.px, s.py, s.pz, f, sc), {floor, box, scale: sc}), c = J.chs * 3, P = r.p;
      r.impulse(-f * 4.2, 3.6, .6, P[c], P[c + 1], P[c + 2], .6);
      r.impulse(-f * 2.2, 1.2, 0, P[J.hed * 3], P[J.hed * 3 + 1], P[J.hed * 3 + 2], .25);
      skin.root.rotation.y = f * Math.PI / 2; skin.aim(r.p); scene.add(skin.root);
      return {k, t: 0, root: skin.root, step(dt, out) { r.update(dt, coarse ? 2 : 3); skin.aim(r.p); if (out > 0) skin.fade(.84 * (1 - out)); }, end() { scene.remove(skin.root); skin.dispose(); }};
    }
    const src = ready[k];
    if (!src) return null;
    if (k === 'treant') {
      const root = new THREE.Group(), q = src.clone(), dir = x > 0 ? -1 : 1, foot = .38;
      q.position.x -= dir * foot; root.add(q); root.position.set(x + dir * foot, 0, -1.2); scene.add(root);
      const bb = new THREE.Box3().setFromObject(src), half = (bb.max.x - bb.min.x) / 2;
      let a = 0, w = .9, down = false;
      return {k, t: 0, root, step(dt, out) {
        for (let left = Math.min(dt, .1); left > 0; left -= 1 / 120) {
          const h = Math.min(left, 1 / 120); w += 9 * Math.sin(a + .08) * h; a += w * h;
          if (a > 1.42) { a = 1.42; if (!down) { down = true; puff(x + dir * 2, .15, -1.2, 10); } w = w > .9 ? -w * .2 : 0; }
        }
        root.rotation.z = -dir * a; root.position.y = half * .42 * Math.sin(a) ** 3; root.scale.setScalar(1 - out * out);
      }, end() { scene.remove(root); }};
    }
    turretParts ||= pieces(src);
    const root = new THREE.Group(), turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.ry), bits = [];
    for (const p of turretParts) {
      const m = new THREE.Mesh(p.geo, p.mat); m.castShadow = true; m.position.copy(p.mid).applyQuaternion(turn); m.quaternion.copy(turn);
      m.add(new THREE.Mesh(p.geo, INSIDE));
      const out = m.position.clone(); out.y = 0;
      bits.push({m, vel: new THREE.Vector3(out.x * 4.5 + (Math.random() - .5), 1.4 + m.position.y * 2.6 + Math.random(), out.z * 3 + (Math.random() - .5) * .8), spin: new THREE.Vector3().randomDirection().multiplyScalar(5 + Math.random() * 5)});
      m.position.x += x; m.position.z += .5; root.add(m);
    }
    scene.add(root); puff(x, .3, .5, 7);
    return {k, t: 0, root, step(dt, out) {
      const h = Math.min(dt, 1 / 30);
      for (const b of bits) {
        b.vel.y -= 22 * h; b.m.position.addScaledVector(b.vel, h);
        const sp = b.spin.length();
        if (sp > .01) b.m.quaternion.premultiply(_q.setFromAxisAngle(v.copy(b.spin).divideScalar(sp), sp * h));
        const bb = b.m.geometry.boundingBox; _b.copy(bb).applyMatrix4(_m.makeRotationFromQuaternion(b.m.quaternion));
        const low = b.m.position.y + _b.min.y;
        if (low < 0) { b.m.position.y -= low; if (b.vel.y < 0) b.vel.y = b.vel.y < -2.5 ? -b.vel.y * .25 : 0; const fr = Math.exp(-7 * h); b.vel.x *= fr; b.vel.z *= fr; b.spin.multiplyScalar(fr); }
        b.m.scale.setScalar(1 - out * out);
      }
    }, end() { scene.remove(root); }};
  }
  const _q = new THREE.Quaternion(), _b = new THREE.Box3(), _m = new THREE.Matrix4();
  function clear() { for (const f of falls) f.end(); falls.length = 0; prev = []; }
  // now: the summons drawn this frame, [{k, x, t, own, px, py, pz, ry}]
  function frame(now, dt, play) {
    if (!play) { if (falls.length || prev.length) clear(); return; }
    for (const s of expired(prev, now)) {
      const f = begin(s);
      if (!f) continue;
      falls.push(f); if (dirty) dirty();
      while (falls.length > CAP) falls.shift().end();
    }
    prev = now;
    for (let i = falls.length - 1; i >= 0; i--) {
      const f = falls[i]; f.t += dt;
      const out = Math.max(0, (f.t - REST[f.k]) / OUT);
      if (out >= 1) { f.end(); falls.splice(i, 1); continue; }
      f.step(dt, out);
    }
  }
  return {frame, clear, falls};
}