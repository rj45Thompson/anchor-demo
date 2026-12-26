// The 1.2 s of "TIME!" in every round: the scene freezes, a crown drops onto the leader(s) (tie = both), a small hop and a short cheer;
// the others see dizzy stars, tumble onto their bottom and get up again. Real 3D models in the style of the scene, not DOM. No sad faces: kids lose here too.
const gold = () => { const T = globalThis.THREE; return new T.MeshStandardMaterial({ color: 0xffd23a, roughness: .35, metalness: .25, emissive: 0x7a5200 }); };
function crown() { const T = globalThis.THREE; const g = new T.Group(), m = gold(); const base = new T.Mesh(new T.CylinderGeometry(.5, .56, .26, 14, 1, true), m); m.side = T.DoubleSide; g.add(base);
  for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2, sp = new T.Mesh(new T.ConeGeometry(.12, .36, 6), m); sp.position.set(Math.cos(a) * .46, .3, Math.sin(a) * .46); g.add(sp); const ball = new T.Mesh(new T.SphereGeometry(.07, 8, 6), new T.MeshStandardMaterial({ color: [0xff4a4a, 0x4aa8ff, 0x55e08a][k % 3], emissive: 0x222222 })); ball.position.set(Math.cos(a) * .46, .5, Math.sin(a) * .46); g.add(ball); }
  const band = new T.Mesh(new T.TorusGeometry(.53, .05, 6, 20), m); band.rotation.x = Math.PI / 2; band.position.y = -.1; g.add(band); return g; }
function star() { const T = globalThis.THREE; const sh = new T.Shape(); for (let k = 0; k < 10; k++) { const r = k % 2 ? .1 : .22, a = Math.PI / 2 + k / 10 * Math.PI * 2; k ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); } sh.closePath();
  const m = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: .07, bevelEnabled: false }), new T.MeshStandardMaterial({ color: 0xfff08a, emissive: 0xb08a10, roughness: .4 })); m.geometry.translate(0, 0, -.035); return m; }
export function figOf(view, i) { if (!view) return null; const o3 = (x) => (x && typeof x === 'object' && x.matrixWorld && x.position ? x : null); const pick = (a) => (a ? o3(a[i]) : null); return pick(view.p) || pick(view.sp) || pick(view.sw) || pick(view.fig) || (view.mas && view.mas.list && view.mas.list[i] ? o3(view.mas.list[i].g) : null) || pick(view.b) || pick(view.mg) || (view.hs && view.hs[i] && view.hs[i].a ? o3(view.hs[i].a[0]) : null) || null; }
// leaders = seats whose rank is 0 (ties give several crowns). Positions come from the figure's own world position and size (feet = its origin), never from a bounding box of the skinned mesh.
export function startEnd(S, view, core, ranks, onCheer, COL) {
  const T = globalThis.THREE; if (!T || !view) return null; const items = []; let t = 0, cheered = false;
  const stand = [];   // figures that are standing: the height a fallen leader is put back to
  for (let i = 0; i < 4; i++) { const g = figOf(view, i); if (g && g.visible !== false) { g.updateWorldMatrix(true, true); stand.push(g.getWorldPosition(new T.Vector3()).y); } }
  const floorY = stand.length ? stand.sort((a, b) => a - b)[Math.floor(stand.length / 2)] : 0;
  const measure = (g) => { g.updateWorldMatrix(true, true); const P = g.getWorldPosition(new T.Vector3()), ws = g.getWorldScale(new T.Vector3()), sz = g.userData && g.userData.size; let h = sz ? sz.y * Math.abs(ws.y) : 0, w = sz ? Math.max(sz.x, sz.z) * Math.max(Math.abs(ws.x), Math.abs(ws.z)) : 0;
    if (!(h > 0.05)) { const bb = new T.Box3().setFromObject(g), z = bb.getSize(new T.Vector3()); h = isFinite(z.y) && z.y > .05 ? z.y : 1.5; w = isFinite(z.x) ? Math.max(z.x, z.z, .6) : 1; } return { P, h, w: Math.max(w, .6) }; };
  const mk = (g, lead, i, standIn) => { if (!standIn && lead && (g.visible === false || measure(g).P.y < floorY - 1.2)) { g.visible = true; g.position.y += floorY - measure(g).P.y; g.rotation.x = 0; g.rotation.z = 0; }   // a leader who fell off or is hidden comes back to the spot first
    const m = measure(g), o = { g: standIn ? null : g, lead, base: standIn ? null : g.position.clone(), rx: standIn ? 0 : g.rotation.x, cx: m.P.x, cz: m.P.z, y0: m.P.y, w: m.w, h: m.h, top: m.P.y + m.h, fx: [] };
    if (lead) { const cr = crown(); cr.scale.setScalar(Math.max(.5, o.w * .55)); cr.position.set(o.cx, o.top + 3, o.cz); cr.userData.crown = true; S.root.add(cr); o.fx.push(cr); o.crown = cr; }
    else if (!standIn) { for (let k = 0; k < 3; k++) { const st = star(); st.scale.setScalar(Math.max(.7, o.w * .7)); st.visible = false; st.userData.star = true; S.root.add(st); o.fx.push(st); } }
    items.push(o); return o; };
  for (let i = 0; i < 4; i++) { const g = figOf(view, i); if (!g) continue; if (g.visible === false && ranks[i] !== 0) continue; try { mk(g, ranks[i] === 0, i, false); } catch (e) { /* skip this one */ } }
  if (!items.some((o) => o.lead)) {   // no figure for the leader (a game without one): the crown floats over the scoreboard on a small ball in the leader's colour
    const sg = S.signTop; ranks.forEach((r, i) => { if (r !== 0) return; const o = { g: null, lead: true, base: null, rx: 0, cx: (sg ? sg.x : 0) + (i - 1.5) * .9, cz: sg ? sg.z + .5 : 0, y0: sg ? sg.y : 4, w: .8, h: .1, top: (sg ? sg.y : 4) + .1, fx: [] }; const cr = crown(); cr.scale.setScalar(.45); cr.position.set(o.cx, o.top + 3, o.cz); cr.userData.crown = true; S.root.add(cr); o.fx.push(cr); o.crown = cr; items.push(o); }); }
  const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  return { items, update(dt) { t += dt; for (const o of items) { const g = o.g;
      if (o.lead) { const d = ease(t / .35), hop = t > .35 ? Math.abs(Math.sin((t - .35) * 9)) * Math.max(0, 1 - (t - .35) / .8) * o.h * .22 : 0; o.crown.position.set(o.cx, o.top + .06 * o.h + (1 - d) * 3 + hop, o.cz); o.crown.rotation.y = t * 2.2; if (g) g.position.y = o.base.y + hop; if (t > .3 && !cheered) { cheered = true; onCheer && onCheer(); } }
      else if (g) { const tt = t - .15, fall = tt < 0 ? 0 : tt < .3 ? tt / .3 : tt < .75 ? 1 : Math.max(0, 1 - (tt - .75) / .3); g.rotation.x = o.rx - fall * 1.15; g.position.y = o.base.y - fall * o.h * .16;
        o.fx.forEach((st, k) => { st.visible = fall > .2; const a = t * 6 + k * 2.09; st.position.set(o.cx + Math.cos(a) * o.w * .4, o.top - .1 * o.h + Math.sin(t * 5 + k) * .05 - fall * o.h * .22, o.cz + Math.sin(a) * o.w * .4); st.rotation.y = t * 5; }); } } },
    dispose() { for (const o of items) { if (o.g) { o.g.position.copy(o.base); o.g.rotation.x = o.rx; } o.fx.forEach((x) => x.parent && x.parent.remove(x)); } } };
}
