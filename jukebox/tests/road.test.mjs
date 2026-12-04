// Song Road: quiet climbs, loud descends, a drop plunges; the bend is zero at the hit
// line and follows the road ahead; the same song makes the same road.
import { suite } from "./harness.mjs";
import { STEP, bender, buildRoad, levels, roadAt } from "../js/roadmap.js";

const t = suite("road");
const rate = 8000;

// A test song: 10 s quiet, then a sudden loud 10 s, then quiet again. A low thump
// (bass) and a hiss (treble) let the bands be told apart.
function song({ quiet = 0.05, loud = 0.8 } = {}) {
  const n = rate * 30, s = new Float32Array(n);
  let seed = 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (let i = 0; i < n; i++) {
    const tt = i / rate;
    const amp = tt >= 10 && tt < 20 ? loud : quiet;
    s[i] = amp * (0.7 * Math.sin(2 * Math.PI * 60 * tt) + 0.3 * rnd());
  }
  return s;
}

const lv = levels(song(), rate);
t.eq("one sample every step", lv.energy.length, Math.floor((30 * rate) / Math.round(STEP * rate)));
t.check("the loud part reads loud", lv.energy[Math.round(15 / STEP)] > 0.8);
t.check("the quiet part reads quiet", lv.energy[Math.round(5 / STEP)] < 0.2);
t.check("bass is heard in a 60 Hz thump", lv.bass[Math.round(15 / STEP)] > 0.5);
let threw = false;
try { levels(new Float32Array(10), 0); } catch { threw = true; }
t.check("a bad sample rate is refused", threw);

const road = buildRoad(lv);
const y = (s) => roadAt(road, s).y;
t.check(`the quiet start climbs (${y(0).toFixed(1)} -> ${y(9).toFixed(1)})`, y(9) > y(0) + 2);
t.check(`the loud middle descends (${y(11).toFixed(1)} -> ${y(19).toFixed(1)})`, y(19) < y(11) - 2);
const before = y(9.6), after = y(10.8);
t.check(`the drop at 10 s plunges (${before.toFixed(1)} -> ${after.toFixed(1)})`, before - after > 3);
t.check("the quiet end climbs again", y(29) > y(21));
t.check("the lean stays gentle", Math.max(...road.roll.map(Math.abs)) <= 0.1);

const b = bender(road, 5, 15);
const [dx0, dy0] = b(0);
t.check("no bend at the hit line", Math.abs(dx0) < 1e-6 && Math.abs(dy0) < 1e-6);
const [, dyAhead] = b(-15);   // one second ahead
t.check("the road ahead rises in a quiet part", dyAhead > 0.5);
const [, dyDrop] = bender(road, 9.5, 15)(-15);
t.check("approaching the drop, the road ahead falls away", dyDrop < -1);

const again = buildRoad(levels(song(), rate));
t.check("the same song makes the same road", again.y.every((v, i) => v === road.y[i]));
t.done();
