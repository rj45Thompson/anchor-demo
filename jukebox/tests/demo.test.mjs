// The demo player, run through the real scoring at different frame rates.
import { readFileSync } from "node:fs";
import { suite } from "./harness.mjs";
import { buildGems, parseSong } from "../js/chart.js";
import { activateStar, advance, createPlay, press, release, starReady } from "../js/scoring.js";
import { createDemo, demoStep } from "../js/demo.js";

const t = suite("demo");
const song = parseSong(JSON.parse(readFileSync(new URL("../songs/neon-run.json", import.meta.url), "utf8")));
const gems = buildGems(song);

function run(fps) {
  const play = createPlay(song, gems, [{ id: 1, role: "guitar", name: "Autoplay" }]);
  const demo = createDemo();
  const seat = play.seats.get(1);
  for (let now = 0; now < song.duration + 1; now += 1 / fps) {
    for (const ev of demoStep(demo, gems, now, starReady(seat) && seat.starUntil <= now)) {
      for (const lane of ev.released) release(play, 1, lane, now);
      for (const lane of ev.pressed) press(play, 1, lane, now);
      if (ev.star) activateStar(play, 1, now);
    }
    advance(play, now);
  }
  return seat;
}

for (const fps of [60, 30]) {
  const s = run(fps);
  const total = s.hits.perfect + s.hits.great + s.hits.good + s.hits.miss;
  const caught = (s.hits.perfect + s.hits.great + s.hits.good) / total;
  t.check(`at ${fps} fps the demo catches over 90% (${(caught * 100).toFixed(1)}%)`, caught > 0.9);
  t.check(`at ${fps} fps it still misses a few, like a person (${s.hits.miss})`, s.hits.miss > 0);
  t.check(`at ${fps} fps it builds a long run (${s.bestCombo})`, s.bestCombo >= 25);
  t.check(`at ${fps} fps it spends star power`, s.score > 0 && s.starCharge < 1000);
}
const a = run(60), b = run(60);
t.eq("the same every run", a.score, b.score);
t.done();
