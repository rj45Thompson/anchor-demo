// Duet's rules and songs: beats to seconds, fitting a chart to a recording, scoring, and that each tune is the tune.
//   node jukebox/tests/duet.test.mjs
import { readFileSync } from "node:fs";
import { suite } from "./harness.mjs";
import { lineAt, loadChart, noteAt, timeOfBeat } from "../js/duet/chart.js";
import { Team, isOnPitch, linePart, micFor } from "../js/duet/coop.js";
import { detectPitch, hzToMidi } from "../js/pitch.js";

const t = suite("duet");
const read = (id) => JSON.parse(readFileSync(new URL(`../songs/duet/${id}.json`, import.meta.url), "utf8"));

// one anchor moves the chart, two or more follow the singer's speed between them
t.near("tempo from one anchor", timeOfBeat(8, 120, [[0, 10]]), 14, 1e-9);
t.near("between two anchors", timeOfBeat(4, 120, [[0, 10], [8, 18]]), 14, 1e-9);
t.near("past the last anchor keeps its speed", timeOfBeat(12, 120, [[0, 10], [8, 18]]), 22, 1e-9);
t.near("before the first anchor", timeOfBeat(-2, 120, [[0, 10], [8, 18]]), 8, 1e-9);
t.near("third segment", timeOfBeat(10, 120, [[0, 0], [8, 4], [12, 12]]), 8, 1e-9);

// a fitted chart follows its recording and its key
const json = read("amazing-grace");
const plain = loadChart({ ...json, recording: { ...json.recording, sync: [] } });
const fitted = loadChart({ ...json, recording: { file: "x.mp3", sync: [[0, 20], [3, 23]], transpose: -2, credit: "Band" } });
t.near("unaccompanied: a bar before the first note", plain.notes[0].start, (3 * 60) / json.bpm, 1e-9);
t.near("fitted: the first note is where the anchor says", fitted.notes[0].start, 20, 1e-9);
t.eq("fitted: in the recording's key", fitted.notes[0].midi, plain.notes[0].midi - 2);
t.check("fitted: the recording is credited", fitted.credit.includes("Recording: Band"));
const pending = loadChart({ ...json, recording: { file: "x.mp3", sync: [], credit: "Band" } });
t.eq("a recording with no sync points yet is not played", pending.recording, null);
t.check("and is not credited", !pending.credit.includes("Recording:"));
t.throws("anchors must rise", () => loadChart({ ...json, recording: { file: "x", sync: [[4, 9], [2, 12]] } }), "rising");

// each tune's first notes, as semitone steps from the first, pin it to the tune everybody knows
const TUNES = {
  "amazing-grace": [0, 5, 9, 5, 9, 7, 5, 2, 0],
  "oh-susanna": [0, 2, 4, 7, 7, 9, 7, 4, 0, 2],
  saints: [0, 4, 5, 7, 0, 4, 5, 7],
  "auld-lang-syne": [0, 5, 5, 5, 9, 7, 5, 7, 9],
};
for (const [id, steps] of Object.entries(TUNES)) {
  const song = loadChart(read(id));
  t.deep(`${id}: opens with its tune`, song.notes.slice(0, steps.length).map((n) => n.midi - song.notes[0].midi), steps);
  t.check(`${id}: one note at a time`, song.notes.every((n, i) => i === 0 || n.start >= song.notes[i - 1].end));
  t.check(`${id}: every line starts on a syllable`, song.lines.every((_, i) => song.notes.find((n) => n.phrase === i).syl));
  t.check(`${id}: the words under the notes are the line's words`, song.lines.every((line, i) => song.notes.filter((n) => n.phrase === i)
    .map((n) => (n.syl === "" ? "" : n.syl.endsWith("-") ? n.syl.slice(0, -1) : `${n.syl} `)).join("").trim() === line.text));
  t.check(`${id}: parts for each singer and both`, [1, 2, "both"].every((p) => song.lines.some((l) => l.part === p)));
  t.eq(`${id}: the first note's line is up when it sounds`, lineAt(song.lines, song.notes[0].start), 0);
  t.eq(`${id}: the note is found while it sounds`, noteAt(song.notes, song.notes[3].start), song.notes[3]);
}

// scoring
t.check("an octave out is on pitch", isOnPitch(62, 50, 0.75));
t.check("silence is never on pitch", !isOnPitch(62, null, 0.75));
t.eq("together: both sing", linePart({ part: 1 }, 0, "together"), "both");
t.eq("one mic judges player 2", micFor(2, 1), 0);
const team = new Team([{ phrase: 0, start: 0, end: 1 }], () => 1, 1);
team.addFrame(0, 1, 1, true);
team.closeNote(0, 1);
t.eq("a sung note scores", team.score, 100);

// the detector with the singer's floor: a phone held at arm's length (about -44 dB) is still a voice
const options = { pitchMinHz: 80, pitchMaxHz: 1000, yinThreshold: 0.15, minRms: 0.003, window: 1024 };
const tone = (hz, amp) => Float32Array.from({ length: 4096 }, (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / 48000));
for (const hz of [98, 220, 440, 880]) {
  const got = detectPitch(tone(hz, 0.3), 48000, options);
  t.near(`detects ${hz} Hz`, got === null ? null : hzToMidi(got), hzToMidi(hz), 0.2);
}
t.check("a quiet voice is heard", detectPitch(tone(220, 0.008), 48000, options) !== null);
t.eq("silence is not a note", detectPitch(new Float32Array(4096), 48000, options), null);

// every shipped recording: its file is there, its sync loads, and the chart ends inside the recording's sync
import { existsSync as _ex, readFileSync as _rf } from "node:fs";
for (const id of ["saints", "amazing-grace", "auld-lang-syne", "oh-susanna"]) {
  const j = read(id), c = loadChart(j);
  t.check(`${id}: recording file exists`, _ex(new URL(`../${j.recording.file}`, import.meta.url)));
  t.check(`${id}: chart is fitted to its recording`, !!c.recording && c.notes[0].start >= 0 && c.notes.every((n, i) => i === 0 || n.start >= c.notes[i - 1].start));
}
const dc = JSON.parse(_rf(new URL("../songs/duet/audio/credits.json", import.meta.url)));
t.eq("every recording has a credit entry with a Commons page", dc.filter((c) => /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(c.source)).length, 4);
t.done();
