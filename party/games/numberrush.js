// Number Rush: each player has a 3x3 board of the numbers 1-9. Move the cursor (d-pad / slide) and press the button on 1, then 2, then 3 ...
// A wrong number costs a point and a short freeze. Clear a board for a bonus and a fresh shuffle. Headless core + view.
import { rng } from '../framework.js';
import { label } from '../label.js';
const flash = (col, o) => { const f = document.createElement('div'); f.style.cssText = `position:fixed;inset:0;background:${col};opacity:${o};pointer-events:none;transition:opacity .35s;z-index:2`; document.body.appendChild(f); requestAnimationFrame(() => (f.style.opacity = 0)); setTimeout(() => f.remove(), 400); };
const big = (txt, i) => { const d = document.createElement('div'); d.textContent = txt; d.style.cssText = `position:fixed;left:${i % 2 ? 66 : 34}%;top:${i < 2 ? 38 : 70}%;transform:translate(-50%,-50%) scale(1.5);color:#ffd23a;text-shadow:0 .08em 0 #20123a;font-size:7vmin;pointer-events:none;transition:all .8s ease-out;z-index:3;white-space:nowrap`; document.body.appendChild(d); requestAnimationFrame(() => { d.style.transform = 'translate(-50%,-90%) scale(1)'; d.style.opacity = 0; }); setTimeout(() => d.remove(), 900); };
const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const dirOf = (i) => (i.x < -.5 ? 0 : i.x > .5 ? 1 : i.y < -.5 ? 2 : i.y > .5 ? 3 : -1);
export default {
  models: ['cloud-platform'], id: 'numrush', name: 'NUMBER RUSH', rule: 'TAP 1 TO 9 IN ORDER. CLEAR BOARDS FOR BONUS!', controls: 'MOVE THE CURSOR, PRESS THE BUTTON', secs: 30, theme: [0x2a4a8a, 0x9ad0ff, 0x3a5aa0, 0x35508f], fit: { w: 11.6, h: 8.6, cy: 2.5 },
  make(seed) { const r = rng(seed), shuffle = () => { const a = [1, 2, 3, 4, 5, 6, 7, 8, 9]; for (let k = 8; k > 0; k--) { const j = Math.floor(r() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
    const c = { score: [0, 0, 0, 0], done: false, t: 0, board: [shuffle(), shuffle(), shuffle(), shuffle()], next: [1, 1, 1, 1], cur: [4, 4, 4, 4], pd: [-1, -1, -1, -1], stun: [0, 0, 0, 0], clears: [0, 0, 0, 0], ver: [0, 0, 0, 0], ev: [] };
    c.step = (dt, inp) => { if (c.done) return; c.t += dt;
      for (let i = 0; i < 4; i++) { c.stun[i] = Math.max(0, c.stun[i] - dt); const d = dirOf(inp[i]); if (d >= 0 && d !== c.pd[i] && c.stun[i] <= 0) { const cx = c.cur[i] % 3 + DIRS[d][0], cy = Math.floor(c.cur[i] / 3) + DIRS[d][1]; c.cur[i] = ((cy + 3) % 3) * 3 + (cx + 3) % 3; c.ev.push(['step', i]); } c.pd[i] = d;
        const tap = inp[i].n !== undefined ? inp[i].n > 0 : inp[i].a;
        if (tap && c.stun[i] <= 0) { if (c.board[i][c.cur[i]] === c.next[i]) { c.next[i]++; c.score[i] += 1; c.ev.push(['good', i]); if (c.next[i] > 9) { c.score[i] += 5; c.clears[i]++; c.next[i] = 1; c.board[i] = shuffle(); c.ver[i]++; c.ev.push(['pop', i]); } } else { c.score[i] = Math.max(0, c.score[i] - 1); c.stun[i] = .5; c.ev.push(['bad', i]); } } }
      if (c.t >= 30) c.done = true; };
    c.bot = (i, t, r2) => { c._nt = c._nt || [0, 0, 0, 0].map((_, k) => .8 + k * .15); if (t < c._nt[i] || c.stun[i] > 0) return {}; c._nt[i] = t + .36 + i * .035 + r2() * .22;
      const want = c.board[i].indexOf(c.next[i]), cx = c.cur[i] % 3, cy = Math.floor(c.cur[i] / 3), wx = want % 3, wy = Math.floor(want / 3);
      if (r2() < .06) return { x: r2() < .5 ? -1 : 1 }; if (cx !== wx) return { x: ((wx - cx + 3) % 3 === 1) ? 1 : -1 }; if (cy !== wy) return { y: ((wy - cy + 3) % 3 === 1) ? 1 : -1 }; return { a: true }; };
    return c; },
  build(S, core, COL) { const v = { g: [], cell: [], lab: [], cur: [], ver: [-1, -1, -1, -1], col: COL };
    for (let i = 0; i < 4; i++) { const x = (i % 2 - .5) * 5.3, rs = i < 2 ? 1 : -1, by = 2.8 + rs * 1.1, bz = -rs * 1.55, g = new THREE.Group(); g.position.set(x, by, bz); g.rotation.x = -.95; S.root.add(g); v.g.push(g); 
      S.box(4.9, 3.3, .2, 0x20123a, 0, 0, -.12, g); S.box(4.7, 3.1, .14, COL[i], 0, 0, -.04, g);
      const cells = [], labs = []; for (let k = 0; k < 9; k++) { const cx = (k % 3 - 1) * 1.5, cy = (1 - Math.floor(k / 3)) * 1.0; const t = S.box(1.4, .92, .16, 0xfff1c4, cx, cy, .06, g); cells.push(t); const l = label(S, 1.4, .92, g); l.position.set(cx, cy, .16); labs.push(l); }
      const cu = S.box(1.52, 1.04, .08, 0x20123a, 0, 0, 0, g); const ring = S.box(1.62, 1.12, .05, 0xffffff, 0, 0, .0, g); v.nx = v.nx || []; v.nx.push(S.box(1.65, 1.15, .04, 0xffffff, 0, 0, -.02, g)); v.cur.push([cu, ring]); v.cell.push(cells); v.lab.push(labs); }
    v.nums = []; S.box(30, 14, .3, 0x1a2a6a, 0, 5, -7); for (let n = 0; n < 16; n++) { const l = label(S, 2.4, 2.4, S.root); l.set(String(1 + n % 9), ['#ff9a7a', '#7ac2ff', '#ffe27a', '#7aeba8'][n % 4]); l.material.opacity = .38; l.position.set(-13 + (n * 1.73) % 26, 1 + (n * 3.1) % 9, -6.6); l.userData = { sp: .25 + (n % 5) * .08, ph: n }; v.nums.push(l); }
    v.bulbs = []; for (let i = 0; i < 4; i++) { const g = v.g[i]; for (let k = 0; k < 18; k++) { const t = k / 18, [bx, by] = t < .25 ? [-2.45 + t * 4 * 4.9, 1.65] : t < .5 ? [2.45, 1.65 - (t - .25) * 4 * 3.3] : t < .75 ? [2.45 - (t - .5) * 4 * 4.9, -1.65] : [-2.45, -1.65 + (t - .75) * 4 * 3.3], b = new THREE.Mesh(new THREE.SphereGeometry(.07, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffffff })); b.position.set(bx, by, .0); g.add(b); v.bulbs.push([b, k]); } }
    return v; },
  update(S, core, v) { v.nums.forEach((l) => { l.position.y += l.userData.sp * .016; if (l.position.y > 10.5) l.position.y = .4; l.position.x += Math.sin(S.t * .8 + l.userData.ph) * .004; }); v.bulbs.forEach(([b, k]) => b.material.color.setHex((k + Math.floor(S.t * 8)) % 3 ? 0x6a7ab0 : 0xfff2a8)); for (let i = 0; i < 4; i++) { if (v.ver[i] !== core.ver[i]) { v.ver[i] = core.ver[i]; } const b = core.board[i];
      for (let k = 0; k < 9; k++) { const done = b[k] < core.next[i], isNext = b[k] === core.next[i]; v.cell[i][k].material = S.mat(done ? 0x55c878 : isNext ? v.col[i] : 0xdde4f4); v.cell[i][k].scale.setScalar(isNext ? 1.08 + Math.sin(S.t * 8) * .05 : 1); v.lab[i][k].set(String(b[k]), done ? '#1a5a30' : isNext ? '#ffffff' : '#20123a'); }
      { const w = core.board[i].indexOf(core.next[i]), nx = v.nx[i]; nx.position.set((w % 3 - 1) * 1.5, (1 - Math.floor(w / 3)) * 1.0, .0); nx.scale.setScalar(1 + Math.abs(Math.sin(S.t * 7)) * .18); nx.material = S.mat(Math.sin(S.t * 7) > 0 ? 0xffffff : 0x20123a); }
      const k = core.cur[i], cx = (k % 3 - 1) * 1.5, cy = (1 - Math.floor(k / 3)) * 1.0; v.cur[i][0].position.set(cx, cy, .02); v.cur[i][1].position.set(cx, cy, -.02); v.cur[i][0].material = S.mat(core.stun[i] > 0 ? 0xff3322 : 0x20123a); v.cur[i][0].scale.setScalar(1.04 + Math.sin(S.t * 10) * .04); }
    for (const [k, i] of core.ev.splice(0)) { const x = (i % 2 - .5) * 4.3, by = 2.8 + (i < 2 ? 1.1 : -1.1); if (k === 'bad') { S.shake = .9; S.punch(.6); S.burst(x, by, 1, 0xff3322, 14, 6); flash('#ff2a2a', .35); } else if (k === 'pop') { S.punch(1.2); S.burst(x, by, 1, 0xffd23a, 40, 9); big('+5 CLEAR!', i); } else if (k === 'good') S.burst(x, 2.4, 1, 0x55c878, 5, 3); } }
};
