// feel.js against the real sim: a floor mark covers exactly what the slam hits and is full when it lands; the flail cannot limp on ticks
import {newState, addHero, step, pickBoss, snapshot} from './sim.js';
import {floorTells, dodgeCue, flailFor, flailWeight, contactWeight, SLAM_HALF} from './feel.js';
let fails = 0; const ok = (c, m) => {if (!c) {fails++; console.log('FAIL feel: ' + m)}};
const DT = 1 / 60;
function attack(state, x) {
  const S = newState(); const h = addHero(S, {ch: 0}); pickBoss(S, 'champion'); const b = S.boss;
  Object.assign(b, {state, st: 0, fired: 0, opt: {}, next: 999, supT: 999, rise: b.rest}); Object.assign(h, {x, inv: 0});
  return {S, h, b, run() {h.inv = 0; step(S, DT, {[h.id]: {}}); S.fx.length = 0; return snapshot(S)}};
}
for (const state of ['shock', 'maceslam']) {
  for (const off of [0, SLAM_HALF[state] - .1, SLAM_HALF[state] + .1]) {
    const A = attack(state, 0); A.run(); const tx = A.b.body[4];
    let last = null, hit = false;
    for (let i = 0; i < 600 && !A.b.fired; i++) {const hp = A.h.hp; A.h.x = tx + off; const snap = A.run(); hit = A.h.hp < hp; const t = floorTells(snap.b)[0]; if (t) last = {t, snap}}
    ok(last && last.t.x === tx && last.t.u > .97, state + ': the mark is at the blow and full when it lands');
    ok(hit === off < SLAM_HALF[state], state + ': hit at ' + off.toFixed(1) + ' from the mark = inside it');
    ok((dodgeCue(last.snap, {x: tx + off, y: 0}) === 'MOVE') === off < SLAM_HALF[state], state + ': MOVE only inside the mark');
  }
}
{
  const A = attack('sweep', 0); let dir = 0, warned = null, hitAt = null;
  for (let i = 0; i < 600 && hitAt == null; i++) {const hp = A.h.hp; const snap = A.run(); const t = floorTells(snap.b)[0];
    if (t && t.kind === 'sweep') dir = t.dir;
    if (warned == null && dodgeCue(snap, A.h, dir) === 'JUMP') warned = i;
    if (A.h.hp < hp) hitAt = i}
  ok(dir !== 0, 'sweep: the wind-up is marked with its direction');
  ok(warned != null && hitAt != null && (hitAt - warned) * DT > .4, 'sweep: JUMP shows more than 0.4 s before the beam arrives');
}
ok(contactWeight(.25, .03) === 0 && contactWeight(.9, .1) === 2 && contactWeight(.4, .06) === -1, 'only your own swing kicks hold the pose');
const a = flailFor(null, .05, 0, false), big = flailFor(null, .4, 0, false), doodle = flailFor(null, .05, 0, true);
ok(a && big.dur > a.dur && big.kick > a.kick && big.dur < .8, 'a harder hit flails longer and stronger, under a second');
ok(doodle.dur > a.dur && doodle.w > a.w && doodle.kick > a.kick && doodle.pin < a.pin, 'stick heroes are floppier');
ok(flailFor(null, .005, 0, true) === null, 'a damage tick does not limp');
ok(flailFor(a, .05, a.dur + .1, false) === null && flailFor(a, .05, a.dur + .3, false), 'no chain of small flails');
ok(flailWeight(a, a.dur) === 0 && flailWeight(a, 0) === a.w, 'the flail blends back on its own');
if (!fails) console.log('PASS feel: floor marks match the slam and the sweep, flail sizing, contact holds');
export {fails};
if (fails) process.exitCode = 1;
