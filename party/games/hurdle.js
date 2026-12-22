import { rng } from '../framework.js';
const SPR = ['red', 'blue', 'yellow', 'green'];
export default { models: [...SPR.map((c) => 'sprout-' + c), 'hurdle'], id: 'hurdle', name: 'HURDLE HOP', rule: 'JUMP EACH HURDLE. COMBOS GO FASTER!', controls: 'TAP TO JUMP', secs: 25, theme: [0x4aa8ff, 0xffe2b0, 0xb8603a, 0xab5835], fit: { w: 13.2, h: 6.4, cy: .2 },
  make(seed) { const r = rng(seed), hs = []; let p = 11; while (p < 300) { hs.push(p); p += (5 + r() * 4) * (1 - .3 * p / 300); }
    const sk = [0, 1, 2, 3].map(() => .3 + r() * 1.1), c = { score: [0, 0, 0, 0], done: false, t: 0, y: [0, 0, 0, 0], air: [0, 0, 0, 0], combo: [0, 0, 0, 0], stum: [0, 0, 0, 0], hs, nx: [0, 0, 0, 0], ev: [] };
    c.step = (dt, inp) => { if (c.done) return; c.t += dt; for (let i = 0; i < 4; i++) { c.air[i] = Math.max(0, c.air[i] - dt); c.stum[i] = Math.max(0, c.stum[i] - dt); if (inp[i].a && c.air[i] <= 0 && c.stum[i] <= 0) { c.air[i] = .55; c.ev.push(['hit', i]); }
        const sp = c.stum[i] > 0 ? 1.5 : 6 + Math.min(6, c.combo[i] * .6); c.score[i] += sp * dt; c.y[i] = c.air[i] > 0 ? Math.sin((1 - c.air[i] / .55) * Math.PI) * 1.6 : 0;
        const h = hs[c.nx[i]]; if (h !== undefined && c.score[i] >= h) { if (c.y[i] > .45) { c.combo[i]++; c.ev.push(['good', i]); } else { c.combo[i] = 0; c.stum[i] = 1; c.ev.push(['bad', i]); } c.nx[i]++; } }
      if (c.t >= 25) c.done = true; };
    c.bot = (i, t, r) => { const h = hs[c.nx[i]]; if (h === undefined) return {}; const sp = c.stum[i] > 0 ? 1.5 : 6 + Math.min(6, c.combo[i] * .6), d = h - c.score[i], want = .275 * sp + (r() - .5) * sk[i]; return d < want && d > 0 && Math.floor(t * 30) % 2 === 0 ? { a: true } : {}; };
    return c; },
  build(S, core, COL) { const v = { p: [], hur: [] }; S.box(15, .4, 9, 0x3a2a66, 0, -.3, 0); for (let i = 0; i < 4; i++) { const z = (i - 1.5) * 2.05; S.box(13, .2, 1.8, 0xb8603a + (i % 2) * 0x080808, 0, -.05, z); let g = S.model('sprout-' + SPR[i], 2.1); if (g) g.rotation.y = Math.PI / 2; else { g = new THREE.Group(); S.box(.8, 1, .8, COL[i], 0, .6, 0, g); S.root.add(g); } v.p.push(g);
      const row = []; core.hs.slice(0, 40).forEach((h) => { let m = S.model('hurdle', .9); if (m) m.rotation.y = Math.PI / 2; else m = S.box(.25, .8, 1.5, 0xffffff, 0, .4, z); m.userData.h = h; m.position.z = z; m.position.y = 0; row.push(m); }); v.hur.push(row); } return v; },
  update(S, core, v) { v.pa = v.pa || [0, 0, 0, 0]; for (let i = 0; i < 4; i++) { const z = (i - 1.5) * 2.05, g = v.p[i]; if (v.pa[i] > 0 && core.air[i] <= 0) S.burst(-4, .1, z, 0xe8d4a8, 6, 3); v.pa[i] = core.air[i]; g.position.set(-4, core.y[i], z); g.rotation.z = core.stum[i] > 0 ? Math.sin(S.t * 40) * .3 : 0; if (g.play) g.play(core.stum[i] > 0 ? 'idle' : 'run', 1 + core.combo[i] * .1); for (const m of v.hur[i]) { m.position.x = -4 + (m.userData.h - core.score[i]); m.visible = m.position.x > -6.5 && m.position.x < 7; } }
    for (const [k, i] of core.ev.splice(0)) { if (k === 'bad') { S.shake = .8; S.burst(-4, .8, (i - 1.5) * 2.05, 0xff3322, 12); } else if (k === 'good') S.burst(-4, .5, (i - 1.5) * 2.05, 0xffd23a, 5, 3); } }
};
