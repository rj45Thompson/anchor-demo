// Pillow Royale: four players in a ring. Tap = swing your pillow at the next player (push LEFT to swing the other way).
// Hold = guard (a swing that lands on a guard bounces back and stuns the attacker), but guarding tires you. Last one standing.
import { rng } from '../framework.js';
export default {
  models: ['player-pillar', 'pillow', 'platform-plinth'], id: 'pillow', name: 'PILLOW ROYALE', rule: 'SWING AT THE NEXT PLAYER. GUARD TO BOUNCE HITS!', controls: 'TAP = SWING / HOLD = GUARD', secs: 45, theme: [0x3a2a6a, 0xffb6d9, 0x6a4a9a, 0x5a3f8a], fit: { w: 10.2, h: 9.6, cy: 1.3 },
  make(seed) { const r = rng(seed), c = { score: [0, 0, 0, 0], done: false, t: 0, hp: [5, 5, 5, 5], alive: [1, 1, 1, 1], hits: [0, 0, 0, 0], sw: [0, 0, 0, 0], tg: [-1, -1, -1, -1], stun: [0, 0, 0, 0], grd: [0, 0, 0, 0], sta: [1, 1, 1, 1], cd: [0, 0, 0, 0], order: 0, ev: [] };
    const nxt = (from, d) => { for (let k = 1; k < 4; k++) { const j = ((from + d * k) % 4 + 4) % 4; if (c.alive[j]) return j; } return -1; };
    const sc = () => { for (let i = 0; i < 4; i++) c.score[i] = c.alive[i] ? 50 + c.hp[i] * 10 + c.hits[i] * 3 : c.order0?.[i] ?? c.score[i]; };
    c.label = (i) => (c.alive[i] ? 'HP ' + c.hp[i] : 'OUT');
    c.step = (dt, inp) => { if (c.done) return; c.t += dt;
      for (let i = 0; i < 4; i++) { if (!c.alive[i]) continue; c.stun[i] = Math.max(0, c.stun[i] - dt); c.cd[i] = Math.max(0, c.cd[i] - dt); const want = inp[i].h && c.stun[i] <= 0 && c.sw[i] <= 0 && c.sta[i] > .05; c.grd[i] = want ? 1 : 0; c.sta[i] = Math.max(0, Math.min(1, c.sta[i] + (want ? -dt / 1.5 : dt / 2.2)));
        const tap = inp[i].n !== undefined ? inp[i].n > 0 : inp[i].a;
        if (tap && c.sw[i] <= 0 && c.stun[i] <= 0 && c.cd[i] <= 0 && !c.grd[i]) { const t = nxt(i, inp[i].x < -.4 ? -1 : 1); if (t >= 0) { c.tg[i] = t; c.sw[i] = .28; c.ev.push(['step', i]); } }
        if (c.sw[i] > 0) { c.sw[i] -= dt; if (c.sw[i] <= 0) { const t = c.tg[i]; c.cd[i] = .7; if (t >= 0 && c.alive[t]) { if (c.grd[t]) { c.stun[i] = .8; c.ev.push(['good', t]); c.ev.push(['bad', i]); } else { c.hp[t]--; c.hits[i]++; c.stun[t] = .5; c.ev.push(['pop', i]); c.ev.push(['hit', t]); if (c.hp[t] <= 0) { c.alive[t] = 0; c.score[t] = c.order * 10 + c.hits[t] * 3; c.order++; c.ev.push(['boom', t]); } } } } } }
      for (let i = 0; i < 4; i++) if (c.alive[i]) c.score[i] = 50 + c.hp[i] * 10 + c.hits[i] * 3;
      const left = [0, 1, 2, 3].filter((k) => c.alive[k]); if (left.length <= 1 || c.t >= 45) c.done = true; };
    c.bot = (i, t, r2) => { if (!c.alive[i]) return {}; c._b = c._b || [1.2 + r2(), 1.6 + r2(), 2 + r2(), 2.4 + r2()]; c._g = c._g || [0, 0, 0, 0]; const inc = [0, 1, 2, 3].some((k) => k !== i && c.alive[k] && c.sw[k] > 0 && c.tg[k] === i);
      if (inc && c._g[i] <= t) { c._g[i] = t + .5; c._gs = c._gs || {}; c._gs[i] = r2() < .6 + i * .05; } if (inc && c._gs && c._gs[i]) return { h: true };
      if (c._b[i] <= t) { c._b[i] = t + 1.5 + r2() * 1.4 - i * .1; return { a: true, n: 1, x: r2() < .5 ? -1 : 1 }; } return {}; };
    return c; },
  build(S, core, COL) { const v = { p: [], pw: [], rg: [], fl: [0, 0, 0, 0] }; S.box(11, .4, 11, 0x5a3a86, 0, -.4, 0); { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) { x.fillStyle = (a + b) % 2 ? '#ffd9ec' : '#fff3fa'; x.fillRect(a * 64, b * 64, 64, 64); x.fillStyle = '#ff9ac8'; x.fillRect(a * 64 + 30, b * 64 + 30, 4, 4); } x.strokeStyle = '#ff7ab8'; x.lineWidth = 14; x.strokeRect(7, 7, 498, 498); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; S.box(9, .3, 9, 0xffffff, 0, -.15, 0).material = new THREE.MeshStandardMaterial({ map: t, roughness: 1 }); }
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + Math.PI / 4; let g = S.model('player-pillar', 2.2); if (g) { S.box(1.9, .25, 1.9, COL[i], 0, .05, 0, g); g.traverse((o) => { if (o.isMesh && o.geometry.type !== 'BoxGeometry') { o.material = o.material.clone(); o.material.color.set(COL[i]).lerp(new THREE.Color(0xffffff), .35); } }); } else { g = new THREE.Group(); S.box(1.5, 1.7, 1.5, COL[i], 0, .9, 0, g); S.root.add(g); } g.position.set(Math.cos(a) * 3.6, 0, Math.sin(a) * 3.6); g.rotation.y = Math.atan2(-g.position.x, -g.position.z); S.root.add(g); v.p.push(g);
      let pw = S.modelLen('pillow', 2.1); if (!pw) pw = S.box(1.8, .6, 1.1, 0xffffff, 0, 0, 0); pw.position.set(g.position.x, 1.8, g.position.z); v.pw.push(pw);
      const pips = []; for (let k = 0; k < 5; k++) pips.push(S.box(.5, .5, .16, 0xff3a5a, g.position.x + (k - 2) * .62, 3.0, g.position.z)); v.pips = v.pips || []; v.pips.push(pips);
      const sh = new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 12), new THREE.MeshBasicMaterial({ color: 0x66ffcc, transparent: true, opacity: .0 })); sh.position.set(g.position.x, 1.3, g.position.z); S.root.add(sh); v.sh = v.sh || []; v.sh.push(sh);
      const m = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.65, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .4, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.set(g.position.x, .12, g.position.z); S.root.add(m); v.rg.push(m); } return v; },
  update(S, core, v, dt = .016) { v.fly = v.fly || [0, 0, 0, 0];
    for (let i = 0; i < 4; i++) { const g = v.p[i], pw = v.pw[i], rg = v.rg[i];
      if (!core.alive[i] && v.fly[i] > 0) { v.fly[i] -= dt; g.visible = true; g.position.y += dt * 9; g.rotation.z += dt * 14; g.scale.setScalar(Math.max(.2, v.fly[i])); pw.visible = false; rg.visible = false; continue; }
      g.visible = !!core.alive[i]; pw.visible = !!core.alive[i]; rg.visible = !!core.alive[i]; if (core.alive[i]) { g.scale.setScalar(1); g.rotation.z = core.stun[i] > 0 ? Math.sin(S.t * 40) * .15 : 0; g.position.y = 0; }
      const home = [g.position.x * .68, 1.3, g.position.z * .68]; let k = 0; if (core.sw[i] > 0 && core.tg[i] >= 0) k = Math.sin((1 - core.sw[i] / .28) * Math.PI); const t = v.p[Math.max(0, core.tg[i])].position;
      pw.position.set(home[0] + (t.x - home[0]) * .8 * k, home[1] + Math.sin(S.t * 3 + i) * .08 + k * .4, home[2] + (t.z - home[2]) * .8 * k); if (k > .05 && Math.random() < .8) S.burst(pw.position.x, pw.position.y, pw.position.z, 0xffffff, 2, 1.2); pw.rotation.set(0, 0, k * 1.2 * (t.x < home[0] ? 1 : -1)); pw.scale.setScalar(1 + k * .4);
      rg.material.color.set(core.grd[i] ? 0x3ddc84 : core.sw[i] > 0 ? 0xffd23a : 0xffffff); rg.material.opacity = core.grd[i] ? .95 : .4; rg.scale.setScalar(.6 + core.sta[i] * .4);
      v.pips[i].forEach((m, k) => { m.visible = !!core.alive[i] && k < core.hp[i]; m.scale.setScalar(1 + Math.sin(S.t * 8 + k) * .08); });
      v.fl[i] = Math.max(0, v.fl[i] - dt * 3); v.sh[i].material.opacity = (core.grd[i] ? .28 : 0) + v.fl[i] * .5; v.sh[i].material.color.set(v.fl[i] > 0 ? 0xffffff : 0x66ffcc); v.sh[i].visible = !!core.alive[i]; }
    for (const [k, i] of core.ev.splice(0)) { const p = v.p[i].position; if (k === 'boom') { v.fly[i] = 1; S.punch(1.5); S.shake = 1.4; S.burst(p.x, 1.4, p.z, 0xffffff, 40, 9); } else if (k === 'hit') { v.fl[i] = 1; S.burst(p.x, 1.8, p.z, 0xffffff, 30, 8); S.burst(p.x, 2.2, p.z, 0xffd23a, 12, 6); S.shake = .8; S.punch(.8); } else if (k === 'good') { v.fl[i] = 1; S.burst(p.x, 1.6, p.z, 0x66ffcc, 20, 7); S.punch(.8); } } }
};
