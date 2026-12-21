import { rng } from '../framework.js';
const DIR = (i) => (i.x < -.5 ? 0 : i.x > .5 ? 1 : i.y < -.5 ? 2 : i.y > .5 ? 3 : -1);
export default { id: 'pit', name: 'PIT STOP PANIC', rule: 'HIT THE TOOLS IN ORDER. FASTEST CREW WINS!', controls: 'ARROWS IN THE SHOWN ORDER', secs: 30, theme: [0x1a1a2a, 0x8a8aa0, 0x3a3a4a, 0x333342], fit: { w: 15, h: 7.5, cy: 1.2 },
  make(seed) { const r = rng(seed), c = { score: [0, 0, 0, 0], done: false, t: 0, seq: [[], [], [], []], pos: [0, 0, 0, 0], idle: [1, 1, 1, 1], lock: [0, 0, 0, 0], ev: [] };
    const gen = (i) => { c.seq[i] = Array.from({ length: 4 }, () => Math.floor(r() * 4)); c.pos[i] = 0; }; for (let i = 0; i < 4; i++) gen(i);
    c.step = (dt, inp) => { if (c.done) return; c.t += dt; for (let i = 0; i < 4; i++) { c.lock[i] = Math.max(0, c.lock[i] - dt); const d = DIR(inp[i]), was = c.idle[i]; c.idle[i] = d < 0 ? 1 : 0; if (d < 0 || !was || c.lock[i] > 0) continue;
        if (d === c.seq[i][c.pos[i]]) { c.pos[i]++; c.ev.push(['good', i, d]); if (c.pos[i] >= 4) { c.score[i] += 3; c.ev.push(['pop', i, d]); gen(i); } } else { c.pos[i] = 0; c.lock[i] = .6; c.score[i] = Math.max(0, c.score[i] - 0); c.ev.push(['bad', i, d]); } }
      if (c.t >= 30) c.done = true; };
    c.bot = (i, t, r2) => { c._n = c._n || [0, 0, 0, 0]; c._n[i] += (1.9 + i * .35) / 30 * (.6 + r2() * .8); if (c._n[i] < 1 || c.lock[i] > 0 || Math.floor(t * 30) % 2) return { x: 0, y: 0 }; c._n[i] -= 1; let d = c.seq[i][c.pos[i]]; if (r2() < .08) d = (d + 1) % 4; return [{ x: -1 }, { x: 1 }, { y: -1 }, { y: 1 }][d]; };
    return c; },
  build(S, core, COL) { const v = { q: [] }; for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 3.7; S.box(3.2, .3, 3, 0x555566, x, -.2, 1); S.box(2.4, .7, 1.4, COL[i], x, .35, 1); S.box(2.4, .5, .3, 0x111118, x, 1, 1.2); const row = []; for (let k = 0; k < 4; k++) row.push(S.box(.55, .55, .55, 0xffffff, x - 1.05 + k * .7, 2.2, 1)); v.q.push(row); } return v; },
  update(S, core, v) { const C = [0xff5a3c, 0x2f9bff, 0xffd23a, 0x3ddc84]; for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { const m = v.q[i][k]; m.material = S.mat(C[core.seq[i][k]]); m.visible = k >= core.pos[i]; m.scale.setScalar(k === core.pos[i] ? 1.5 : 1); m.position.y = 2.2 + (k === core.pos[i] ? Math.sin(S.t * 10) * .12 : 0); if (core.lock[i] > 0) m.material = S.mat(0x555566); }
    for (const [k, i] of core.ev.splice(0)) { const x = (i - 1.5) * 3.7; if (k === 'bad') { S.shake = .5; S.burst(x, 2, 1, 0xff3322, 8); } else S.burst(x, 1.5, 1, k === 'pop' ? 0xffd23a : 0xffffff, k === 'pop' ? 20 : 4); } }
};
