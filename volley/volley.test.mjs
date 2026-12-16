// Saltwater Slam without a browser: ball physics, touches, scoring, and whole matches between computers. node volley/volley.test.mjs
import {L, D, NET, G, BALL_R, DT, TEAMS, lob, drive, whenAt, newMatch, step, award, canReach, serveTarget, claimant, advice, gamePoint, SERVE_CLOCK} from './core.js';

let bad = 0;
const check = (c, what) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + what); };
const fly = (b, v, fn) => {
  const s = {...b, ...v};
  for (let i = 0; i < 2000; i++) {
    const px = s.x, py = s.y;
    s.vy -= G * DT / 4; s.x += s.vx * DT / 4; s.y += s.vy * DT / 4; s.z += s.vz * DT / 4;
    if (fn && fn(s, px, py)) return s;
    if (s.vy < 0 && s.y <= 0) return s;
  }
  return s;
};

// ---- flights
let b = {x: -6, y: 1.2, z: 2};
let e = fly(b, lob(b, -2, 0, -1, 6));
check(Math.abs(e.x + 2) < 0.1 && Math.abs(e.z + 1) < 0.1, 'a lob comes down where it was aimed');
let top = 0; fly(b, lob(b, -2, 0, -1, 6), (s) => { top = Math.max(top, s.y); });
check(Math.abs(top - 6) < 0.05, 'a lob rises to its apex');
for (const [from, tx, tz] of [[{x: -1.2, y: 4.2, z: 0}, 6, 2], [{x: -3, y: 3, z: -2}, 3, -3], [{x: -9.5, y: 2.6, z: 1}, 7, 0], [{x: 1, y: 3.4, z: 1}, -2, 3]]) {
  let yn = Infinity;
  e = fly(from, drive(from, tx, 0, tz, 0.7), (s, px) => { if (px * s.x <= 0 && px !== s.x) yn = s.y; });
  check(yn > NET + BALL_R * 0.6, `a drive from ${from.x},${from.y} to ${tx} clears the net`);
  check(Math.abs(e.x - tx) < 0.2 && Math.abs(e.z - tz) < 0.2, `a drive from ${from.x},${from.y} lands at ${tx},${tz}`);
}
let w = whenAt({x: 0, y: 5, z: 0, vx: 2, vy: 0, vz: 0}, 1);
check(Math.abs(w.t - Math.sqrt(8 / G)) < 1e-6 && Math.abs(w.x - 2 * w.t) < 1e-6, 'whenAt says when and where the ball reaches a height');
check(whenAt({x: 0, y: 1, z: 0, vx: 0, vy: 1, vz: 0}, 5) === null, 'whenAt says null for a height the ball never reaches');

// ---- scoring
let m = newMatch({to: 7});
award(m, 0, 'in');
check(m.score.join() === '1,0' && m.serving === 0 && m.phase === 'point', 'the serving side scores and keeps the serve');
award(m, 0, 'in');
check(m.score.join() === '1,0', 'no second point while the first is being called');
m.phase = 'rally'; award(m, 1, 'out');
check(m.score.join() === '1,1' && m.serving === 1 && m.serveWho[1] === 1, 'a side-out gives the other side the serve, with its other player');
m.score = [6, 6]; m.phase = 'rally'; award(m, 0, 'in');
check(m.winner === -1, '7-6 is not a win: two clear points are needed');
m.phase = 'rally'; award(m, 0, 'in');
check(m.winner === 0, '8-6 wins');
m = newMatch({to: 7}); m.score = [10, 10]; m.phase = 'rally'; award(m, 1, 'in');
check(m.winner === 1, 'the cap ends it at 11');

// ---- the ball and the floor
const rallyWith = (ball, last) => {
  const q = newMatch({humans: [0, 1, 2, 3]});
  q.phase = 'rally'; q.last = last; q.poss = last >> 1; q.touches = 3;
  Object.assign(q.ball, {held: false, tossed: false, ...ball});
  for (let i = 0; i < 600 && q.phase === 'rally'; i++) step(q, []);
  return q;
};
check(rallyWith({x: 5, y: 3, z: 0, vx: 0, vy: 0, vz: 0}, 0).score.join() === '1,0', 'a ball landing in the right court is a point for the left team');
check(rallyWith({x: -5, y: 3, z: 0, vx: 0, vy: 0, vz: 0}, 2).score.join() === '0,1', 'a ball landing in the left court is a point for the right team');
check(rallyWith({x: L + 2, y: 3, z: 0, vx: 0, vy: 0, vz: 0}, 0).score.join() === '0,1', 'a ball hit long is a point against the team that hit it');
check(rallyWith({x: 4, y: 3, z: D + 1.5, vx: 0, vy: 0, vz: 0}, 0).score.join() === '0,1', 'a ball hit wide is a point against the team that hit it');
let q = rallyWith({x: -1.2, y: 2, z: 0, vx: 7, vy: 1, vz: 0}, 0);
check(q.events.some((x) => x.type === 'net') && q.score.join() === '0,1', 'a ball into the net drops back and loses the point');

// ---- touches
q = newMatch({humans: [0, null, null, null]});
q.phase = 'rally'; q.last = 0; q.poss = 0; q.touches = 1;
const p0 = q.players[0];
Object.assign(q.ball, {held: false, tossed: false, x: p0.x, y: 1.6, z: p0.z, vx: 0, vy: 0, vz: 0});
step(q, [{mx: 0, mz: 0, a: true, b: false}]);
check(q.touches === 1 && !q.events.some((x) => ['bump', 'set', 'free'].includes(x.type)), 'the same player cannot touch the ball twice in a row');

const touchAs = (touches, poss, ball, setup = () => {}) => {
  const r = newMatch({humans: [0, null, null, null]});
  r.phase = 'rally'; r.last = touches ? 1 : 2; r.poss = poss; r.touches = touches;
  const p = r.players[0]; setup(p);
  Object.assign(r.ball, {held: false, tossed: false, x: p.x, y: 1.6, z: p.z, vx: 0, vy: 0, vz: 0}, ball);
  step(r, [{mx: 0, mz: 0, a: true, b: false}]);
  return r;
};
check(touchAs(0, 1, {}).events.at(-1).type === 'bump', 'the first touch is a bump');
q = touchAs(1, 0, {});
check(q.events.at(-1).type === 'set' && q.ball.perfect, 'the second touch is a set, and a clean one is perfect');
check(touchAs(2, 0, {}).events.at(-1).type === 'free', 'the third touch from the sand goes over');
check(touchAs(2, 0, {y: 3.9}, (p) => { p.y = 1.3; p.state = 'jump'; p.x = -2; }).events.at(-1).type === 'spike', 'a hit in the air is a spike');
check(touchAs(2, 0, {y: 3.9, perfect: true}, (p) => { p.y = 1.35; p.state = 'jump'; p.x = -2; }).events.at(-1).type === 'super', 'a perfect set spiked at full reach is a SUPER');
check(touchAs(2, 0, {y: 4.35, perfect: true}, (p) => { p.y = 1.2; p.state = 'jump'; p.x = -2; }).events.at(-1).type === 'spike', 'a perfect set hit off the sweet spot is an ordinary spike');
check(touchAs(0, 1, {sup: true}, () => {}).events.at(-1).type === 'bump', 'a super dug in the middle of the arms is saved');
q = newMatch({humans: [0, null, null, null]});
q.phase = 'rally'; q.last = 2; q.poss = 1; q.touches = 3;
Object.assign(q.ball, {held: false, tossed: false, sup: true, x: q.players[0].x + 1.1, y: 1.6, z: q.players[0].z, vx: 0, vy: 0, vz: 0});
step(q, [{mx: 0, mz: 0, a: true, b: false}]);
check(q.events.at(-1).type === 'crush' && q.players[0].state === 'down', 'a super met at arm\'s end knocks the player flat');

// ---- dive and block
q = newMatch({humans: [0, null, null, null]});
q.phase = 'rally'; q.last = 2; q.poss = 1; q.touches = 3;
const d0 = q.players[0];
Object.assign(q.ball, {held: false, tossed: false, x: d0.x + 3, y: 2.6, z: d0.z, vx: 0, vy: -1, vz: 0});
q.players[1].x = -0.5; q.players[1].z = -4.5;
step(q, [{mx: 0, mz: 0, a: true, b: false}]);
check(d0.state === 'dive', 'the hit button out of reach of a falling ball is a dive');
for (let i = 0; i < 90 && !q.events.some((x) => x.type === 'dig'); i++) step(q, []);
check(q.events.some((x) => x.type === 'dig' && x.who === 0), 'the dive digs the ball up');

q = newMatch({humans: [0, 1, 2, 3]});
q.phase = 'rally'; q.last = 0; q.poss = 0; q.touches = 3;
Object.assign(q.players[3], {x: 0.7, z: 0, y: 1.4, vy: 1, state: 'jump'});
Object.assign(q.ball, {held: false, tossed: false, x: -0.05, y: 3.6, z: 0, vx: 12, vy: -1, vz: 0});
for (let i = 0; i < 10; i++) step(q, []);
check(q.events.some((x) => x.type === 'block' && x.who === 3), 'a jumping player at the net blocks a spike');
check(q.ball.vx < 0, 'the block sends the ball back');

// ---- personal space
q = newMatch({humans: [0, null, 1, 3]});
q.phase = 'point'; q.phaseT = 0;
Object.assign(q.players[0], {x: -4, z: 0}); Object.assign(q.players[1], {x: -3.9, z: 0.05});
for (let i = 0; i < 180; i++) step(q, []);
check(Math.hypot(q.players[1].x - q.players[0].x, q.players[1].z - q.players[0].z) > 0.85, 'a computer teammate steps out of a player it is standing in');
check(q.players[0].x === -4 && q.players[0].z === 0, 'and the person is not pushed');

// ---- the serve goes where the aim ring says
for (const [mx, mz] of [[0, 0], [1, 0.6], [-1, -0.6]]) {
  const r = newMatch({humans: [0, null, null, null]}), p = r.players[0];
  Object.assign(r.ball, {held: false, tossed: true, x: p.x, y: 2.6, z: p.z, vx: 0, vy: -0.1, vz: 0});
  step(r, [{mx, mz, a: true, b: false}]);
  const land = whenAt(r.ball, 0), want = serveTarget(0, mx, mz);
  check(r.phase === 'rally' && Math.hypot(land.x - want.x, land.z - want.z) < 0.6, `a clean serve with the stick at ${mx},${mz} lands on the aim ring`);
}

// ---- calling for the ball
q = newMatch({humans: [0, null, null, null]});
q.phase = 'rally'; q.last = 2; q.poss = 1; q.touches = 3; q.rally = 4;
Object.assign(q.players[0], {x: -8, z: 3}); Object.assign(q.players[1], {x: -3, z: -2});
Object.assign(q.ball, {held: false, tossed: false, x: -3, y: 7, z: -2, vx: 0, vy: 2, vz: 0});
check(claimant(q, 0) === 1, 'a ball over the computer teammate is theirs');
step(q, [{mx: 0, mz: 0, a: true, b: false}]);
check(q.events.some((x) => x.type === 'mine' && x.who === 0) && claimant(q, 0) === 0, 'the hit button calls "mine!" and the ball is yours');
q.rally++;
check(claimant(q, 0) === 1, 'the call lasts for that flight only');

// ---- nobody waits behind their teammate
for (const mateX of [-2.6, -6]) {
  const r = newMatch({humans: [0, null, null, null]});
  r.phase = 'rally'; r.last = 0; r.poss = 0; r.touches = 1; r.rally = 3;
  Object.assign(r.players[0], {x: mateX, z: 1.5}); Object.assign(r.players[1], {x: mateX + 0.2, z: -2});
  Object.assign(r.ball, {held: false, tossed: false, x: 6, y: 40, z: 0, vx: 0, vy: 25, vz: 0});
  r.last = 1;
  for (let i = 0; i < 240; i++) { step(r, []); Object.assign(r.players[0], {x: mateX, z: 1.5}); }
  check(Math.abs(r.players[1].x - mateX) > 1.3, `a waiting teammate steps out of line with a player standing at ${mateX}`);
}

// ---- advice after a loss
const did = {touches: 9, jumps: 4, out: 0, dives: 2, calls: 1};
check(/GET UNDER THE RING/.test(advice({...did, touches: 0}, false)), 'someone who never touched the ball is told how to');
check(/BLUE BUOY: JUMP/.test(advice({...did, jumps: 0}, true)), 'someone who never jumped is told about spiking, in touch words on a phone');
check(/LANDING OUT/.test(advice({...did, out: 3}, false)), 'someone who kept hitting out is told about aiming');
check(/DIVE/.test(advice({...did, dives: 0}, false)) && /MINE/.test(advice({...did, calls: 0}, false)) && /SUPER SLAM/.test(advice(did, false)), 'then dives, then calling, then the super slam');

// ---- swinging at the air
{
  const r = newMatch({humans: [0, null, null, null]}), p = r.players[0];
  r.phase = 'rally'; r.last = 2; r.poss = 1; r.touches = 3; r.rally = 2;
  const park = () => Object.assign(r.ball, {held: false, tossed: false, x: 7, y: 12, z: 0, vx: 0, vy: 6, vz: 0});
  park(); p.called = r.rally;
  step(r, [{mx: 0, mz: 0, a: true, b: false}]);
  for (let i = 0; i < 40; i++) { park(); step(r, []); }
  check(p.whiff > 0, 'a press that meets nothing is a whiff');
  Object.assign(r.ball, {x: p.x, y: 1.6, z: p.z, vx: 0, vy: 0, vz: 0});
  step(r, [{mx: 0, mz: 0, a: true, b: false}]);
  check(!r.events.some((e) => e.who === 0 && ['bump', 'dig', 'set'].includes(e.type)), 'and the very next press, straight after it, does nothing');
  p.whiff = 0; r.events.length = 0;
  Object.assign(r.ball, {x: p.x, y: 1.6, z: p.z, vx: 0, vy: 0, vz: 0});
  step(r, [{mx: 0, mz: 0, a: true, b: false}]);
  check(r.events.some((e) => e.who === 0 && ['bump', 'dig', 'set', 'shank'].includes(e.type)), 'once the arms are back, the press plays the ball');
}

// ---- the serve clock, and game point
{
  const r = newMatch({humans: [0, null, null, null]});
  for (let i = 0; i < 120 * (SERVE_CLOCK - 1); i++) step(r, []);
  check(r.phase === 'serve' && !r.ball.tossed, 'a person has their time to serve');
  let served = false;
  for (let i = 0; i < 120 * 5 && !served; i++) { step(r, []); served = r.phase === 'rally'; }
  check(served, 'and if they do nothing, their kid serves for them');
  const at = (score, to = 15) => gamePoint({phase: 'serve', winner: -1, score, to});
  check(!at([13, 9]) && at([14, 9]) && at([9, 14]) && !at([15, 15]) && at([16, 15]) && at([18, 18]) && at([10, 4], 11), 'game point is called exactly when one point wins it');
}

// ---- reach
check(canReach({x: 0, z: 0, y: 0, state: 'idle'}, {x: 0.5, z: 0, y: 2}) >= 0, 'standing reach covers a ball overhead');
check(canReach({x: 0, z: 0, y: 0, state: 'idle'}, {x: 0.5, z: 0, y: 4}) < 0, 'standing reach does not cover a high ball');
check(canReach({x: 0, z: 0, y: 0, state: 'down'}, {x: 0.5, z: 0, y: 1}) < 0, 'a player flat on the sand reaches nothing');

// ---- whole matches, computer against computer
const seen = new Set(); let finished = 0, rallies = 0, touches = 0, worst = 0, sound = true;
for (let seed = 1; seed <= 30; seed++) {
  const g = newMatch({teams: [TEAMS[seed % 6], TEAMS[(seed + 2) % 6]], humans: [null, null, null, null], seed, to: 7});
  let t = 0;
  for (; t < 120 * 900 && g.phase !== 'over'; t++) {
    step(g, []);
    for (const ev of g.events) {
      seen.add(ev.type);
      if (ev.type === 'point') { rallies++; touches += ev.rally; worst = Math.max(worst, ev.rally); }
    }
    g.events.length = 0;
    if (!Number.isFinite(g.ball.x + g.ball.y + g.ball.z)) { sound = false; break; }
  }
  if (g.phase === 'over') finished++; else console.log('  unfinished seed', seed, g.score, g.phase, g.ball);
}
check(sound, 'the ball never leaves the numbers');
check(finished === 30, 'thirty computer matches all finish');
console.log(`  ${rallies} points, ${(touches / rallies).toFixed(1)} touches a point, longest ${worst}`);
check(touches / rallies > 2.5 && touches / rallies < 16, 'rallies are rallies, and short');
check(worst <= 28, `no rally drags on (the longest was ${worst} touches)`);
for (const t of ['serve', 'bump', 'set', 'spike', 'block', 'dive', 'super', 'point']) check(seen.has(t), `computer matches contain a ${t}`);

let strong = 0;
for (let seed = 1; seed <= 40; seed++) {
  const flip = seed & 1, pair = flip ? [TEAMS[5], TEAMS[0]] : [TEAMS[0], TEAMS[5]];
  const g = newMatch({teams: pair, humans: [null, null, null, null], seed: seed + 100, to: 7, serving: seed & 2 ? 1 : 0});
  for (let t = 0; t < 120 * 900 && g.phase !== 'over'; t++) { step(g, []); g.events.length = 0; }
  if (g.winner === (flip ? 0 : 1)) strong++;
}
check(strong >= 27, `the Leviathans beat the Dune Dogs most of the time (${strong}/40)`);

console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
