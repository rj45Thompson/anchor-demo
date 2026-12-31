// Red Light Race: hold to run on green, let go on red. Moving on red sends you back.
import { rng } from '../framework.js';
const SPR = ['red', 'blue', 'yellow', 'green'];
export default { kidStall: 0.4, point: (c) => (c.warn || c.red || c.froze[0] > 0 ? null : { id: 'ba', hold: 1 }), /* the finger is down on green and gone on red */
  models: [...SPR.map((c) => 'sprout-' + c), 'traffic-lamp'], id: 'redlight', place: 'street', hero: 1, mood: 'day', name: 'RED LIGHT RACE', rule: 'HOLD TO RUN. FREEZE ON RED!', controls: 'HOLD = RUN', secs: 30, theme: [0xff9a4a, 0xffe2a0, 0xc9a36b, 0xbd9760], fit: { turn: true, edge: 2, w: 15.8, h: 8.4, cy: -.2 },
  make(seed) { const r = rng(seed), sched = []; let t = 1.2; while (t < 40) { const g = 1.4 + r() * 2.2, rd = 1 + r() * 1.3; sched.push([t, t + g, t + g + rd]); t += g + rd; }
    const c = { score: [0, 0, 0, 0], done: false, t: 0, red: false, warn: false, froze: [0, 0, 0, 0], ev: [], sched, redSince: 0 };
    c.light = (t) => { for (const [a, b, e] of sched) { if (t >= a && t < b) return b - t < .45 ? 'warn' : 'green'; if (t >= b && t < e) return 'red'; } return 'green'; };
    c.step = (dt, inp) => { if (c.done) return; c.t += dt; const L = c.light(c.t); if (L === 'red' && !c.red) c.redSince = c.t; c.red = L === 'red'; c.warn = L === 'warn';
      for (let i = 0; i < 4; i++) { if (c.froze[i] > 0) { c.froze[i] -= dt; continue; } if (inp[i].h) { if (c.red && c.t - c.redSince > .28) { c.score[i] = Math.max(0, c.score[i] - 6); c.froze[i] = 1.1; c.ev.push(['bad', i]); } else c.score[i] += 3.2 * dt; } }
      if (c.t >= 30 || c.score.some((s) => s >= 40)) { c.done = true; c.ev.push(['end', 0]); } };
    c.bot = (i, t, r) => { c._r = c._r || [0, 0, 0, 0]; if (c.warn || c.red) { if (c._r[i] === 0) c._r[i] = t + .08 + r() * .2; if (t > c._r[i]) return { h: r() < .02 }; return { h: true }; } c._r[i] = 0; return { h: r() > [.0, .07, .14, .22][(c.sk ? c.sk[i] : i)] }; };
    return c; },
  build(S, core, COL) { const v = { p: [], lamp: null }; S.box(15, .4, 9, 0x3a2a66, 0, -.3, 0);
    for (let i = 0; i < 4; i++) { const z = (i - 1.5) * 2.05; S.lane(S.box(13, .2, 1.8, 0xc9a36b, -.2, -.05, z), S.where ? 'road' : 'dirt', i + 1); S.box(.35, .3, 1.8, 0xffffff, 6.4, .05, z);
      let g = S.model('sprout-' + SPR[i], 2.6); if (g) g.rotation.y = Math.PI / 2; else { g = new THREE.Group(); S.box(.9, 1, .9, COL[i], 0, .6, 0, g); S.root.add(g); } v.p.push(g); }
    v.lamp = S.box(1.6, 1.6, 1.6, 0x33dd55, 7.1, 3.2, -3.2); if (!S.wd) S.box(.3, 3.2, .3, 0x888899, 7.1, 1.6, -3.2);
    if (S.wd) { v.lamp.visible = false; const H = 1.1; S.box(.3, 1.8, .3, 0x444452, 6.8, .9, -6.2); S.box(1.2, 3.1, .8, 0x1c1c26, 6.8, 2.3, -6.2); v.bulbs = [[0xff2a2a, 3.2], [0xffd23a, 2.3], [0x33dd55, 1.4]].map(([col, y]) => { const b = new THREE.Mesh(new THREE.SphereGeometry(.36, 14, 10), new THREE.MeshBasicMaterial({ color: col })); b.position.set(6.8, y, -5.78); b.userData.col = col; S.root.add(b); return b; }); }
    return v; },
  update(S, core, v) { for (let i = 0; i < 4; i++) { const g = v.p[i]; g.position.set(-6 + core.score[i] / 40 * 12, core.froze[i] > 0 ? 0 : Math.abs(Math.sin(S.t * 12)) * .1 * 0, (i - 1.5) * 2.05); g.rotation.z = core.froze[i] > 0 ? Math.sin(S.t * 50) * .25 : 0; if (core.froze[i] <= 0 && g.scale.x > 1) g.scale.setScalar(Math.max(1, g.scale.x - .02)); if (g.play) g.play(core.froze[i] > 0 || core.red ? 'idle' : 'run', 1); }
    if (v.bulbs) { const on = core.red ? 0 : core.warn ? 1 : 2; v.bulbs.forEach((b, k) => { b.material.color.set(b.userData.col).multiplyScalar(k === on ? 1.4 : .16); b.scale.setScalar(k === on ? 1.12 : 1); }); } const bd = document.getElementById('lightband'); if (bd && v.bulbs) bd.style.display = 'none'; else if (bd) { bd.style.display = 'flex'; bd.style.background = core.red ? '#ff2a2a' : core.warn ? '#ffd23a' : '#33dd55'; bd.textContent = core.red ? 'STOP' : core.warn ? 'WAIT' : 'GO'; }
    v.lamp.material = S.mat(core.red ? 0xff2a2a : core.warn ? 0xffd23a : 0x33dd55); v.lamp.scale.setScalar(core.red ? 1.15 : 1);
    for (const [k, i] of core.ev.splice(0)) if (k === 'bad') { const fl = document.createElement('div'); fl.style.cssText = 'position:fixed;inset:0;background:#ff2a2a;opacity:.45;pointer-events:none;transition:opacity .35s;z-index:2'; document.body.appendChild(fl); requestAnimationFrame(() => (fl.style.opacity = 0)); setTimeout(() => fl.remove(), 400); S.punch(1); v.p[i].scale.setScalar(1.25); S.burst(v.p[i].position.x, 2.2, v.p[i].position.z, 0xffffff, 10, 5); S.shake = .8; S.burst(v.p[i].position.x, 1, v.p[i].position.z, 0xff3322, 14); } }
};
