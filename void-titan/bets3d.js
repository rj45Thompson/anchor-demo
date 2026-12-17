// UC-SBF23: the BET BOOTH backdrop ("PLACE YOUR BETS" before each fight): a Meshy betting window built into the arena wall with a chalk odds board,
// a lantern and the pit beyond, a dark crowd silhouetted along the rail, and a slot for the boss you are betting on to be seen beyond the window.
// Mount: mountBets(view, el, bossId).
//   shop/bets.glb  betting-booth diorama, Meshy, remeshed to 30k triangles, meshopt + webp 1024
import { createDiorama3d } from './diorama3d.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export const BETS_P = {
  w: 11, depth: 2.5, margin: 1.1, bg: ['#4a2812', '#20110a', '#09050a', '#040208'], bgY: 10, bgZ: 22, rotY: 0, fitH: 12.6, bloom: 0.3, stackEyeY: 6.4, stackLookY: 6.4, stackMargin: 1.1,
  crowd: { n: 13, z: 5.2, y: -0.9, spread: 6.4, tint: 0.55 },     // the dark crowd along the bottom of the frame, facing the window
  boss: { z: -17, dx: 0, scale: 0.8, floorY: -5.5, tint: 0.5, glow: 0.9 },
  cam: { x: 0, y: 5.6, z: 9.6, ly: 5.2, lz: 0, fov: 40 },
};
export function createBets3d({ view }) {
  const api = createDiorama3d({
    view, name: 'bets3d', org: [900, 0, 360], P: BETS_P,
    files: { scene: 'shop/bets.glb' }, clips: {}, extras: betsExtras,
    lights: [{ color: 0xffb15c, i: 70, d: 16, p: [0, 4.2, 3], f: 2.3 }, { color: 0xff8a3c, i: 40, d: 12, p: [-3.2, 3.0, 2], f: 1.7 }],
  });
  window.__sbfBets3d = api; return api;
}
export function mountBets(view, el, bossId) { const s = window.__sbfBets3d || createBets3d({ view }); s.show(el, { boss: bossId }); return s; }

// the crowd (flat dark silhouettes against the lit booth, bobbing and cheering) and the slot for the boss you bet on, looming beyond the booth
function betsExtras({ T, V, view, root, P, org }) {
  // rj-tripo-8b: the crowd along the rail is the three rigged gamblers (props/casino-gambler-N.glb), backs to us; the cheering ones throw their arms up
  const crowd = new T.Group(); root.add(crowd); const folk = [];
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const poseArm = (m, side, dir) => {   // the bone's rotation that points this arm along dir (model space), from the bind pose
    let arm = null, fore = null;
    m.traverse((o) => { const n = o.name.replace(/^mixamorig:?/, ''); if (n === side + 'Arm') arm = o; else if (n === side + 'ForeArm') fore = o; });
    if (!arm || !fore) throw new Error('bets3d: gambler has no ' + side + ' arm bones');
    m.updateMatrixWorld(true);
    const from = fore.getWorldPosition(new T.Vector3()).sub(arm.getWorldPosition(new T.Vector3())).normalize();
    const to = new T.Vector3(from.x, 0, from.z).setLength(dir[0]); to.y = dir[1]; to.normalize();
    const pq = arm.parent.getWorldQuaternion(new T.Quaternion()), wq = arm.getWorldQuaternion(new T.Quaternion());
    return { arm, q: pq.invert().multiply(new T.Quaternion().setFromUnitVectors(from, to).multiply(wq)) };
  };
  Promise.all([1, 2, 3].map((i) => V.loader.loadAsync('props/casino-gambler-' + i + '.glb'))).then((gs) => {
    for (let i = 0; i < P.crowd.n; i++) {
      const m = SkeletonUtils.clone(gs[i % 3].scene), g = new T.Group(), hgt = 2.25 + rnd() * 0.5, box = new T.Box3().setFromObject(m, true);
      let la = null, ra = null; m.traverse((o) => { if (/LeftArm$/.test(o.name)) la = o; else if (/RightArm$/.test(o.name)) ra = o; });
      m.updateMatrixWorld(true);
      const left = la.getWorldPosition(new T.Vector3()).sub(ra.getWorldPosition(new T.Vector3())), front = left.cross(new T.Vector3(0, 1, 0)), yaw = -Math.atan2(front.x, front.z);   // turn each body so its own front is +z, then the group turns it to the booth
      const arms = ['Left', 'Right'].map((s) => { const lo = poseArm(m, s, [0.28, -1, 0]), hi = poseArm(m, s, [0.42, 1, 0]); return { arm: lo.arm, lo: lo.q, hi: hi.q }; });
      const k = hgt / (box.max.y - box.min.y); m.scale.multiplyScalar(k); m.position.y = -box.min.y * k;
      m.traverse((o) => { if (!o.isMesh) return; o.frustumCulled = false; o.material = o.material.clone(); o.material.color.setScalar(P.crowd.tint); o.material.metalness = 0; o.material.emissive.set(0x3a1d0c); o.material.emissiveMap = o.material.map; });
      const turn = new T.Group(); turn.rotation.y = yaw; turn.add(m); g.add(turn); const x = (i / (P.crowd.n - 1) - 0.5) * 2 * P.crowd.spread + (rnd() - 0.5) * 0.9;
      g.position.set(x, P.crowd.y, P.crowd.z + rnd() * 1.6 + Math.abs(x) * 0.1); g.rotation.y = Math.PI + x * 0.03;
      crowd.add(g); folk.push({ g, arms, ph: rnd() * 6.28, sp: 1.6 + rnd() * 1.4, y0: g.position.y, cheer: rnd() > 0.5 });
    }
    return view.prewarm([crowd], false);
  }).catch((e) => console.error('bets3d: gambler crowd failed', e));
  let want = null, busy = false, fitFor = null;
  const bossRoot = V.bossRoot, pivot = V.boss.pivot, box = new T.Box3();
  async function setBoss(id) {
    if (!id || busy) return; busy = true;
    try { await V.loadBoss(id); V.setBoss(id); fitFor = null; } catch (e) { console.error('bets3d: boss', id, e); } finally { busy = false; }
  }
  return {
    open(o) { want = (o && o.boss) || null; fitFor = null; if (want) setBoss(want); },
    close() { want = null; fitFor = null; },
    tick(dt, t) {
      for (const f of folk) {
        f.g.position.y = f.y0 + Math.abs(Math.sin(t * f.sp + f.ph)) * 0.1 * (f.cheer ? 1.7 : 0.6);
        f.arms.forEach((a, j) => a.arm.quaternion.slerpQuaternions(a.lo, a.hi, f.cheer ? 0.84 + Math.sin(t * f.sp * 2 + f.ph + j) * 0.16 : 0));
      }
      if (!want) return;
      if (V.bossId !== want) { if (!busy) setBoss(want); return; }
      V.setStage('void');
      bossRoot.position.set(org[0] + P.boss.dx, 0, org[2] + P.boss.z); pivot.scale.setScalar(P.boss.scale);
      pivot.rotation.set(0, Math.sin(t * 0.3) * 0.18, 0);
      if (fitFor !== want) { pivot.position.y = 0; pivot.updateMatrixWorld(true); box.setFromObject(pivot); P.boss.y0 = P.boss.floorY - box.min.y; fitFor = want; }
      pivot.position.y = P.boss.y0 + Math.sin(t * 1.3) * 0.25; pivot.visible = true;
      for (const m of V.boss.mats) { m.color.setScalar(P.boss.tint); m.emissiveIntensity = P.boss.glow; }
    },
  };
}
