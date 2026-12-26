// One level per source (songs/music/level.json): the page level is mute.js's LEVEL, Song Road songs play at their own page level through createFileAudio's trim.
import { readFileSync } from "node:fs";
import { levelGain } from "../js/fileaudio.js";
let bad = 0, n = 0;
const check = (label, ok, got = "") => { n++; if (!ok) bad++; console.log(`${ok ? "ok  " : "FAIL"} ${label}${got !== "" ? `  -> ${got}` : ""}`); };
const lv = JSON.parse(readFileSync(new URL("../songs/music/level.json", import.meta.url), "utf8"));
const mute = readFileSync(new URL("../js/mute.js", import.meta.url), "utf8");
const page = Number(/const LEVEL = ([\d.]+);/.exec(mute)[1]);
check("level.json pageLevel is the page's LEVEL in mute.js", lv.pageLevel === page, `${lv.pageLevel} vs ${page}`);
const trim = lv.songRoadPageLevel / lv.pageLevel;
check("Song Road is 4.5 to 6.0 dB above the page level", 20 * Math.log10(trim) > 4.5 && 20 * Math.log10(trim) < 6, `${(20 * Math.log10(trim)).toFixed(2)} dB`);
// no clipping: the loudest sample after levelling (peak limited to 1.08 x 0.45), the trim and the page level stays under full scale
const buf = { numberOfChannels: 1, getChannelData: () => Float32Array.from({ length: 4000 }, (_, i) => (i % 8 === 0 ? 1 : 0.2)) };
const peak = 1 * levelGain(buf) * 0.45 * trim * lv.songRoadPageLevel / trim;
check("a full-scale file stays under full scale at the Song Road level", peak < 1, peak.toFixed(3));
console.log(`level: ${n} checks, ${bad} failed.`); process.exit(bad ? 1 : 0);
