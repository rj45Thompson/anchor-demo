// The drummer's limbs: every written drum hit is struck, at its time, by one limb.
//   node jukebox/tests/drummer.test.mjs
import { readFile } from "node:fs/promises";
import { suite } from "./harness.mjs";
import { STRIKES, beatPattern, handAt, kickAt, limbPlan } from "../js/drumplan.js";

const t = suite("drummer");
const one = limbPlan([{ t: 1, lanes: [0, 1] }, { t: 2, lanes: [2] }, { t: 3, lanes: [1, 4] }]);
t.deep("kick goes to the foot", one.kick, [1]);
t.deep("snare to the left hand", one.left.map((h) => h.at), ["snare", "snare"]);
t.deep("hi-hat and crash to the right", one.right.map((h) => h.at), ["hihat", "ride"]);

for (const name of ["megasong", "black-rock", "classic-fuzz-rock"]) {
  const chart = JSON.parse(await readFile(new URL(`../songs/charts/${name}.json`, import.meta.url)));
  const events = chart.parts.drums, plan = limbPlan(events);
  const struck = new Set([...plan.left.map((h) => h.t), ...plan.right.map((h) => h.t), ...plan.kick]);
  t.eq(`${name}: every drum hit is played`, events.filter((e) => !struck.has(e.t)).length, 0);
  t.check(`${name}: every strike is on a drum`, [...plan.left, ...plan.right].every((h) => STRIKES[h.at]));
  t.check(`${name}: the stick is on the head at the hit`, plan.right.every((h) => {
    const at = handAt(plan.right, h.t, "hihat");
    return at.lift < 1e-6 && at.to === h.at && at.k === 1;
  }));
  t.check(`${name}: the pedal is down on every kick`, plan.kick.every((k) => kickAt(plan.kick, k) === 1));
}
const between = handAt([{ t: 1, at: "snare" }, { t: 2, at: "floor" }], 1.5, "snare");
t.eq("the stick is raised between hits", between.lift, 1);
const beat = beatPattern(120, 0, 2);
t.deep("a plain beat: kick, hat, snare, hat", beat.slice(0, 4).map((e) => e.lanes.filter((l) => l < 2)), [[0], [], [1], []]);
t.throws("no tempo, no beat", () => beatPattern(0, 0, 1), "bpm");
t.done();
