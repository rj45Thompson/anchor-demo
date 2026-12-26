// Stills of the front menu upright (390x844, 360x640) and of the end screen reached with ?test=1 (both sideways and upright).
//   node jukebox/tools/rowstills.mjs <checkout-root> <out-prefix>      (env PW, CHROME)
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { join, extname } from "node:path";
const require = createRequire(process.env.PW ? pathToFileURL(join(process.env.PW, "x.js")).href : import.meta.url);
let pw; try { pw = require("playwright-core"); } catch { pw = require("playwright"); }
const ROOT = process.argv[2], OUT = process.argv[3], LIVE = "https://rj45thompson.github.io/anchor-demo/";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".glb": "model/gltf-binary", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav" };
const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
const open = async (viewport, query) => {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.route(LIVE + "**", async (route) => {
    let rel = decodeURIComponent(new URL(route.request().url()).pathname.slice("/anchor-demo/".length)); if (!rel || rel.endsWith("/")) rel += "index.html";
    try { await route.fulfill({ status: 200, body: await readFile(join(ROOT, rel)), contentType: TYPES[extname(rel)] || "application/octet-stream" }); } catch { await route.fulfill({ status: 404, body: "not found" }); }
  });
  const page = await ctx.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(LIVE + "jukebox/" + query);
  await page.waitForFunction(() => window.jukebox?.bundle && window.jukebox.backend, null, { timeout: 90000, polling: 250 });
  return { ctx, page, errors };
};
try {
  for (const [name, vp] of [["390x844", { width: 390, height: 844 }], ["360x640", { width: 360, height: 640 }]]) {
    const { ctx, page, errors } = await open(vp, "?wizard=off");
    await page.waitForTimeout(2500);
    const btn = await page.evaluate(() => [...document.querySelectorAll("#join .modes button")].map((b) => { const r = b.getBoundingClientRect(), cs = getComputedStyle(b); return { t: b.textContent.trim(), h: Math.round(r.height), w: Math.round(r.width), px: cs.fontSize, one: b.scrollWidth <= b.clientWidth + 1 && b.getClientRects().length === 1 && r.height < 70 }; }));
    console.log(`menu ${name}:`, JSON.stringify(btn), "errors", errors.length);
    await page.screenshot({ path: `${OUT}-menu-${name}.png` });
    await ctx.close();
  }
  for (const [name, vp] of process.argv[4] === "menu" ? [] : [["844x390", { width: 844, height: 390 }], ["390x844", { width: 390, height: 844 }]]) {
    const { ctx, page, errors } = await open(vp, "?wizard=off&test=1&hit=0.85&end=1");
    await page.keyboard.press("KeyK");
    await page.waitForFunction(() => { const b = document.getElementById("maction"); return b && !b.disabled; }, null, { timeout: 40000 });
    await page.evaluate(() => document.getElementById("maction").click());
    await page.waitForFunction(() => window.jukebox.running === true, null, { timeout: 60000 });
    await page.waitForFunction(() => window.jukebox.running === false && document.body.dataset.screen === "results", null, { timeout: 60000, polling: 250 });
    await page.waitForTimeout(2500);
    console.log(`end screen ${name}:`, JSON.stringify(await page.evaluate(() => window.jukebox.test.state())), "errors", errors.length, JSON.stringify([...new Set(errors)].slice(0, 4)));
    await page.screenshot({ path: `${OUT}-endscreen-${name}.png` });
    await ctx.close();
  }
} finally { await browser.close(); }
