//   node jukebox/tests/moods.test.mjs
import { suite } from "./harness.mjs";
import { HOLD, STREAK, createMoods, moodAt, moodLabel, noteResult } from "../js/moods.js";

const t = suite("moods");
const m = createMoods();
t.eq("a fresh player is on the stage", moodAt(m, 1, { combo: 0, starUntil: 0 }, 0), "stage");
t.eq(`a ${STREAK} streak sets them on fire`, moodAt(m, 1, { combo: STREAK, starUntil: 0 }, 1), "fire");
t.eq("star power too", moodAt(m, 2, { combo: 3, starUntil: 9 }, 2), "fire");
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
t.done();
