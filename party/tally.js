// A visible score in the scene: pieces pile up beside each player's fruit with every point (moles, coins, gems), so the lead can be seen without the chips.
export function makeTally(S, view, kind, COL) {
  const T = globalThis.THREE; if (!T || !view || !view.mas || !view.mas.list) return null; const MAX = { mole: 36, coin: 18, gem: 18 }[kind] || 18, shape = {
    mole: () => { const g = new T.Group(), m = new T.Mesh(new T.SphereGeometry(.12, 10, 8), new T.MeshStandardMaterial({ color: 0x8a5a3a, roughness: .8 })); g.add(m); const nose = new T.Mesh(new T.SphereGeometry(.04, 6, 6), new T.MeshStandardMaterial({ color: 0xff8aa0 })); nose.position.set(0, -.01, .11); g.add(nose); for (const sx of [-1, 1]) { const e = new T.Mesh(new T.SphereGeometry(.018, 5, 5), new T.MeshBasicMaterial({ color: 0x111111 })); e.position.set(sx * .045, .04, .1); g.add(e); } return g; },
    coin: () => { const m = new T.Mesh(new T.CylinderGeometry(.13, .13, .045, 14), new T.MeshStandardMaterial({ color: 0xffd23a, metalness: .3, roughness: .35, emissive: 0x6a4a00 })); return m; },
    gem: (i) => { const m = new T.Mesh(new T.OctahedronGeometry(.13).scale(1, .6, 1), new T.MeshStandardMaterial({ color: COL[i], roughness: .25, metalness: .2, emissive: 0x222222 })); return m; } }[kind];
  if (!shape) return null; const seats = [];
  for (let i = 0; i < 4; i++) { const m = view.mas.list[i]; if (!m || !m.g) { seats.push(null); continue; } const grp = new T.Group(); const OFF = { mole: [1.15, .1, .25, 1], coin: [0, .05, 1.7, S.pt ? 2.3 : 1.9], gem: [0, .05, 1.6, S.pt ? 1.9 : 1.5] }[kind]; grp.position.set(m.g.position.x + OFF[0], m.g.position.y + OFF[1], m.g.position.z + OFF[2]); grp.scale.setScalar(OFF[3]); S.root.add(grp); seats.push({ grp, pieces: [], n: 0 }); }
  const place = (k, o) => { const col = k % 3, row = Math.floor(k / 3); o.position.set((col - 1) * (kind === 'coin' ? .3 : .27), kind === 'coin' ? row * .06 + (col === 1 ? .0 : .0) : row * (kind === 'gem' ? .11 : .2) + .08, (row % 2 ? .06 : -.04)); o.rotation.y = k * .9; };
  return { seats, update(core, dt) { for (let i = 0; i < 4; i++) { const s = seats[i]; if (!s) continue; const n = Math.max(0, Math.min(MAX, Math.floor(core.score[i]))); while (s.n < n) { const o = shape(i); place(s.n, o); o.scale.setScalar(.01); o.userData.age = 0; s.grp.add(o); s.pieces.push(o); s.n++; }
        while (s.n > n) { const o = s.pieces.pop(); s.grp.remove(o); s.n--; }
        for (const o of s.pieces) if (o.userData.age < .2) { o.userData.age += dt; o.scale.setScalar(Math.min(1, .01 + o.userData.age / .2) * (1 + Math.sin(Math.min(1, o.userData.age / .2) * Math.PI) * .35)); } } },
    dispose() { seats.forEach((s) => s && s.grp.parent && s.grp.parent.remove(s.grp)); } };
}
