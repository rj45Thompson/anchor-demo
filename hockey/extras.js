// Things the picture adds so a crowd stays readable and big moments feel big: outline of the man with the puck, players in front of the puck turn to glass,
// the puck's tail, helmets and sticks on the ice, the slow replay from behind the net, the cup. It only reads the match.
import * as THREE from 'three';
import { RINK } from './rules.js';
const TAIL = 14, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const KEEP = 150;                                    // steps of match kept for the replay

export class Extras {
  constructor(view) {
    this.v = view; this.ghost = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.34, depthWrite: false });
    this.line = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide }); this.line.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += normal * 0.075;'); };
    this.film = []; this.tail = []; this.rep = null; this.V = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  }
  /** new meshes for a newly dressed rink */
  dress(world, cast) {
    this.world = world; this.cast = cast; this.film.length = 0; this.rep = null; this.junk = [];
    this.out = new THREE.Mesh(new THREE.BufferGeometry(), this.line); this.out.visible = false; world.add(this.out);
    this.xray = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.26, 8), new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.95, depthWrite: false, depthFunc: THREE.GreaterDepth })); this.xray.renderOrder = 9; world.add(this.xray);
    const g = this.tg = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TAIL * 6), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TAIL * 8), 4)); const ix = []; for (let i = 0; i + 1 < TAIL; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix);
    this.tm = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })); this.tm.frustumCulled = false; this.tm.renderOrder = 2; world.add(this.tm); this.tail = [];
    for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(new THREE.BufferGeometry(), this.v.mat); m.visible = false; m.castShadow = true; world.add(m); this.junk.push({ m, life: 0 }); } this.ji = 0;
    this.cup = new THREE.Mesh(cast.cup(), this.v.mat); this.cup.visible = false; this.cup.castShadow = true; world.add(this.cup); this.lift = false;
  }
  /** a helmet or a stick starts to fly */
  toss(geo, s, up, i, lying) { const j = this.junk[this.ji = (this.ji + 1) % this.junk.length], a = Math.random() * 6.28; Object.assign(j, { x: s.x, y: up, z: s.z, vx: s.vx * 0.6 + Math.cos(a) * 2.5, vy: 5 + Math.random() * 2.5, vz: s.vz * 0.6 + Math.sin(a) * 2.5, r: a, spin: 7 + Math.random() * 7, tip: lying ? 0 : Math.random() * 3, life: 2.4, who: i, flat: lying }); j.m.geometry = geo; j.m.visible = true; }
  hit(s) { this.toss(this.cast.helmet(s.team, s.type), s, 2.3, s.i, false); this.toss(this.cast.stick(s.team), s, 1.3, s.i, true); }
  /** the match as it was, step by step; the replay is played from this */
  record(m) {
    const q = (o, k) => { const r = {}; for (const n of k) r[n] = o[n]; return r; }; this.film.push({ s: m.s.map((s) => q(s, ['i', 'team', 'role', 'type', 'x', 'z', 'vx', 'vz', 'dir', 'st', 't', 'charge', 'box', 'bare', 'one'])), g: m.g.map((g) => q(g, ['team', 'x', 'z', 'vz', 'save', 'fool', 'how'])), p: q(m.p, ['x', 'y', 'z', 'vx', 'vz', 'own', 'gk', 'shot', 'power']), k: m.ev.filter((e) => e.k === 'goal' || e.k === 'shot' || e.k === 'post').map((e) => ({ ...e })) }); if (this.film.length > KEEP) this.film.shift();
  }
  startReplay(m) {
    const F = this.film, goal = F.findLastIndex((f) => f.k.some((e) => e.k === 'goal')); if (goal < 30) return false; let shot = goal; while (shot > 0 && !F[shot].k.some((e) => e.k === 'shot')) shot--; const from = clamp(shot - 34, Math.max(0, goal - 105), goal - 40);
    this.rep = { at: from, goal, end: Math.min(F.length - 1, goal + 24), sd: Math.sign(F[goal].p.x) || 1, side: F[goal].p.z > 0 ? -1 : 1, m, fov: this.v.cam.fov, done: 0 }; for (const f of this.v.men) f.glass = 0; this.v.arena.face(null); this.v.cam.near = 0.2; return true;
  }
  /** one picture of the replay; false when it is over */
  replay(dt) {
    const R = this.rep, F = this.film; if (!R) return false; const left = R.goal - R.at; R.at += dt * 60 * (left > 26 ? 0.8 : left > -3 ? 0.32 : 0.55); if (R.at >= R.end) { this.stopReplay(); return false; }
    const i = Math.floor(R.at), a = R.at - i, A = F[i], B = F[Math.min(F.length - 1, i + 1)], mix = (o, b) => { const far = Math.hypot(b.x - o.x, b.z - o.z) > 1.4; return { ...b, _x: far ? b.x : o.x, _z: far ? b.z : o.z, _y: far ? b.y : o.y }; };
    if (i !== R.done) { R.done = i; if (F[i].k.some((e) => e.k === 'goal')) { R.hit = true; this.v.kick(0.35); } }
    this.v.draw({ ...R.m, phase: 'play', so: null, brawl: null, battle: null, seats: [], t: 9, ev: [], s: A.s.map((s, k) => mix(s, B.s[k])), g: A.g.map((g, k) => mix(g, B.g[k])), p: mix(A.p, B.p) }, a, dt * 0.5, { replay: R }); return true;
  }
  stopReplay() { const R = this.rep; if (!R) return; this.rep = null; this.v.cam.fov = R.fov; this.v.cam.near = 10; this.v.size(); this.v.snap = true; }
  replayCamera(p, dt) {
    const R = this.rep, c = this.v.cam, tall = this.v.tall, fov = tall ? 74 : 52; if (c.fov !== fov) { c.fov = fov; c.updateProjectionMatrix(); } const x = R.sd * (RINK.goalX + 3.9), tz = clamp(p.z * 0.45, -4, 4); R.lz = R.lz === undefined ? tz : R.lz + (tz - R.lz) * Math.min(1, dt * 5);
    c.position.set(x, tall ? 5 : 4.3, R.side * 2.6); c.lookAt(R.sd * (RINK.goalX - 5), 0.2, R.lz * 0.6); this.v.sun.position.set(R.sd * 14 - 12, 30, 12); this.v.sun.target.position.set(R.sd * 14, 0, 0);
  }
  /** who holds the cup: the winner nearest the middle, picked once */
  captain(m) { if (this.capM !== m) { this.capM = m; this.cap = -1; } if (this.cap < 0 && m.t > 1) this.cap = m.s.filter((s) => s.team === m.winner).sort((a, b) => Math.hypot(a.x, a.z - 1.5) - Math.hypot(b.x, b.z - 1.5))[0].i; return this.cap; }
  /** after people and puck stand where they are and the camera is set */
  draw(m, dt, opt) {
    const v = this.v, p = m.p, own = p.own >= 0 ? m.s[p.own] : null, pp = v.puck.position, show = v.puck.visible;
    // outline
    this.out.visible = !!own && m.phase !== 'break' && m.phase !== 'over' && own.st !== 'down'; if (this.out.visible) { const f = v.men[own.i]; this.out.geometry = f.b.geometry; this.out.position.set(f.g.position.x, f.b.position.y, f.g.position.z); this.out.rotation.set(f.b.rotation.x, f.g.rotation.y, 0, 'YXZ'); const q = opt.replay ? -1 : m.seats.findIndex((o) => o.c === own.i); this.line.color.setHex(q >= 0 && !opt.attract ? v.seatCol[q] : 0xffffff); }
    this.xray.visible = show && !opt.replay; this.xray.position.set(pp.x, pp.y + 0.12, pp.z); { const d = this.V[0].copy(v.cam.position).sub(this.xray.position).normalize(); this.xray.position.addScaledVector(d, 1); }
    // glass players
    const [P, A, B] = this.V, c = v.cam; c.updateMatrixWorld(); const asp = c.aspect; P.set(pp.x, pp.y + 0.1, pp.z); const dp = P.distanceTo(c.position); P.project(c);
    for (const s of m.s) { const f = v.men[s.i]; let on = false; if (show && !opt.replay && s !== own && f.g.visible && !m.seats.some((q) => q.c === s.i)) { A.set(f.g.position.x, 0.1, f.g.position.z); if (A.distanceTo(c.position) < dp - 0.2) { B.set(A.x, 2.9, A.z); A.project(c); B.project(c); const w = Math.abs(B.y - A.y) * 0.3; on = Math.abs(P.x - (A.x + B.x) / 2) * asp < w + 0.02 && P.y > A.y - 0.02 && P.y < B.y + 0.03; } } f.glass = on ? 0.16 : (f.glass || 0) - dt; const mt = f.glass > 0 ? this.ghost : v.mat; if (f.b.material !== mt) { f.b.material = mt; f.b.renderOrder = mt === v.mat ? 0 : 3; } }
    // the tail: pale for a pass, blue for a wrist shot, fire for a slap shot
    const T = this.tail, sp = Math.hypot(p.vx, p.vz), loose = show && p.own < 0 && sp > 5, last = T[0]; if (!last || Math.hypot(last.x - pp.x, last.z - pp.z) > 6) T.length = 0; if (dt > 0) { T.unshift({ x: pp.x, y: pp.y + 0.1, z: pp.z, on: loose ? 1 : 0 }); if (T.length > TAIL) T.pop(); }
    const pa = this.tg.attributes.position.array, ca = this.tg.attributes.color.array, hot = p.shot && (p.power || 0) >= 0.5, C = hot ? [1, 0.45, 0.08] : p.shot ? [0.1, 0.62, 1] : [0.25, 0.42, 0.75];
    for (let i = 0; i < TAIL; i++) { const a = T[Math.min(i, T.length - 1)] || { x: 0, y: -5, z: 0, on: 0 }, b = T[Math.min(i + 1, T.length - 1)] || a, l = Math.hypot(a.x - b.x, a.z - b.z) || 1, k = 1 - i / TAIL, w = (hot ? 0.42 : 0.28) * k, nx = -(a.z - b.z) / l * w, nz = (a.x - b.x) / l * w; pa.set([a.x + nx, a.y, a.z + nz, a.x - nx, a.y, a.z - nz], i * 6); const al = a.on * k * (p.shot ? 0.85 : 0.5); ca.set([...C, al, ...C, al], i * 8); } this.tg.attributes.position.needsUpdate = this.tg.attributes.color.needsUpdate = true; this.tm.visible = T.some((q) => q.on);
    // helmets and sticks
    for (const j of this.junk) { if (j.life <= 0) { j.m.visible = false; continue; } const s = m.s[j.who], lying = s && (s.st === 'down' || s.st === 'up'); j.life = lying && !opt.replay ? Math.max(j.life - dt, 0.3) : Math.min(j.life, 0.3) - dt; j.vy -= 15 * dt; j.x += j.vx * dt; j.y += j.vy * dt; j.z += j.vz * dt; const fl = j.flat ? 0.02 : 0.02; if (j.y < fl) { j.y = fl; if (j.vy < -2) { j.vy *= -0.38; if (!opt.attract && v.onClatter) v.onClatter(); } else { j.vy = 0; } j.vx *= 0.93; j.vz *= 0.93; j.spin *= 0.9; } if (Math.abs(j.z) > RINK.W - 0.6) { j.z = Math.sign(j.z) * (RINK.W - 0.6); j.vz *= -0.5; } if (Math.abs(j.x) > RINK.L - 0.8) { j.x = Math.sign(j.x) * (RINK.L - 0.8); j.vx *= -0.5; } j.r += j.spin * dt; const air = Math.min(1, j.y * 1.4); j.m.position.set(j.x, j.y, j.z); j.m.rotation.set(j.flat ? 0 : air * j.r * 0.8, j.r, j.flat ? air * Math.sin(j.r * 2) * 0.8 : 0); j.m.scale.setScalar(clamp(j.life / 0.25, 0.01, 1)); j.m.visible = true; }
    // the cup
    this.cup.visible = this.lift && m.phase === 'over' && m.t > 1.5; if (this.cup.visible) { const w = m.s[this.captain(m)], f = v.men[w.i]; this.cup.position.set(f.g.position.x, [3.5, 3.4, 3.2][w.type] + f.b.position.y + Math.abs(Math.sin(v.t * 5)) * 0.25, f.g.position.z); this.cup.rotation.y = v.t * 1.4; this.cup.scale.setScalar(1.15); if (Math.random() < dt * 12) v.bit(this.cup.position.x + (Math.random() - 0.5) * 1.6, this.cup.position.y + Math.random() * 1.6, this.cup.position.z + 0.6, 0, 1, 0, 0.13, 0xffffff, 0.35, 0, 9); }
  }
}
