//   node jukebox/tests/moods.test.mjs
import { suite } from "./harness.mjs";
import { beatLabel, readBeat, HOLD, MELT_RUN, STREAK, createMoods, moodAt, moodLabel, noteResult } from "../js/moods.js";

const t = suite("moods");
const m = createMoods();
t.eq("a fresh player is on the stage", moodAt(m, 1, { combo: 0, starUntil: 0 }, 0), "stage");
t.eq(`a ${STREAK} streak sets them on fire`, moodAt(m, 1, { combo: STREAK, starUntil: 0 }, 1), "fire");
t.eq("star power is trippy", moodAt(m, 2, { combo: 3, starUntil: 9 }, 2), "trippy");
t.eq("and back after it", moodAt(m, 2, { combo: 3, starUntil: 9 }, 9.5), "stage");
t.eq("the fire holds a moment after the streak ends", moodAt(m, 1, { combo: 0, starUntil: 0 }, 1 + HOLD.fire / 2), "fire");
t.eq("then the stage again", moodAt(m, 1, { combo: 0, starUntil: 0 }, 1 + HOLD.fire + 0.1), "stage");
noteResult(m, 3, false, 10); noteResult(m, 3, true, 10.5);
t.eq("two misses: not yet", noteResult(m, 3, false, 11), "stage");
t.eq("a third in five: chicken", noteResult(m, 3, false, 11.5), "chicken");
t.eq("the chicken stays a while", moodAt(m, 3, { combo: 2, starUntil: 0 }, 11.5 + HOLD.chicken - 0.5), "chicken");
t.eq("and leaves", moodAt(m, 3, { combo: 2, starUntil: 0 }, 11.5 + HOLD.chicken + 0.1), "stage");
t.eq("a hot streak beats the chicken", (noteResult(m, 4, false, 0), noteResult(m, 4, false, 0), noteResult(m, 4, false, 0), moodAt(m, 4, { combo: 30, starUntil: 0 }, 1)), "fire");
t.eq("the label", moodLabel(new Map([[2, "chicken"], [1, "fire"]])), "mood:fc--");
t.check("fits the relay's 16 characters", moodLabel(new Map([[1, "fire"], [2, "fire"], [3, "chicken"], [4, "stage"]])).length <= 16);
{
  const k = createMoods();
  for (let i = 0; i < MELT_RUN; i++) noteResult(k, 5, true, i);
  t.eq(`a run of ${MELT_RUN} broken: melt`, noteResult(k, 5, false, 20), "melt");
  t.eq("the melt holds", moodAt(k, 5, { combo: 0, starUntil: 0 }, 20 + HOLD.melt - 0.2), "melt");
  t.eq("then the stage", moodAt(k, 5, { combo: 0, starUntil: 0 }, 20 + HOLD.melt + 0.1), "stage");
  for (let i = 0; i < 3; i++) noteResult(k, 6, true, i);
  t.eq("a short run broken does not melt", noteResult(k, 6, false, 5), "stage");
  t.eq("star power beats a melt", (noteResult(k, 7, true, 0), moodAt(k, 7, { combo: 0, starUntil: 5 }, 1)), "trippy");
  t.eq("melt and trippy have letters", moodLabel(new Map([[1, "melt"], [2, "trippy"]])), "mood:mt--");
}
t.eq("the beat label", beatLabel(120, 10.25), "bpm:120@250");
t.eq("before the song (count-in) it still counts", beatLabel(120, -0.1), "bpm:120@400");
t.check("fits the relay's 16 characters", beatLabel(174, 9999.99).length <= 16);
t.eq("no tempo: still", beatLabel(0, 3), "bpm:0");
t.deep("read back", readBeat("bpm:120@250"), { beatMs: 500, intoMs: 250 });
t.eq("still reads as none", readBeat("bpm:0"), null);
t.eq("junk reads as none", readBeat("bpm:x"), null);
t.done();
