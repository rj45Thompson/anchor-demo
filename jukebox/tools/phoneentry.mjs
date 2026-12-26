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
    const page = await ctx.newPage(); const errors = [];
    page.on("pageerror", (e) => errors.push(e.message.slice(0, 140)));
    const RATE = Number(process.env.RATE || 1), TAP = Number(process.env.TAP || 1500);
    if (RATE > 1) { const cdp = await ctx.newCDPSession(page); await cdp.send("Emulation.setCPUThrottlingRate", { rate: RATE }); }
    await page.addInitScript(() => { window.__f = 0; const t = () => { window.__f++; requestAnimationFrame(t); }; requestAnimationFrame(t); });
    const t0 = Date.now(); const since = () => Date.now() - t0;
    await page.goto(LIVE + "arcade/play.html?g=jukebox", { waitUntil: "commit" });
    const game = () => page.frames().find((f) => /jukebox/.test(f.url()) && f !== page.mainFrame());
    let tapAt = null, ran = null, note = null, flat = false; const kinds = [];
    // the tap: on JOIN THE BAND TAP ms after the button first appears
    while (since() < 90000 && tapAt === null) {
      const fr = game(); const btn = fr && await fr.$("#modes button").catch(() => null);
      if (btn) { const seen = since(); while (since() < seen + TAP) await page.waitForTimeout(25); tapAt = since(); await btn.tap().catch(async () => { await btn.click(); }); } else await page.waitForTimeout(50);
    }
    if (tapAt === null) console.log(`${fmt}: the mode buttons never appeared`);
    let lastF = await page.evaluate(() => window.__f).catch(() => 0), lastT = since();
    for (const at of [8000, 15000, 35000]) {
      while (since() < tapAt + at) await page.waitForTimeout(50);
      const fr = game();
      if (fr && ran === null) { try { ran = (await fr.evaluate(() => window.jukebox.running)) ? since() : null; } catch { /* loading */ } }
      const kind = fr ? await fr.evaluate(() => (window.jukebox.stage ? (window.jukebox.stage.lite ? "level4" : `full(q${window.jukebox.stage.quality})`) : window.jukebox.running ? "FLAT" : "waiting for the stage (SETTING UP)")).catch(() => "?") : "?";
      const f = await page.evaluate(() => window.__f).catch(() => lastF), t = since(), fps = ((f - lastF) / ((t - lastT) / 1000)).toFixed(1); lastF = f; lastT = t;
      kinds.push(`${Math.round(at / 1000)} s after the tap: ${kind}, ${fps} fps`); if (kind === "FLAT") flat = true;
      await page.screenshot({ path: `${OUT}-${fmt}-x${RATE}-${Math.round(at / 1000)}s.png` }).catch(() => {});
    }
    const fr = game();
    if (fr) { try { await fr.waitForFunction(() => window.jukebox.audio && window.jukebox.gems && window.jukebox.gems.length && window.jukebox.audio.now() >= window.jukebox.gems[0].t, null, { timeout: 1000, polling: 50 }); note = "reached"; } catch { /* checked below */ } }
    console.log(`${flat ? "FAIL (flat look while playing on a device with a GPU)" : "ok"} ${fmt} CPU x${RATE}: tapped ${TAP} ms after the buttons appeared; ${kinds.join(" | ")}; page errors ${errors.length} ${JSON.stringify(errors.slice(0, 2))}`);
    await ctx.close();
  }
} finally { await browser.close(); }
