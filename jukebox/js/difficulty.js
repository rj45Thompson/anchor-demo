// Difficulty: Easy and Medium are thinned out of the one hand-made chart, so every
// level lands on the same beats as the music. Pure (tests/difficulty.test.mjs).
//   easy:   three lanes, one note at a time, at least 0.6 s apart
//   medium: four lanes, chords of at most two, at least 0.3 s apart
//   hard:   the chart as written
export const LEVELS = {
  easy: { label: "Easy", lanes: 3, chord: 1, gap: 0.6 },
  medium: { label: "Medium", lanes: 4, chord: 2, gap: 0.3 },
  hard: { label: "Hard", lanes: Infinity, chord: Infinity, gap: 0 },
};

// Squeezes lane `lane` of `from` lanes into `to`, keeping its place across the neck:
// the lowest stays lowest and the highest becomes the highest that is left.
export function squeezeLane(lane, from, to) {
  if (to >= from) return lane;
  return Math.round((lane * (to - 1)) / Math.max(1, from - 1));
}

// A copy of `song` with its guitar part thinned for `level`. Vocals, lyrics and the
// band are untouched, and `lanes` stays the same so the highway does not change shape.
// Drums thin by pads, not by squeezing lanes (a crash squeezed onto the tom's lane
// would be wrong): Easy is kick and snare, Medium adds hi-hat and crash, Hard is the kit.
export const DRUM_LEVELS = {
  easy: { pads: [0, 1], gap: 0.28 },
  medium: { pads: [0, 1, 2, 4], gap: 0.14 },
  hard: { pads: [0, 1, 2, 3, 4], gap: 0 },
};

export function forLevel(song, level) {
  const L = LEVELS[level];
  if (!L) throw new Error(`unknown difficulty "${level}"`);
  if (song.partKind === "drums") {
    const D = DRUM_LEVELS[level];
    const guitar = [];
    let last = -Infinity;
    for (const e of song.guitar) {
      const lanes = e.lanes.filter((l) => D.pads.includes(l));
      if (!lanes.length || e.t - last < D.gap - 1e-6) continue;
      guitar.push({ ...e, lanes });
      last = e.t;
    }
    return { ...song, guitar, level };
  }
  if (L.gap === 0 && L.chord === Infinity && L.lanes >= song.lanes) return { ...song, level };
  const keep = Math.min(L.lanes, song.lanes);
  const guitar = [];
  let last = -Infinity;
  for (const e of song.guitar) {
    if (e.t - last < L.gap - 1e-6) continue;
    const lanes = [...new Set(e.lanes.map((l) => squeezeLane(l, song.lanes, keep)))].sort((a, b) => a - b);
    // A chord keeps its outer notes: the shape of it reads better than its middle.
    const picked = lanes.length <= L.chord ? lanes
      : L.chord === 1 ? [lanes[0]] : [lanes[0], lanes[lanes.length - 1]];
    guitar.push({ ...e, lanes: picked });
    // A long note holds the hand: nothing new starts until it is let go.
    last = e.t + (L.gap > 0 ? Math.max(0, e.len) : 0);
  }
  return { ...song, guitar, level };
}
