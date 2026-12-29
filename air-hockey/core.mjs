// Air Hockey 4 - pure rules core. ES module, no DOM, no deps, seeded + deterministic.
//   const S = createMatch({ seats, seed, matchIndex, rules });
//   step(S, inputs, dt)   // inputs[seat] = { x, y, pick? } world target point, or null -> built-in bot/sim-human for that seat
//   isOver(S), result(S)
// INPUT ADAPTERS: every device just supplies a TARGET POINT (world units, table 0..100) per seat per step:
//   touch pad -> touchTarget(seat, nx, ny)   (nx,ny 0..1 over the player's own band, nx across, ny away from own wall)
//   camera    -> cameraTarget(seat, hx, hy)  (same 0..1 hand position; the seat gets the magnetic paddle)
//   keyboard / gamepad -> stickTarget(S, seat, ax, ay, dt)  (axes -1..1 move the previous target; keyboard sends -1/0/1)
// `pick` on an input = the seat the player wants the next FREEZE to hit (else auto-pick leader / nearest rival).
export const RULES = {
  T: 100, goalW: 52, zone: 28, puckR: 2.5, padR: 6, padMax: 120,
  lives: 4, eWall: 0.93, ePad: 0.95, fric: 0.9985, maxSpeed: 120, minSpeed: 34,
  serveSpeed: 45, serveDelay: 0.9, reserveAfter: 5, cap: 130, otStart: 60, otRamp: 0.8,
  puInterval: 7, puLife: 12, puR: 4, puRange: 24,
  bigMul: 1.5, bigT: 8, shieldT: 5, magnetT: 6, magnetR: 22, magnetA: 150, freezeT: 3, freezeMul: 0.35,
  multiN: 2, multiT: 9, puOn: 1, bumper: 13, serveLeader: 0.75, duelPucks: 2, goalMax: 80, dyn: 0.5, assistMul: 1.25,
  lockGoals: 10, rb: 0.25, rbMin: 0.35, lastStand: 1.15, camHz: 15, camJit: 1.5, camLoss: 0.03,
  latLead: 1.5, magR: 28, magPull: 0.95,         // magnetic paddle (camera seats): target within magR of a puck is pulled toward it, 0..magPull of the gap
  ghostSpd: 30, ghostR: 4.5, ghostE: 0.6, // ghost bumper (eliminated player)
};
export const DT = 1 / 60;
export const PU_TYPES = ['multi', 'shield', 'freeze', 'big', 'magnet', 'heart', 'star'];
export const SKILL = [
  { think: 0.118, err: 4.45, spd: 73, aim: 1, depth: 10, lapse: 0.108 },
  { think: 0.10, err: 5.0, spd: 74, aim: 1, depth: 9, lapse: 0.12 },
  { think: 0.08, err: 4.5, spd: 80, aim: 2, depth: 8, lapse: 0.10 },
  { think: 0.053, err: 3.3, spd: 99, aim: 3, depth: 7, lapse: 0.09 },
];
export function mulberry32(a) {
  return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// side s: 0 bottom,1 right,2 top,3 left. local (u lateral 0..T, v depth from own wall)
export const toWorld = (s, u, v, T = 100) => s === 0 ? [u, v] : s === 1 ? [T - v, u] : s === 2 ? [T - u, T - v] : [v, T - u];
export const toLocal = (s, x, y, T = 100) => s === 0 ? [x, y] : s === 1 ? [y, T - x] : s === 2 ? [T - x, T - y] : [T - y, x];
const NORM = [[0, 1], [-1, 0], [0, -1], [1, 0]];
const depthOf = (s, x, y, T) => s === 0 ? y : s === 1 ? T - x : s === 2 ? T - y : x;
const latOf = (s, x, y, T) => toLocal(s, x, y, T)[0];
// ---- input adapters (all return a world target point) ----
export const touchTarget = (s, nx, ny, R = RULES) => { const [x, y] = toWorld(s, R.bumper * 0.6 + nx * (R.T - R.bumper * 1.2), ny * R.zone, R.T); return { x, y }; };
export const cameraTarget = touchTarget;
export function stickTarget(S, s, ax, ay, dt, speed = 90) {
  const R = S.R, p = S.pads[s]; const [u, v] = S.inputLocal[s] || [p.u, p.v];
  const lo = p.r + R.bumper * 0.6, nu = Math.min(R.T - lo, Math.max(lo, u + ax * speed * dt)), nv = Math.min(R.zone, Math.max(p.r, v + ay * speed * dt)); S.inputLocal[s] = [nu, nv];
  const [x, y] = toWorld(s, nu, nv, R.T); return { x, y };
}

export function createMatch({ seats, seed = 1, matchIndex, rules = RULES } = {}) {
  const R = rules, rng = mulberry32(seed);
  const gauss = () => Math.sqrt(-2 * Math.log(rng() + 1e-12)) * Math.cos(6.2831853 * rng());
  const T = R.T, C = T / 2;
  const S = { R, seats, t: 0, acc: 0, done: false, goals: 0, serveN: 0, items: [], pucks: [], inputLocal: [null, null, null, null],
    lives: [R.lives, R.lives, R.lives, R.lives], alive: [true, true, true, true], points: [0, 0, 0, 0], elimT: [-1, -1, -1, -1], order: [],
    firstPU: {}, snaps: [], touches: [0, 0, 0, 0], ownGoals: [0, 0, 0, 0], ghostTouches: 0, picks: [-1, -1, -1, -1], freezeHits: [0, 0, 0, 0],
    maxNoTouch: 0, serveAt: 0.5, lastTouch: 0, puTimer: R.puInterval, nextSnap: 0, half: R.goalW / 2 };
  // seats[s].off = nobody sits there (no human, CPU turned off): the side is a solid wall (closed goal, no paddle) and the seat never counts as alive
  S.off = [0, 1, 2, 3].map((s) => !!(seats[s] && seats[s].off)); S.off.forEach((o, s) => { if (o) { S.alive[s] = false; S.lives[s] = 0; } });
  // rotation: per-match offset (matchIndex if given, else seeded), advanced every serve. Rotates serve order, think stagger, processing order.
  S.rot = (matchIndex !== undefined ? matchIndex : Math.floor(rng() * 4)) % 4;
  const ord = () => [0, 1, 2, 3].map(i => (i + S.rot + S.serveN) % 4);
  const { lives, alive, points, elimT, order } = S;
  S.pads = seats.map((st, s) => {
    const r = R.padR * (st.assist ? R.assistMul : 1);
    const [x, y] = toWorld(s, C, r + 6, T);
    return { s, u: C, v: r + 6, x, y, vx: 0, vy: 0, r0: r, r, tu: C, tv: r + 6, nextThink: 0, mag: st.magnet !== undefined ? !!st.magnet : !!st.cam,
      big: 0, shield: 0, magnet: 0, frozen: 0, buf: [], camT: 0, camU: C, camV: r + 6, lossT: 0 };
  });
  ord().forEach((s, i) => { S.pads[s].nextThink = i * 0.025 + rng() * 0.02; }); // spawn/think stagger follows the rotated order
  const pads = S.pads;
  const newPuck = (x, y, vx, vy, extra) => ({ x, y, vx, vy, last: -1, extra, ttl: extra ? R.multiT : 1e9 });
  const aliveList = () => ord().filter(i => alive[i]);
  S.aliveList = aliveList;
  const gHalf = s => { const mx = Math.max(...lives); return S.half * Math.max(R.rbMin, 1 - R.rb * (mx - lives[s])); }; // rubber band
  S.goalHalf = gHalf;
  function serve() {
    const al = aliveList(); let s = al[Math.floor(rng() * al.length)];
    if (rng() < R.serveLeader) { const mx = Math.max(...al.map(i => lives[i])); const ld = al.filter(i => lives[i] === mx); s = ld[Math.floor(rng() * ld.length)]; }
    const n = NORM[s]; const a = (rng() - 0.5) * 0.9, dx = -n[0], dy = -n[1], c = Math.cos(a), sn = Math.sin(a);
    S.pucks.push(newPuck(C, C, (dx * c - dy * sn) * R.serveSpeed, (dx * sn + dy * c) * R.serveSpeed, false));
    S.lastTouch = S.t; S.serveN++; // next serve starts the order one step further round
  }
  function concede(p, s) {
    S.goals++; const scorer = p.last;
    if (scorer === s) S.ownGoals[s]++;
    else if (scorer >= 0 && alive[scorer]) points[scorer]++; // ghosts never score (p.last is never set by a ghost anyway)
    const drop = () => { if (!p.extra) { S.pucks = []; S.serveAt = S.t + R.serveDelay; } else S.pucks.splice(S.pucks.indexOf(p), 1); };
    if (lives[s] === 1 && S.goals < R.lockGoals && aliveList().length > 2) { pads[s].shield = 3; if (!p.extra) { S.pucks = []; S.serveAt = S.t + R.serveDelay + 0.5; } else S.pucks.splice(S.pucks.indexOf(p), 1); return; } // mercy
    lives[s]--; // a goal costs a life; an OWN goal costs one too (and scores nothing)
    if (lives[s] <= 0) { alive[s] = false; elimT[s] = S.t; order.push(s); const pd = pads[s]; pd.big = pd.shield = pd.magnet = pd.frozen = 0; pd.r0 = R.ghostR; pd.r = R.ghostR; } // becomes a ghost bumper
    drop();
  }
  const predict = (s, p, lineV) => {
    const [u, v] = toLocal(s, p.x, p.y, T); const n = NORM[s];
    const vu = s === 0 ? p.vx : s === 1 ? p.vy : s === 2 ? -p.vx : -p.vy, vv = p.vx * n[0] + p.vy * n[1];
    if (vv >= -4) return null;
    const tt = (v - lineV) / -vv; if (tt < 0 || tt > 4) return null;
    const lo = R.puckR, hi = T - R.puckR, w = hi - lo; let x = u + vu * tt - lo;
    x = ((x % (2 * w)) + 2 * w) % (2 * w); if (x > w) x = 2 * w - x;
    return { u: x + lo, tt };
  };
  function think(pad, st) { // bot brain: returns local target [u,v]
    const k = SKILL[st.skill], s = pad.s;
    let best = null, bt = 1e9, near = null, nd = 1e9;
    const lead = st.cam ? 0.11 : (st.lat || 0) / 1000 * R.latLead;
    for (const p0 of S.pucks) {
      const p = lead ? { x: p0.x + p0.vx * lead, y: p0.y + p0.vy * lead, vx: p0.vx, vy: p0.vy } : p0;
      const pr = predict(s, p, pad.r + k.depth);
      if (pr && pr.tt < bt) { bt = pr.tt; best = pr; }
      const [pu, pv] = toLocal(s, p.x, p.y, T);
      if (pv < nd) { nd = pv; near = { p, pu, pv }; }
    }
    let tu, tv = pad.r + k.depth;
    if (near && near.pv < R.zone + 2 && k.aim > 0 && (!best || bt > 0.25 || near.pv < pad.v + 14)) {
      const al = aliveList().filter(i => i !== s);
      let tgt = al.length ? al[Math.floor(rng() * al.length)] : (s + 2) % 4;
      if (k.aim >= 2 && al.length) tgt = al.reduce((a, b) => (lives[b] > lives[a] ? b : a), al[0]);
      let off = 0;
      if (k.aim >= 3) { const dl = latOf(tgt, pads[tgt].x, pads[tgt].y, T); off = (dl > C ? -1 : 1) * (S.half - 5); }
      const [ax, ay] = toWorld(tgt, C + off, 0, T);
      const p = near.p; let dx = ax - p.x, dy = ay - p.y; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
      if (near.pv < pad.r * 2 + R.puckR + 1) { const sg = near.pu >= C ? 1 : -1, a0 = toWorld(s, 0, 0, T), a1 = toWorld(s, sg * 0.8, 0.6, T); dx = a1[0] - a0[0]; dy = a1[1] - a0[1]; }
      const bx = p.x - dx * (pad.r + R.puckR + 2), by = p.y - dy * (pad.r + R.puckR + 2);
      const [bu, bv] = toLocal(s, bx, by, T); const d2 = Math.hypot(pad.u - bu, pad.v - bv);
      const behind = (pad.x - p.x) * dx + (pad.y - p.y) * dy < -1;
      if (behind || d2 < 6) { const [su, sv] = toLocal(s, p.x + dx * 8, p.y + dy * 8, T); tu = su; tv = sv; } else { tu = bu; tv = bv; }
      tu += gauss() * k.err * 0.4; return [tu, tv];
    }
    if (best) { tu = best.u + gauss() * k.err; tv = pad.r + k.depth; if (k.aim === 0 && near && near.pv < pad.v + 12) tv = near.pv + 6; return [tu, tv]; }
    if (near) tu = C + (near.pu - C) * (st.skill === 0 ? 0.9 : 0.45) + gauss() * k.err; else tu = C;
    if (st.skill === 0 && near && near.pv < R.zone) tv = near.pv + 4;
    return [tu, tv];
  }
  function inputFilter(pad, st, raw) {
    if (st.lat) { pad.buf.push(raw); const n = Math.round(st.lat / 1000 / DT); return pad.buf.length > n ? pad.buf.shift() : pad.buf[0]; }
    return raw;
  }
  function freezeTarget(h) { // human pick if valid, else bots: leader (skill>=2) or nearest rival (skill 0-1)
    const al = aliveList().filter(i => i !== h); if (!al.length) return -1;
    const pk = S.picks[h]; if (pk >= 0 && al.includes(pk)) return pk;
    if (SKILL[seats[h].cam ? 2 : seats[h].skill].aim >= 2) return al.reduce((a, b) => (lives[b] > lives[a] ? b : a), al[0]);
    return al.reduce((a, b) => (Math.hypot(pads[b].x - pads[h].x, pads[b].y - pads[h].y) < Math.hypot(pads[a].x - pads[h].x, pads[a].y - pads[h].y) ? b : a), al[0]);
  }
  function tick(inputs) {
    const t0 = S.t;
    if (t0 >= S.nextSnap) { S.snaps.push(lives.slice()); S.nextSnap += 1; }
    if (aliveList().length <= 1 || t0 >= R.cap) { S.done = true; return; }
    const t = S.t += DT; S.half = Math.min(R.goalMax, R.goalW * (1 + R.dyn * order.length)) / 2;
    if (!S.pucks.length && t >= S.serveAt) serve();
    if (S.pucks.length && S.pucks.length < R.duelPucks && aliveList().length <= 2 && t > S.serveAt + 1) {
      const a = rng() * 6.283; const q = newPuck(C, C, Math.cos(a) * 34, Math.sin(a) * 34, true); q.ttl = 1e9; S.pucks.push(q); }
    const O = ord();
    for (const s of O) {
      if (S.off[s]) continue;
      const pad = pads[s], st = seats[s], ghost = !alive[s], inp = inputs && inputs[s];
      if (inp && inp.pick !== undefined) S.picks[s] = inp.pick;
      if (pad.big > 0) pad.big -= DT; if (pad.shield > 0) pad.shield -= DT; if (pad.magnet > 0) pad.magnet -= DT; if (pad.frozen > 0) pad.frozen -= DT;
      pad.r = pad.r0 * (pad.big > 0 ? R.bigMul : 1) * (alive[s] && lives[s] === 1 ? R.lastStand : 1);
      const bst = ghost ? { skill: 1 } : st.cam ? { skill: 2, cam: true } : st;
      const k = SKILL[ghost ? 1 : st.cam ? 2 : st.skill], mulSpd = pad.frozen > 0 ? R.freezeMul : 1;
      let tu, tv;
      if (inp) { [tu, tv] = toLocal(s, inp.x, inp.y, T); }
      else {
        if (t >= pad.nextThink) { pad.nextThink = t + k.think; if (rng() >= k.lapse) { const [a, b] = think(pad, bst); pad.tu = a; pad.tv = b; } }
        tu = pad.tu; tv = pad.tv;
        if (st.cam && !ghost) {
          pad.camT -= DT; if (pad.lossT > 0) pad.lossT -= DT; else if (rng() < R.camLoss * DT) pad.lossT = 1;
          if (pad.camT <= 0) { pad.camT = 1 / R.camHz; pad.camU = tu + gauss() * R.camJit; pad.camV = tv + gauss() * R.camJit; }
          tu = pad.camU; tv = pad.camV; if (pad.lossT > 0) { tu = C + (tu - C) * 0.2; tv = pad.r + 8; }
          [tu, tv] = inputFilter(pad, { lat: 110 }, [tu, tv]);
        } else if (!ghost) [tu, tv] = inputFilter(pad, st, [tu, tv]);
      }
      if (pad.mag && !ghost) { // MAGNETIC PADDLE: the target is gently pulled toward a puck within magR of it
        let bd = R.magR, bp = null;
        for (const p of S.pucks) { const [pu, pv] = toLocal(s, p.x, p.y, T); const d = Math.hypot(pu - tu, pv - tv); if (d < bd) { bd = d; bp = [pu, pv]; } }
        if (bp) { const w = R.magPull * (1 - bd / R.magR); tu += (bp[0] - tu) * w; tv += (bp[1] - tv) * w; }
      }
      tu = Math.min(T - pad.r - R.bumper * 0.6, Math.max(pad.r + R.bumper * 0.6, tu)); tv = Math.min(R.zone, Math.max(pad.r, tv));
      const maxS = Math.min(ghost ? R.ghostSpd : (inp ? R.padMax : k.spd), R.padMax) * mulSpd * DT; let du = tu - pad.u, dv = tv - pad.v; const dl = Math.hypot(du, dv);
      if (dl > maxS) { du *= maxS / dl; dv *= maxS / dl; }
      pad.u += du; pad.v += dv; const [nx, ny] = toWorld(s, pad.u, pad.v, T);
      pad.vx = (nx - pad.x) / DT; pad.vy = (ny - pad.y) / DT; pad.x = nx; pad.y = ny;
    }
    /* paddles of living seats never overlap: split the overlap, clamp each back into its own zone (nobody leaves its goal wall); leftovers go to whichever paddle can still move */
    for (let it = 0; it < 4; it++) { let any = false;
      for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) {
        if (S.off[a] || S.off[b] || !alive[a] || !alive[b]) continue;
        const A = pads[a], B = pads[b]; let dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1e-6; const ov = A.r + B.r + 0.05 - d; if (ov <= 0) continue;
        any = true; dx /= d; dy /= d;
        const ha = inputs && inputs[a] ? 1 : 0, hb = inputs && inputs[b] ? 1 : 0, wa = ha === hb ? 0.5 : ha ? 0 : 1; /* a hand-held paddle is never shoved by a bot */
        for (const [P, sg] of [[A, -wa], [B, 1 - wa]]) {
          const [u, v] = toLocal(P.s, P.x + dx * ov * sg, P.y + dy * ov * sg, T);
          P.u = Math.min(T - P.r - R.bumper * 0.6, Math.max(P.r + R.bumper * 0.6, u)); P.v = Math.min(R.zone, Math.max(P.r, v));
          const [wx, wy] = toWorld(P.s, P.u, P.v, T); P.x = wx; P.y = wy; }
      }
      if (!any) break; }
    S.puTimer -= DT;
    if (R.puOn && S.puTimer <= 0 && S.items.length === 0) {
      const a = rng() * 6.283, d = Math.sqrt(rng()) * R.puRange;
      S.items.push({ x: C + Math.cos(a) * d, y: C + Math.sin(a) * d, type: PU_TYPES[Math.floor(rng() * PU_TYPES.length)], ttl: R.puLife }); S.puTimer = R.puInterval;
    }
    for (const it of S.items) it.ttl -= DT;
    S.items = S.items.filter(i => i.ttl > 0);
    for (const p of S.pucks.slice()) {
      if (p.extra) { p.ttl -= DT; if (p.ttl <= 0) { S.pucks.splice(S.pucks.indexOf(p), 1); continue; } }
      for (const pad of pads) if (alive[pad.s] && pad.magnet > 0) { const dx = pad.x - p.x, dy = pad.y - p.y, d = Math.hypot(dx, dy);
        if (d < R.magnetR && d > 1) { p.vx += dx / d * R.magnetA * DT; p.vy += dy / d * R.magnetA * DT; } }
      p.x += p.vx * DT; p.y += p.vy * DT; p.vx *= R.fric; p.vy *= R.fric;
      let sp = Math.hypot(p.vx, p.vy);
      const floor = R.minSpeed + (t > R.otStart ? (t - R.otStart) * R.otRamp : 0);
      if (sp < floor) { if (sp < 1e-3) { p.vx = floor; p.vy = 0; } else { p.vx *= floor / sp; p.vy *= floor / sp; } sp = floor; }
      if (sp > R.maxSpeed) { p.vx *= R.maxSpeed / sp; p.vy *= R.maxSpeed / sp; }
      if (R.__probe) R.__probe(p, T);
      let scored = -1;
      for (let s = 0; s < 4; s++) {
        const d = depthOf(s, p.x, p.y, T), n = NORM[s];
        if (d < R.puckR) {
          const vn = p.vx * n[0] + p.vy * n[1]; const l = latOf(s, p.x, p.y, T);
          const open = alive[s] && pads[s].shield <= 0 && Math.abs(l - C) < gHalf(s);
          if (open) { if (d < -R.puckR) scored = s; }
          else if (vn < 0) { p.vx -= (1 + R.eWall) * vn * n[0]; p.vy -= (1 + R.eWall) * vn * n[1]; p.x += n[0] * (R.puckR - d); p.y += n[1] * (R.puckR - d); }
        }
      }
      if (scored < 0) for (const [cx, cy] of [[0, 0], [T, 0], [T, T], [0, T]]) {
        const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy), rr = R.bumper + R.puckR;
        if (d < rr && d > 1e-6) { const nx = dx / d, ny = dy / d, vn = p.vx * nx + p.vy * ny;
          if (vn < 0) { p.vx -= (1 + R.eWall) * vn * nx; p.vy -= (1 + R.eWall) * vn * ny; } p.x = cx + nx * rr; p.y = cy + ny * rr; }
      }
      if (scored >= 0) { concede(p, scored); continue; }
      for (const s of O) { // paddles (ghosts too: they bump but never claim the puck)
        if (S.off[s]) continue;
        const pad = pads[s], ghost = !alive[s];
        const dx = p.x - pad.x, dy = p.y - pad.y, d = Math.hypot(dx, dy), rr = pad.r + R.puckR;
        if (d < rr && d > 1e-6) {
          const e = ghost ? R.ghostE : R.ePad;
          const nx = dx / d, ny = dy / d; const vn = (p.vx - pad.vx) * nx + (p.vy - pad.vy) * ny;
          if (vn < 0) { p.vx -= (1 + e) * vn * nx; p.vy -= (1 + e) * vn * ny; }
          p.x = pad.x + nx * rr; p.y = pad.y + ny * rr;
          if (ghost) { if (vn < 0) S.ghostTouches++; } else { p.last = s; if (vn < 0) S.touches[s]++; }
          for (let w = 0; w < 4; w++) {
            const dd = depthOf(w, p.x, p.y, T), n = NORM[w];
            if (dd < R.puckR && !(alive[w] && pads[w].shield <= 0 && Math.abs(latOf(w, p.x, p.y, T) - C) < gHalf(w))) {
              p.x += n[0] * (R.puckR - dd); p.y += n[1] * (R.puckR - dd);
              const tx = -n[1], ty = n[0], sg = ((p.x - pad.x) * tx + (p.y - pad.y) * ty) >= 0 ? 1 : -1;
              const vt = p.vx * tx + p.vy * ty; if (vt * sg < 30) { p.vx += tx * sg * (30 - vt * sg); p.vy += ty * sg * (30 - vt * sg); }
            }
          }
          if (t - S.lastTouch > S.maxNoTouch && t > S.serveAt) S.maxNoTouch = t - S.lastTouch; S.lastTouch = t;
        }
      }
      for (const it of S.items.slice()) if (p.last >= 0 && alive[p.last] && Math.hypot(it.x - p.x, it.y - p.y) < R.puR + R.puckR) {
        S.items.splice(S.items.indexOf(it), 1); S.puTimer = R.puInterval; const h = p.last, pad = pads[h];
        (S.puCount = S.puCount || {}); (S.puCount[it.type] = S.puCount[it.type] || [0, 0, 0, 0])[h]++;
        if (!(it.type in S.firstPU)) S.firstPU[it.type] = h;
        if (it.type === 'big') pad.big = R.bigT; else if (it.type === 'shield') pad.shield = R.shieldT;
        else if (it.type === 'star') points[h]++; else if (it.type === 'magnet') pad.magnet = R.magnetT; else if (it.type === 'heart') lives[h] = Math.min(R.lives, lives[h] + 1);
        else if (it.type === 'freeze') { const ft = freezeTarget(h); if (ft >= 0) { pads[ft].frozen = R.freezeT; S.freezeHits[ft]++; S.lastFreeze = { by: h, target: ft }; } }
        else if (it.type === 'multi') for (let i = 0; i < R.multiN; i++) { const a = rng() * 6.283; S.pucks.push(newPuck(C, C, Math.cos(a) * 30, Math.sin(a) * 30, true)); }
      }
    }
    if (S.pucks.length && t - S.lastTouch > R.reserveAfter) { // stalemate breaker
      if (t - S.lastTouch > S.maxNoTouch) S.maxNoTouch = t - S.lastTouch; S.pucks = []; S.serveAt = t + 0.4; S.lastTouch = t; }
  }
  S.tick = tick; S.tb = [rng(), rng(), rng(), rng()]; S.rng = rng;
  Object.defineProperty(S, 'tick', { enumerable: false }); Object.defineProperty(S, 'rng', { enumerable: false }); Object.defineProperty(S, 'aliveList', { enumerable: false }); Object.defineProperty(S, 'goalHalf', { enumerable: false });
  return S;
}
export function step(S, inputs, dt = DT) {
  S.acc += dt; let n = 0;
  while (S.acc >= DT - 1e-9 && !S.done && n++ < 600) { S.acc -= DT; S.tick(inputs); }
  if (S.done) S.acc = 0;
  return S;
}
export const isOver = S => { if (!S.done && (S.aliveList().length <= 1 || S.t >= S.R.cap)) S.done = true; return S.done; };
export function result(S) {
  const { lives, alive, points, elimT } = S; const al = S.aliveList(); let winner = -1, tie = false; const tb = S.tb;
  const rank = [0, 1, 2, 3].sort((a, b) => (alive[b] - alive[a]) || (lives[b] - lives[a]) || (points[b] - points[a]) || (elimT[b] - elimT[a]) || (tb[b] - tb[a]));
  if (al.length === 1) winner = al[0];
  else { winner = rank[0]; const a = rank[0], b = rank[1]; if (lives[a] === lives[b] && points[a] === points[b] && alive[b]) tie = true; }
  const place = [0, 0, 0, 0]; rank.forEach((s, i) => { place[s] = i + 1; });
  return { dur: S.t, winner, tie, place, firstElim: S.order.length ? elimT[S.order[0]] : -1, elimT, lives, points, maxNoTouch: S.maxNoTouch, goals: S.goals,
    firstPU: S.firstPU, snaps: S.snaps, touches: S.touches, ownGoals: S.ownGoals, ghostTouches: S.ghostTouches, freezeHits: S.freezeHits, timedOut: al.length > 1 };
}
export function playMatch(seats, seed, rules = RULES, matchIndex) {
  const S = createMatch({ seats, seed, matchIndex, rules });
  while (!isOver(S)) step(S, null, DT);
  return result(S);
}
