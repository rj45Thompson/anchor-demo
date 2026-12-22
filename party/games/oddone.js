// Odd One Out: one shared 3x3 board of colour tiles; ONE tile is a slightly different shade. Race your cursor to it and press the button.
// First correct tap wins the point (and a speed bonus); a wrong tap freezes you. The shade gap shrinks every round. Headless core + view.
import { rng } from '../framework.js';
const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const dirOf = (i) => (i.x < -.5 ? 0 : i.x > .5 ? 1 : i.y < -.5 ? 2 : i.y > .5 ? 3 : -1);
export default {
  models: [], id: 'oddone', name: 'ODD ONE OUT', rule: 'FIND THE TILE WITH THE DIFFERENT SHADE. FIRST TAP WINS!', controls: 'MOVE THE CURSOR, PRESS THE BUTTON', secs: 30, theme: [0x4a2a6a, 0xffc2a0, 0x5a3a7a, 0x4d3070], fit: { w: 10.6, h: 8.6, cy: 2.4 },
  make(seed) { const r = rng(seed), c = { score: [0, 0, 0, 0], done: false, t: 0, round: 0, rt: 0, hue: r(), diff: .22, odd: Math.floor(r() * 9), cur: [0, 2, 6, 8], pd: [-1, -1, -1, -1], stun: [0, 0, 0, 0], pause: 0, win: -1, ev: [] };
    const nr = () => { c.round++; c.rt = 0; c.hue = r(); c.diff = Math.max(.07, .22 - c.round * .012); c.odd = Math.floor(r() * 9); c.pause = 0; c.win = -1; };
    c.step = (dt, inp) => { if (c.done) return; c.t += dt; if (c.pause > 0) { c.pause -= dt; if (c.pause <= 0) nr(); return; } c.rt += dt;
      for (let i = 0; i < 4; i++) { c.stun[i] = Math.max(0, c.stun[i] - dt); const d = dirOf(inp[i]); if (d >= 0 && d !== c.pd[i] && c.stun[i] <= 0) { const cx = c.cur[i] % 3 + DIRS[d][0], cy = Math.floor(c.cur[i] / 3) + DIRS[d][1]; c.cur[i] = ((cy + 3) % 3) * 3 + (cx + 3) % 3; } c.pd[i] = d;
        const tap = inp[i].n !== undefined ? inp[i].n > 0 : inp[i].a;
        if (tap && c.stun[i] <= 0 && c.pause <= 0) { if (c.cur[i] === c.odd) { c.win = i; c.score[i] += c.rt < 1.5 ? 3 : 2; c.pause = .9; c.ev.push([c.rt < 1.5 ? 'pop' : 'good', i]); break; } else { c.stun[i] = .8; c.score[i] = Math.max(0, c.score[i] - 1); c.ev.push(['bad', i]); } } }
      if (c.t >= 30) c.done = true; };
    c.bot = (i, t, r2) => { c._bt = c._bt || [0, 0, 0, 0]; c._br = c._br || [-1, -1, -1, -1]; if (c._br[i] !== c.round) { c._br[i] = c.round; c._bt[i] = t + 1.1 + i * .12 + r2() * 1.1 + c.round * .03; } if (t < c._bt[i] || c.stun[i] > 0 || c.pause > 0) return {};
      c._bt[i] = t + .26 + r2() * .12; const cx = c.cur[i] % 3, cy = Math.floor(c.cur[i] / 3), tg = r2() < .12 ? Math.floor(r2() * 9) : c.odd, wx = tg % 3, wy = Math.floor(tg / 3);
      if (cx !== wx) return { x: ((wx - cx + 3) % 3 === 1) ? 1 : -1 }; if (cy !== wy) return { y: ((wy - cy + 3) % 3 === 1) ? 1 : -1 }; return { a: true }; };
    return c; },
  build(S, core, COL) { const v = { g: new THREE.Group(), tiles: [], cur: [] }; v.g.position.set(0, 3, 0); v.g.rotation.x = -.95; S.root.add(v.g);
    S.box(8.9, 5.2, .25, 0x20123a, 0, 0, -.2, v.g);
    for (let k = 0; k < 9; k++) v.tiles.push(S.box(2.7, 1.55, .2, 0xffffff, (k % 3 - 1) * 2.8, (1 - Math.floor(k / 3)) * 1.65, 0, v.g));
    for (let i = 0; i < 4; i++) { const o = [[-.45, .45], [.45, .45], [-.45, -.45], [.45, -.45]][i]; v.cur.push(S.box(.75, .75, .12, COL[i], 0, 0, .25, v.g)); v.cur[i].userData.o = o; } v.col = new THREE.Color(); return v; },
  update(S, core, v) { const base = new THREE.Color().setHSL(core.hue, .65, .55), odd = new THREE.Color().setHSL(core.hue, .65, .55 + core.diff * (core.round % 2 ? 1 : -1));
    for (let k = 0; k < 9; k++) { const m = v.tiles[k]; m.material = S.mat(0xffffff); m.material.color.copy(k === core.odd ? odd : base); const hl = core.pause > 0 && k === core.odd; m.scale.setScalar(hl ? 1.1 + Math.sin(S.t * 20) * .04 : 1); if (hl) m.material.color.set(0xffffff); }
    for (let i = 0; i < 4; i++) { const k = core.cur[i], c = v.cur[i], o = c.userData.o; c.position.set((k % 3 - 1) * 2.8 + o[0] * 2.3, (1 - Math.floor(k / 3)) * 1.65 + o[1] * .75, .22); c.scale.setScalar(core.stun[i] > 0 ? .6 : 1 + Math.sin(S.t * 9 + i) * .1); }
    for (const [k, i] of core.ev.splice(0)) { const p = v.cur[i].getWorldPosition(new THREE.Vector3()); if (k === 'bad') { S.shake = .5; S.burst(p.x, p.y, p.z + .5, 0xff3322, 8); } else { S.punch(k === 'pop' ? 1 : .6); S.burst(p.x, p.y, p.z + .5, 0xffd23a, k === 'pop' ? 34 : 18, 8); } } }
};
