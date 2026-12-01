// Synced lyrics: .lrc files read right, every word gets its moment and its note, and
// the karaoke line lights each word as it is due.
import { readFileSync } from "node:fs";
import { suite } from "./harness.mjs";
import { karaokeAt, parseLrc, timeWords, wordNotes } from "../js/lyrics.js";

const t = suite("lyrics");

// --- .lrc
const lrc = parseLrc(`[ti:Test]
[ar:Someone]
[00:01.00]Hello there
[00:03.50][00:09.00]Chorus line
[00:05.00]<00:05.00>Word <00:05.40>by <00:05.80>word
[offset:+500]
`);
t.eq("metadata is skipped, a repeated line is used twice", lrc.length, 4);
t.check("an offset of +500 ms brings every line half a second sooner", Math.abs(lrc[0].t - 0.5) < 1e-9);
t.check("lines come in time order", lrc.every((l, i) => i === 0 || l.t >= lrc[i - 1].t));
const enhanced = lrc.find((l) => l.words);
t.eq("word stamps are read", enhanced.words.map((w) => w.text).join("|"), "Word|by|word");
t.check("word times are kept", Math.abs(enhanced.words[1].t - 4.9) < 1e-9);
t.eq("an empty file has no lines", parseLrc("no stamps here").length, 0);

// --- words timed from the file's word stamps
const fromStamps = timeWords([enhanced]);
t.eq("one entry per stamped word", fromStamps.length, 3);
t.check("each word ends where the next begins", Math.abs(fromStamps[0].end - fromStamps[1].t) < 1e-9);

// --- words shared out over a line, by length
const shared = timeWords([{ t: 10, text: "a wonderful day" }, { t: 14, text: "next" }]);
t.check("short words get less time than long ones", (shared[0].end - shared[0].t) < (shared[1].end - shared[1].t));
t.check("every word starts in order inside its line", shared.slice(0, 3).every((w, i) => w.t >= 10 && w.end <= 14 && (i === 0 || w.t > shared[i - 1].t)));

// --- the built-in song: one held note per line becomes a tune, one note per word
const song = JSON.parse(readFileSync(new URL("../songs/neon-run.json", import.meta.url), "utf8"));
const words = timeWords(song.lyrics, song.vocals, song.duration);
const wordCount = song.lyrics.reduce((n, l) => n + l.text.split(/\s+/).filter(Boolean).length, 0);
t.eq("every lyric word is timed", words.length, wordCount);
t.check("words sit inside the singer's notes", words.every((w) => song.vocals.some((n) => w.t >= n.t - 0.05 && w.t < n.end + 0.05)));
const notes = wordNotes(words, song.vocals);
t.eq("one note per word", notes.length, words.length);
const firstLine = notes.filter((n, i) => words[i].line === 0);
t.check(`a line is a tune, not a drone (${firstLine.map((n) => n.midi).join(" ")})`, new Set(firstLine.map((n) => n.midi)).size > 1);
t.check("a line starts on the singer's own note", firstLine[0].midi === song.vocals[0].midi);
t.check("notes never overlap", notes.every((n, i) => i === 0 || n.t >= notes[i - 1].end - 1e-9));

// --- what the karaoke line shows
const w0 = words.filter((w) => w.line === 0);
const mid = (w0[1].t + w0[1].end) / 2;
const k = karaokeAt(words, mid);
t.eq("the first word is sung", k.words[0].state, "sung");
t.eq("the second word is being sung", k.words[1].state, "now");
t.check("half way through it", Math.abs(k.words[1].progress - 0.5) < 0.05);
t.eq("the last word is still to come", k.words[k.words.length - 1].state, "ahead");
t.check("the next line is shown", k.next.length > 0 && k.next === song.lyrics[1].text);
t.eq("nothing before the song starts", karaokeAt(words, 0), null);
t.done();
