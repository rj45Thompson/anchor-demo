import { rng } from '../framework.js';
const RUN = ['red', 'blue', 'yellow', 'green'];
export default { models: RUN.map((c) => 'runner-' + c), id: 'limbo', name: 'LASER LIMBO', rule: 'DUCK THE HIGH BEAMS. JUMP THE LOW ONES!', controls: 'HOLD DOWN = DUCK / TAP = JUMP', secs: 35, theme: [0x0a0a1a, 0x7a1a6a, 0x2a1a4a, 0x241642], fit: { w: 15, h: 8.4, cy: 0 },
  make(seed) { const r = rng(seed), bm = []; for (let t = 2; t < 34; t += .9 + r() * .8) bm.push({ t, hi: r() < .5 }); // beam passes players at t
    const c = { score: [0, 0, 0, 0], done: false, t: 0, air: [0, 0, 0, 0], duck: [0, 0, 0, 0], lives: [3, 3, 3, 3], bm, nx: 0, ev: [], hurt: [0, 0, 0, 0], idle: [1, 1, 1, 1] }; c.T = 1.6;
    c.step = (dt, inp) => { if (c.done) return; const t0 = c.t; c.t += dt; for (let i = 0; i < 4; i++) { if (c.lives[i] <= 0) continue; c.air[i] = Math.max(0, c.air[i] - dt); c.hurt[i] = Math.max(0, c.hurt[i] - dt); c.duck[i] = inp[i].y > .5 || (inp[i].h && false) ? 1 : 0; const up = inp[i].a || inp[i].y < -.5; if (up && c.idle[i] && c.air[i] <= 0) { c.air[i] = .6; c.ev.push(['hit', i]); } c.idle[i] = up ? 0 : 1; }
      for (const b of bm) if (t0 < b.t && c.t >= b.t) for (let i = 0; i < 4; i++) { if (c.lives[i] <= 0) continue; const ok = b.hi ? c.duck[i] && c.air[i] <= 0 : c.air[i] > .12; if (ok) { c.score[i] += 1; c.ev.push(['good', i]); } else { c.lives[i]--; c.hurt[i] = .7; c.ev.push(['bad', i]); } }
      if (c.t >= 35 || c.lives.every((l) => l <= 0)) c.done = true; };
    c.bot = (i, t, r2) => { const b = bm.find((x) => x.t > t - .05 && x.t < t + 1.2); if (!b) return { y: 0 }; const lead = b.t - t, tol = .12 + i * .03; if (b.hi) return { y: lead < .4 + r2() * .2 ? 1 : 0 }; return lead < .38 + (r2() - .5) * (.7 + i * .2) && lead > 0 && Math.floor(t * 30) % 2 === 0 ? { a: true } : {}; };
    return c; },
  build(S, core, COL) { const v = { p: [], beams: [] }; S.box(15, .4, 9, 0x2a1a4a, 0, -.3, 0); for (let i = 0; i < 4; i++) { const z = (i - 1.5) * 2.05; S.box(13, .15, 1.8, 0x3a2a6a, 0, -.05, z); let g = S.model('runner-' + RUN[i], 1.7); if (g) g.rotation.y = Math.PI / 2; else { g = new THREE.Group(); S.box(.9, 1.4, .9, COL[i], 0, .8, 0, g); S.root.add(g); } g.position.set(-3, 0, z); v.p.push(g); }
    core.bm.forEach((b) => { const m = S.box(.2, .25, 8.4, b.hi ? 0xff2a5a : 0x2affd0, 0, b.hi ? 1.9 : .35, 0); m.userData.b = b; v.beams.push(m); }); S.box(.4, 3, .4, 0x888899, 6.8, 1.4, 0); return v; },
  update(S, core, v) { for (const m of v.beams) { const dt = m.userData.b.t - core.t; m.position.x = -3 + dt * 5; m.visible = dt > -.4 && dt < 1.5; }
    for (let i = 0; i < 4; i++) { const g = v.p[i]; g.visible = core.lives[i] > 0; g.position.y = core.air[i] > 0 ? Math.sin((1 - core.air[i] / .6) * Math.PI) * 1.3 : 0; g.scale.y = core.duck[i] && core.air[i] <= 0 ? .5 : 1; g.rotation.z = core.hurt[i] > 0 ? Math.sin(S.t * 50) * .3 : 0; if (g.play) g.play(core.hurt[i] > 0 ? 'idle' : 'run', 1); }
    for (const [k, i] of core.ev.splice(0)) { const p = v.p[i].position; if (k === 'bad') { S.shake = .9; S.burst(p.x, 1, p.z, 0xff3322, 16); } else if (k === 'good') S.burst(p.x + .5, .8, p.z, 0xffffff, 3, 3); } }
};
