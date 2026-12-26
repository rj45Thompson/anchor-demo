// The drummer's grip, every frame of a song: distance from the stick's grip point to the middle of the closed fist, both hands. Wanted: under 2 cm (0.024 highway units) always.
//   node jukebox/tools/gripcheck.mjs <checkout-root> [seconds=45]      (env PW, CHROME; gpu turn)
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { join, extname } from "node:path";
const require = createRequire(process.env.PW ? pathToFileURL(join(process.env.PW, "x.js")).href : import.meta.url);
let pw; try { pw = require("playwright-core"); } catch { pw = require("playwright"); }
const ROOT = process.argv[2], SECS = Number(process.argv[3] || 45), LIVE = "https://rj45thompson.github.io/anchor-demo/";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".glb": "model/gltf-binary", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav" };
const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
try {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  await ctx.route(LIVE + "**", async (route) => {
    let rel = decodeURIComponent(new URL(route.request().url()).pathname.slice("/anchor-demo/".length)); if (!rel || rel.endsWith("/")) rel += "index.html";
    try { await route.fulfill({ status: 200, body: await readFile(join(ROOT, rel)), contentType: TYPES[extname(rel)] || "application/octet-stream" }); } catch { await route.fulfill({ status: 404, body: "not found" }); }
  });
  const page = await ctx.newPage();
  await page.goto(LIVE + "jukebox/?wizard=off&stage=keep");
  await page.waitForFunction(() => window.jukebox?.bundle && window.jukebox.backend && window.jukebox.stage, null, { timeout: 120000, polling: 250 });
  await page.keyboard.press("KeyK"); await page.waitForFunction(() => !document.getElementById("demo").disabled, null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById("demo").click());
  await page.waitForFunction(() => window.jukebox.running === true, null, { timeout: 60000 });
  await page.evaluate(() => { window.__g = { n: 0, max: [0, 0], sum: [0, 0], over: [0, 0] }; const tick = () => { const s = window.jukebox.stage; if (s && s.drummerGrip && window.jukebox.running) { const g = s.drummerGrip(); const q = window.__g; q.n++; g.forEach((d, i) => { q.max[i] = Math.max(q.max[i], d); q.sum[i] += d; if (d > 0.024) q.over[i]++; }); } requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  await page.waitForTimeout(SECS * 1000);
  const g = await page.evaluate(() => window.__g);
  console.log(`grip gap over ${g.n} frames, left/right: max ${g.max.map((v) => (v * 84).toFixed(2) + " cm")} (1 unit = 84 cm), mean ${g.sum.map((v) => (v / g.n * 84).toFixed(2) + " cm")}, frames over 2 cm: ${g.over}`);
  console.log(g.n > 500 && Math.max(...g.over) === 0 ? "grip ok: under 2 cm on every frame" : "grip FAIL");
} finally { await browser.close(); }
