// review 1228 finding 4: the town's walkers go round the hero and each other. node crowd.way.test.mjs
import {makeCrowd} from './crowd.js';
import {keepApart, KEEP} from './hubspace.js';
import {STATIONS} from './hubstations.js';
import {STREET} from './server/lobby.js';
export let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL crowd.way:', m); } };
const seeded = (s) => () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function hour(useWay, seed, hero) {
  const me = {x: hero.x, z: hero.z}; let crowd; const way = useWay ? (b, to) => keepApart(b, to, [me, ...crowd.list]) : undefined;
  crowd = makeCrowd({n: 4, doors: STATIONS.map((s) => s.door), street: STREET, heroes: 6, rnd: seeded(seed), ...(way ? {way} : {})});
  let close = 0, n = 0, heroClose = 0; const dt = 0.1;
  for (let t = 0; t < 3600; t += dt) { crowd.step(dt); const L = crowd.list;
    for (let i = 0; i < L.length; i++) { n++; if (Math.hypot(L[i].x - me.x, L[i].z - me.z) < 0.7) heroClose++;
      for (let j = i + 1; j < L.length; j++) if (Math.hypot(L[i].x - L[j].x, L[i].z - L[j].z) < 0.7) close++; } }
  return {close: close / n, heroClose: heroClose / n};
}
const before = hour(false, 7, {x: -1.2, z: -2.2}), after = hour(true, 7, {x: -1.2, z: -2.2});
ok(before.close > 0 || before.heroClose > 0, 'the old walk does overlap (' + JSON.stringify(before) + ')');
ok(after.close === 0 && after.heroClose === 0, 'with the new way nobody is within 0.7 m of the hero or each other for an hour (' + JSON.stringify(after) + ')');
const pu = keepApart({}, {x: 0.2, z: 0}, [{x: 0, z: 0}]); ok(Math.hypot(pu.x, pu.z) >= KEEP - 1e-9, 'a step into a body is pushed out to ' + KEEP + ' m');
if (!fails) console.log('PASS crowd.way: walkers keep apart', JSON.stringify(after));
if (fails) process.exit(1);
