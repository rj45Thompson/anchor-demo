//   node jukebox/tests/showcues.test.mjs
import { suite } from "./harness.mjs";
import { FIRE_GAP, WORKS_BARS, createCues, stepCues } from "../js/showcues.js";

const t = suite("showcues");
const run = (seconds, f, from = 0) => {
  const c = createCues(), out = [];
  for (let s = from; s < seconds; s += 1 / 60) out.push({ t: s, ...stepCues(c, { t: s, bpm: 120, ...f(s) }) });
  return out;
};
{
  const quiet = run(20, () => ({ bass: 0.05, high: 0.05 }));
  t.check("no kicks, no fire", quiet.every((f) => !f.fire));
  t.check("levels stay within 0..1", quiet.every((f) => f.laser >= 0 && f.laser <= 1 && f.fog >= 0 && f.fog <= 1));
}
{
  const kicks = run(30, (s) => ({ bass: s % 0.5 < 0.08 ? 0.9 : 0.1, high: 0.3 }));
  const fires = kicks.filter((f) => f.fire).map((f) => f.t);
  t.check("kicks light the fire jets", fires.length > 5, `${fires.length}`);
  t.check("but never closer together than the gap", fires.every((x, i) => i === 0 || x - fires[i - 1] >= FIRE_GAP - 0.02));
}
{
  const loud = run(6, () => ({ bass: 0.3, high: 1 })).at(-1), soft = run(6, () => ({ bass: 0.3, high: 0 })).at(-1);
  t.check("treble brightens the lasers", loud.laser > soft.laser + 0.2, `${loud.laser} vs ${soft.laser}`);
  const thick = run(6, () => ({ bass: 0.9 })).at(-1), thin = run(6, () => ({ bass: 0 })).at(-1);
  t.check("bass thickens the fog", thick.fog > thin.fog + 0.3);
}
{
  const bars = run(WORKS_BARS * 2 + 3, () => ({ bass: 0.1 }));
  const w = bars.filter((f) => f.works).map((f) => f.t);
  t.eq("a volley every 16 bars", w.length, 1);
  t.near("at the top of bar 16", w[0], WORKS_BARS * 2, 0.1);
}
{
  const star = run(12, (s) => ({ bass: 0.1, star: s >= 5 && s < 10 }));
  const w = star.filter((f) => f.works).map((f) => f.t);
  t.eq("star power sends one volley up", w.length, 1);
  t.near("as it starts", w[0], 5, 0.1);
}
{
  const idle = run(40, (s) => ({ bass: s % 0.5 < 0.08 ? 0.9 : 0.1, playing: false, star: s > 5 }));
  t.check("between songs: no fire, no fireworks", idle.every((f) => !f.fire && !f.works));
}
{
  const c = createCues();
  for (let s = 0; s < 40; s += 0.1) stepCues(c, { t: s, bass: 0.9, bpm: 120 });
  stepCues(c, { t: -3, bass: 0, bpm: 120 });
  t.eq("a restart starts the show over", c.fireAt, -Infinity);
}
t.done();
