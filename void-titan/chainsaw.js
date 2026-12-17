// The chainsaw upgrade, drawn and heard (RJ 12-10). The rules are in sim.js / moba.js (SAW); this file only reads the snapshot:
//   h.items includes 'saw'  the hero carries a chainsaw (props/chainsaw.glb) at its right hand (the hand's own weapon is hidden)
//   h.sawR (rev 0..1)       the chain runs at that speed, the saw shakes harder, smoke puffs from the exhaust, and three LOOPS sound:
//                           the 2-stroke engine and the electric whine rise in pitch with the rev (the gatling spin-up), and when the
//                           trigger is let go the rev coasts down in the sim, so their pitch sinks on its own (the spin-down)
//   h.sawC (cutting)        the saw points into the cut and the cutting loop bites in
// Sparks at the cut, the blood stream and the lens blood come from the sim's fx 'saw' events (view.js, gore.js, screenblood.js).
import * as THREE from 'three';
import {sfx} from './sfx.js';

const TEETH = 36, BAR = 1.0, BX0 = .14, BR = .065;   // chain path: two runs along the bar, a round nose and a round sprocket
const DARK = new THREE.MeshStandardMaterial({color: '#20242b', metalness: .7, roughness: .35});
const TOOTH = new THREE.BoxGeometry(.04, .03, .05);
const L = 2 * BAR + 2 * Math.PI * BR;
// a point on the chain loop at distance s, and its tangent angle
function chainAt(s, out) {
  s = ((s % L) + L) % L;
  if (s < BAR) { out.set(BX0 + s, BR, 0); return 0; }
  s -= BAR; if (s < Math.PI * BR) { const a = Math.PI / 2 - s / BR; out.set(BX0 + BAR + Math.cos(a) * BR, Math.sin(a) * BR, 0); return a - Math.PI / 2; }
  s -= Math.PI * BR; if (s < BAR) { out.set(BX0 + BAR - s, -BR, 0); return Math.PI; }
  s -= BAR; const a = -Math.PI / 2 - s / BR; out.set(BX0 + Math.cos(a) * BR, Math.sin(a) * BR, 0); return a - Math.PI / 2;
}

// the saw, grip at the origin, bar along +X. rj-tripo-4-weapons: the body and bar are props/chainsaw.glb, fitted from the rear grip
// (x = -.46) to the bar's nose (x = 1.21); the running chain and its blur are drawn over the bar only while the saw revs.
const SAW_FIT = {x0: -.46, len: 1.67, y: 0, ry: Math.PI};
let sawSrc = null;
function sawModel(loader) {
  return sawSrc ||= loader.loadAsync('props/chainsaw.glb').then((gl) => {
    const m = gl.scene, p = new THREE.Group(), turn = new THREE.Group(); turn.add(m); turn.rotation.y = SAW_FIT.ry; p.add(turn);
    const box = new THREE.Box3().setFromObject(turn), s = SAW_FIT.len / (box.max.x - box.min.x);
    p.scale.setScalar(s); p.position.set(SAW_FIT.x0 - box.min.x * s, SAW_FIT.y - (box.min.y + box.max.y) / 2 * s, 0);
    m.traverse((n) => { if (n.isMesh) n.castShadow = true; });
    return p;
  });
}
export function makeChainsaw(loader, markDirty) {
  const g = new THREE.Group();
  sawModel(loader).then((p) => { g.add(p.clone()); markDirty(); });
  const chain = new THREE.InstancedMesh(TOOTH, DARK, TEETH); chain.castShadow = true; chain.frustumCulled = false; chain.visible = false; g.add(chain);
  // the motion blur of a chain at speed: a pale sheath over the bar's edge that shows as the rev climbs
  const blurMat = new THREE.MeshBasicMaterial({color: '#cfd6df', transparent: true, opacity: 0, depthWrite: false});
  const blur = new THREE.Mesh(new THREE.BoxGeometry(BAR + .14, .17, .055), blurMat); blur.position.set(BX0 + BAR / 2, 0, 0); g.add(blur);
  const exhaust = new THREE.Object3D(); exhaust.position.set(-.22, .12, -.2); g.add(exhaust);
  const tip = new THREE.Object3D(); tip.position.set(BX0 + BAR * .7, 0, 0); g.add(tip);
  g.userData = {chain, blurMat, exhaust, tip, s: 0};
  setChain(g, 0);
  return g;
}
const _p = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _one = new THREE.Vector3(1, 1, 1);
function setChain(g, s) { const {chain} = g.userData; for (let i = 0; i < TEETH; i++) { const a = chainAt(s + i * L / TEETH, _p); _q.setFromEuler(_e.set(0, 0, a)); chain.setMatrixAt(i, _m.compose(_p, _q, _one)); } chain.instanceMatrix.needsUpdate = true; }

export function createChainsaws({scene, heroes, ROSTER, coarse, puff, loader, markDirty}) {
  const saws = new Map();   // hero id -> {g, snd, puffT}
  const _h = new THREE.Vector3(), _t = new THREE.Vector3();
  function drop(id) { const s = saws.get(id); if (!s) return; scene.remove(s.g); for (const k in s.snd) s.snd[k].stop(.05); if (s.hid) s.hid.visible = true; saws.delete(id); }
  // where the right hand is, in the world
  function hand(o, h, out) {
    if (o.bones && o.bones['Fist.R']) return o.bones['Fist.R'].getWorldPosition(out);
    if (o.stick && o.stick.wpn) return o.stick.wpn.getWorldPosition(out);
    return out.set(o.x + (h.face || 1) * .45, (o.y || 0) + 1.25, .2);
  }
  function frame(S, dt, myIds) {
    const seen = new Set(), loud = [];
    for (const h of S.h) {
      if (!h.items || !h.items.includes('saw')) continue;
      const o = heroes.get(h.id); if (!o || !o.ready && !o.stick) continue;
      seen.add(h.id);
      let s = saws.get(h.id);
      if (!s) { s = {g: makeChainsaw(loader, markDirty), snd: null, puffT: 0, hid: null}; scene.add(s.g); saws.set(h.id, s); }
      // the hand's own weapon goes away while it holds the saw
      const own = o.wpnR || (o.stick && o.stick.wpn); if (own && own.visible) { own.visible = false; s.hid = own; }
      const g = s.g, f = h.face || 1, rev = h.sawR || 0, cut = !!h.sawC, U = g.userData;
      g.visible = !h.down && o.g.visible !== false;
      hand(o, h, _h);
      // at rest it hangs forward and down; revving it lifts level; cutting it points up into the boss, behind the walkway
      const aim = cut ? .38 : rev > 0 ? .12 : -.55, k = 1 - Math.exp(-dt * 14);
      s.aim = s.aim == null ? aim : s.aim + (aim - s.aim) * k;
      const shake = rev > 0 ? (.008 + .03 * rev) * (cut ? 1.8 : 1) : 0;
      g.position.set(_h.x + (Math.random() - .5) * shake, _h.y + (Math.random() - .5) * shake, _h.z + .12);
      g.rotation.set(0, cut ? -f * .35 : 0, s.aim * f);
      g.scale.set(f * 1.35, 1.35, 1.35);   // read at gameplay distance: a little over half the hero's height
      U.chain.visible = rev > 0; U.s -= dt * (.6 + rev * 14); setChain(g, U.s);
      U.blurMat.opacity = Math.min(.55, rev * .6);
      if (rev > 0 && (s.puffT -= dt) <= 0 && puff) { s.puffT = .3 - rev * .1; U.exhaust.getWorldPosition(_t); puff(_t.x, _t.y, _t.z, .6 + rev); }
      // sound: who is heard (phones: your own heroes only)
      if (rev > 0 && (!coarse || myIds.includes(h.id))) loud.push([h, s, rev, cut]);
      else if (s.snd) for (const k2 in s.snd) s.snd[k2].stop(.15);
    }
    for (const id of [...saws.keys()]) if (!seen.has(id)) drop(id);
    for (const [h, s, rev, cut] of loud) {
      if (!s.snd) s.snd = {run: sfx.loop('saw_run'), whine: sfx.loop('saw_whine'), cut: sfx.loop('saw_cut')};
      const mine = myIds.includes(h.id) ? 1 : .55;
      s.snd.run.set(.72 + .78 * rev, (.55 + .45 * rev) * mine);
      s.snd.whine.set(.55 + 1.75 * rev, (.12 + .7 * rev * rev) * mine);     // the gatling whir: climbs an octave and a half and gets loud
      s.snd.cut.set(.85 + .35 * rev, (cut ? .5 + .5 * rev : 0) * mine);
    }
  }
  // where the cut is drawn for a hero (gore.js and the sparks use the sim's x, y; this is for the lens projection)
  function tipOf(id, out) { const s = saws.get(id); if (!s) return null; return s.g.userData.tip.getWorldPosition(out); }
  return {frame, drop, tipOf, get count() { return saws.size; }};
}
