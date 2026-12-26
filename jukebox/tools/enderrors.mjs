// Page errors around the end screen: a song played out to its results, on the live site (?short=1: it ends at 28 s by itself) and on this checkout
// with ?test=1&end=1. Prints every distinct error message with a count and the song time it came at.   node jukebox/tools/enderrors.mjs   (env PW, CHROME)
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, extname } from "node:path";
const require = createRequire(process.env.PW ? pathToFileURL(join(process.env.PW, "x.js")).href : import.meta.url);
let pw; try { pw = require("playwright-core"); } catch { pw = require("playwright"); }
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const LIVE = "https://rj45thompson.github.io/anchor-demo/";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".glb": "model/gltf-binary", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav" };
const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
async function run(label, serveDisk, query, drive) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  if (serveDisk) await ctx.route(LIVE + "**", async (route) => {
    let rel = decodeURIComponent(new URL(route.request().url()).pathname.slice("/anchor-demo/".length)); if (!rel || rel.endsWith("/")) rel += "index.html";
    try { await route.fulfill({ status: 200, body: await readFile(join(ROOT, rel)), contentType: TYPES[extname(rel)] || "application/octet-stream" }); } catch { await route.fulfill({ status: 404, body: "not found" }); }
  });
  const page = await ctx.newPage(); const errs = new Map(); let phase = "load";
  page.on("pageerror", (e) => { const k = `[${phase}] ${e.message.slice(0, 200)}${e.stack ? " @ " + (e.stack.split("\n")[1] || "").trim().slice(0, 120) : ""}`; errs.set(k, (errs.get(k) || 0) + 1); });
  await page.goto(LIVE + "jukebox/" + query);
  await page.waitForFunction(() => window.jukebox?.bundle && window.jukebox.backend, null, { timeout: 90000, polling: 250 });
  phase = "menu"; await drive(page, (p) => { phase = p; });
  console.log(`--- ${label}: ${[...errs.values()].reduce((a, b) => a + b, 0)} page errors`);
  for (const [k, n] of errs) console.log(`  ${n}x ${k}`);
  await ctx.close();
}
const startSolo = async (page, setPhase) => {
  await page.keyboard.press("KeyK");
  await page.waitForFunction(() => { const b = document.getElementById("maction"); return b && !b.disabled; }, null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById("maction").click());
  setPhase("play"); await page.waitForFunction(() => window.jukebox.running === true, null, { timeout: 60000 });
  await page.waitForFunction(() => window.jukebox.running === false && document.body.dataset.screen === "results", null, { timeout: 120000, polling: 250 });
  setPhase("results"); await page.waitForTimeout(3000);
};
try {
  await run("LIVE site, ?short=1 (a real run to its own end, no jump)", false, "?wizard=off&short=1", async (p, set) => { await p.waitForFunction(() => window.jukebox.running === true, null, { timeout: 90000 }); set("play"); await p.waitForFunction(() => window.jukebox.running === false && document.body.dataset.screen === "results", null, { timeout: 120000, polling: 250 }); set("results"); await p.waitForTimeout(3000); });
  await run("this checkout, ?test=1&end=1 (jump to 10 s before the end)", true, "?wizard=off&test=1&hit=0.85&end=1", startSolo);
  await run("this checkout, plain ?short=1 (no test mode)", true, "?wizard=off&short=1", async (p, set) => { await p.waitForFunction(() => window.jukebox.running === true, null, { timeout: 90000 }); set("play"); await p.waitForFunction(() => window.jukebox.running === false && document.body.dataset.screen === "results", null, { timeout: 120000, polling: 250 }); set("results"); await p.waitForTimeout(3000); });
} finally { await browser.close(); }
