// Easy and Medium are thinned from the written chart: fewer notes, fewer lanes, no
// big chords, and every note still on a beat of the real chart.
import { readFileSync } from "node:fs";
import { suite } from "./harness.mjs";
import { buildGems, parseSong } from "../js/chart.js";
import { LEVELS, forLevel, squeezeLane } from "../js/difficulty.js";
import { createDemo, demoStep } from "../js/demo.js";
import { activateStar, advance, createPlay, press, release, starReady } from "../js/scoring.js";

const t = suite("difficulty");
const song = parseSong(JSON.parse(readFileSync(new URL("../songs/neon-run.json", import.meta.url), "utf8")));
const counts = {};
for (const level of Object.keys(LEVELS)) {
  const s = forLevel(song, level);
  const gems = buildGems(s);
  counts[level] = gems.length;
  const L = LEVELS[level];
  t.check(`${level}: uses at most ${Math.min(L.lanes, song.lanes)} lanes`, gems.every((g) => g.lane < Math.min(L.lanes, song.lanes)));
  t.check(`${level}: chords of at most ${L.chord}`, s.guitar.every((e) => e.lanes.length <= L.chord && e.lanes.length > 0));
  const times = new Set(song.guitar.map((e) => e.t));
  t.check(`${level}: every note is on a beat of the written chart`, s.guitar.every((e) => times.has(e.t)));
  let ok = true;
  for (let i = 1; i < s.guitar.length; i++) {
    const prev = s.guitar[i - 1];
    if (s.guitar[i].t - prev.t < L.gap - 1e-6) ok = false;
    if (L.gap > 0 && s.guitar[i].t < prev.t + prev.len - 1e-6) ok = false;
  }
  t.check(`${level}: notes at least ${L.gap} s apart, and none under a held note`, ok);
  t.eq(`${level}: the highway keeps its ${song.lanes} lanes`, s.lanes, song.lanes);
  t.eq(`${level}: vocals untouched`, s.vocals.length, song.vocals.length);
}
t.check(`easy < medium < hard (${counts.easy} < ${counts.medium} < ${counts.hard})`, counts.easy < counts.medium && counts.medium < counts.hard);
t.eq("hard is the chart as written", counts.hard, buildGems(song).length);
t.check("easy still has a song's worth of notes", counts.easy >= 60);
t.eq("squeeze keeps the lowest lane", squeezeLane(0, 5, 3), 0);
t.eq("squeeze makes the top lane the top that is left", squeezeLane(4, 5, 3), 2);
t.eq("no squeeze when it fits", squeezeLane(3, 5, 5), 3);
let threw = false;
try { forLevel(song, "expert"); } catch { threw = true; }
t.check("an unknown level is refused", threw);

// The demo can play every level.
for (const level of Object.keys(LEVELS)) {
  const s = forLevel(song, level), gems = buildGems(s);
  const play = createPlay(s, gems, [{ id: 1, role: "guitar", name: "A" }]);
  const demo = createDemo(), seat = play.seats.get(1);
  for (let now = 0; now < s.duration + 1; now += 1 / 60) {
    for (const ev of demoStep(demo, gems, now, starReady(seat) && seat.starUntil <= now)) {
      for (const lane of ev.released) release(play, 1, lane, now);
      for (const lane of ev.pressed) press(play, 1, lane, now);
      if (ev.star) activateStar(play, 1, now);
    }
    advance(play, now);
  }
  const caught = seat.hits.perfect + seat.hits.great + seat.hits.good;
  t.check(`${level}: the demo catches over 90% (${caught}/${gems.length})`, caught / gems.length > 0.9);
}
t.done();
