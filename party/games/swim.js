export default { id: 'swim', name: 'SWIM SPRINT', rule: 'ALTERNATE LEFT RIGHT. KEEP THE RHYTHM!', controls: 'TAP LEFT, RIGHT, LEFT, RIGHT', secs: 30, theme: [0x2a8ad0, 0xaee8ff, 0x1a6ab0, 0x1d73c0], fit: { w: 15, h: 8.4, cy: 0 },
  make() { const c = { score: [0, 0, 0, 0], done: false, t: 0, side: [0, 0, 0, 0], idle: [1, 1, 1, 1], last: [-9, -9, -9, -9], spd: [0, 0, 0, 0], ev: [] };
    c.step = (dt, inp) => { if (c.done) return; c.t += dt; for (let i = 0; i < 4; i++) { const d = inp[i].x < -.5 ? -1 : inp[i].x > .5 ? 1 : 0, was = c.idle[i]; c.idle[i] = d === 0 ? 1 : 0;
        if (d && was && d !== c.side[i]) { const gap = c.t - c.last[i], good = gap > .18 && gap < .34; c.side[i] = d; c.last[i] = c.t; c.spd[i] = Math.min(9, c.spd[i] + (good ? 1.7 : .8)); c.ev.push([good ? 'good' : 'step', i]); }
        else if (d && was && d === c.side[i]) { c.spd[i] *= .7; c.ev.push(['bad', i]); }
        c.spd[i] *= Math.pow(.35, dt); c.score[i] += c.spd[i] * dt; if (c.score[i] >= 100) { c.score[i] = 100 + (30 - c.t); c.done = true; c.ev.push(['fin', i]); } }
      if (c.t >= 30) c.done = true; };
    c.bot = (i, t, r) => { const per = .2 + i * .02 + r() * .05; c._n = c._n || [0, 0, 0, 0]; if (t - (c._l = c._l || [0, 0, 0, 0])[i] > per && Math.floor(t * 30) % 2 === 0) { c._l[i] = t; c._n[i] = -c._n[i] || 1; return { x: c._n[i] }; } return { x: 0 }; };
    return c; },
  build(S, core, COL) { const v = { sw: [] }; S.box(15, .3, 9, 0x1a6ab0, 0, -.5, 0); for (let i = 0; i < 4; i++) { const z = (i - 1.5) * 2.05; S.box(13, .15, 1.8, 0x3aa8f0, 0, -.3, z); for (let k = 0; k < 6; k++) S.box(.15, .15, 1.8, 0xffffff, -5 + k * 2.4, -.2, z); const g = new THREE.Group(); S.box(1.2, .5, .7, COL[i], 0, 0, 0, g); S.box(.5, .5, .5, 0xffe0b0, .7, .2, 0, g); S.root.add(g); v.sw.push(g); } return v; },
  update(S, core, v) { for (let i = 0; i < 4; i++) { const g = v.sw[i]; g.position.set(-6 + core.score[i] / 100 * 12, Math.sin(S.t * 10 + i) * .06, (i - 1.5) * 2.05); g.rotation.x = core.side[i] * Math.sin(S.t * 14) * .12; }
    for (const [k, i] of core.ev.splice(0)) { const p = v.sw[i].position; if (k === 'good' || k === 'step') S.burst(p.x - .6, 0, p.z, 0xffffff, k === 'good' ? 6 : 2, 2); else if (k === 'bad') S.burst(p.x, .2, p.z, 0xff3322, 4, 2); else if (k === 'fin') { S.shake = 1; S.burst(p.x, 1, p.z, 0xffd23a, 30, 7); } } }
};
