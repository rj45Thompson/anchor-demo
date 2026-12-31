// Coin Rain: slide under falling coins, dodge bombs. Same seeded rain in every lane (fair).
import { rng } from '../framework.js';
import { mascots } from '../mascot.js';

export default { tally: 'coin', kidStall: 0.11,
  easy: (c) => c.items.slice(0, 3).every((it, k) => !it.bomb && Math.abs(it.x) < (k ? .55 : .28)), // the rain a new player gets first: three coins near the middle, the first one falls into a cart that stands still. Every lane gets the same rain, so it is fair
  models: ['coin-cart', 'pickup-coin', 'pickup-bomb', 'sprout-red', 'sprout-blue', 'sprout-yellow', 'sprout-green'], id: 'coinrain', place: 'mine', lag: .015, mood: 'day', name: 'COIN RAIN', rule: 'CATCH COINS. DODGE BOMBS!', controls: 'TILT / SLIDE', secs: 30, theme: [0x1b1450, 0x6a4ac4, 0x3a2a7a, 0x33256b], fitP: { w: 9.8, h: 10.6, cy: 1.2, tilt: .7, ptilt: .7, pup: -3.1 }, fit: { up: -3.2, pull: 1.4, w: 14, h: 7, cy: 2.2 },
  make(seed) { const r = rng(seed), items = []; for (let t = 0.8; t < 29; t += (0.36 + r() * 0.3) * (1 - .4 * t / 29)) items.push({ t, x: r() * 2 - 1, bomb: r() < .12 + .2 * t / 29, big: r() < .12 }); // ramp: faster drops + more bombs as the round goes
    const c = { score: [0, 0, 0, 0], done: false, t: 0, px: [0, 0, 0, 0], stun: [0, 0, 0, 0], items, got: items.map(() => [0, 0, 0, 0]), ev: [], FALL: 2.2 };
    c.pos = (it, t) => 1 - (t - it.t) / c.FALL; // 1 top -> 0 catch line
    c.step = (dt, inp) => { if (c.done) return; const t0 = c.t; c.t += dt;
      for (let i = 0; i < 4; i++) { if (c.stun[i] > 0) c.stun[i] -= dt; else c.px[i] = Math.max(-1, Math.min(1, c.px[i] + inp[i].x * dt * 2.6)); }
      items.forEach((it, k) => { const tc = it.t + c.FALL; if (t0 < tc && c.t >= tc) for (let i = 0; i < 4; i++) { if (Math.abs(c.px[i] - it.x) < 0.3) { c.got[k][i] = 1; if (it.bomb) { c.score[i] = Math.max(0, c.score[i] - 3); c.stun[i] = 0.9; c.ev.push(['bad', i, it]); } else { const v = it.big ? 3 : 1; c.score[i] += (v) + Math.max(0, 40 - c.t) * .0001; c.ev.push(['good', i, it]); } } } });
      if (c.t >= 30) c.done = true; };
    c.bot = (i, t, r) => { let best = null; for (const it of items) { const tc = it.t + c.FALL; if (tc > t && tc < t + 1.4 && !it.bomb) { best = it; break; } } const safe = (x) => !items.some((it) => it.bomb && Math.abs(it.x - x) < .4 && it.t + c.FALL > t && it.t + c.FALL < t + .7);
      if (!best) return { x: 0 }; const tx = best.x + (i - 1.5) * 0.05, d = tx - c.px[i]; return { x: safe(tx) ? Math.abs(d) < .04 ? 0 : Math.sign(d) * (0.9 - 0.07 * (c.sk ? c.sk[i] : i)) : 0 }; };
    return c; },
  build(S, core, COL) { const n0 = S.root.children.length; const v = { cart: [], it: [] };
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 3.6; S.box(3.2, .2, 8, S.wd ? 0x9a7048 + i * 0x040404 : 0x3a2a66 + i * 0x040404, x, -.1, 0); if (!S.pt) S.box(3.2, 7.4, .2, 0x2c1b52, x, 3.6, -4); S.box(3.2, .5, .3, COL[i], x, .1, 3.9);
      let g = S.model('coin-cart', 2.5); if (!g) { g = new THREE.Group(); S.box(1.1, .5, 1, COL[i], 0, .3, 0, g); S.box(1.2, .15, 1.1, 0xffffff, 0, .62, 0, g); S.root.add(g); } g.position.set(x, 0, 3); v.cart.push(g); }
    v.bm = []; v.bulbs = []; for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 3.6; const cone = new THREE.Mesh(new THREE.ConeGeometry(1.7, 7.5, 18, 1, true), new THREE.MeshBasicMaterial({ color: COL[i], transparent: true, opacity: .13, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); cone.position.set(x, 3.7, 0); S.root.add(cone); v.bm.push(cone);
      for (const sd of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(.08, .12, 8), new THREE.MeshBasicMaterial({ color: COL[i] })); r.position.set(x + sd * 1.58, .08, 0); S.root.add(r); }
      for (let k = 0; k < 7; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.11, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe27a })); b.position.set(x - 1.3 + k * .43, 7.2, -3.8); S.root.add(b); v.bulbs.push([b, k + i]); } }
    core.items.forEach((it) => { const meshes = []; for (let i = 0; i < 4; i++) { const m = it.bomb ? (S.model('pickup-bomb', .8) || S.box(.7, .7, .7, 0x222233)) : (S.model('pickup-coin', it.big ? 1 : .7) || S.box(it.big ? .85 : .6, it.big ? .85 : .6, .18, it.big ? 0xff9b2f : 0xffd23a)); m.visible = false; meshes.push(m); } v.it.push(meshes); });
    if (S.wd) v.mas = mascots(S, [0, 1, 2, 3].map((i) => [(i - 1.5) * 3.6, .2, 2.4]), 1.7);
    if (S.pt) { const kids = S.root.children.slice(n0), lane = new Map(); v.it.forEach((row) => row.forEach((m, i) => lane.set(m, i))); v.cart.forEach((m, i) => lane.set(m, i)); const gs = [0, 1, 2, 3].map(() => new THREE.Group()), P = [[-1.85, 0, 2.6], [1.85, 0, 2.6], [-1.85, .3, -3.6], [1.85, .3, -3.6]];
      kids.forEach((k) => { let i = lane.get(k); if (i === undefined) i = Math.max(0, Math.min(3, Math.round(k.position.x / 3.6 + 1.5))); gs[i].add(k); });
      gs.forEach((g, i) => { g.scale.setScalar(.72); g.position.set(P[i][0] - (i - 1.5) * 3.6 * .72, P[i][1], P[i][2]); S.root.add(g); }); S.stOff = P.map((p, i) => [p[0] - (i - 1.5) * 3.6, p[1], p[2]]); S.stGroups = gs; }
    return v; },
  update(S, core, v) { const t = core.t; if (v.mas) for (let i = 0; i < 4; i++) { const c = v.cart[i]; if (c) v.mas.at(i, c.position.x, .62 + c.position.y, c.position.z + .62); /* the fruit rides at the front of its cart, before the big coin and the falling ones: behind them nobody saw it */ } (v.bm || []).forEach((c, i) => { c.material.opacity = .1 + .05 * Math.sin(S.t * 3 + i * 1.4); }); (v.bulbs || []).forEach(([b, k]) => b.material.color.setHex((k + Math.floor(S.t * 7)) % 3 ? 0x8a7a50 : 0xfff2a8));
    for (let i = 0; i < 4; i++) { const x0 = (i - 1.5) * 3.6, g = v.cart[i]; g.position.x = x0 + core.px[i] * 1.2; v.bn = v.bn || [0, 0, 0, 0]; v.bn[i] = Math.max(0, v.bn[i] - .08); g.position.y = Math.sin(v.bn[i] * Math.PI) * .6; g.scale.setScalar(1 + v.bn[i] * .12); g.rotation.z = core.stun[i] > 0 ? Math.sin(S.t * 40) * .3 : 0; }
    core.items.forEach((it, k) => { const p = core.pos(it, t); for (let i = 0; i < 4; i++) { const m = v.it[k][i]; const vis = p < 1.05 && p > 0 && !core.got[k][i]; m.visible = vis; if (vis) { m.position.set((i - 1.5) * 3.6 + it.x * 1.2, .5 + p * 6.2, 3 - (1 - p) * 0 - p * 0.0 - 0); m.position.z = 3; m.rotation.y = S.t * 4; } } });
    for (const [k, i, it] of core.ev.splice(0)) { const x = (i - 1.5) * 3.6 + it.x * 1.2; if (k === 'good') { S.burst(x, 1, 2.2, 0xffd23a, 22, 8); v.bn = v.bn || [0, 0, 0, 0]; v.bn[i] = 1; } else { S.shake = 1; S.burst(x, .8, 3, 0xff5a3c, 18, 6); } } }
};
