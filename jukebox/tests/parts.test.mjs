// Guitar, bass, drums: the built-in song's bass and drums match its backing track, and
// a recording's drums and bass are heard where they are.
import { readFileSync } from "node:fs";
import { suite } from "./harness.mjs";
import { parseSong, buildGems } from "../js/chart.js";
import { forLevel } from "../js/difficulty.js";
import { CRASH, HAT, KICK, SNARE, TOM, contourLanes, mergeChords, partsFromAudio, partsFromBacking } from "../js/parts.js";

const t = suite("parts");
const song = parseSong(JSON.parse(readFileSync(new URL("../songs/neon-run.json", import.meta.url), "utf8")));
const beat = 60 / song.bpm;

// --- the built-in song
const { bass, drums } = partsFromBacking(song);
const has = (lane, at) => drums.some((e) => Math.abs(e.t - at) < 1e-6 && e.lanes.includes(lane));
t.check("a kick on beat 1 of bar 2", has(KICK, 4 * beat));
t.check("a snare on beat 2 of bar 2", has(SNARE, 5 * beat));
t.check("a hi-hat with the kick, as one chord", has(HAT, 4 * beat));
t.check("a crash opens bar 5", has(CRASH, 16 * beat));
t.check("a tom fill ends bar 8", has(TOM, (7 * 4 + 2) * beat));
t.check("no snare under the fill", !has(SNARE, (7 * 4 + 3) * beat));
t.check(`the drums are busy (${drums.length})`, drums.length > song.duration * 1.5);
t.check(`the bass has a note in every bar (${bass.length})`, bass.length >= Math.floor(song.duration / (4 * beat)));
t.check("every part stays in time order", [bass, drums].every((p) => p.every((e, i) => i === 0 || e.t >= p[i - 1].t)));
const kitFor = (level) => new Set(buildGems(forLevel({ ...song, guitar: drums, partKind: "drums" }, level)).map((g) => g.lane));
for (const level of ["easy", "medium", "hard"]) {
  const g = buildGems(forLevel({ ...song, guitar: drums, partKind: "drums" }, level));
  t.check(`drums can be played on ${level} (${g.length} gems)`, g.length > 30);
}
t.eq("easy drums are kick and snare", [...kitFor("easy")].sort().join(","), "0,1");
t.eq("medium adds hi-hat and crash, never a squeezed tom", [...kitFor("medium")].sort().join(","), "0,1,2,4");
t.eq("hard is the whole kit", [...kitFor("hard")].sort().join(","), "0,1,2,3,4");

// --- lanes follow the melody's shape
const lanes = contourLanes([60, 62, 64, 64, 57, 59].map((midi, i) => ({ t: i, midi }))).map((e) => e.lanes[0]);
t.check(`up, up, same, big leap down, up (${lanes.join(",")})`, lanes[1] > lanes[0] && lanes[2] > lanes[1] && lanes[3] === lanes[2] && lanes[4] <= lanes[3] - 2 && lanes[5] > lanes[4]);
t.check("lanes stay on the neck", contourLanes(Array.from({ length: 20 }, (_, i) => ({ t: i, midi: 40 + i * 3 }))).every((e) => e.lanes[0] >= 0 && e.lanes[0] <= 4));
t.eq("hits within 30 ms become one chord", mergeChords([{ t: 1, lanes: [0], len: 0 }, { t: 1.01, lanes: [2], len: 0 }, { t: 1.5, lanes: [1], len: 0 }]).length, 2);

// --- a recording: kicks, snares and hats at known times
const rate = 22050, secs = 12;
const s = new Float32Array(rate * secs);
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const kicksAt = [], snaresAt = [], hatsAt = [];
for (let b = 0; b < secs * 2 - 1; b++) {
  const bt = 0.5 + b * 0.5;
  (b % 2 === 0 ? kicksAt : snaresAt).push(bt);
  hatsAt.push(bt + 0.25);
}
const add = (at, len, f) => { for (let i = 0; i < rate * len; i++) { const k = Math.floor(at * rate) + i; if (k < s.length) s[k] += f(i / rate); } };
for (const at of kicksAt) add(at, 0.25, (x) => 0.9 * Math.sin(2 * Math.PI * (50 + 60 * Math.exp(-x * 40)) * x) * Math.exp(-x * 12));
for (const at of snaresAt) add(at, 0.18, (x) => 0.5 * rnd() * Math.exp(-x * 25));
// a hat: noise kept to the highs by differencing it twice (a crude high-pass)
for (const at of hatsAt) { let p1 = 0, p2 = 0; add(at, 0.04, (x) => { const r = rnd(), d1 = r - p1, d2 = d1 - p2; p1 = r; p2 = d1; return 0.12 * d2 * Math.exp(-x * 90); }); }
const heard = partsFromAudio(s, rate).drums;
const found = (lane, times) => times.filter((x) => heard.some((e) => e.lanes.includes(lane) && Math.abs(e.t - x) < 0.04)).length / times.length;
t.check(`kicks heard (${(found(KICK, kicksAt) * 100).toFixed(0)}%)`, found(KICK, kicksAt) > 0.8);
t.check(`snares heard (${(found(SNARE, snaresAt) * 100).toFixed(0)}%)`, found(SNARE, snaresAt) > 0.8);
t.check(`hi-hats heard (${(found(HAT, hatsAt) * 100).toFixed(0)}%)`, found(HAT, hatsAt) > 0.6);
const kickAsSnare = kicksAt.filter((x) => heard.some((e) => e.lanes.includes(SNARE) && Math.abs(e.t - x) < 0.03)).length / kicksAt.length;
t.check(`a kick is rarely called a snare (${(kickAsSnare * 100).toFixed(0)}%)`, kickAsSnare < 0.2);
t.done();
