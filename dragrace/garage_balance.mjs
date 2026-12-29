// node dragrace/garage_balance.mjs [car ...]   the house run's quarter mile for each car, stock and with every upgrade (the sim itself), to hold the prices to
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(join(dirname(fileURLToPath(import.meta.url)), '..'));
const R = join(root, 'dragcars') + '/';
const J = (f) => JSON.parse(fs.readFileSync(R + 'data/' + f, 'utf8'));
const imp = (f) => import(pathToFileURL(f).href);
const Chaos = await imp(R + 'chaos_vehicle.js'), Drag = await imp(R + 'drag.js'), Replay = await imp(R + 'drag_replay.js'), G = await imp(join(root, 'dragrace/garage.js'));
const track = J('track.json'), rules = J('timetrial_rules.json'), grav = J('physics.json').gravity_z.value;
export function et(key, upg, houseOpts = undefined) {   // houseOpts: undefined = the quick shift (the page's default); { road: 'dry' } = the clutch gearbox's run (strip_times.test.mjs keeps its recorded values on that)
  const carJson = G.applyUpgrades(J('sim_cars/' + key + '.json'), upg, key), unexported = J('sim_cars/' + key + '.unexported.json');
  const opts = { gravityZ: grav, unexported, angularDampingOnGround: rules.angular_damping.on_ground, angularDampingInAir: rules.angular_damping.in_air };
  const strip = Drag.flatStrip(track.surface_friction.road), stage = Replay.stagePoint(carJson, -600);
  const settle = (v) => Replay.settle(Chaos, v, stage, strip, 1 / 120);
  return Drag.houseRun(Chaos, settle(Chaos.makeVehicle(carJson, opts)), strip, null, houseOpts).slip;   // 12-28 (review 2): the QUICK SHIFT house run, as the page runs it (app.js houseOpts is undefined unless the clutch gearbox is on); it was { road: 'dry' }, the clutch gearbox's run
}
if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  const keys = process.argv.slice(2).length ? process.argv.slice(2) : G.CARS.map((c) => c.key);
  const row = (k, name, u) => { const s = et(k, u); console.log((k.slice(0, 18) + ' ' + name).padEnd(34), '0-100', s.kmh100_standing_s.toFixed(2), ' 1/4', s.quarter_s.toFixed(2), Math.round(s.quarter_kmh), 'km/h'); };
  for (const k of keys) {
    row(k, 'stock', G.emptyUpg());
    for (const u of G.UPGRADE_KEYS) if (u !== 'nitrous') row(k, u + ' max', { ...G.emptyUpg(), [u]: G.UPGRADES[u].prices.length, ...(u === 'turbo' ? { engine: 1 } : {}) });
    row(k, 'ALL max', { tyres: 3, weight: 3, engine: 3, turbo: 2, nitrous: 0 });
  }
}
