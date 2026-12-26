// strip_sims.js - the strip's pre-run simulations, pure (no page, no three): the player's best run and house run (the slip), and a rival's staged car and
// house run (the car in the other lane, replayed after the green). Run in a worker (sim_worker.js) so the page's main thread builds the strip meanwhile, or on the
// page itself when a worker cannot start: the same functions either way, so the numbers cannot differ (test/strip_sims.test.mjs holds them to the page's old sequence).
// Chaos, Drag and Replay are the modules chaos_vehicle.js, drag.js and drag_replay.js.
const IDLE = { throttle: 0, brake: 0, steering: 0, handbrake: 0, transmission: 'manual' };
/** a: { carJson, opts (makeVehicle's), friction (the road's), laneY (cm), step (s), houseOpts }  ->  { best, house } as Drag.bestRun / Drag.houseRun return them */
export function playerSims(Chaos, Drag, Replay, a) {
  const strip = Drag.flatStrip(a.friction), stage = Replay.stagePoint(a.carJson, a.laneY);
  const settle = (v) => Replay.settle(Chaos, v, stage, strip, a.step);
  const best = Drag.bestRun(Chaos, settle(Chaos.makeVehicle(a.carJson, a.opts)), strip);
  const house = Drag.houseRun(Chaos, settle(Chaos.makeVehicle(a.carJson, a.opts)), strip, null, a.houseOpts);
  return { best, house };
}
/** a: { rJson, opts, friction, laneY, step, houseOpts }  ->  { B (the car's bounds), x0 (its start x), rec (its pose every 1/60 s), slip } */
export function rivalSims(Chaos, Drag, a) {
  const strip = Drag.flatStrip(a.friction), B = a.rJson.bounds_cm.value, stage = [-(B.origin[0] + B.box_extent[0]), a.laneY, 60];
  const v = Chaos.makeVehicle(a.rJson, a.opts); Chaos.resetVehicle(v, stage, 0);
  for (let i = 0; i < 240; i++) Chaos.stepVehicle(v, IDLE, a.step, strip);
  const x0 = v.pos[0], rec = [], run = Drag.houseRun(Chaos, v, strip, rec, a.houseOpts);
  return { B, x0, rec, slip: run.slip };
}
