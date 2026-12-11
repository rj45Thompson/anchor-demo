// UC-SBF31 step 3: the minion ragdoll (ragdoll.js) in node - the joint limits hold, energy decays, the body comes to rest ON the deck
// (not in it), a platform top holds it, the dropped shield lies flat, the fixed-step driver caps its substeps, nothing goes NaN over
// 10k steps; and the sim says what hit a minion (the 'mh' event the view's ragdolls are seeded from, alternate 3a).
//   node void-titan/ragdoll.test.mjs
import {posePoints, Ragdoll, Shield, J, JN, NP, DIMS, RAD, BONES, STEP, pelvisFrame} from './ragdoll.js';
import {ROSTER, newState, addHero, step, pickBoss, MOB} from './sim.js';
export let fails = 0; const ok = (c, m) => {if (!c) {fails++; console.log('FAIL ragdoll:', m)}};
const fin = P => P.every(Number.isFinite);
// a seeded random, so a failure reproduces
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const STAND = {lean: .05, t1: .15, k1: .2, t2: -.12, k2: .15, a1: .3, e1: .6, a2: .2, e2: .5};
const yMin = P => {let m = Infinity; for (let i = 0; i < NP; i++) m = Math.min(m, P[i * 3 + 1] - RAD[i]); return m};

// poses: bones have their lengths, the lowest point rests on y, and facing -1 is the same body turned round (not mirrored)
{const P = posePoints(STAND, 2, 0, -.45, 1);
 const L = (a, b) => Math.hypot(P[J[a] * 3] - P[J[b] * 3], P[J[a] * 3 + 1] - P[J[b] * 3 + 1], P[J[a] * 3 + 2] - P[J[b] * 3 + 2]);
 ok(Math.abs(L('hpL', 'knL') - DIMS.thigh) < 1e-9 && Math.abs(L('knR', 'ftR') - DIMS.shin) < 1e-9 && Math.abs(L('shL', 'elL') - DIMS.ua) < 1e-9 && Math.abs(L('pel', 'chs') - DIMS.spine) < 1e-9, 'a pose keeps every bone its length');
 ok(Math.abs(yMin(P)) < 1e-9, 'a grounded pose rests its lowest point on the floor (' + yMin(P).toFixed(4) + ')');
 for (const f of [1, -1]) {const Q = posePoints(STAND, 0, 0, 0, f), F = pelvisFrame(Q);
  ok(Math.sign(F.f[0]) === f && F.s[2] * f > .9, 'facing ' + f + ': forward is ' + f + ' x and the right hip is on the ' + (f > 0 ? '+' : '-') + 'z side (a turn, not a mirror)')}
 const S = posePoints(STAND, 0, 0, 0, 1, .9); ok(Math.abs(Math.hypot(S[J.hpL * 3] - S[J.knL * 3], S[J.hpL * 3 + 1] - S[J.knL * 3 + 1], S[J.hpL * 3 + 2] - S[J.knL * 3 + 2]) - .9 * DIMS.thigh) < 1e-9, 'scale shrinks the body')}

// the limits are already held by every clip pose the game uses, so a ragdoll does not snap when it starts
{const poses = [STAND, {lean: .4, a1: 2.6, e1: .3, a2: -.6, e2: 1.2, t1: .5, k1: .4, t2: -.5, k2: .2}, {lean: -.4, tilt: .3, a1: 2.2, e1: .6, a2: 1.9, e2: .6, t1: .6, k1: .9, t2: -.3, k2: .2},
  {lean: .5, t1: .9, k1: 1.4, t2: -.8, k2: .3, a1: -.9, e1: 1.5, a2: .9, e2: 1.5}, {roll: Math.PI / 2, lean: .1, t1: .1, k1: .1, t2: 0, k2: .1}];
 poses.forEach((p, i) => {const r = new Ragdoll(posePoints(p, 0, 0, -.45, 1)); ok(r.limitError() < .02, 'clip pose ' + i + ' starts inside every joint limit (' + r.limitError().toFixed(3) + ' rad over)')})}

// a heavy hit: thrown, tumbles, every limit held while it flies, energy decays, it comes to rest ON the deck and sleeps
{const r = new Ragdoll(posePoints(STAND, 0, 0, -.45, 1)); r.impulse(9, 8, .4, .3, 1.9, -.45, .5);
 let lim = 0, len = 0, sink = 0; const e0 = r.energy(); let eMid = 0, steps = 0;
 for (let i = 0; i < 600; i++) {r.step(); steps++; lim = Math.max(lim, r.limitError()); len = Math.max(len, r.lengthError()); sink = Math.min(sink, yMin(r.p)); if (i === 20) eMid = r.energy()}
 ok(lim < .12, 'joint limits hold while it flies and lands (worst ' + lim.toFixed(3) + ' rad over a limit)');
 ok(len < .04, 'bones keep their length (worst ' + len.toFixed(3) + ' units on a 2.6 tall body)');
 ok(sink > -.03, 'no point sinks into the deck (deepest ' + sink.toFixed(3) + ')');
 ok(eMid < e0 && r.energy() < eMid, 'energy decays (' + e0.toFixed(0) + ' -> ' + eMid.toFixed(0) + ' -> ' + r.energy().toFixed(0) + ')');
 let n = 0; while (!r.asleep && n++ < 2000) r.step();
 ok(r.asleep, 'it comes to rest and sleeps (' + (steps + n) + ' steps)');
 ok(r.p[J.pel * 3 + 1] < .45 && yMin(r.p) > -.02, 'it lies on the deck (pelvis at ' + r.p[J.pel * 3 + 1].toFixed(2) + ', lowest ' + yMin(r.p).toFixed(3) + ')');
 ok(r.p[J.pel * 3] > 1, 'it was thrown the way it was hit (pelvis at x ' + r.p[J.pel * 3].toFixed(2) + ')');
 const before = r.p[J.pel * 3]; r.impulse(-6, 7, 0, r.p[J.chs * 3], r.p[J.chs * 3 + 1], r.p[J.chs * 3 + 2]); ok(!r.asleep, 'a hit wakes it');
 for (let i = 0; i < 30; i++) r.step(); ok(r.p[J.pel * 3] < before, 'a second hit (UC-SBF31 4, the juggle) takes the new impulse')}

// a platform top holds it: dropped from above onto [-2, 2] at height 2.2, it rests on the top, not the deck
{const floor = (x, y, z) => x >= -2 && x <= 2 && Math.abs(z) < 1.1 && y >= 2.2 - .05 ? 2.2 : 0;
 const r = new Ragdoll(posePoints({...STAND, air: true}, 0, 3.6, -.45, 1), {floor}); r.setVel(.3, 0, 0);
 for (let i = 0; i < 2500 && !r.asleep; i++) r.step();
 ok(r.asleep && r.p[J.pel * 3 + 1] > 2.25 && r.p[J.chs * 3 + 1] > 2.25, 'a ragdoll dropped on a platform rests on its top, not the deck (pelvis ' + r.p[J.pel * 3 + 1].toFixed(2) + ', chest ' + r.p[J.chs * 3 + 1].toFixed(2) + ')')}

// 10k steps of rough handling: random hits every 600 steps, never NaN; the limits hold once 0.75 s has passed after each hit
// (a 15 m/s hit can bend a joint past its limit for a few dozen frames before the solver brings it back), and lengths always
{const r = new Ragdoll(posePoints(STAND, 0, 0, -.45, 1)); let bad = 0, lim = 0, limHit = 0, len = 0;
 for (let i = 0; i < 10000; i++) {
  if (i % 600 === 0 && i < 9000) {const k = JN[Math.floor(rnd() * NP)], j = J[k] * 3; r.impulse((rnd() - .5) * 30, rnd() * 18, (rnd() - .5) * 6, r.p[j], r.p[j + 1], r.p[j + 2], .5)}
  r.step(); if (!fin(r.p) || !fin(r.q)) {bad++; break}
  if (i % 5 === 0) {const e = r.limitError(); if (i % 600 >= 45) lim = Math.max(lim, e); else limHit = Math.max(limHit, e); len = Math.max(len, r.lengthError())}}
 ok(!bad, 'no NaN over 10k steps of random hits');
 ok(lim < .12, '10k steps: limits held after each hit settles (worst ' + lim.toFixed(3) + ' rad; in the first 0.75 s ' + limHit.toFixed(3) + ')');
 ok(limHit < .7, '10k steps: even right after a hit no joint is more than 40 degrees past its limit (' + limHit.toFixed(3) + ' rad)');
 ok(len < .06, '10k steps: bones keep their length (worst ' + len.toFixed(3) + ' units)');
 ok(r.asleep && yMin(r.p) > -.03, '10k steps: at rest on the deck at the end');
 ok(r.p.every((v, i) => i % 3 !== 0 || Math.abs(v) <= 12) && r.p.every((v, i) => i % 3 !== 2 || (v >= -3.8 && v <= 3)), 'it stays inside the arena box')}

// an extreme single kick (a planted fault: a launcher 10 x the game's) still never goes NaN
{const r = new Ragdoll(posePoints(STAND, 0, 0, 0, 1)); r.impulse(120, 120, 60, 0, 1.5, 0, .4); let good = true; for (let i = 0; i < 2000; i++) {r.step(); if (!fin(r.p)) {good = false; break}} ok(good, 'a 10x launcher does not explode the solver')}

// the shield: dropped edge-first, it bounces and lies FLAT on the deck, separate from the body
{const s = new Shield([0, 1.4, -.3], [Math.sin(.4), 0, Math.cos(.4)], [0, 1, 0]); s.setVel(3, 2, 0); s.impulse(0, 0, 2, 0, 2.1, -.3, .3);
 for (let i = 0; i < 3000 && !s.asleep; i++) s.step(); const o = s.pose();
 ok(s.asleep && Math.abs(o.n[1]) > .9, 'the dropped shield comes to rest lying flat (normal y ' + o.n[1].toFixed(2) + ')');
 ok(o.c[1] > .02 && o.c[1] < .3, 'the shield lies on the deck, not in it (centre y ' + o.c[1].toFixed(3) + ')');
}

// the fixed-step driver (UC-SBF31 3b): 60 Hz, a long frame runs at most maxSub steps and drops the rest; short frames accumulate
{const r = new Ragdoll(posePoints(STAND, 0, 3, 0, 1, 1)); ok(r.update(1, 2) === 2, 'a 1 s frame runs only 2 substeps on a phone');
 ok(r.update(STEP / 2, 3) === 0 && r.update(STEP / 2, 3) === 1, 'two half steps make one step');
 const a = new Ragdoll(posePoints(STAND, 0, 3, 0, 1)), b = new Ragdoll(posePoints(STAND, 0, 3, 0, 1));
 for (let i = 0; i < 60; i++) a.update(1 / 60); for (let i = 0; i < 120; i++) b.update(1 / 120);
 ok(Math.abs(a.p[J.pel * 3 + 1] - b.p[J.pel * 3 + 1]) < 1e-9, 'the same second at 60 or 120 fps gives the same body (fixed step)')}

// the anchor: a launched minion's ragdoll is pulled toward the sim's position while it flies
{const r = new Ragdoll(posePoints({...STAND, air: true}, 0, 2, 0, 1)); r.anchor = {x: 3, y: 4, k: .08};
 for (let i = 0; i < 90; i++) r.step(); ok(Math.abs(r.p[J.pel * 3] - 3) < .5 && Math.abs(r.p[J.pel * 3 + 1] - 4) < .8, 'the anchored pelvis follows the sim (at ' + r.p[J.pel * 3].toFixed(2) + ', ' + r.p[J.pel * 3 + 1].toFixed(2) + ')')}

// alternate 3a: the sim reports each hit on a minion as ['mh', id, direction, weight, what] - and the event changes no sim state
{const S = newState(); const h = addHero(S, {ch: ROSTER.findIndex(r => r.n === 'Storm')}); pickBoss(S, 'champion');
 Object.assign(S.boss, {state: 'idle', st: 0, rise: S.boss.rest, next: 999, supT: 999}); h.inv = 999; h.hp = h.maxHp = 99999; h.x = 0; h.face = 1;
 const idle = n => {for (let i = 0; i < n; i++) step(S, 1 / 60, {[h.id]: {pc: {...h.pc}}})}; idle(10); S.fx.length = 0;
 const plant = (k, x, hp) => {const m = {id: 900 + S.mobs.length, k, x, y: 0, vy: 0, vx: 0, face: -1, hp: hp ?? MOB[k].hp, max: MOB[k].hp, cd: 99, wind: 0, hurt: 0, stun: 0, guard: 0}; S.mobs.push(m); return m};
 const swing = k => {step(S, 1 / 60, {[h.id]: {pc: {...h.pc, [k]: (h.pc[k] || 0) + 1}}}); let i = 0; while (h.act && i++ < 90) idle(1); idle(2)};
 const g = plant('grunt', .8); swing('a'); const e = S.fx.find(x => x[0] === 'mh');
 ok(e && e[1] === g.id && e[2] === 1 && e[4] === 0, 'a light hit reports [mh, id, +1, weight, 0] (' + JSON.stringify(e) + ')');
 S.fx.length = 0; g.x = .8; g.y = 0; g.vy = 0; swing('hv'); const L = S.fx.find(x => x[0] === 'mh');
 ok(L && L[3] === 2 && L[4] === 1 && g.vy > 0, 'a heavy reports a launch (' + JSON.stringify(L) + ')');
 S.mobs.length = 0; idle(30); h.x = 0; h.face = 1; S.fx.length = 0; const k = plant('grunt', .8, 1); swing('a'); const K = S.fx.find(x => x[0] === 'mh');
 ok(K && K[1] === k.id && K[4] === 2 && !S.mobs.includes(k), 'the killing blow reports a kill (' + JSON.stringify(K) + ')')}

if (!fails) console.log('PASS ragdoll: limits hold, energy decays, rests on the deck and platforms, shield lies flat, 60 Hz capped, no NaN in 10k steps, the sim reports minion hits');
