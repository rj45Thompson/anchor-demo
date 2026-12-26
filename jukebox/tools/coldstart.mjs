// A cold first visit on a slow network (cache off, 1.6 Mbit/s, 150 ms round trip), Android phone: stills at 0.2 / 0.4 / 0.7 / 1 / 1.5 / 3 s after the page request, both formats,
// plus the menu at rest (390x844 and 740x360).   node jukebox/tools/coldstart.mjs <checkout-root> <out-prefix>      (env PW, CHROME)
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { join, extname } from "node:path";
const require = createRequire(process.env.PW ? pathToFileURL(join(process.env.PW, "x.js")).href : import.meta.url);
let pw; try { pw = require("playwright-core"); } catch { pw = require("playwright"); }
const ROOT = process.argv[2], OUT = process.argv[3], LIVE = "https://rj45thompson.github.io/anchor-demo/";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".glb": "model/gltf-binary", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav", ".woff2": "font/woff2" };
const UA = "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist"] });
try {
  for (const [fmt, vp] of [["390x780", { width: 390, height: 780 }], ["844x390", { width: 844, height: 390 }]]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA });
    await ctx.route(LIVE + "**", async (route) => {
      let rel = decodeURIComponent(new URL(route.request().url()).pathname.slice("/anchor-demo/".length)); if (!rel || rel.endsWith("/")) rel += "index.html";
      await new Promise((r) => setTimeout(r, 150));   // the round trip
      try { await route.fulfill({ status: 200, body: await readFile(join(ROOT, rel)), contentType: TYPES[extname(rel)] || "application/octet-stream" }); } catch { await route.fulfill({ status: 404, body: "not found" }); }
    });
    const page = await ctx.newPage(); const t0 = Date.now();
    await page.goto(LIVE + "jukebox/", { waitUntil: "commit" });
    for (const at of [200, 400, 700, 1000, 1500, 3000]) {
      while (Date.now() - t0 < at) await page.waitForTimeout(20);
      const bg = await page.evaluate(() => { const c = getComputedStyle(document.documentElement); return c.backgroundImage.slice(0, 20) + " | picture shown: " + (!!document.querySelector("#pic img") && !document.getElementById("pic").hidden); }).catch(() => "(page not ready)");
      await page.screenshot({ path: `${OUT}-${fmt}-${at}ms.png` }).catch(() => {});
      console.log(`${fmt} ${at} ms: html background ${bg}`);
    }
    await ctx.close();
  }
  for (const [fmt, vp] of [["390x844", { width: 390, height: 844 }], ["740x360", { width: 740, height: 360 }]]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA });
    await ctx.route(LIVE + "**", async (route) => {
      let rel = decodeURIComponent(new URL(route.request().url()).pathname.slice("/anchor-demo/".length)); if (!rel || rel.endsWith("/")) rel += "index.html";
      try { await route.fulfill({ status: 200, body: await readFile(join(ROOT, rel)), contentType: TYPES[extname(rel)] || "application/octet-stream" }); } catch { await route.fulfill({ status: 404, body: "not found" }); }
    });
    const page = await ctx.newPage(); await page.goto(LIVE + "jukebox/?wizard=off");
    await page.waitForFunction(() => window.jukebox?.bundle && window.jukebox.backend, null, { timeout: 90000, polling: 250 }); await page.waitForTimeout(3000);
    await page.screenshot({ path: `${OUT}-menu-${fmt}.png` }); await ctx.close();
  }
} finally { await browser.close(); }
