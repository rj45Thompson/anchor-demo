// Saltwater Slam: the rules and the ball, no DOM. main.js draws it, volley.test.mjs plays it headless.
// Units are metres. x runs along the court (net at 0, team 0 on the left), y is up, z is depth (+z toward the camera).

export const L = 9, D = 4.2, NET = 2.5, G = 17, BALL_R = 0.28;
export const DT = 1 / 120;

export const TEAMS = [
  {id: 'dogs', name: 'DUNE DOGS', power: 3, speed: 3, jump: 3, skill: 0.42, top: '#ff6b35', trim: '#ffe066',
   players: [{name: 'MACK', skin: '#c98455', hair: '#2b1a12', cut: 'cap'}, {name: 'JUNO', skin: '#8d5524', hair: '#141014', cut: 'bun'}]},
  {id: 'gulls', name: 'GULL GANG', power: 2, speed: 5, jump: 3, skill: 0.5, top: '#38b6ff', trim: '#ffffff',
   players: [{name: 'PIP', skin: '#f1c27d', hair: '#e8b020', cut: 'spike'}, {name: 'NORI', skin: '#e0ac69', hair: '#20304a', cut: 'bob'}]},
  {id: 'pier', name: 'PIER PRESSURE', power: 3, speed: 3, jump: 5, skill: 0.6, top: '#3ecf6e', trim: '#0d3b22',
   players: [{name: 'STILTS', skin: '#6b3e26', hair: '#101010', cut: 'flat'}, {name: 'DOT', skin: '#ffdbac', hair: '#c0392b', cut: 'bun'}]},
  {id: 'barnacles', name: 'BARNACLE BROS', power: 5, speed: 2, jump: 3, skill: 0.7, top: '#e63946', trim: '#1d1d1d',
   players: [{name: 'TANK', skin: '#e0ac69', hair: '#5a3416', cut: 'bald'}, {name: 'RIVET', skin: '#a86b3c', hair: '#d9d9d9', cut: 'spike'}]},
  {id: 'witches', name: 'TIDE WITCHES', power: 4, speed: 4, jump: 4, skill: 0.8, top: '#14a098', trim: '#f5d547',
   players: [{name: 'HEX', skin: '#f1c27d', hair: '#e9f5f2', cut: 'bob'}, {name: 'BRINE', skin: '#7a4a2b', hair: '#0f5e5a', cut: 'bun'}]},
  {id: 'levs', name: 'THE LEVIATHANS', power: 5, speed: 4, jump: 5, skill: 0.93, top: '#1f2a44', trim: '#ffb000',
   players: [{name: 'KRAKE', skin: '#c98455', hair: '#ffb000', cut: 'spike'}, {name: 'UNDA', skin: '#5c3a21', hair: '#f4f1de', cut: 'flat'}]},
];

export function statsOf(team) {
  return {
    run: 5.4 + team.speed * 0.55,
    jumpV: 7.3 + team.jump * 0.32,
    spikeT: 0.98 - team.power * 0.055,
    skill: team.skill,
  };
}

// deterministic randomness, so a test run can be repeated
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 0x6D2B79F5 >>> 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const sideOf = (team) => (team ? 1 : -1);

// velocity that carries the ball from b to (tx, ty, tz) over an arc whose top is `apex`
export function lob(b, tx, ty, tz, apex) {
  apex = Math.max(apex, b.y + 0.3, ty + 0.3);
  const vy = Math.sqrt(2 * G * (apex - b.y));
  const T = vy / G + Math.sqrt(2 * (apex - ty) / G);
  return {vx: (tx - b.x) / T, vy, vz: (tz - b.z) / T};
}
// the flattest flight of about T seconds to (tx, ty, tz) that still clears the net
export function drive(b, tx, ty, tz, T) {
  for (let i = 0; i < 40; i++, T += 0.04) {
    const v = {vx: (tx - b.x) / T, vy: (ty - b.y + 0.5 * G * T * T) / T, vz: (tz - b.z) / T};
    if (b.x * tx >= 0) return v;
    const tn = -b.x / v.vx;
    if (b.y + v.vy * tn - 0.5 * G * tn * tn > NET + BALL_R + 0.08) return v;
  }
  return lob(b, tx, ty, tz, NET + 2);
}
// where and when the ball comes down to height y (null if it never does)
export function whenAt(b, y) {
  const disc = b.vy * b.vy + 2 * G * (b.y - y);
  if (disc < 0) return null;
  const t = (b.vy + Math.sqrt(disc)) / G;
  return t < 0 ? null : {t, x: b.x + b.vx * t, z: b.z + b.vz * t};
}

const HOME = [[-6, 1.4], [-2.6, -1.4], [6, -1.4], [2.6, 1.4]];

export function newMatch({teams = [TEAMS[0], TEAMS[1]], humans = [0, null, null, null], seed = 1, to = 15, serving = 0} = {}) {
  const m = {
    teams, to, rand: rng(seed), t: 0, phase: 'serve', phaseT: 0,
    score: [0, 0], serving, serveWho: [0, 0], server: 0,
    touches: 0, poss: -1, last: -1, winner: -1, events: [], freeze: 0, rally: 0,
    ball: {x: 0, y: 3, z: 0, vx: 0, vy: 0, vz: 0, held: true, tossed: false, perfect: false, sup: false, hot: false, spin: 0},
    players: [0, 1, 2, 3].map((i) => {
      const team = i >> 1;
      return {i, team, ...statsOf(teams[team]), look: teams[team].players[i & 1], human: humans[i],
        x: HOME[i][0], z: HOME[i][1], y: 0, vx: 0, vz: 0, vy: 0, state: 'idle', st: 0, buf: 0,
        dx: 0, dz: 0, whiff: 0, called: -1, pose: 'idle', poseT: 9, ai: {plan: '', delay: 0, aim: 0, jumped: false, seen: -1, err: 0}};
    }),
  };
  setupServe(m);
  return m;
}

function setupServe(m) {
  m.phase = 'serve'; m.phaseT = 0; m.touches = 0; m.poss = m.serving; m.last = -1; m.rally = 0;
  m.server = m.serving * 2 + m.serveWho[m.serving];
  for (const p of m.players) {
    const mate = p.i ^ 1;
    let [x, z] = HOME[p.i];
    if (p.i === m.server) { x = sideOf(p.team) * (L + 0.7); z = 1; }
    else if (mate === m.server) { x = sideOf(p.team) * 3.2; z = -0.8; }
    else { x = sideOf(p.team) * (p.i & 1 ? 3.4 : 6.2); z = p.i & 1 ? -1.6 : 1.6; }
    Object.assign(p, {x, z, y: 0, vx: 0, vz: 0, vy: 0, state: 'idle', st: 0, buf: 0, whiff: 0, called: -1, pose: 'idle', poseT: 9});
  }
  Object.assign(m.ball, {held: true, tossed: false, perfect: false, sup: false, hot: false, vx: 0, vy: 0, vz: 0});
  holdBall(m);
  m.events.push({type: 'serve', team: m.serving});
}
function holdBall(m) {
  const p = m.players[m.server], b = m.ball;
  b.x = p.x - sideOf(p.team) * 0.55; b.z = p.z; b.y = 1.5;
}

// one thing to try next time, from what the person at seat 0 did in a match they lost
export function advice(did, touch) {
  const hit = touch ? 'RED BUOY' : 'J', jump = touch ? 'BLUE BUOY' : 'K';
  if (!did.touches) return `GET UNDER THE RING AND PRESS ${hit} AS THE BALL DROPS`;
  if (!did.jumps) return `TRY ${jump}: JUMP, THEN ${hit} TO SPIKE`;
  if (did.out >= 3) return 'YOUR SHOTS KEPT LANDING OUT: LET GO OF THE STICK TO AIM AT THE MIDDLE';
  if (!did.dives) return `TOO FAR AWAY? ${hit} WHILE THE BALL FALLS IS A DIVE`;
  if (!did.calls) return `WANT THEIR BALL? PRESS ${hit} EARLY TO CALL MINE`;
  return 'MEET THE SET IN THE MIDDLE OF YOUR ARMS: A GLOWING SET IS A SUPER SLAM';
}

export function award(m, team, why) {
  if (m.phase === 'point' || m.phase === 'over') return;
  m.score[team]++;
  if (team !== m.serving) { m.serving = team; m.serveWho[team] ^= 1; }
  m.phase = 'point'; m.phaseT = 0;
  const [a, b] = m.score, cap = m.to + 4;
  if ((Math.max(a, b) >= m.to && Math.abs(a - b) >= 2) || Math.max(a, b) >= cap) m.winner = a > b ? 0 : 1;
  m.events.push({type: 'point', team, why, rally: m.rally});
}

function struck(m, p, kind, extra = {}) {
  const b = m.ball;
  if (kind !== 'block') {
    if (m.poss !== p.team) { m.poss = p.team; m.touches = 0; }
    m.touches++;
  } else { m.poss = -1; m.touches = 0; }
  m.last = p.i; m.rally++; p.buf = 0;
  p.pose = kind; p.poseT = 0;
  b.held = false; b.tossed = false; b.spin = (m.rand() - 0.5) * 20;
  m.events.push({type: kind, who: p.i, team: p.team, x: b.x, y: b.y, z: b.z, ...extra});
}

// where a cleanly hit serve comes down, for the stick as it is held now
export function serveTarget(team, mx, mz) {
  const opp = -sideOf(team);
  return {x: opp * clamp(5.6 + 2.4 * clamp(mx, -1, 1) * opp, 2.4, L - 0.5), z: clamp(clamp(mz, -1, 1) * 3.3, -D + 0.5, D - 0.5)};
}

function hit(m, p, inp, dist) {
  const b = m.ball, s = sideOf(p.team), opp = -s, mate = m.players[p.i ^ 1];
  const touch = m.poss === p.team ? m.touches : 0;
  const human = p.human !== null;
  // how cleanly it was met: 0 in the middle of the arms, 1 at the edge of reach
  const off = clamp(dist / 1.3, 0, 1);
  const slop = (human ? 0.7 : 2.2 * (1 - p.skill)) * off + (human ? 0 : 0.9 * (1 - p.skill));
  const jx = (m.rand() * 2 - 1) * slop, jz = (m.rand() * 2 - 1) * slop;
  // aim: push toward the net for a short ball, away for a deep one, up or down for the lines
  const ax = inp.mx * opp, az = inp.mz;
  const deep = 5.6 + ax * -2.4 * -1, line = az * 3.3;
  const wasSuper = b.sup, wasHot = b.hot;
  let kind, v, extra = {};
  b.sup = false; b.hot = false;
  if (m.phase === 'serve') {
    const jump = p.y > 0.5;
    kind = 'serve';
    v = drive(b, opp * clamp(deep + jx, 2.4, L - 0.5), 0, clamp(line + jz, -D + 0.5, D - 0.5), jump ? 1.12 : 1.38);
    m.phase = 'rally'; m.phaseT = 0; b.perfect = false;
  } else if (p.y > 0.55 && b.y > 2.55) {
    const sweet = Math.abs(b.y - (p.y + 2.55));
    const sup = b.perfect && touch === 2 && sweet < (human ? 0.5 : 0.42 * p.skill);
    kind = sup ? 'super' : 'spike';
    v = drive(b, opp * clamp(deep - 0.6 + jx, 1.6, L - 0.45), 0, clamp(line + jz, -D + 0.45, D - 0.45), sup ? p.spikeT * 0.66 : p.spikeT);
    b.sup = sup; b.hot = true; b.perfect = false;
  } else if (touch === 0 && !wasSuper && (human ? wasHot && dist > 1.05 : m.rand() < Math.max(wasHot ? 0.74 - 0.5 * p.skill + m.rally * 0.012 : 0, (m.rally - 9) * 0.07))) {
    // a spike met badly, or tired arms in a long rally: it comes off wild
    kind = 'shank';
    // off a spike it may still be chased down; tired arms put it in the car park
    v = wasHot && m.rally < 16 ? lob(b, s * (L * 0.6 + 6 * m.rand()), 0, (m.rand() * 2 - 1) * (D + 3), 5.5)
      : lob(b, s * (L + 4.5 + 3 * m.rand()), 0, (m.rand() * 2 - 1) * (D + 2), 3.2);
    b.perfect = false;
  } else if (wasSuper && !(dist < 0.7)) {
    // a cannonball met badly knocks the player flat and flies off
    kind = 'crush';
    v = lob(b, s * (L + 2.5 * m.rand()), 0, (m.rand() * 2 - 1) * (D + 2), 6);
    p.state = 'down'; p.st = 0; b.perfect = false;
  } else if (touch === 0) {
    kind = p.state === 'dive' ? 'dig' : 'bump';
    v = lob(b, s * clamp(2.7 + jx, 0.5, L - 1), 0, clamp(mate.z * 0.5 + jz, -D + 0.6, D - 0.6), 7);
    b.perfect = false;
    if (wasHot && m.rand() < 0.3) { p.state = 'down'; p.st = 0.45; extra.bowled = true; }   // up, but it took them off their feet
  } else if (touch === 1) {
    kind = 'set';
    const perfect = dist < (human ? 0.62 : 0.25 + 0.4 * p.skill) && p.state !== 'dive';
    v = lob(b, s * clamp(1.25 + jx * 0.6, 0.6, 3), 0, clamp(mate.z * 0.6 + jz * 0.7, -D + 0.8, D - 0.8), 6.8);
    b.perfect = perfect; extra.perfect = perfect;
  } else {
    kind = 'free';
    v = lob(b, opp * clamp(deep + jx, 1.6, L - 0.6), 0, clamp(line + jz, -D + 0.6, D - 0.6), 6.2);
    b.perfect = false;
  }
  Object.assign(b, v);
  struck(m, p, kind, extra);
}

export function canReach(p, b, mul = 1) {
  const dist = Math.hypot(b.x - p.x, b.z - p.z);
  if (p.state === 'dive') return dist < 1.75 * mul && b.y < 2 ? dist : -1;
  if (p.state === 'down' || p.state === 'getup') return -1;
  const lo = p.y > 0.55 ? p.y + 0.9 : 0, hi = p.y + 3.15;
  return dist < 1.3 * mul && b.y >= lo && b.y <= hi ? dist : -1;
}
function mayTouch(m, p) {
  if (m.phase === 'serve') return p.i === m.server && m.ball.tossed;
  if (m.phase !== 'rally') return false;
  if (m.last === p.i && m.poss === p.team) return false;
  return !(m.poss === p.team && m.touches >= 3);
}

// ---------- the computer's hands: it reads the match and returns the same input a person gives ----------
export function claimant(m, team) {
  const b = m.ball, land = whenAt(b, 1.2);
  if (!land || land.x * sideOf(team) < -0.3) return -1;
  const a = team * 2, c = a + 1;
  if (m.poss === team && m.last === a) return c;
  if (m.poss === team && m.last === c) return a;
  // a person who called for this flight gets it
  if (m.players[a].called === m.rally) return a;
  if (m.players[c].called === m.rally) return c;
  const d = (p) => Math.hypot(land.x - p.x, land.z - p.z) + (p.state === 'down' || p.state === 'getup' ? 6 : 0);
  const P = m.players;
  if (m.poss === team && m.touches === 2) return d(P[a]) < d(P[c]) ? a : c;
  return d(P[a]) <= d(P[c]) ? a : c;
}

// The camera looks across the court, so two kids at the same distance from the net stand in front of each other. The computer's kid keeps LANE metres (along the court) from the person it plays with.
export const LANE = 2.1;
function lane(p, mate, x) {
  const s = sideOf(p.team);
  if (mate.human === null || Math.abs(x - mate.x) >= LANE) return x;
  const net = Math.abs(mate.x) - LANE, back = Math.abs(mate.x) + LANE, now = Math.abs(p.x) < Math.abs(mate.x);   // stay on the side where it is, if there is room
  return s * (net >= 0.6 && (now || back > L - 0.3) ? net : Math.min(back, L + 0.6));
}
export function think(m, p, dt) {
  const b = m.ball, s = sideOf(p.team), out = {mx: 0, mz: 0, a: false, b: false}, ai = p.ai;
  const go = (x, z) => {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    if (d > 0.12) { const k = Math.min(1, d / 0.5) / d; out.mx = dx * k; out.mz = dz * k; }
  };
  if (m.phase === 'serve') {
    if (p.i !== m.server) { const q = m.players[p.i ^ 1], x = lane(p, q, p.x); if (q.i !== m.server && x !== p.x) go(x, p.z); return out; }
    if (!b.tossed) { if (m.phaseT > 1.1) out.a = true; }
    else if (b.vy < 0 && b.y < 2.75) { out.a = true; out.mx = (m.rand() * 2 - 1); out.mz = (m.rand() * 2 - 1); }
    return out;
  }
  if (m.phase === 'point') { const x = lane(p, m.players[p.i ^ 1], p.x); if (x !== p.x) go(x, p.z); return out; }
  if (m.phase !== 'rally') return out;
  if (ai.seen !== m.rally) {   // a new flight: take a moment to read it
    ai.seen = m.rally; ai.jumped = false;
    ai.delay = (0.07 + 0.3 * (1 - p.skill) + (b.hot ? 0.12 : 0)) * (0.7 + 0.6 * m.rand());
    ai.err = (m.rand() * 2 - 1) * 1.1 * (1 - p.skill);
  }
  const mine = claimant(m, p.team) === p.i, mate = m.players[p.i ^ 1];
  if (ai.delay > 0) { ai.delay -= dt; if (!mine) { const x = lane(p, mate, p.x); if (x !== p.x) go(x, p.z); } return out; }
  const land = whenAt(b, 1.2);
  if (mine && land) {
    if (m.poss === p.team && m.touches === 2) {
      const at = whenAt(b, 4.0);
      if (at && at.x * s > 0.2 && at.x * s < 4.2) {
        go(at.x + s * 0.15, at.z);
        const near = Math.hypot(at.x - p.x, at.z - p.z) < 0.9;
        if (near && p.y === 0 && at.t < p.jumpV / G * 0.92) out.b = true;
        if (p.y > 0.55 && canReach(p, b) >= 0 && b.y < p.y + 2.75) {
          out.a = true;
          const foes = m.players.filter((q) => q.team !== p.team);
          const open = foes[0].z + foes[1].z > 0 ? -1 : 1;
          out.mz = m.rand() < p.skill ? open * (0.5 + 0.5 * m.rand()) : m.rand() * 2 - 1;
          out.mx = m.rand() * 2 - 1;
        }
        if (p.y === 0 && at.t < 0.04 && !near && canReach(p, b) >= 0 && b.y < 2.1) out.a = true;
        return out;
      }
    }
    const near = mate.human !== null && Math.abs(land.x - mate.x) < 1.2 ? (land.x < mate.x ? -0.35 : 0.35) : 0;   // meets the ball from the side where the person is not
    go(land.x + ai.err + near, land.z + ai.err * 0.5);
    const r = canReach(p, b);
    if (r >= 0 && b.vy < 2 && b.y < 2.15) out.a = true;
    const low = whenAt(b, 0.5);
    if (low && p.y === 0 && p.state !== 'dive' && low.t < 0.34) {
      const far = Math.hypot(low.x - p.x, low.z - p.z);
      if (far > 1.25 && far < 1.6 + p.run * low.t * 1.5 && m.rand() < 0.02 + 0.12 * p.skill) out.a = true;
    }
    return out;
  }
  // not mine: block at the net, or take up a position
  const theirs = m.poss === 1 - p.team;
  const front = Math.abs(p.x) < Math.abs(mate.x) || (mate.human !== null && Math.abs(mate.x) > 4);
  if (theirs && m.touches === 2 && front && (mate.human === null || Math.abs(mate.x) > 0.75 + LANE)) {   // a person at the net has the net
    const at = whenAt(b, 3.9);
    if (at && at.x * -s > 0 && at.x * -s < 2.6) {
      go(s * 0.75, at.z);
      if (!ai.jumped && at.t < 0.4 && at.t > 0.1) { ai.jumped = true; if (m.rand() < 0.15 + 0.6 * p.skill) out.b = true; }
      return out;
    }
  }
  let [wx, wz] = m.poss === p.team ? [s * 2.6, clamp(-mate.z * 0.8, -2.5, 2.5)] : [s * (front ? 2.9 : 6), front ? -1.3 : 1.3];
  // the camera looks across the court: a teammate waiting at the same distance from the net would be hidden behind the other
  if (mate.human !== null) wx = lane(p, mate, wx);
  else if (Math.abs(wx - mate.x) < 1.7) {
    const away = mate.x + (Math.abs(mate.x) < 3.2 ? s : -s) * 1.7;
    wx = s * clamp(away * s, 0.6, L - 0.5);
  }
  go(wx, wz);
  return out;
}

// ---------- one step ----------
const IDLE = {mx: 0, mz: 0, a: false, b: false};
const WHIFF = 0.75;
export const SERVE_CLOCK = 10;   // seconds a person has to serve before their kid does it themselves
// is the next point enough to win it, for either side?
export function gamePoint(m) {
  if (m.phase === 'over' || m.winner >= 0) return false;
  return [0, 1].some((t) => { const a = m.score[t] + 1; return (a >= m.to && a - m.score[1 - t] >= 2) || a >= m.to + 4; });
}
export function step(m, inputs = [], dt = DT) {
  if (m.freeze > 0) {
    m.freeze -= dt;
    // a press in the freeze is kept and acted on at the first step after it (dive, jump, hit), never counted as a swing at the air
    for (const p of m.players) if (p.human !== null && inputs[p.human]) { if (inputs[p.human].a) p.heldA = true; if (inputs[p.human].b) p.heldB = true; }
    return;
  }
  m.t += dt; m.phaseT += dt;
  const b = m.ball;
  if (m.phase === 'point' && m.phaseT > 2.1) {
    if (m.winner >= 0) { m.phase = 'over'; m.phaseT = 0; m.events.push({type: 'over', team: m.winner}); }
    else setupServe(m);
  }
  for (const p of m.players) {
    let inp = p.human === null ? think(m, p, dt) : (inputs[p.human] || IDLE);
    if ((m.phase === 'point' && (p.human !== null || m.players[p.i ^ 1].human === null)) || m.phase === 'over') inp = IDLE;
    if (p.heldA || p.heldB) { inp = {...inp, a: inp.a || !!p.heldA, b: inp.b || !!p.heldB}; p.heldA = p.heldB = false; }
    if (p.human !== null && m.phase === 'serve' && p.i === m.server && m.phaseT > SERVE_CLOCK)
      inp = {...inp, a: !b.tossed || (b.vy < 0 && b.y < 2.75)};
    p.poseT += dt; p.st += dt;
    const serving = m.phase === 'serve' && p.i === m.server;
    let mx = clamp(inp.mx, -1, 1), mz = clamp(inp.mz, -1, 1);
    const len = Math.hypot(mx, mz);
    if (len > 1) { mx /= len; mz /= len; }
    if (inp.a && !(p.whiff > 0 && m.phase === 'rally')) {
      p.buf = 0.22;
      if (p.human !== null && m.phase === 'rally' && m.players[p.i ^ 1].human === null && p.called !== m.rally
          && claimant(m, p.team) === (p.i ^ 1) && mayTouch(m, p) && canReach(p, b, 1.15) < 0 && (whenAt(b, 0.5)?.t ?? 0) >= 0.6) {
        // too early to dive, and it is your teammate's ball: this is "mine!"
        p.called = m.rally; p.buf = 0;
        m.events.push({type: 'mine', who: p.i, x: p.x, z: p.z});
      }
      if (serving && !b.tossed) {
        p.buf = 0; b.held = false; b.tossed = true; b.vx = 0; b.vz = 0; b.vy = 7.4;
        m.events.push({type: 'toss', who: p.i});
      } else if (p.y === 0 && (p.state === 'idle' || p.state === 'run') && mayTouch(m, p) && m.phase === 'rally' && canReach(p, b, 1.15) < 0) {
        // out of reach and coming down on this side: dive for it
        const low = whenAt(b, 0.5);
        if (low && low.t < 0.6 && low.x * sideOf(p.team) > -0.2) {
          const far = Math.hypot(low.x - p.x, low.z - p.z);
          if (far > 1.2 && far < 5.2) {
            p.state = 'dive'; p.st = 0;
            const sp = Math.min(13.5, Math.max(7, far / Math.max(low.t, 0.2)));
            p.dx = (low.x - p.x) / far * sp; p.dz = (low.z - p.z) / far * sp;
            m.events.push({type: 'dive', who: p.i});
          }
        }
      }
    }
    if (inp.b && p.y === 0 && (p.state === 'idle' || p.state === 'run') && !(serving && !b.tossed)) {
      p.vy = p.jumpV; p.state = 'jump'; p.st = 0;
      m.events.push({type: 'jump', who: p.i});
    }
    if (p.state === 'dive') {
      const k = p.st < 0.42 ? 1 - p.st / 0.6 : 0;
      p.vx = p.dx * k; p.vz = p.dz * k;
      if (p.st > 0.55) { p.state = 'getup'; p.st = 0; }
    } else if (p.state === 'down' || p.state === 'getup') {
      p.vx = p.vz = 0;
      if (p.st > (p.state === 'down' ? 1.25 : 0.38)) { p.state = 'idle'; p.st = 0; }
    } else {
      const sp = p.run * (p.y > 0 ? 0.55 : 1) * (serving ? 0.55 : 1);
      p.vx += (mx * sp - p.vx) * Math.min(1, dt * 16);
      p.vz += (mz * sp * 0.85 - p.vz) * Math.min(1, dt * 16);
      if (p.state !== 'jump') p.state = Math.hypot(p.vx, p.vz) > 0.8 ? 'run' : 'idle';
    }
    if (serving && b.tossed) p.vx = p.vz = 0;
    p.x += p.vx * dt; p.z += p.vz * dt;
    const s = sideOf(p.team);
    p.x = s < 0 ? clamp(p.x, -L - 2, -0.45) : clamp(p.x, 0.45, L + 2);
    if (serving) p.x = s * Math.max(Math.abs(p.x), L + 0.35);
    p.z = clamp(p.z, -D - 0.7, D + 0.7);
    if (p.y > 0 || p.vy > 0) {
      p.vy -= G * dt; p.y += p.vy * dt;
      if (p.y <= 0) { p.y = 0; p.vy = 0; if (p.state === 'jump') { p.state = 'idle'; p.st = 0; } }
    }
  }
  for (const t of [0, 2]) {   // teammates do not stand inside each other
    const a = m.players[t], c = m.players[t + 1], dx = c.x - a.x, dz = c.z - a.z, d = Math.hypot(dx, dz), gap = 0.95;
    if (d >= gap || a.y > 0.3 || c.y > 0.3 || a.state === 'dive' || c.state === 'dive' || (m.phase === 'serve')) continue;
    const mine = m.phase === 'rally' ? claimant(m, t >> 1) : -1;
    // whoever is going for the ball keeps their line; the other one gives way
    let wa = a.human !== null ? 0 : mine === a.i ? 0.1 : 0.5, wc = c.human !== null ? 0 : mine === c.i ? 0.1 : 0.5;
    if (wa + wc === 0) continue;
    const k = Math.min(1, dt * 9) * (gap - d) / (wa + wc), ux = d > 1e-6 ? dx / d : 0, uz = d > 1e-6 ? dz / d : 1;
    a.x -= ux * k * wa; a.z -= uz * k * wa; c.x += ux * k * wc; c.z += uz * k * wc;
    for (const p of [a, c]) p.x = p.team ? Math.max(p.x, 0.45) : Math.min(p.x, -0.45);
  }
  if (b.held) { holdBall(m); return; }
  if (m.phase === 'over') return;
  const px = b.x;
  b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  if (b.tossed) {   // a toss nobody hit comes back to the hand
    if (b.vy < 0 && b.y < 0.6) { b.tossed = false; b.held = true; holdBall(m); }
  }
  // blocks, then the net
  if (m.phase === 'rally' && px * b.x <= 0 && px !== b.x) {
    const from = px < 0 ? 0 : 1;
    let blocked = null;
    if (m.last >= 0 && m.players[m.last].team === from) for (const p of m.players) {
      if (p.team !== from && p.state === 'jump' && p.y > 0.5 && Math.abs(p.x) < 1.6 && Math.abs(p.z - b.z) < 1.15 && b.y < p.y + 3.3 && b.y > p.y + 1.4) { blocked = p; break; }
    }
    if (blocked) {
      const stuff = !b.sup && b.y < blocked.y + 2.95;
      b.x = sideOf(from) * 0.35;
      Object.assign(b, stuff ? lob(b, sideOf(from) * (2 + 2.5 * m.rand()), 0, b.z + (m.rand() * 2 - 1), b.y + 0.5)
        : lob(b, sideOf(blocked.team) * (3 + 3 * m.rand()), 0, (m.rand() * 2 - 1) * 2.5, 6.5));
      b.sup = false; b.hot = !!stuff; b.perfect = false;
      struck(m, blocked, 'block', {stuff});
    } else if (b.y < NET + BALL_R * 0.6) {
      b.x = sideOf(from) * BALL_R; b.vx = sideOf(from) * Math.min(1.6, Math.abs(b.vx) * 0.18); b.vz *= 0.3; b.vy = Math.min(b.vy, 0) * 0.3;
      b.sup = false; b.hot = false; b.perfect = false;
      m.events.push({type: 'net', x: 0, y: b.y, z: b.z});
    }
  }
  if (m.phase === 'rally' || m.phase === 'serve') {
    // hands: the closest player who pressed in time and may touch it
    let best = null, bd = 9;
    for (const p of m.players) {
      if (p.buf <= 0 && p.state !== 'dive') continue;
      if (!mayTouch(m, p)) continue;
      if (m.phase === 'serve' && b.vy > 0.5) continue;
      const r = canReach(p, b);
      if (r >= 0 && r < bd && b.x * sideOf(p.team) > -0.35) { best = p; bd = r; }
    }
    if (best) {
      const inp = best.human === null ? think(m, best, 0) : (inputs[best.human] || IDLE);
      hit(m, best, inp, bd);
      m.freeze = b.sup ? 0.34 : m.events.at(-1).type === 'spike' ? 0.11 : 0;
    }
  }
  for (const p of m.players) {
    p.whiff = Math.max(0, p.whiff - dt);
    // a press that met nothing is a swing at the air: the arms need a moment before the next one
    if (p.buf > 0 && p.buf <= dt && p.human !== null && m.phase === 'rally' && p.state !== 'dive') p.whiff = WHIFF;
    p.buf = Math.max(0, p.buf - dt);
  }
  if (b.y <= BALL_R && b.vy < 0 && !b.tossed) {
    b.y = BALL_R; b.vy = -b.vy * 0.42; b.vx *= 0.6; b.vz *= 0.6;
    if (b.vy < 1.2) b.vy = 0;
    if (m.phase === 'rally') {
      const inside = Math.abs(b.x) <= L + BALL_R && Math.abs(b.z) <= D + BALL_R;
      const down = b.x < 0 ? 0 : 1, lastTeam = m.players[m.last].team;
      m.events.push({type: 'land', x: b.x, z: b.z, inside, sup: b.sup});
      b.sup = false; b.perfect = false;
      award(m, inside ? 1 - down : 1 - lastTeam, inside ? (down === lastTeam ? 'short' : 'in') : 'out');
    }
  }
  if (b.y < BALL_R) b.y = BALL_R;
}
