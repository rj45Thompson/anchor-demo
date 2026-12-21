import { rng } from '../framework.js';
const DIR = (i) => (i.x < -.5 ? 0 : i.x > .5 ? 1 : i.y < -.5 ? 2 : i.y > .5 ? 3 : -1);
export default { id: 'whack', name: 'WHACK-A-MOLE ARENA', rule: 'HIT THE MOLE IN ITS HOLE. SPARE THE BOMBS!', controls: 'ARROWS = FOUR HOLES', secs: 30, theme: [0x6ac0ff, 0xcff0c0, 0x7a5a3a, 0x6f5136], fit: { w: 15, h: 6.6, cy: 0.6 },
  make(seed) { const r = rng(seed), ev = []; for (let t = 1; t < 29; t += .5 + r() * .6) ev.push({ t, h: Math.floor(r() * 4), kind: r() < .18 ? 'bomb' : r() < .15 ? 'gold' : 'mole' });
    const c = { score: [0, 0, 0, 0], done: false, t: 0, mol: ev, hit: ev.map(() => [0, 0, 0, 0]), idle: [1, 1, 1, 1], lock: [0, 0, 0, 0], ev: [], UP: 1.1 };
    c.step = (dt, inp) => { if (c.done) return; c.t += dt; for (let i = 0; i < 4; i++) { c.lock[i] = Math.max(0, c.lock[i] - dt); const d = DIR(inp[i]), was = c.idle[i]; c.idle[i] = d < 0 ? 1 : 0; if (d < 0 || !was || c.lock[i] > 0) continue;
        const k = ev.findIndex((m, j) => m.h === d && c.t >= m.t && c.t < m.t + c.UP && !c.hit[j][i]); if (k < 0) { c.lock[i] = .25; c.ev.push(['step', i, d]); continue; } const m = ev[k]; c.hit[k][i] = 1;
        if (m.kind === 'bomb') { c.score[i] = Math.max(0, c.score[i] - 2); c.lock[i] = .7; c.ev.push(['bad', i, d]); } else { c.score[i] += m.kind === 'gold' ? 3 : 1; c.ev.push([m.kind === 'gold' ? 'pop' : 'good', i, d]); } }
      if (c.t >= 30) c.done = true; };
    c.bot = (i, t, r2) => { c._n = c._n || [0, 0, 0, 0]; const k = ev.findIndex((m, j) => m.kind !== 'bomb' && t >= m.t + .2 + i * .1 && t < m.t + c.UP - .1 && !c.hit[j][i]); if (k < 0 || c.lock[i] > 0 || Math.floor(t * 30) % 2 || r2() > .5) return { x: 0, y: 0 }; return [{ x: -1 }, { x: 1 }, { y: -1 }, { y: 1 }][ev[k].h]; };
    return c; },
  build(S, core, COL) { const v = { m: [] }; for (let i = 0; i < 4; i++) { const cx = (i - 1.5) * 3.7; S.box(3.4, .3, 3, COL[i], cx, -.2, 0); const row = []; [[-.9, 0], [.9, 0], [0, -.9], [0, .9]].forEach(([dx, dz], h) => { S.box(.9, .15, .9, 0x2a1a10, cx + dx, .0, dz * .85); const g = new THREE.Group(); S.box(.7, .8, .7, 0x8a5a3a, 0, .4, 0, g); S.box(.2, .15, .2, 0xff7a9a, 0, .65, .36, g); S.root.add(g); g.position.set(cx + dx, -1, dz * .85); row.push(g); }); v.m.push(row); } v.mk = core.mol.map((m) => []); return v; },
  update(S, core, v) { for (let i = 0; i < 4; i++) for (let h = 0; h < 4; h++) v.m[i][h].position.y = -1; core.mol.forEach((m, k) => { const a = core.t - m.t; if (a < 0 || a > core.UP) return; const up = Math.sin(Math.min(1, a / .15) * Math.PI / 2) * (a > core.UP - .15 ? (core.UP - a) / .15 : 1);
      for (let i = 0; i < 4; i++) { const g = v.m[i][m.h]; if (core.hit[k][i]) continue; g.position.y = -1 + up * 1.15; g.children[0].material = S.mat(m.kind === 'bomb' ? 0x222233 : m.kind === 'gold' ? 0xffd23a : 0x8a5a3a); } });
    for (const [k, i, d] of core.ev.splice(0)) { const p = v.m[i][d].position; if (k === 'bad') { S.shake = .8; S.burst(p.x, 1, p.z, 0xff3322, 16); } else if (k !== 'step') S.burst(p.x, 1, p.z, k === 'pop' ? 0xffd23a : 0xffffff, k === 'pop' ? 18 : 6); } }
};
