import { rng } from '../framework.js';
export default { id: 'heart', name: 'HEARTBEAT HOLD', rule: 'HOLD, THEN LET GO ON THE SECOND THUMP!', controls: 'HOLD THE BUTTON', secs: 30, theme: [0x3a0a2a, 0xff5a7a, 0x4a2a5a, 0x3f2250], fit: { w: 14, h: 7, cy: 1.4 },
  make(seed) { const r = rng(seed), c = { score: [0, 0, 0, 0], done: false, t: 0, rt: 0, round: 0, t1: 1.2 + r() * 1.5, state: ['wait', 'wait', 'wait', 'wait'], rel: [0, 0, 0, 0], thump: 0, ev: [], gap: .55 + r() * .15, rounds: 7, pause: 0, err: [0, 0, 0, 0] };
    const reset = () => { c.rt = 0; c.round++; c.t1 = 1.2 + r() * 1.5; c.gap = .5 + r() * .25; c.state = ['wait', 'wait', 'wait', 'wait']; c.thump = 0; c.pause = 0; };
    c.step = (dt, inp) => { if (c.done) return; c.t += dt; if (c.pause > 0) { c.pause -= dt; if (c.pause <= 0) { if (c.round + 1 >= c.rounds) c.done = true; else reset(); } return; } c.rt += dt;
      const was = c.thump; c.thump = c.rt >= c.t1 ? (c.rt >= c.t1 + c.gap ? 2 : 1) : 0; if (c.thump > was) c.ev.push(['tick', -1]);
      for (let i = 0; i < 4; i++) { if (c.state[i] === 'wait' && c.rt > .2) c.state[i] = inp[i].h ? 'hold' : 'out'; // must be holding after .2s
        else if (c.state[i] === 'hold' && !inp[i].h) { c.state[i] = 'done'; const e = c.rt - (c.t1 + c.gap); c.err[i] = e; const a = Math.abs(e), p = e < -.0 && c.thump < 2 && a > .12 ? 0 : a < .08 ? 4 : a < .18 ? 3 : a < .35 ? 1 : 0; c.score[i] += p; c.rel[i] = p; c.ev.push([p >= 3 ? 'pop' : p > 0 ? 'good' : 'bad', i]); } }
      if (c.rt > c.t1 + c.gap + .8 || c.state.every((s) => s === 'done' || s === 'out')) { for (let i = 0; i < 4; i++) if (c.state[i] === 'hold') { c.state[i] = 'done'; c.rel[i] = 0; c.ev.push(['bad', i]); } c.pause = .9; }
      if (c.t >= 40) c.done = true; };
    c.bot = (i, t, r2) => { if (c.pause > 0) return { h: false }; c._rel = c._rel || [0, 0, 0, 0]; if (c.rt < .25) { c._rel[i] = c.t1 + c.gap + (r2() - .5) * (.1 + i * .08); return { h: true }; } return { h: c.rt < c._rel[i] }; };
    return c; },
  build(S, core, COL) { const v = { h: S.voxel(['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'], 0xff3a5a, .48), pl: [] }; v.h.position.set(0, 3.2, -1); for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 3.7; S.box(3, .3, 2, COL[i], x, -.2, 2); v.pl.push(S.box(1.2, 1.2, 1.2, COL[i], x, .7, 2)); } return v; },
  update(S, core, v) { const k = core.thump; v.h.scale.setScalar(1 + (k === 1 ? .35 : k === 2 ? .55 : 0) * Math.max(0, 1 - ((core.rt - core.t1 - (k === 2 ? core.gap : 0)) * 4))); v.h.setColor(k === 2 ? 0xffffff : 0xff3a5a);
    for (let i = 0; i < 4; i++) { const st = core.state[i], m = v.pl[i]; m.scale.y = st === 'hold' ? .7 : 1; m.material = S.mat(st === 'hold' ? 0xffffff : [0xff5a3c, 0x2f9bff, 0xffd23a, 0x3ddc84][i]); }
    for (const [kk, i] of core.ev.splice(0)) { if (i < 0) { S.shake = k === 2 ? .8 : .3; continue; } const m = v.pl[i]; S.burst(m.position.x, 1.5, 2, kk === 'bad' ? 0xff3322 : 0xffd23a, kk === 'pop' ? 20 : 6); } }
};
