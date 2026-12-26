// Why does the sideways stage look soft? For phone screens of 2x and 3x: the size the 3D canvas is drawn at against the screen's pixels, the stage quality step
// (0 full, 1 full, 2 = 0.66, 3 = 0.45), the render size of bloom, and a still. Real card: run on the gpu turn.
//   node jukebox/tools/sharp.mjs <out-prefix>      (env PW, CHROME, ROOT = checkout to serve, REAL=1 = the live site)
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, extname } from "node:path";
const require = createRequire(process.env.PW ? pathToFileURL(join(process.env.PW, "x.js")).href : import.meta.url);
let pw; try { pw = require("playwright-core"); } catch { pw = require("playwright"); }
const ROOT = process.env.ROOT || join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const LIVE = "https://rj45thompson.github.io/anchor-demo/", OUT = process.argv[2] || "sharp";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".glb": "model/gltf-binary", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav" };
const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
try {
  for (const dsf of (process.env.DSF || "1,2,3").split(",").map(Number)) {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: dsf, isMobile: true, hasTouch: true });
    if (process.env.REAL !== "1") await ctx.route(LIVE + "**", async (route) => {
      let rel = decodeURIComponent(new URL(route.request().url()).pathname.slice("/anchor-demo/".length)); if (!rel || rel.endsWith("/")) rel += "index.html";
      try { await route.fulfill({ status: 200, body: await readFile(join(ROOT, rel)), contentType: TYPES[extname(rel)] || "application/octet-stream" }); } catch { await route.fulfill({ status: 404, body: "not found" }); }
    });
    const page = await ctx.newPage();
    await page.goto(LIVE + "jukebox/?wizard=off&stage=keep");
    await page.waitForFunction(() => window.jukebox?.bundle && window.jukebox.backend && window.jukebox.bandDone, null, { timeout: 120000, polling: 250 });
    await page.keyboard.press("KeyK"); await page.waitForFunction(() => !document.getElementById("demo").disabled, null, { timeout: 60000 });
    await page.evaluate(() => document.getElementById("demo").click());
    await page.waitForFunction(() => window.jukebox.running === true, null, { timeout: 60000 });
    await page.waitForTimeout(9000);
    const info = await page.evaluate(() => { const b = document.getElementById("band"), s = document.getElementById("stage"); return { dpr: devicePixelRatio, css: [innerWidth, innerHeight], band: b ? [b.width, b.height] : null, flat: s ? [s.width, s.height] : null, quality: window.jukebox.stage?.quality, tooSlow: window.jukebox.stage?.tooSlow, backend: window.jukebox.backend?.name }; });
    console.log(`dsf ${dsf}:`, JSON.stringify(info));
    await page.screenshot({ path: `${OUT}-dsf${dsf}.png` });
    await ctx.close();
  }
} finally { await browser.close(); }
