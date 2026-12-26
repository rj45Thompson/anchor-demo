// What a phone sees getting in: the arcade's play page for Juke Box (Android user agent), a still at 0.4 / 0.8 / 1.2 / 2 / 3.5 / 6 s after the page starts, then ONE
// tap on JOIN THE BAND 2 s after load: time from the tap until the song runs, and until the first note's time on the song clock. Both formats.
//   node jukebox/tools/phoneentry.mjs <checkout-root> <out-prefix>      (env PW, CHROME; browser turn)
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { join, extname } from "node:path";
const require = createRequire(process.env.PW ? pathToFileURL(join(process.env.PW, "x.js")).href : import.meta.url);
let pw; try { pw = require("playwright-core"); } catch { pw = require("playwright"); }
const ROOT = process.argv[2], OUT = process.argv[3], LIVE = "https://rj45thompson.github.io/anchor-demo/";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".glb": "model/gltf-binary", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };
const UA = "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
try {
  for (const [fmt, vp] of [["390x780", { width: 390, height: 780 }], ["844x390", { width: 844, height: 390 }]]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA });
    await ctx.route(LIVE + "**", async (route) => {
      let rel = decodeURIComponent(new URL(route.request().url()).pathname.slice("/anchor-demo/".length)); if (!rel || rel.endsWith("/")) rel += "index.html";
      try { await route.fulfill({ status: 200, body: await readFile(join(ROOT, rel)), contentType: TYPES[extname(rel)] || "application/octet-stream" }); } catch { await route.fulfill({ status: 404, body: "not found" }); }
    });
    const page = await ctx.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(e.message.slice(0, 140)));
    const t0 = Date.now(); const since = () => Date.now() - t0;
    await page.goto(LIVE + "arcade/play.html?g=jukebox", { waitUntil: "commit" });
    let tapAt = null, ran = null, note = null, tapped = false;
    for (const at of [400, 800, 1200, 2000, 3500, 6000]) {
      while (since() < at) await page.waitForTimeout(25);
      if (at === 2000 && !tapped) {   // the tap, 2 s after load: on JOIN THE BAND inside the game frame, as a finger would
        tapped = true;
        const frame = page.frames().find((f) => /jukebox/.test(f.url()) && f !== page.mainFrame());
        const btn = frame && await frame.$("#modes button");
        if (btn) { tapAt = since(); await btn.tap().catch(async () => { await btn.click(); }); } else console.log(`${fmt}: no Juke Box frame or mode button at 2 s`);
      }
      await page.screenshot({ path: `${OUT}-${fmt}-t${at}.png` }).catch(() => {});
    }
    const frame = page.frames().find((f) => /jukebox/.test(f.url()) && f !== page.mainFrame());
    if (frame && tapAt !== null) {
      try {
        await frame.waitForFunction(() => window.jukebox && window.jukebox.running === true, null, { timeout: 60000, polling: 50 }); ran = since();
        await frame.waitForFunction(() => window.jukebox.audio && window.jukebox.gems && window.jukebox.gems.length && window.jukebox.audio.now() >= window.jukebox.gems[0].t, null, { timeout: 30000, polling: 50 }); note = since();
      } catch (e) { console.log(`${fmt}: ${e.message.split("\n")[0]}`); }
    }
    console.log(`${fmt}: tap at ${tapAt} ms, song running at ${ran} ms (${ran && tapAt ? ran - tapAt : "?"} ms after the tap), first note at ${note} ms (${note && tapAt ? note - tapAt : "?"} ms after the tap), page errors ${errors.length} ${JSON.stringify(errors.slice(0, 2))}`);
    await page.screenshot({ path: `${OUT}-${fmt}-playing.png` }).catch(() => {});
    await ctx.close();
  }
} finally { await browser.close(); }
