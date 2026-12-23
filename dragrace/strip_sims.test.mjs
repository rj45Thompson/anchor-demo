// node dragrace/strip_sims.test.mjs   houseofcars/strip_sims.js (what the strip's worker runs) gives exactly what the page ran on its own thread before 12-23:
// the player's best run and house run (the slip) and a rival's staged house run with its recording, for both strip cars, with and without the clutch road.
// Inputs and results go through structuredClone, as a worker's messages do.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const root = resolve(join(dirname(fileURLToPath(import.meta.url)), '..')), R = join(root, 'houseofcars') + '/';
const J = (f) => JSON.parse(fs.readFileSync(R + 'data/' + f, 'utf8')), imp = (f) => import(pathToFileURL(f).href);
const Chaos = await imp(R + 'chaos_vehicle.js'), Drag = await imp(R + 'drag.js'), Replay = await imp(R + 'drag_replay.js'), S = await imp(R + 'strip_sims.js');
const track = J('track.json'), rules = J('timetrial_rules.json'), grav = J('physics.json').gravity_z.value, STEP = 1 / 120, LANE = -600;
let bad = 0; const check = (name, f) => { try { f(); console.log('ok   ' + name); } catch (e) { bad++; console.log('FAIL ' + name + ': ' + e.message.split('\n')[0]); } };
for (const key of ['tripo_muscle', 'tripo_hotrod']) for (const houseOpts of [undefined, { road: 'dry' }]) {
  const mk = () => ({ carJson: J('sim_cars/' + key + '.json'), opts: { gravityZ: grav, unexported: J('sim_cars/' + key + '.unexported.json'), angularDampingOnGround: rules.angular_damping.on_ground, angularDampingInAir: rules.angular_damping.in_air } });
  const tag = key + (houseOpts ? ' clutch road' : ' paddles');
  // the page's old sequence (app.js startDragRun / stageCar / rivalRun before 12-23)
  const { carJson, opts } = mk(), strip = Drag.flatStrip(track.surface_friction.road), stage = Replay.stagePoint(carJson, LANE), settle = (v) => Replay.settle(Chaos, v, stage, strip, STEP);
  settle(Chaos.makeVehicle(carJson, opts));                                       // the page's own vehicle came first
  const oldBest = Drag.bestRun(Chaos, settle(Chaos.makeVehicle(carJson, opts)), strip);
  const oldHouse = Drag.houseRun(Chaos, settle(Chaos.makeVehicle(carJson, opts)), strip, null, houseOpts);
  const B = carJson.bounds_cm.value, v = Chaos.makeVehicle(carJson, opts); Chaos.resetVehicle(v, [-(B.origin[0] + B.box_extent[0]), LANE, 60], 0);
  for (let i = 0; i < 240; i++) Chaos.stepVehicle(v, { throttle: 0, brake: 0, steering: 0, handbrake: 0, transmission: 'manual' }, STEP, strip);
  const oldX0 = v.pos[0], oldRec = [], oldRun = Drag.houseRun(Chaos, v, strip, oldRec, houseOpts);
  // the new functions, on a clone of pristine inputs
  const a = structuredClone({ ...mk(), friction: track.surface_friction.road, laneY: LANE, step: STEP, houseOpts });
  const p = structuredClone(S.playerSims(Chaos, Drag, Replay, a)), r = structuredClone(S.rivalSims(Chaos, Drag, { ...structuredClone({ rJson: mk().carJson, opts: mk().opts }), friction: track.surface_friction.road, laneY: LANE, step: STEP, houseOpts }));
  check(tag + ': best run identical', () => assert.deepEqual(p.best, oldBest));
  check(tag + ': house run identical', () => assert.deepEqual(p.house, oldHouse));
  check(tag + ': rival slip, start x and recording identical (' + oldRec.length + ' poses)', () => { assert.deepEqual(r.slip, oldRun.slip); assert.equal(r.x0, oldX0); assert.deepEqual(r.rec, oldRec); assert.deepEqual(r.B, B); });
}
process.exit(bad ? 1 : 0);
