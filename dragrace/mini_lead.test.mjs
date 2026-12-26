// node dragrace/mini_lead.test.mjs   the winning strip's lead-change jump (dragrace/mini_lead.js), on a real race from the sim's own house runs: you in the Hot Rod, 0.5 s late off the line,
// against the Muscle's house run 0.1 s after the green: the rival leads first, you pass it once, so exactly one jump, for YOU, and none for the rival's first lead. Plus the pure rules.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { join, dirname, resolve } from 'node:path';
const root = resolve(join(dirname(fileURLToPath(import.meta.url)), '..')), R = join(root, 'dragcars') + '/';
const J = (f) => JSON.parse(fs.readFileSync(R + 'data/' + f, 'utf8')), imp = (f) => import(pathToFileURL(f).href);
const Chaos = await imp(R + 'chaos_vehicle.js'), Drag = await imp(R + 'drag.js'), Replay = await imp(R + 'drag_replay.js'), L = await imp(join(root, 'dragrace/mini_lead.js'));
const track = J('track.json'), rules = J('timetrial_rules.json'), grav = J('physics.json').gravity_z.value, STEP = 1 / 120, LANE = -600;
function run(key) {
  const carJson = J('sim_cars/' + key + '.json'), opts = { gravityZ: grav, unexported: J('sim_cars/' + key + '.unexported.json'), angularDampingOnGround: rules.angular_damping.on_ground, angularDampingInAir: rules.angular_damping.in_air };
  const strip = Drag.flatStrip(track.surface_friction.road), stage = Replay.stagePoint(carJson, LANE);
  const v = Replay.settle(Chaos, Chaos.makeVehicle(carJson, opts), stage, strip, STEP), x0 = v.pos[0], rec = [];
  Drag.houseRun(Chaos, v, strip, rec, null);
  return { rec, x0 };
}
const at = (r, t) => {   // metres run at time t (the page's placeOpponent: between the two recorded poses either side of t)
  const rec = r.rec; let i = 0; while (i < rec.length - 2 && rec[i + 1].t <= t) i++;
  const a = rec[i], b = rec[Math.min(i + 1, rec.length - 1)], u = b.t > a.t ? Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))) : 0;
  return (a.pos[0] + (b.pos[0] - a.pos[0]) * u - r.x0) / 100;
};
const me = run('tripo_hotrod'), rv = run('tripo_muscle'), lateMe = 0.5, lateRv = 0.1;
let lead = 0, first = null; const jumps = [];
for (let t = 0; t < 16; t += 1 / 60) {
  const m = at(me, Math.max(0, t - lateMe)), r = at(rv, Math.max(0, t - lateRv)), st = L.leadStep(lead, m, r);
  if (first === null && st.lead !== 0) first = st.lead;
  lead = st.lead; if (st.jump) jumps.push([+t.toFixed(2), st.jump]);
}
let bad = 0; const check = (n, f) => { try { f(); console.log('ok   ' + n); } catch (e) { bad++; console.log('FAIL ' + n + ': ' + e.message.split('\n')[0]); } };
check('a real race: the rival leads first, and that is no jump', () => assert.equal(first, -1));
check('a real race (Hot Rod 0.5 s late against the Muscle): you pass the rival once: exactly one jump, for you (at ' + (jumps[0] && jumps[0][0]) + ' s)', () => assert.deepEqual(jumps.map((j) => j[1]), ['me']));
check('the pure rules: level start, first lead, hysteresis, a pass, a pass back', () => {
  assert.deepEqual(L.leadStep(0, 0.2, 0), { lead: 0, jump: null }); assert.deepEqual(L.leadStep(0, 1, 0), { lead: 1, jump: null });
  assert.deepEqual(L.leadStep(1, 10, 10.3), { lead: 1, jump: null }); assert.deepEqual(L.leadStep(1, 10, 11), { lead: -1, jump: 'rv' }); assert.deepEqual(L.leadStep(-1, 12, 11), { lead: 1, jump: 'me' });
});
process.exit(bad ? 1 : 0);
