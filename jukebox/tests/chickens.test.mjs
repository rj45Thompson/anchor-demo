//   node jukebox/tests/chickens.test.mjs
import { suite } from "./harness.mjs";
import { BURST, MIN_GAP, PITCH, VOLUME, cluck, createChickens } from "../js/chickens.js";

const t = suite("chickens");
const clips = [0, 1, 2, 3, 4, 5].map((i) => ({ file: `hen${i % 2}.ogg`, at: i * 0.5, len: 0.4 }));
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

{
  const s = createChickens(clips, rnd);
  let prev = -1, repeats = 0, out = 0, t0 = 0;
  const seen = new Set();
  for (let k = 0; k < 400; k++) {
    t0 += 1.5;                                 // misses spread out: every one clucks
    const c = cluck(s, t0);
    if (!c) continue;
    out++;
    if (c.index === prev) repeats++;
    prev = c.index;
    seen.add(c.index);
    t.check(`pitch in range (${k})`, c.rate >= PITCH[0] && c.rate <= PITCH[1]);
    t.check(`volume in range (${k})`, c.gain >= VOLUME[0] && c.gain <= VOLUME[1]);
  }
  t.eq("spread-out misses all cluck", out, 400);
  t.eq("never the same clip twice in a row", repeats, 0);
  t.eq("every clip gets used", seen.size, clips.length);
}
{
  const s = createChickens(clips, rnd);
  t.check("first miss clucks", !!cluck(s, 10));
  t.eq("a miss right after is quiet", cluck(s, 10 + MIN_GAP / 2), null);
  t.check("after the gap it clucks again", !!cluck(s, 10 + MIN_GAP + 0.01));
}
{
  const s = createChickens(clips, rnd);
  let n = 0;
  for (let x = 0; x < BURST.window; x += 0.1) if (cluck(s, 20 + x)) n++;
  t.check(`a run of misses gives at most ${BURST.most} clucks in ${BURST.window} s`, n <= BURST.most && n >= 2, `${n}`);
}
t.eq("no clips, no cluck", cluck(createChickens([], rnd), 0), null);
t.check("one clip still works", !!cluck(createChickens([clips[0]], rnd), 0));
t.throws("a clip needs a length", () => createChickens([{ file: "a.ogg", at: 0 }]), "bad clip");
t.eq("a clip's own gain scales it", cluck(createChickens([{ ...clips[0], gain: 0 }], rnd), 0).gain, 0);
t.done();
