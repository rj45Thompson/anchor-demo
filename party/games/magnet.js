import { rng } from '../framework.js';
export default { models: ['magnet'], id: 'magnet', name: 'MAGNET GRAB', rule: 'DROP THE MAGNET ON COINS. AVOID JUNK!', controls: 'TAP TO DROP', secs: 30, theme: [0x1a2a4a, 0x4a7ab0, 0x3a3a50, 0x333346], fit: { w: 15, h: 8.4, cy: 1.8 },
  make(seed) { const r = rng(seed), it = Array.from({ length: 5 }, () => ({ ph: r() * 6.28, sp: .9 + r() * 1.1, kind: r() < .25 ? 'junk' : r() < .2 ? 'gold' : 'coin' }));
    const c = { score: [0, 0, 0, 0], done: false, t: 0, ph: [0, 1.5, 3, 4.5], cl: [0, 0, 0, 0], cd: [0, 0, 0, 0], it, got: [0, 0, 0, 0], ev: [], W: 1.15 };
    c.mx = (i) => Math.sin(c.t * 1.9 + c.ph[i]) * 1.15; c.ix = (k) => Math.sin(c.t * it[k].sp + it[k].ph) * 1.3;
    c.step = (dt, inp) => { if (c.done) return; c.t += dt; for (let i = 0; i < 4; i++) { c.cd[i] = Math.max(0, c.cd[i] - dt); c.cl[i] = Math.max(0, c.cl[i] - dt * 2.2);
        if (inp[i].a && c.cd[i] <= 0) { c.cd[i] = .7; c.cl[i] = 1; const k = it.findIndex((m, j) => Math.abs(c.ix(j) - c.mx(i)) < .28); if (k >= 0) { const m = it[k]; if (m.kind === 'junk') { c.score[i] = Math.max(0, c.score[i] - 2); c.ev.push(['bad', i]); } else { c.score[i] += m.kind === 'gold' ? 3 : 1; c.ev.push([m.kind === 'gold' ? 'pop' : 'good', i]); } } else c.ev.push(['step', i]); } }
      if (c.t >= 30) c.done = true; };
    c.bot = (i, t, r2) => { if (c.cd[i] > 0 || Math.floor(t * 30) % 2) return {}; const k = it.findIndex((m, j) => m.kind !== 'junk' && Math.abs(c.ix(j) - c.mx(i)) < .16 + (3 - i) * .05); return k >= 0 && r2() < .9 ? { a: true } : {}; };
    return c; },
  build(S, core, COL) { const v = { mg: [], it: [] }; for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 3.7; S.box(3.2, .3, 2, COL[i], x, 0, 0); S.box(3.2, .1, .2, 0x888899, x, 5.4, 0); const g = new THREE.Group(); S.box(.12, 3.5, .12, 0xaaaaaa, 0, 1.75, 0, g); { const mg = S.model('magnet', .8); if (mg) { mg.position.y = -.4; g.add(mg); S.root.remove(mg); } else S.box(.7, .4, .5, 0xff3a3a, 0, 0, 0, g); } S.root.add(g); g.position.set(x, 5.2, 0); v.mg.push(g); }
    for (let i = 0; i < 4; i++) { const row = []; core.it.forEach((m) => row.push(S.box(.5, .5, .25, m.kind === 'junk' ? 0x554433 : m.kind === 'gold' ? 0xff9b2f : 0xffd23a, 0, .6, 0))); v.it.push(row); } return v; },
  update(S, core, v) { for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 3.7, g = v.mg[i], d = Math.sin(Math.min(1, core.cl[i]) * Math.PI); g.position.set(x + core.mx(i), 5.2 - d * 3.8, 0); core.it.forEach((m, k) => (v.it[i][k].position.x = x + core.ix(k), v.it[i][k].rotation.y = S.t * 3)); }
    for (const [k, i] of core.ev.splice(0)) { const x = (i - 1.5) * 3.7 + core.mx(i); if (k === 'bad') { S.shake = .6; S.burst(x, .8, 0, 0xff3322, 10); } else if (k !== 'step') S.burst(x, .8, 0, k === 'pop' ? 0xffd23a : 0xffffff, 12); } }
};
