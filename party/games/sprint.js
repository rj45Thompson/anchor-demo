// Sprint Sprout: mash the button, sprouts race a 100 m lane. Headless core + view.
import { rng } from '../framework.js';
const SPR = ['red', 'blue', 'yellow', 'green'];
export default { kidStall: 0.065,
  models: SPR.map((c) => 'sprout-' + c), id: 'sprint', hero: 1, mood: 'day', name: 'SPRINT SPROUT', rule: 'MASH THE BUTTON TO RUN!', controls: 'TAP FAST', secs: 20, theme: [0x4aa8ff, 0xcfeeff, 0x7acb5b, 0x6bbd5b], fit: { turn: true, edge: 3, w: 15.6, h: 7.6, cy: .2 },
  make(seed) { const rs = rng(seed ^ 12345);
    const c = { _o: [0, 1, 2, 3].map(() => Math.floor(rs() * 10)), score: [0, 0, 0, 0], done: false, t: 0, spd: [0, 0, 0, 0], fin: [-1, -1, -1, -1], press: [0, 0, 0, 0], ev: [] };
    c.step = (dt, inp) => { if (c.done) return; c.t += dt;
      for (let i = 0; i < 4; i++) { if (c.fin[i] >= 0) continue; const nn = inp[i].n !== undefined ? inp[i].n : (inp[i].a ? 1 : 0); if (nn) { c.spd[i] = Math.min(14, c.spd[i] + 1.9 * nn); c.press[i] += nn; c.ev.push(['step', i]); }
        c.spd[i] *= Math.pow(0.18, dt); c.score[i] += c.spd[i] * dt; if (c.score[i] >= 100) { c.fin[i] = c.t; c.score[i] = 100 + (20 - c.t); c.ev.push(['fin', i]); } }
      if (c.t >= 20 || c.fin.some((f) => f >= 0)) c.done = true; };
    c.bot = (i, t, r) => { const rate = 3.6 + [1.2, .95, .7, .1][c.sk ? c.sk[i] : i] + (c._o[i] - 5) * .11; c._n = c._n || [0, 0, 0, 0]; c._n[i] += rate * (c.dt || 1 / 30) * (0.6 + r() * 0.8); if (c._n[i] >= 1) { c._n[i] -= 1; return { a: true }; } return {}; };
    return c;
  },
  build(S, core, COL) { const v = { sp: [], x0: -5.4 };
    S.box(15, .4, 8.6, 0x3a2a66, 0, -.3, 0);
    for (let i = 0; i < 4; i++) { const z = (i - 1.5) * 2; S.lane(S.box(13, .2, 1.7, 0x6bbd5b, 0.5, -.05, z), 'grass', i + 1); S.box(.3, .5, 1.7, 0xffffff, 7, .1, z); S.box(.3, .5, 1.7, 0xffffff, -6, .1, z);
      let g = S.model('sprout-' + SPR[i], 2.2); if (g) g.rotation.y = Math.PI / 2; else { g = new THREE.Group(); S.box(.9, .7, .9, COL[i], 0, .5, 0, g); S.root.add(g); } v.sp.push(g); }
    S.box(.35, 3.2, .35, 0xffffff, 7.2, 1.6, -3.6); S.box(.35, 3.2, .35, 0xffffff, 7.2, 1.6, 3.6); for (let k = 0; k < 12; k++) S.box(.6, .6, 7.4 / 12 * 1.0, k % 2 ? 0x20123a : 0xffffff, 7.2, 3.1, -3.4 + k * .62); v.crowd = []; for (let r = 0; r < 2; r++) for (let k = 0; k < 22; k++) { const m = S.box(.5, .7, .4, [0xff5a3c, 0x2f9bff, 0xffd23a, 0x3ddc84, 0xff9ad0, 0xffffff][(k * 7 + r * 3) % 6], -6.4 + k * .62, .7 + r * .7, -4.7 - r * .6); v.crowd.push([m, k * .7 + r]); }
    return v; },
  update(S, core, v, dt) { v.crowd.forEach(([m, o]) => { m.position.y = (m.userData.y0 = m.userData.y0 ?? m.position.y) + Math.abs(Math.sin(S.t * 5 + o)) * (.05 + Math.max(...core.spd) * .02); }); for (let i = 0; i < 4; i++) { const g = v.sp[i], x = -5.6 + core.score[i] / 100 * 12.4; g.position.set(Math.min(6.8, x), g.play ? 0 : Math.abs(Math.sin(S.t * (6 + core.spd[i]))) * (.15 + core.spd[i] * .04), (i - 1.5) * 2); if (g.play) g.play(core.spd[i] > .5 ? 'run' : 'idle', .6 + core.spd[i] * .25); else g.rotation.z = -core.spd[i] * .015; }
    for (const [k, i] of core.ev.splice(0)) { if (k === 'step') S.burst(v.sp[i].position.x - .5, .2, v.sp[i].position.z, 0xcbb98a, 2, 2); if (k === 'fin') { S.shake = 1; S.burst(v.sp[i].position.x, 1, v.sp[i].position.z, 0xffd23a, 24, 6); } } }
};
