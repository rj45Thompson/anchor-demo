// BossRipperPro - the dynamic fight camera (UC-SBF27, polish/UC_CAMERA.md). Pure maths, no three.js: camera.test.mjs runs it in node.
// GENRE ONLY: a platform-fighter style frame (pan to the group, zoom to fit, lead a little, never past the blast zones). Own code and numbers.
//
// The frame. The camera looks down -z at the fight plane z = 0 from (cx, cy, d). A point (x, y, z) is in frame when
//   |x - cx| <= (d - z) * tX * (1 - 2 mX)            tX = tan(fov/2) * aspect, mX the side margin
//   y - cy  <= (d - z) * tV * (1 - 2 mT)              tV = tan(fov/2),          mT the top margin
//   cy - y  <= (d - z) * tV * (1 - 2 mB)                                        mB the bottom margin
// Each is linear in d, so the least distance that fits every pair of points is exact (fitAxis), and at that distance the
// centre has an interval of allowed values; the weighted centre (plus the lead) is clamped into it, so the lead can never push
// a fighter out. Then the stage bounds clamp the frame (UC-SBF27 3): the frame never shows past them.

export const CAMCFG = {
  margin: .12,          // UC-SBF27 1: 12 % of the screen on each side
  marginTop: .15,       // the boss bar and the party list sit at the top
  marginHard: .03,      // UC-SBF27 2: the hard edge when the smoothing lags
  hardRate: 60,         // UC-SBF27 2: how fast the hard edge may push, world units per second ...
  hardAccel: 900,       // ... and how fast that speed may change (per second squared): a teleport is a quick glide, not a cut
  headShare: .92,       // UC-SBF27 1: the boss's head may come within 4 % of the edge (the fixed camera let it touch it)
  dMinFrac: .62,        // closest zoom, as a share of the fixed camera's distance (CAM.z)
  dSoloFrac: .8,        // UC-SBF27 1a: one hero zooms in less, so the screen does not swim
  dMaxFrac: 2.0,        // farthest zoom (the bounds usually cap it first)
  dFar: 34,             // never farther than this (the fog starts at 46 and the boss stands 18 behind the plane)
  dFarVs: 44,           // team versus: no boss 18 behind the plane, so the camera may go as far as the fog's start (46)
  accelCap: 700,        // UC-SBF27 2: the most the pose may speed up, world units per second squared per axis (no jolts)
  urgeFrom: .76,        // UC-SBF27 2: a fighter past this share of the half-screen (the 12 % margin) makes the springs stiffer ...
  urgeTo: .9,           // ... reaching the full boost here, before the hard edge (.94) has to push at all
  urgeW: 7,             // the stiffness multiplier added at full urgency (smooth: it grows with the square of the urgency)
  wOut: 9,              // UC-SBF27 2: spring stiffness (1/s) when zooming out ...
  wIn: 2.4,             // ... and zooming in: out is faster than in
  wPan: 3.2,            // pan stiffness
  panMax: 16,           // UC-SBF27 2a: the pan speed cap, world units per second
  zoomMax: 20,          // UC-SBF27 2a: the zoom rate cap, world units of distance per second
  lead: .2,             // seconds of the group's mean velocity the frame leads by ...
  leadMax: 1.4,         // ... capped at this many world units
  leadDead: 2.5,        // the group's mean speed below this (units/s) leads by nothing ...
  leadRate: 1.2,        // ... and the lead eases in at this rate (1/s), so a melee's jostling does not make the frame hunt
};

// fight-head-under-bar: on a short screen (a phone on its side) the boss bar covers the top fifth of the frame, so the head's share of the
// half-screen is cut to keep its top under the bar (barBottom, h in CSS px). Taller screens keep headShare.
export const SHORT_H = 470;
export const headShareFor = (barBottom, h, cfg = CAMCFG) => h <= SHORT_H && barBottom > 0 ? Math.min(cfg.headShare, 1 - 2 * (barBottom + 4) / h) : cfg.headShare;

// the least d that fits every point on one axis, and the centre interval at a given d.
// a, b: the usable half-frame shares on the low and high side (1 - 2*margin); t: the tangent on this axis.
// A point may carry its own share p.s (the boss's head may sit nearer the edge than a hero: it is scenery the player reads, not a fighter).
export function fitAxis(P, key, t, a, b) {
  let d = -Infinity;
  for (const p of P) for (const q of P) {
    // q on the low side, p on the high side: p[key] - bp(d - p.z)t <= q[key] + aq(d - q.z)t
    const bp = p.s ?? b, aq = q.s ?? a;
    const need = ((p[key] - q[key]) + t * (bp * p.z + aq * q.z)) / (t * (aq + bp));
    if (need > d) d = need;
  }
  return d;
}
export function centreRange(P, key, t, a, b, d) {
  let lo = -Infinity, hi = Infinity;
  for (const p of P) { lo = Math.max(lo, p[key] - (p.s ?? b) * (d - p.z) * t); hi = Math.min(hi, p[key] + (p.s ?? a) * (d - p.z) * t) }
  return [lo, hi];
}
const clampTo = (v, lo, hi) => lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v));

// UC-SBF27 1: the target frame. P: [{x, y, z, w}] (w = weight in the centre; 0 = must be in frame but does not pull the centre).
// o: {tX, tV, dMin, dMax, bounds: {x0, x1, y0, y1} (any may be +-Infinity), lead: [lx, ly], margins}
export function fitFrame(P, o) {
  const mX = o.mX ?? CAMCFG.margin, mT = o.mT ?? CAMCFG.marginTop, mB = o.mB ?? CAMCFG.margin;
  const aX = 1 - 2 * mX, aT = 1 - 2 * mT, aB = 1 - 2 * mB, B = o.bounds || {x0: -Infinity, x1: Infinity, y0: -Infinity, y1: Infinity};
  let d = o.dMin;
  if (P.length) d = Math.max(d, fitAxis(P, 'x', o.tX, aX, aX), fitAxis(P, 'y', o.tV, aB, aT));
  const need = d;   // what every point asked for; a cap below it (upright: the hero must stay readable) is paid by the boss's soft points, never by a fighter
  // UC-SBF27 3: a frame wider or taller than the bounds would show past them, so the bounds cap the distance
  let dB = o.dMax;
  if (isFinite(B.x0) && isFinite(B.x1)) dB = Math.min(dB, (B.x1 - B.x0) / 2 / o.tX);
  // the top and bottom bounds cap it only on a screen at least as wide as it is tall: on a portrait phone (told to turn sideways)
  // the side bounds already cap it and a height cap would cut the fighters off at the sides, so there the frame may show sky
  if (isFinite(B.y0) && isFinite(B.y1) && o.tX >= o.tV) dB = Math.min(dB, (B.y1 - B.y0) / 2 / o.tV);
  d = Math.min(d, dB);
  const Pc = d < need - 1e-6 ? P.filter(p => !p.soft) : P;
  // the weighted centre
  let sx = 0, sy = 0, sw = 0;
  for (const p of P) if (p.w > 0) { sx += p.x * p.w; sy += p.y * p.w; sw += p.w }
  let cx = sw ? sx / sw : (o.cx0 ?? 0), cy = sw ? sy / sw : (o.cy0 ?? 0);
  const L = o.lead || [0, 0]; cx += L[0]; cy += L[1];
  if (P.length) {
    const [xl, xh] = centreRange(Pc, 'x', o.tX, aX, aX, d), [yl, yh] = centreRange(Pc, 'y', o.tV, aB, aT, d);
    cx = clampTo(cx, xl, xh); cy = clampTo(cy, yl, yh);
  }
  // the bounds win over the fit: the frame's edges (at the plane) stay inside them
  const hx = d * o.tX, hy = d * o.tV;
  cx = clampTo(cx, B.x0 + hx, B.x1 - hx); cy = clampTo(cy, B.y0 + hy, B.y1 - hy);
  return {cx, cy, d, dB};
}

// UC-SBF27 2: one critically damped spring step, solved exactly (no overshoot toward a still target), with a speed cap (2a).
export function spring(s, goal, w, dt, vMax = Infinity) {
  vMax = Math.max(vMax, Math.abs(s.v));   // a speed above the cap (handed over by the hard edge's push) is braked by the spring itself, not cut in one frame
  const x0 = s.x - goal, e = Math.exp(-w * dt), j = s.v + w * x0;
  let x = (x0 + j * dt) * e, v = (s.v - w * j * dt) * e;
  if (x0 !== 0 && Math.sign(x) !== Math.sign(x0) && Math.sign(x) !== 0) { x = 0; v = 0 }   // never past the goal
  if (Math.abs(v) > vMax) v = Math.sign(v) * vMax;
  const step = Math.max(-vMax * dt, Math.min(vMax * dt, x + goal - s.x));
  s.x += step; s.v = v; return s.x;
}

// the rig: target frame -> smoothed pose. step() returns {cx, cy, d}.
export function createFrameRig(cfg = CAMCFG) {
  const X = {x: 0, v: 0}, Y = {x: 0, v: 0}, D = {x: 0, v: 0};
  let live = false;
  return {
    get live() { return live },
    reset(pose) { X.x = pose.cx; Y.x = pose.cy; D.x = pose.d; X.v = Y.v = D.v = 0; live = true },
    drop() { live = false },
    // P, o: as fitFrame. hard: the same with the hard margin (UC-SBF27 2): the pose is pushed out to it if the spring lags.
    step(P, o, dt) {
      const goal = fitFrame(P, o);
      if (!live || !(dt > 0)) { this.reset(goal); return {...goal, goal} }
      dt = Math.min(dt, .1);
      const x0 = X.x, y0 = Y.x, d0 = D.x, v0 = {X: X.v, Y: Y.v, D: D.v};
      const PH = P.filter(p => !p.soft);   // a soft point (the boss's head: scenery) is never pushed to
      // urgency: how deep the worst fighter sits in the margin right now. It stiffens the springs and lifts the speed caps smoothly,
      // so a launch is followed by a quicker glide instead of reaching the hard edge's push (which can only start and stop sharply)
      let m = 0;
      for (const p of PH) { const k = D.x - p.z; if (k > 0) m = Math.max(m, Math.abs(p.x - X.x) / (k * o.tX), Math.abs(p.y - Y.x) / (k * o.tV)) }
      const u = Math.max(0, Math.min(1, (m - cfg.urgeFrom) / (cfg.urgeTo - cfg.urgeFrom))), k = 1 + cfg.urgeW * u * u, cap = c => c + (cfg.hardRate - c) * u;
      spring(D, goal.d, (goal.d > D.x ? cfg.wOut : cfg.wIn) * k, dt, cap(cfg.zoomMax));
      spring(X, goal.cx, cfg.wPan * k, dt, cap(cfg.panMax)); spring(Y, goal.cy, cfg.wPan * k, dt, cap(cfg.panMax));
      // the hard edge: nobody leaves the frame even when the spring is behind (a launch at full speed)
      // It pushes with a capped acceleration and speed, not in one jump, so a fighter who appears at once (a respawn pad, a blink) is
      // reached in about a tenth of a second instead of a cut, and the push hands its speed to the spring (no jerk when it lets go).
      if (PH.length) {
        const h = cfg.marginHard, a = 1 - 2 * h, dv = cfg.hardAccel * dt;
        // the frame's whole move (spring and push together) is what is limited: from where the pose started this frame, at a speed
        // within dv of the speed it had, capped at hardRate, and only if that goes further toward the edge than the spring went
        const push = (S, to, start, vStart) => {
          if (to === S.x) return;
          const vReq = (to - start) / dt, vSpring = (S.x - start) / dt;
          const brake = Math.sqrt(2 * cfg.hardAccel * Math.abs(to - start));   // arrive with no speed left (it brakes as it reaches the edge, no dead stop)
          let v = Math.max(vStart - dv, Math.min(vStart + dv, vReq));
          v = Math.max(-Math.min(cfg.hardRate, brake), Math.min(Math.min(cfg.hardRate, brake), v));
          if (Math.abs(v) > Math.abs(vReq)) v = vReq;
          if ((to - S.x) * (v - vSpring) <= 0) return;   // the spring already went at least this far toward the edge
          S.x = start + v * dt; S.v = v };
        const dh = Math.min(Math.max(fitAxis(PH, 'x', o.tX, a, a), fitAxis(PH, 'y', o.tV, a, a)), goal.dB);
        if (D.x < dh) push(D, dh, d0, v0.D);
        const [xl, xh] = centreRange(PH, 'x', o.tX, a, a, D.x), [yl, yh] = centreRange(PH, 'y', o.tV, a, a, D.x);
        push(X, clampTo(X.x, xl, xh), x0, v0.X); push(Y, clampTo(Y.x, yl, yh), y0, v0.Y);   // an interval of zero width (the fit is exact) can come out reversed by rounding: clampTo takes its middle
      }
      // and the bounds stay absolute
      const B = o.bounds;
      // speeding up is capped (accelCap per second squared, per axis): a fighter who appears at once starts a glide, never a jolt.
      // Slowing down is not capped, so the springs still never pass their goal.
      for (const [S, p0, vv] of [[X, x0, v0.X], [Y, y0, v0.Y], [D, d0, v0.D]]) {
        const v = (S.x - p0) / dt, lim = cfg.accelCap * dt;
        if (Math.abs(v) > Math.abs(vv) && Math.abs(v - vv) > lim) { const nv = vv + Math.sign(v - vv) * lim; S.x = p0 + nv * dt; S.v = nv }
      }
      const sx = X.x, sy = Y.x, sd = D.x;
      if (D.x > goal.dB) D.x = goal.dB;
      if (B) { const hx = D.x * o.tX, hy = D.x * o.tV; X.x = clampTo(X.x, B.x0 + hx, B.x1 - hx); Y.x = clampTo(Y.x, B.y0 + hy, B.y1 - hy) }
      // a clamp moved the pose: its speed becomes the speed it really moved at, so the next frame carries on from it (no kink)
      if (X.x !== sx) X.v = (X.x - x0) / dt; if (Y.x !== sy) Y.v = (Y.x - y0) / dt; if (D.x !== sd) D.v = (D.x - d0) / dt;
      return {cx: X.x, cy: Y.x, d: D.x, goal};
    },
  };
}
