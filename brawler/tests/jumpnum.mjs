// The jump, measured: peak height, time to the peak, time from the press to the landing, and the recovery before the next move. RJ 12-22: "jumps too high and unrealistic".
//   node brawler/tests/jumpnum.mjs [path to a core.js, default the current one]    Limits: peak 0.6-1.0 m, air 0.4-0.6 s.
import {pathToFileURL} from 'node:url'; import path from 'node:path';
const C = await import(process.argv[2] ? pathToFileURL(path.resolve(process.argv[2])).href : '../core.js');
const g = C.newGame({seed: 3}), p = g.players[0], DT = 1 / 240; g.spawnT = 1e9; g.fighters.filter((f) => f.team === 1).forEach((f) => { f.state = 'ko'; f.x = p.x + 40; });
for (let i = 0; i < 60; i++) C.step(g, DT, [{}]);
let t = 0, peak = 0, tPeak = 0, left = null, land = null, pressed = false;
for (; t < 2; t += DT) {
  C.step(g, DT, [{jump: !pressed}]); pressed = true;
  if (p.y > 0.001 && left === null) left = t;
  if (p.y > peak) { peak = p.y; tPeak = t; }
  if (left !== null && p.y <= 0 && land === null && t > left + 0.05) { land = t; break; }
}
console.log(`peak ${peak.toFixed(2)} m, push-off at ${left.toFixed(2)} s, peak at ${tPeak.toFixed(2)} s, on the ground again at ${land.toFixed(2)} s (air ${(land - left).toFixed(2)} s)`);
const ok = peak >= 0.6 && peak <= 1.0 && land - left >= 0.4 && land - left <= 0.6;
console.log(ok ? 'ok   a low, committed jump' : 'FAIL the jump is outside 0.6-1.0 m / 0.4-0.6 s in the air'); process.exit(ok ? 0 : 1);
