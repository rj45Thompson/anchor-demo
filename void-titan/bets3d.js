// UC-SBF23: the BET BOOTH backdrop ("PLACE YOUR BETS" before each fight): a Meshy betting window built into the arena wall with a chalk odds board,
// a lantern and the pit beyond, a dark crowd silhouetted along the rail, and a slot for the boss you are betting on to be seen beyond the window.
// Mount: mountBets(view, el, bossId).
//   shop/bets.glb  betting-booth diorama, Meshy, remeshed to 30k triangles, meshopt + webp 1024
import { createDiorama3d } from './diorama3d.js';

export const BETS_P = {
  w: 11, depth: 2.5, margin: 1.1, bg: ['#4a2812', '#20110a', '#09050a', '#040208'], bgY: 10, bgZ: 22, rotY: 0, fitH: 12.6, bloom: 0.3, stackEyeY: 6.4, stackLookY: 6.4, stackMargin: 1.1,
  crowd: { n: 13, z: 7.6, y: -0.5, spread: 6.4 },     // the dark crowd along the bottom of the frame, facing the window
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
function betsExtras({ T, V, root, P, org }) {
  const mat = new T.MeshBasicMaterial({ color: 0x24160f });
  const crowd = new T.Group(); root.add(crowd); const folk = [];
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < P.crowd.n; i++) {
    const g = new T.Group(), hgt = 1.55 + rnd() * 0.5;
    const body = new T.Mesh(new T.CapsuleGeometry(0.34, hgt * 0.5, 4, 10), mat); body.position.y = hgt * 0.42; body.scale.set(1.25, 1, 0.8);
    const head = new T.Mesh(new T.SphereGeometry(0.23, 12, 10), mat); head.position.y = hgt * 0.42 + hgt * 0.25 + 0.5;
    const arm = new T.Mesh(new T.CapsuleGeometry(0.1, 0.6, 3, 6), mat); arm.position.set(0.42, hgt * 0.62, 0); arm.rotation.z = -0.5;
    const arm2 = arm.clone(); arm2.position.x = -0.42; arm2.rotation.z = 0.5;
    g.add(body, head, arm, arm2); const x = (i / (P.crowd.n - 1) - 0.5) * 2 * P.crowd.spread + (rnd() - 0.5) * 0.9;
    g.position.set(x, P.crowd.y, P.crowd.z + rnd() * 1.6 + Math.abs(x) * 0.1); g.rotation.y = Math.PI + x * 0.03;
    crowd.add(g); folk.push({ g, arm, arm2, ph: rnd() * 6.28, sp: 1.6 + rnd() * 1.4, y0: g.position.y, cheer: rnd() > 0.5 });
  }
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
        f.arm.rotation.z = f.cheer ? -2.5 + Math.sin(t * f.sp * 2 + f.ph) * 0.5 : -0.5; f.arm2.rotation.z = f.cheer ? 2.5 - Math.sin(t * f.sp * 2 + f.ph + 1) * 0.5 : 0.5;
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
