import { rng } from '../framework.js';
const DIR = (i) => (i.x < -.5 ? 0 : i.x > .5 ? 1 : i.y < -.5 ? 2 : -1); // left rock, right paper, up scissors
const beats = (a, b) => (a - b + 3) % 3 === 1; // paper(1) beats rock(0), scissors(2) beats paper(1), rock(0) beats scissors(2)
export default { id: 'rps', name: 'ROCK PAPER SHOWDOWN', rule: 'BEAT THE TABLE! IT LIKES TO REPEAT', controls: 'LEFT ROCK  RIGHT PAPER  UP SCISSORS', secs: 30, theme: [0x1a2a50, 0x6a8ad0, 0x3a2a66, 0x33265c], fit: { w: 14, h: 8.5, cy: 1 },
  make(seed) { const r = rng(seed), c = { score: [0, 0, 0, 0], done: false, t: 0, rt: 0, phase: 'pick', pick: [-1, -1, -1, -1], tbl: 0, last: 0, res: [0, 0, 0, 0], idle: [1, 1, 1, 1], ev: [], n: 0 };
    const roll = () => { c.tbl = r() < .55 ? c.last : Math.floor(r() * 3); };
    roll();
    c.step = (dt, inp) => { if (c.done) return; c.t += dt; c.rt += dt;
      if (c.phase === 'pick') { for (let i = 0; i < 4; i++) { const d = DIR(inp[i]), was = c.idle[i]; c.idle[i] = d < 0 ? 1 : 0; if (d >= 0 && was && c.pick[i] < 0) { c.pick[i] = d; c.ev.push(['hit', i]); } }
        if (c.rt > 2.2 || c.pick.every((p) => p >= 0)) { c.phase = 'show'; c.rt = 0; for (let i = 0; i < 4; i++) { const p = c.pick[i]; c.res[i] = p < 0 ? -1 : p === c.tbl ? 0 : beats(p, c.tbl) ? 2 : -1; c.score[i] = Math.max(0, c.score[i] + c.res[i]); c.ev.push([c.res[i] > 0 ? 'pop' : c.res[i] < 0 ? 'bad' : 'good', i]); } } }
      else if (c.rt > 1.1) { c.phase = 'pick'; c.rt = 0; c.pick = [-1, -1, -1, -1]; c.last = c.tbl; c.n++; roll(); }
      if (c.t >= 30) c.done = true; };
    c.bot = (i, t, r2) => { if (c.phase !== 'pick' || c.pick[i] >= 0 || c.rt < .5 + i * .2 || Math.floor(t * 30) % 2) return { x: 0, y: 0 }; const want = (c.last + 1) % 3 === 0 ? 0 : 0; let d = r2() < .5 + i * .08 ? [1, 2, 0][c.last] : Math.floor(r2() * 3); return [{ x: -1 }, { x: 1 }, { y: -1 }][d]; };
    return c; },
  build(S, core, COL) { const v = { tbl: S.box(2.2, 2.2, 2.2, 0xfff1c4, 0, 3, -1), pk: [] }; S.box(3, .3, 3, 0x888899, 0, 1.7, -1); for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 3.7; S.box(3, .3, 2.4, COL[i], x, -.2, 2); v.pk.push(S.box(1.4, 1.4, 1.4, 0xffffff, x, 1, 2)); } return v; },
  update(S, core, v) { const C = [0xb0a090, 0xfff1c4, 0xff7a9a], rev = core.phase === 'show'; v.tbl.material = S.mat(rev ? C[core.tbl] : 0x444455); v.tbl.scale.set(rev ? [1, 1.4, 1][core.tbl] : 1, rev ? [1, 1, 1.4][core.tbl] * 1 : 1, 1); v.tbl.rotation.y += .02; v.tbl.position.y = 3 + (rev ? 0 : Math.sin(S.t * 8) * .3);
    for (let i = 0; i < 4; i++) { const p = core.pick[i], m = v.pk[i]; m.material = S.mat(p < 0 ? 0x555566 : rev ? C[p] : 0x8a7ab0); m.scale.y = rev ? [1, 1.4, 1][Math.max(0, p)] : 1; m.position.y = rev && core.res[i] > 0 ? 1.6 + Math.sin(S.t * 14) * .3 : 1; }
    for (const [k, i] of core.ev.splice(0)) { const m = v.pk[i]; if (k === 'pop') S.burst(m.position.x, 2, 2, 0xffd23a, 16); else if (k === 'bad') { S.shake = .6; S.burst(m.position.x, 1.5, 2, 0xff3322, 8); } } }
};
