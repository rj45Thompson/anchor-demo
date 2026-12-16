//   node jukebox/tests/tvdelay.test.mjs
import { suite } from "./harness.mjs";
import { CAL_MIN, DELAY_CHOICES, MAX_DELAY_MS, calibrate, clampDelayMs, pressOffset, suggestDelay } from "../js/tvdelay.js";

const t = suite("tvdelay");
const gems = [
  { t: 1.0, lane: 0 }, { t: 1.5, lane: 1 }, { t: 2.0, lane: 0 }, { t: 2.6, lane: 2 }, { t: 4.0, lane: 0 },
];

// --- matching a press to its gem ---------------------------------------------
t.near("on time", pressOffset(gems, 0, 1.0), 0, 1e-9);
t.near("late press: below zero", pressOffset(gems, 0, 1.2), -0.2, 1e-9);
t.near("early press: above zero", pressOffset(gems, 1, 1.4), 0.1, 1e-9);
t.near("the nearer of two gems in the lane", pressOffset(gems, 0, 1.6), 0.4, 1e-9);
t.eq("another lane's gem is not matched", pressOffset(gems, 2, 1.0), null);
t.eq("nothing within reach", pressOffset(gems, 0, 3.0), null);
t.near("a late press past the hit window still measures", pressOffset(gems, 2, 2.9), -0.3, 1e-9);

// --- the suggestion ----------------------------------------------------------
const late = (ms, n = 12) => Array.from({ length: n }, (_, i) => -(ms + (i % 3) * 4 - 4) / 1000);
t.deep("presses 200 ms late with no delay: set 200", suggestDelay(late(200), 0), { lateMs: 200, suggestMs: 200 });
t.deep("still 60 ms late at 150: set 210", suggestDelay(late(60), 150), { lateMs: 60, suggestMs: 210 });
t.deep("too far: early by 80 at 200: set 120", suggestDelay(late(-80), 200), { lateMs: -80, suggestMs: 120 });
t.eq("already centred", suggestDelay(late(10), 150), null);
t.eq("too few presses", suggestDelay(late(200, 5), 0), null);
t.eq("no presses", suggestDelay([], 0), null);
{
  const noisy = [...late(180, 10), 0.5, -0.55, 0.3];   // three stray presses near other gems
  const s = suggestDelay(noisy, 0);
  t.check("a few stray presses do not move the median much", s && Math.abs(s.suggestMs - 180) <= 10, JSON.stringify(s));
}
t.eq("never below zero", suggestDelay(late(-120), 50)?.suggestMs, 0);
t.eq("never above the most", suggestDelay(late(400), 300)?.suggestMs, MAX_DELAY_MS);
t.eq("clamp: junk is zero", clampDelayMs("abc"), 0);
t.eq("clamp: too big", clampDelayMs(9000), MAX_DELAY_MS);
t.check("the picker starts at none and climbs", DELAY_CHOICES[0] === 0 && DELAY_CHOICES.every((v, i) => i === 0 || v > DELAY_CHOICES[i - 1]));

// --- the wizard's tap check ---------------------------------------------------
{
  const beats = Array.from({ length: 10 }, (_, i) => 2 + i);
  const taps = (lagMs, jitter = [0, 12, -9, 20, -15, 5, 0, -6, 9, 3]) => beats.map((b, i) => b + (lagMs + jitter[i]) / 1000);
  t.deep("on time: no delay", calibrate(taps(0), beats), { ms: 0, used: 10 });
  t.eq("a TV 180 ms late", calibrate(taps(180), beats).ms, 180);
  t.eq("a TV 420 ms late", calibrate(taps(420), beats).ms, 420);
  t.eq("two players tapping, both counted", calibrate([...taps(200), ...taps(220)], beats).used, 20);
  t.eq("a stray tap long after a beat is ignored", calibrate([...taps(150), 4.9], beats).used, 10);
  t.eq("too few taps", calibrate(taps(150).slice(0, CAL_MIN - 1), beats), null);
  t.eq("no beats", calibrate(taps(150), []), null);
}

t.done();
