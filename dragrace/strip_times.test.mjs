// node dragrace/strip_times.test.mjs   the strip's physics must not move: the house run's 60 ft, 1/8 and 1/4 mile (and 0-100) for both strip cars, stock and
// fully upgraded, against the values recorded 12-23 on origin/main 4f2961b7 (before the strip stopped loading the circuit's ground and collision data).
// The strip drives on drag.js flatStrip (z = 0, the road's grip), which reads none of data/collision.bin or data/ground_*.bin; this keeps it that way.
// 12-25: 'tripo_muscle all' re-recorded when its tyres got their own wheel-mass table (garage.js TYREMASS_BY_CAR: quarter 10.692 -> 10.617); stock and the Hot Rod did not move.
// 12-28: et() now runs the QUICK SHIFT house run by default (what the page runs; garage numbers, review 1228 #2); this test keeps its recorded values on the clutch gearbox's run, { road: 'dry' }, unchanged.
// Each time within TOL seconds (the lobby's limit, 0.005 s); a change to the sim, the cars' files or the garage's upgrades shows here first.
import { et } from './garage_balance.mjs';
import { emptyUpg } from './garage.js';
const TOL = 0.005;
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const gold = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'strip_times.golden.json'), 'utf8'));
let bad = 0;
for (const key of ['tripo_muscle', 'tripo_hotrod']) for (const [n, u] of [['stock', emptyUpg()], ['all', { tyres: 3, weight: 3, engine: 3, turbo: 2, nitrous: 0 }]]) {
  const s = et(key, u, { road: 'dry' }), g = gold[key + ' ' + n];
  for (const [k, v] of [['sixty', s.sixty_s], ['eighth', s.eighth_s], ['quarter', s.quarter_s], ['kmh100', s.kmh100_standing_s]]) {
    const d = Math.abs(v - g[k]), ok = d <= TOL;
    console.log((ok ? 'ok   ' : 'FAIL ') + key + ' ' + n + ' ' + k + ' ' + v.toFixed(4) + ' (recorded ' + g[k].toFixed(4) + ', off by ' + d.toFixed(4) + ')'); if (!ok) bad++;
  }
}
process.exit(bad ? 1 : 0);
