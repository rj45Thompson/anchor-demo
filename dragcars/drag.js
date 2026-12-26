// drag.js - the drag strip (UC-22): a quarter mile, the start tree, the timing slip and the shift coach. Pure: no DOM and no three,
// so the page and node (test/drag.test.mjs) run the same code. Units: Unreal's (cm, X forward, Z up) for the world; metres, km/h
// and seconds on the slip.
//
// READ / DERIVED / AUTHORED, each said here:
//   the distances are DERIVED from their definitions (1 ft = 0.3048 m exactly: 60 ft, 1/8 mile = 660 ft, 1/4 mile = 1320 ft);
//   the tree is READ: a Sportsman tree lights its three ambers 0.5 s apart and the green 0.5 s after the last; a foul (red light)
//   is crossing the line before the green (https://en.wikipedia.org/wiki/Christmas_tree_(drag_racing), read 2026-11-06);
//   the road grip is READ (data/track.json surface_friction.road, the template's own road);
//   the best shift point of each gear is DERIVED from the car's own torque curve and gear ratios (shiftPoints);
//   AUTHORED: the 1 ft roll-out before the clock starts (Dragy reports a "(1ft)" roll-out time beside its 0-100), the shift
//   grades' margins (GRADE), the shift light's span (LIGHT_SPAN_RPM), the pre-stage and stage times and the strip's width;
//   the house driver's hand on the clutch, when the house run drives the clutch tyres (HOUSE_CLUTCH, UC-40.2).
import { traction } from './traction.js';
export const FT = 0.3048;
export const MARKS = { rollout: 1 * FT, sixty: 60 * FT, eighth: 660 * FT, quarter: 1320 * FT };   // metres
// AUTHORED prestage and stage 1.5 s each (11-08, RJ: "Make the race at the start a little bit slower to start"; were 1.0 s): the
// READ part, the ambers 0.5 s apart and the green 0.5 s after, is unchanged
export const TREE = { prestage: 1.5, stage: 1.5, amber_gap: 0.5, green_after: 0.5, src: 'https://en.wikipedia.org/wiki/Christmas_tree_(drag_racing)' };
export const GRADE = { perfect_below: 250, perfect_above: 150, limiter_s: 0.15 };   // rpm either side of the best shift point; s on the limiter
export const LIGHT_SPAN_RPM = 1500;                                                  // the shift light fills over the last 1500 rpm
export const MOVE_M = 0.01;                                                          // AUTHORED: moved 1 cm = the car has started (Dragy's standstill start)
// AUTHORED (UC-40.2): the house driver's hand on the clutch, when its run drives the clutch tyres (opts.road): the pedal moves
// pedal_step a substep (2.4 of its travel a second), the step test/traction.test.mjs's band driver moves it; the revs held on the
// line with the clutch on the floor at full gas (stage_throttle), as that driver holds them
export const HOUSE_CLUTCH = { pedal_step: 0.02, stage_throttle: 1 };

/** the strip's ground for the physics: a flat plane at z = 0 (cm) under the whole run, with the track's own road grip */
export function flatStrip(friction) {
  if (!(friction > 0)) throw new Error('drag.js: the strip needs the road friction (data/track.json surface_friction.road)');
  return {
    trace(s, e) {                      // the nearest hit of the segment s -> e on z = 0, as world.trace answers
      if (!(s[2] >= 0 && e[2] <= 0) || s[2] === e[2]) return null;
      const t = s[2] / (s[2] - e[2]);
      const len = Math.hypot(e[0] - s[0], e[1] - s[1], e[2] - s[2]);
      return { point: [s[0] + (e[0] - s[0]) * t, s[1] + (e[1] - s[1]) * t, 0], normal: [0, 0, 1], distance: len * t, friction };
    },
  };
}

/** the best upshift rpm of each gear: the rpm at which the next gear gives more wheel torque at the same road speed
 *  (torque(r) x ratio_n < torque(r x ratio_n+1 / ratio_n) x ratio_n+1), or the redline when this gear stays ahead to it.
 *  torqueAt(rpm) is the engine's full-throttle torque (the port's own curve); ratios are the forward gears (final drive
 *  cancels). DERIVED; the gear change's own torque gap (gear_change_time) is not counted, so the real best is a little later. */
export function shiftPoints(torqueAt, ratios, idleRPM, maxRPM) {
  if (!ratios.length || !(maxRPM > idleRPM)) throw new Error('drag.js: shiftPoints needs gear ratios and an rpm range');
  const out = [];
  for (let n = 0; n < ratios.length - 1; n++) {
    const k = ratios[n + 1] / ratios[n];
    let best = maxRPM;
    for (let r = idleRPM; r <= maxRPM; r += 10) {
      const next = r * k;
      if (next < idleRPM) continue;
      if (torqueAt(r) * ratios[n] < torqueAt(next) * ratios[n + 1]) { best = r; break; }
    }
    out.push(Math.round(best));
  }
  return out;                                               // out[g-1]: the best rpm to leave gear g
}

// shift-fun (RJ 12-16 "the shifting is horrible... make it fun"): the windows are TIME around the best point, as a player feels them.
// The old 400 rpm window lasted 100 ms in first gear (measured 12-16, revs climbing 3,250 rpm/s): half a reaction time, so luck.
// PERFECT is now 0.12 s before to 0.25 s after the point (the shift light fills AT the point, so a player who reacts to it lands
// in PERFECT; measured 12-16: a 0.18-0.28 s reaction was LATE every time on the old window); GOOD 0.4 s before to 0.5 s after.
// Prior art: CSR Racing and the mobile drag games, whose green shift zone rewards reacting to the light, not guessing ahead of it.
export const FEEL = { perfect_s: [0.12, 0.25], good_s: [0.40, 0.50] };
/** a shift's grade against the gear's best point: PERFECT, GOOD, EARLY below, LATE above or too long on the limiter.
 *  rate (rpm/s, optional): how fast the revs are climbing, so the windows are the FEEL seconds; without it, the rpm margins */
export function gradeShift(rpm, best, maxRPM, limiterS, rate = 0) {
  if (limiterS > 0) return limiterS < GRADE.limiter_s ? 'PERFECT' : limiterS < GRADE.limiter_s + FEEL.good_s[1] ? 'GOOD' : 'LATE';
  const top = best >= maxRPM - 1 ? maxRPM : best + GRADE.perfect_above;
  if (rpm >= best - GRADE.perfect_below && rpm <= top) return 'PERFECT';
  const dt = rate > 1 ? (rpm - best) / rate : null;
  if (dt !== null && dt >= -FEEL.perfect_s[0] && (best >= maxRPM - 1 || dt <= FEEL.perfect_s[1])) return 'PERFECT';
  if (dt !== null && dt >= -FEEL.good_s[0] && (best >= maxRPM - 1 || dt <= FEEL.good_s[1])) return 'GOOD';
  return rpm < best ? 'EARLY' : 'LATE';
}

/** the shift light: 0 (off) to 1 (all lit) over the LIGHT_SPAN_RPM before the gear's best point; 'shift' at or past it */
export function shiftLight(rpm, best) {
  if (rpm >= best) return { fill: 1, shift: true };
  return { fill: Math.max(0, Math.min(1, 1 - (best - rpm) / LIGHT_SPAN_RPM)), shift: false };
}

/** one run: the tree, the launch, the timing marks, the shifts. tick() is fed the physics' own distance and speed each step */
export function makeRun() {
  return { t: 0, phase: 'prestage', green: null, foul: false, leave: null, move: null, marks: {}, speeds: {}, kmh100: null, kmh100s: null, quarterAt: null, shifts: [], limiter: 0,
           tree: { prestage: false, stage: false, ambers: 0, green: false, red: false }, done: false, dist0: null };
}
export function treeAt(run) {                               // what the tree shows at the run's clock
  const T = TREE, t = run.t;
  const ambersFrom = T.prestage + T.stage;
  run.tree.prestage = t >= 0; run.tree.stage = t >= T.prestage;
  run.tree.ambers = t < ambersFrom ? 0 : Math.min(3, 1 + Math.floor((t - ambersFrom) / T.amber_gap));
  const greenAt = ambersFrom + 2 * T.amber_gap + T.green_after;
  run.greenAt = greenAt;                                    // when the green lights (or would have, after a foul)
  run.tree.green = t >= greenAt && !run.foul;
  run.tree.red = run.foul;
  return greenAt;
}
/** s: { dt, distM (along the strip from the start line), speedKmh, rpm, gear, maxRPM }. Returns the events of this step */
export function tick(run, s) {
  const ev = [];
  run.t += s.dt;
  const greenAt = treeAt(run);
  if (run.green === null && run.t >= greenAt) { run.green = greenAt; if (!run.foul) ev.push('green'); }
  if (run.dist0 === null) run.dist0 = s.distM;
  const d = s.distM - run.dist0;
  if (run.move === null && d >= MOVE_M) run.move = run.t;                 // the first motion: where Dragy starts its 0-100
  if (run.leave === null && d >= MARKS.rollout) {
    run.leave = run.t;
    if (run.green === null || run.t < run.green) { run.foul = true; run.tree.red = true; run.tree.green = false; ev.push('red'); }
    run.phase = 'running'; ev.push('leave');
  }
  if (run.leave !== null && !run.done) {
    const et = run.t - run.leave;
    for (const k of ['sixty', 'eighth', 'quarter']) {
      if (run.marks[k] === undefined && d >= MARKS[k]) { run.marks[k] = et; run.speeds[k] = s.speedKmh; ev.push(k); if (k === 'quarter') run.quarterAt = run.t - run.move; }
    }
    if (run.kmh100 === null && s.speedKmh >= 100) { run.kmh100 = et; run.kmh100s = run.t - run.move; ev.push('100'); }
    // s.clutchSlipping (optional, UC-40.2): the clutch slipping this step (chaos_vehicle.js A11); the engine on its limiter then is a
    // launch or a re-engage at full gas, not a gear held too long, so that time is not the shift grade's limiter time
    if (s.rpm >= s.maxRPM - 1 && !s.clutchSlipping) run.limiter += s.dt; else if (s.gear !== run.lastGear) run.limiter = 0;
    if (run.marks.quarter !== undefined) { run.done = true; run.phase = 'finished'; ev.push('finish'); }
  }
  run.lastGear = s.gear;
  return ev;
}
/** an upshift press: graded against the gear it leaves */
export function noteShift(run, gear, rpm, best, maxRPM, rate = 0) {
  const g = gradeShift(rpm, best, maxRPM, run.limiter, rate);
  run.shifts.push({ from: gear, rpm: Math.round(rpm), best, grade: g });
  run.limiter = 0;
  return g;
}
/** the slip's lines, as a drag strip prints them */
export function slip(run) {
  const rt = run.leave !== null && run.greenAt !== undefined ? run.leave - run.greenAt : null;   // negative: left before the green
  return { reaction_s: rt, foul: run.foul, sixty_s: run.marks.sixty ?? null, kmh100_s: run.kmh100, kmh100_standing_s: run.kmh100s, eighth_s: run.marks.eighth ?? null, eighth_kmh: run.speeds.eighth ?? null,
           quarter_s: run.marks.quarter ?? null, quarter_standing_s: run.quarterAt, quarter_kmh: run.speeds.quarter ?? null, shifts: run.shifts };
}

/** the sim's own best run: on green, full throttle, every upshift at its derived point, one press each, on the port's physics
 *  (the page shows it beside the visitor's run, the test holds it to the marks). Chaos is the port module; v a fresh vehicle on
 *  the strip, settled; returns the slip and the shift points */
export function bestRun(Chaos, v, world) {
  const best = carShiftPoints(Chaos, v);
  return { slip: runShiftingAt(Chaos, v, world, best, best), points: best };
}
/** the house run every car's board starts with (UC-25.2): the same car and physics as bestRun, every upshift at the late edge of
 *  PERFECT (the light's point plus GRADE.perfect_above, at most the redline), so a run shifted on the light beats it. Not the
 *  early edge: 11-07 a sweep found shifting EARLY quicker than the light on the E 63 S, the i8 and the 911 (the E 63 S 500 rpm
 *  early: 10.750 s against 10.825 s), so an early-edge house run beat the light on those three. DERIVED from the car's own torque
 *  curve and gear ratios; GRADE's margin is AUTHORED (above) */
// opts (UC-40.2, "the house car runs the same tyres"): null, the paddles as above (the boards and the ghosts, bit for bit), or
// { road: 'wet' | 'dry' }: the same shift points driven through the clutch (chaos_vehicle.js A11), so the driven tyres run on that
// road's slip curve with its own peak (A12, A13), the pedal worked by the house driver (clutchDriver below)
export function houseRun(Chaos, v, world, rec = null, opts = null) {
  const best = carShiftPoints(Chaos, v), at = best.map((p) => Math.min(p + GRADE.perfect_above, v.cfg.engine.maxRPM));
  return { slip: runShiftingAt(Chaos, v, world, at, best, rec, opts), points: at };
}
function carShiftPoints(Chaos, v) {
  const c = v.cfg, torque = (r) => Chaos._internal.engineTorqueFromRPM(v, r, true);
  return shiftPoints(torque, c.trans.forward, c.engine.idleRPM, c.engine.maxRPM);
}
/** on green, full throttle, one press per upshift as the rpm reaches at[gear-1]; each shift graded against best[gear-1] */
// rec (UC-38): an array that gets the car's pose every other substep (1/60 s) on the run's own clock, and on for REC_COAST_S past
// the line as the page coasts its car down (off the gas, the brake under 30 km/h), so the page can replay the run as a second car
const REC_COAST_S = 7;
const poseOf = (v, t) => { const r = v.rot; return { t, pos: v.pos.slice(), axes: [0, 1, 2].map((j) => [r[0][j], r[1][j], r[2][j]]), w: v.wheels.map((w) => [w.steerDeg, w.spinRad, w.suspensionOffsetCm]) }; };
function runShiftingAt(Chaos, v, world, at, best, rec = null, opts = null) {
  if (opts !== null) return runClutchAt(Chaos, v, world, at, best, rec, opts);
  const c = v.cfg, DT = Chaos._internal.SUBSTEP, idle = { throttle: 0, brake: 0, steering: 0, handbrake: 0, transmission: 'manual' };
  const run = makeRun(), x0 = v.pos[0];
  const pose = (t) => rec.push(poseOf(v, t));
  for (let i = 0; i < 120 * 60 && !run.done; i++) {
    if (rec && i % 2 === 0) pose(run.t);
    const green = run.green !== null, gear = v.trans.target, rpm = v.trans.engineRPM;
    const up = green && gear >= 1 && gear < c.trans.forward.length && v.trans.current === gear && rpm >= at[gear - 1];
    if (up) noteShift(run, gear, rpm, best[gear - 1], c.engine.maxRPM);
    Chaos.stepVehicle(v, Object.assign({}, idle, { throttle: green ? 1 : 0, gearUp: up }), DT, world);
    tick(run, { dt: DT, distM: (v.pos[0] - x0) / 100, speedKmh: v.forwardSpeedCmS * 0.036, rpm: v.trans.engineRPM, gear: v.trans.target, maxRPM: c.engine.maxRPM });
  }
  if (!run.done) throw new Error('drag.js: the run did not reach the quarter mile in 60 s');
  const s = slip(run);
  if (rec) {
    for (let i = 0, t = run.t; i < REC_COAST_S * 120; i++, t += DT) {
      if (i % 2 === 0) pose(t);
      Chaos.stepVehicle(v, Object.assign({}, idle, { brake: v.forwardSpeedCmS * 0.036 < 30 ? 1 : 0 }), DT, world);
    }
  }
  return s;
}

/** UC-40.2 the house driver's clutch, one step: the next { phase, pedal, throttle, gear, t, shifted } from the step before's and the
 *  traction bar it left (traction.js: the driven tyres' slip against the road's own peak slip; null before any reading).
 *  'stage' (before the green): the clutch on the floor in first, the revs held (HOUSE_CLUTCH.stage_throttle).
 *  'drive': full gas; the pedal pressed pedal_step while the bar reads past its band, let out pedal_step otherwise, so the tyres
 *    ride the curve's peak; an upshift as the rpm reaches at[gear-1] once the pedal is up and the clutch grips.
 *  'shift': the clutch on the floor, off the gas, the next gear by hand at once (chaos_vehicle.js A11), held in for the gearbox's own
 *    gear_change_time (the time a paddle shift spends out of gear), then 'drive' from the floor. */
export function clutchDriver(Chaos, v, s, green, at, bar) {
  const c = v.cfg, step = HOUSE_CLUTCH.pedal_step, DT = Chaos._internal.SUBSTEP;
  if (s.phase === 'stage' && !green) return { phase: 'stage', pedal: 1, throttle: HOUSE_CLUTCH.stage_throttle, gear: 1, t: 0, shifted: false };
  if (s.phase === 'shift' && s.t < c.trans.gearChangeTime) return { phase: 'shift', pedal: 1, throttle: 0, gear: s.gear, t: s.t + DT, shifted: false };
  if (s.phase === 'drive' && s.pedal === 0 && v.clutch.locked && s.gear < c.trans.forward.length && v.trans.engineRPM >= at[s.gear - 1]) {
    return { phase: 'shift', pedal: 1, throttle: 0, gear: s.gear + 1, t: DT, shifted: true };
  }
  const from = s.phase === 'drive' ? s.pedal : 1;
  const pedal = Math.min(1, Math.max(0, from + (bar !== null && bar > 1 ? step : -step)));
  return { phase: 'drive', pedal, throttle: 1, gear: s.gear, t: 0, shifted: false };
}
// the run through the clutch on opts.road (houseRun with opts): as runShiftingAt, each shift graded at the rpm the clutch went in;
// past the line the clutch goes in and the car coasts, as the page does (it cannot stall there)
function runClutchAt(Chaos, v, world, at, best, rec, opts) {
  if (!opts || typeof opts !== 'object' || Object.keys(opts).join() !== 'road') throw new Error('drag.js: opts is { road: \'wet\' | \'dry\' }, not ' + JSON.stringify(opts));
  if (!Chaos.TYRES || !Object.hasOwn(Chaos.TYRES, opts.road)) throw new Error('drag.js: opts.road ' + JSON.stringify(opts.road) + ' is not a road of chaos_vehicle.js TYRES (A13)');
  const c = v.cfg, DT = Chaos._internal.SUBSTEP, idle = { throttle: 0, brake: 0, steering: 0, handbrake: 0, transmission: 'manual' };
  const run = makeRun(), x0 = v.pos[0], road = opts.road;
  const pose = (t) => rec.push(poseOf(v, t));
  let s = { phase: 'stage', pedal: 1, throttle: 0, gear: 1, t: 0 }, bar = null;
  for (let i = 0; i < 120 * 60 && !run.done; i++) {
    if (rec && i % 2 === 0) pose(run.t);
    const rpm = v.trans.engineRPM;
    s = clutchDriver(Chaos, v, s, run.green !== null, at, bar);
    if (s.shifted) noteShift(run, s.gear - 1, rpm, best[s.gear - 2], c.engine.maxRPM);
    Chaos.stepVehicle(v, Object.assign({}, idle, { throttle: s.throttle, clutch: s.pedal, gear: s.gear, road }), DT, world);
    if (v.stalled) throw new Error('drag.js: the house car stalled on the ' + road + ' road at ' + run.t.toFixed(3) + ' s (' + s.phase + ', gear ' + s.gear + ')');
    bar = traction(v).bar;
    tick(run, { dt: DT, distM: (v.pos[0] - x0) / 100, speedKmh: v.forwardSpeedCmS * 0.036, rpm: v.trans.engineRPM, gear: v.trans.target, maxRPM: c.engine.maxRPM, clutchSlipping: !v.clutch.locked });
  }
  if (!run.done) throw new Error('drag.js: the run did not reach the quarter mile in 60 s');
  const out = slip(run);
  if (rec) {
    for (let i = 0, t = run.t; i < REC_COAST_S * 120; i++, t += DT) {
      if (i % 2 === 0) pose(t);
      Chaos.stepVehicle(v, Object.assign({}, idle, { clutch: 1, gear: s.gear, road, brake: v.forwardSpeedCmS * 0.036 < 30 ? 1 : 0 }), DT, world);
    }
  }
  return out;
}
