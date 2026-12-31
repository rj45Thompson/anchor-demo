// Beach Keeper rules (v2, hands only). No page, no 3D, seeded (kit/rng.js), fixed step. First person from the goal: you catch with your HANDS.
// Units are metres on the catching plane in front of you: x across (+ right), y up, one plane per player (a lane), 3.0 m wide and 2.0 m high. The spikers stand at SPIKER_Z beyond the net.
// A ball is announced twice before it flies: the spiker's run-up and a ring on the plane where it will arrive. Every ball is generated so a careful pair of hands can reach it.
import { mulberry32 } from '../kit/rng.js';

export const ROUND = 60, DT = 1 / 60;
export const HX = 1.5, Y0 = 0.1, Y1 = 2.0;                 // the plane: x in -HX..HX, y in Y0..Y1
export const SPIKER_Z = -9.0, NET_Z = -4.5, NET_TOP = 2.3, SPIKE_Y = 3.0;
export const HAND_R = 0.42, HEAVY_R = 0.62, HEAVY_APART = 1.35, PERFECT_R = 0.2;
export const HV = 4.2;                                      // the fastest a hand is ever asked to move (m/s): an arm swept across the plane in about 0.7 s
export const REST = [{ x: -0.55, y: 0.12 }, { x: 0.55, y: 0.12 }];   // hands at rest hang low: no ball is ever aimed within reach of them (tested)
export const WINDOW = { before: 0.12, after: 0.05 };        // a catch counts if the hands touch the ball this long before / after it arrives (camera delay)
export const STORM_FROM = ROUND - 10, LEVEL_AT = [15, 23.75, 32.5, 41.25];   // the last 10 s are the storm; a level can rise at these times, and only if at least half of the last 6 balls were caught
export const BURN_TIME = 2, SPIKER_OUT = 5, THROW_BONUS = 15, SPIKER_X = [-1.1, 0, 1.1];
export const GOLD = 0.85;                                   // a round is gold at this share of balls caught

const lerp = (a, b, u) => a + (b - a) * u, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const FLIGHT = [1.7, 1.55, 1.35, 1.15, 0.95], GAP = [2.1, 1.9, 1.6, 1.35, 1.1], RUN = [1.3, 1.2, 1.05, 0.9, 0.8];
const AMP = [0.6, 0.9, 1.15, 1.3, 1.4], YLO = [0.78, 0.7, 0.66, 0.62, 0.62], YHI = [1.3, 1.5, 1.7, 1.75, 1.8];
const PAIR = [0, 0, 0.25, 0.4, 0.5], HEAVY = [0, 0.12, 0.16, 0.2, 0.22];

/** Level 1 to 5: level 1 is the first 15 s, the rest share the last 45 s. */
export const levelOf = (t) => (t < 15 ? 1 : Math.min(5, 2 + Math.floor((t - 15) / 11.25)));
export function level(t, n = levelOf(t)) {
  const i = n - 1;
  return { n, easy: t < 15, flight: FLIGHT[i], interval: GAP[i], run: RUN[i], ampX: AMP[i], yLo: YLO[i], yHi: YHI[i],
    pair: t < 15 ? 0 : PAIR[i], heavy: t < 18 ? 0 : HEAVY[i], feint: t < 20 ? 0 : lerp(0.1, 0.2, clamp((t - 20) / 40, 0, 1)), golden: n >= 3 ? 0.07 : 0,
    wind: t < 35 ? 0 : lerp(0.5, 1.3, clamp((t - 35) / 20, 0, 1)) };
}

/** Can hands that caught the last ball at (px, py) reach (tx, ty) within `gap` seconds? (0.25 s of the gap is the player's reaction) */
export function reachable(px, py, tx, ty, gap) { return Math.max(0, Math.hypot(tx - px, ty - py) - 0.2) <= HV * Math.max(0, gap - 0.25); }

// rules (modes.js): { tick(S, L, t), over(S), settled(S, L, ball, saved), noBurn, grip } takes the place of the 60 s round's own generator and clock
export function newMatch({ seed = 1, lanes = [{ kind: 'bot', skill: 0.8 }], difficulty = 1, rules = null } = {}) {
  const rng = mulberry32(seed);
  const S = { seed, rng, t: 0, storm: false, over: false, rules, stormFrom: rules ? Infinity : STORM_FROM, difficulty, events: [], windDir: 1, windT: 0, lanes: [], nextId: 0, lastGolden: -99 };
  lanes.forEach((cfg, i) => S.lanes.push({
    i, cfg, kind: cfg.kind, skill: cfg.skill ?? 0.8,
    hands: REST.map((h) => ({ ...h })), balls: [], nextAt: 1.2 + 0.3 * i, lastArrive: 0, lastX: 0, lastY: 0.8,
    grip: rules?.grip || 1, lvl: 1, lvlIdx: 0, armed: false, burning: null, throws: 0, knocked: 0, spikers: SPIKER_X.map((x) => ({ x, out: 0 })),   // lvl: this player's level; burning: {id,kind,x,y,since,until} while a ball burns in the hands; spikers[i].out: the time until which that spiker is in the water (<= S.t: back)
    score: 0, combo: 0, best: 0, saves: 0, perfect: 0, misses: 0, thrown: 0, heavyThrown: 0, heavySaved: 0, mult: 1, history: [],
  }));
  rules?.begin?.(S); return S;
}

export const arriveAt = (b) => b.hitAt + b.flight;
/** Where the ring is now. A curved ball's ring slides to its place, a fake one lies until the hit; every other ring stands still. */
export function ringAt(b, t, out = {}) { let x = b.tx, y = b.ty; if (b.shot === 'curve') { const u = clamp((t - b.hitAt) / (0.62 * b.flight), 0, 1); x += b.bend * (1 - u * u * (3 - 2 * u)); } else if (b.shot === 'fake' && t < b.hitAt) { x = b.fx; y = b.fy; } out.x = x; out.y = y; return out; }
export function ballPos(b, t, out = {}) {
  // before the hit the ball is in the spiker's hand; after it flies on a curve that ends exactly at (tx, ty) on the catching plane (z = 0)
  const s = clamp((t - b.hitAt) / b.flight, 0, 1.4), tt = s * b.flight;
  out.x = b.x0 + b.vx * tt + 0.5 * b.wind * tt * tt; out.y = b.y0 + b.vy * tt - 4.9 * tt * tt; out.z = SPIKER_Z + (0 - SPIKER_Z) * (tt / b.flight);
  return out;
}

function pickTarget(S, L, lv, kind, gap, avoid) {
  const rng = S.rng; let tx = 0, ty = 1, ok = false;
  for (let tries = 0; tries < 40 && !ok; tries++) {
    tx = (rng() * 2 - 1) * lv.ampX; ty = kind === 'golden' ? lerp(1.82, 1.95, rng()) : kind === 'heavy' ? lerp(Math.max(lv.yLo, 0.95), lv.yHi, rng()) : lerp(lv.yLo, lv.yHi, rng());
    ok = reachable(L.lastX, L.lastY, tx, ty, gap) && (!avoid || Math.hypot(tx - avoid.tx, ty - avoid.ty) >= 1.0);
  }
  if (!ok) { tx = L.lastX + clamp(tx - L.lastX, -0.5, 0.5); ty = clamp(L.lastY + clamp(ty - L.lastY, -0.4, 0.4), lv.yLo, lv.yHi); if (avoid && Math.hypot(tx - avoid.tx, ty - avoid.ty) < 1.0) tx = avoid.tx + (avoid.tx > 0 ? -1.0 : 1.0); }
  return { tx, ty };
}

function spawn(S, L, now) {
  const rng = S.rng, storm = S.t >= STORM_FROM, lv = level(S.t, L.lvl);
  const present = storm ? L.spikers.map((_, i) => i) : L.spikers.map((s, i) => (s.out <= S.t ? i : -1)).filter((i) => i >= 0);
  const air = L.balls.filter((b) => b.state === 'run' || b.state === 'fly').length;
  if (!present.length) { L.nextAt = Math.min(...L.spikers.map((s) => s.out)) + 0.4; return; }          // all three in the water: a breath, nothing is fired until one is back
  const near = S.t >= STORM_FROM - 3;            // from 3 s before the storm: never more than two balls in the air
  if (near && air >= 2) { L.nextAt = now + 0.15; return; }
  if (S.t >= S.windT) { S.windDir = rng() < 0.5 ? -1 : 1; S.windT = S.t + 8 + rng() * 5; }
  const wind = storm ? 0 : S.windDir * lv.wind * (0.7 + 0.6 * rng());
  let kind = 'normal'; const r = rng();
  if (!storm) { if (lv.golden && S.t - S.lastGolden > 14 && r < lv.golden) { kind = 'golden'; S.lastGolden = S.t; } else if (lv.heavy > 0 && r < lv.heavy) kind = 'heavy'; }
  const two = kind === 'normal' && (near ? air === 0 && (storm ? rng() < 0.5 : lv.pair > 0 && rng() < lv.pair) : lv.pair > 0 && rng() < lv.pair);
  const feint = !storm && kind === 'normal' && lv.feint > 0 && rng() < lv.feint;
  const flight = storm ? 1.3 : (feint ? lv.flight + 0.5 : lv.flight) * (kind === 'heavy' ? 1.12 : 1), run = storm ? 0.8 : lv.run;
  const hitAt = now + run, arrive = hitAt + flight; let gap = arrive - L.lastArrive; if (kind === 'heavy') gap = Math.max(gap, 1.2);
  const lvx = storm ? { ...lv, ampX: 1.0, yLo: 0.85, yHi: 1.4 } : lv;
  const t1 = pickTarget(S, L, lvx, kind, gap, null);
  const make = (tg, k, hAt, fl, w, ft) => {
    const sp = present[(rng() * present.length) | 0], x0 = L.spikers[sp].x + (rng() - 0.5) * 0.3, T = fl, y0 = SPIKE_Y, vx = (tg.tx - x0) / T - 0.5 * w * T, vy = (tg.ty - y0) / T + 4.9 * T;
    const b = { id: ++S.nextId, lane: L.i, kind: k, spiker: sp, x0, y0, vx, vy, wind: w, tx: tg.tx, ty: tg.ty, hitAt: hAt, flight: fl, feint: ft, runAt: hAt - run, state: 'run', best: 9, touched: false, perfect: false };
    L.balls.push(b); L.thrown++; if (k === 'heavy') L.heavyThrown++; S.events.push({ type: 'run', lane: L.i, ball: b }); return b;
  };
  make(t1, kind, hitAt, flight, wind, feint); L.lastArrive = arrive; L.lastX = t1.tx; L.lastY = t1.ty;
  let extra = 0;
  if (two) {
    // a second normal ball a little behind the first, far enough away that the other hand takes it
    const hAt2 = hitAt + 0.35 + rng() * 0.35, fl2 = storm ? 1.3 : lv.flight, a2 = hAt2 + fl2; const t2 = pickTarget(S, L, lvx, 'normal', Math.max(0.8, a2 - arrive + 0.6), t1);
    make(t2, 'normal', hAt2, fl2, wind, false); L.lastArrive = a2; L.lastX = t2.tx; L.lastY = t2.ty; extra = 0.4;
  }
  const base = storm ? 0.6 : lv.interval * (kind === 'heavy' ? 1.2 : 1) * (1 + 0.25 * (3 - present.length));   // fewer spikers: a small breath for the keeper (all three out: a real one)
  L.nextAt = now + base + extra + rng() * 0.25;
}

/** Both arms up (or a tap on the spiker): throw the burning ball back; the nearest spiker goes into the sea for SPIKER_OUT seconds. */
export function throwBack(S, L) {
  if (!L.burning || S.t >= L.burning.until) return false;
  let best = -1, d = 9; L.spikers.forEach((s, i) => { if (s.out <= S.t && (!S.rules?.who || S.rules.who[i]) && Math.abs(s.x - L.burning.x) < d) { d = Math.abs(s.x - L.burning.x); best = i; } });
  if (best < 0) return false;
  L.spikers[best].out = S.t + SPIKER_OUT; L.throws++; L.knocked++; L.score += THROW_BONUS; S.events.push({ type: 'throw', lane: L.i, spiker: best, until: S.t + SPIKER_OUT, bonus: THROW_BONUS }); L.burning = null; return true;
}

/** Advance one fixed step. inputs[i] = {hands:[{x,y},{x,y}]} in plane metres, or null for a bot lane. */
export function step(S, inputs = []) {
  if (S.over) return S;
  const t = (S.t += DT); S.storm = t >= S.stormFrom;
  for (const L of S.lanes) {
    const inp = inputs[L.i];
    while (!S.rules && L.lvlIdx < LEVEL_AT.length && t >= LEVEL_AT[L.lvlIdx]) { const last = L.history.slice(-6), caught = last.filter((h) => h.saved).length; if (last.length === 0 || caught * 2 >= last.length) L.lvl = Math.min(5, L.lvl + 1); L.lvlIdx++; }   // level up only if at least half of the last balls were caught
    if (L.burning && t >= L.burning.until) { S.events.push({ type: 'drop', lane: L.i, ball: L.burning.id }); L.burning = null; }
    if (inp && inp.throw) throwBack(S, L);
    if (L.kind === 'bot' || !inp) botHands(S, L); else for (let k = 0; k < 2; k++) { L.hands[k].x = clamp(inp.hands[k].x, -HX, HX); L.hands[k].y = clamp(inp.hands[k].y, Y0, Y1); }
    if (S.rules) S.rules.tick(S, L, t); else if (t < (S.storm ? ROUND - 1.2 : ROUND - 3) && t >= L.nextAt) spawn(S, L, t);
    for (const b of L.balls) {
      if (b.state === 'run' && t >= b.hitAt) { b.state = 'fly'; S.events.push({ type: 'hit', lane: L.i, ball: b }); }
      if (b.state === 'fly') {
        const arr = arriveAt(b);
        if (t >= arr - WINDOW.before && !b.touched) {
          const c = contact(L, b); if (c.dist < b.best) b.best = c.dist;
          if (c.hit && t <= arr + WINDOW.after + 1e-9) { b.touched = true; b.caughtAt = t; b.perfect = c.dist <= (b.kind === 'heavy' ? 0.3 : PERFECT_R); S.events.push({ type: 'save', lane: L.i, ball: b, perfect: b.perfect }); settle(S, L, b, true); }
        }
        if (!b.touched && t > arr + WINDOW.after) { b.state = 'done'; S.events.push({ type: 'miss', lane: L.i, ball: b }); settle(S, L, b, false); }
      }
    }
    L.balls = L.balls.filter((b) => !(b.state === 'done' && t > arriveAt(b) + 0.75) && !(b.touched && t > arriveAt(b) + 1.0));
  }
  if (S.rules) { if (S.rules.over(S)) S.over = true; return S; }
  if (t >= ROUND && S.lanes.every((L) => L.balls.every((b) => b.touched || b.state === 'done' || b.state === 'saved'))) S.over = true;
  if (t >= ROUND + 6) S.over = true;
  return S;
}

/** how far the hands are from the ball at its arrival point, and whether that is a catch: one hand for a normal or golden ball, both hands together for a heavy one */
export function contact(L, b) {
  const G = L.grip || 1, d = L.hands.map((h) => Math.hypot(h.x - b.tx, h.y - b.ty));
  if (b.kind === 'heavy') { const apart = Math.hypot(L.hands[0].x - L.hands[1].x, L.hands[0].y - L.hands[1].y), dm = (d[0] + d[1]) / 2; return { hit: d[0] <= HEAVY_R * G && d[1] <= HEAVY_R * G && apart <= HEAVY_APART, dist: dm }; }
  const dm = Math.min(d[0], d[1]); return { hit: dm <= HAND_R * G, dist: dm };
}

function settle(S, L, b, saved) {
  if (b.counted) return; b.counted = true;
  if (saved) {
    L.combo++; L.best = Math.max(L.best, L.combo); L.saves++; if (b.perfect) L.perfect++; if (b.kind === 'heavy') L.heavySaved++;
    L.mult = Math.min(4, 1 + 0.5 * Math.floor(L.combo / 3)); const lvn = L.lvl;
    const base = b.kind === 'golden' ? 60 : (8 + 4 * lvn) * (b.kind === 'heavy' ? 2 : 1), pts = (Math.round(base * L.mult) + (b.perfect ? 4 + 2 * lvn : 0)) * (S.t >= S.stormFrom ? 2 : 1); L.score += pts;
    if (L.armed && !L.burning) { const h0 = L.hands[0], h1 = L.hands[1]; L.burning = { id: b.id, kind: b.kind, x: b.tx, y: b.ty, since: S.t, until: S.t + BURN_TIME }; L.armed = false; S.events.push({ type: 'burn', lane: L.i, ball: b, since: S.t, until: S.t + BURN_TIME }); }
    if (L.combo % 3 === 0 && !L.burning && !S.rules?.noBurn) L.armed = true; b.points = pts; b.state = 'saved';
  } else { L.combo = 0; L.mult = 1; L.misses++; b.points = 0; }
  L.history.push({ saved, perfect: !!b.perfect, t: S.t, kind: b.kind, dist: b.best }); S.rules?.settled?.(S, L, b, saved);
}

// ---------- bots: three strengths; they see the announced ring, take a reaction time, then move their hands like a person ----------
export function botHands(S, L) {
  const k = L.skill, t = S.t; if (!L.bot) L.bot = { err: null, err2: null, thr: null };
  if (L.burning) { if (L.bot.thr == null || L.bot.thr.id !== L.burning.id) L.bot.thr = { id: L.burning.id, at: L.burning.since + 0.4 + (1 - k) * 0.8, go: S.rng() < 0.7 * k }; if (L.bot.thr.go && t >= L.bot.thr.at) throwBack(S, L); }
  const bot = L.bot, live = L.balls.filter((b) => !b.touched && b.state !== 'done').sort((a, b) => arriveAt(a) - arriveAt(b));
  const react = 0.95 - 0.65 * k, speed = HV * (0.4 + 0.5 * k) * DT, targets = [null, null], seen = (b) => (b.hide ? b.showAt : b.runAt) + react <= t, sg = (0.8 * (1 - k) + 0.13) * 0.5;
  if (live.length) {
    const first = live[0];
    if (seen(first)) { const R = ringAt(first, t - 0.12);
      if (!bot.err || bot.err.id !== first.id) bot.err = { id: first.id, ex: gauss(S.rng) * sg, ey: gauss(S.rng) * sg, lazy: S.rng() < (1 - k) * 0.4 }; if (first.soft) bot.err = { id: first.id, ex: 0, ey: 0, lazy: false };
      if (!bot.err.lazy) {
        if (first.kind === 'heavy') { targets[0] = { x: R.x - 0.28 + bot.err.ex, y: R.y + bot.err.ey }; targets[1] = { x: R.x + 0.28 + bot.err.ex, y: R.y + bot.err.ey }; }
        else {
          const hand = R.x < 0 ? 0 : 1; targets[hand] = { x: R.x + bot.err.ex, y: R.y + bot.err.ey };
          const second = live[1]; if (second && second.kind !== 'heavy' && seen(second)) { if (!bot.err2 || bot.err2.id !== second.id) bot.err2 = { id: second.id, ex: gauss(S.rng) * sg, ey: gauss(S.rng) * sg }; const Q = ringAt(second, t - 0.12); targets[1 - hand] = { x: Q.x + bot.err2.ex, y: Q.y + bot.err2.ey }; }
        }
      }
    }
  }
  for (let i = 0; i < 2; i++) { const to = targets[i] || REST[i], h = L.hands[i], dx = to.x - h.x, dy = to.y - h.y, d = Math.hypot(dx, dy) || 1, m = Math.min(d, speed); h.x += dx / d * m; h.y += dy / d * m; }
}
const gauss = (r) => { let u = 0; while (!u) u = r(); const v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

export const summary = (S) => S.lanes.map((L) => ({ lane: L.i, score: L.score, saves: L.saves, thrown: L.thrown, rate: L.thrown ? L.saves / L.thrown : 0, best: L.best, perfect: L.perfect, heavyThrown: L.heavyThrown, heavySaved: L.heavySaved }));
