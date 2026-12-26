import { rng } from '../framework.js';
const RUN = ['red', 'blue', 'yellow', 'green'];
export default { endRestore: (v, i) => { const g = v.p[i]; g.position.set((i - 1.5) * 3.7, v.top || 1.8, 0); g.rotation.set(0, g.rotation.y, 0); g.visible = true; },kidStall: 0.08, models: [...RUN.map((c) => 'sprout-' + c), 'balance-beam'], id: 'balance', mood: 'day', name: 'BALANCE BEAM', rule: 'KEEP YOUR BALANCE AS THE WIND GUSTS!', controls: 'TILT PHONE / LEFT RIGHT', secs: 30, theme: [0x4aa8ff, 0xffd9a0, 0x7acb5b, 0x6bbd5b], fitP: { w: 8.4, h: 10.6, cy: .3, tilt: .95, ptilt: .95, pup: -2.0 }, fit: { w: 15, h: 8.4, cy: 1.6 },
  make(seed) { const r = rng(seed), ph = [r() * 6, r() * 6, r() * 6], c = { score: [0, 0, 0, 0], done: false, t: 0, th: [0, 0, 0, 0], w: [0, 0, 0, 0], out: [0, 0, 0, 0], ev: [], gust: 0 };
    c.wind = (t) => (Math.sin(t * 1.3 + ph[0]) * .6 + Math.sin(t * 2.1 + ph[1]) * .4 + Math.sin(t * .7 + ph[2]) * .5) * (1.25 + t * .06);
    c.step = (dt, inp) => { if (c.done) return; c.t += dt; c.gust = c.wind(c.t); for (let i = 0; i < 4; i++) { if (c.out[i]) continue; const u = Math.max(-1, Math.min(1, inp[i].tx || inp[i].x || 0));
        c.w[i] += (c.th[i] * 1.5 + c.gust * 1.2 + u * 3.4) * dt; c.w[i] *= Math.pow(.5, dt); c.th[i] += c.w[i] * dt; c.score[i] = c.t * 3;
        if (Math.abs(c.th[i]) > 1) { c.out[i] = 1; c.score[i] = c.t * 3; c.ev.push(['bad', i]); } }
      if (c.t >= 30 || c.out.every(Boolean)) { c.done = true; for (let i = 0; i < 4; i++) if (!c.out[i]) c.score[i] = 30 * 3 + 5; } };
    c.bot = (i, t, r2) => { c._e = c._e || [0, 0, 0, 0]; if (Math.floor(t * 30) % 6 === 0) c._e[i] = (r2() - .5) * (2.6 + (c.sk ? c.sk[i] : i) * .45); const u = -(c.th[i] * 2.2 + c.w[i] * .8 + c.gust * .3) + c._e[i]; return { x: Math.max(-1, Math.min(1, u)) }; };
    return c; },
  build(S, core, COL) { const v = { p: [], beam: [] }; for (let i = 0; i < 4; i++) { const n0 = S.root.children.length; const x = (i - 1.5) * 3.7; { const bm = S.modelLen('balance-beam', 3.2); if (bm) { bm.position.set(x, 1.45, 0); bm.updateMatrixWorld(true); v.top = new THREE.Box3().setFromObject(bm).max.y; } else S.box(3, .35, .9, 0x8a5a3a, x, 1.6, 0); } S.box(.4, 1.8, .4, 0x5a3a2a, x, .7, 0); let g = S.model('sprout-' + RUN[i], 1.7); if (!g) { g = new THREE.Group(); S.box(.8, 1.1, .6, COL[i], 0, .8, 0, g); S.root.add(g); } g.position.set(x, v.top || 1.8, 0); v.p.push(g);  if (S.pt) S.station(n0, i, x); } S.box(15, .2, 6, 0x59b0e8, 0, -.6, 0); return v; },
  update(S, core, v) { for (let i = 0; i < 4; i++) { const g = v.p[i]; if (core.out[i]) { g.position.y = Math.max(-3, g.position.y - .2); g.rotation.z += .25 * Math.sign(core.th[i]); g.position.x += Math.sign(core.th[i]) * .05; } else { g.position.y = v.top || 1.8; g.rotation.z = -core.th[i] * .55; } }
    for (const [k, i] of core.ev.splice(0)) { S.shake = .8; S.burst(v.p[i].position.x, 1, 0, 0xffffff, 18, 6); } }
};
