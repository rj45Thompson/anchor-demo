// Echo Tiles: watch the colour pattern, then repeat it on your own four pads. One slip and you sit the round out.
import { rng } from '../framework.js';
import { mascots } from '../mascot.js';

const DIR = (i) => (i.x < -.5 ? 0 : i.x > .5 ? 1 : i.y < -.5 ? 2 : i.y > .5 ? 3 : -1); // left right up down
export default { kidStall: 0.6,
  models: ['sprout-red', 'sprout-blue', 'sprout-yellow', 'sprout-green'],
  id: 'echo', mood: 'sunset', name: 'ECHO TILES', rule: 'COPY THE PATTERN!', controls: 'ARROWS / D-PAD', secs: 40, theme: [0x1a1040, 0xb04aa0, 0x3a2a66, 0x33265c], fitP: { w: 8.4, h: 10.6, cy: .3, tilt: .95, ptilt: .95, pup: -2.5 }, fit: { pull: 1.08, w: 14.8, h: 6.4, cy: .3 },
  make(seed) { const r = rng(seed), seq = Array.from({ length: 12 }, () => Math.floor(r() * 4));
    const c = { score: [0, 0, 0, 0], done: false, t: 0, L: 3, phase: 'show', pt: 0, pos: [0, 0, 0, 0], out: [false, false, false, false], idle: [1, 1, 1, 1], lit: -1, litT: [0, 0, 0, 0, 0], seq, ev: [] };
    const next = () => { c.L++; c.phase = 'show'; c.pt = 0; c.pos = [0, 0, 0, 0]; c.out = [false, false, false, false]; if (c.L > 12) c.done = true; };
    c.step = (dt, inp) => { if (c.done) return; c.t += dt; c.pt += dt;
      if (c.phase === 'show') { const k = Math.floor(c.pt / .6); c.lit = k < c.L && (c.pt % .6) < .42 ? seq[k] : -1; if (c.pt > c.L * .6 + .4) { c.phase = 'play'; c.pt = 0; c.lit = -1; } }
      else { for (let i = 0; i < 4; i++) { const d = DIR(inp[i]), was = c.idle[i]; c.idle[i] = d < 0 ? 1 : 0; if (d < 0 || !was || c.out[i] || c.pos[i] >= c.L) continue;
          if (d === seq[c.pos[i]]) { c.pos[i]++; c.ev.push(['good', i, d]); if (c.pos[i] === c.L) { const first = !c.out.some((o, j) => j !== i && c.pos[j] >= c.L); c.score[i] += c.L + (first ? 2 : 0); c.ev.push(['pop', i, d]); } } else { c.out[i] = true; c.ev.push(['bad', i, d]); } }
        if (c.pt > 3 + c.L * 0.9 || [0, 1, 2, 3].every((i) => c.out[i] || c.pos[i] >= c.L)) next(); }
      if (c.t >= 40) c.done = true; };
    c.limit = () => (c.phase === 'play' ? [Math.max(0, 3 + c.L * 0.9 - c.pt), 3 + c.L * 0.9] : null);   /* the time to repeat the pattern: the time bar shows it */
    c.bot = (i, t, r) => { if (c.phase !== 'play') return { x: 0, y: 0 }; const wait = 0.5 + (c.sk ? c.sk[i] : i) * 0.13; c._b = c._b || [0, 0, 0, 0]; c._pp = c._pp || [-1, -1, -1, -1];
      if (c._pp[i] !== c.pos[i] + c.L * 100) { c._pp[i] = c.pos[i] + c.L * 100; c._b[i] = t + wait * (.5 + r()); }
      if (t < c._b[i] || c.pos[i] >= c.L || c.out[i]) return { x: 0, y: 0 }; if (Math.floor(t * 30) % 2) return { x: 0, y: 0 };
      let d = seq[c.pos[i]]; if (r() < 0.04 + 0.012 * c.L) d = (d + 1) % 4; return [{ x: -1 }, { x: 1 }, { y: -1 }, { y: 1 }][d]; };
    return c; },
  build(S, core, COL) { const v = { pad: [], fl: [0, 1, 2, 3].map(() => [0, 0, 0, 0]) }; const PC = [0xff5a3c, 0x2f9bff, 0xffd23a, 0x3ddc84], O = [[-1.1, 0], [1.1, 0], [0, -1.1], [0, 1.1]];
    for (let i = 0; i < 4; i++) { const n0 = S.root.children.length; const cx = (i - 1.5) * 3.7; S.box(3.4, .3, 4.4, S.wd ? 0xb98a55 : 0x3a2a66, cx, -.2, 0); S.box(3.4, .5, .3, COL[i], cx, 0, 2.3); const row = [];
      O.forEach((o, d) => { S.box(1.2, .22, 1.2, S.wd ? 0x5a3a1c : 0x1a1030, cx + o[0], 0.0, o[1] * .85 - .2); S.box(1.12, .06, 1.12, 0x55447a, cx + o[0], .13, o[1] * .85 - .2); const m = S.box(.92, .32, .92, PC[d], cx + o[0], 0.28, o[1] * .85 - .2); const gl = new THREE.Mesh(new THREE.BoxGeometry(1.5, .1, 1.5), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })); gl.position.set(cx + o[0], .5, o[1] * .85 - .2); S.root.add(gl); m.userData.gl = gl; row.push(m); }); v.pad.push(row);  if (S.pt) S.station(n0, i, cx); } if (S.wd) v.mas = mascots(S, [0, 1, 2, 3].map((i) => { const o = (S.pt && S.stOff && S.stOff[i]) || [0, 0, 0]; return [(i - 1.5) * 3.7 + o[0], .1 + o[1], -2.7 + o[2]]; }), 2.1); return v; },
  update(S, core, v) { for (let i = 0; i < 4; i++) for (let d = 0; d < 4; d++) { const m = v.pad[i][d], on = core.phase === 'show' && core.lit === d; const f = v.fl[i][d] = Math.max(0, v.fl[i][d] - .016 * 4), lit = on || f > 0; m.scale.y = on ? 2.4 : 1 + f * 2.6; m.userData.gl.material.opacity = on ? .7 : f * .6; m.userData.gl.material.color.setHex(v.bad && v.bad[i] > 0 && f > 0 ? 0xff2222 : 0xffffff); m.userData.gl.scale.setScalar(1 + (on ? .25 : f * .35)); m.material = S.mat(lit ? (v.bad && v.bad[i] > 0 ? 0xff2222 : 0xffffff) : [0xaa3a28, 0x1f6ab3, 0xb39a2a, 0x2a9a5c][d]); }
    for (const [k, i, d] of core.ev.splice(0)) { const x = (i - 1.5) * 3.7 + [[-1.1, 0], [1.1, 0], [0, -1.1], [0, 1.1]][d][0]; const m = v.pad[i][d]; if (k !== 'pop') { v.fl[i][d] = 1; v.bad = v.bad || [0, 0, 0, 0]; v.bad[i] = k === 'bad' ? 1 : 0; } S.burst(x, .5, 0, k === 'bad' ? 0xff3322 : 0xffffff, k === 'pop' ? 20 : 5); if (k === 'bad') S.shake = .6; } }
};
