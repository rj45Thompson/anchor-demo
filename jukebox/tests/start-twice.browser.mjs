// JUKEBOX-2 proof: one player sings, the microphone question is up (the browser waits for an answer) and Start is pressed again.
// Exactly one copy of the song may start, the microphone is asked for once. Both formats (landscape and portrait phone/TV shapes).
//   node jukebox/tests/start-twice.browser.mjs        (env PW = folder with playwright-core, CHROME, ROOT = checkout to serve; default: this one)
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, extname } from "node:path";
const require = createRequire(process.env.PW ? pathToFileURL(join(process.env.PW, "x.js")).href : import.meta.url);
let pw; try { pw = require("playwright-core"); } catch { pw = require("playwright"); }
const ROOT = process.env.ROOT || join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const LIVE = "https://rj45thompson.github.io/anchor-demo/";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".glb": "model/gltf-binary", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav" };
const results = [];
const check = (label, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "ok  " : "FAIL"} ${label}${detail ? `: ${detail}` : ""}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
const EXPECT = process.env.EXPECT || "new";   // "old": the build without the fix must ask twice and start two songs (else this proof proves nothing)
const invalid = (msg) => { console.log(`PROOF INVALID: ${msg}`); process.exit(2); };
const pageErrors = [];
const FORMATS = [["landscape 844x390", { width: 844, height: 390 }], ["portrait 390x844", { width: 390, height: 844 }]];
const openPage = async (viewport, mic) => {
  const ctx = await browser.newContext({ viewport });
  if (process.env.REAL !== "1") await ctx.route(LIVE + "**", async (route) => {   // REAL=1: the live site as it is served
    let rel = decodeURIComponent(new URL(route.request().url()).pathname.slice("/anchor-demo/".length)); if (!rel || rel.endsWith("/")) rel += "index.html";
    try { await route.fulfill({ status: 200, body: await readFile(join(ROOT, rel)), contentType: TYPES[extname(rel)] || "application/octet-stream" }); } catch { await route.fulfill({ status: 404, body: "not found" }); }
  });
  await ctx.addInitScript((mic) => {
    window.__songs = 0; window.__asks = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) { if (this.buffer && this.buffer.duration > 20) window.__songs++; return start.apply(this, a); };
    let answer; const waiting = new Promise((r) => { answer = r; });
    window.__answerMic = () => { const c = new AudioContext(); answer(c.createMediaStreamDestination().stream); };
    if (mic) navigator.mediaDevices.getUserMedia = () => { window.__asks++; return waiting; };
  }, mic);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => pageErrors.push(e.message));
  await page.goto(LIVE + "jukebox/?wizard=off");
  await page.waitForFunction(() => window.jukebox?.bundle && window.jukebox.backend, null, { timeout: 90000, polling: 250 });
  return { ctx, page };
};
try {
  // 1. The plain check, no microphone and no tricks: solo, Start, the song plays, Stop, Start again: one copy each time, no page error.
  for (const [name, viewport] of FORMATS) {
    const { ctx, page } = await openPage(viewport, false);
    await page.waitForFunction(() => { const b = document.getElementById("maction"); return b && !b.disabled; }, null, { timeout: 30000 });
    await page.evaluate(() => document.getElementById("maction").click());
    await page.waitForFunction(() => window.jukebox.running, null, { timeout: 30000 });
    await wait(2500);
    check(`${name}: plain Start plays one copy`, (await page.evaluate(() => window.__songs)) === 1, `${await page.evaluate(() => window.__songs)} copies`);
    await page.evaluate(() => { document.getElementById("quit").click(); document.getElementById("quit").click(); });
    await page.waitForFunction(() => !window.jukebox.running, null, { timeout: 15000 });
    await wait(500);
    await page.evaluate(() => { window.__songs = 0; const b = document.getElementById("back"); if (b && b.offsetParent) b.click(); });
    await page.waitForFunction(() => { const b = document.getElementById("maction"); return b && !b.disabled; }, null, { timeout: 15000 });
    await page.evaluate(() => document.getElementById("maction").click());
    await page.waitForFunction(() => window.jukebox.running, null, { timeout: 30000 });
    await wait(2500);
    check(`${name}: Stop, Start again plays one copy`, (await page.evaluate(() => window.__songs)) === 1, `${await page.evaluate(() => window.__songs)} copies`);
    await ctx.close();
  }
  check("plain flow: no page error", pageErrors.length === 0, pageErrors[0] || "");
  // 2. The double press while the microphone question is up. Preconditions first; a failing one stops the run with PROOF INVALID.
  for (const [name, viewport] of FORMATS) {
    const { ctx, page } = await openPage(viewport, true);
    await page.evaluate(() => { [...document.getElementById("modes").children].find((x) => x.textContent === "Band party").click(); });
    await wait(500);
    await page.evaluate(() => { const a = window.jukebox; a.known.add(99); a.roles.set(99, "vocals"); });   // one singer on this machine
    await page.waitForFunction(() => document.getElementById("maction").textContent === "Start the band" && !document.getElementById("maction").disabled, null, { timeout: 8000, polling: 100 }).catch(() => {});
    const label = await page.evaluate(() => document.getElementById("maction").textContent);
    if (label !== "Start the band") invalid(`${name}: the button reads "${label}", not "Start the band"`);
    if ((await page.evaluate(() => window.jukebox.roles.get(99))) !== "vocals") invalid(`${name}: the singer is not seated`);
    await page.evaluate(() => document.getElementById("maction").click());
    // The microphone is asked for only after the stage is ready (PLAY waits for it, up to 8 s): wait for the question itself.
    await page.waitForFunction(() => window.__asks >= 1, null, { timeout: 30000, polling: 100 }).catch(() => {});
    await wait(300);
    await page.evaluate(() => document.getElementById("maction").click());   // Start pressed again while the microphone question is up
    await wait(900);
    const asksUp = await page.evaluate(() => window.__asks);
    if (asksUp < 1) invalid(`${name}: the microphone was never asked for`);
    await page.evaluate(() => window.__answerMic());
    await page.waitForFunction(() => window.jukebox.running, null, { timeout: 30000 });
    await wait(3000);
    const r = await page.evaluate(() => ({ songs: window.__songs, asks: window.__asks }));
    if (EXPECT === "old" && (r.songs !== 2 || r.asks !== 2)) invalid(`${name}: the OLD build gave ${r.songs} songs and ${r.asks} microphone asks, expected 2 and 2, so this setup does not reproduce the fault`);
    if (EXPECT === "new") {
      check(`${name}: one copy of the song starts`, r.songs === 1, `${r.songs} copies`);
      check(`${name}: the microphone is asked for once`, r.asks === 1, `${r.asks} asks`);
    } else console.log(`ok   ${name}: old build reproduces the fault (${r.songs} songs, ${r.asks} asks)`);
    await ctx.close();
  }
} finally { await browser.close(); }
const failed = results.filter((x) => !x).length;
console.log(`start-twice (${EXPECT}): ${results.length} checks, ${failed} failed.`); process.exit(failed ? 1 : 0);
