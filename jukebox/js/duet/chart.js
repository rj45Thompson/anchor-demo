// A Duet song: a chart written in beats, turned into seconds. Fitting a chart to a recording only takes saying where
// some of its beats fall in the recording. Pure functions, no browser APIs (tests/duet.test.mjs).

// Seconds at `beat`, from anchors [beat, seconds] in rising order. Between anchors the time runs evenly; outside them
// it keeps the speed of the nearest pair, or the chart's tempo when there is only one anchor.
export function timeOfBeat(beat, bpm, sync) {
  let i = 0;
  while (i < sync.length - 2 && beat > sync[i + 1][0]) {
    i++;
  }
  const [b0, t0] = sync[i];
  const next = sync[i + 1];
  const perBeat = next ? (next[1] - t0) / (next[0] - b0) : 60 / bpm;
  return t0 + (beat - b0) * perBeat;
}

function checkSync(sync) {
  const rising = sync.every((a, i) => a.length === 2 && a.every(Number.isFinite) && (i === 0 || (a[0] > sync[i - 1][0] && a[1] > sync[i - 1][1])));
  if (!sync.length || !rising) {
    throw new Error('"recording.sync" must be [beat, seconds] pairs, both rising');
  }
  return sync;
}

// The chart as the page plays it: lines and notes in seconds. With no recording the song starts one bar of count-in
// before its first note.
export function loadChart(json) {
  const { title, credit = "", bpm, beats = 4, lines } = json;
  // A recording is played once its sync points are written; until then the song is sung unaccompanied.
  const recording = json.recording?.sync?.length ? json.recording : null;
  if (!title || !(bpm > 0) || !Array.isArray(lines) || !lines.length) {
    throw new Error("a chart needs a title, a bpm and lines");
  }
  const sync = recording ? checkSync(recording.sync) : [[0, (beats * 60) / bpm]];
  const shift = recording?.transpose || 0;
  const at = (beat) => timeOfBeat(beat, bpm, sync);
  const notes = [];
  const out = lines.map((line, index) => {
    const first = at(line.notes[0][0]);
    const before = notes.length ? notes[notes.length - 1].end : 0;
    for (const [beat, length, midi, syl] of line.notes) {
      // a sliver of silence between notes, so a repeated pitch reads as two
      const gap = Math.min(0.05, ((at(beat + length) - at(beat)) * 0.12));
      notes.push({ start: at(beat), end: at(beat + length) - gap, midi: midi + shift, syl, phrase: index, beat });
    }
    return { t: Math.max(before, first - 60 / bpm), text: line.text, part: line.part };
  });
  return { title, credit: recording?.credit ? `${credit} Recording: ${recording.credit}` : credit, bpm, beats, recording, lines: out, notes };
}

// The note sounding at time t, or null. The end time is exclusive.
export function noteAt(notes, t) {
  for (const note of notes) {
    if (t >= note.start && t < note.end) {
      return note;
    }
  }
  return null;
}

// Index of the last line that has started by time t, or -1 before the first line.
export function lineAt(lines, t) {
  let found = -1;
  while (found + 1 < lines.length && lines[found + 1].t <= t) {
    found++;
  }
  return found;
}
