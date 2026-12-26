// While a song is on (playing or paused) the arcade's Close must never be on screen, not even for a moment: five windows of 5 s, the bar's
// visibility read every 25 ms (the arcade page puts it back to its own style every 700 ms). ROOT=another checkout to try the old build.
//   node jukebox/tests/closeaway.browser.mjs      (env PW, CHROME as couch.browser.mjs; ROOT)
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, extname } from "node:path";
const require = createRequire(process.env.PW ? pathToFileURL(join(process.env.PW, "x.js")).href : import.meta.url);
let pw; try { pw = require("playwright-core"); } catch { pw = require("playwright"); }
const ROOT = process.env.ROOT || join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const LIVE = "https://rj45thompson.github.io/anchor-demo/";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".glb": "model/gltf-binary", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
let bad = 0;
const ok = (label, good, detail = "") => { if (!good) bad++; console.log(`${good ? "ok  " : "FAIL"} ${label}${detail ? `: ${detail}` : ""}`); };
const barShown = (page) => page.evaluate(() => getComputedStyle(document.getElementById("arcBar")).visibility !== "hidden");
const barBack = (page, ms) => page.waitForFunction(() => getComputedStyle(document.getElementById("arcBar")).visibility !== "hidden", null, { timeout: ms, polling: 25 }).then(() => true, () => false);
async function openGame(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(() => Object.defineProperty(navigator, "webdriver", { get: () => false }));
  if (process.env.REAL !== "1") await ctx.route(LIVE + "**", async (route) => {   // REAL=1: the live site as served
    let rel = decodeURIComponent(new URL(route.request().url()).pathname.slice("/anchor-demo/".length)); if (!rel || rel.endsWith("/")) rel += "index.html";
    try { await route.fulfill({ status: 200, body: await readFile(join(ROOT, rel)), contentType: TYPES[extname(rel)] || "application/octet-stream" }); } catch { await route.fulfill({ status: 404, body: "not found" }); }
  });
  const page = await ctx.newPage();
  await page.goto(LIVE + "arcade/?at=jukebox", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__arcade && window.__arcade.near === "jukebox", null, { timeout: 60000, polling: 250 });
  const enter = page.getByRole("button", { name: /enter the arcade/i });
  if (await enter.isVisible().catch(() => false)) { await enter.click(); await page.waitForTimeout(500); }
  await page.click("#hubAct");
  const frame = await (await page.waitForSelector("#arcGame iframe", { timeout: 15000 })).contentFrame();
  await frame.waitForFunction(() => window.jukebox && window.jukebox.bundle && window.jukebox.backend, null, { timeout: 90000, polling: 250 });
  await frame.evaluate(() => { const w = document.getElementById("wizard"); if (w) w.hidden = true; });
  await frame.waitForFunction(() => window.jukebox.bandDone === true || window.jukebox.stage === null, null, { timeout: 60000, polling: 250 }).catch(() => {});
  return { ctx, page, frame };
}
try {
  // A. a song: the bar is never on screen, playing or paused; then Stop and the results bring it back within 0.5 s
  {
    const { ctx, page, frame } = await openGame(browser);
    await frame.evaluate(() => { window.jukebox.known.add(99); window.jukebox.roles.set(99, "guitar"); });
    await frame.waitForFunction(() => { const b = document.getElementById("maction"); return b && !b.disabled; }, null, { timeout: 30000 });
    await frame.evaluate(() => document.getElementById("maction").click());
    await frame.waitForFunction(() => window.jukebox.running === true, null, { timeout: 40000 });
    const sample = (ms) => page.evaluate(async (ms) => {
      const end = performance.now() + ms; let seen = 0, n = 0, longest = 0, run = 0;
      while (performance.now() < end) { const v = getComputedStyle(document.getElementById("arcBar")).visibility !== "hidden"; n++; if (v) { seen++; run++; longest = Math.max(longest, run); } else run = 0; await new Promise((r) => setTimeout(r, 25)); }
      return { n, seen, longest };
    }, ms);
    for (const mode of ["playing", "paused"]) {
      if (mode === "paused") { await frame.evaluate(() => document.getElementById("pausebtn").click()); await frame.waitForFunction(() => window.jukebox.paused === true, null, { timeout: 5000 }); }
      for (let i = 1; i <= 5; i++) { const r = await sample(3000); ok(`${mode} window ${i}/5: arcade Close visible in ${r.seen} of ${r.n} samples`, r.seen === 0, `${r.longest * 25} ms at most in a row`); }
    }
    await frame.evaluate(() => { document.getElementById("quit2")?.click(); });
    await frame.waitForFunction(() => window.jukebox.running === false, null, { timeout: 10000 }).catch(() => {});
    ok("after Stop (the results) the bar is visible again within 0.5 s", await barBack(page, 500));
    await ctx.close();
  }
  // B. the frame goes away while the credits (and once Duet) are open: the guard rule is gone from the arcade page and the bar is visible
  for (const kind of process.env.OLD ? [] : ["credits", "duet"]) {
    const { ctx, page, frame } = await openGame(browser);
    if (kind === "credits") await frame.evaluate(() => { document.body.classList.add("optsopen"); document.querySelector("details.credits").open = true; });
    else await frame.evaluate(() => { window.jukebox.duetOpen = true; });
    await page.waitForFunction(() => { const s = document.getElementById("jbExitGuard"); return s && !s.disabled; }, null, { timeout: 3000, polling: 25 }).catch(() => {});
    ok(`${kind} open: the guard is on and the bar is away`, !(await barShown(page)));
    await frame.evaluate(() => { location.href = "about:blank"; }).catch(() => {});      // the frame is sent to another page
    await page.waitForTimeout(600);
    ok(`${kind} open, frame sent elsewhere: #jbExitGuard is gone from the arcade page`, await page.evaluate(() => !document.getElementById("jbExitGuard")));
    ok(`${kind} open, frame sent elsewhere: the bar is visible`, await barShown(page));
    await ctx.close();
  }
} finally { await browser.close(); }
console.log(`closeaway: ${bad ? bad + " failed" : "all ok"}.`); process.exit(bad ? 1 : 0);
