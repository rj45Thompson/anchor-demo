// The live page, both formats: the built-in demo and one Song Road song played for 12 s each and stopped to the results screen, with no page error.
//   REAL=1 node jukebox/tests/livecheck.browser.mjs     (env PW, CHROME; without REAL it serves this checkout)
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, extname } from "node:path";
const require = createRequire(process.env.PW ? pathToFileURL(join(process.env.PW, "x.js")).href : import.meta.url);
let pw; try { pw = require("playwright-core"); } catch { pw = require("playwright"); }
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const LIVE = "https://rj45thompson.github.io/anchor-demo/";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".glb": "model/gltf-binary", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav" };
let bad = 0;
const ok = (label, good, detail = "") => { if (!good) bad++; console.log(`${good ? "ok  " : "FAIL"} ${label}${detail ? `: ${detail}` : ""}`); };
const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
try {
  for (const [fmt, viewport] of [["844x390", { width: 844, height: 390 }], ["390x844", { width: 390, height: 844 }]]) {
    for (const what of ["demo", "Song Road"]) {
      const ctx = await browser.newContext({ viewport });
      if (process.env.REAL !== "1") await ctx.route(LIVE + "**", async (route) => {
        let rel = decodeURIComponent(new URL(route.request().url()).pathname.slice("/anchor-demo/".length)); if (!rel || rel.endsWith("/")) rel += "index.html";
        try { await route.fulfill({ status: 200, body: await readFile(join(ROOT, rel)), contentType: TYPES[extname(rel)] || "application/octet-stream" }); } catch { await route.fulfill({ status: 404, body: "not found" }); }
      });
      const errors = []; const page = await ctx.newPage();
      page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error" && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text().slice(0, 160)); });
      try {
        await page.goto(LIVE + "jukebox/?wizard=off");
        await page.waitForFunction(() => window.jukebox?.bundle && window.jukebox.backend, null, { timeout: 90000, polling: 250 });
        await page.keyboard.press("KeyK");
        if (what === "demo") {
          await page.waitForFunction(() => !document.getElementById("demo").disabled, null, { timeout: 60000 });
          await page.evaluate(() => document.getElementById("demo").click());
        } else {
          await page.evaluate(() => [...document.getElementById("modes").children].find((b) => /song road/i.test(b.textContent)).click());
          await page.waitForFunction(() => document.querySelectorAll("#roadsongs .songpick").length > 0, null, { timeout: 30000 });
          await page.evaluate(() => document.querySelector("#roadsongs .songpick").click());
          await page.waitForFunction(() => window.jukebox.track && window.jukebox.track.buffer && !document.getElementById("maction").disabled, null, { timeout: 90000, polling: 250 });
          await page.evaluate(() => document.getElementById("maction").click());
        }
        await page.waitForFunction(() => window.jukebox.running === true, null, { timeout: 60000 });
        await page.waitForTimeout(12000);
        const song = await page.evaluate(() => window.jukebox.song && window.jukebox.song.title);
        await page.evaluate(() => document.getElementById("pausebtn").click());
        await page.waitForTimeout(400);
        await page.evaluate(() => document.getElementById("quit2").click());
        await page.waitForFunction(() => window.jukebox.running === false && document.body.dataset.screen === "results", null, { timeout: 15000 });
        ok(`${fmt} ${what} (${song}): played 12 s and stopped to the results`, true);
      } catch (e) { ok(`${fmt} ${what}: reached the results`, false, e.message.split("\n")[0]); }
      ok(`${fmt} ${what}: no page errors`, errors.length === 0, errors[0] || "");
      await ctx.close();
    }
  }
} finally { await browser.close(); }
console.log(`livecheck: ${bad ? bad + " failed" : "all ok"}.`); process.exit(bad ? 1 : 0);
