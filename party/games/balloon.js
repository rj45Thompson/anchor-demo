import { rng } from '../framework.js';
export default { models: ['balloon-basket'], id: 'balloon', name: 'BALLOON CLIMB', rule: 'PUFF TO RISE. TOO FAST AND IT POPS!', controls: 'TAP, BUT NOT TOO FAST', secs: 25, theme: [0x3a7be0, 0xbfe6ff, 0x7acb5b, 0x6bbd5b], fit: { w: 15, h: 13, cy: 5 },
  make(seed) { const rr = rng(seed), lm = [0, 1, 2, 3].map(() => .4 + rr() * .45), c = { score: [0, 0, 0, 0], done: false, t: 0, air: [0, 0, 0, 0], stun: [0, 0, 0, 0], ev: [] };
    c.step = (dt, inp) => { if (c.done) return; c.t += dt; for (let i = 0; i < 4; i++) { c.air[i] = Math.max(0, c.air[i] - dt * .55); if (c.stun[i] > 0) { c.stun[i] -= dt; c.score[i] = Math.max(0, c.score[i] - dt * 2); continue; }
        if (inp[i].a) { c.air[i] += .17; c.score[i] += 1; c.ev.push(['step', i]); if (c.air[i] > 1) { c.air[i] = 0; c.stun[i] = 1.4; c.score[i] = Math.max(0, c.score[i] - 4); c.ev.push(['bad', i]); } } }
      if (c.t >= 25) c.done = true; };
    c.bot = (i, t, r) => { if (c.stun[i] > 0) return {}; const lim = lm[i]; c._n = c._n || [0, 0, 0, 0]; c._n[i] += (c.air[i] < lim ? 6.5 : 1) / 30 * (.7 + r() * .6); if (c._n[i] >= 1) { c._n[i] -= 1; return { a: true }; } return {}; };
    return c; },
  build(S, core, COL) { const v = { b: [], gauge: [] }; for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 3.7; S.box(3, 12, .2, 0x2c1b52, x, 5.8, -1); S.box(2.6, .3, 1.6, COL[i], x, -.2, 0);
      let g = S.model('balloon-basket', 2.4); if (g) { S.box(.5, .15, .5, COL[i], 0, 3, 0, g); } else { g = new THREE.Group(); S.box(1.5, 1.6, 1.5, COL[i], 0, 1.4, 0, g); S.box(.5, .4, .5, 0xfff1c4, 0, .4, 0, g); S.root.add(g); } g.position.x = x; v.b.push(g); v.gauge.push(S.box(.35, 1, .35, 0xffffff, x + 1.2, 0, 0)); } return v; },
  update(S, core, v) { for (let i = 0; i < 4; i++) { const g = v.b[i], h = Math.min(10.5, core.score[i] * .1); g.position.y += (h - g.position.y) * .25; const a = core.air[i]; g.scale.setScalar(core.stun[i] > 0 ? .6 : 1 + a * .35); g.rotation.z = core.stun[i] > 0 ? Math.sin(S.t * 40) * .3 : a > .6 ? Math.sin(S.t * (18 + a * 30)) * (a - .5) * .5 : 0; if (a > .8) g.scale.multiplyScalar(1 + Math.sin(S.t * 40) * .05); v.gauge[i].scale.y = .1 + a * 5; v.gauge[i].position.y = g.position.y + v.gauge[i].scale.y / 2; v.gauge[i].material = S.mat(a > .8 ? 0xff3322 : a > .55 ? 0xffd23a : 0x3ddc84); }
    for (const [k, i] of core.ev.splice(0)) { const p = v.b[i].position; if (k === 'bad') { S.shake = 1; S.burst(p.x, p.y + 1.5, 0, 0xff3322, 24, 7); } } }
};
