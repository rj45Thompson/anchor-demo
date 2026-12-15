// Plays a song in a real browser and checks the band is really there: every character
// loads, three.js draws them, they stay locked to the song's beat, the keyboard player's
// character carries its name and its light climbs while the band behind it stays dim, and
// hiding the band canvas changes the picture where the characters stand.
//   node jukebox/tests/band.browser.mjs [screenshot-dir]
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
  // normalize() gives back-slashes on Windows, so a folder can end in either.
  const file = join(root, /[/\\]$/.test(rel) ? `${rel}index.html` : rel);
  let body;
  try { body = await readFile(file); } catch {
    notFound.push(rel);
    res.writeHead(404); res.end("not found"); return;
  }
  res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream" });
  res.end(body);
});
const notFound = [];
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({
  args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--autoplay-policy=no-user-gesture-required"],
});
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
page.on("console", (m) => {
  const text = m.text();
  if (m.type() === "error" && !/ERR_TUNNEL|ERR_NAME|Failed to fetch dynamically imported|phonepad/i.test(text)) {
    errors.push(`console: ${text.slice(0, 240)}`);
  }
});

await page.goto(`${base}/jukebox/?backend=gl`, { waitUntil: "load" });
const where = () => page.evaluate(() => ({ note: document.getElementById("bandnote").textContent,
  render: document.getElementById("rendernote").textContent, song: document.getElementById("songline").textContent }));
await page.waitForFunction(() => window.jukebox && (window.jukebox.stage || /could not load/.test(document.getElementById("bandnote").textContent)), null, { timeout: 90000, polling: 250 });
console.log("page:", JSON.stringify(await where()));
const bandnote = await page.evaluate(() => document.getElementById("bandnote").textContent);
const loaded = await page.evaluate(() => !!window.jukebox.stage);
await page.waitForTimeout(1500);
if (SHOT_DIR) await page.screenshot({ path: join(SHOT_DIR, "band_join.png") });

// The keyboard seat plays guitar; start the song.
await page.keyboard.press("KeyK");
await page.waitForFunction(() => !document.getElementById("play").disabled, null, { timeout: 5000, polling: 250 });
await page.evaluate(() => document.getElementById("play").click()); // the old button, kept hidden behind the 3D menu
await page.waitForFunction(() => window.jukebox.running === true && window.jukebox.audio.now() > 0.5, null, { timeout: 20000, polling: 250 });

// The same scripted player as game.browser.mjs: each gem's lane on the beat.
await page.evaluate(() => {
  const CODES = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5"];
  const j = window.jukebox;
  const events = [];
  for (const g of j.gems) {
    events.push({ t: g.t - 0.004, code: CODES[g.lane], type: "keydown" });
    events.push({ t: g.t + Math.max(0.05, g.len) + 0.01, code: CODES[g.lane], type: "keyup" });
  }
  events.sort((a, b) => a.t - b.t);
  let i = 0;
  const timer = setInterval(() => {
    const t = j.audio ? j.audio.now() : -99;
    while (i < events.length && events[i].t <= t) {
      const e = events[i++];
      window.dispatchEvent(new KeyboardEvent(e.type, { code: e.code, bubbles: true }));
    }
    if (!j.running) clearInterval(timer);
  }, 4);
});

// Two samples of the band a little apart, each with the song clock it was drawn at.
const sample = () => page.evaluate(() => {
  const j = window.jukebox;
  const s = j.stage.stats();
  const tag = [...document.querySelectorAll("#tags .tag")].map((t) => ({ text: t.textContent, shown: !t.hidden, x: parseFloat(t.style.left), y: parseFloat(t.style.top) }));
  const seat = j.play.seats.get(99);
  return { now: j.audio.now(), bpm: j.song.bpm, stats: s, tag, combo: seat.combo };
});
await page.waitForTimeout(6000);
const a = await sample();
await page.waitForTimeout(1300);
const b = await sample();

// What the band canvas covers of the road and of the singer's pitch band, read from its
// own alpha in one frame (the screenshots below are a moment apart while the song moves,
// so they cannot answer this). Corners come from scene.js, the highway's own numbers.
const cover = await page.evaluate(async () => {
  const S = await import("./js/scene.js");
  const j = window.jukebox, t = j.audio.now(), canvas = document.getElementById("band");
  const halfW = (j.song.lanes * S.LANE_WIDTH) / 2, P = S.VOCAL_PANEL;
  return j.stage.coverage(t, j.play, S.camera(j.song, t), canvas.width, canvas.height, {
    road: [[-halfW, 0, S.NEAR_Z], [halfW, 0, S.NEAR_Z], [halfW, 0, S.FAR_Z], [-halfW, 0, S.FAR_Z]],
    pitch: [[-P.halfX - 0.25, P.yLow - 0.22, P.z], [P.halfX + 0.25, P.yLow - 0.22, P.z],
            [P.halfX + 0.25, P.yHigh + 0.22, P.z], [-P.halfX - 0.25, P.yHigh + 0.22, P.z]],
  });
});

// The picture with and without the band canvas, at the same moment as near as a frame.
const withBand = await page.screenshot({ type: "png" });
if (SHOT_DIR) await page.screenshot({ path: join(SHOT_DIR, "band_playing.png") });
await page.evaluate(() => { document.getElementById("band").style.visibility = "hidden"; });
await page.waitForTimeout(60);
const withoutBand = await page.screenshot({ type: "png" });
await page.evaluate(() => { document.getElementById("band").style.visibility = ""; });
await page.keyboard.press("Escape");
await browser.close();
server.close();

// Where the band changed the picture: compare the two shots pixel by pixel, in thirds.
const { PNG } = require("pngjs");
const A = PNG.sync.read(withBand), B = PNG.sync.read(withoutBand);
const changed = { left: 0, middle: 0, right: 0 };

for (let y = 0; y < A.height; y++) {
  for (let x = 0; x < A.width; x++) {
    const i = (y * A.width + x) * 4;
    const d = Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]);
    if (d > 60) changed[x < A.width / 3 ? "left" : x < (2 * A.width) / 3 ? "middle" : "right"]++;
  }
}
const third = (A.width / 3) * A.height;

// What the loop clock says each character's clip time should be at each sample's song time.
// Measured against the song time the frame was drawn at, which the stage records; the
// clock read after it has moved on by up to a frame, and frames are slow in software.
const expect = (s, part) => {
  const beat = 60 / s.bpm, clip = s.stats.parts[part].clip, at = s.stats.drawnAt;
  const beats = Math.max(1, Math.round(clip / beat)), loop = beats * beat;
  return ((((at % loop) + loop) % loop) / loop) * clip;
};
const parts = Object.keys(a.stats.parts);
const lockErr = Math.max(...parts.map((p) => {
  const d = Math.abs(b.stats.parts[p].time - expect(b, p));
  return Math.min(d, b.stats.parts[p].clip - d);
}));
const guitarTag = b.tag.find((t) => /keyboard/i.test(t.text));

const checks = [
  ["the page had no errors", errors.length === 0, errors.join(" | ")],
  ["the band loaded", loaded, bandnote],
  ["all five characters are on stage", parts.length === 5, parts.join(",")],
  ["three.js drew the band", b.stats.calls > 5 && b.stats.triangles > 50000, `${b.stats.calls} calls, ${b.stats.triangles} triangles`],
  ["every character moved between samples", parts.every((p) => Math.abs(b.stats.parts[p].time - a.stats.parts[p].time) > 0.05), parts.map((p) => `${p} ${a.stats.parts[p].time.toFixed(2)}->${b.stats.parts[p].time.toFixed(2)}`).join(" ")],
  ["every character is on the song's beat", lockErr < 0.002, `worst ${lockErr.toFixed(3)} s off the loop clock`],
  ["the keyboard player is the guitarist", b.stats.parts.guitar.seat === 99, `guitar seat ${b.stats.parts.guitar.seat}`],
  ["the guitarist wears the player's name", !!guitarTag && guitarTag.shown, JSON.stringify(b.tag)],
  ["its tag is on the right of the screen, above the road", !!guitarTag && guitarTag.x > 640 && guitarTag.y < 720, JSON.stringify(guitarTag)],
  ["the played character burns brighter than the backing band", b.stats.parts.guitar.light > b.stats.parts.keys.light, `guitar ${b.stats.parts.guitar.light.toFixed(0)} vs keys ${b.stats.parts.keys.light.toFixed(0)}`],
  ["the band shows on the left of the screen", changed.left / third > 0.02, `${(100 * changed.left / third).toFixed(1)}% of the left third`],
  ["the band shows on the right of the screen", changed.right / third > 0.02, `${(100 * changed.right / third).toFixed(1)}% of the right third`],
  ["the band covers none of the road", cover.road.pixels > 10000 && cover.road.share < 0.002, JSON.stringify(cover.road)],
  ["the band covers none of the singer's pitch band", cover.pitch.pixels > 10000 && cover.pitch.share < 0.002, JSON.stringify(cover.pitch)],
];
let failed = 0;
for (const [name, ok, detail] of checks) {
  if (!ok) failed++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : ` -- ${detail}`}`);
}
if (notFound.length) console.log(`not found on the test server: ${notFound.join(", ")}`);
console.log(`band pixels changed: left ${(100 * changed.left / third).toFixed(1)}%, middle ${(100 * changed.middle / third).toFixed(1)}%, right ${(100 * changed.right / third).toFixed(1)}%`);
console.log(`covered: road ${(100 * cover.road.share).toFixed(2)}% of ${cover.road.pixels} px, pitch band ${(100 * cover.pitch.share).toFixed(2)}% of ${cover.pitch.pixels} px`);
console.log(`draw: ${b.stats.calls} calls, ${b.stats.triangles} triangles; combo at sample ${b.combo}`);
console.log(`${checks.length} checks, ${failed} failed.`);
process.exit(failed ? 1 : 0);
