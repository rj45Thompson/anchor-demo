// Air Hockey 4-player FFA headless sim. Pure node, no deps, seeded, no DOM.
// Usage: node sim.mjs --matches 1000 --seed 1 [--set key=val ...] [--json]
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export const RULES = {
  T: 100, goalW: 52, zone: 28, puckR: 2.5, padR: 6, padMax: 120,
  lives: 5, eWall: 0.93, ePad: 0.95, fric: 0.9985, maxSpeed: 120, minSpeed: 34,
  serveSpeed: 45, serveDelay: 0.9, reserveAfter: 5, cap: 240, otStart: 100, otRamp: 0.4,
  puInterval: 7, puLife: 12, puR: 4, puRange: 24,
  bigMul: 1.5, bigT: 8, shieldT: 5, magnetT: 6, magnetR: 22, magnetA: 150, freezeT: 3, freezeMul: 0.35,
  multiN: 2, multiT: 9, puOn: 1, bumper: 13, serveLeader: 0.75, duelPucks: 2, goalMax: 80, dyn: 0.5, assistMul: 1.25, camMul: 1.7, lockGoals: 10, rb: 0.25, rbMin: 0.35, lastStand: 1.15, camHz: 15, camJit: 1.5, camLoss: 0.03,
};
const DT = 1 / 60;
const PU_TYPES = ['multi', 'shield', 'freeze', 'big', 'magnet', 'heart', 'star'];
const SKILL = [
  { think: 0.12, err: 4.8, spd: 72, aim: 1, depth: 10, lapse: 0.11 },
  { think: 0.10, err: 5.0, spd: 74, aim: 1, depth: 9, lapse: 0.12 },
  { think: 0.08, err: 4.5, spd: 80, aim: 2, depth: 8, lapse: 0.10 },
  { think: 0.06, err: 4.0, spd: 90, aim: 3, depth: 7, lapse: 0.09 },
];

export function mulberry32(a) {
  return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash = (a, b) => { let h = (a ^ Math.imul(b + 0x9E3779B9, 0x85EBCA6B)) >>> 0; h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35); return (h ^ (h >>> 16)) >>> 0; };

// side s: 0 bottom,1 right,2 top,3 left. local (u lateral 0..T, v depth from own wall)
const toWorld = (s, u, v, T) => s === 0 ? [u, v] : s === 1 ? [T - v, u] : s === 2 ? [T - u, T - v] : [v, T - u];
const toLocal = (s, x, y, T) => s === 0 ? [x, y] : s === 1 ? [y, T - x] : s === 2 ? [T - x, T - y] : [T - y, x];
const NORM = [[0, 1], [-1, 0], [0, -1], [1, 0]];
const depthOf = (s, x, y, T) => s === 0 ? y : s === 1 ? T - x : s === 2 ? T - y : x;
const latOf = (s, x, y, T) => toLocal(s, x, y, T)[0];

export function runMatch(seats, seed, R = RULES) {
  const rng = mulberry32(seed);
  const gauss = () => Math.sqrt(-2 * Math.log(rng() + 1e-12)) * Math.cos(6.2831853 * rng());
  const T = R.T, C = T / 2; let half = R.goalW / 2;
  const lives = [R.lives, R.lives, R.lives, R.lives], alive = [true, true, true, true];
  const points = [0, 0, 0, 0], elimT = [-1, -1, -1, -1], order = [];
  const pads = seats.map((st, s) => {
    const r = R.padR * (st.assist ? R.assistMul : 1) * (st.cam ? R.camMul : 1);
    const [x, y] = toWorld(s, C, r + 6, T);
    return { s, u: C, v: r + 6, x, y, vx: 0, vy: 0, r0: r, r, tu: C, tv: r + 6, nextThink: rng() * 0.1,
      big: 0, shield: 0, magnet: 0, frozen: 0, buf: [], camT: 0, camU: C, camV: r + 6, lossT: 0, lastAim: -1 };
  });
  let pucks = [], items = [], t = 0, serveAt = 0.5, lastTouch = 0, maxNoTouch = 0, goals = 0, puTimer = R.puInterval;
  const firstPU = {}, snaps = [], puCount = {}, touches = [0, 0, 0, 0];
  const newPuck = (x, y, vx, vy, extra) => ({ x, y, vx, vy, last: -1, extra, ttl: extra ? R.multiT : 1e9 });
  const aliveList = () => [0, 1, 2, 3].filter(i => alive[i]);
  function serve() {
    const al = aliveList(); let s = al[Math.floor(rng() * al.length)];
    if (rng() < R.serveLeader) { const mx = Math.max(...al.map(i => lives[i])); const ld = al.filter(i => lives[i] === mx); s = ld[Math.floor(rng() * ld.length)]; } // serve pressure goes to the leader
    const n = NORM[s]; const a = (rng() - 0.5) * 0.9;
    const dx = -n[0], dy = -n[1]; // toward the wall of side s
    const c = Math.cos(a), sn = Math.sin(a);
    pucks.push(newPuck(C, C, (dx * c - dy * sn) * R.serveSpeed, (dx * sn + dy * c) * R.serveSpeed, false));
    lastTouch = t;
  }
  function concede(p, s) {
    goals++;
    const scorer = p.last;
    if (scorer >= 0 && scorer !== s) points[scorer]++;
    if (lives[s] === 1 && goals < R.lockGoals && aliveList().length > 2) { pads[s].shield = 3; serveAt = t + R.serveDelay + 0.5; if (!p.extra) pucks.length = 0; else pucks.splice(pucks.indexOf(p), 1); return; } // mercy: no elimination before lockT; goal shield instead
    lives[s]--;
    if (lives[s] <= 0) { alive[s] = false; elimT[s] = t; order.push(s); }
    if (!p.extra) { pucks = pucks.filter(q => !q.extra); pucks.length = 0; serveAt = t + R.serveDelay; }
    else pucks.splice(pucks.indexOf(p), 1);
  }
  // --- bots ---
  const gHalf = s => { const mx = Math.max(...lives); return half * Math.max(R.rbMin, 1 - R.rb * (mx - lives[s])); }; // rubber band: trailing players get a narrower goal
  const predict = (s, p, lineV, r) => { // closed-form intercept of local v=lineV
    const [u, v] = toLocal(s, p.x, p.y, T); const n = NORM[s];
    const vu = s === 0 ? p.vx : s === 1 ? p.vy : s === 2 ? -p.vx : -p.vy;
    const vv = p.vx * n[0] + p.vy * n[1]; // d(v)/dt
    if (vv >= -4) return null;
    const tt = (v - lineV) / -vv; if (tt < 0 || tt > 4) return null;
    const lo = R.puckR, hi = T - R.puckR, w = hi - lo; let x = u + vu * tt - lo;
    x = ((x % (2 * w)) + 2 * w) % (2 * w); if (x > w) x = 2 * w - x;
    return { u: x + lo, tt };
  };
  function think(pad, st) {
    const k = SKILL[st.skill], s = pad.s;
    let best = null, bt = 1e9, near = null, nd = 1e9;
    const lead = st.cam ? 0.11 : (st.lat || 0) / 1000; // humans learn to lead their own input latency
    for (const p0 of pucks) {
      const p = lead ? { x: p0.x + p0.vx * lead, y: p0.y + p0.vy * lead, vx: p0.vx, vy: p0.vy } : p0;
      const pr = predict(s, p, pad.r + k.depth, pad.r);
      if (pr && pr.tt < bt) { bt = pr.tt; best = pr; }
      const [pu, pv] = toLocal(s, p.x, p.y, T);
      const d = pv; if (d < nd) { nd = d; near = { p, pu, pv }; }
    }
    let tu, tv = pad.r + k.depth;
    const rangeV = R.zone + 2;
    if (near && near.pv < rangeV && k.aim > 0 && (!best || bt > 0.25 || near.pv < pad.v + 14)) {
      // attack: strike through the puck toward an aim point
      const al = aliveList().filter(i => i !== s);
      let tgt = al.length ? al[Math.floor(rng() * al.length)] : (s + 2) % 4;
      if (k.aim >= 2 && al.length) tgt = al.reduce((a, b) => (lives[b] > lives[a] ? b : a), al[0]); // target the leader (anti pile-on)
      let off = 0;
      if (k.aim >= 3) { // shoot to the goal-edge far from the defender's paddle
        const dl = latOf(tgt, pads[tgt].x, pads[tgt].y, T); off = (dl > C ? -1 : 1) * (half - 5);
      }
      const [ax, ay] = toWorld(tgt, C - off * 0 + off, 0, T);
      const p = near.p; let dx = ax - p.x, dy = ay - p.y; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
      if (near.pv < pad.r * 2 + R.puckR + 1) { // puck hugging own wall: never hit it toward our own goal; sweep it sideways out of the goal mouth
        const sg = near.pu >= C ? 1 : -1, a0 = toWorld(s, 0, 0, T), a1 = toWorld(s, sg * 0.8, 0.6, T); dx = a1[0] - a0[0]; dy = a1[1] - a0[1]; }
      const bx = p.x - dx * (pad.r + R.puckR + 2), by = p.y - dy * (pad.r + R.puckR + 2);
      const [bu, bv] = toLocal(s, bx, by, T); const d2 = Math.hypot(pad.u - bu, pad.v - bv);
      const behind = (pad.x - p.x) * dx + (pad.y - p.y) * dy < -1;
      if (behind || d2 < 6) { const [su, sv] = toLocal(s, p.x + dx * 8, p.y + dy * 8, T); tu = su; tv = sv; }
      else { tu = bu; tv = bv; }
      tu += gauss() * k.err * 0.4; return [tu, tv];
    }
    if (best) { tu = best.u + gauss() * k.err; tv = pad.r + k.depth; if (k.aim === 0 && near && near.pv < pad.v + 12) tv = near.pv + 6; return [tu, tv]; }
    // idle: shadow the puck laterally
    if (near) tu = C + (near.pu - C) * (st.skill === 0 ? 0.9 : 0.45) + gauss() * k.err; else tu = C;
    if (st.skill === 0 && near && near.pv < R.zone) tv = near.pv + 4;
    return [tu, tv];
  }
  function inputFilter(pad, st, raw) {
    if (st.lat) { pad.buf.push(raw); const n = Math.round(st.lat / 1000 / DT); return pad.buf.length > n ? pad.buf.shift() : pad.buf[0]; }
    return raw;
  }
  // --- main loop ---
  let nextSnap = 0;
  while (t < R.cap) {
    if (t >= nextSnap) { snaps.push(lives.slice()); nextSnap += 1; }
    if (aliveList().length <= 1) break;
    t += DT; half = Math.min(R.goalMax, R.goalW * (1 + R.dyn * order.length)) / 2;
    if (!pucks.length && t >= serveAt) serve();
    if (pucks.length && pucks.length < R.duelPucks && aliveList().length <= 2 && t > serveAt + 1) { // duel rule: a second puck joins when two players remain
      const a = rng() * 6.283; const q = newPuck(C, C, Math.cos(a) * 34, Math.sin(a) * 34, true); q.ttl = 1e9; pucks.push(q); }
    // pad AI + move
    for (const pad of pads) {
      if (!alive[pad.s]) continue;
      const st = seats[pad.s];
      if (pad.big > 0) pad.big -= DT; if (pad.shield > 0) pad.shield -= DT; if (pad.magnet > 0) pad.magnet -= DT; if (pad.frozen > 0) pad.frozen -= DT;
      pad.r = pad.r0 * (pad.big > 0 ? R.bigMul : 1) * (lives[pad.s] === 1 ? R.lastStand : 1); // last stand: bigger paddle on the last life
      let k = SKILL[st.cam ? 2 : st.skill], mulSpd = pad.frozen > 0 ? R.freezeMul : 1;
      if (t >= pad.nextThink) { pad.nextThink = t + k.think; if (rng() >= k.lapse) { const [a, b] = think(pad, st.cam ? { skill: 2, cam: true } : st); pad.tu = a; pad.tv = b; } }
      let tu = pad.tu, tv = pad.tv;
      if (st.cam) { // 15 Hz sample+jitter, hold on tracking loss, autopilot novice during loss
        pad.camT -= DT; if (pad.lossT > 0) pad.lossT -= DT; else if (rng() < R.camLoss * DT) pad.lossT = 1;
        if (pad.camT <= 0) { pad.camT = 1 / R.camHz; pad.camU = tu + gauss() * R.camJit; pad.camV = tv + gauss() * R.camJit; }
        tu = pad.camU; tv = pad.camV; if (pad.lossT > 0) { tu = C + (tu - C) * 0.2; tv = pad.r + 8; }
        [tu, tv] = inputFilter(pad, { lat: 110 }, [tu, tv]);
      } else [tu, tv] = inputFilter(pad, st, [tu, tv]);
      tu = Math.min(T - pad.r - R.bumper * 0.6, Math.max(pad.r + R.bumper * 0.6, tu)); tv = Math.min(R.zone, Math.max(pad.r, tv));
      const maxS = Math.min(k.spd, R.padMax) * mulSpd * DT; let du = tu - pad.u, dv = tv - pad.v; const dl = Math.hypot(du, dv);
      if (dl > maxS) { du *= maxS / dl; dv *= maxS / dl; }
      pad.u += du; pad.v += dv; const [nx, ny] = toWorld(pad.s, pad.u, pad.v, T);
      pad.vx = (nx - pad.x) / DT; pad.vy = (ny - pad.y) / DT; pad.x = nx; pad.y = ny;
    }
    // items
    puTimer -= DT;
    if (R.puOn && puTimer <= 0 && items.length === 0) {
      const a = rng() * 6.283, d = Math.sqrt(rng()) * R.puRange;
      items.push({ x: C + Math.cos(a) * d, y: C + Math.sin(a) * d, type: PU_TYPES[Math.floor(rng() * PU_TYPES.length)], ttl: R.puLife }); puTimer = R.puInterval;
    }
    for (const it of items) it.ttl -= DT;
    items = items.filter(i => i.ttl > 0);
    // pucks
    for (const p of pucks.slice()) {
      if (p.extra) { p.ttl -= DT; if (p.ttl <= 0) { pucks.splice(pucks.indexOf(p), 1); continue; } }
      for (const pad of pads) { // magnet
        if (alive[pad.s] && pad.magnet > 0) { const dx = pad.x - p.x, dy = pad.y - p.y, d = Math.hypot(dx, dy);
          if (d < R.magnetR && d > 1) { p.vx += dx / d * R.magnetA * DT; p.vy += dy / d * R.magnetA * DT; } }
      }
      p.x += p.vx * DT; p.y += p.vy * DT; p.vx *= R.fric; p.vy *= R.fric;
      let sp = Math.hypot(p.vx, p.vy); 
      const floor = R.minSpeed + (t > R.otStart ? (t - R.otStart) * R.otRamp : 0);
      if (sp < floor) { if (sp < 1e-3) { p.vx = floor; p.vy = 0; } else { p.vx *= floor / sp; p.vy *= floor / sp; } sp = floor; }
      if (sp > R.maxSpeed) { p.vx *= R.maxSpeed / sp; p.vy *= R.maxSpeed / sp; }
      if (R.__probe) R.__probe(p, T);
      // walls / goals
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
      if (scored < 0) for (const [cx, cy] of [[0, 0], [T, 0], [T, T], [0, T]]) { // rounded corner bumpers (no dead pockets)
        const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy), rr = R.bumper + R.puckR;
        if (d < rr && d > 1e-6) { const nx = dx / d, ny = dy / d, vn = p.vx * nx + p.vy * ny;
          if (vn < 0) { p.vx -= (1 + R.eWall) * vn * nx; p.vy -= (1 + R.eWall) * vn * ny; } p.x = cx + nx * rr; p.y = cy + ny * rr; }
      }
      if (scored >= 0) { concede(p, scored); continue; }
      // paddles
      for (const pad of pads) {
        if (!alive[pad.s]) continue;
        const dx = p.x - pad.x, dy = p.y - pad.y, d = Math.hypot(dx, dy), rr = pad.r + R.puckR;
        if (d < rr && d > 1e-6) {
          const nx = dx / d, ny = dy / d; const vn = (p.vx - pad.vx) * nx + (p.vy - pad.vy) * ny;
          if (vn < 0) { p.vx -= (1 + R.ePad) * vn * nx; p.vy -= (1 + R.ePad) * vn * ny; }
          p.x = pad.x + nx * rr; p.y = pad.y + ny * rr; p.last = pad.s; if (vn < 0) touches[pad.s]++;
          for (let s = 0; s < 4; s++) { // squeeze-out: puck pinned between paddle and a solid wall slides sideways
            const dd = depthOf(s, p.x, p.y, T), n = NORM[s];
            if (dd < R.puckR && !(alive[s] && pads[s].shield <= 0 && Math.abs(latOf(s, p.x, p.y, T) - C) < gHalf(s))) {
              p.x += n[0] * (R.puckR - dd); p.y += n[1] * (R.puckR - dd);
              const tx = -n[1], ty = n[0], sg = ((p.x - pad.x) * tx + (p.y - pad.y) * ty) >= 0 ? 1 : -1;
              const vt = p.vx * tx + p.vy * ty; if (vt * sg < 30) { p.vx += tx * sg * (30 - vt * sg); p.vy += ty * sg * (30 - vt * sg); }
            }
          }
          if (t - lastTouch > maxNoTouch && t > serveAt) maxNoTouch = t - lastTouch; lastTouch = t;
        }
      }
      // items
      for (const it of items.slice()) if (p.last >= 0 && alive[p.last] && Math.hypot(it.x - p.x, it.y - p.y) < R.puR + R.puckR) {
        items.splice(items.indexOf(it), 1); puTimer = R.puInterval; const h = p.last, pad = pads[h];
        (puCount[it.type] = puCount[it.type] || [0, 0, 0, 0])[h]++;
        if (!(it.type in firstPU)) firstPU[it.type] = h;
        if (it.type === 'big') pad.big = R.bigT; else if (it.type === 'shield') pad.shield = R.shieldT;
        else if (it.type === 'star') points[h]++; else if (it.type === 'magnet') pad.magnet = R.magnetT; else if (it.type === 'heart') lives[h] = Math.min(R.lives, lives[h] + 1);
        else if (it.type === 'freeze') for (const o of pads) if (o.s !== h) o.frozen = R.freezeT;
        else if (it.type === 'multi') for (let i = 0; i < R.multiN; i++) { const a = rng() * 6.283; pucks.push(newPuck(C, C, Math.cos(a) * 30, Math.sin(a) * 30, true)); }
      }
    }
    if (pucks.length) { if (t - lastTouch > R.reserveAfter) { // stalemate breaker: re-serve
        if (t - lastTouch > maxNoTouch) maxNoTouch = t - lastTouch; pucks = []; serveAt = t + 0.4; lastTouch = t; } }
  }
  const al = aliveList(); let winner = -1, tie = false;
  const tb = [rng(), rng(), rng(), rng()]; // ties at the cap are broken by coin flip (also counted in the tie rate)
  const rank = [0, 1, 2, 3].sort((a, b) => (alive[b] - alive[a]) || (lives[b] - lives[a]) || (points[b] - points[a]) || (elimT[b] - elimT[a]) || (tb[b] - tb[a]));
  if (al.length === 1) winner = al[0];
  else { winner = rank[0]; const a = rank[0], b = rank[1]; if (lives[a] === lives[b] && points[a] === points[b] && alive[b]) tie = true; }
  const place = [0, 0, 0, 0]; rank.forEach((s, i) => { place[s] = i + 1; });
  const firstElim = order.length ? elimT[order[0]] : -1;
  return { dur: t, winner, tie, place, firstElim, elimT, lives, points, maxNoTouch, goals, firstPU, snaps, touches, timedOut: al.length > 1 };
}

// ---------------- harness ----------------
const S = (skill, o = {}) => ({ skill, lat: 0, cam: false, assist: false, ...o });
function rot(a, k) { return a.map((_, i) => a[(i + k) % 4]); }
export function buildPlan(n) {
  const plan = []; const add = (name, count, mk) => { for (let i = 0; i < count; i++) plan.push({ name, seats: mk(i), ri: i % 4 }); };
  add('EQ2', Math.round(n * .26), () => [S(2), S(2), S(2), S(2)]);
  add('EQ1', Math.round(n * .04), () => [S(1), S(1), S(1), S(1)]);
  add('EQ3', Math.round(n * .04), () => [S(3), S(3), S(3), S(3)]);
  add('TOPNOV', Math.round(n * .16), i => rot([S(3), S(0), S(0), S(0)], i % 4));
  add('MIXED', Math.round(n * .20), i => rot([S(0), S(1), S(2), S(3)], i % 4));
  add('LAT', Math.round(n * .12), i => rot([S(2, { lat: 50 }), S(2), S(2), S(2)], i % 4));
  add('CAM', Math.round(n * .10), i => rot([S(2, { cam: true }), S(2), S(2), S(2)], i % 4));
  add('ASSIST', n - plan.length, i => rot([S(0, { assist: true }), S(1), S(1), S(1)], i % 4));
  return plan;
}
const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : NaN; };
const pct = (a, q) => { const b = a.slice().sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(q * b.length))]; };
const mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);

export function runAll(n, seed, R = RULES) {
  const plan = buildPlan(n), res = [];
  plan.forEach((m, i) => { const r = runMatch(m.seats, hash(seed, i), R); r.cfg = m.name; r.seats = m.seats; r.rot = m.ri; res.push(r); });
  return { plan, res };
}
export function metrics(res, R = RULES) {
  const by = k => res.filter(r => r.cfg === k);
  const eq = res.filter(r => ['EQ1', 'EQ2', 'EQ3'].includes(r.cfg)), eq2 = by('EQ2');
  const M = {};
  M.durMed = med(res.map(r => r.dur)); M.durP90 = pct(res.map(r => r.dur), 0.9);
  const fe = res.filter(r => r.firstElim > 0 && !r.timedOut || r.firstElim > 0);
  M.firstElimOK = mean(fe.map(r => (r.firstElim / r.dur >= 0.4 ? 1 : 0)));
  // comeback: unique trailing alive player at 50% of match
  let tr = 0, trw = 0;
  for (const r of eq) { const sn = r.snaps[Math.min(r.snaps.length - 1, Math.floor(r.dur * 0.5))]; if (!sn) continue;
    const mn = Math.min(...sn), idx = sn.map((v, i) => v === mn ? i : -1).filter(i => i >= 0);
    if (idx.length === 1 && mn > 0) { tr++; if (r.winner === idx[0]) trw++; } }
  M.comeback = tr ? trw / tr : NaN; M.comebackN = tr;
  const tn = by('TOPNOV'); let ah = 0, tot = 0, topW = 0, novW = 0;
  for (const r of tn) { const ts = r.seats.findIndex(s => s.skill === 3); for (let i = 0; i < 4; i++) if (i !== ts) { tot++; if (r.place[ts] < r.place[i]) ah++; } if (r.winner === ts) topW++; else novW++; }
  M.topBeatsNov = ah / (tot || 1); M.topWin = topW / (tn.length || 1); M.novWinAny = novW / (tn.length || 1);
  const mx = by('MIXED'); let nw = 0; for (const r of mx) if (r.seats[r.winner].skill === 0) nw++; M.mixedNovWin = nw / (mx.length || 1);
  let ns = 0, nn = 0; for (const r of [...tn, ...mx]) r.seats.forEach((st, i) => { if (st.skill === 0) { nn++; if (r.winner === i) ns++; } }); M.novSeatWin = ns / (nn || 1);
  let tw = 0; for (const r of mx) if (r.seats[r.winner].skill === 3) tw++; M.mixedTopWin = tw / (mx.length || 1);
  const sw = [0, 0, 0, 0]; for (const r of eq) sw[r.winner]++; M.seatWin = sw.map(v => v / eq.length); M.seatBiasEq = Math.max(...M.seatWin.map(v => Math.abs(v - 0.25)));
  const sa = [0, 0, 0, 0]; for (const r of res) if (!r.tie) sa[r.winner]++; const nt = sa.reduce((x, y) => x + y, 0); M.seatWinAll = sa.map(v => v / nt); M.seatBias = Math.max(...M.seatWinAll.map(v => Math.abs(v - 0.25)));
  // power-up impact: win rate of the FIRST collector of a type, normalised by that seat's baseline win rate in its config
  // (removes skill/seat confound), then divided by the same ratio for the harmless 'star' item (removes the confound that
  // whoever is active near the centre wins more anyway). Fair share = 1.0.
  const base = {}; for (const r of res) { const k = r.cfg + ':' + r.rot; (base[k] = base[k] || { n: 0, w: [0, 0, 0, 0] }); base[k].n++; base[k].w[r.winner]++; }
  const raw = {}; for (const ty of PU_TYPES) { let n = 0, w = 0, e = 0; for (const r of res) if (ty in r.firstPU) { const b = base[r.cfg + ':' + r.rot]; n++; if (r.winner === r.firstPU[ty]) w++; e += b.w[r.firstPU[ty]] / b.n; } raw[ty] = { n, ratio: e ? w / e : NaN }; }
  M.puRatio = {}; for (const ty of PU_TYPES) if (ty !== 'star') M.puRatio[ty] = { n: raw[ty].n, ratio: raw[ty].ratio / raw.star.ratio };
  M.puStarRaw = raw.star.ratio;
  M.puMax = Math.max(...Object.values(M.puRatio).map(x => x.ratio)); M.puMin = Math.min(...Object.values(M.puRatio).map(x => x.ratio));
  M.maxNoTouch = Math.max(...res.map(r => r.maxNoTouch));
  const lt = by('LAT'); let lw = 0; for (const r of lt) { const ls = r.seats.findIndex(s => s.lat > 0); if (r.winner === ls) lw++; } M.latWin = lw / (lt.length || 1);
  const cm = by('CAM'); let cw = 0; for (const r of cm) { const cs = r.seats.findIndex(s => s.cam); if (r.winner === cs) cw++; } M.camWin = cw / (cm.length || 1);
  const as = by('ASSIST'); let aw = 0; for (const r of as) { const a = r.seats.findIndex(s => s.assist); if (r.winner === a) aw++; } M.assistWin = aw / (as.length || 1);
  let spec = []; for (const r of res) for (let i = 0; i < 4; i++) if (r.elimT[i] > 0) spec.push(r.dur - r.elimT[i]);
  M.spectateMed = med(spec);
  M.tieRate = mean(res.map(r => (r.tie || r.timedOut ? 1 : 0)));
  M.capRate = mean(res.map(r => (r.timedOut ? 1 : 0)));
  M.goalsPerMin = mean(res.map(r => r.goals / (r.dur / 60)));
  M.eq2DurMed = med(eq2.map(r => r.dur));
  return M;
}
const f = (v, d = 2) => (typeof v === 'number' ? v.toFixed(d) : v);
export function checks(M) {
  const C = [];
  const add = (id, name, val, target, pass) => C.push({ id, name, val, target, pass });
  add('RH-001', 'median match length (s)', f(M.durMed, 1), '90..180', M.durMed >= 90 && M.durMed <= 180);
  add('RH-001b', 'p90 match length (s)', f(M.durP90, 1), '<=240', M.durP90 <= 240);
  add('RH-002', 'first elimination at >=40% of match (share of matches)', f(M.firstElimOK), '>=0.90', M.firstElimOK >= 0.9);
  add('RH-003', `trailing at 50% still wins (n=${M.comebackN})`, f(M.comeback), '>=0.10', M.comeback >= 0.10);
  add('RH-004a', 'top-skill placed ahead of a novice', f(M.topBeatsNov), '>=0.75', M.topBeatsNov >= 0.75);
  add('RH-004b', 'win rate of a novice seat (TOPNOV+MIXED pooled)', f(M.novSeatWin), '>=0.10', M.novSeatWin >= 0.10);
  add('RH-004d', 'novice wins a MIXED match (vs skills 1,2,3)', f(M.mixedNovWin), '>=0.05', M.mixedNovWin >= 0.05);
  add('RH-004c', 'a novice wins vs 1 top + 3 novices', f(M.novWinAny), '>=0.10', M.novWinAny >= 0.10);
  add('RH-005', 'seat bias max |win-0.25| (all seatings, rotation-balanced)', f(M.seatBias, 3), '<0.05', M.seatBias < 0.05);
  add('RH-006', `power-up first-collector win ratio max (min ${f(M.puMin)})`, f(M.puMax), '<=1.5', M.puMax <= 1.5);
  add('RH-007', 'longest puck-in-play without a paddle touch (s)', f(M.maxNoTouch, 2), '<=8', M.maxNoTouch <= 8);
  add('RH-008', '50 ms phone latency seat win rate', f(M.latWin), '>=0.15', M.latWin >= 0.15);
  add('RH-009', 'camera-input seat win rate', f(M.camWin), '>=0.15', M.camWin >= 0.15);
  add('RH-010', 'assist-mode novice win rate vs 3 skill-1', f(M.assistWin), '>=0.15', M.assistWin >= 0.15);
  add('RH-011', 'median spectate time of eliminated player (s)', f(M.spectateMed, 1), '<=45', M.spectateMed <= 45);
  add('RH-012', 'matches ending in cap/tie', f(M.tieRate), '<=0.05', M.tieRate <= 0.05);
  add('RH-013', 'goals per minute', f(M.goalsPerMin, 1), '8..30', M.goalsPerMin >= 8 && M.goalsPerMin <= 30);
  return C;
}
function main() {
  const a = process.argv.slice(2); const get = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const n = +get('--matches', 1000), seed = +get('--seed', 1); const R = { ...RULES };
  a.forEach((x, i) => { if (x === '--set') { const [k, v] = a[i + 1].split('='); R[k] = +v; } });
  const t0 = Date.now(); const { res } = runAll(n, seed, R); const M = metrics(res, R); const C = checks(M);
  console.log(`airhockey sim: ${n} matches, seed ${seed}, ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  for (const c of C) console.log(`${c.pass ? 'PASS' : 'FAIL'}  ${c.id.padEnd(7)} ${String(c.val).padStart(8)}  target ${c.target.padEnd(8)} ${c.name}`);
  console.log('seat wins (all, equal-skill only):', M.seatWinAll.map(v => f(v)).join(' '), '/', M.seatWin.map(v => f(v)).join(' '), '| power-up ratios:', Object.entries(M.puRatio).map(([k, v]) => `${k}:${f(v.ratio)}(n${v.n})`).join(' '));
  console.log(`top win in TOPNOV ${f(M.topWin)}, MIXED top win ${f(M.mixedTopWin)}, cap rate ${f(M.capRate)}`);
  const pass = C.every(c => c.pass); console.log(pass ? 'ALL PASS' : `FAILED: ${C.filter(c => !c.pass).map(c => c.id).join(', ')}`);
  const out = fileURLToPath(new URL('./results.json', import.meta.url));
  fs.writeFileSync(out, JSON.stringify({ matches: n, seed, rules: R, checks: C, metrics: M }, null, 1));
  if (!a.includes('--no-exit-code')) process.exitCode = pass ? 0 : 1;
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1].replace(/\//g, '\\').replace(/^\\([a-z])\\/i, '$1:\\') || process.argv[1] === fileURLToPath(import.meta.url)) main();
