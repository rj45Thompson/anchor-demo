// Three pads on one Juke Box: ?short=1 must reach HOW THAT WENT and PLAY IT AGAIN must start a second song. The pads are three fake standard
// gamepads (each one a seat), so no relay is needed.
//   PW=<folder with playwright-core> node jukebox/tests/pads3.browser.mjs [pads=3]
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, extname, normalize } from "node:path";
const require = createRequire(process.env.PW ? pathToFileURL(join(process.env.PW, "x.js")).href : import.meta.url);
let pw; try { pw = require("playwright-core"); } catch { pw = require("playwright"); }
const PADS = Number(process.argv[2] || 3);
const BLOCKED = !!process.env.BLOCKED;   // BLOCKED=1: the browser keeps sound off until a tap, and only fake pads play (no tap ever comes)
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".glb": "model/gltf-binary", ".png": "image/png", ".webp": "image/webp", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav", ".woff2": "font/woff2" };
const server = createServer(async (req, res) => {
  try { let f = join(root, normalize(decodeURIComponent(req.url.split("?")[0]))); if (f.endsWith("/") || f.endsWith("\\")) f = join(f, "index.html"); const b = await readFile(f);
    res.writeHead(200, { "content-type": TYPES[extname(f)] || "application/octet-stream" }); res.end(b); } catch { res.writeHead(404); res.end(); }
}).listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: BLOCKED ? ["--autoplay-policy=document-user-activation-required"] : ["--autoplay-policy=no-user-gesture-required"] });
const page = await browser.newPage({ viewport: { width: 915, height: 412 }, hasTouch: true });
const errors = []; page.on("pageerror", (e) => errors.push(e.message));
if (BLOCKED) await page.addInitScript(() => {   // what a browser does with no tap yet: contexts start suspended and resume() never answers
  const AC = window.AudioContext;
  window.AudioContext = class extends AC {
    constructor(...a) { super(...a); this.suspend(); }
    resume() { if (window.__tapped) { const go = () => super.resume(); (window.__pend || []).splice(0).forEach((f) => f()); return go(); } return new Promise((r) => (window.__pend = window.__pend || []).push(() => super.resume().then(r))); }
  };
});
await page.addInitScript((n) => {
  window.__pads = Array.from({ length: n }, (_, i) => ({ index: i, id: "Fake pad " + i, connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, b) => ({ pressed: b === 0, value: b === 0 ? 1 : 0 })) }));
  navigator.getGamepads = () => window.__pads;
}, PADS);
let ok = true; const check = (label, good, d = "") => { if (!good) ok = false; console.log(`${good ? "ok  " : "FAIL"} ${label}${d ? ": " + d : ""}`); };
const t0 = Date.now();
await page.goto(`${base}/jukebox/?short=1&stage=keep`);
// every pad holds a button from the start, so each one takes a seat before the song starts by itself (?short=1)
const results = () => page.evaluate(() => !document.getElementById("results").hidden);
await page.waitForTimeout(2500);
const seatsAtStart = await page.evaluate(() => document.querySelectorAll("#seatlist li:not(.empty)").length);
if (BLOCKED) {
  await page.waitForFunction(() => { const g = document.getElementById("soundgate"); return g && !g.hidden; }, null, { timeout: 30000 }).then(() => check("blocked audio: the TV asks for a tap or key in large type", true), () => check("blocked audio: the TV asks for a tap or key in large type", false));
}
if (BLOCKED && process.env.TAPLATE) {   // ten seconds on, the song runs silent with a small corner note; a late tap brings the sound in where the song is
  await page.waitForFunction(() => window.__jb && window.__jb.audio && window.__jb.audio.silent && window.__jb.audio.silent(), null, { timeout: 40000 });
  const small = await page.evaluate(() => document.getElementById("soundgate").classList.contains("corner") && !document.getElementById("soundgate").hidden);
  check("silent: the ask shrinks to a corner note", small);
  const before = await page.evaluate(() => window.__jb.audio.now());
  await page.evaluate(() => { window.__tapped = true; }); await page.keyboard.press("KeyZ"); await page.waitForTimeout(1500);
  const after = await page.evaluate(() => ({ t: window.__jb.audio.now(), silent: window.__jb.audio.silent(), hidden: document.getElementById("soundgate").hidden, state: window.__jb.audio && window.__jb.bundle.ctx.state }));
  check("a late tap brings the sound in at the right place", !after.silent && after.hidden && after.state === "running" && after.t > before + 1 && after.t < before + 4, JSON.stringify({ before: +before.toFixed(1), ...after }));
}
// pause with pad 2, drop pad 2, resume with pad 1: the TV must say it is paused and how to go on, and any pad can resume
if (PADS >= 2) {
  await page.waitForFunction(() => window.__jb && window.__jb.running && window.__jb.audio && window.__jb.audio.now() > 3, null, { timeout: 60000 });
  const press = (i) => page.evaluate((k) => { const p = window.__pads[k]; p.buttons[9].pressed = true; p.buttons[9].value = 1; }, i);
  const release = (i) => page.evaluate((k) => { const p = window.__pads[k]; p.buttons[9].pressed = false; p.buttons[9].value = 0; }, i);
  await press(1); await page.waitForTimeout(400); await release(1);
  const st = await page.evaluate(() => ({ paused: window.__jb.paused, shown: !document.getElementById("pause").hidden, text: document.getElementById("pausewho").textContent }));
  check("a pad's Start pauses and the TV says how to go on", st.paused && st.shown && /Start or A on any controller/.test(st.text), JSON.stringify(st.text));
  await page.evaluate(() => { window.__pads[1].connected = false; });
  await page.waitForTimeout(1500);
  check("still paused after the pad that paused drops out", await page.evaluate(() => window.__jb.paused), "");
  await press(0); await page.waitForTimeout(400); await release(0);
  await page.waitForTimeout(800);
  check("another pad's Start resumes", await page.evaluate(() => !window.__jb.paused && window.__jb.running), "");
}
const deadline = Date.now() + 100000; let got = false;
while (Date.now() < deadline) { if (await results()) { got = true; break; } await page.waitForTimeout(500); }
check(`${PADS} pads: the song ends in the result screen`, got, `${((Date.now() - t0) / 1000).toFixed(0)} s, seats listed ${seatsAtStart}`);
if (got) {
  const rows = await page.evaluate(() => document.querySelectorAll("#scoreboard li").length);
  check("the result screen lists every pad", rows >= PADS, `${rows} rows`);
  await page.waitForTimeout(1500);   // the result buttons ignore a press in the first 0.9 s
  await page.evaluate(() => [...document.querySelectorAll("#results button")].find((b) => /again/i.test(b.textContent))?.click());
  await page.waitForTimeout(6000);
  const st = await page.evaluate(() => ({ app: { backend: !!window.__jb.backend, running: window.__jb.running, starting: window.__jb.starting, bundle: !!window.__jb.bundle, demo: !!window.__jb.demo, seats: window.__jb.known.size }, results: !document.getElementById("results").hidden, hud: !document.getElementById("hud").hidden, join: !document.getElementById("join").hidden, btns: [...document.querySelectorAll("#results button")].map((b) => b.textContent.trim()) }));
  check("PLAY IT AGAIN starts a second song", !st.results && st.hud, JSON.stringify(st));
}
check("no page errors", !errors.length, errors.slice(0, 2).join(" | "));
await browser.close(); server.close();
process.exit(ok ? 0 : 1);
