// Hot Potato Hop: the bomb hops from player to player. Tap to throw it on; hold to hop (immune, but you tire). Last one standing.
import { rng } from '../framework.js';
export default {
  models: ['player-pillar', 'bomb', 'platform-plinth'], id: 'potato', name: 'HOT POTATO HOP', rule: 'THROW THE BOMB. HOP TO DODGE!', controls: 'TAP = THROW / HOLD = HOP', secs: 60, theme: [0x3a1a2a, 0xff7a3a, 0x5a3a4a, 0x4d3041], fit: { w: 11.5, h: 10, cy: 0 },
  make(seed) { const r = rng(seed), c = { score: [0, 0, 0, 0], done: false, t: 0, alive: [1, 1, 1, 1], holder: 0, fuse: 5, cd: 0.4, hop: [0, 0, 0, 0], sta: [1, 1, 1, 1], order: 0, ev: [], dir: 1 };
    c.holder = Math.floor(r() * 4); c.fuse = 4 + r() * 3;
    const nxt = (from, d) => { for (let k = 1; k < 4; k++) { const j = ((from + d * k) % 4 + 4) % 4; if (c.alive[j] && c.hop[j] <= 0) return j; } return -1; };
    c.step = (dt, inp) => { if (c.done) return; c.t += dt; c.cd -= dt;
      for (let i = 0; i < 4; i++) { if (!c.alive[i]) continue; const want = inp[i].h && i !== c.holder && c.sta[i] > 0.05; c.hop[i] = want ? 1 : 0; c.sta[i] = Math.max(0, Math.min(1, c.sta[i] + (want ? -dt / 1.4 : dt / 2.2))); }
      const h = c.holder; c.fuse -= dt;
      if (inp[h].a && c.cd <= 0) { const d = inp[h].x < -.4 ? -1 : 1, j = nxt(h, d); if (j >= 0) { c.holder = j; c.cd = .35; c.fuse -= .25; c.ev.push(['hit', j]); } else c.ev.push(['bad', h]); }
      if (c.fuse <= 0) { c.alive[h] = 0; c.score[h] = c.order * 10; c.order++; c.ev.push(['boom', h]); const left = [0, 1, 2, 3].filter((k) => c.alive[k]);
        if (left.length <= 1) { if (left.length) c.score[left[0]] = c.order * 10 + 5; c.done = true; } else { c.holder = left[Math.floor(left.length / 2)]; c.fuse = 3 + (left.length) * 1; c.cd = .6; } }
      if (c.t >= 60 && !c.done) { [0, 1, 2, 3].filter((k) => c.alive[k]).forEach((k) => (c.score[k] = c.order * 10)); c.done = true; } };
    c.bot = (i, t, r) => { if (!c.alive[i]) return {}; if (i === c.holder) { if (c._rt === undefined || c._ri !== i + ':' + c.t.toFixed(0) + c.order) { } c._bh = c._bh || {}; const k = i + ':' + c.holder + ':' + c.order + ':' + Math.floor(c.fuse * 0); if (c._lh !== c.holder) { c._lh = c.holder; c._wait = t + .25 + r() * .5; } return t > c._wait ? { a: Math.floor(t * 30) % 2 === 0, x: r() < .5 ? -1 : 1 } : {}; }
      return { h: c.fuse < 1.6 + r() * .5 && c.sta[i] > .3 && r() < .3 }; };
    return c; },
  build(S, core, COL) { const v = { p: [], bomb: null }; S.box(11, .4, 11, 0x3a2a66, 0, -.4, 0); S.box(9, .3, 9, 0x4a3a86, 0, -.15, 0);
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + Math.PI / 4; let g = S.model('player-pillar', 2.2); if (g) { S.box(1.9, .25, 1.9, COL[i], 0, .05, 0, g); } else { g = new THREE.Group(); S.box(1.5, 1.7, 1.5, COL[i], 0, .9, 0, g); S.box(1.7, .3, 1.7, 0xffffff, 0, 1.85, 0, g); S.box(.3, .3, .3, 0x111111, -.35, 1.2, .76, g); S.box(.3, .3, .3, 0x111111, .35, 1.2, .76, g); S.root.add(g); } g.position.set(Math.cos(a) * 3.6, 0, Math.sin(a) * 3.6); g.rotation.y = Math.atan2(-g.position.x, -g.position.z); S.root.add(g); v.p.push(g); }
    let b = S.model('bomb', 1.1); if (!b) { b = new THREE.Group(); S.box(.9, .9, .9, 0x161622, 0, 0, 0, b); S.box(.2, .5, .2, 0xff9b2f, 0, .7, 0, b); S.root.add(b); } v.bomb = b; return v; },
  update(S, core, v, dt = .016) { v.fly = v.fly || [0, 0, 0, 0]; for (let i = 0; i < 4; i++) { const g = v.p[i]; if (!core.alive[i] && v.fly[i] > 0) { v.fly[i] -= dt; g.visible = true; g.position.y += dt * 9; g.rotation.z += dt * 14; g.rotation.y += dt * 8; g.scale.setScalar(Math.max(.2, v.fly[i])); continue; } if (core.alive[i]) { g.rotation.z = 0; g.scale.setScalar(1); } g.visible = !!core.alive[i]; g.position.y = core.hop[i] ? 1.6 + Math.sin(S.t * 14) * .3 : 0; g.scale.y = 1 - (1 - core.sta[i]) * .25; }
    const h = v.p[core.holder].position; v.bomb.position.x += (h.x * .6 - v.bomb.position.x) * .35; v.bomb.position.z += (h.z * .6 - v.bomb.position.z) * .35; v.bomb.position.y = 2.6 + Math.sin(S.t * 10) * .1; const s = 1 + Math.max(0, 1.5 - core.fuse) * .18 * Math.sin(S.t * 30); v.bomb.scale.setScalar(s); v.bomb.visible = !core.done;
    for (const [k, i] of core.ev.splice(0)) { const p = v.p[i].position; if (k === 'boom') { v.fly[i] = 1; S.punch(1.5); S.shake = 1.6; S.burst(p.x, 1.2, p.z, 0xff9b2f, 40, 9); S.burst(p.x, 1.2, p.z, 0xffffff, 12, 6); } else if (k === 'hit') S.burst(p.x, 2, p.z, 0xffffff, 6); } }
};
