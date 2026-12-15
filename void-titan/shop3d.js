// UC-SBF20: the 3D scene behind the shop panel (shop.js). A weapon shop with a shopkeeper who idles, waves when you walk in,
// cheers when you buy and nods when you sell. It draws inside view.js's own renderer, scene and post stack, the same way
// select3d.js does: view.showcase.setHook(frame) hands this file the frame while the shop is open, and the hook that was there
// (the boss select screen's) is handed back on close. The shop sits far from the fight deck (ORG) so nothing of the fight shows.
//
// Models (both CC0 from the Meshy community, remeshed to 30k triangles in Meshy, packed with meshopt + webp 1024):
//   shop/armory.glb  "Bullet Armory" cutaway weapon shop, by bitstyler  (a bronze-and-steel capsule shop with a counter and racks)
//   shop/keeper.glb  "Dieselpunk Workshop Robot" by MintFern (a brass robot with a crane arm), rigged in Meshy (Mixamo skeleton)
// The keeper's clips are Meshy's public clip library (clips/), retargeted onto the rig by view.js's retargetClip.
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const ORG = [900, 0, 0];
const STACK_ASPECT = 1.25;     // the same cut-off as index.html's @media (max-aspect-ratio:5/4)
const CLIPS = { idle: 'idle', greet: 'big_wave_hello-v6', buy: 'cheer_with_one_hand_up-v6', sell: 'agree_gesture-v6' };
// every number that places things lives here, so the screenshots can be tuned from the page console (window.__sbfShop3d.P)
export const P = {
  shopW: 11,                     // world width of the armory
  shopRotY: 0,                   // turns the armory so its open side faces the camera
  shopY: 0,
  // final pass 2026-12-10: the camera came in on the counter so the keeper is the figure of the frame, not a speck in a whole-shop
  // long shot that was cut off at the screen's left edge anyway (polish/out/final/shop_*); he stands nearer the counter (taller and his waving hand goes through the roof)
  keeper: { x: 0.1, y: 0.45, z: 0.1, h: 4.6, rotY: 0 },
  cam: { x: 0, y: 3.8, z: 6.8, ly: 3.2, lz: 0, fov: 40 },
  panelShare: 0.56,              // fraction of a wide screen the shop panel covers (the scene is centred in the rest)
};

// the two model files, read ONCE for the shop screen and the hub's Armory (hub3d.js clones them): {armory, keeper} glTF results
let shared = null;
export function loadShopModels(V) {
  return shared || (shared = Promise.all([V.loader.loadAsync('shop/armory.glb'), V.loader.loadAsync('shop/keeper.glb')]).then(([armory, keeper]) => ({ armory, keeper })));
}

export function createShop3d({ view }) {
  const V = view.showcase, T = V.THREE, scene = V.scene, cam = V.camera;
  const root = new T.Group(); root.visible = false; scene.add(root);   // sits at the origin while models are measured, then moves to ORG
  let ready = null, open = false, prevHook = null, t = 0, opened = 0, keeper = null, shop = null, mixer = null, acts = {}, cur = null, lights = [];

  function load() {
    if (ready) return ready;
    ready = (async () => {
      const { armory: a, keeper: k } = await loadShopModels(V);   // UC-HUB 2: shared with the hub's Armory
      shop = a.scene.clone(true); shop.traverse(n => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; n.frustumCulled = false; } });
      root.add(shop);
      keeper = SkeletonUtils.clone(k.scene); keeper.traverse(n => { if (n.isMesh) { n.castShadow = true; n.frustumCulled = false; } });
      const holder = new T.Group(); holder.add(keeper); root.add(holder); keeper.userData.holder = holder;
      keeper.updateMatrixWorld(true); const box = new T.Box3().setFromObject(keeper);
      keeper.userData.k = 1 / (box.max.y - box.min.y); keeper.userData.floor = box.min.y; keeper.userData.cx = (box.max.x + box.min.x) / 2;
      mixer = new T.AnimationMixer(keeper);
      const clips = await Promise.all(Object.entries(CLIPS).map(([act, f]) => V.loadClip(f).then(S => V.retargetClip(keeper, S, act))));
      for (const c of clips) acts[c.name] = mixer.clipAction(c);
      acts.idle.play(); cur = acts.idle;
      mixer.addEventListener('finished', () => back());
      // a little life: a warm lamp over the counter and a cyan glow from the tech racks
      const warm = new T.PointLight(0xffb15c, 22, 14, 1.6), cyan = new T.PointLight(0x4fe3ff, 16, 12, 1.6);
      root.add(warm, cyan); lights = [warm, cyan]; warm.position.set(0, 3.2, 1.2); cyan.position.set(-2.6, 2.2, 1.6);
      layout();
    })();
    return ready;
  }
  function layout() {
    if (!shop) return;
    root.position.set(0, 0, 0); root.updateMatrixWorld(true);
    shop.rotation.set(0, P.shopRotY, 0); shop.scale.setScalar(1); shop.position.set(0, 0, 0); shop.updateMatrixWorld(true);
    const b = new T.Box3().setFromObject(shop), s = P.shopW / (b.max.x - b.min.x);
    shop.scale.setScalar(s); shop.updateMatrixWorld(true);
    const b2 = new T.Box3().setFromObject(shop);
    shop.position.set(-(b2.max.x + b2.min.x) / 2, P.shopY - b2.min.y, -(b2.max.z + b2.min.z) / 2);
    const K = P.keeper, kh = keeper.userData.holder, k = K.h * keeper.userData.k;
    keeper.scale.setScalar(k); keeper.position.set(-keeper.userData.cx * k, -keeper.userData.floor * k, 0);
    kh.position.set(K.x, K.y, K.z); kh.rotation.y = K.rotY;
    root.position.set(...ORG); root.updateMatrixWorld(true);
  }
  function play(name, once) {
    const a = acts[name]; if (!a) throw new Error('shop keeper has no clip ' + name);
    a.reset(); a.setLoop(once ? T.LoopOnce : T.LoopRepeat, Infinity); a.clampWhenFinished = true;
    if (cur && cur !== a) a.crossFadeFrom(cur, 0.25, false);
    a.play(); cur = a;
  }
  function back() { if (cur !== acts.idle) play('idle', false); }
  function react(kind) { if (!open || !acts[kind]) return; play(kind, true); }

  const eye = new T.Vector3(), look = new T.Vector3();
  function frame(dt) {
    dt = Math.min(dt, 0.1); t += dt; opened = Math.min(1, opened + dt * 1.2);
    V.setStage('void'); V.boss.pivot.visible = false;
    if (mixer) mixer.update(dt);
    const w = innerWidth, h = innerHeight, asp = w / h;
    // the panel covers the right part of a wide screen: shift the picture so the scene is centred in what is left
    const el = document.getElementById('shop'), inner = el && el.querySelector('.in');
    const C = P.cam, intro = 1 - (1 - opened) ** 3, narrow = Math.max(0, Math.min(1, (1.7 - asp) / 0.9));
    if (asp <= STACK_ASPECT && inner) {
      // tall window (shop.js CSS stacks the panel under the scene): frame the keeper in the band above the panel, the way select3d.js frames a hero
      const top = Math.max(60, inner.getBoundingClientRect().top - 6), cy = top / 2;
      cam.aspect = asp; cam.setViewOffset(w, h, 0, h / 2 - cy, w, h); cam.fov = 40;
      const ppu = Math.min(0.85 * top / 6.4, 1.3 * w / P.shopW), d = (h / ppu) / (2 * Math.tan(cam.fov * Math.PI / 360)) * (1 + (1 - intro) * 0.3);
      eye.set(ORG[0] + Math.sin(t * 0.25) * 0.5 * intro, 3.3 + (1 - intro) * 1.2, ORG[2] + d);
      look.set(ORG[0], 2.6, ORG[2] + C.lz);
      cam.position.copy(eye); cam.lookAt(look); cam.updateProjectionMatrix();
    } else {
    const left = inner ? Math.max(0, inner.getBoundingClientRect().left) : w;
    const share = left > w * 0.2 && w > 600 ? left / w : 1;
    cam.aspect = asp; cam.setViewOffset(w, h, w * (1 - share) / 2, 0, w, h);
    cam.fov = C.fov + narrow * 10;
    const back = 1 / (0.35 + 0.65 * share);          // with the panel up, the shop has to fit in what is left of the width
    eye.set(ORG[0] + C.x + Math.sin(t * 0.25) * 0.5 * intro, C.y * (0.5 + 0.5 * back) + (1 - intro) * 1.6, ORG[2] + (C.z + (1 - intro) * 4 + narrow * 2.5) * back);
    look.set(ORG[0] + C.x * 0.5, C.ly, ORG[2] + C.lz);
    cam.position.copy(eye); cam.lookAt(look); cam.updateProjectionMatrix();
    }
    lights.forEach((l, i) => { l.intensity = (i ? 15 : 20) * (1 + Math.sin(t * (i ? 1.7 : 2.3)) * 0.08); });
    V.bloom.strength += (0.08 - V.bloom.strength) * Math.min(1, dt * 4);
    V.tickFx(dt);
    V.draw();
  }

  async function show() {
    if (open) return; open = true;
    await load(); if (!open) return;
    root.visible = true; opened = 0; t = 0; layout();
    prevHook = V.hook; V.setHook(frame); play('greet', true);
  }
  function hide() {
    if (!open) return; open = false; root.visible = false;
    if (V.hook === frame) { cam.clearViewOffset(); V.setHook(prevHook); }
    prevHook = null; if (mixer) { mixer.stopAllAction(); acts.idle && acts.idle.reset().play(); cur = acts.idle; }
  }
  function probe() {              // the keeper's projected screen rect (polish/tools/select_layout.py)
    const c = new T.Vector3(), b = new T.Box3().setFromObject(keeper), r = { l: 1e9, t: 1e9, r: -1e9, b: -1e9 };
    for (let i = 0; i < 8; i++) {
      c.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(cam);
      const x = (c.x * 0.5 + 0.5) * innerWidth, y = (0.5 - c.y * 0.5) * innerHeight;
      r.l = Math.min(r.l, x); r.r = Math.max(r.r, x); r.t = Math.min(r.t, y); r.b = Math.max(r.b, y);
    }
    return { subject: r, settled: opened >= 1 && !!keeper };
  }
  const api = { show, hide, react, P, layout, probe, preload: load,   // preload: UC-HUB 2, the hub warms the shop scene once its Armory stands
  get ready() { return ready; }, get open() { return open; } };
  window.__sbfShop3d = api;
  return api;
}
