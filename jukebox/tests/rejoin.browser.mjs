// Couch reliability: a phone that drops out mid-song gets back into the same song as the same player, without anyone
// touching the TV. Three ways it happens on a couch: the page reloads, the screen locks and unlocks, and the tab is
// closed and the QR scanned again. Two phones on the real relay (the guitar page served from this checkout).
//   node jukebox/tests/rejoin.browser.mjs        (env PW, CHROME as couch.browser.mjs; REAL=1 for the live site + live page)
import { PHONEPAD_RELAY } from "../../gameui/relay-url.js";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, extname } from "node:path";
const RELAY_HOST_RE = new URL(PHONEPAD_RELAY).hostname.replace(/\./g, "\\.");

const require = createRequire(process.env.PW ? pathToFileURL(join(process.env.PW, "x.js")).href : import.meta.url);
let pw;
try { pw = require("playwright-core"); } catch { pw = require("playwright"); }
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const LIVE = "https://rj45thompson.github.io/anchor-demo/";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".glb": "model/gltf-binary",
  ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav" };
const results = [];
const check = (label, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "ok  " : "FAIL"} ${label}${detail ? `: ${detail}` : ""}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fromDisk = (path) => async (route) => {
  const file = path(new URL(route.request().url()).pathname);
  try { await route.fulfill({ status: 200, body: await readFile(join(ROOT, file)), contentType: TYPES[extname(file)] || "application/octet-stream" }); }
  catch { await route.fulfill({ status: 404, body: "not found" }); }
};

const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true,
  args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
try {
  const tv = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  if (process.env.REAL !== "1") await tv.route(LIVE + "**", fromDisk((p) => { let rel = decodeURIComponent(p.slice("/anchor-demo/".length)); return !rel || rel.endsWith("/") ? rel + "index.html" : rel; }));
  const game = await tv.newPage();
  await game.goto(LIVE + "jukebox/?wizard=off");
  await game.waitForFunction(() => window.jukebox?.pads?.code && window.jukebox.bundle && window.jukebox.backend && window.jukebox.stage, null, { timeout: 90000, polling: 250 });
  const url = await game.evaluate(() => window.jukebox.pads.join);
  const openPad = async (ctx) => {
    const p = await ctx.newPage();
    await p.goto(url, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => !document.getElementById("pad").hidden && document.querySelector('#controls [data-button="0"]'), null, { timeout: 25000, polling: 200 });
    return p;
  };
  const ctxs = [];
  for (let i = 0; i < 2; i++) {
    const c = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
    if (process.env.REAL !== "1") await c.route(new RegExp(RELAY_HOST_RE + String.raw`\/(guitar(\.html|\.js|\.css)?|skin-[a-z]+\.webp)(\?|#|$)`), fromDisk((p) => "jukebox/phone/" + (p === "/guitar" ? "guitar.html" : p.slice(1))));
    ctxs.push(c);
  }
  const p1 = await openPad(ctxs[0]);
  let p2 = await openPad(ctxs[1]);
  await game.waitForFunction(() => [1, 2].every((s) => window.jukebox.known.has(s)), null, { timeout: 15000, polling: 200 });
  await game.evaluate(() => [...document.querySelectorAll("#modes button")].find((b) => b.textContent === "Band party").click());
  await game.evaluate(() => document.getElementById("maction").click());
  await game.waitForFunction(() => window.jukebox.running === true, null, { timeout: 45000, polling: 200 });
  await wait(4500);

  // Does player 2's phone reach seat 2 of the running song? Hold its red fret and look at what the TV sees held.
  const reaches = async (p) => {
    for (let i = 0; i < 12; i++) {
      const xy = await p.evaluate(() => { const r = document.querySelector('#controls [data-button="1"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
      const cdp = await p.context().newCDPSession(p);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: xy[0], y: xy[1], id: 1 }] });
      await wait(450);
      const held = await game.evaluate(() => [...(window.jukebox.tracker.seats.get(2)?.lanes || [])]);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await cdp.detach();
      if (held.includes(1)) return true;
      await wait(350);
    }
    return false;
  };
  const state = () => game.evaluate(() => ({ running: window.jukebox.running, known: [...window.jukebox.known].sort(), t: Math.round(window.jukebox.audio.now()) }));
  check("both phones playing: player 2's frets reach the TV", await reaches(p2));

  await p2.reload();
  await p2.waitForFunction(() => !document.getElementById("pad").hidden, null, { timeout: 25000, polling: 200 });
  let seat = await p2.evaluate(() => document.getElementById("seatTag").textContent);
  check("after a reload mid-song it is still Player 2", seat === "Player 2", seat);
  check("and its frets reach the same song", await reaches(p2), JSON.stringify(await state()));

  const hide = (v) => p2.evaluate((v) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => v }); document.dispatchEvent(new Event("visibilitychange")); }, v);
  await hide(true); await wait(5000); await hide(false);
  check("after the screen is locked for 5 s and unlocked, its frets reach the same song", await reaches(p2), JSON.stringify(await state()));

  await p2.close();
  await wait(3500);
  p2 = await openPad(ctxs[1]);
  seat = await p2.evaluate(() => document.getElementById("seatTag").textContent);
  check("tab closed and the QR scanned again mid-song: still Player 2, not a new player", seat === "Player 2", seat);
  check("and its frets reach the same song", await reaches(p2), JSON.stringify(await state()));
  check("the song never stopped for any of it", (await state()).running);
  check("player 1 was never disturbed", (await p1.evaluate(() => document.getElementById("seatTag").textContent)) === "Player 1");

  // a second song, nobody refreshing anything: end this one, a phone presses "Play it again", both are still in
  const green = async (p) => { const xy = await p.evaluate(() => { const r = document.querySelector('#controls [data-button="0"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await p.touchscreen.tap(...xy); };
  await game.evaluate(() => { const b = document.getElementById("quit"); b.click(); if (window.jukebox.running) b.click(); });
  await game.waitForFunction(() => !document.getElementById("results").hidden, null, { timeout: 10000, polling: 200 });
  await game.evaluate(() => document.getElementById("again").focus());
  await wait(900);
  await green(p2);
  await game.waitForFunction(() => window.jukebox.running === true, null, { timeout: 30000, polling: 200 }).catch(() => {});
  const second = await game.evaluate(() => ({ running: window.jukebox.running, split: window.jukebox.split }));
  check("a phone's green on Play it again starts a second song with both players, two highways", second.running && JSON.stringify(second.split) === "[1,2]", JSON.stringify(second));
  await wait(4500);
  check("and player 2's frets reach the second song", second.running && await reaches(p2));

  // both players hit "Play it again" at the same moment: one song starts, once
  await game.evaluate(() => { const b = document.getElementById("quit"); b.click(); if (window.jukebox.running) b.click(); });
  await game.waitForFunction(() => !document.getElementById("results").hidden, null, { timeout: 10000, polling: 200 });
  await game.evaluate(() => { document.getElementById("again").focus(); window.__starts = 0; const run = Object.getOwnPropertyDescriptor(window.jukebox, "running"); let v = window.jukebox.running; Object.defineProperty(window.jukebox, "running", { configurable: true, get: () => v, set: (x) => { if (x && !v) window.__starts++; v = x; } }); });
  await wait(900);
  await Promise.all([green(p1), green(p2)]);
  await game.waitForFunction(() => window.jukebox.running === true, null, { timeout: 30000, polling: 200 }).catch(() => {});
  await wait(4500);
  const both = await game.evaluate(() => ({ starts: window.__starts, running: window.jukebox.running, paused: window.jukebox.paused }));
  check("both phones hitting Play it again at once start one song, once", both.starts === 1 && both.running && !both.paused, JSON.stringify(both));

  // one player pauses mid-song, the other one unpauses
  const startBtn = async (p) => { const xy = await p.evaluate(() => { const r = document.querySelector('#controls [data-button="9"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await p.touchscreen.tap(...xy); };
  await startBtn(p1);
  await game.waitForFunction(() => window.jukebox.paused === true, null, { timeout: 6000, polling: 100 }).catch(() => {});
  check("player 1's Pause stops the song for both", await game.evaluate(() => window.jukebox.paused === true));
  const t0 = await game.evaluate(() => window.jukebox.audio.now());
  await wait(1500);
  check("the clock does not move while paused", Math.abs((await game.evaluate(() => window.jukebox.audio.now())) - t0) < 0.2);
  await startBtn(p2);
  await game.waitForFunction(() => window.jukebox.paused === false, null, { timeout: 6000, polling: 100 }).catch(() => {});
  check("player 2's Pause button resumes it", await game.evaluate(() => window.jukebox.paused === false));

  // a third person scans in while the results are up: the next song has all three
  await game.evaluate(() => { const b = document.getElementById("quit"); b.click(); if (window.jukebox.running) b.click(); });
  await game.waitForFunction(() => !document.getElementById("results").hidden, null, { timeout: 10000, polling: 200 });
  const c3 = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  if (process.env.REAL !== "1") await c3.route(new RegExp(RELAY_HOST_RE + String.raw`\/(guitar(\.html|\.js|\.css)?|skin-[a-z]+\.webp)(\?|#|$)`), fromDisk((p) => "jukebox/phone/" + (p === "/guitar" ? "guitar.html" : p.slice(1))));
  await openPad(c3);
  await game.waitForFunction(() => window.jukebox.known.has(3), null, { timeout: 15000, polling: 200 }).catch(() => {});
  await game.evaluate(() => document.getElementById("again").focus());
  await wait(900);
  await green(p1);
  await game.waitForFunction(() => window.jukebox.running === true, null, { timeout: 30000, polling: 200 }).catch(() => {});
  const three = await game.evaluate(() => ({ running: window.jukebox.running, split: window.jukebox.split }));
  check("a third phone that scans in on the results plays the next song: three highways", three.running && JSON.stringify(three.split) === "[1,2,3]", JSON.stringify(three));

  // someone refreshes the TV: same room, same phones, same players, nobody scans anything
  const before = await game.evaluate(() => window.jukebox.pads.code);
  await game.reload();
  await game.waitForFunction(() => window.jukebox?.pads?.code && window.jukebox.bundle && window.jukebox.backend && window.jukebox.stage, null, { timeout: 90000, polling: 250 });
  const after = await game.evaluate(() => window.jukebox.pads.code);
  check("a refreshed TV page takes the same room back", after === before, `${before} -> ${after}`);
  await game.waitForFunction(() => [1, 2].every((s) => window.jukebox.known.has(s)), null, { timeout: 20000, polling: 200 }).catch(() => {});
  check("both phones are back as players 1 and 2 without scanning again", await game.evaluate(() => [1, 2].every((s) => window.jukebox.known.has(s))));
  await game.evaluate(() => [...document.querySelectorAll("#modes button")].find((b) => b.textContent === "Band party").click());
  await game.evaluate(() => document.getElementById("maction").click());
  await game.waitForFunction(() => window.jukebox.running === true, null, { timeout: 45000, polling: 200 }).catch(() => {});
  await wait(4500);
  check("and player 2 plays the next song on the same phone", await reaches(p2));

  // both phones drop at the same moment (the Wi-Fi blinks) and come back
  await Promise.all([p1.reload(), p2.reload()]);
  await Promise.all([p1, p2].map((p) => p.waitForFunction(() => !document.getElementById("pad").hidden, null, { timeout: 25000, polling: 200 }).catch(() => {})));
  const seatsBack = await Promise.all([p1, p2].map((p) => p.evaluate(() => document.getElementById("seatTag").textContent)));
  check("both phones dropping at once come back as the same two players", seatsBack.join() === "Player 1,Player 2", seatsBack.join());
  check("and the song they were in still hears them", await reaches(p2));

  // a fifth person tries to scan in: four is the most, and they are told so
  const extra = async () => {
    const c = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
    if (process.env.REAL !== "1") await c.route(new RegExp(RELAY_HOST_RE + String.raw`\/(guitar(\.html|\.js|\.css)?|skin-[a-z]+\.webp)(\?|#|$)`), fromDisk((p) => "jukebox/phone/" + (p === "/guitar" ? "guitar.html" : p.slice(1))));
    const p = await c.newPage();
    await p.goto(url, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => !document.getElementById("pad").hidden || /full/i.test(document.getElementById("joinMsg").textContent), null, { timeout: 25000, polling: 200 }).catch(() => {});
    return p.evaluate(() => (document.getElementById("pad").hidden ? document.getElementById("joinMsg").textContent : document.getElementById("seatTag").textContent));
  };
  const four = await extra(), five = await extra();
  check("a fourth person gets in as Player 4", four === "Player 4", four);
  check("a fifth is told the game is full", /game is full/i.test(five), five);
} finally {
  await browser.close();
}
const failed = results.filter((r) => !r).length;
console.log(`rejoin: ${results.length} checks, ${failed} failed.`);
process.exit(failed ? 1 : 0);
