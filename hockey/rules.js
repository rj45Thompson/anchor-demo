// The rules of Chunky Puck: no page, no 3D, no clock of its own. One call of step() is 1/60 s; the same seed and the same inputs give the same match.
//   const m = newMatch({ seed, speed: 3, minutes: 7, level: 1, lineups: [[0,1,1,2],[1,1,1,1]], seats: [{ team: 0 }] });
//   step(m, [{ x, z, a, b }]);   m.ev holds what happened in this step ({ k: 'goal', ... }); the view only reads.
// Team 0 attacks +x, team 1 attacks -x. x runs along the rink, z across it, y up. One unit is about half a player.
import { mulberry32 } from '../kit/rng.js';

export const DT = 1 / 60;
export const RINK = { L: 24, W: 10, R: 5.2, goalX: 19.4, goalW: 1.75, goalH: 1.4, goalD: 1.35, zone: 7.5, crease: 2.7 };
export const THIN = 0, MID = 1, HEAVY = 2;
export const TYPES = [
  { id: 'thin', max: 9.3, acc: 27, shot: 0.8, mass: 0.7, face: 1.4, mash: 0.86, down: 1.35, stop: 13, kick: 0.6 },
  { id: 'mid', max: 7.9, acc: 21, shot: 1.0, mass: 1.0, face: 1.0, mash: 1.0, down: 1.15, stop: 9.5, kick: 0.45 },
  { id: 'heavy', max: 6.6, acc: 15.5, shot: 1.26, mass: 1.55, face: 0.72, mash: 1.18, down: 0.95, stop: 6, kick: 0.2 },
];
export const SPEEDS = [0.72, 0.86, 1, 1.15, 1.32];        // game speed 1 to 5
export const MINUTES = [7, 10, 15];                       // per period
export const CLOCK = 5;                                   // game seconds per real second: a 7 minute period is 84 s of play
export const PENALTY = 120;                               // game seconds in the box
export const LEVELS = [
  { v: 0.9, press: 4.4, check: 1.2, shootR: 9.5, charge: 0.6, aim: 0.42, goalie: 3.2, pass: 0.8, lag: 0.26 },
  { v: 0.955, press: 5.5, check: 1.8, shootR: 10.6, charge: 0.68, aim: 0.6, goalie: 4.55, pass: 1.1, lag: 0.21 },
  { v: 0.98, press: 5.9, check: 2.1, shootR: 11.9, charge: 0.82, aim: 0.66, goalie: 4.75, pass: 1.5, lag: 0.147 },
];
/** a level may lie between two of them (the cup uses that) */
export function levelOf(v) { const i = Math.max(0, Math.min(2, Math.floor(v))), k = Math.min(2, Math.max(0, v)) - i; if (!k) return LEVELS[i]; const a = LEVELS[i], b = LEVELS[i + 1], o = {}; for (const n of Object.keys(a)) o[n] = a[n] + (b[n] - a[n]) * k; return o; }
export const HELP = { front: 0.4, even: 0.85, hit: 0.3, nil: 1, down: 0.3, dry: 1, most: 1, from: 0, k: 3 };
const pc = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** People against the computer get a hand: 0..1. Nobody is told; the rules stay the same for both sides.
 *  Below NORMAL: always some, more while losing or without a chance at goal, a little even in front. On NORMAL: only while overrun (far fewer shots than they have) and not in front. On HARD: never. */
export function helping(m, team) {
  const o = 1 - team, V = m.opt.levels[o], E = pc(1 - V), N = pc(2 - V); if (!N || !m.seats.some((q) => q.team === team) || m.seats.some((q) => q.team === o)) return 0;
  const lead = m.score[team] - m.score[o], down = Math.max(0, -lead), dry = Math.min(0.3, m.dry[team] / 40), hit = Math.max(0, m.score[o] - m.mark[o] - 1);
  const over = pc((m.shots[o] - m.shots[team] - HELP.from) / HELP.k);                             // 0: about as many shots as they have, 1: overrun
  const easy = (lead > 1 ? HELP.front * over : lead > 0 ? 0.4 : HELP.even) + down * 0.2 + (lead > 1 ? 0 : dry) + (hit + over) * HELP.hit, norm = lead > 0 ? 0 : over * (HELP.nil + down * HELP.down + dry * HELP.dry);
  return Math.max(E * pc(easy), N * Math.min(HELP.most, norm));
}
/** penalty shots: the computer's goalkeeper is slower to move and to see than in play, and its shooters pretend less often on the lower levels */
export const SO = { gk: [0.5, 0.5, 0.36], lag: [1.5, 1.7, 3.2], own: 0.85, deke: [0.3, 0.35, 0.4] };
const LV = (m, team) => Math.round(Math.max(0, Math.min(2, m.opt.levels[team])));
/** the same for penalty shots: below NORMAL always, on NORMAL more with every shot that went wrong */
function shootHelp(m, team) { const V = m.opt.levels[1 - team], miss = m.so.marks[team].filter((q) => !q).length; return m.seats.some((q) => q.team === team) && !m.seats.some((q) => q.team !== team) ? Math.max(pc(1 - V) * 0.5, pc(2 - V) * Math.min(0.75, miss * 0.25)) : 0; }
/** the computer's numbers right now */
function lv(m, team) {
  const L = levelOf(m.opt.levels[team]), H = m.help[1 - team]; if (!H) return L;
  return { ...L, v: L.v * (1 - 0.2 * H), press: L.press * (1 - 0.6 * H), check: L.check * (1 - 0.85 * H), shootR: L.shootR * (1 - 0.15 * H), charge: L.charge * (1 - 0.4 * H), aim: L.aim * (1 - 0.8 * H), goalie: L.goalie * (1 - 0.8 * H), lag: L.lag * (1 + 1.6 * H), wait: H };
}
export const SPOTS = [[0, 0], [-14, -5.4], [-14, 5.4], [14, -5.4], [14, 5.4]];
export const SHOTS = 5;
export const SLAP = 0.5;                                  // held this long or longer it is a slap shot: harder, wilder, a big swing. Below: a wrist shot

/** without the puck: a tap far from everybody is a burst of speed, the same tap close to a rival is a body check. Each burst costs wind, and wind comes back by itself. With the puck there is no burst. */
export const BURST = { far: 3.4, k: 1.34, acc: 1.7, t: 0.55, cost: 0.34, back: 0.2, cool: 0.12 };
/** the second button held without the puck: get between puck and goal, a little faster than usual, and poke at it. Tap tap tap still calls the team mates back */
export const GUARD = { after: 0.28, reach: 1.85, wait: 0.6, hit: 0.6 };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), hyp = Math.hypot, sgn = (v) => (v < 0 ? -1 : 1);
const angTo = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
export const dirOf = (team) => (team ? -1 : 1);
const ev = (m, k, o = {}) => m.ev.push({ k, ...o });
export const onIce = (s) => s.st !== 'box' && s.st !== 'away';
const able = (s) => s.st === 'skate' || s.st === 'windup';
const mates = (m, team) => m.s.filter((s) => s.team === team && onIce(s));
const seatsOf = (cmds, team) => cmds.filter((c) => c.team === team);

export function newMatch({ seed = 1, speed = 3, minutes = 7, level = 1, levels = null, lineups = [[0, 1, 1, 2], [0, 1, 1, 2]], seats = [], tie = null } = {}) {
  const m = {
    opt: { speed, minutes, level, levels: levels || [level, level] }, rnd: mulberry32(seed), h: DT * SPEEDS[clamp(speed, 1, 5) - 1], tick: 0, ev: [],
    phase: 'setup', t: 0, period: 1, clock: minutes * 60, score: [0, 0], shots: [0, 0], saves: [0, 0], checks: [0, 0], pens: [0, 0], fights: 0, icings: 0,
    noGoalie: false, sudden: false, winner: -1, why: 'start', spot: 0, center: [0, 0], swapHeld: [false, false], fo: null, battle: null, brawl: null, so: null, icing: null, lastTeam: -1, stuck: 0, scorer: -1,
    s: [],
    g: [0, 1].map((team) => ({ team, x: -dirOf(team) * (RINK.goalX - 0.95), z: 0, vz: 0, hold: 0, save: 0, fool: 0, foolZ: 0, seen: 0, seenT: 0 })),
    p: { x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, own: -1, gk: -1, from: -1, fromT: 0, shot: false, tried: 0, flip: false, inNet: false, to: -1, team: -1, x0: 0, power: 0 },
    seats: seats.map((q) => ({ team: q.team, c: -1, a: false, b: false, idle: 0, hold: 0, taps: [] })), gather: [0, 0], help: [0, 0], dry: [0, 0], mark: [0, 0], lane: [0, 1].map(() => ({ next: 0, side: 1, chase: -1, ours: false, at: new Map() })),
  };
  for (let i = 0; i < 8; i++) {
    const team = i >> 2;
    m.s.push({ i, team, role: i & 3, type: lineups[team][i & 3], x: 0, z: 0, vx: 0, vz: 0, dir: team ? Math.PI : 0, st: 'skate', t: 0, charge: 0, cool: 0, wind: 1, boost: 0, guard: 0, box: 0, touch: 0, plan: null, think: 0, dodge: 0, tx: 0, tz: 0, lane: -1, bare: false, one: null });
  }
  if (tie !== null) { m.score = [tie, tie]; m.period = 3; m.clock = 20; }   // a test page can begin just before the end of a tied match
  startSetup(m, 0, 'start');
  for (const s of m.s) { s.x = s.tx; s.z = s.tz; }
  return m;
}

// ---------- stops and face-offs
function startSetup(m, spot, why) {
  m.phase = 'setup'; m.t = 0; m.spot = spot; m.why = why; m.battle = m.brawl = m.icing = null; m.gather = [0, 0]; m.stuck = 0;
  const [sx, sz] = SPOTS[spot];
  Object.assign(m.p, { own: -1, gk: -1, vx: 0, vz: 0, vy: 0, shot: false, flip: false, inNet: false, from: -1, to: -1, team: -1, x: sx, z: sz, y: 6 });
  for (const s of m.s) if (onIce(s)) { s.st = 'skate'; s.t = 0; s.charge = 0; s.vx = s.vz = 0; s.plan = null; }
  for (const g of m.g) { g.hold = 0; g.save = 0; g.fool = 0; }
  m.fo = { wait: 0.5 + m.rnd() * 0.7, n: [0, 0], t: 0, drop: false };
  lineUp(m);
}
function lineUp(m) {
  const [sx, sz] = SPOTS[m.spot], at = [[-1.9, -4.3], [-1.9, 4.3], [-7, 0]];
  for (let team = 0; team < 2; team++) {
    const d = dirOf(team), on = mates(m, team); if (!on.length) continue;
    let c = m.center[team]; while (!on.some((s) => s.role === c)) c = (c + 1) % 4; m.center[team] = c;
    on.filter((s) => s.role !== c).forEach((s, k) => { s.tx = clamp(sx + d * at[k][0], -21, 21); s.tz = clamp(sz + at[k][1], -8.6, 8.6); });
    const cs = on.find((s) => s.role === c); cs.tx = sx - d * 1.25; cs.tz = sz;
  }
  for (const q of m.seats) q.c = q.team * 4 + m.center[q.team];
  const used = new Set();
  for (const q of m.seats) { if (used.has(q.c)) { const f = mates(m, q.team).find((s) => !used.has(s.i)); if (f) q.c = f.i; } used.add(q.c); }
}
function whistle(m, why, spot, o = {}) { m.phase = 'whistle'; m.t = 0; m.next = spot; m.why = why; m.battle = null; ev(m, 'whistle', { why, ...o }); }
function nearSpot(x, z) { let b = 0, d = 1e9; SPOTS.forEach(([sx, sz], i) => { const q = hyp(x - sx, z - sz); if (q < d) { d = q; b = i; } }); return b; }

// ---------- one step
export function step(m, inputs = []) {
  m.ev = []; m.tick++; m.t += DT;
  const h = m.h, P = m.phase, cmds = readSeats(m, inputs);
  if (P === 'setup') setup(m, cmds);
  else if (P === 'play') play(m, cmds, h);
  else if (P === 'brawl') brawl(m, cmds, h);
  else if (P === 'shoot') shootout(m, cmds, h);
  else if (P === 'goal') { coast(m, h); movePuck(m, h, true); if (m.t > 3.6) { if (m.sudden) finish(m, m.goalBy); else startSetup(m, 0, 'goal'); } }
  else if (P === 'whistle') { coast(m, h); if (m.t > 1.7) startSetup(m, m.next, m.why); }
  else if (P === 'horn') { coast(m, h); movePuck(m, h, true); if (m.t > 2.2) afterPeriod(m); }
  else if (P === 'over') {                                                       // the winners skate to the middle
    for (const s of m.s) { const dx = s.tx - s.x, dz = s.tz - s.z, d = hyp(dx, dz); if (d > 0.3) { glide(m, s, dx / d, dz / d, h, Math.min(1, d / 2)); s.dir += angTo(s.dir, Math.atan2(dz, dx)) * 0.2; } else { s.vx *= 0.8; s.vz *= 0.8; s.dir += angTo(s.dir, Math.PI / 2) * 0.1; } s.x += s.vx * h; s.z += s.vz * h; s.t += h; }
  } else if (P === 'break' && (m.t > 14 || (m.t > 1.2 && cmds.some((c) => c.A || c.B)))) { m.period++; m.mark = [...m.score]; m.clock = m.opt.minutes * 60; startSetup(m, 0, 'period'); ev(m, 'period', { n: m.period }); }
  return m;
}
function readSeats(m, inputs) {
  return m.seats.map((q, i) => {
    const n = inputs[i] || {}, a = !!n.a, b = !!n.b; let x = +n.x || 0, z = +n.z || 0; const l = hyp(x, z);
    if (l > 1) { x /= l; z /= l; } if (l < 0.2) x = z = 0;
    const c = { x, z, a, b, A: a && !q.a, B: b && !q.b, seat: i, team: q.team }; q.a = a; q.b = b; return c;
  });
}
function setup(m, cmds) {
  const T = m.why === 'start' ? 0.9 : 1.25, f = m.fo;
  for (const c of cmds) {                                                       // who takes the face-off: the stick picks the next one
    const on = Math.abs(c.x) + Math.abs(c.z) > 0.6;
    if (on && !m.swapHeld[c.team] && !f.drop && m.t < T + 0.2) {
      const list = mates(m, c.team).map((s) => s.role), n = list.indexOf(m.center[c.team]);
      m.center[c.team] = list[(n + (c.x + c.z > 0 ? 1 : list.length - 1)) % list.length]; lineUp(m); m.t = Math.min(m.t, 0.6 * T); ev(m, 'swap', { team: c.team });
    }
    m.swapHeld[c.team] = on;
  }
  for (const s of m.s) if (onIce(s)) {
    const px = s.x, pz = s.z, r = m.t < T ? 1 - Math.pow(0.03, DT / Math.max(0.1, T - m.t)) : 0.3;
    s.x += (s.tx - s.x) * r; s.z += (s.tz - s.z) * r; s.vx = (s.x - px) / DT; s.vz = (s.z - pz) / DT; s.t += DT;
    s.dir += angTo(s.dir, hyp(s.vx, s.vz) > 1.5 ? Math.atan2(s.vz, s.vx) : s.team ? Math.PI : 0) * 0.2;
  }
  for (const g of m.g) g.z *= 0.9;
  if (m.t < T + f.wait) return;
  if (!f.drop) { f.drop = true; ev(m, 'drop'); }
  f.t += DT; m.p.y = Math.max(0, 1.6 - f.t * 9);
  for (let team = 0; team < 2; team++) {
    const s = m.s[team * 4 + m.center[team]], hum = seatsOf(cmds, team); let n = hum.filter((c) => c.A).length;
    if (!hum.length && m.rnd() < lv(m, team).press * 1.15 * DT) n = 1;
    if (n) { f.n[team] += n * TYPES[s.type].face; ev(m, 'fotap', { i: s.i }); }
  }
  if (f.t < 0.62) return;
  const r = [0, 1].map((i) => f.n[i] + m.rnd() * 1.1 * TYPES[m.s[i * 4 + m.center[i]].type].face), w = r[0] >= r[1] ? 0 : 1, c = m.s[w * 4 + m.center[w]];
  const back = mates(m, w).filter((s) => s !== c), to = back[Math.floor(m.rnd() * Math.min(2, back.length))] || c;
  m.phase = 'play'; m.t = 0; m.p.y = 0; ev(m, 'faceoff', { team: w, i: c.i }); launch(m, c, to.x - c.x, to.z - c.z, 11, { to: to.i });
}
function coast(m, h) { for (const s of m.s) if (onIce(s)) { glide(m, s, 0, 0, h, 1); tickState(s, h); } bodies(m, h, false); }

function play(m, cmds, h) {
  if (!m.sudden) m.clock -= DT * CLOCK;
  for (const s of m.s) if (s.box > 0) { s.box -= DT * CLOCK; if (s.box <= 0) { s.box = 0; s.st = 'skate'; s.t = 0; s.x = s.team ? 3.5 : -3.5; s.z = -9; s.vx = s.vz = 0; ev(m, 'free', { i: s.i }); } }
  for (const t of [0, 1]) { m.dry[t] += DT; m.help[t] = helping(m, t); }
  steer(m, cmds, h); bodies(m, h, true);
  if (m.battle) battle(m, cmds, h);
  if (m.phase !== 'play') return;
  goalies(m, cmds, h); movePuck(m, h, false);
  if (m.phase !== 'play') return;
  const p = m.p; if (p.own >= 0) first(m, m.s[p.own]);
  if (p.own < 0 && p.gk < 0 && hyp(p.vx, p.vz) < 0.4) { m.stuck += DT; if (m.stuck > 7) return whistle(m, 'dead', nearSpot(p.x, p.z)); } else m.stuck = 0;
  if (m.clock <= 0 && !m.sudden) { m.clock = 0; m.phase = 'horn'; m.t = 0; m.battle = null; ev(m, 'horn', { n: m.period }); }
}
function afterPeriod(m) {
  if (m.period < 3) { m.phase = 'break'; m.t = 0; for (const s of m.s) if (onIce(s)) { s.st = 'skate'; s.vx = s.vz = 0; } ev(m, 'break', { n: m.period }); return; }
  if (m.score[0] !== m.score[1]) return finish(m, m.score[0] > m.score[1] ? 0 : 1);
  m.phase = 'shoot'; m.so = { n: [0, 0], g: [0, 0], team: 0, marks: [[], []], st: 'ready', t: 0, i: -1 }; ev(m, 'shootout'); nextShooter(m);
}
function finish(m, w) {
  m.phase = 'over'; m.t = 0; m.winner = w; m.so = null;
  for (const s of m.s) { if (!onIce(s)) { s.x = (s.team ? 1 : -1) * (3 + s.role * 1.6); s.z = 3; } s.st = 'skate'; s.box = 0; s.vx = s.vz = 0; const a = (s.role / 3) * Math.PI; if (s.team === w) { s.tx = Math.cos(a) * 3.4; s.tz = -1.5 + Math.sin(a) * 2.4; } else { s.tx = -dirOf(s.team) * (8.5 + s.role * 1.5); s.tz = -4 + s.role * 1.4; } }
  Object.assign(m.p, { own: -1, gk: -1, x: 0, z: 0, y: 0, vx: 0, vz: 0 }); ev(m, 'over', { w });
}

// ---------- people
function first(m, s) {                                                         // a pass met by a swing
  const o = s.one; s.one = null; if (!o || m.tick - o.t > 3 || s.st !== 'skate') return; const d = dirOf(s.team), gx = d * RINK.goalX - s.x;
  if (gx * d > 1 && hyp(gx, s.z) < 15) { s.charge = 0.8; shoot(m, s, o.x, o.z, true); } else { s.st = 'windup'; s.t = 0; s.charge = 0; ev(m, 'windup', { i: s.i }); }
}
function steer(m, cmds, h) {
  const p = m.p, own = p.own >= 0 ? m.s[p.own] : null, by = new Map();
  for (const c of cmds) {
    const q = m.seats[c.seat], me = m.s[q.c]; q.idle = c.x || c.z || c.a || c.b ? 0 : q.idle + DT;
    const ours = own ? own.team === q.team : p.gk === q.team, gone = !me || !onIce(me);
    const pass = p.own < 0 && p.gk < 0 && p.to >= 0 && p.team === q.team && !p.shot;
    if (pass) {                                                                 // our own pass is on its way: hold the shot button and he hits it first time
      if (c.b && !m.seats.some((o) => o !== q && o.c === p.to)) { if (q.c !== p.to) { q.c = p.to; ev(m, 'switch', { i: p.to, seat: c.seat }); } m.s[p.to].one = { x: c.x, z: c.z, t: m.tick }; }
    } else if (!ours && c.B) {
      q.taps = q.taps.filter((t) => m.tick - t < 60); q.taps.push(m.tick);
      if (q.taps.length >= 3) { if (m.gather[q.team] <= 0) ev(m, 'gather', { team: q.team }); m.gather[q.team] = 2.2; } else switchSeat(m, q);
    } else if (gone || (!ours && (q.idle > 0.7 || (me.st === 'down' && me.t < 0.5)))) switchSeat(m, q);
    q.hold = !ours && !pass && c.b && m.phase === 'play' ? q.hold + DT : 0; const man = q.c >= 0 ? m.s[q.c] : null;
    if (man && q.hold > GUARD.after && able(man)) { by.set(q.c, guard(m, man, c)); } else if (q.c >= 0) by.set(q.c, c);
    if (p.gk === q.team && c.A && m.g[q.team].hold > 0.15) goaliePass(m, q.team, c.x, c.z);
  }
  m.gather[0] -= DT; m.gather[1] -= DT;
  for (const s of m.s) {
    if (!onIce(s)) continue; tickState(s, h);
    if (m.battle && (m.battle.a === s.i || m.battle.d === s.i)) continue;
    act(m, s, s.one && s.one.t === m.tick ? { ...meet(m, s), a: false, b: false } : by.get(s.i) || brain(m, s, h), h);
  }
}
/** where a defender wants to be: on the line from the puck to his own goal, close enough to reach. The stick still counts for a third */
function guard(m, s, c) {
  const p = m.p, d = dirOf(s.team), gx = -d * RINK.goalX - p.x, gz = -p.z, l = hyp(gx, gz) || 1, gap = clamp(l * 0.22, 0.5, 1.0), tx = p.x + p.vx * 0.16 + (gx / l) * gap - s.x, tz = p.z + p.vz * 0.16 + (gz / l) * gap - s.z, q = hyp(tx, tz) || 1, k = Math.min(1, q / 0.9);
  let x = (tx / q) * k * 0.9 + c.x * 0.35, z = (tz / q) * k * 0.9 + c.z * 0.35; const n = hyp(x, z); if (n > 1) { x /= n; z /= n; }
  s.guard = 0.12; const car = p.own >= 0 ? m.s[p.own] : null, px = p.x - s.x, pz = p.z - s.z;
  if (car && car.team !== s.team && able(car) && !(car.safe > 0) && s.cool <= 0 && hyp(px, pz) < GUARD.reach) {       // the poke: now and then the puck jumps off his stick
    s.cool = GUARD.wait; const hit = m.rnd() < GUARD.hit / Math.sqrt(TYPES[car.type].mass); ev(m, 'poke', { i: s.i, on: car.i, hit, x: p.x, z: p.z });
    if (hit) { const a = Math.atan2(pz, px) + (m.rnd() - 0.5) * 2; launch(m, car, Math.cos(a), Math.sin(a), 7.5); p.fromT = 0.5; p.to = -1; }
  }
  return { ...c, x, z, a: false, b: false, A: c.A && s.cool <= 0 ? c.A : false, B: false };
}
/** how far away the nearest rival who stands on his skates is */
export function foeNear(m, s) { let d = 1e9; for (const o of m.s) if (o.team !== s.team && onIce(o) && o.st !== 'down' && o.st !== 'up') d = Math.min(d, hyp(o.x - s.x, o.z - s.z)); return d; }
function switchSeat(m, q) {
  const taken = new Set(m.seats.filter((o) => o !== q).map((o) => o.c)), p = m.p; let best = -1, d = 1e9;
  for (const s of m.s) if (s.team === q.team && onIce(s) && !taken.has(s.i) && s.st !== 'down') { const v = hyp(s.x - p.x - p.vx * 0.25, s.z - p.z - p.vz * 0.25); if (v < d) { d = v; best = s.i; } }
  if (best >= 0 && best !== q.c) { q.c = best; q.idle = 0; ev(m, 'switch', { i: best, seat: m.seats.indexOf(q) }); }
}
function tickState(s, h) {
  s.t += h; s.cool -= h; s.boost = Math.max(0, s.boost - h); s.guard = Math.max(0, s.guard - h); s.wind = Math.min(1, s.wind + BURST.back * h); if (s.safe > 0) s.safe -= h; if (s.touch > 0) s.touch -= h;
  const to = (st) => { s.st = st; s.t = 0; };
  if (s.st === 'down') { if (s.t > TYPES[s.type].down) to('up'); } else if (s.st === 'up') { if (s.t > 0.36) to('skate'); } else if (s.st === 'check') { if (s.t > 0.27) to('skate'); } else if ((s.st === 'shot' || s.st === 'fake' || s.st === 'pass') && s.t > 0.28) to('skate');
}
function glide(m, s, x, z, h, k) {
  const T = TYPES[s.type], go = s.boost > 0 && m.p.own !== s.i, mv = T.max * k * (m.p.own === s.i ? 0.93 : go ? BURST.k : 1); let ax = x * mv - s.vx, az = z * mv - s.vz;
  const a = hyp(ax, az), lim = (hyp(x, z) > 0.1 ? T.acc * (1 + T.kick * Math.max(0, 1 - hyp(s.vx, s.vz) / T.max)) * (go ? BURST.acc : 1) : T.stop) * h; if (a > lim) { ax *= lim / a; az *= lim / a; } s.vx += ax; s.vz += az;
}
function act(m, s, c, h) {
  const T = TYPES[s.type], has = m.p.own === s.i; let x = c.x, z = c.z, l = hyp(x, z);
  if (s.st === 'down' || s.st === 'up') return glide(m, s, 0, 0, h, 1);
  if (s.st === 'check') { s.vx *= 1 - 0.6 * h; s.vz *= 1 - 0.6 * h; return; }
  const H = c.seat === undefined ? 0 : m.help[s.team];
  if (H && has && (m.phase === 'play' || m.phase === 'shoot')) {                                          // a new player's stick is taken as "roughly that way": it bends towards the goal, and a short press is a real shot
    const d = dirOf(s.team), gx = d * (RINK.goalX - 5) - s.x, gz = -s.z * 0.8, q = hyp(gx, gz) || 1, k = (m.so ? 0.75 : 0.55) * H; if (gx * d > 0) { x = x * (1 - k) + (gx / q) * k; z = z * (1 - k) + (gz / q) * k; l = hyp(x, z); }
    if (s.st === 'windup' && (m.so ? s.x * d < 11.5 || s.charge < 0.42 : s.x * d > 4 && (s.charge < 0.42 || (s.x * d < 9.5 && s.t < 1.1)))) c = { ...c, b: true };
  }
  if (s.st === 'windup') {
    if (!has) { s.st = 'skate'; s.t = 0; s.charge = 0; return; }
    s.charge = Math.min(1, s.charge + h / 0.85); { const k = s.charge < SLAP * 0.8 ? 0.8 : 0.4; glide(m, s, x * k, z * k, h, 1); }
    if (l > 0.2) s.dir += angTo(s.dir, Math.atan2(z, x)) * Math.min(1, 7 * h);
    if (!c.b || (H > 0.6 && s.charge > 0.75 && s.x * dirOf(s.team) > (m.so ? 12 : 9))) { if (H && s.x * dirOf(s.team) > 6 && s.x * dirOf(s.team) < RINK.goalX - 0.7) x = dirOf(s.team) * Math.max(0.4, Math.abs(x)); shoot(m, s, x, z); } return;
  }
  glide(m, s, x, z, h, s.guard > 0 ? 1.1 : c.k || 1); if (l > 0.2) s.dir += angTo(s.dir, Math.atan2(z, x)) * Math.min(1, 13 * h);
  if (s.st !== 'skate') return;
  if (has && c.B) { s.st = 'windup'; s.t = 0; s.charge = 0; ev(m, 'windup', { i: s.i }); return; }
  if (has && c.A) { if (!m.so) passTo(m, s, x, z); return; }                       // alone against the goalkeeper there is nobody to pass to
  if (!has && c.A && s.cool <= 0 && c.seat !== undefined && foeNear(m, s) > BURST.far) {
    if (s.wind < BURST.cost) { ev(m, 'puff', { i: s.i }); s.cool = BURST.cool; return; }
    s.wind -= BURST.cost; s.boost = BURST.t; s.cool = BURST.cool; ev(m, 'burst', { i: s.i }); return;
  }
  if (!has && c.A && s.cool <= 0) {
    const v = Math.max(hyp(s.vx, s.vz), T.max * 0.75) * 1.3, a = l > 0.2 ? Math.atan2(z, x) : s.dir;
    s.st = 'check'; s.t = 0; s.cool = 0.62; s.dir = a; s.vx = Math.cos(a) * v; s.vz = Math.sin(a) * v; ev(m, 'lunge', { i: s.i });
  }
}
function launch(m, s, x, z, v, o = {}) {
  const p = m.p, l = hyp(x, z) || 1; p.vx = (x / l) * v; p.vz = (z / l) * v;
  Object.assign(p, { own: -1, gk: -1, y: 0, vy: o.flip ? 4.4 : 0, from: s ? s.i : -1, fromT: 0.34, shot: !!o.shot, flip: !!o.flip, tried: 0, to: o.to ?? -1, team: s ? s.team : o.team, x0: p.x, power: o.power || 0 });
  m.lastTeam = p.team; m.icing = null;
}
function passTo(m, s, x, z) {
  const a = hyp(x, z) > 0.2 ? Math.atan2(z, x) : s.dir; let best = null, bs = 1.05;
  for (const q of mates(m, s.team)) {
    if (q === s || q.st === 'down') continue;
    const dx = q.x + q.vx * 0.35 - m.p.x, dz = q.z + q.vz * 0.35 - m.p.z, d = hyp(dx, dz), off = Math.abs(angTo(a, Math.atan2(dz, dx))), v = off + d * 0.012;
    if (off < 0.95 && v < bs) { bs = v; best = [dx, dz, d, q.i]; }
  }
  s.st = 'pass'; s.t = 0;
  if (best) { s.dir = Math.atan2(best[1], best[0]); launch(m, s, best[0], best[1], clamp(12 + best[2] * 0.55, 13, 21), { to: best[3] }); } else launch(m, s, Math.cos(a), Math.sin(a), 15);
  ev(m, 'pass', { i: s.i });
}
function shoot(m, s, x, z, one = false) {
  const c = s.charge, d = dirOf(s.team), p = m.p, foeG = m.g[1 - s.team]; const slap = c >= SLAP; s.t = 0; s.charge = 0; s.one = null;
  if (c < 0.13) {                                                               // a tap: only the pose. The keeper leans, the men in front hesitate
    s.st = 'fake'; foeG.fool = 0.5; foeG.foolZ = z ? Math.sign(z) : m.rnd() < 0.5 ? -1 : 1;
    for (const q of m.s) if (q.team !== s.team && hyp(q.x - s.x, q.z - s.z) < 3.5) q.cool = Math.max(q.cool, 0.35);
    ev(m, 'fake', { i: s.i }); return;
  }
  const gx = d * RINK.goalX - p.x, aim = hyp(x, z) > 0.2 ? Math.atan2(z, x) : s.dir; let tx = Math.cos(aim), tz = Math.sin(aim);
  if (gx * d > 0.6 && Math.cos(aim) * d > -0.1) {                                // towards the goal: up or down picks the corner
    const H = m.seats.some((q) => q.c === s.i) ? m.help[s.team] : 0, goalZ = H && m.rnd() < H ? (foeG.z > 0 ? -1.22 : 1.22) : Math.abs(z) > 0.35 ? Math.sign(z) * 1.28 : clamp(p.z * 0.12, -0.5, 0.5); tx = gx; tz = goalZ - p.z + (m.rnd() - 0.5) * (slap ? 0.62 + Math.abs(gx) * 0.045 : 0.3 + Math.abs(gx) * 0.03);
  }
  const v = (15 + 16 * c) * TYPES[s.type].shot * (one ? 1.12 : 1); if (one) foeG.seenT = Math.max(foeG.seenT, 0.16); s.st = 'shot'; s.dir = Math.atan2(tz, tx);
  launch(m, s, tx, tz, v, { shot: true, flip: c > 0.93, power: c }); m.shots[s.team]++; m.dry[s.team] = 0; ev(m, 'shot', { i: s.i, power: c, v, slap, one });
}
function knock(m, s, dx, dz, v, by) {
  if (s.st === 'down' || !onIce(s)) return; const l = hyp(dx, dz) || 1;
  s.st = 'down'; s.t = 0; s.charge = 0; s.one = null; s.bare = v > 5.5; s.vx = (dx / l) * v; s.vz = (dz / l) * v; s.dir = Math.atan2(-dz, -dx);
  if (m.p.own === s.i) { launch(m, s, dx / l + (m.rnd() - 0.5) * 1.4, dz / l + (m.rnd() - 0.5) * 1.4, 4 + v * 0.4); m.p.fromT = 0.5; }
  ev(m, 'down', { i: s.i, by, v });
}
function bodies(m, h, live) {
  for (const s of m.s) { if (!onIce(s)) continue; s.x += s.vx * h; s.z += s.vz * h; wall(s, 0.62, 0.25, (v) => { if (v > 6 && live) ev(m, 'boards', { x: s.x, z: s.z, v }); }); netBody(s); }
  for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) {
    const a = m.s[i], b = m.s[j], lying = (s) => !onIce(s) || s.st === 'down' || s.st === 'up'; if (lying(a) || lying(b)) continue;
    const dx = b.x - a.x, dz = b.z - a.z, d = hyp(dx, dz) || 0.01, foes = a.team !== b.team, R = foes ? 1.12 : 1.0; if (d >= R) continue;
    const nx = dx / d, nz = dz / d, w = TYPES[b.type].mass / (TYPES[a.type].mass + TYPES[b.type].mass), o = R - d, rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
    a.x -= nx * o * w; a.z -= nz * o * w; b.x += nx * o * (1 - w); b.z += nz * o * (1 - w);
    const fresh = live && foes && !m.battle; if (fresh && ((a.st === 'check' && hit(m, a, b, nx, nz, rel)) || (b.st === 'check' && hit(m, b, a, -nx, -nz, rel)))) continue;
    if (rel > 0) { const q = rel * 0.9; a.vx -= nx * q * w; a.vz -= nz * q * w; b.vx += nx * q * (1 - w); b.vz += nz * q * (1 - w); }
    if (fresh && (m.p.own === i || m.p.own === j)) { const car = m.p.own === i ? a : b, foe = car === a ? b : a; if (able(foe) && able(car) && !(car.safe > 0)) { foe.touch += h * 2 * (1 - 0.6 * m.help[car.team]); if (foe.touch > 0.55) lock(m, foe, car); } }
  }
}
function hit(m, a, b, nx, nz, rel) {
  if (rel < 1.5) return false; const Tb = TYPES[b.type], force = (TYPES[a.type].mass * rel) / Tb.mass, big = force > 9; a.st = 'skate'; a.t = 0; m.checks[a.team]++;
  ev(m, 'check', { i: a.i, on: b.i, x: b.x, z: b.z, v: force, big });
  if (big) { knock(m, b, nx, nz, clamp(rel * 0.8, 4, 11), a.i); a.vx *= 0.35; a.vz *= 0.35; } else if (m.p.own === b.i && able(b) && !(b.safe > 0)) lock(m, a, b); else { b.vx += (nx * 3) / Tb.mass; b.vz += (nz * 3) / Tb.mass; a.vx -= nx * 5; a.vz -= nz * 5; }
  return true;
}
function lock(m, a, d) { m.battle = { a: a.i, d: d.i, t: 0, v: 0, n: 0 }; a.touch = d.touch = 0; a.st = d.st = 'battle'; a.t = d.t = 0; d.charge = 0; a.dir = Math.atan2(d.z - a.z, d.x - a.x); d.dir = a.dir + Math.PI; ev(m, 'battle', { a: a.i, d: d.i }); }
function presses(m, team, cmds) { const hum = seatsOf(cmds, team); return hum.length ? hum.reduce((n, c) => { if (!c.A) return n; const q = m.seats[c.seat], g = m.tick - (q.tap ?? -99); q.tap = m.tick; return n + Math.min(1, g / 10); }, 0) : m.rnd() < lv(m, team).press * DT ? 1 : 0; }
function battle(m, cmds, h) {
  const b = m.battle, a = m.s[b.a], d = m.s[b.d], na = presses(m, a.team, cmds), nd = presses(m, d.team, cmds); b.t += h;
  if (na || nd) { b.n += na + nd; ev(m, 'shove', { i: na ? a.i : d.i }); }
  b.v += 0.24 * (1 + b.t * 0.55) * (na * TYPES[a.type].mash - nd * TYPES[d.type].mash); b.v *= 1 - 0.12 * h;
  const cx = (a.x + d.x) / 2, cz = (a.z + d.z) / 2, dx = d.x - a.x, dz = d.z - a.z, l = hyp(dx, dz) || 1, ux = dx / l, uz = dz / l;
  for (const s of [a, d]) { const w = 0.6 + 0.1 * Math.max(a.type, d.type), k = s === a ? -w : w; s.vx = ux * b.v * 2.4; s.vz = uz * b.v * 2.4; s.x += (cx + ux * k - s.x) * 0.2; s.z += (cz + uz * k - s.z) * 0.2; }
  if (Math.abs(b.v) >= 1) {
    const w = b.v > 0 ? a : d, o = w === a ? d : a, sx = o.x - w.x, sz = o.z - w.z; m.battle = null; a.st = d.st = 'skate';
    if (w === a) m.p.own = -1; knock(m, o, sx, sz, 5, w.i); w.cool = 0.3; w.safe = 1.1; ev(m, 'won', { i: w.i, steal: w === a, x: o.x, z: o.z }); if (w === a) take(m, w);
  } else if (b.t > 3.1) {
    m.phase = 'brawl'; m.t = 0; m.battle = null; m.fights++; m.brawl = { x: clamp(cx, -21, 21), z: clamp(cz, -7.6, 7.6), n: [0, 0], a: a.i, d: d.i };
    Object.assign(m.p, { own: -1, vx: 0, vz: 0, x: m.brawl.x, z: m.brawl.z }); ev(m, 'brawl', { x: cx, z: cz });
  }
}
function brawl(m, cmds, h) {
  const b = m.brawl;
  for (const s of m.s) {
    if (!onIce(s)) continue; const dx = b.x - s.x, dz = b.z - s.z, d = hyp(dx, dz) || 1; s.t += h;
    if (s.st === 'brawl' || d < 1.5) {
      if (s.st !== 'brawl') { s.st = 'brawl'; s.t = 0; } const a = (s.i / 8) * 6.283 + m.t * 1.3 * (s.i & 1 ? 1 : -1), r = 0.95 + 0.4 * Math.sin(m.t * 7 + s.i * 2);
      s.x += (b.x + Math.cos(a) * r - s.x) * 0.15; s.z += (b.z + Math.sin(a) * r - s.z) * 0.15; s.vx = s.vz = 0; s.dir = a + Math.PI;
    } else { s.st = 'skate'; glide(m, s, dx / d, dz / d, h, 1.35); s.dir += angTo(s.dir, Math.atan2(dz, dx)) * 0.25; s.x += s.vx * h; s.z += s.vz * h; }
  }
  for (let team = 0; team < 2; team++) { const n = presses(m, team, cmds); if (n) { b.n[team] += n; ev(m, 'punch', { team, x: b.x, z: b.z }); } }
  if (m.t < 3.4) return;
  const st = m.s[b.a].team, r = [0, 1].map((t) => (b.n[t] + 1.5) * (t === st ? 0.8 : 1) * (0.8 + m.rnd() * 0.4)), out = r[0] < r[1] ? 0 : 1, man = m.s[out === st ? b.a : b.d]; let a = 0;
  for (const s of m.s) if (onIce(s)) { const an = (a++ / 8) * 6.283; s.st = 'skate'; s.t = 0; s.vx = Math.cos(an) * 5; s.vz = Math.sin(an) * 5; }
  if (mates(m, out).length > 2) { man.st = 'box'; man.box = PENALTY; man.vx = man.vz = 0; m.pens[out]++; ev(m, 'penalty', { i: man.i, team: out }); }
  m.brawl = null; whistle(m, 'penalty', nearSpot(b.x, b.z), { team: out, i: man.i });
}

// ---------- goalkeepers: a person moves the goalkeeper with the same stick (up and down) while skating
function goalies(m, cmds, h) {
  const p = m.p, lim = 1.42; if (m.noGoalie) return;
  for (const g of m.g) {
    const L = lv(m, g.team), H = m.help[g.team], hum = seatsOf(cmds, g.team), side = -dirOf(g.team); let mv = L.goalie * (m.so ? SO.gk[LV(m, g.team)] : 1); g.save -= h; g.fool -= h; g.seenT -= h;
    if (g.seenT <= 0) { const flying = p.shot && p.vx * side > 3, z = flying ? p.z + p.vz * clamp((g.x - p.x) / p.vx, 0, 1) : p.z * clamp(1.15 - Math.abs(p.x - g.x) / 34, 0.2, 0.8); g.seenT = L.lag * (!m.so ? 1 : hum.length ? 1 - (1 - SO.own) * H : SO.lag[LV(m, g.team)]); g.seen = z + (m.rnd() - 0.5) * L.lag * 2.2; }
    const want = g.fool > 0 && g.fool < 0.4 ? g.foolZ * 1.4 : clamp(g.seen, -lim, lim), c = hum.find((q) => Math.abs(q.z) > 0.2);
    const own = Math.min(1, H * 1.8); if (hum.length) mv = (p.x * side > 4 ? 2.7 : 1.7) + 3 * H; g.vz = clamp((want - g.z) * 9, -mv, mv); if (c) g.vz = g.vz * own + c.z * (5.6 * (1 - own) + 1.6 * own * (1 - H));
    g.z = clamp(g.z + g.vz * h, -lim, lim);
    if (p.gk === g.team) { g.hold += h; Object.assign(p, { x: g.x - side * 0.6, z: g.z, y: 0.2, vx: 0, vz: 0 }); if (!m.so && g.hold > (hum.length ? 2.2 : 0.9)) goaliePass(m, g.team, 0, 0); }
  }
}
function goaliePass(m, team, x, z) {
  const g = m.g[team], d = dirOf(team); let best = null, bv = -1e9;
  for (const s of mates(m, team)) {
    if (s.st === 'down') continue; const dx = s.x - g.x, dz = s.z - g.z, l = hyp(dx, dz) || 1; let near = 9;
    for (const o of m.s) if (o.team !== team && onIce(o)) near = Math.min(near, hyp(o.x - s.x, o.z - s.z));
    const v = near * 0.6 - l * 0.12 + (x || z ? ((dx * x + dz * z) / l) * 6 : dx * d * 0.05); if (l > 2 && v > bv) { bv = v; best = [dx, dz, l, s.i]; }
  }
  g.hold = 0; g.save = 0.25; m.p.y = 0;
  if (best) launch(m, null, best[0], best[1], clamp(12 + best[2] * 0.4, 13, 20), { team, to: best[3] }); else launch(m, null, d, z || 0.3, 14, { team });
  m.p.fromT = 0.4; m.p.from = -2 - team; ev(m, 'gpass', { team });
}

// ---------- the puck
function take(m, s) {
  const p = m.p, t = s.team;
  if (m.icing && m.icing.team !== t) { const o = m.icing.team; m.icings++; m.icing = null; return whistle(m, 'icing', (o ? 3 : 1) + (p.z < 0 ? 0 : 1), { team: o }); }
  m.icing = null; Object.assign(p, { own: s.i, gk: -1, shot: false, flip: false, y: 0, vy: 0 }); m.lastTeam = t; s.think = 0; s.plan = null; ev(m, 'take', { i: s.i, pass: p.to === s.i && p.team === t });
  const qs = m.seats.filter((q) => q.team === t); if (!qs.length && p.to === s.i && p.team === t) { const d = dirOf(t), gx = d * RINK.goalX - s.x, B = levelOf(m.opt.levels[t]); if (gx * d > 2 && hyp(gx, s.z) < B.shootR && m.rnd() < B.aim * 0.7) s.one = { x: d, z: (m.g[1 - t].z > 0 ? -1 : 1) * 0.65, t: m.tick }; }
  if (!qs.length || qs.some((q) => q.c === s.i)) return;
  const f = (o) => (o.c < 0 ? 0 : hyp(m.s[o.c].x - s.x, m.s[o.c].z - s.z)), q = qs.reduce((a, b) => (f(b) < f(a) ? b : a)); q.c = s.i; ev(m, 'switch', { i: s.i, seat: m.seats.indexOf(q) });
}
export function wall(o, r, e, onHit) {
  const X = RINK.L - r, Z = RINK.W - r, R = RINK.R - r, cx = RINK.L - RINK.R, cz = RINK.W - RINK.R; let nx = 0, nz = 0;
  if (Math.abs(o.x) > cx && Math.abs(o.z) > cz) { const dx = o.x - sgn(o.x) * cx, dz = o.z - sgn(o.z) * cz, d = hyp(dx, dz); if (d <= R) return; nx = dx / d; nz = dz / d; o.x = sgn(o.x) * cx + nx * R; o.z = sgn(o.z) * cz + nz * R; }
  else if (Math.abs(o.x) > X) { nx = sgn(o.x); o.x = nx * X; } else if (Math.abs(o.z) > Z) { nz = sgn(o.z); o.z = nz * Z; } else return;
  const v = o.vx * nx + o.vz * nz; if (v > 0) { o.vx -= nx * v * (1 + e); o.vz -= nz * v * (1 + e); if (onHit) onHit(v); }
}
function netBody(s) {
  const G = RINK, sd = sgn(s.x), x0 = G.goalX - 0.1, r = 0.55, ax = Math.abs(s.x), nx = clamp(ax, x0, G.goalX + G.goalD), nz = clamp(s.z, -G.goalW, G.goalW), dx = ax - nx, dz = s.z - nz, d = hyp(dx, dz);
  if (d >= r) return; if (d < 1e-4) { s.x = sd * (x0 - r); s.vx = 0; return; } s.x = sd * (nx + (dx / d) * r); s.z = nz + (dz / d) * r;
}
function movePuck(m, h, dead) {
  const p = m.p, G = RINK;
  if (p.own >= 0) {                                                              // on the stick
    const s = m.s[p.own], a = s.dir + 0.25, o = { x: p.x + (s.x + Math.cos(a) * 0.95 - p.x) * 0.5, z: p.z + (s.z + Math.sin(a) * 0.95 - p.z) * 0.5, vx: 0, vz: 0 }; wall(o, 0.25, 0);
    if (Math.abs(o.x) > G.goalX - 0.15 && Math.abs(o.z) < G.goalW + 0.1 && Math.abs(s.x) < G.goalX) o.x = sgn(o.x) * (G.goalX - 0.15);
    p.x = o.x; p.z = o.z; p.y = 0; p.vx = s.vx; p.vz = s.vz; return;
  }
  if (p.gk >= 0) return; const n = 4, d = h / n; p.fromT -= h;
  for (let i = 0; i < n; i++) {
    const px = p.x; p.x += p.vx * d; p.z += p.vz * d;
    if (p.y > 0 || p.vy > 0) { p.vy -= 13 * d; p.y += p.vy * d; if (p.y <= 0) { p.y = 0; p.vy = p.vy < -2.5 ? -p.vy * 0.35 : 0; } }
    wall(p, 0.22, 0.72, (v) => { if (v > 1.5) ev(m, 'bank', { x: p.x, z: p.z, v }); });
    if (net(m, px, dead)) return; if (!dead && touchPuck(m)) return;
    if (!dead && m.phase === 'play' && p.team >= 0 && !m.icing && p.x * dirOf(p.team) > G.goalX && Math.abs(p.z) > G.crease && p.x0 * dirOf(p.team) < 0 && mates(m, p.team).length >= mates(m, 1 - p.team).length) { m.icing = { team: p.team }; ev(m, 'icingrisk', { team: p.team }); }
  }
  const v = hyp(p.vx, p.vz); if (v > 0) { const k = Math.max(0, v * (1 - 0.34 * h) - 1.1 * h) / v; p.vx *= k; p.vz *= k; } if (v < 12) p.shot = false;
}
function net(m, px, dead) {                                                      // true = the puck is in
  const p = m.p, G = RINK, sd = sgn(p.x), ax = Math.abs(p.x), ox = Math.abs(px), back = G.goalX + G.goalD;
  if (p.inNet) { p.x = sd * clamp(ax, G.goalX + 0.15, back - 0.25); p.z = clamp(p.z, -G.goalW + 0.2, G.goalW - 0.2); p.vx *= 0.8; p.vz *= 0.8; return false; }
  if (ax < G.goalX || ax > back || Math.abs(p.z) > G.goalW + 0.16) return false;
  if (ox <= G.goalX && sgn(px) === sd) {
    if (Math.abs(p.z) < G.goalW - 0.12 && p.y < G.goalH) { p.inNet = true; if (!dead) goal(m, sd > 0 ? 0 : 1); return true; }
    p.x = sd * (G.goalX - 0.05); p.vx *= -0.55; p.vz = p.vz * 0.6 + sgn(p.z) * 2; p.shot = false; ev(m, 'post', { x: p.x, z: p.z }); return false;
  }
  if (ox >= back) { p.x = sd * (back + 0.05); p.vx *= -0.4; } else { p.z = sgn(p.z) * (G.goalW + 0.18); p.vz *= -0.4; }
  return false;
}
function touchPuck(m) {
  const p = m.p, v = hyp(p.vx, p.vz);
  if (!m.noGoalie) for (const g of m.g) {
    const off = Math.abs(p.z - g.z), side = -dirOf(g.team); if (Math.abs(p.x - g.x) > 0.42 || off > 0.8 || (p.from === -2 - g.team && p.fromT > 0)) continue; g.save = 0.45; { const lz = (p.z - g.z) * dirOf(g.team); g.how = p.y > 0.5 ? (lz < 0 ? 'glove' : 'block') : v < 12 ? 'poke' : off < 0.22 ? 'save' : lz < 0 ? 'padL' : 'padR'; }
    if (p.shot && v > 24 && off > 0.48 && m.rnd() < 0.45) { p.shot = false; p.vx *= 0.8; ev(m, 'clip', { team: g.team }); continue; }
    if (v > 12) m.saves[g.team]++; m.icing = null; p.shot = p.flip = false;
    if (v < 15 || m.rnd() < (v > 23 ? 0.25 : 0.55)) { p.gk = g.team; p.own = -1; g.hold = 0; ev(m, 'save', { team: g.team, hold: true, v }); return true; }
    const dz = p.z - g.z; p.x = g.x - side * 0.45; p.vx = -side * (4 + m.rnd() * 5); p.vz = dz * 6 + (m.rnd() - 0.5) * 10; p.team = -1; p.from = -1; ev(m, 'save', { team: g.team, hold: false, v }); return false;
  }
  if (p.y > 0.45) return false; let s = null, bd = 0.95;
  for (const q of m.s) {
    if ((!able(q) && q.st !== 'check') || (q.i === p.from && p.fromT > 0) || (m.so && m.so.shot)) continue;
    const d = Math.min(hyp(q.x - p.x, q.z - p.z), hyp(q.x + Math.cos(q.dir) * 0.8 - p.x, q.z + Math.sin(q.dir) * 0.8 - p.z)); if (d < bd) { bd = d; s = q; }
  }
  if (!s) return false; const bit = 1 << s.i, shot = p.shot && v > 15;
  if (shot && s.team === p.team) return false;
  if (shot || (s.team !== p.team && v > 13)) {                                   // one try each at a fast puck
    if (p.tried & bit) return false; p.tried |= bit; if (m.rnd() > (!shot ? 0.55 : p.power > 0.85 ? 0.3 : 0.5)) return false;
    if (shot) { const a = Math.atan2(p.vz, p.vx) + Math.PI + (m.rnd() - 0.5) * 2.4; p.vx = Math.cos(a) * v * 0.3; p.vz = Math.sin(a) * v * 0.3; p.shot = false; p.team = -1; m.icing = null; s.cool = 0.3; ev(m, 'block', { i: s.i, x: p.x, z: p.z }); return false; }
  }
  take(m, s); return true;
}
function goal(m, team) {
  m.icing = null; m.battle = null; if (m.so) { m.so.in = true; return; } const f = m.p.from; m.score[team]++; m.goalBy = team; m.scorer = f >= 0 && m.s[f].team === team ? f : -1;
  m.phase = 'goal'; m.t = 0; ev(m, 'goal', { team, i: m.scorer });
}

// ---------- penalty shots, then overtime without goalkeepers
function nextShooter(m) {
  const q = m.so, left = [SHOTS - q.n[0], SHOTS - q.n[1]], over = q.g[0] > q.g[1] + left[1] || q.g[1] > q.g[0] + left[0];
  if (over) { const w = q.g[0] > q.g[1] ? 0 : 1; m.score[w]++; return finish(m, w); }
  if (left[0] <= 0 && left[1] <= 0) {
    m.so = null; m.sudden = true; m.noGoalie = true; m.period = 4; for (const s of m.s) { s.st = 'skate'; s.box = 0; } startSetup(m, 0, 'overtime'); for (const s of m.s) { s.x = s.tx; s.z = s.tz; } ev(m, 'overtime'); return;
  }
  const t = q.team, s = m.s[t * 4 + (q.n[t] % 4)], d = dirOf(t); Object.assign(q, { i: s.i, st: 'ready', t: 0, shot: false, res: null, in: false });
  for (const o of m.s) Object.assign(o, { st: 'away', box: 0, charge: 0, vx: 0, vz: 0, x: (o.team ? 1 : -1) * (2.5 + o.role * 1.5), z: -8.8, dir: Math.PI / 2 });
  Object.assign(s, { st: 'skate', t: 0, x: -d * 1.5, z: 0, dir: t ? Math.PI : 0, plan: null, think: 0 }); for (const g of m.g) Object.assign(g, { z: 0, hold: 0, fool: 0, save: 0 });
  Object.assign(m.p, { x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, own: s.i, gk: -1, shot: false, flip: false, from: -1, inNet: false, team: -1 }); for (const c of m.seats) c.c = c.team === t ? s.i : -1; m.help = [shootHelp(m, 0), shootHelp(m, 1)]; ev(m, 'shooter', { i: s.i, team: t });
}
function shootout(m, cmds, h) {
  const q = m.so, s = m.s[q.i], d = dirOf(s.team), p = m.p; q.t += DT;
  if (q.st === 'ready') { if (q.t > 1.5) { q.st = 'go'; q.t = 0; ev(m, 'go'); } return; }
  if (q.st === 'end') { glide(m, s, 0, 0, h, 1); s.x += s.vx * h; s.z += s.vz * h; wall(s, 0.62, 0.2); netBody(s); tickState(s, h); movePuck(m, h, true); if (q.t > 1.9) { q.team = 1 - q.team; nextShooter(m); } return; }
  const c = seatsOf(cmds, s.team)[0]; tickState(s, h); act(m, s, c || brain(m, s, h), h); if (!q.shot && p.own < 0 && p.gk < 0) { q.shot = true; q.t2 = q.t; }
  s.x += s.vx * h; s.z += s.vz * h; wall(s, 0.62, 0.2); netBody(s); goalies(m, cmds, h); movePuck(m, h, false);
  const res = q.in ? 'goal' : p.gk >= 0 || m.ev.some((e) => e.k === 'save' || e.k === 'post') ? 'save' : p.x * d > RINK.goalX + 0.2 || q.t > 9 || (q.shot && q.t - q.t2 > 1.5) ? 'miss' : null; if (!res) return;
  Object.assign(q, { st: 'end', t: 0, res }); q.n[s.team]++; if (res === 'goal') q.g[s.team]++; q.marks[s.team].push(res === 'goal'); ev(m, 'shotover', { res, team: s.team, i: s.i });
}

// ---------- the players nobody steers, and the computer side
function go(s, x, z, k = 1, near = 0.4) { const dx = x - s.x, dz = z - s.z, d = hyp(dx, dz), w = d < near ? 0 : Math.min(1, d / 1.4); return { x: d ? (dx / d) * w : 0, z: d ? (dz / d) * w : 0, k }; }
// Lanes. Twelve times a second each side shares out its places: with the puck a far wing, a man in front and a man behind;
// without it one runs at the puck, one stands between the puck and the goal, the rest mark a man each. Nobody stands on a team mate or in a goal mouth.
const LANE_T = 5;
function lanes(m, team) {
  const L = m.lane[team]; if (m.tick < L.next) return L; L.next = m.tick + LANE_T;
  const p = m.p, d = dirOf(team), own = p.own >= 0 ? m.s[p.own] : null, on = mates(m, team), up = on.filter((s) => s.st !== 'down'), held = (s) => m.seats.some((q) => q.c === s.i && q.idle < 0.7);
  if (Math.abs(p.z) > 1.8) L.side = sgn(p.z); const sc = L.side, ours = own ? own.team === team : p.gk === team, theirs = own ? own.team !== team : p.gk === 1 - team;
  const ax = p.x + p.vx * 0.3, az = p.z + p.vz * 0.3, far = (s) => hyp(s.x - ax, s.z - az) - (L.chase === s.i ? 0.8 : 0); L.at.clear(); L.ours = ours;
  if (!ours) { const r = up.filter((s) => !m.seats.some((q) => q.c === s.i && q.idle >= 0.7)).sort((a, b) => far(a) - far(b)), hu = r.find(held); L.chase = r[0] ? r[0].i : -1; if (hu && r[0] !== hu && far(hu) < far(r[0]) + 3 && far(hu) < 6) L.chase = hu.i; if (hu && L.chase === hu.i && m.help[team] > 0.3) L.chase = (r.find((s) => !held(s)) || hu).i; } else L.chase = -1;
  const free = on.filter((s) => s !== own && s.i !== L.chase && !(ours && held(s))), list = [];
  if (theirs) {
    const gx = -d * RINK.goalX, v = hyp(p.x - gx, p.z) || 1, r = clamp(v * 0.45, 4.6, 9); list.push([gx + ((p.x - gx) / v) * r, (p.z / v) * r * 0.8]);
    const foes = m.s.filter((o) => o.team !== team && onIce(o) && o !== own).sort((o, q) => o.x * d - q.x * d).slice(0, 2); for (const o of foes) { const w = hyp(o.x - gx, o.z) || 1; list.push([o.x + ((gx - o.x) / w) * 1.9, o.z * (1 - 1.9 / w)]); } list.push([p.x - d * 9, -sc * 3]);
  } else {
    const deep = p.x * d > 5; list.push([clamp(p.x - d * (deep ? 8 : 6.5), -15, 15), p.z * 0.25 - sc * 1], [clamp(p.x + d * 4.5, -15.6, 15.6), -sc * 6.3], deep ? [d * 12.4, sc * (Math.abs(p.z) > 4 ? 0.4 : 6.2)] : [clamp(p.x + d * 9, -15, 15), sc * 5.6]);
  }
  const left = free.slice(); for (const [k, q] of list.entries()) { if (!left.length) break; let b = 0, bv = 1e9; left.forEach((s, i) => { const v = hyp(s.x - q[0], s.z - q[1]) - (s.lane === k ? 2.5 : 0); if (v < bv) { bv = v; b = i; } }); const s = left.splice(b, 1)[0]; s.lane = k; L.at.set(s.i, q); }
  return L;
}
/** skate to where the pass comes past */
function meet(m, s, k = 1) { const p = m.p, v = hyp(p.vx, p.vz) || 1, ux = p.vx / v, uz = p.vz / v, q = Math.max(0.6, (s.x - p.x) * ux + (s.z - p.z) * uz); return go(s, p.x + ux * q, p.z + uz * q, k, 0.15); }
function brain(m, s, h) {
  const p = m.p, d = dirOf(s.team), human = m.seats.some((q) => q.team === s.team), L = human ? levelOf(Math.max(1, m.opt.levels[s.team])) : lv(m, s.team), own = p.own >= 0 ? m.s[p.own] : null, zs = s.role & 1 ? 1 : -1, back = s.role < 2; s.think -= h;
  if (own === s) return carrier(m, s, L, d, h);
  const Q = lanes(m, s.team); if (m.gather[s.team] > 0 && !Q.ours) return go(s, -d * (back ? 15.6 : 14), zs * (back ? 0.9 : 2.1), 1);
  if (p.to === s.i && p.own < 0 && p.fromT < 0.2) return meet(m, s, L.v);
  if (s.i === Q.chase) {
    if (!own && p.gk < 0) { const lead = clamp(hyp(s.x - p.x, s.z - p.z) / 12, 0, 0.8); return go(s, clamp(p.x + p.vx * lead, -23, 23), clamp(p.z + p.vz * lead, -9.2, 9.2), L.v, 0.1); }
    if (own) {
      const c = go(s, own.x + own.vx * 0.22 - d * 0.5, own.z + own.vz * 0.22, L.v * (human ? 0.86 : 1), 0.1), q = hyp(own.x - s.x, own.z - s.z) || 1;
      if (q < 2.1 && s.cool <= 0 && m.rnd() < L.check * (human ? 0.4 : 1) * h) { c.A = true; c.x = (own.x - s.x) / q; c.z = (own.z - s.z) / q; } return c;
    }
  }
  const t = Q.at.get(s.i) || [clamp(p.x - d * 6, -15, 15), zs * 4], w = Math.sin(m.tick / 90 + s.i * 2) * 0.7; let x = t[0], z = clamp(t[1] + w, -8.4, 8.4);
  for (const sd of [-1, 1]) { const ex = x - sd * RINK.goalX, l = hyp(ex, z) || 1; if (l < 3.7) { x = sd * RINK.goalX + (ex / l) * 3.7 - sd * 0.4; z = (z / l) * 3.7; } }
  const c = go(s, x, z, L.v, 0.5); for (const o of m.s) if (o !== s && o.team === s.team && onIce(o)) { const ex = s.x - o.x, ez = s.z - o.z, l = hyp(ex, ez) || 1; if (l < 3.4) { const k = (3.4 - l) * 0.34; c.x += (ex / l) * k; c.z += (ez / l) * k; } }
  const l = hyp(c.x, c.z); if (l > 1) { c.x /= l; c.z /= l; } return c;
}
function carrier(m, s, L, d, h) {
  const G = RINK, gx = d * G.goalX - s.x, dist = hyp(gx, s.z), g = m.g[1 - s.team]; let foe = null, fd = 1e9;
  for (const o of m.s) if (o.team !== s.team && able(o)) { const q = hyp(o.x - s.x, o.z - s.z); if (q < fd) { fd = q; foe = o; } }
  if (s.st === 'windup') { const e = s.plan || { c: 0.6, z: 0 }; return { x: d * 0.75, z: e.z, b: s.charge < e.c && !(fd < 1.5 && s.charge > 0.3) }; }
  const range = m.noGoalie ? 17 : m.so ? 6.5 : L.shootR, front = gx * d > 1.2;
  const H = m.help[1 - s.team]; if (m.so && front && dist < 7 && s.st === 'skate' && s.deke !== m.so.n[0] + m.so.n[1]) {   // a penalty shot: pretend one corner, then the other
    s.deke = m.so.n[0] + m.so.n[1]; if (m.rnd() < SO.deke[LV(m, s.team)] * (1 - H)) { s.side = m.rnd() < 0.5 ? -1 : 1; s.plan = { c: 0.02, z: s.side * 0.65 }; return { x: d, z: 0, B: true, b: true }; }
  }
  if (m.so && s.side && s.st === 'skate') { s.plan = { c: 0.24, z: -s.side * 0.65 }; s.side = 0; return { x: d, z: 0, B: true, b: true }; }
  if (front && dist < range && s.st === 'skate' && Math.abs(s.z) < Math.abs(gx) * 1.3 + 0.8 && m.rnd() < (dist < 6 ? 6 : 1.7) * (1 - 0.6 * (L.wait || 0)) * h) {
    const open = g.z > 0 ? -1 : 1; s.plan = { c: clamp(L.charge * (0.55 + m.rnd() * 0.6), 0.2, 1), z: m.rnd() < L.aim ? open * 0.65 : m.rnd() < 0.5 ? 0 : -open * 0.65 }; return { x: d, z: 0, B: true, b: true };
  }
  if (fd < 3 && s.st === 'skate' && m.rnd() < L.pass * (fd < 2 ? 2 : 0.7) * h) {
    let best = null, bv = 1.5;
    for (const q of mates(m, s.team)) { if (q === s || q.st !== 'skate' || (q.x - s.x) * d < -5) continue; let near = 9; for (const o of m.s) if (o.team !== s.team) near = Math.min(near, hyp(o.x - q.x, o.z - q.z)); const v = near + (q.x - s.x) * d * 0.15; if (v > bv) { bv = v; best = q; } }
    if (best) { const l = hyp(best.x - s.x, best.z - s.z) || 1; return { x: (best.x - s.x) / l, z: (best.z - s.z) / l, A: true }; }
  }
  if (s.think <= 0) { s.think = 0.35 + m.rnd() * 0.4; s.dodge = foe && fd < 4.5 && (foe.x - s.x) * d > -0.5 ? (foe.z > s.z ? -1 : 1) * (Math.abs(s.z) > 7.5 ? -1 : 1) : (m.rnd() - 0.5) * 0.7; }
  if (!front) return go(s, d * (G.goalX - 4), s.z > 0 ? 5 : -5, L.v);
  const tz = dist < 9 ? s.z * 0.5 : s.z * 0.85, tx = d * (G.goalX - 4), l = hyp(tx - s.x, tz - s.z) || 1, x = (tx - s.x) / l, z = (tz - s.z) / l + s.dodge * (fd < 4.5 ? 1 : 0.35), q = hyp(x, z) || 1; return { x: x / q, z: z / q, k: L.v };
}
