// node dragrace/garage_gain.mjs [--write]   what each upgrade level does ALONE to each car's house run (the sim itself), against stock: 60 ft and quarter mile (s).
// --write puts the table in garage_gain.js (the garage shows it, the slip says it); garage_gain.test.mjs holds the file to the sim.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { et } from './garage_balance.mjs';
import * as G from './garage.js';
const TAIL = '/** what level' + " `lvl` (1-based) of upgrade `k` is worth over the level before it on this car: [60 ft, quarter] seconds (negative = quicker), or null (nitrous, no table). The turbo's is on top of Engine 1 */\nexport const gainOf = (car, k, lvl) => { const t = GAIN[car] && GAIN[car][k]; if (!t || lvl < 1 || lvl > t.length) return null; const prev = lvl > 1 ? t[lvl - 2] : [0, 0]; return [t[lvl - 1][0] - prev[0], t[lvl - 1][1] - prev[1]]; };\n";
export const gainTable = () => {
  const T = {};
  for (const car of G.CARS) {
    const base = et(car.key, G.emptyUpg()), row = { stock: { s60: +base.sixty_s.toFixed(3), q: +base.quarter_s.toFixed(3) } };
    for (const k of G.UPGRADE_KEYS) {
      if (k === 'nitrous') continue;
      row[k] = G.UPGRADES[k].prices.map((_, i) => {
        const s = et(car.key, { ...G.emptyUpg(), [k]: i + 1, ...(k === 'turbo' ? { engine: 1 } : {}) }), b = k === 'turbo' ? et(car.key, { ...G.emptyUpg(), engine: 1 }) : base;   // the turbo needs Engine 1: its gain is on top of it
        return [+(s.sixty_s - b.sixty_s).toFixed(3), +(s.quarter_s - b.quarter_s).toFixed(3)];
      });
    }
    T[car.key] = row;
  }
  return T;
};
if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  const T = gainTable(), text = JSON.stringify(T, null, 1).replace(/\[\s+(-?[\d.]+),\s+(-?[\d.]+)\s+\]/g, '[$1, $2]').replace(/\[\s+(\[[^\]]*\](?:,\s+\[[^\]]*\])*)\s+\]/g, (m, a) => '[' + a.replace(/\s+/g, ' ') + ']').replace(/\{\s+"s60": ([\d.]+),\s+"q": ([\d.]+)\s+\}/g, '{ "s60": $1, "q": $2 }');
  if (process.argv.includes('--write')) {
    fs.writeFileSync(join(dirname(fileURLToPath(import.meta.url)), 'garage_gain.js'),
      '// garage_gain.js - what each upgrade level does ALONE to each strip car (seconds, against stock): [60 ft, quarter mile] per level; the turbo is measured on top of Engine 1 (it needs it).\n' +
      '// Made by `node dragrace/garage_gain.mjs --write` from the sim itself; garage_gain.test.mjs fails when the sim or the upgrades move away from it.\nexport const GAIN = ' + text + ';\n' + TAIL);
    console.log('written');
  } else console.log(text);
}
