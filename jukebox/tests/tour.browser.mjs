// A first-time player's tour, for the polish loop to LOOK at: every screen of a two-player game on a 1280x720 TV
// (two phones on the real relay), then the menu and a song on a landscape phone by itself. Writes numbered
// screenshots to <dir> and fails only on a page error; judging the pictures is the reader's job.
//   node jukebox/tests/tour.browser.mjs <screenshot-dir>      (env PW, CHROME as couch.browser.mjs)
import { PHONEPAD_RELAY } from "../../gameui/relay-url.js";
import { createRequire } from "node:module";
import { readFile, mkdir } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, extname } from "node:path";
const RELAY_HOST_RE = new URL(PHONEPAD_RELAY).hostname.replace(/\./g, "\\.");

const require = createRequire(process.env.PW ? pathToFileURL(join(process.env.PW, "x.js")).href : import.meta.url);
let pw;
try { pw = require("playwright-core"); } catch { pw = require("playwright"); }
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const LIVE = "https://rj45thompson.github.io/anchor-demo/", OUT = process.argv[2];
if (!OUT) throw new Error("usage: tour.browser.mjs <screenshot-dir>");
await mkdir(OUT, { recursive: true });
const T = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".glb": "model/gltf-binary", ".webp": "image/webp", ".ogg": "audio/ogg", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".png": "image/png", ".jpg": "image/jpeg" };
const errors = [], taken = [];
const b = await pw.chromium.launch({ executablePath: process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
async function open(options, query = "") {
  const ctx = await b.newContext(options);
  await ctx.addInitScript(() => Object.defineProperty(navigator, "webdriver", { get: () => false }));
  await ctx.route(LIVE + "**", async (r) => {
    let rel = decodeURIComponent(new URL(r.request().url()).pathname.slice(13)); if (!rel || rel.endsWith("/")) rel += "index.html";
    try { await r.fulfill({ body: await readFile(join(ROOT, rel)), contentType: T[extname(rel)] || "application/octet-stream" }); } catch { await r.fulfill({ status: 404 }); }
  });
  const g = await ctx.newPage();
  g.on("pageerror", (e) => errors.push(e.message));
  await g.goto(LIVE + "jukebox/" + query);
  return { ctx, g, shot: async (n) => { await g.screenshot({ path: join(OUT, n + ".png") }); taken.push(n); } };
}
try {
  const tv = await open({ viewport: { width: 1280, height: 720 } }), g = tv.g;
  await g.waitForTimeout(900); await tv.shot("00-tv-loading");
  await g.waitForFunction(() => window.jukebox?.pads?.code && window.jukebox.bundle && window.jukebox.stage, null, { timeout: 90000 });
  await g.waitForTimeout(800); await tv.shot("01-tv-who");
  await g.locator("#wizard button", { hasText: "Two of us" }).click();
  await g.waitForTimeout(900); await tv.shot("02-tv-waiting");
  const url = await g.evaluate(() => window.jukebox.pads.join);
  const pads = [];
  for (let i = 0; i < 2; i++) {
    const c = await b.newContext({ viewport: { width: 915, height: 412 }, isMobile: true, hasTouch: true });
    // the phone guitar from this checkout (the room's socket is the real relay)
    await c.route(new RegExp(RELAY_HOST_RE + String.raw`\/(guitar(\.html|\.js|\.css)?|skin-[a-z]+\.webp)(\?|#|$)`), async (r) => {
      const n = new URL(r.request().url()).pathname.slice(1), f = n === "guitar" ? "guitar.html" : n;
      await r.fulfill({ body: await readFile(join(ROOT, "jukebox", "phone", f)), contentType: T[extname(f)] || "application/octet-stream" });
    });
    const p = await c.newPage();
    p.on("pageerror", (e) => errors.push(`phone pad: ${e.message}`));
    await p.goto(url);
    pads.push(p);
  }
  await g.waitForTimeout(3500); await tv.shot("03-tv-both-in");
  await g.locator("#wizard button.go").click(); await g.waitForTimeout(900); await tv.shot("04-tv-picture");
  await g.locator("#wizard button", { hasText: "On this screen" }).click();
  await g.waitForFunction(() => window.jukebox.running, null, { timeout: 40000 });
  await g.waitForTimeout(1600); await tv.shot("05-tv-countin");
  await g.waitForTimeout(7500); await tv.shot("06-tv-midsong");
  await pads[0].screenshot({ path: join(OUT, "13-phone-guitar.png") }); taken.push("13-phone-guitar");
  await g.keyboard.press("Escape"); await g.waitForTimeout(700); await tv.shot("07-tv-pause");
  await g.locator("#quit2").click(); await g.waitForTimeout(2600); await tv.shot("08-tv-results");
  await g.locator("#back").click(); await g.waitForTimeout(900); await tv.shot("09-tv-menu");
  await tv.ctx.close();
  const ph = await open({ viewport: { width: 915, height: 412 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await ph.g.waitForFunction(() => window.jukebox?.bundle && window.jukebox.backend, null, { timeout: 90000 });
  await ph.g.waitForTimeout(3500); await ph.shot("10-phone-who");
  await ph.g.locator("#wizard button", { hasText: "Skip to the menu" }).click();
  await ph.g.waitForTimeout(900); await ph.shot("11-phone-menu");
  await ph.g.evaluate(() => document.getElementById("maction").click());
  await ph.g.waitForFunction(() => window.jukebox.running, null, { timeout: 40000 });
  await ph.g.waitForTimeout(8000); await ph.shot("12-phone-midsong");
  await ph.g.evaluate(() => { const b = document.getElementById("quit"); b.click(); if (window.jukebox.running) b.click(); });
  await ph.g.waitForTimeout(2600); await ph.shot("14-phone-results");
} finally { await b.close(); }
console.log(`tour: ${taken.length} screens in ${OUT}; page errors: ${errors.length ? errors.join(" | ") : "none"}`);
process.exit(errors.length ? 1 : 0);
