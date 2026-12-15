// UC-Y end to end in a real browser, with a stand-in for the shared YouTube Music tab:
// the page's getDisplayMedia is replaced by a stream of synthesized music whose every note
// is known (plucks on the beat at 120 bpm, then a held sung line, then silence). The game
// has to chart it live, a scripted player has to score on the chart, the singer's line
// has to appear, the band has to take the tempo, and the song has to end on its own.
//   node jukebox/tests/live.browser.mjs [screenshot-dir]
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join, extname, normalize } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SHOT_DIR = process.argv[2] || null;

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".glb": "model/gltf-binary" };
const server = createServer(async (req, res) => {
  const rel = normalize(decodeURIComponent(req.url.split("?")[0])).replace(/^(\.\.[/\\])+/, "");
  const file = join(root, /[/\\]$/.test(rel) ? `${rel}index.html` : rel);
  let body;
  try { body = await readFile(file); } catch { res.writeHead(404); res.end("not found"); return; }
  res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream" });
  res.end(body);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;

// The music the stand-in tab plays, in seconds from when it is shared.
const LEAD_IN = 1.0;
const MELODY = [60, 62, 64, 65, 67, 65, 64, 62, 60, 64, 67, 72, 67, 64, 60, 55];
const PLUCKS = MELODY.map((midi, i) => ({ t: LEAD_IN + i * 0.5, midi }));
const SUNG = [{ t: LEAD_IN + 8.5, dur: 1.0, midi: 69 }, { t: LEAD_IN + 9.8, dur: 0.8, midi: 64 }];

const browser = await chromium.launch({
  args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--autoplay-policy=no-user-gesture-required"],
});
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
await context.addInitScript(({ PLUCKS, SUNG }) => {
  window.open = () => ({ closed: false });           // Y1 is a real window; not needed here
  const fake = async () => {
    const ac = new AudioContext();
    await ac.resume();
    const dest = ac.createMediaStreamDestination();
    const t0 = ac.currentTime + 0.05;
    window.__shared = { at: performance.now() };
    for (const n of PLUCKS) {
      const hz = 440 * Math.pow(2, (n.midi - 69) / 12);
      for (let h = 1; h <= 4; h++) {
        const o = ac.createOscillator(), g = ac.createGain();
        o.frequency.value = hz * h;
        const at = t0 + n.t, peak = 0.22 / (h * h);
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(peak, at + 0.004);
        g.gain.exponentialRampToValueAtTime(peak * 0.3, at + 0.12);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.42);
        o.connect(g).connect(dest);
        o.start(at); o.stop(at + 0.45);
      }
    }
    for (const n of SUNG) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = 440 * Math.pow(2, (n.midi - 69) / 12);
      const at = t0 + n.t;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.3, at + 0.03);
      g.gain.setValueAtTime(0.3, at + n.dur - 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, at + n.dur);
      o.connect(g).connect(dest);
      o.start(at); o.stop(at + n.dur + 0.02);
    }
    return dest.stream;
  };
  Object.defineProperty(navigator.mediaDevices, "getDisplayMedia", { value: fake, configurable: true });
}, { PLUCKS, SUNG });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
page.on("console", (m) => {
  const text = m.text();
  if (m.type() === "error" && !/phonepad-relay|ERR_TUNNEL|ERR_NAME/.test(text)) errors.push(`console: ${text.slice(0, 240)}`);
});

await page.goto(`${base}/jukebox/?backend=gl`, { waitUntil: "load" });
await page.waitForFunction(() => window.jukebox && window.jukebox.bundle && window.jukebox.backend, null, { timeout: 30000, polling: 250 });
const builtinTitle = await page.evaluate(() => window.jukebox.builtin.song.title);
await page.keyboard.press("KeyK");
await page.waitForFunction(() => !document.getElementById("ytplay").disabled, null, { timeout: 5000, polling: 250 });
await page.evaluate(() => document.getElementById("ytplay").click()); // in the menu card only once its panel is picked
await page.waitForFunction(() => window.jukebox.live && window.jukebox.running, null, { timeout: 30000, polling: 100 });
// Keep hold of the live song: the game lets go of it the moment the song ends.
await page.evaluate(() => { window.__liveRef = window.jukebox.live; });

// The scripted player catches every gem the game charts, off the game's own clock.
await page.evaluate(() => {
  const CODES = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5"];
  const j = window.jukebox;
  const pressed = new Set(), released = new Set();
  window.__auto = { fired: 0, firstNow: null };
  const timer = setInterval(() => {
    if (!j.running || !j.live) { clearInterval(timer); return; }
    const t = j.audio.now();
    if (j.stage) window.__bandBpmAtEnd = j.stage.state.bpm;
    if (window.__auto.firstNow === null) window.__auto.firstNow = { now: t, at: performance.now() };
    window.__seen = window.__seen || new Map();
    for (const g of j.gems) if (!window.__seen.has(g.id)) window.__seen.set(g.id, t);
    for (const g of j.gems) {
      if (!pressed.has(g.id) && t >= g.t - 0.004 && t < g.t + 0.1) {
        pressed.add(g.id);
        window.dispatchEvent(new KeyboardEvent("keydown", { code: CODES[g.lane], bubbles: true }));
        window.__auto.fired++;
      }
      if (pressed.has(g.id) && !released.has(g.id) && t >= g.t + Math.max(0.05, g.len) + 0.01) {
        released.add(g.id);
        window.dispatchEvent(new KeyboardEvent("keyup", { code: CODES[g.lane], bubbles: true }));
      }
    }
  }, 4);
});

// Mid-song: a look, and the state while the live song runs.
await page.waitForTimeout(9000);
if (SHOT_DIR) await page.screenshot({ path: join(SHOT_DIR, "live_playing.png") });
const mid = await page.evaluate(() => {
  const j = window.jukebox;
  return { lyric: document.getElementById("lyric").textContent, lead: j.live.audio.lead, gaps: j.live.audio.gaps };
});

// Let the song end by itself, then read the chart it wrote.
await page.waitForFunction(() => !window.jukebox.running, null, { timeout: 45000, polling: 200 });
const live = await page.evaluate(() => {
  const j = window.jukebox, L = window.__liveRef, c = L.audio.charter;
  return {
    gems: c.gems.map((g) => ({ t: g.t, lane: g.lane, len: g.len, chordSize: g.chordSize, seenAt: window.__seen ? window.__seen.get(g.id) : null })),
    vocals: c.vocals.map((v) => ({ t: v.t, end: v.end, midi: v.midi })),
    bpm: c.bpm, songBpm: L.song.bpm, bandBpm: window.__bandBpmAtEnd ?? null, ended: c.ended, shareEnded: L.shareEnded,
  };
});
const after = await page.evaluate(() => {
  const j = window.jukebox, seat = j.play.seats.get(99);
  return {
    results: !document.getElementById("results").hidden,
    backTo: j.song.title, live: j.live,
    score: seat.score, hits: seat.hits, best: seat.bestCombo, fired: window.__auto.fired,
  };
});
if (SHOT_DIR) await page.screenshot({ path: join(SHOT_DIR, "live_results.png") });
await browser.close();
server.close();

// The chart against the music: the first pluck fixes the offset between the stand-in
// tab's clock and the game's, and every other note must land where the music put it.
const firsts = live.gems.filter((g, i) => i === 0 || live.gems[i - 1].t !== g.t);
const offset = firsts.length ? firsts[0].t - PLUCKS[0].t : 0;
const placed = PLUCKS.map((n) => firsts.find((g) => Math.abs(g.t - offset - n.t) <= 0.03) || null);
const found = placed.filter(Boolean).length;
const worst = Math.max(...placed.filter(Boolean).map((g, i) => Math.abs(g.t - offset - PLUCKS[placed.indexOf(g)].t)));
const sungFound = SUNG.map((n) => live.vocals.find((v) => Math.abs(v.t - offset - n.t) < 0.12 && Math.abs(v.midi - n.midi) <= 0.5) || null);
// Sung notes are music too: where each one starts is a note on the highway as well.
const sungGems = SUNG.map((n) => firsts.find((g) => Math.abs(g.t - offset - n.t) <= 0.03) || null);
const played = found + sungGems.filter(Boolean).length;
const judged = after.hits.perfect + after.hits.great + after.hits.good;
const lastMusic = SUNG[SUNG.length - 1].t + SUNG[SUNG.length - 1].dur + offset;

const checks = [
  ["the page had no errors", errors.length === 0, errors.join(" | ")],
  ["the live song started", true, ""],
  ["the music is held back by the lead (3 s)", mid.lead === 3, String(mid.lead)],
  ["the tab's sound arrived without gaps", mid.gaps === 0, `${mid.gaps} samples skipped`],
  ["it says it hears the song, and where the words are", /Hearing the song/.test(mid.lyric) && /YouTube Music window/.test(mid.lyric), mid.lyric],
  ["every pluck was charted", found === PLUCKS.length, `${found}/${PLUCKS.length}`],
  ["each one where the music put it (within 30 ms)", found > 0 && worst <= 0.03, `worst ${(worst * 1000).toFixed(0)} ms`],
  ["each sung note is charted where it starts", sungGems.every(Boolean), JSON.stringify(sungGems)],
  ["nothing was charted that was not played", firsts.length === played, `${firsts.length - played} extra`],
  ["the lanes move with the melody", new Set(live.gems.map((g) => g.lane)).size >= 4, JSON.stringify(live.gems.map((g) => g.lane))],
  ["the scripted player caught every gem", after.hits.miss === 0 && judged === live.gems.length, JSON.stringify(after.hits)],
  ["and scored on it", after.score > 0 && after.best >= 8, `score ${after.score}, best run ${after.best}`],
  ["both sung notes became notes for the singer", sungFound.every(Boolean), JSON.stringify(live.vocals)],
  ["the tempo was read as 120", Math.abs(live.bpm - 120) <= 1, String(live.bpm)],
  ["the highway and the band took that tempo", live.songBpm === live.bpm && (live.bandBpm === null || live.bandBpm === live.bpm), `${live.songBpm} / ${live.bandBpm}`],
  ["the song ended where the music stopped", live.ended !== null && Math.abs(live.ended - lastMusic) < 0.2, `ended ${live.ended}, music stopped ${lastMusic.toFixed(2)}, share ended ${live.shareEnded}`],
  ["it finished by itself and showed the scores", after.results, ""],
  ["then went back to the song file", after.backTo === builtinTitle && after.live === null, after.backTo],
];
let failed = 0;
for (const [name, ok, detail] of checks) {
  if (!ok) failed++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : ` -- ${detail}`}`);
}
console.log(`gems (t - offset | seen how early, s | len | chord): ${live.gems.map((g) => `${(g.t - offset).toFixed(2)}|${g.seenAt == null ? '?' : (g.t - g.seenAt).toFixed(2)}|${g.len.toFixed(2)}|${g.chordSize}`).join("  ")}`);
console.log(`chart: ${live.gems.length} gems, lanes ${live.gems.map((g) => g.lane).join("")}, ${live.vocals.length} sung notes, ${live.bpm} bpm`);
console.log(`play: ${JSON.stringify(after.hits)}, score ${after.score}`);
console.log(`${checks.length} checks, ${failed} failed.`);
process.exit(failed ? 1 : 0);
