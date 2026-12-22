import { rng } from '../framework.js';
const DIR = (i) => (i.x < -.5 ? 0 : i.x > .5 ? 1 : i.y < -.5 ? 2 : -1); // left rock, right paper, up scissors
const beats = (a, b) => (a - b + 3) % 3 === 1; // paper(1) beats rock(0), scissors(2) beats paper(1), rock(0) beats scissors(2)
export default { models: ['rps-rock', 'rps-paper', 'rps-scissors'], id: 'rps', name: 'ROCK PAPER SHOWDOWN', rule: 'BEAT THE TABLE! IT LIKES TO REPEAT', controls: 'LEFT ROCK  RIGHT PAPER  UP SCISSORS', secs: 30, theme: [0x1a2a50, 0x6a8ad0, 0x3a2a66, 0x33265c], fit: { w: 13.6, h: 7, cy: 1.6 },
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
  build(S, core, COL) { const H = [['..XXX..', '.XXXXX.', 'XXXXXXX', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..'], ['X.X.X.X', 'X.X.X.X', 'XXXXXXX', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..'], ['X.....X', '.X...X.', '..X.X..', '...X...', '..X.X..', '.X...X.', 'X.....X']], HC = [0xb0a090, 0xfff1c4, 0xff7a9a];
    const hands = (u, x, y, z, col) => { const a = H.map((r, k) => { let g = S.model(['rps-rock', 'rps-paper', 'rps-scissors'][k], u * 7); if (g) { g.position.set(x, y - u * 3.5, z + 0); if (col !== undefined) g.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.set(col).lerp(new THREE.Color(0xffffff), .6); } }); } else { g = S.voxel(r, HC[k], u); g.position.set(x, y, z); } g.visible = false; return g; }); const q = S.voxel(['.XXX.', 'X...X', '..XX.', '.....', '..X..'], 0x555566, u); q.position.set(x, y, z); return { a, q }; };
    const v = { tbl: hands(.42, 0, 3.2, -1), pk: [], hs: [] }; v.tbl.q.visible = true; S.box(3.4, .3, .8, 0x6a3ab0, 0, 1.6, -1); for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 3.7; S.box(3, .3, 2.4, COL[i], x, -.2, 2); v.hs.push(hands(.3, x, 1.5, 2, COL[i])); } return v; },
  update(S, core, v) { const rev = core.phase === 'show'; if (rev && !v.was) { v.t0 = S.t; S.shake = .8; S.burst(0, 3, -1, 0xfff1c4, 24, 7); for (let i = 0; i < 4; i++) S.burst((i - 1.5) * 3.7, 1.6, 2, 0xffffff, 8, 4); } v.was = rev; const cl = rev ? Math.max(0, 1 - (S.t - v.t0) * 2.5) : 0; const sh = (h, idx, vis) => { h.a.forEach((g, k) => (g.visible = vis && k === idx)); h.q.visible = !vis; };
    v.tbl.a.forEach((g) => g.scale.setScalar(1 + cl * .5)); v.hs.forEach((h) => h.a.forEach((g) => g.scale.setScalar(1 + cl * .6)));
    sh(v.tbl, rev ? core.tbl : 0, true); v.tbl.q.rotation.y = v.tbl.a.forEach((g) => (g.rotation.y = rev ? Math.sin(S.t * 3) * .25 : 0)) || S.t * 2; v.tbl.q.position.y = 3.2 + Math.sin(S.t * 8) * .2; v.tbl.q.visible = false; if (!rev) v.tbl.a[0].position.y = 1.9 + Math.abs(Math.sin(S.t * 4)) * .5;
    for (let i = 0; i < 4; i++) { const p = core.pick[i], h = v.hs[i]; sh(h, rev ? p : (p >= 0 ? -1 : 0), rev ? p >= 0 : p < 0); h.q.visible = !rev && p >= 0; h.q.children.forEach((c) => c.visible = true); if (p >= 0 && !rev) h.q.rotation.z = 0; h.a.forEach((g) => (g.position.y = 1.2 + (rev && core.res[i] > 0 ? .5 + Math.sin(S.t * 14) * .15 : 0))); if (p >= 0 && !rev) h.q.children.forEach((c) => { }); }
    for (const [k, i] of core.ev.splice(0)) { const px = (i - 1.5) * 3.7; if (k === 'pop') S.burst(px, 2, 2, 0xffd23a, 16); else if (k === 'bad') { S.shake = .6; S.burst(px, 1.5, 2, 0xff3322, 8); } } }
};
