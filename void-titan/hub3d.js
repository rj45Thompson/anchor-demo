// UC-HUB 2: the Armory in the hub is the real thing: shop/armory.glb (the cutaway armory) with shop/keeper.glb (the brass robot keeper)
// standing in it, the same two models shop3d.js shows behind the between-boss shop. They are loaded ONCE (shop3d.js loadShopModels) and
// cloned here, so the shop screen and the hub share one download and one set of geometry.
//
// Lazy and nearest first: nothing loads until the hub has drawn its first frames with the player's hero in it (hub.js asks once the
// hero stands), and when there are several model stations the nearest one to the player goes first. The keeper idles, and waves once
// when the player walks into the Armory's reach.
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {loadShopModels} from './shop3d.js';
import {loadGlbOnce} from './diorama3d.js';
import {DETAIL} from './detail.js';
import {townUrl} from './townmodels.js';
// UC-SBF32 4: the Pit is the betting booth (shop/bets.glb) with the bookie (shop/hall_bookie.glb) at its window; UC-SBF32 6: the Training Grounds
// are the training yard (shop/trainer.glb) with its coach (shop/trainer_coach.glb). The same files the bets, hall and trainer screens show behind
// them (bets3d.js, hall3d.js, trainer3d.js), loaded once (diorama3d.js loadGlbOnce) and cloned here.
//   w: the model's width in the hub; k: the character {x, z, h (height), yaw} in the station's own frame (+z faces the plaza)
// UC-LOBBY2: the coach stands in a real fighting stance (combat_stance), not the arms-out idle
export const DIO = {
  pit: {scene: 'shop/bets.glb', keeper: 'shop/hall_bookie.glb', w: 4.8, k: {x: 1.25, y: 0.42, z: 1.55, h: 2.3, yaw: -0.35}, clips: [['idle', 'idle'], ['greet', 'big_wave_hello-v6']]},
  training: {scene: 'shop/trainer.glb', keeper: 'shop/trainer_coach.glb', w: 5.2, k: {x: -1.3, y: 0.48, z: 1.7, h: 2.4, yaw: 0.3}, clips: [['idle', 'combat_stance-v6'], ['greet', 'sword_shout-v6']]},
  // the Game Development School (RJ 12-13): a schoolhouse with the brass robot as its teacher
  workshop: {scene: 'town/school.glb', tint: 0x8c8496, keeper: 'shop/keeper.glb', w: 5.0, h: 3.6, k: {x: 2.0, z: 1.9, h: 1.9, yaw: -0.3}, clips: [['idle', 'idle'], ['greet', 'big_wave_hello-v6']], back: [-31]},
  // the town street (RJ 12-13 "that lobby looks like shit, a good model from Meshy"): CC0 buildings from the Meshy community, one per shop.
  // w/h: the box the model is fitted into; dz: moved back or forward in its station; back: x of the copies in the row of houses behind
  notice: {scene: 'town/tavern.glb', w: 4.4, h: 4.6, back: [22]},
  mirror: {scene: 'town/potion.glb', w: 4.4, h: 4.6, back: [-9]},
  theatre: {scene: 'town/townhouse.glb', w: 4.4, h: 5.0, back: [-23, 9]},
  gate: {scene: 'town/gate.glb', w: 5.6, h: 5.2, dz: 2.0},
  party: {scene: 'town/inn.glb', w: 4.6, h: 4.8, back: [2, 30]},
  versus: {scene: 'town/townhouse.glb', w: 4.6, h: 4.8, back: [15]},
  shrine: {scene: 'town/potion.glb', w: 4.4, h: 4.8, back: [-38, 38]},
};
export const BACK_Z = -7.5;   // the second row of houses, this far behind the shop fronts

// the armory's size in the hub and the keeper's place in it; shop3d.js P.keeper is measured on an 11 m wide armory, so it is scaled by W / 11
export const P = {w: 7.4, keeper: {x: 0.1, y: 0.73, z: 0.1, h: 4.6}, shopW: 11};

export function createHub3d({view, groups, onReady = () => {}}) {
  const V = view.showcase, T = V.THREE;
  // every station that waits for a model file: its group in the hub and how to fill it
  const jobs = [{id: 'armory', group: groups.armory, load: loadArmory, state: 'idle'},
    ...Object.keys(DIO).map((id) => ({id, group: groups[id], load: (g) => loadDio(id, g), state: 'idle'}))];
  let mixer = null, acts = {}, cur = null, err = null;
  const upgrades = [], fr = new T.Frustum(), pm = new T.Matrix4();
  const chars = {};   // station id -> {mixer, acts, cur}: the bookie and the coach

  // sharp textures at a slant (High), and a building's own tint so the row sits in one night
  const dressed = new Set();
  function dress(material, D) {
    for (const m of [].concat(material)) {
      if (dressed.has(m)) continue; dressed.add(m);
      for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = DETAIL === 'high' ? V.composer.renderer.capabilities.getMaxAnisotropy() : 2;
      if (D.tint) m.color.multiply(new T.Color(D.tint));
    }
  }
  // UC-SBF32 4/6: a diorama and its character in a station's group: the model scaled to D.w wide and stood on the platform, the character D.k.h tall
  async function loadDio(id, g) {
    const D = DIO[id], high = DETAIL === 'high';
    const [a, kf] = await Promise.all([loadGlbOnce(V, D.scene), D.keeper ? loadGlbOnce(V, D.keeper) : null]);
    // a building fitted into its w x h box, standing on the ground, centred on its spot
    const fit = (src) => {
      const m = src.clone(true); m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.setScalar(1);
      m.traverse((n) => { if (n.isMesh) { n.castShadow = high; n.receiveShadow = true; dress(n.material, D); } });
      m.updateMatrixWorld(true); const b = new T.Box3().setFromObject(m), s = Math.min(D.w / (b.max.x - b.min.x), D.h ? D.h / (b.max.y - b.min.y) : Infinity); m.scale.setScalar(s); m.updateMatrixWorld(true);
      const b2 = new T.Box3().setFromObject(m); m.position.set(-(b2.max.x + b2.min.x) / 2, -b2.min.y, -(b2.max.z + b2.min.z) / 2 + (D.dz || 0)); return m;
    };
    const body = fit(a.scene); g.add(body);
    // High: the richer model of the same building loads after every light one is up, and takes its place only while it is out of the camera's sight
    if (high && townUrl('high', D.scene) !== D.scene) upgrades.push({g, body, fit, url: townUrl('high', D.scene), state: 'wait'});
    // the second row of houses: always the light models (they are small on screen), and Low leaves it to the town painted behind
    if (high && D.back) { const far = fit((await loadGlbOnce(V, D.scene)).scene); for (const x of D.back) { const c = far.clone(true); c.traverse((n) => { if (n.isMesh) n.castShadow = false; }); c.position.x += x; c.position.z += g.position.z + BACK_Z; c.rotation.y = (x % 3) * 0.06; g.parent.add(c); } }
    if (!D.keeper) return;
    const k = SkeletonUtils.clone(kf.scene); k.traverse((n) => { if (n.isMesh) n.frustumCulled = false; });
    k.updateMatrixWorld(true); const kb = new T.Box3().setFromObject(k), ks = D.k.h / (kb.max.y - kb.min.y);
    k.scale.setScalar(ks); const hold = new T.Group(); hold.position.set(D.k.x, D.k.y || 0, D.k.z); hold.rotation.y = D.k.yaw; hold.add(k);
    k.position.set(-(kb.max.x + kb.min.x) / 2 * ks, -kb.min.y * ks, -(kb.max.z + kb.min.z) / 2 * ks); g.add(hold);
    const mx = new T.AnimationMixer(k), ac = {};
    for (const c of await Promise.all(D.clips.map(([act, file]) => V.loadClip(file).then((S) => V.retargetClip(k, S, act))))) ac[c.name] = mx.clipAction(c);
    ac.idle.play(); const C = chars[id] = {mixer: mx, acts: ac, cur: ac.idle};
    mx.addEventListener('finished', () => { if (C.cur !== ac.idle) { ac.idle.reset().crossFadeFrom(C.cur, 0.25, false).play(); C.cur = ac.idle; } });
  }

  async function loadArmory(g) {
    const {armory, keeper} = await loadShopModels(V);
    const shop = armory.scene.clone(true); shop.traverse((n) => { if (n.isMesh) { n.castShadow = false; n.receiveShadow = true; } });
    shop.updateMatrixWorld(true); const b = new T.Box3().setFromObject(shop), s = P.w / (b.max.x - b.min.x); shop.scale.setScalar(s); shop.updateMatrixWorld(true);
    const b2 = new T.Box3().setFromObject(shop); shop.position.set(-(b2.max.x + b2.min.x) / 2, -b2.min.y, -(b2.max.z + b2.min.z) / 2);
    g.add(shop);
    const k = SkeletonUtils.clone(keeper.scene); k.traverse((n) => { if (n.isMesh) n.frustumCulled = false; });
    k.updateMatrixWorld(true); const kb = new T.Box3().setFromObject(k), f = P.w / P.shopW, K = P.keeper, ks = K.h * f / (kb.max.y - kb.min.y);
    k.scale.setScalar(ks); k.position.set(-(kb.max.x + kb.min.x) / 2 * ks + K.x * f, -kb.min.y * ks + K.y * f, K.z * f); g.add(k);
    mixer = new T.AnimationMixer(k);
    const clips = await Promise.all([['idle', 'idle'], ['greet', 'big_wave_hello-v6']].map(([act, file]) => V.loadClip(file).then((S) => V.retargetClip(k, S, act))));
    for (const c of clips) acts[c.name] = mixer.clipAction(c);
    acts.idle.play(); cur = acts.idle;
    mixer.addEventListener('finished', () => { if (cur !== acts.idle) { acts.idle.reset().crossFadeFrom(cur, 0.25, false).play(); cur = acts.idle; } });
  }
  // start the next model station's load, nearest to (x,z) first; one at a time so the hero and the hub's first frames are never starved
  // all the light models at once, nearest first, so every sign has its building within moments of the hero standing
  function pump(x, z) {
    const todo = jobs.filter((j) => j.state === 'idle').sort((a, b) => Math.hypot(a.group.position.x - x, a.group.position.z - z) - Math.hypot(b.group.position.x - x, b.group.position.z - z));
    for (const next of todo) {
    next.state = 'loading';
    next.load(next.group).then(() => { next.state = 'ready'; onReady(next.id); }, (e) => { next.state = 'failed'; err = e; console.error('hub: the ' + next.id + ' models failed to load', e); });
    }
  }
  function greet(id = 'armory') {
    if (id !== 'armory') { const C = chars[id], g = C && C.acts.greet; if (!g || C.cur === g) return; g.reset(); g.setLoop(T.LoopOnce, 1); g.clampWhenFinished = true; g.crossFadeFrom(C.cur, 0.25, false); g.play(); C.cur = g; return; }
    const a = acts.greet; if (!a || cur === a) return;
    a.reset(); a.setLoop(T.LoopOnce, 1); a.clampWhenFinished = true; a.crossFadeFrom(cur, 0.25, false); a.play(); cur = a;
  }
  // High: swap a building for its richer model once all the light ones are up, and only while it is out of the camera's frustum (no pop in sight)
  function upgrade() {
    if (!upgrades.length || jobs.some((j) => j.state === 'idle' || j.state === 'loading')) return;
    const cam = V.camera; cam.updateMatrixWorld(); pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm);
    for (const u of upgrades) {
      if (u.state === 'wait') { u.state = 'loading'; loadGlbOnce(V, u.url).then((r) => { u.next = u.fit(r.scene); u.state = 'ready'; }, (e) => { u.state = 'failed'; console.error('hub: a richer building failed to load', e); }); }
      else if (u.state === 'ready') {
        u.body.updateMatrixWorld(true); if (fr.intersectsBox(new T.Box3().setFromObject(u.body).union(new T.Box3().setFromObject(u.next)))) continue;
        u.g.remove(u.body); u.g.add(u.next); u.state = 'done';
      }
    }
  }
  return {pump, greet, tick(dt) { upgrade(); if (mixer) mixer.update(dt); for (const id in chars) chars[id].mixer.update(dt); }, get state() { return Object.fromEntries(jobs.map((j) => [j.id, j.state])); }, get error() { return err; }};
}
