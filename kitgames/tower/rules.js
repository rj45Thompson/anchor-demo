// Wobble Tower rules (pure). A crane swings a crate; ONE TAP drops it. Equal crates stack by their centre of mass.
//  - a crate that lands too far out (> SLIP from the one below) slides off: it costs a HELMET (3), the combo is gone and the tower sways harder
//  - the tower COLLAPSES (the big scene) when the weight above any joint leans past its crate, or when the last helmet goes
// Seats take turns (hot seat); the starting seat rotates each round. Score = crate points; seats that missed their turn in the final round get half their average drop.
export const PRE = 1.3, WIDE = 1.5, AMP_FLOOR = 0.5, AMP_PERFECT = 0.92;
export const FORGIVE = 6, W = 2, CAP = 60, HOLD_Y = 6, SLIP = 1.0, HELMETS = 3, K_SWAY = 0.08;
export const sway = (s, h, t) => (h < 3 ? 0 : s.amp * (0.045 * Math.pow(h - 2, 1.15) * Math.sin(2.2 * t + s.ph) + s.gust * Math.sin(5.3 * t) * 0.02 * h));
export const topX = (s) => sway(s, s.xs.length, s.t) + (s.xs.length ? s.xs[s.xs.length - 1] : 0);
export const craneX = (s) => Math.sin(s.cph) * Math.min(3.4, 1.1 + 0.06 * s.xs.length);
/** how close the tower is to going over: 0 = dead centre, 1 = a joint is at its limit (weight above it is over the edge) */
export const margin = (xs, ws) => { let m = 0; for (let i = 1; i < xs.length; i++) { let c = 0; for (let j = i; j < xs.length; j++) c += xs[j]; m = Math.max(m, Math.abs(c / (xs.length - i) - xs[i - 1]) / ((ws?.[i - 1] ?? W) / 2 * 0.98)); } return m; };
export const stable = (xs, ws) => margin(xs, ws) <= 1;
/** how near the tower is to going over, as the rules themselves see it: m 0..1+ (the collapse test is m > 1), side = which way it leans (+1 right, -1 left); the sway of the top counts the way step() counts it */
export const danger = (s) => { const xs = s.xs, ws = s.ws, top = xs.length; let m = 0, side = 0; for (let i = 1; i < top; i++) { let c = 0; for (let j = i; j < top; j++) c += xs[j]; const d = c / (top - i) - xs[i - 1], r = Math.abs(d) / ((ws?.[i - 1] ?? W) / 2 * 0.98); if (r > m) { m = r; side = Math.sign(d); } } if (top > 5) m += K_SWAY * Math.abs(topX(s) - xs[top - 1]) * (top / 12); return { m, side }; };
export const rules = {
  attractWarmup: 22,
  players: { min: 1, max: 4, def: 1 }, shortTime: 40,
  init({ seats, rng, short, seed }) { return { n: seats.length, xs: [0], ws: [W], pre: 0, glow: 0, streak: 0, glows: 0, t: 0, ph: rng.range(0, 6), gust: rng.range(0.3, 1), cph: rng.range(0, 6), cw: 1.5, turn: seed % seats.length, start: seed % seats.length, hand: { fall: false, y: HOLD_Y, x: 0, vy: 0 }, score: seats.map(() => 0), drops: seats.map(() => 0), blocks: 0, cap: short ? 6 : CAP, perfect: 0, perfects: 0, bestCombo: 0, helmets: HELMETS, amp: 1, slips: 0, topple: 0, end: false, who: -1, why: '', events: [] }; },
  step(s, inputs, dt) {
    s.t += dt; if (s.slowT > 0 && (s.slowT -= dt) <= 0) s.slow = 1; if (s.topple) { s.topple += dt; if (s.topple > 2.2) s.end = true; return; }
    s.cw = 1.5 + 0.035 * s.xs.length; s.cph += s.cw * dt; const h = s.hand, top = s.xs.length;
    const collapse = (why, x, y) => { s.topple = 0.001; s.who = s.turn; s.why = why; s.slow = 0.4; s.events.push({ type: 'topple', seat: s.turn, x, y, why }); };
    const ahead = (why, x, y) => { s.pre = PRE; s.preWhy = { why, x, y }; s.events.push({ type: 'lean', why }); };   // the tower is lost but it leans on for PRE seconds before the first crate goes: the player sees it coming
    if (s.pre > 0) { s.cph += s.cw * dt; s.pre -= dt; if (s.pre <= 0) { s.pre = 0; const q = s.preWhy; collapse(q.why, q.x, q.y); } return; }
    if (!h.fall) { h.x = craneX(s); h.y = HOLD_Y + top; if (inputs[s.turn]?.drop) { h.fall = true; h.vy = 0; h.wide = s.glow === 2; s.events.push({ type: 'drop', seat: s.turn, wide: h.wide }); }
      if (top > 5 && margin(s.xs, s.ws) + K_SWAY * Math.abs(topX(s) - s.xs[top - 1]) * (top / 12) > 1) ahead('lean', topX(s), top); return; }
    h.vy -= 30 * dt; h.y += h.vy * dt; const landY = top + 0.5;
    if (h.y <= landY) {
      let x = h.x - sway(s, top, s.t); const prev = s.xs[top - 1]; { const lim = s.blocks < FORGIVE ? 0.55 : s.blocks < FORGIVE + 3 ? 0.85 : 99; if (Math.abs(x - prev) > lim) x = prev + Math.sign(x - prev) * lim; }   // the first crates forgive: a wild one slides into place instead of costing a helmet
      const perfect = Math.abs(x - prev) < 0.12;
      if (Math.abs(x - prev) > SLIP + ((s.ws[top - 1] ?? W) - W) / 2) {   // slides off: a helmet is lost
        s.helmets--; s.perfect = 0; s.streak = 0; s.amp += 0.3; s.slow = 0.3; s.slowT = 0.45; s.slips++; s.events.push({ type: 'slip', seat: s.turn, x: h.x, y: landY, dir: Math.sign(x - prev) || 1, helmets: s.helmets });
        if (s.helmets <= 0) { collapse('helmets', h.x, landY); return; } s.turn = (s.turn + 1) % s.n; h.fall = false; h.x = craneX(s); h.y = HOLD_Y + top; return; }
      s.xs.push(x); s.ws.push(h.wide ? W * WIDE : W); s.blocks++;
      if (!stable(s.xs, s.ws)) { ahead('overhang', h.x, landY); return; }
      s.drops[s.turn]++; s.perfect = perfect ? s.perfect + 1 : 0; if (perfect) s.perfects++; s.bestCombo = Math.max(s.bestCombo, s.perfect); s.score[s.turn] += 10 + (perfect ? 10 + 5 * s.perfect : 0) + Math.floor(top / 5) * 2;
      if (perfect) s.amp = Math.max(AMP_FLOOR, s.amp * AMP_PERFECT);
      let glowNow = false; if (s.glow > 0) s.glow--; else if (perfect) { if (++s.streak >= 3) { s.glow = 2; s.streak = 0; s.glows++; glowNow = true; } } else s.streak = 0;
      s.events.push({ type: 'land', i: s.xs.length - 1, seat: s.turn, perfect, wide: !!h.wide, glow: glowNow, x: h.x, y: landY, freeze: perfect ? 0.04 : 0.07, power: Math.min(1, Math.abs(x - prev) + 0.3), combo: s.perfect, dx: x - prev });
      if (s.blocks >= s.cap) { s.end = true; return; } s.turn = (s.turn + 1) % s.n; h.fall = false; h.x = craneX(s); h.y = HOLD_Y + s.xs.length;
    }
  },
  resultRows: (s) => [['CRATES', String(s.blocks)], ['PERFECT', String(s.perfects)], ['BEST COMBO', 'x' + s.bestCombo]],
  resultStars: (s) => (s.blocks >= 30 ? 3 : s.blocks >= 18 ? 2 : s.blocks >= 8 ? 1 : 0),
  resultTitle: (s, sc, w) => (s.who >= 0 ? (s.why === 'helmets' ? 'OUT OF HELMETS' : s.n > 1 ? 'P' + (s.who + 1) + ' TOPPLED IT' : 'IT FELL') : s.blocks >= s.cap ? 'TOWER COMPLETE' : w.length > 1 ? 'A TIE' : 'TIME'),
  score: (s) => s.score.map((v, k) => Math.round(s.who >= 0 && (k - s.start + s.n) % s.n > (s.who - s.start + s.n) % s.n && s.drops[k] ? v + 0.5 * v / s.drops[k] : v)), over: (s) => s.end,
  ai(s, i, rng) { if (i !== s.turn || s.hand.fall) return null; const need = s.xs[s.xs.length - 1] + (s.lead ? sway(s, s.xs.length, s.t + s.lead) : sway(s, s.xs.length, s.t)), tol = s.tol ?? 0.41; if (Math.abs(craneX(s) - need) < tol && rng() < 0.35) return { drop: true }; return null; },
};
