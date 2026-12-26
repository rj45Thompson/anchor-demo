// Slingshot Sumo rules (pure, no browser). Blobs on a shrinking ice plate flick each other off; last blob standing wins.
// World units: plate starts at radius 7.2 around (0,0). An input is { flick:{x,y} }: a velocity kick (length 0..1 of full power), one per cooldown.
export const R0 = 7.2, R_MIN = 4.6, BLOB = 1.8, FULL = 7.2, COOL = 0.6, FRICTION = 1.2, SHRINK_SECS = 70;
export const plateRadius = (t, short) => { const T1 = short ? SHRINK_SECS / 4 : SHRINK_SECS, r = Math.max(R_MIN, R0 - (R0 - R_MIN) * Math.min(1, t / T1)), late = short ? 0 : Math.max(0, Math.min(1, (t - 60) / 15)); return r - (r - 1.2) * late; };   // from 60 s the ring keeps shrinking: nobody is left standing after about 75 s
export const ATTACK_CD = 2.4;   // a CPU shove can come at most every 2.2 s
export const TELL = 0.8;   // a CPU shove is announced 0.8 s ahead (an arrow on the sand), so no hit comes without warning
const NAMES = ['RED', 'BLUE', 'GOLD', 'GREEN'], PAL = ['#e8553a', '#3aa8e8', '#e8c53a', '#6bd45a'];
const roundScore = (s) => s.blobs.map((b) => Math.round(((b.alive ? s.t : b.out) + b.kos * 10 + (b.alive && s.blobs.filter((x) => x.alive).length === 1 ? 50 : 0)) * 1e4) / 1e4);   // within one round: seconds survived, +10 per knock-off, +50 for the last blob standing
export const rules = {
  levels: true,
  names: NAMES, colors: PAL,
  players: { min: 2, max: 4, def: 3 }, time: 400, shortTime: 40,
  init({ seats, rng, short, level, opts }) {
    const n = seats.length, blobs = seats.map((_, i) => { const a = (i / n) * Math.PI * 2 + rng.range(-0.2, 0.2); return { x: Math.cos(a) * 3.9, y: Math.sin(a) * 3.9, vx: 0, vy: 0, cd: 0.4, alive: true, fall: 0, out: 0, last: -1, kos: 0, bumps: 0, skill: rng.range(0.6, 1) }; });
    return { n, blobs, t: 0, short, R: R0, events: [], end: 0, level: level ?? 1, erode: !!opts?.erode, who: opts?.who, bites: [], nextBite: 5, bitesMade: 0, rounds: opts?.rounds || 1, round: 1, wins: seats.map(() => 0), breakT: 0, final: false, lively: opts?.lively, human: seats.map((x) => x === 'human'), grace: opts?.grace ?? 0, warm: !!opts?.warm, soft: opts?.soft | 0 };   // rounds: a match is the best of N rounds; lively: how many rivals fight at full pace (the others stay calm)
  },
  step(s, inputs, dt, rng) {
    if (s.breakT > 0) { s.breakT -= dt; return; }   // between rounds the ring waits
    s.t += dt; if (s.human.some(Boolean) && s.human.every((h, i) => !h || !s.blobs[i].alive)) s.bonus = (s.bonus || 0) + 2 * dt;
    s.R = plateRadius(s.t + (s.bonus || 0), s.short); const B = s.blobs;
    if (s.erode && s.t >= s.nextBite && s.bitesMade < (s.t > 60 ? 8 : 5)) { const a = (s.bitesMade * 2.4 + 0.7 + (s.n % 3) * 0.5) % 6.283; s.bites.push({ x: Math.cos(a) * (s.R + 0.2), y: Math.sin(a) * (s.R + 0.2), r: 1.5 + 0.15 * s.bitesMade, at: s.t + 1.4 }); s.bitesMade++; s.nextBite = s.t + (s.short || s.t > 60 ? 2.5 : 6); s.events.push({ type: 'bite', x: s.bites[s.bites.length - 1].x, y: s.bites[s.bites.length - 1].y }); }
    B.forEach((b, i) => {
      b.cd -= dt;
      if (b.alive) { const fin = inputs[i]?.flick; if (fin && fin.tell && b.cd <= 0 && !b.pend) { b.pend = { f: { x: fin.x, y: fin.y }, at: s.t + TELL }; b.cd = TELL + 0.2; s.events.push({ type: 'tell', seat: i, x: fin.x, y: fin.y }); } let f = fin && !fin.tell ? fin : null, shove = false; if (b.pend && s.t >= b.pend.at) { f = b.pend.f; b.pend = null; b.cd = 0; shove = true; } if (f && b.cd <= 0) { const l = Math.hypot(f.x, f.y); if (l > 0.04) { const p = Math.min(1, l) * FULL; b.vx += (f.x / l) * p; b.vy += (f.y / l) * p; b.cd = shove ? ATTACK_CD * (s.level === 0 ? 0.7 : 1) : COOL; s.events.push({ type: 'flick', seat: i, power: Math.min(1, l), shove, dx: f.x / l, dy: f.y / l }); } } }
      const k = Math.exp(-FRICTION * dt); b.vx *= k; b.vy *= k; b.x += b.vx * dt; b.y += b.vy * dt;
    });
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
      const a = B[i], b = B[j]; if (!a.alive || !b.alive) continue; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = BLOB * 2; if (d >= m || d === 0) continue;
      const nx = dx / d, ny = dy / d, ov = (m - d) / 2; a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov;
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (rv < 0) { const j2 = -(1 + 0.92) * rv / 2; const wa = s.warm && s.human[i] ? 0.7 : 1, wb = s.warm && s.human[j] ? 0.7 : 1; a.vx -= j2 * nx * wa; a.vy -= j2 * ny * wa; b.vx += j2 * nx * wb; b.vy += j2 * ny * wb; a.last = j; b.last = i; a.hitAt = b.hitAt = s.t; s.events.push({ type: 'bump', a: i, b: j, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, power: Math.min(1, -rv / FULL), freeze: -rv > 2.5 ? 0.05 + 0.08 * Math.min(1, -rv / FULL * 1.4) : 0 }); }
    }
    B.forEach((b, i) => {
      const rimOut = Math.hypot(b.x, b.y) > s.R + 0.15, biteOut = s.bites.some((q) => s.t >= q.at && Math.hypot(b.x - q.x, b.y - q.y) < q.r);
      if (b.alive && s.soft && s.human[i] && rimOut && !biteOut && !(b.teeter > 0) && (b.softUsed | 0) < s.soft && s.t - (b.hitAt ?? -9) > 0.5) { b.softUsed = (b.softUsed | 0) + 1; b.teeter = 0.8; const d0 = Math.hypot(b.x, b.y) || 1, nx0 = b.x / d0, ny0 = b.y / d0, vr = b.vx * nx0 + b.vy * ny0; if (vr > 0) { b.vx -= nx0 * vr * 1.5; b.vy -= ny0 * vr * 1.5; } s.events.push({ type: 'teeter', seat: i, x: b.x, y: b.y }); }   // soft edge: a human who runs out of the ring on his own teeters for 0.8 s, once per round, and can save himself
      if (b.teeter > 0) { b.teeter -= dt; if (!rimOut) b.teeter = 0; else { const k2 = Math.exp(-2.5 * dt), dn = Math.hypot(b.x, b.y) || 1; b.vx = b.vx * k2 - b.x / dn * 22 * dt; b.vy = b.vy * k2 - b.y / dn * 22 * dt;   // the rope pulls him back in while he teeters
       } }
      if (b.alive && ((rimOut && !(b.teeter > 0)) || biteOut)) { b.alive = false; b.out = s.t - Math.hypot(b.x, b.y) / (s.R + 1) * 0.01 - i * 1e-4; s.events.push({ type: 'fall', seat: i, x: b.x, y: b.y, freeze: 0.12 }); if (b.last >= 0 && B[b.last]) { B[b.last].kos++; } }
      if (!b.alive) { b.fall += dt; b.x += b.vx * dt; b.y += b.vy * dt; }
    });
    const alive = B.filter((b) => b.alive).length; if (alive <= 1 && !s.end) { s.end = s.t; s.slow = 0.35; }
    if (s.rounds > 1 && s.end && s.t - s.end > 0.9 && !s.final) {   // the round is over: count it, then either the match is decided or the next round is set up
      const rs = roundScore(s), hi = Math.max(...rs), w = rs.map((x, i) => (x === hi ? i : -1)).filter((i) => i >= 0); if (w.length === 1) s.wins[w[0]]++;
      s.events.push({ type: 'round', n: s.round, winner: w.length === 1 ? w[0] : -1 });
      const need = Math.floor(s.rounds / 2) + 1; if (s.wins.some((x) => x >= need) || s.round >= s.rounds) { s.final = true; return; }
      s.round++; s.t = 0; s.bonus = 0; s.end = 0; s.slow = 1; s.R = R0; s.bites = []; s.nextBite = 5; s.bitesMade = 0; s.breakT = 2.4;
      const n = s.n, ph = rng.range(-0.2, 0.2); B.forEach((b, i) => { const a = (i / n) * Math.PI * 2 + ph; Object.assign(b, { x: Math.cos(a) * 3.9, y: Math.sin(a) * 3.9, vx: 0, vy: 0, cd: 0.4, alive: true, fall: 0, out: 0, last: -1, pend: null, softUsed: 0, teeter: 0, hitAt: -9 }); });
    }
  },
  // placement score: seconds survived, +10 per knock-off, +50 for the last blob standing
  score: (s) => s.rounds > 1 ? s.wins.map((w, i) => w * 1000 + (s.final ? roundScore(s)[i] / 1000 : 0)) : roundScore(s),
  resultBig: (s) => { if (s.rounds < 2) return undefined; const w = [...s.wins].sort((a, b) => b - a); return w[0] + ' - ' + w[1]; },
  roundScore: (s) => roundScore(s),
  _old_unused: (s) => s.blobs.map((b) => Math.round(((b.alive ? s.t : b.out) + b.kos * 10 + (b.alive && s.blobs.filter((x) => x.alive).length === 1 ? 50 : 0)) * 1e4) / 1e4),
  over: (s) => s.rounds > 1 ? s.final : s.end > 0 && s.t - s.end > 0.9,
  ai(s, i, rng, dt) {
    const me = s.blobs[i]; if (!me.alive || me.cd > 0) return null; const E = s.level === 0 ? { act: 1.0, jit: 1.2, edge: 0.7, pow: 0.95 } : s.level === 2 ? { act: 1.0, jit: 0.6, edge: 1, pow: 1.05 } : { act: 1, jit: 1, edge: 1, pow: 1 };
    const d = Math.hypot(me.x, me.y), speed = Math.hypot(me.vx, me.vy);
    for (const q of s.bites) if (s.t > q.at - 1 && rng() < E.edge) { const e = Math.hypot(me.x - q.x, me.y - q.y); if (e < q.r + 1.8) { const sx = (me.x - q.x) / (e || 1) * 0.55, sy = (me.y - q.y) / (e || 1) * 0.55, sl = Math.hypot(sx, sy) || 1; const near = s.blobs.some((o, j) => j !== i && o.alive && Math.hypot(o.x - me.x, o.y - me.y) < 4 && ((o.x - me.x) * sx + (o.y - me.y) * sy) / (sl * Math.hypot(o.x - me.x, o.y - me.y) || 1) > 0.7); return { flick: { x: sx, y: sy, ...(near ? { tell: true } : {}) } }; } }
    if (rng() < E.edge && d > s.R * 0.72 && (me.x * me.vx + me.y * me.vy) / (d * (speed || 1)) > -0.2) { const sx = -me.x * 0.15, sy = -me.y * 0.15, sl = Math.hypot(sx, sy) || 1; const near = s.blobs.some((o, j) => j !== i && o.alive && Math.hypot(o.x - me.x, o.y - me.y) < 4 && ((o.x - me.x) * sx + (o.y - me.y) * sy) / (sl * Math.hypot(o.x - me.x, o.y - me.y) || 1) > 0.7); return { flick: { x: sx, y: sy, ...(near ? { tell: true } : {}) } }; }   // the edge-saving flick never bumps a rival without a warning: if one stands in its way it is announced like any shove
    let tgt = null, best = 1e9; s.blobs.forEach((b, j) => { if (j !== i && b.alive && !(s.human[j] && s.t < s.grace)) { const e = Math.hypot(b.x - me.x, b.y - me.y); if (e < best) { best = e; tgt = b; } } });   // grace: in the first seconds of a round no computer player aims at a human
    if (s.breakT > 0) return null; const calm = s.lively !== undefined && i > s.lively ? 0.4 : 1; if (!tgt) return null; if (rng() > (0.05 + 0.1 * me.skill) * E.act * calm) return null;   // calm rivals act 2.5 times less often
    const ax = tgt.x - me.x, ay = tgt.y - me.y, jit = (1 - me.skill) * 0.5 * E.jit, ang = Math.atan2(ay, ax) + rng.range(-jit, jit);
    return { flick: { x: Math.cos(ang) * (0.55 + 0.4 * me.skill) * E.pow, y: Math.sin(ang) * (0.55 + 0.4 * me.skill) * E.pow, tell: true } };
  },
};
