// What a phone shows after one tap on Band party and on Song Road (upright 390x844 and 360x640, sideways 844x390).   node jukebox/tools/modecards.mjs <root> <out-prefix>   (env PW, CHROME)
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
  for (const [fmt, vp] of [["390x844", { width: 390, height: 844 }], ["360x640", { width: 360, height: 640 }], ["844x390", { width: 844, height: 390 }]]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA });
    await ctx.route(LIVE + "**", async (route) => {
      let rel = decodeURIComponent(new URL(route.request().url()).pathname.slice("/anchor-demo/".length)); if (!rel || rel.endsWith("/")) rel += "index.html";
      try { await route.fulfill({ status: 200, body: await readFile(join(ROOT, rel)), contentType: TYPES[extname(rel)] || "application/octet-stream" }); } catch { await route.fulfill({ status: 404, body: "not found" }); }
    });
    const page = await ctx.newPage(); await page.goto(LIVE + "jukebox/?wizard=off");
    await page.waitForFunction(() => window.jukebox?.bundle && window.jukebox.backend && window.jukebox.stage, null, { timeout: 90000, polling: 250 }); await page.waitForTimeout(1500);
    for (const mode of ["Band party", "Song Road"]) {
      await page.evaluate((m) => { document.body.classList.remove("optsopen"); [...document.querySelectorAll("#modes button")].find((b) => b.textContent === m).click(); }, mode).catch(() => {});
      await page.waitForTimeout(1200);
      const hit = await page.evaluate(() => { const c = document.getElementById("infocard").getBoundingClientRect(), m = document.getElementById("modes").getBoundingClientRect(); return { card: [Math.round(c.left), Math.round(c.top), Math.round(c.right), Math.round(c.bottom)], modes: [Math.round(m.left), Math.round(m.top), Math.round(m.right), Math.round(m.bottom)], cardText: document.getElementById("infocard").innerText.trim().slice(0, 60) }; });
      console.log(`${fmt} ${mode}: ${JSON.stringify(hit)}`);
      await page.screenshot({ path: `${OUT}-${mode.replace(" ", "")}-${fmt}.png` });
    }
    await ctx.close();
  }
} finally { await browser.close(); }
