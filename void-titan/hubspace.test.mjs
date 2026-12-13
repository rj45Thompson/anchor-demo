// aaa-hub-npcs-clip steps 1, 1a, 2, 3: node hubspace.test.mjs
import {giveWay, GIVE} from './hubspace.js';

let bad = 0;
const ok = (c, what) => { console.log((c ? 'PASS ' : 'FAIL ') + what); if (!c) bad++; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const DT = 1 / 60;

// the bout as lobby.js drives it: a 9 s cycle, the gap closing from 4.4 to 1.1 and opening again
const bout = (t) => { const ph = t % 9, gap = ph < 2 ? 4.4 - 1.4 * ph : ph < 6.2 ? (ph > 5.2 && ph < 5.45 ? 1.1 : 1.6) : ph < 8.2 ? 1.6 + 1.4 * (ph - 6.2) : 4.4;
  return [{x: -gap / 2, z: 5}, {x: gap / 2, z: 5}]; };

// secs of frames with a hero at path(t); returns the closest approach, the largest one-frame jump and the last positions
function run(path, secs) {
  const offs = [{x: 0, z: 0}, {x: 0, z: 0}]; let near = 1e9, pair = 1e9, jump = 0, prev = null, at = null, home = null;
  for (let t = 0; t < secs; t += DT) {
    const h = path(t); home = bout(t); at = giveWay(home, offs, h ? [h] : [], DT);
    if (h) near = Math.min(near, ...at.map((p) => dist(p, h)));
    pair = Math.min(pair, dist(at[0], at[1]));
    if (prev) jump = Math.max(jump, ...at.map((p, k) => dist(p, prev[k])));
    prev = at;
  }
  return {near, pair, jump, at, home, offs};
}

const walk = (speed, z) => (t) => ({x: -8 + speed * t, z});
for (const [name, z] of [['straight through the middle', 5], ['a little to one side', 5.3], ['behind it', 4.4]]) {
  const r = run(walk(3, z), 8);
  ok(r.near >= GIVE - 0.02, `step 1: walking ${name}, never closer than ${GIVE} m (closest ${r.near.toFixed(2)})`);
  ok(r.jump < 0.3, `step 1: walking ${name}, no jump (largest frame step ${r.jump.toFixed(2)} m)`);
  ok(r.pair >= 0.6, `step 1: walking ${name}, the sparrers keep apart (closest ${r.pair.toFixed(2)})`);
}
const thru = run(walk(3, 5), 9);
ok(thru.at.every((p, k) => dist(p, thru.home[k]) < 0.5), `step 1a: walked past, both are back and not carried ahead (${thru.at.map((p, k) => dist(p, thru.home[k]).toFixed(2))})`);
for (const [name, x] of [['the middle', 0], ['one sparrer\'s spot', 0.8], ['the far mark', 2.2]]) {
  const r = run(() => ({x, z: 5}), 60);
  ok(r.near >= GIVE - 0.02 && r.pair >= 0.6, `step 2: standing on ${name} for 60 s: closest to the hero ${r.near.toFixed(2)}, sparrers ${r.pair.toFixed(2)}`);
  ok(r.jump < 0.3, `step 2: standing on ${name}, no jump (${r.jump.toFixed(2)} m)`);
}
const gone = run((t) => (t < 3 ? {x: 0.8, z: 5} : null), 9);
ok(gone.offs.every((o) => Math.hypot(o.x, o.z) < 0.02), 'step 3: the hero leaves and the bout goes home');
console.log(bad ? `${bad} FAILED` : 'ALL PASS');
process.exit(bad ? 1 : 0);
