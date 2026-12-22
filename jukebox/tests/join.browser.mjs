// Two people join one at a time, the way it happens on a couch: player 1 scans and starts tapping frets (to try
// the buttons) while player 2 is still finding the camera. Nothing may start until both are in; then one press of
// green moves on, and the song starts with two highways. Also: a phone that joins during a song is told on the TV
// and in with one Restart. Phones on the real relay's guitar page.
//   node jukebox/tests/join.browser.mjs           (env PW, CHROME as couch.browser.mjs; REAL=1 for the live site)
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, extname } from "node:path";

const require = createRequire(process.env.PW ? pathToFileURL(join(process.env.PW, "x.js")).href : import.meta.url);
let pw;
try { pw = require("playwright-core"); } catch { pw = require("playwright"); }
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const LIVE = "https://rj45thompson.github.io/anchor-demo/";
const CHROME = process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".glb": "model/gltf-binary",
  ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav", ".svg": "image/svg+xml" };
const results = [];
const check = (label, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "ok  " : "FAIL"} ${label}${detail ? `: ${detail}` : ""}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await pw.chromium.launch({ executablePath: CHROME, headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
try {
  const tv = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  await tv.addInitScript(() => Object.defineProperty(navigator, "webdriver", { get: () => false }));
  if (process.env.REAL !== "1") await tv.route(LIVE + "**", async (route) => {
    let rel = decodeURIComponent(new URL(route.request().url()).pathname.slice("/anchor-demo/".length));
    if (rel === "" || rel.endsWith("/")) rel += "index.html";
    try { await route.fulfill({ status: 200, body: await readFile(join(ROOT, rel)), contentType: TYPES[extname(rel)] || "application/octet-stream" }); }
    catch { await route.fulfill({ status: 404, body: "not found" }); }
  });
  const game = await tv.newPage();
  const errors = [];
  game.on("pageerror", (e) => errors.push(e.message));
  await game.goto(LIVE + "jukebox/", { waitUntil: "domcontentloaded" });
  await game.waitForFunction(() => window.jukebox?.pads?.code && window.jukebox.bundle && window.jukebox.backend && window.jukebox.stage, null, { timeout: 90000, polling: 250 });
  const join_ = await game.evaluate(() => window.jukebox.pads.join);
  const wiz = () => game.evaluate(() => ({ ...window.jukebox.wizard.state, open: window.jukebox.wizard.isOpen, running: window.jukebox.running,
    next: [...document.querySelectorAll("#wizard button")].find((b) => b.classList.contains("go"))?.textContent || null,
    nextOn: !![...document.querySelectorAll("#wizard button.go:not(:disabled)")].length }));
  // the first screen is readable: each choice's title and caption against what is painted behind them (WCAG ratio)
  const contrast = await game.evaluate(() => {
    const rgba = (s) => { const n = (s.match(/[\d.]+/g) || []).map(Number); return [n[0], n[1], n[2], n.length > 3 ? n[3] : 1]; };
    const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1);
    const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
    const out = [];
    for (const b of document.querySelectorAll("#wizard .wchoices button")) {
      let bg = over(rgba(getComputedStyle(document.querySelector("#wizard .wcard")).backgroundColor), [4, 6, 15, 1]);
      bg = over(rgba(getComputedStyle(b).backgroundColor), bg);
      for (const el of b.querySelectorAll("b, span")) {
        const fg = over(rgba(getComputedStyle(el).color), bg), [hi, lo] = [lum(fg), lum(bg)].sort((x, y) => y - x);
        out.push({ text: el.textContent, ratio: +((hi + 0.05) / (lo + 0.05)).toFixed(1) });
      }
    }
    return out;
  });
  check("the first screen's choices are readable (contrast 4.5 or more)", contrast.length === 6 && contrast.every((c) => c.ratio >= 4.5), JSON.stringify(contrast));
  // RJ's UI standard: the setup's buttons are art plates, not rounded CSS buttons
  const plates = await game.evaluate(() => [...document.querySelectorAll("#wizard button, #wizard .wcard")].map((el) => { const c = getComputedStyle(el); return { what: el.textContent.trim().slice(0, 24), image: c.borderImageSource.includes("/ui/"), radius: c.borderTopLeftRadius }; }));
  check("the setup's buttons and card are image plates with no rounded corners", plates.length >= 5 && plates.every((x) => x.image && x.radius === "0px"), JSON.stringify(plates.filter((x) => !x.image || x.radius !== "0px")));
  await game.locator("#wizard button", { hasText: "Two of us" }).click();

  const phone = async () => {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const p = await ctx.newPage();
    await p.goto(join_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => !document.getElementById("pad").hidden && document.querySelector("#controls [data-button]"), null, { timeout: 20000, polling: 200 });
    return p;
  };
  const tapButton = async (p, i) => { const xy = await p.evaluate((i) => { const r = document.querySelector(`#controls [data-button="${i}"]`).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, i); await p.touchscreen.tap(...xy); };

  // player 1 joins and plays with the buttons for six seconds: green (A) a lot, and the others
  const p1 = await phone();
  const mash = [0, 0, 1, 0, 3, 0, 2, 0, 5, 0, 0, 4, 0, 0, 1, 0, 0, 0, 3, 0];
  for (const b of mash) { await tapButton(p1, b); await wait(300); }
  let w = await wiz();
  check("with one of two joined, player 1's buttons do not move the setup on", w.open && w.step === "players" && !w.running, JSON.stringify(w));
  check("and Next waits for player 2", !w.nextOn && /waiting/i.test(w.next || ""), JSON.stringify({ next: w.next, on: w.nextOn }));
  const list1 = await game.evaluate(() => [...document.querySelectorAll("#wizard .wseats li")].map((li) => li.className + ":" + li.textContent));
  check("the TV shows player 1 in and player 2 waiting", list1.length === 2 && list1[0].startsWith("in:") && !list1[1].startsWith("in:"), list1.join(" | "));

  // player 2 joins: Next comes alive and takes the ring; one green moves on; still nothing plays
  const p2 = await phone();
  await game.waitForFunction(() => !![...document.querySelectorAll("#wizard button.go:not(:disabled)")].length, null, { timeout: 8000, polling: 100 }).catch(() => {});
  w = await wiz();
  check("player 2 joining makes Next ready", w.nextOn && w.next === "Next", JSON.stringify(w));
  const ringOnNext = await game.evaluate(() => { const r = document.querySelector(".padring"); return document.activeElement?.textContent === "Next" && r && !r.hidden; });
  check("the ring is on Next, so one green presses it", ringOnNext);
  await tapButton(p2, 0); await wait(80); await tapButton(p2, 0); await wait(400);   // a quick double tap
  w = await wiz();
  check("a double tap of green moves on one screen only: where's the picture, song not started", w.step === "screen" && !w.running, JSON.stringify(w));
  // on that step, red and orange do nothing (red is not "back" in the setup); blue and yellow only move the ring
  for (const b of [1, 5, 1]) { await tapButton(p1, b); await wait(250); }
  w = await wiz();
  check("red and orange taps neither start the song nor go back", w.step === "screen" && !w.running, JSON.stringify(w));
  check("the ring is still on 'On this screen'", await game.evaluate(() => document.activeElement?.textContent.startsWith("On this screen")));
  await tapButton(p1, 0); await wait(300);
  await game.waitForFunction(() => window.jukebox.running === true, null, { timeout: 30000, polling: 200 }).catch(() => {});
  const st = await game.evaluate(() => ({ running: window.jukebox.running, split: window.jukebox.split }));
  check("green on 'On this screen' starts the song with both: two highways", st.running && JSON.stringify(st.split) === "[1,2]", JSON.stringify(st));

  const hud = await game.evaluate(() => ["pausebtn", "quit", "resume", "restart", "quit2"].map((id) => { const c = getComputedStyle(document.getElementById(id)); return { id, image: c.borderImageSource.includes("/ui/"), radius: c.borderTopLeftRadius }; }));
  check("Pause, Stop and the pause menu's buttons are image plates", hud.every((x) => x.image && x.radius === "0px"), JSON.stringify(hud.filter((x) => !x.image || x.radius !== "0px")));
  // a third phone mid-song: told on the TV; Restart (from a phone: Start, then green on Restart) brings it in
  const p3 = await phone();
  await game.waitForFunction(() => /Player 3/.test(document.getElementById("latejoin")?.textContent || ""), null, { timeout: 8000, polling: 200 }).catch(() => {});
  const note = await game.evaluate(() => { const el = document.getElementById("latejoin"); return el && !el.hidden ? el.textContent : null; });
  check("a phone that joins mid-song is told on the TV how to get in", note && /Player 3/.test(note) && /Restart/i.test(note), String(note));
  await tapButton(p3, 9); await wait(400);                 // Start: pause
  await game.evaluate(() => document.getElementById("restart").focus());
  await tapButton(p3, 0); await wait(300); await tapButton(p3, 0);
  await game.waitForFunction(() => window.jukebox.running && window.jukebox.play.seats.has(3), null, { timeout: 30000, polling: 200 }).catch(() => {});
  const st3 = await game.evaluate(() => ({ seats: [...window.jukebox.play.seats.keys()], split: window.jukebox.split }));
  check("Restart brings the late phone in: three highways", JSON.stringify(st3.split) === "[1,2,3]", JSON.stringify(st3));
  // on a landscape phone by itself, nothing the arcade adds (Back, the full-screen offer) is drawn over the setup
  await tv.close();
  const small = await browser.newContext({ viewport: { width: 915, height: 412 }, isMobile: true, hasTouch: true });
  await small.addInitScript(() => Object.defineProperty(navigator, "webdriver", { get: () => false }));
  if (process.env.REAL !== "1") await small.route(LIVE + "**", async (route) => {
    let rel = decodeURIComponent(new URL(route.request().url()).pathname.slice("/anchor-demo/".length));
    if (rel === "" || rel.endsWith("/")) rel += "index.html";
    try { await route.fulfill({ status: 200, body: await readFile(join(ROOT, rel)), contentType: TYPES[extname(rel)] || "application/octet-stream" }); }
    catch { await route.fulfill({ status: 404, body: "not found" }); }
  });
  const sp = await small.newPage();
  await sp.goto(LIVE + "jukebox/", { waitUntil: "domcontentloaded" });
  await sp.waitForFunction(() => window.jukebox?.wizard?.isOpen && document.getElementById("fsBack"), null, { timeout: 60000, polling: 250 });
  await wait(800);
  const clear = await sp.evaluate(() => {
    const box = (el) => el.getBoundingClientRect(), card = box(document.querySelector("#wizard .wcard")), b = box(document.getElementById("fsBack")), p = document.getElementById("fsPrompt");
    return { back: b.right <= card.left || b.bottom <= card.top, offer: !p || getComputedStyle(p).display === "none", card: [Math.round(card.left), Math.round(card.top), Math.round(card.width)], fits: card.right <= innerWidth };
  });
  check("landscape phone: Back and the full-screen offer are not drawn over the setup", clear.back && clear.offer && clear.fits, JSON.stringify(clear));
  // the menu on that phone: the stage is not under the help panel, help opens from a button, no TV delay picker
  await sp.locator("#wizard button", { hasText: "Skip to the menu" }).tap();
  await wait(700);
  const seen = (sel) => sp.evaluate((s) => { const el = document.querySelector(s); if (!el) return false; const c = getComputedStyle(el), r = el.getBoundingClientRect(); return c.display !== "none" && c.visibility !== "hidden" && r.width > 4; }, sel);
  const closed = { card: await seen("#infocard"), help: await seen("#helpbtn"), delay: await seen("#tvdelay") };
  check("landscape phone menu: help is behind a How to play button, no TV delay picker", !closed.card && closed.help && !closed.delay, JSON.stringify(closed));
  let opened = false;
  if (closed.help) { await sp.locator("#helpbtn").tap(); await wait(300); opened = await seen("#infocard"); }
  check("and the button opens the help", opened);
  // the producer's play-test, 12-17, on the same phone
  if (opened) { await sp.locator("#helpbtn").tap(); await wait(300); }
  await sp.waitForFunction(() => window.jukebox.bundle && window.jukebox.backend && window.jukebox.stage, null, { timeout: 90000, polling: 250 });
  const press = (sel) => sp.evaluate((s) => document.querySelector(s).click(), sel);
  const mode = async (name) => { await sp.locator("#modes button", { hasText: name }).evaluate((b) => b.click()); await wait(700); };
  const running = (on) => sp.waitForFunction((v) => window.jukebox.running === v, on, { timeout: 40000, polling: 200 }).then(() => true, () => false);
  // On a phone the shared Back chip tucks itself into a small tab at the top edge after a few seconds (arcade/fit.js, RJ 12-17), so "the way out is there"
  // means the chip is drawn, or the tab is and one tap on it brings the chip. A song or the singing screen hides the chip itself (visibility), so the tap gets nothing.
  const backShown = async () => {
    await wait(450);
    if (await seen("#fsBack")) return true;
    if (!(await seen("#fsTab"))) return false;
    await sp.locator("#fsTab").click(); await wait(450);
    return seen("#fsBack");
  };
  const qrWhole = () => sp.evaluate(() => {
    const el = document.getElementById("qr"), r = el.getBoundingClientRect();
    const at = [[0.06, 0.06], [0.94, 0.06], [0.06, 0.94], [0.94, 0.94]].map(([x, y]) => document.elementFromPoint(r.left + r.width * x, r.top + r.height * y) === el);
    return { ok: r.width >= 110 && at.every(Boolean), box: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], corners: at };
  });
  await mode("Band party");
  await sp.waitForTimeout(1500);
  let qr = await qrWhole();
  check("landscape phone: the whole join code shows in Band party without scrolling", qr.ok, JSON.stringify(qr));
  await mode("Watch a demo");
  await press("#maction");
  if (await running(true)) { await wait(1200); await press("#quit"); }
  check("one tap on Stop ends a demo", await running(false));
  await wait(2500);
  await press("#back"); await wait(600);
  await sp.evaluate(() => document.body.classList.add("optsopen"));   // Set up is folded under OPTIONS
  await sp.locator("button:visible", { hasText: "Set up" }).first().evaluate((b) => b.click()); await wait(500);
  await sp.evaluate(() => document.body.classList.remove("optsopen"));
  await sp.locator("#wizard button", { hasText: "Two of us" }).evaluate((b) => b.click()); await wait(1500);
  const names = await sp.locator("#wizard").innerText();
  check("after a demo, player 1 is not named Autoplay", !/autoplay/i.test(names), names.replace(/\s+/g, " ").slice(0, 300));
  qr = await qrWhole();
  check("landscape phone: the whole join code shows in Set up > Two of us", qr.ok, JSON.stringify(qr));
  await sp.evaluate(() => window.jukebox.wizard.close());
  await wait(500);
  await mode("Join the band");
  await press("#maction");
  const soloOn = await running(true);
  await wait(1000);
  await press("#quit"); await wait(500);
  const asked = await sp.evaluate(() => ({ running: window.jukebox.running, label: document.getElementById("quit").textContent }));
  check("one tap on Stop does not end a solo song; it asks first", soloOn && asked.running && /end song/i.test(asked.label), JSON.stringify(asked));
  if (asked.running) {
    await press("#pausebtn");
    check("Back is not there to throw a paused song away", !(await backShown()));
    await press("#quit2");
  }
  await running(false);
  check("Back is back on the results", await backShown());
  await wait(2500);
  await press("#back"); await wait(600);
  await sp.locator('#parts button[data-part="vocals"]').evaluate((b) => b.click()); await wait(400);
  await press("#maction"); await wait(900);
  check("Back is not drawn over the singing screen's Stop", !(await backShown()));
  check("no page errors", errors.length === 0, errors.join(" | "));
} finally {
  await browser.close();
}
const failed = results.filter((r) => !r).length;
console.log(`join: ${results.length} checks, ${failed} failed.`);
process.exit(failed ? 1 : 0);
