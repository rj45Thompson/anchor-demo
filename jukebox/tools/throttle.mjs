// A slow phone, emulated: CPU slowed 4x / 6x (CDP Emulation.setCPUThrottlingRate). Loads the game, plays the demo for 25 s and prints once a second the stage's quality level
// and the frames per second of the last second; at the end the fps over the last 10 s. Also a still at the end. Wanted: 30 fps or better at the lowest level.
//   node jukebox/tools/throttle.mjs <checkout-root> <out-prefix> [rates=4,6] [fmt=844x390|390x844]    (env PW, CHROME; gpu/browser turn)
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { join, extname } from "node:path";
const require = createRequire(process.env.PW ? pathToFileURL(join(process.env.PW, "x.js")).href : import.meta.url);
let pw; try { pw = require("playwright-core"); } catch { pw = require("playwright"); }
const ROOT = process.argv[2], OUT = process.argv[3], RATES = (process.argv[4] || "4,6").split(",").map(Number), FMT = process.argv[5] || "844x390", LIVE = "https://rj45thompson.github.io/anchor-demo/";
const [W, H] = FMT.split("x").map(Number);
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".glb": "model/gltf-binary", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav" };
const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
try {
  for (const rate of RATES) {
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route(LIVE + "**", async (route) => {
      let rel = decodeURIComponent(new URL(route.request().url()).pathname.slice("/anchor-demo/".length)); if (!rel || rel.endsWith("/")) rel += "index.html";
      try { await route.fulfill({ status: 200, body: await readFile(join(ROOT, rel)), contentType: TYPES[extname(rel)] || "application/octet-stream" }); } catch { await route.fulfill({ status: 404, body: "not found" }); }
    });
    const page = await ctx.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(e.message.slice(0, 120)));
    const cdp = await ctx.newCDPSession(page); await cdp.send("Emulation.setCPUThrottlingRate", { rate });
    await page.addInitScript(() => { window.__f = 0; const t = () => { window.__f++; requestAnimationFrame(t); }; requestAnimationFrame(t); });
    const t0 = Date.now();
    await page.goto(LIVE + "jukebox/?wizard=off" + (process.env.QUERY || ""));
    await page.waitForFunction(() => window.jukebox?.bundle && window.jukebox.backend, null, { timeout: 150000, polling: 250 });
    const stageAt = await page.waitForFunction(() => !!window.jukebox.stage, null, { timeout: 150000, polling: 250 }).then(() => Date.now() - t0, () => null);
    await page.keyboard.press("KeyK").catch(() => {});
    await page.waitForFunction(() => { const b = document.getElementById("demo"); return b && !b.disabled; }, null, { timeout: 60000 }).catch(() => {});
    const tapAt = Date.now();
    await page.evaluate(() => document.getElementById("demo").click());
    await page.waitForFunction(() => window.jukebox.running === true, null, { timeout: 120000 }).catch(() => {});
    const firstNote = await page.waitForFunction(() => window.jukebox.audio && window.jukebox.gems && window.jukebox.gems.length && window.jukebox.audio.now() >= window.jukebox.gems[0].t, null, { timeout: 120000, polling: 50 }).then(() => Date.now() - tapAt, () => null);
    const log = []; let last = await page.evaluate(() => window.__f);
    for (let i = 0; i < 25; i++) { await page.waitForTimeout(1000); const f = await page.evaluate(() => window.__f); const q = await page.evaluate(() => window.jukebox.stage ? window.jukebox.stage.quality : "flat"); log.push([q, f - last]); last = f; }
    const tail = log.slice(-10), fps = tail.reduce((a, [, n]) => a + n, 0) / tail.length;
    console.log(`CPU x${rate} ${FMT}: stage built at ${stageAt} ms; first note ${firstNote} ms after the demo tap; per second [quality, fps]: ${JSON.stringify(log)}; last 10 s ${fps.toFixed(1)} fps, quality ${tail[tail.length - 1][0]}, errors ${errors.length}`);
    await page.screenshot({ path: `${OUT}-x${rate}-${FMT}.png` }).catch(() => {});
    await ctx.close();
  }
} finally { await browser.close(); }
