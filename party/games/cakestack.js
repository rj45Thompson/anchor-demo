import { mascots } from '../mascot.js';
import { rng } from '../framework.js';
const CK = ['cake-pink', 'cake-cream', 'cake-brown'];
const KIDTOL = 1.7;   // a kid's computer players drop the layer when it is less well lined up
export default { kidStall: 0,
  models: [...CK, 'sprout-red', 'sprout-blue', 'sprout-yellow', 'sprout-green'], id: 'cake', place: 'bakery', mood: 'day', name: 'CAKE STACK', rule: 'DROP EACH LAYER ON THE LAST ONE!', controls: 'TAP TO DROP', secs: 30, theme: [0xffb0c8, 0xfff0d8, 0xf0c8a0, 0xe8bd94], fitP: { w: 8.4, h: 10.6, cy: .3, tilt: .95, ptilt: .95, pup: -2.0 }, fit: { w: 13.5, h: 9.2, cy: 3.4 },
  make(seed) { const c = { score: [0, 0, 0, 0], done: false, t: 0, w: [1.6, 1.6, 1.6, 1.6], cx: [0, 0, 0, 0], n: [0, 0, 0, 0], dead: [0, 0, 0, 0], ph: [0, 1.3, 2.6, 3.9].map((p, k, a) => a[(k + Math.floor(seed) * 7 + 1) % 4]), ev: [], x: [0, 0, 0, 0] };
    c.sp = (i) => 1.6 + c.n[i] * .22; c.step = (dt, inp) => { if (c.done) return; c.t += dt;
      for (let i = 0; i < 4; i++) { if (c.dead[i]) continue; c.ph[i] += dt * c.sp(i); c.x[i] = Math.sin(c.ph[i]) * 1.5;
        if (inp[i].a) { const off = c.x[i] - c.cx[i]; if (Math.abs(off) >= c.w[i]) { c.dead[i] = 1; c.ev.push(['bad', i]); continue; } const perfect = Math.abs(off) < .07; if (!perfect) { c.w[i] -= Math.abs(off); c.cx[i] += off / 2; } else c.cx[i] = c.x[i]; c.n[i]++; c.score[i] += perfect ? 3 : 1; c.ev.push([perfect ? 'pop' : 'good', i, c.n[i]]); } }
      if (c.t >= 30 || c.dead.every(Boolean)) c.done = true; };
    c.bot = (i, t, r) => { if (c.dead[i]) return {}; const off = Math.abs(c.x[i] - c.cx[i]), tol = (.05 + (1 + (c.sk ? c.sk[i] : i)) * .06) * (c.kidCpu && c.kidCpu[i] ? KIDTOL : 1); return off < tol && Math.floor(t * 30) % 2 === 0 && r() < .9 ? { a: true } : {}; };
    return c; },
  build(S, core, COL) { const v = { slab: [], st: [], n: [0, 0, 0, 0] }; for (let i = 0; i < 4; i++) { const n0 = S.root.children.length; const x = (i - 1.5) * 3.7; S.box(3.4, .3, 3.2, 0x9a6a3a, x, -.1, 0); S.box(3.5, .08, 3.3, COL[i], x, .07, 0); [[-1.5, -1.4], [1.5, -1.4], [-1.5, 1.4], [1.5, 1.4]].forEach(([a, b]) => S.box(.3, 1.3, .3, 0x6a4524, x + a, -.8, b)); v.slab.push(CK.map((nm, k) => { const m = S.model(nm, .9) || S.box(1, .9, 2, [0xff9bb5, 0xfff1c4, 0xc98a5a][k], x, 1, 0); return m; })); v.st.push([]);  if (S.pt) S.station(n0, i, x); } if (S.wd) v.mas = mascots(S, [0, 1, 2, 3].map((i) => { const o = (S.pt && S.stOff && S.stOff[i]) || [0, 0, 0]; return [(i - 1.5) * 3.7 + o[0], .1 + o[1], -3.5 + o[2]]; }), 1.9); return v; },
  update(S, core, v) { for (let i = 0; i < 4; i++) { const x0 = (i - 1.5) * 3.7, s = v.slab[i], top = .4 + core.n[i] * .9; s.forEach((m, k) => { m.visible = !core.dead[i] && k === core.n[i] % 3; m.scale.x = core.w[i]; m.position.set(x0 + core.x[i], top + 2, 0); });
      while (v.n[i] < core.n[i]) { const k = v.n[i]++; { let m = S.model(CK[k % 3], .9); if (m) { m.position.set(x0 + core.cx[i], .4 + k * .9 - .1, 0); m.scale.set(core.w[i], 1, 1); } else { m = S.box(1, .9, 2, [0xff9bb5, 0xfff1c4, 0xc98a5a][k % 3], x0 + core.cx[i], .4 + k * .9 - .1, 0); m.scale.x = core.w[i]; } { const o = S.pt && S.stOff && S.stOff[i]; if (o) m.position.add(new THREE.Vector3(o[0], o[1], o[2])); } v.st[i].push(m); } }
      if (core.n[i] > 8) S.root.children.length; }
    for (const [k, i, n] of core.ev.splice(0)) { const x = (i - 1.5) * 3.7 + core.cx[i]; if (k === 'bad') { S.shake = 1; S.burst(x, 2, 0, 0xff3322, 16); } else S.burst(x, .5 + (n || 0) * .9, 1, k === 'pop' ? 0xffd23a : 0xffffff, k === 'pop' ? 14 : 4, 3); } }
};
