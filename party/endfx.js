// The 1.2 s of "TIME!" in every round: the scene freezes, a crown drops onto the leader(s) (tie = both), a small hop and a short cheer;
// the others see dizzy stars, tumble onto their bottom and get up again. Real 3D models in the style of the scene, not DOM. No sad faces: kids lose here too.
const gold = () => { const T = globalThis.THREE; return new T.MeshStandardMaterial({ color: 0xffd23a, roughness: .35, metalness: .25, emissive: 0x7a5200 }); };
function crown() { const T = globalThis.THREE; const g = new T.Group(), m = gold(); const base = new T.Mesh(new T.CylinderGeometry(.5, .56, .26, 14, 1, true), m); m.side = T.DoubleSide; g.add(base);
  for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2, sp = new T.Mesh(new T.ConeGeometry(.12, .36, 6), m); sp.position.set(Math.cos(a) * .46, .3, Math.sin(a) * .46); g.add(sp); const ball = new T.Mesh(new T.SphereGeometry(.07, 8, 6), new T.MeshStandardMaterial({ color: [0xff4a4a, 0x4aa8ff, 0x55e08a][k % 3], emissive: 0x222222 })); ball.position.set(Math.cos(a) * .46, .5, Math.sin(a) * .46); g.add(ball); }
  const band = new T.Mesh(new T.TorusGeometry(.53, .05, 6, 20), m); band.rotation.x = Math.PI / 2; band.position.y = -.1; g.add(band); return g; }
function star() { const T = globalThis.THREE; const sh = new T.Shape(); for (let k = 0; k < 10; k++) { const r = k % 2 ? .1 : .22, a = Math.PI / 2 + k / 10 * Math.PI * 2; k ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); } sh.closePath();
  const m = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: .07, bevelEnabled: false }), new T.MeshStandardMaterial({ color: 0xfff08a, emissive: 0xb08a10, roughness: .4 })); m.geometry.translate(0, 0, -.035); return m; }
export function figOf(view, i) { if (!view) return null; const pick = (a) => (a && a[i]) || null; return pick(view.p) || pick(view.sp) || pick(view.sw) || pick(view.fig) || (view.mas && view.mas.list && view.mas.list[i] && view.mas.list[i].g) || pick(view.b) || pick(view.mg) || (view.hs && view.hs[i] && view.hs[i].a && view.hs[i].a[0]) || null; }
// leaders = seats whose rank is 0 (ties give several crowns)
export function startEnd(S, view, core, ranks, onCheer) {
  const T = globalThis.THREE; if (!T || !view) return null; const items = []; let t = 0, cheered = false;
  for (let i = 0; i < 4; i++) { const g = figOf(view, i); if (!g || g.visible === false) continue; const bb = new T.Box3().setFromObject(g), c = bb.getCenter(new T.Vector3()), size = bb.getSize(new T.Vector3());
    if (!isFinite(size.y) || size.y <= 0) continue; const lead = ranks[i] === 0, o = { g, lead, base: g.position.clone(), rx: g.rotation.x, rz: g.rotation.z, top: bb.max.y, cx: c.x, cz: c.z, w: Math.max(size.x, size.z), h: size.y, fx: [] };
    if (lead) { const cr = crown(); cr.scale.setScalar(Math.max(.5, o.w * .55)); cr.position.set(c.x, bb.max.y + 3, c.z); S.root.add(cr); o.fx.push(cr); o.crown = cr; cr.userData.crown = true; }
    else { for (let k = 0; k < 3; k++) { const st = star(); st.scale.setScalar(Math.max(.7, o.w * .7)); S.root.add(st); st.visible = false; st.userData.star = true; o.fx.push(st); } }
    items.push(o); }
  const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  return { items, update(dt) { t += dt; for (const o of items) { const g = o.g;
      if (o.lead) { const d = ease(t / .35); o.crown.position.y = o.top + .18 * o.h * .5 + (1 - d) * 3 + .05; o.crown.rotation.y = t * 2.2; const hop = t > .35 ? Math.abs(Math.sin((t - .35) * 9)) * Math.max(0, 1 - (t - .35) / .8) * o.h * .22 : 0; g.position.y = o.base.y + hop; if (t > .3 && !cheered) { cheered = true; onCheer && onCheer(); } o.crown.position.y += hop; }
      else { const tt = t - .15; const fall = tt < 0 ? 0 : tt < .3 ? tt / .3 : tt < .75 ? 1 : Math.max(0, 1 - (tt - .75) / .3); g.rotation.x = o.rx - fall * 1.15; g.position.y = o.base.y - fall * o.h * .16;
        o.fx.forEach((st, k) => { st.visible = fall > .2; const a = t * 6 + k * 2.09; st.position.set(o.cx + Math.cos(a) * o.w * .38, o.top + .35 + Math.sin(t * 5 + k) * .06 - fall * o.h * .1, o.cz + Math.sin(a) * o.w * .38); st.rotation.y = t * 5; }); } } },
    dispose() { for (const o of items) { o.g.position.copy(o.base); o.g.rotation.x = o.rx; o.fx.forEach((x) => x.parent && x.parent.remove(x)); } } };
}
