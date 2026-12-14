// RJ 12-14: "the lobby town looks a little bit crowded. We could space out the buildings" -> more room between shops, fewer walkers
import {readFileSync} from 'node:fs';
import {STATIONS} from '../../../hubstations.js';
const xs = STATIONS.map((s) => s.land.x).sort((a, b) => a - b), gap = Math.min(...xs.slice(1).map((x, i) => x - xs[i]));
const walkers = +(/makeCrowd\(\{n: (\d+)/.exec(readFileSync(new URL('../../../lobby.js', import.meta.url), 'utf8')) || [0, 99])[1];
const good = gap >= 5.79 && walkers <= 4;   // 5.8 as floating point
console.log((good ? 'ok   ' : 'FAIL ') + `shops ${gap.toFixed(1)} m apart (want 5.8), ${walkers} walkers (want 4 or fewer)`); process.exit(good ? 0 : 1);
