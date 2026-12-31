// Beach Keeper: the throwers and the ways to play. No page, no 3D, seeded like core.js.
//   newMatch({ seed, lanes, rules: ladder(stage, { easy, help }) | storm({ easy }) | today(day, { easy }) | shootout({ cpu }) })
// Six throwers. Each has a throw of his own and a temper that changes what he does next, so you can read him.
import { REST, SPIKER_X, SPIKER_Z, SPIKE_Y, HX, reachable, ringAt, arriveAt } from './core.js';
import { mulberry32 } from '../kit/rng.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, u) => a + (b - a) * u;
export const CAST = {
  lola: { name: 'LOLA LOB', shot: 'lob', says: 'HIGH AND SLOW', temper: 'NEVER IN A HURRY' },
  ray: { name: 'ROCKET RAY', shot: 'smash', says: 'FAST AND FLAT', temper: 'EVERY CATCH MAKES HIM ANGRY' },
  bo: { name: 'BIG BO', shot: 'heavy', says: 'BOTH HANDS!', temper: 'CATCH IT AND HE GOES AGAIN' },
  curly: { name: 'CURLY SUE', shot: 'curve', says: 'THE RING SLIDES', temper: 'LEFT, THEN RIGHT, THEN LEFT' },
  pip: { name: 'SNEAKY PIP', shot: 'fake', says: 'THE FIRST RING LIES', temper: 'FAKES TWICE, THEN PLAYS FAIR' },
  cap: { name: 'CAPTAIN SALT', shot: 'pair', says: 'TWO BALLS AT ONCE', temper: 'ONE BALL, THEN TWO' },
};
export const WHO = Object.keys(CAST);
const SHOT = { plain: { f: 1, run: 0.95 }, smash: { f: 0.82, run: 0.8 }, heavy: { f: 1.2, run: 1.15 }, lob: { f: 1.5, run: 1 }, curve: { f: 1.2, run: 1 }, fake: { f: 1.25, run: 1.05 }, pair: { f: 1.12, run: 1.1 } };

/** One ball on its way: thrower `sp`, his shot, the place (tx, ty), when he hits it and how long it flies. */
export function launch(S, L, o) {
  const T = o.flight, x0 = SPIKER_X[o.sp] + (o.dx || 0), kind = o.kind || (o.shot === 'heavy' ? 'heavy' : 'normal');
  const b = { id: ++S.nextId, lane: L.i, kind, shot: o.shot, spiker: o.sp, x0, y0: SPIKE_Y, vx: (o.tx - x0) / T, vy: (o.ty - SPIKE_Y) / T + 4.9 * T, wind: 0, tx: o.tx, ty: o.ty, hitAt: o.hitAt, flight: T, feint: false, runAt: o.hitAt - o.run, state: 'run', best: 9, touched: false, perfect: false, bend: o.bend || 0, fx: o.fx ?? o.tx, fy: o.fy ?? o.ty, hide: !!o.hide, showAt: o.showAt ?? o.hitAt - o.run, who: o.who, mood: o.mood || 0, soft: !!o.soft };
  L.balls.push(b); L.thrown++; if (kind === 'heavy') L.heavyThrown++; S.events.push({ type: 'run', lane: L.i, ball: b }); return b;
}

/** The generator of the ladder, the storm and today's game. d = { base, gap, amp, yLo, yHi, air, gold }: seconds of flight, seconds between balls, how far out, how low and high, balls in the air, share of golden balls. */
function generator(who, dial) {
  const R = {
    who: [...who], fired: 0, mood: {}, side: {}, count: {}, rest: {}, lastSp: -1, row: 0, again: -1, lastGold: -99, grip: 1,
    dial, more: () => true,
    begin(S) { for (const L of S.lanes) L.nextAt = 1.0; },
    tick(S, L, t) {
      if (t < L.nextAt || L.burning || !R.more(S)) return; const d = R.dial(S), rng = S.rng;
      const here = R.who.map((w, i) => i).filter((i) => R.who[i] && L.spikers[i].out <= t && !(R.rest[i] > t));
      if (!here.length) { L.nextAt = t + 0.25; return; }
      if (L.balls.filter((b) => !b.touched && b.state !== 'done').length >= d.air) { L.nextAt = t + 0.12; return; }
      const M = R.must, want = M && (R.sent || 0) < Math.ceil((M.n + 1) * (R.fired + 1) / M.of), last = M && M.n - (R.sent || 0) >= R.left(S), bo = M?.what === 'heavy' ? R.who.indexOf('bo') : -1; if (last && bo >= 0 && !here.includes(bo)) { L.nextAt = t + 0.25; return; }   // what the star or the wish asks for has to come: spread over the round, one more than needed
      let sp = here[(rng() * here.length) | 0]; if (sp === R.lastSp && R.row >= 2 && here.length > 1) sp = here[(here.indexOf(sp) + 1) % here.length];
      if (R.again >= 0 && here.includes(R.again)) sp = R.again; R.again = -1; if (want && here.includes(bo)) sp = bo; R.row = sp === R.lastSp ? R.row + 1 : 1; R.lastSp = sp;
      const w = R.who[sp], n = (R.count[w] = (R.count[w] || 0) + 1), mood = R.mood[w] || 0; let shot = CAST[w].shot;
      if (w === 'pip' && n % 3 === 0) shot = 'plain'; if (w === 'cap' && (n % 2 || R.left?.(S) < 2)) shot = 'plain';
      const due = want && M.what === 'golden'; if (due) shot = 'plain'; const gold = due || d.gold && shot === 'plain' && t - R.lastGold > 9 && rng() < d.gold; if (gold) R.lastGold = t; if (M && (gold ? 'golden' : shot) === M.what) R.sent = (R.sent || 0) + 1;
      const q = SHOT[shot], flight = Math.max(0.8, d.base * q.f * (w === 'ray' ? 1 - 0.07 * mood : 1)), run = q.run * (d.run || 1), least = shot === 'heavy' ? 1.15 : d.least || 0.75;
      const arrive = Math.max(t + run + flight, L.lastArrive + least), gap = arrive - L.lastArrive;
      const spot = (g, off) => { let x = 0, y = 1, ok = false; for (let k = 0; k < 40 && !ok; k++) { x = (rng() * 2 - 1) * d.amp; y = gold ? lerp(1.75, 1.9, rng()) : shot === 'smash' ? lerp(d.yLo, lerp(d.yLo, d.yHi, 0.6), rng()) : shot === 'heavy' ? lerp(Math.max(0.95, d.yLo), Math.min(1.6, d.yHi), rng()) : shot === 'lob' ? lerp(1.0, d.yHi, rng()) : lerp(d.yLo, d.yHi, rng()); ok = reachable(L.lastX, L.lastY, x, y, g) && (!off || Math.hypot(x - off.x, y - off.y) >= 1.0); }
        if (!ok) { x = L.lastX + clamp(x - L.lastX, -0.5, 0.5); y = clamp(L.lastY + clamp(y - L.lastY, -0.4, 0.4), d.yLo, d.yHi); if (off && Math.hypot(x - off.x, y - off.y) < 1) x = off.x + (off.x > 0 ? -1 : 1); } return { x, y }; };
      const p = spot(gap), more = {};
      if (shot === 'curve') { const s = (R.side[w] = -(R.side[w] || -1)); more.bend = -s * Math.min(0.85, HX - 0.05 + s * p.x); }   // where the ring starts; it slides to the side whose turn it is
      if (shot === 'fake') { more.fx = clamp(p.x + (p.x > 0 ? -1.05 : 1.05), -1.25, 1.25); more.fy = clamp(1.75 - (p.y - 0.62), 0.75, 1.7); }
      const B = { sp, who: w, mood, shot, run, dx: (rng() - 0.5) * 0.3, hitAt: arrive - flight, flight, tx: p.x, ty: p.y, kind: gold ? 'golden' : undefined, ...more };
      launch(S, L, B); R.fired++; L.lastArrive = arrive; L.lastX = p.x; L.lastY = p.y; let extra = 0;
      if (shot === 'pair') { const p2 = spot(0.9, p); launch(S, L, { ...B, hitAt: B.hitAt + 0.3, tx: p2.x, ty: p2.y, dx: -B.dx }); R.fired++; L.lastArrive = arrive + 0.3; L.lastX = p2.x; L.lastY = p2.y; extra = 0.45; }
      L.nextAt = t + d.gap * (shot === 'heavy' ? 1.15 : 1) + extra + rng() * 0.25;
    },
    settled(S, L, b, saved) {
      const w = b.who, i = b.spiker, was = R.mood[w] || 0;
      if (w === 'ray') R.mood[w] = saved ? Math.min(3, was + 1) : 0;
      if (w === 'bo') { if (saved) R.again = i; else { R.rest[i] = S.t + 1.6; } }
      S.events.push({ type: 'mood', spiker: i, who: w, saved, mood: R.mood[w] || 0 }); R.after?.(S, L, b, saved);
    },
    over: (S) => !R.more(S) && S.lanes.every((L) => L.balls.every((b) => b.touched || b.state === 'done')),
  }; return R;
}

// ---------- THE LADDER: ten stages, three stars each. The first star (and the next stage) = enough catches; the second = nearly all; the third = something special ----------
// goal: [what, how many]: throws = burning balls thrown back, perfect = catches in the middle of the palm, combo = catches in a row, heavy, golden
export const STAGES = [
  { name: 'MEET LOLA LOB', new: 'lola', who: [null, 'lola', null], balls: 8, win: 4, two: 7, goal: ['combo', 4] },
  { name: 'MEET ROCKET RAY', new: 'ray', who: ['ray', null, 'lola'], balls: 10, win: 5, two: 8, goal: ['throws', 1] },
  { name: 'MEET BIG BO', new: 'bo', who: ['lola', 'bo', null], balls: 10, win: 5, two: 8, goal: ['heavy', 3] },
  { name: 'HOT, HIGH, HEAVY', who: ['ray', 'bo', 'lola'], balls: 12, win: 7, two: 10, goal: ['throws', 2] },
  { name: 'MEET CURLY SUE', new: 'curly', who: ['curly', null, 'ray'], balls: 12, win: 7, two: 10, goal: ['perfect', 4] },
  { name: 'MEET SNEAKY PIP', new: 'pip', who: ['lola', 'pip', null], balls: 12, win: 7, two: 10, goal: ['combo', 7] },
  { name: 'THE TRICKSTERS', who: ['pip', 'bo', 'curly'], balls: 14, win: 8, two: 12, goal: ['throws', 2] },
  { name: 'MEET CAPTAIN SALT', new: 'cap', who: ['ray', 'cap', null], balls: 14, win: 8, two: 12, goal: ['golden', 1] },
  { name: 'HARD AND FAST', who: ['ray', 'curly', 'cap'], balls: 16, win: 10, two: 14, goal: ['combo', 9] },
  { name: 'THE LAST WAVE', who: ['bo', 'cap', 'pip'], balls: 20, win: 13, two: 18, goal: ['perfect', 8] },
];
export const GOALS = { throws: (n) => (n > 1 ? `THROW ${n} BALLS BACK` : 'THROW A BALL BACK'), perfect: (n) => `${n} PERFECT CATCHES`, combo: (n) => `${n} IN A ROW`, heavy: (n) => `CATCH ${n} BIG BALLS`, golden: () => 'CATCH A GOLDEN BALL', saves: (n) => `CATCH ${n}` };
export const done = (L, [what, n]) => ({ throws: L.throws, perfect: L.perfect, combo: L.best, heavy: L.heavySaved, golden: L.goldSaved || 0, saves: L.saves }[what] || 0) >= n;
/** easy: slower, a bigger hand, fewer catches asked. help 0..2: grows after lost tries at the same stage, so nobody is stuck. */
export function ladder(i, { easy = false, help = 0 } = {}) {
  const s = STAGES[i], u = i / (STAGES.length - 1), slow = (easy ? 1.22 : 1) * (1 + 0.07 * help), d = { base: lerp(1.6, 1.1, u) * slow, gap: lerp(1.95, 1.2, u) * (easy ? 1.12 : 1), amp: lerp(0.75, 1.3, u) * (easy ? 0.9 : 1), yLo: Math.max(easy || help ? 0.77 : 0, lerp(0.8, 0.64, u)), yHi: lerp(1.4, 1.75, u), air: easy ? 2 : 3, gold: s.goal[0] === 'golden' ? 0.6 : i > 3 ? 0.12 : 0, least: easy ? 0.95 : 0.75, run: easy ? 1.1 : 1 };
  const R = generator(s.who, () => d); R.left = () => s.balls - R.fired; R.must = { what: s.goal[0], n: s.goal[1], of: s.balls };
  return Object.assign(R, { mode: 'ladder', stage: i, balls: s.balls, win: Math.max(3, s.win - (easy ? Math.ceil(s.win * 0.2) : 0) - help), two: s.two - (easy ? 1 : 0), goal: s.goal, grip: (easy ? 1.3 : 1) * (1 + 0.06 * help), more: () => R.fired < s.balls,
    after(S, L, b, saved) { if (saved && b.kind === 'golden') L.goldSaved = (L.goldSaved || 0) + 1; },
    stars: (L) => { const a = L.saves >= R.win; return [a, L.saves >= R.two, a && done(L, s.goal)]; } });
}

// ---------- THE STORM: three hearts, balls until they are gone. A ball thrown back brings a heart back. Every wave a thrower is relieved ----------
export const WAVE = 12, STORM_STARS = [20, 40, 70];
export function storm({ easy = false, seed = 1 } = {}) {
  const pick = mulberry32(seed + 77), lives = easy ? 5 : 3, deck = ['ray', 'lola', 'curly']; let wave = 0;
  const R = generator(deck, (S) => { const u = clamp(S.t / 100, 0, 1), k = (easy ? 1.2 : 1) * (1 - 0.3 * clamp((S.t - 100) / 100, 0, 1)); return { base: lerp(1.5, 0.98, u) * k, gap: lerp(1.75, 0.85, u) * k, amp: lerp(0.8, 1.35, u), yLo: 0.66, yHi: lerp(1.4, 1.75, u), air: S.t < 24 ? 2 : 3, gold: 0.1, least: lerp(0.85, 0.6, u) * k, run: lerp(1, 0.85, u) }; });
  return Object.assign(R, { mode: 'storm', hearts: lives, max: lives, grip: easy ? 1.25 : 1, wave: 0, more: () => R.hearts > 0,
    after(S, L, b, saved) { if (!saved) { R.hearts = Math.max(0, R.hearts - 1); S.events.push({ type: 'heart', n: -1 }); } if (saved && b.kind === 'golden') L.goldSaved = (L.goldSaved || 0) + 1; },
    tick0: R.tick, tick(S, L, t) { while (L.throws > (R.paid || 0)) { R.paid = (R.paid || 0) + 1; if (R.hearts < R.max && R.hearts > 0) { R.hearts++; S.events.push({ type: 'heart', n: 1 }); } }
      const w = Math.floor(t / WAVE); if (w > wave) { wave = R.wave = w; const slot = w % 3, rest = WHO.filter((x) => !R.who.includes(x)); R.who[slot] = rest[(pick() * rest.length) | 0]; R.rest[slot] = t + 1.2; S.events.push({ type: 'wave', n: w + 1, spiker: slot, who: R.who[slot] }); }
      R.tick0(S, L, t); },
    over: () => R.hearts <= 0, stars: (L, t) => STORM_STARS.map((s) => t >= s) });
}

// ---------- TODAY: one game a day, the same for everybody: three throwers and one wish; days in a row are counted ----------
export const dayOf = (d = new Date()) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
export const dayBefore = (day) => dayOf(new Date(Math.floor(day / 10000), Math.floor(day / 100) % 100 - 1, day % 100 - 1));
const WISH = [['saves', 9], ['combo', 5], ['throws', 1], ['perfect', 3], ['heavy', 2]];
const EASIER = { saves: 10, combo: 5, throws: 1, perfect: 2, heavy: 4 };   // the wish on EASY: clumsy hands get it about six times in ten within three tries (M12)
export function todays(day, easy = false) { const r = mulberry32(day), deck = WHO.map((w) => [r(), w]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), wish = WISH[(r() * WISH.length) | 0], who = deck.slice(0, 3); const need = { heavy: 'bo', throws: 'ray' }[wish[0]]; if (need && !who.includes(need)) who[1] = need; return { day, who, wish: easy ? [wish[0], EASIER[wish[0]]] : wish, balls: easy && wish[0] === 'throws' ? 20 : 14 }; }
/** help 0..2: tries already lost today; each makes the balls 7 % slower and the hand 6 % larger. */
export function today(day, { easy = false, help = 0 } = {}) {
  const T = todays(day, easy), k = (easy ? 1.22 : 1) * (1 + 0.07 * help), d = { base: 1.4 * k, gap: 1.6 * (easy ? 1.12 : 1), amp: easy ? 0.9 : 1.05, yLo: 0.77, yHi: 1.6, air: 3, gold: 0.15, least: easy ? 0.95 : 0.8 }, R = generator(T.who, () => d); R.left = () => T.balls - R.fired; R.must = { what: T.wish[0], n: T.wish[1], of: T.balls };
  return Object.assign(R, { mode: 'today', balls: T.balls, goal: T.wish, grip: (easy ? 1.3 : 1) * (1 + 0.06 * help), more: () => R.fired < T.balls, stars: (L) => [done(L, T.wish)] });
}

// ---------- SHOOT-OUT: one throws, one keeps, five balls each, then you change over. Level: one more each, at most three times ----------
export const EACH = 5, THINK = 7;
export function shootout({ cpu = false, easy = false, seed = 1 } = {}) {
  const r = mulberry32(seed + 5), deck = ['ray', 'lola', 'bo', 'curly', 'pip'].map((w) => [r(), w]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const R = {
    mode: 'shootout', who: deck.slice(0, 3), noBurn: true, grip: 1, cpu, thrower: 0, half: 0, n: 0, goals: [0, 0], marks: [[], []], phase: 'aim', since: 0, plan: null, extra: 0,
    begin(S) { R.dress(S); },
    get keeper() { return 1 - R.thrower; },
    dress(S) { const L = S.lanes[0]; if (cpu) { L.kind = R.keeper === 1 ? 'bot' : 'human'; L.skill = easy ? 0.4 : 0.5; } L.grip = easy && R.keeper === 0 ? 1.25 : 1; },
    /** The thrower's word: thrower sp aims at ax (-1 left .. 1 right), ay (0 low .. 1 high) of the goal. */
    shoot(S, sp, ax, ay, soft = false) {
      if (R.phase !== 'aim' || !R.who[sp]) return false; const L = S.lanes[0], shot = soft ? 'plain' : CAST[R.who[sp]].shot, q = SHOT[shot], flight = (soft ? 1.7 : 1.12) * q.f * (easy && R.keeper === 0 ? 1.15 : 1), hitAt = S.t + q.run * 0.9, at = S.lanes[0].hands[S.lanes[0].hands[0].y > S.lanes[0].hands[1].y ? 0 : 1], tx = soft ? clamp(at.x, -0.6, 0.6) : clamp(ax, -1, 1) * 1.25, ty = soft ? clamp(at.y, 0.8, 1.2) : lerp(shot === 'heavy' ? 0.95 : 0.66, 1.7, clamp(ay, 0, 1)), s = tx > 0 ? 1 : -1;
      launch(S, L, { sp, who: R.who[sp], shot, run: q.run * 0.9, hitAt, flight, tx, ty, hide: !soft, showAt: soft ? S.t : shot === 'fake' ? hitAt - 0.45 : shot === 'lob' ? hitAt + 0.45 * flight : hitAt, soft, bend: -s * 0.85, fx: clamp(-tx - s * 0.2, -1.2, 1.2), fy: clamp(2.35 - ty, 0.75, 1.65) });
      R.phase = 'ball'; R.n++; return true;
    },
    tick(S, L, t) {
      if (R.phase === 'aim') { if (cpu && R.thrower === 1) { R.plan ||= { at: t + 0.9 + S.rng() * 0.8, sp: (S.rng() * 3) | 0, x: S.rng() * 2 - 1, y: S.rng() }; if (t >= R.plan.at) { R.shoot(S, R.plan.sp, R.plan.x, R.plan.y); R.plan = null; } } else if (t - R.since > THINK) R.shoot(S, 1, 0, 0.45, true); }   // who thinks too long throws a soft one, straight at the keeper
      else if (R.phase === 'wait' && t >= R.go) { R.phase = 'aim'; R.since = t; R.dress(S); S.events.push({ type: 'aim', who: R.thrower }); }
    },
    settled(S, L, b, saved) {
      R.marks[R.thrower].push(saved ? 0 : 1); if (!saved) R.goals[R.thrower]++; S.events.push({ type: 'mood', spiker: b.spiker, who: b.who, saved, mood: 0 });
      const per = R.extra ? 1 : EACH; R.phase = 'wait'; R.go = S.t + 1.1;
      if (R.n >= per) { R.n = 0; if (R.half === 0) { R.half = 1; R.thrower = 1 - R.thrower; R.go = S.t + 2.6; S.events.push({ type: 'swap', who: R.thrower }); } else if (R.goals[0] !== R.goals[1] || R.extra >= 3) { R.phase = 'over'; } else { R.extra++; R.half = 0; R.thrower = 1 - R.thrower; R.go = S.t + 2.6; S.events.push({ type: 'extra', who: R.thrower }); } }
    },
    over: (S) => R.phase === 'over' && S.lanes[0].balls.every((b) => S.t > arriveAt(b) + 0.6),
    winner: () => (R.goals[0] === R.goals[1] ? -1 : R.goals[0] > R.goals[1] ? 0 : 1),
  }; return R;
}

// ---------- what is kept: stars, tries, the storm's best, today's days in a row; and the gloves that stars buy ----------
export const GLOVES = [{ name: 'BARE HANDS', at: 0 }, { name: 'SEA BLUE', at: 3, skin: 0x2f8fe0, band: 0xffffff }, { name: 'FIRE RED', at: 8, skin: 0xe23b2a, band: 0xffd23a }, { name: 'LIME', at: 14, skin: 0x8ed12c, band: 0x1d4f2a }, { name: 'NIGHT', at: 20, skin: 0x3a3560, band: 0x59e0ff }, { name: 'PURE GOLD', at: 27, skin: 0xffc020, band: 0xfff4c0 }];
export const fresh = () => ({ v: 1, stars: STAGES.map(() => 0), lost: STAGES.map(() => 0), storm: 0, stormStars: 0, day: 0, streak: 0, tried: 0, tries: 0, easy: false, glove: 0, wins: 0 });
export function load(text) { const n = fresh(); try { const o = JSON.parse(text); if (o && o.v === 1) for (const k in n) if (Array.isArray(n[k])) n[k] = n[k].map((_, i) => Math.max(0, +o[k]?.[i] || 0)); else if (typeof o[k] === typeof n[k]) n[k] = o[k]; } catch { /* a broken save is a new one */ } return n; }
const bits = (m) => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1);
export const starsOf = (P, i) => bits(P.stars[i]), total = (P) => P.stars.reduce((a, m) => a + bits(m), 0) + bits(P.stormStars), open = (P, i) => i === 0 || !!(P.stars[i - 1] & 1);
export const nextStage = (P) => { const i = P.stars.findIndex((m) => !(m & 1)); if (i >= 0) return i; const j = P.stars.findIndex((m) => m !== 7); return j >= 0 ? j : STAGES.length - 1; };
/** A finished round goes into the save. Says what is new: { stars:[..], got (stars new), pass, best, streak, glove }. */
export function settleRound(P, S, L) {
  const R = S.rules, before = total(P), out = { stars: [], got: 0, pass: true };
  if (R.mode === 'ladder') { out.stars = R.stars(L); out.pass = out.stars[0]; P.stars[R.stage] |= out.stars.reduce((m, s, i) => m | (s ? 1 << i : 0), 0); P.lost[R.stage] = out.pass ? 0 : P.lost[R.stage] + 1; }
  else if (R.mode === 'storm') { out.stars = R.stars(L, S.t); out.pass = out.stars[0]; out.best = S.t > P.storm && P.storm > 0; P.storm = Math.max(P.storm, Math.floor(S.t)); P.stormStars |= out.stars.reduce((m, s, i) => m | (s ? 1 << i : 0), 0); }
  else if (R.mode === 'today') { out.stars = R.stars(L); out.pass = out.stars[0]; if (P.tried !== R.day) { P.tried = R.day; P.tries = 0; } P.tries = out.pass ? 0 : P.tries + 1; if (out.pass && P.day !== R.day) { P.streak = P.day === dayBefore(R.day) ? P.streak + 1 : 1; P.day = R.day; } out.streak = P.streak; }
  out.got = total(P) - before; out.glove = GLOVES.findIndex((g) => g.at > before && g.at <= total(P)); if (out.glove > 0) P.glove = out.glove; return out;
}
export { ringAt, REST };
