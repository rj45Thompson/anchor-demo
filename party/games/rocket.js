export default { id: 'rocket', mood: 'sunset', name: 'ROCKET RAIL', rule: 'HOLD TO CHARGE. LET GO IN THE GREEN!', controls: 'HOLD, RELEASE IN GREEN', secs: 25, theme: [0x0a0a2a, 0x3a2a7a, 0x2a2a4a, 0x252542], fit: { w: 15, h: 8.4, cy: 0 },
  make() { const c = { score: [0, 0, 0, 0], done: false, t: 0, ch: [0, 0, 0, 0], hot: [0, 0, 0, 0], v: [0, 0, 0, 0], holding: [0, 0, 0, 0], ev: [] };
    c.step = (dt, inp) => { if (c.done) return; c.t += dt; for (let i = 0; i < 4; i++) { c.hot[i] = Math.max(0, c.hot[i] - dt); const h = inp[i].h && c.hot[i] <= 0;
        if (h) { c.ch[i] += dt / 1.1; c.holding[i] = 1; if (c.ch[i] > 1) { c.hot[i] = 1.1; c.ch[i] = 0; c.holding[i] = 0; c.ev.push(['bad', i]); } }
        else if (c.holding[i]) { const q = c.ch[i], g = q >= .74 && q <= .9, boost = g ? 14 : q > .45 ? 6 : 2.5; c.v[i] = Math.max(c.v[i], boost); c.holding[i] = 0; c.ch[i] = 0; c.ev.push([g ? 'pop' : 'good', i]); }
        c.v[i] *= Math.pow(.55, dt); c.score[i] += c.v[i] * dt; }
      if (c.t >= 25) c.done = true; };
    c.bot = (i, t, r) => { c._r = c._r || [0, 0, 0, 0]; if (c.hot[i] > 0) return { h: false }; if (c.ch[i] === 0 && !c.holding[i]) c._r[i] = .7 + (r() - .5) * (.3 + i * .12) + .05; return { h: c.ch[i] < c._r[i] || (!c.holding[i] && c.v[i] > 2.5 && r() < .9 ? false : c.ch[i] < c._r[i]) }; };
    return c; },
  build(S, core, COL) { const v = { r: [], bar: [] }; for (let i = 0; i < 4; i++) { const z = (i - 1.5) * 2.05; S.box(13, .2, .5, 0x888899, 0, -.05, z); const g = new THREE.Group(); S.box(1.4, .55, .55, COL[i], 0, .4, 0, g); S.box(.5, .45, .45, 0xfff1c4, .85, .4, 0, g); S.box(.35, .35, .35, 0xff9b2f, -.85, .4, 0, g); S.root.add(g); v.r.push(g); const b = S.box(.2, 1, .2, 0xffffff, 6.7, 0, z); v.bar.push(b); S.box(.2, .26, .45, 0x3ddc84, 6.7, .1 + .83 * 1, z - .0); } return v; },
  update(S, core, v) { for (let i = 0; i < 4; i++) { const g = v.r[i]; g.position.set(-6 + (core.score[i] % 60) / 60 * 12, 0, (i - 1.5) * 2.05); g.rotation.z = core.hot[i] > 0 ? Math.sin(S.t * 40) * .1 : 0; v.bar[i].scale.y = .05 + core.ch[i] * 1.0; v.bar[i].position.y = v.bar[i].scale.y / 2; v.bar[i].material = S.mat(core.ch[i] >= .74 && core.ch[i] <= .9 ? 0x3ddc84 : core.ch[i] > .9 ? 0xff3322 : 0xffffff); }
    for (const [k, i] of core.ev.splice(0)) { const p = v.r[i].position; if (k === 'bad') { S.shake = .7; S.burst(p.x, .5, p.z, 0xff3322, 14); } else S.burst(p.x - .9, .4, p.z, k === 'pop' ? 0xffd23a : 0xff9b2f, k === 'pop' ? 20 : 8, 6); } }
};
