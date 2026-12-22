// The phone guitar (jukebox/phone/guitar.html), end to end before it is deployed: two phones load it at the relay's
// own address (this test answers the relay's page requests with the files here; the room's socket is the real
// relay), join a two-player song, and play on its frets. Checks the layout, that the buttons never move with a
// skin, the top-right skin picker, the Scripted skin following each player (fire on a streak, chicken on misses),
// and that a hand-picked skin stays.
//   node jukebox/tests/guitarpad.browser.mjs [seconds] [screenshot-dir]     (env as couch.browser.mjs)
import { PHONEPAD_RELAY } from "../../gameui/relay-url.js";
import { createRequire } from "node:module";
import { readFile, mkdir } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, extname } from "node:path";

const require = createRequire(process.env.PW ? pathToFileURL(join(process.env.PW, "x.js")).href : import.meta.url);
let pw;
try { pw = require("playwright-core"); } catch { pw = require("playwright"); }
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
// With a local relay the game is served at a local address too (an https page may not open a plain ws:// socket).
// (at the relay's own address: Chrome keeps other pages off a relay on this computer).
const LIVE = process.env.LOCAL_RELAY ? process.env.LOCAL_RELAY + "/anchor-demo/" : "https://rj45thompson.github.io/anchor-demo/";
// LOCAL_RELAY=http://127.0.0.1:<port>: a relay with the guitar running here (wrangler dev): it serves the page itself
// and the room's QR points at it, nothing is substituted. Otherwise the deployed relay, with its page requests answered
// from these files.
const LOCAL = process.env.LOCAL_RELAY || null;
const RELAY = LOCAL ? LOCAL + "/" : PHONEPAD_RELAY + "/";
const SECONDS = Number(process.argv[2] || 30);
const SHOT_DIR = process.argv[3] || null;
const CHROME = process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".glb": "model/gltf-binary",
  ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav", ".svg": "image/svg+xml" };
if (SHOT_DIR) await mkdir(SHOT_DIR, { recursive: true });
const results = [];
const check = (label, ok, detail = "") => { results.push(ok); console.log(`${ok ? "ok  " : "FAIL"} ${label}${detail ? `: ${detail}` : ""}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const serve = (base, map) => async (route) => {
  let rel = decodeURIComponent(new URL(route.request().url()).pathname.slice(new URL(base).pathname.length));
  rel = map(rel);
  try { await route.fulfill({ status: 200, body: await readFile(join(ROOT, rel)), contentType: TYPES[extname(rel)] || "application/octet-stream" }); }
  catch { await route.fulfill({ status: 404, body: "not found" }); }
};

const browser = await pw.chromium.launch({ executablePath: CHROME, headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required",
  // pages this test answers itself have no address, so Chrome keeps their sockets off a relay on this computer
  ...(LOCAL ? ["--disable-features=LocalNetworkAccessChecks,LocalNetworkAccessChecksWebSockets,PrivateNetworkAccessRespectPreflightResults,BlockInsecurePrivateNetworkRequests"] : [])] });
try {
  const tv = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  await tv.addInitScript(() => Object.defineProperty(navigator, "webdriver", { get: () => false }));
  await tv.route(LIVE + "**", serve(LIVE, (rel) => (rel === "" || rel.endsWith("/") ? rel + "index.html" : rel)));
  const game = await tv.newPage();
  const errors = [];
  game.on("pageerror", (e) => errors.push(e.message));
  game.on("console", (m) => { if (m.type() === "error" || /pad moods|PhonePad relay/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await game.goto(LIVE + "jukebox/?wizard=off" + (LOCAL ? "&relay=" + encodeURIComponent(LOCAL) : ""), { waitUntil: "domcontentloaded" });
  await game.waitForFunction(() => window.jukebox?.pads?.code && window.jukebox.bundle && window.jukebox.backend, null, { timeout: 60000, polling: 250 });
  const room = await game.evaluate(() => ({ code: window.jukebox.pads.code, join: window.jukebox.pads.join, layout: window.jukebox.padLayout }));
  console.log(`room ${JSON.stringify(room)}`);
  if (LOCAL) check("the relay opens a guitar room and its QR points at the guitar page", room.layout === "guitar" && /\/guitar#[A-Z]{4}$/.test(room.join), JSON.stringify(room));
  await game.evaluate(() => document.querySelector('#levels [data-level="medium"]').click());

  // two phones open the guitar at the relay's address: "/" is the guitar page, the socket is the real relay
  const phones = [];
  for (let i = 0; i < 2; i++) {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    if (!LOCAL) await ctx.route(RELAY + "**", serve(RELAY, (rel) => "jukebox/phone/" + (rel === "" || rel === "guitar" ? "guitar.html" : rel)));
    const p = await ctx.newPage();
    p.on("pageerror", (e) => errors.push(`phone ${i + 1}: ${e.message}`));
    await p.goto(room.join, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => !document.getElementById("pad").hidden && document.querySelectorAll("#neck .fret").length === 5, null, { timeout: 20000, polling: 200 });
    phones.push(p);
  }
  await game.waitForFunction(() => [1, 2].every((s) => window.jukebox.known.has(s)), null, { timeout: 15000, polling: 200 }).catch(() => {});
  check("both guitars join the room", await game.evaluate(() => [1, 2].every((s) => window.jukebox.known.has(s))));

  const layout = (p) => p.evaluate(() => {
    const box = (el) => { const r = el.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; };
    return { frets: [...document.querySelectorAll("#neck .fret")].map((f) => ({ name: f.querySelector("small").textContent, button: f.dataset.button, box: box(f) })),
      star: box(document.querySelector(".star")), pause: box(document.querySelector(".pause")), skin: box(document.getElementById("skin")),
      pick: document.getElementById("skin").value, worn: document.body.dataset.skin, w: innerWidth, h: innerHeight };
  });
  const L0 = await layout(phones[0]);
  check("five frets left to right, green red yellow blue orange", L0.frets.map((f) => f.name).join() === "GREEN,RED,YELLOW,BLUE,ORANGE"
    && L0.frets.every((f, i) => i === 0 || f.box[0] > L0.frets[i - 1].box[0]), JSON.stringify(L0.frets.map((f) => f.name)));
  check("each fret sends its colour's button (A, B, Y, X, RB)", L0.frets.map((f) => f.button).join() === "0,1,3,2,5", L0.frets.map((f) => f.button).join());
  check("frets are big enough for a thumb (40 px or more across)", L0.frets.every((f) => f.box[2] >= 40 && f.box[3] >= 120), JSON.stringify(L0.frets.map((f) => f.box)));
  check("the skin picker is in the top right, on Scripted", L0.skin[0] > L0.w * 0.7 && L0.skin[1] < L0.h * 0.2 && L0.pick === "scripted", JSON.stringify(L0.skin));
  check("star power and pause are on the left", L0.star[0] < L0.w * 0.2 && L0.pause[0] < L0.w * 0.2);
  if (SHOT_DIR) await phones[0].screenshot({ path: join(SHOT_DIR, "guitar-stage.png") });

  // the song: player 1 catches everything, player 2 presses red on every gem (mostly wrong)
  await game.evaluate(() => [...document.querySelectorAll("#modes button")].find((b) => b.textContent === "Band party").click());
  await game.evaluate(() => document.getElementById("maction").click());
  await game.waitForFunction(() => window.jukebox.running === true, null, { timeout: 45000, polling: 200 });
  const centres = L0.frets.map((f) => [f.box[0] + f.box[2] / 2, f.box[1] + f.box[3] / 2]);
  const zero = await game.evaluate(() => { const a = []; for (let i = 0; i < 5; i++) a.push(Date.now() - window.jukebox.audio.now() * 1000); return a.sort((x, y) => x - y)[2]; });
  const gems = await game.evaluate((s) => window.jukebox.gems.filter((g) => g.t < s).map((g) => ({ t: g.t, lane: g.lane })), SECONDS);
  const plan = [];
  // player 1 lets gem 15 go (a run of 15 breaks: melt) and spends star power after gem 32 (trippy)
  gems.forEach((g, i) => {
    if (i !== 15) plan.push({ at: zero + g.t * 1000 - 8, phone: 0, lane: g.lane });
    if (i === 32) plan.push({ at: zero + g.t * 1000 + 150, phone: 0, star: true });
    plan.push({ at: zero + g.t * 1000 - 8, phone: 1, lane: 1 });
  });
  const starAt = await phones[0].evaluate(() => { const r = document.querySelector('#controls [data-button="4"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  plan.sort((a, b) => a.at - b.at);
  const worn = { 0: new Set(), 1: new Set() };
  let moved = false;
  for (const step of plan) {
    const dt = step.at - Date.now();
    if (dt > 2) await wait(dt - 1);
    phones[step.phone].touchscreen.tap(...(step.star ? starAt : centres[step.lane])).catch(() => {});
  }
  // what each pad wore along the way: sampled after the run (skins hold for seconds), plus a layout check per skin
  for (let k = 0; k < 2; k++) for (const p of phones) {
    const L = await layout(p);
    worn[phones.indexOf(p)].add(L.worn);
    if (JSON.stringify(L.frets.map((f) => f.box)) !== JSON.stringify(L0.frets.map((f) => f.box)) && phones.indexOf(p) === 0) moved = true;
  }
  const st = await game.evaluate(() => Object.fromEntries([...window.jukebox.play.seats].map(([id, s]) => [id, { caught: s.hits.perfect + s.hits.great + s.hits.good, miss: s.hits.miss, best: s.bestCombo }])));
  console.log(JSON.stringify(st), "skins seen", JSON.stringify({ p1: [...worn[0]], p2: [...worn[1]] }), "moods sent", await game.evaluate(() => window.jukebox.moodSent));
  const beats = await Promise.all(phones.map((p) => p.evaluate(() => ({ beats: window.__beats || [], on: document.body.classList.contains("beating"),
    dur: getComputedStyle(document.querySelector("#neck .pulse")).animationDuration }))));
  const bpm = await game.evaluate(() => window.jukebox.song.bpm);
  check("both pads pulse on the song's beat", beats.every((b) => b.on && b.beats.length && Math.abs(b.beats[0].bpm - bpm) < 1 && Math.abs(parseFloat(b.dur) - 60 / bpm) < 0.01),
    JSON.stringify({ bpm, beats: beats.map((b) => ({ on: b.on, dur: b.dur, first: b.beats[0], restarts: b.beats.length })) }));
  check("the pulse is not restarted all the time (it stays on the beat by itself)", beats.every((b) => b.beats.length <= 4), beats.map((b) => b.beats.length).join(", "));
  const feels = await Promise.all(phones.map((p) => p.evaluate(() => window.__feel || { hit: 0, miss: 0 })));
  check("player 1's phone is told its hits", feels[0].hit >= 20, JSON.stringify(feels));
  check("player 2's phone is told its misses", feels[1].miss >= 10 && feels[1].hit <= 5, JSON.stringify(feels));
  check("player 1 played on the guitar's frets", st[1] && st[1].caught >= (gems.length - 1) * 0.9, JSON.stringify(st[1]));
  const log = await Promise.all(phones.map((p) => p.evaluate(() => window.__skins || [])));
  check("Scripted: player 1's pad caught fire on the streak", worn[0].has("fire") || log[0].includes("fire"), JSON.stringify({ worn: [...worn[0]], log: log[0] }));
  check("Scripted: player 1's pad melted when their run broke", log[0].includes("melt"), JSON.stringify(log[0]));
  check("Scripted: player 1's pad went trippy on star power", log[0].includes("trippy"), JSON.stringify(log[0]));
  check("Scripted: player 2's pad went chicken on the misses", worn[1].has("chicken") || log[1].includes("chicken"), JSON.stringify({ worn: [...worn[1]], log: log[1] }));
  if (SHOT_DIR) { await phones[0].screenshot({ path: join(SHOT_DIR, "guitar-p1.png") }); await phones[1].screenshot({ path: join(SHOT_DIR, "guitar-p2.png") }); }

  // a hand-picked skin stays, and no skin moves a button
  for (const skin of ["fire", "chicken", "melt", "trippy", "stage"]) {
    await phones[0].selectOption("#skin", skin);
    const L = await layout(phones[0]);
    if (SHOT_DIR) await phones[0].screenshot({ path: join(SHOT_DIR, `guitar-pick-${skin}.png`) });
    check(`picking ${skin} wears it`, L.worn === skin, L.worn);
    if (JSON.stringify(L.frets.map((f) => f.box)) !== JSON.stringify(L0.frets.map((f) => f.box)) || JSON.stringify(L.star) !== JSON.stringify(L0.star)) moved = true;
  }
  check("no skin moves a button", !moved);
  await phones[0].selectOption("#skin", "chicken");
  await wait(1500);
  check("a picked skin stays whatever the game says", (await layout(phones[0])).worn === "chicken");
  await game.evaluate(() => { const b = document.getElementById("quit"); b.click(); if (window.jukebox.running) b.click(); });
  await wait(800);
  check("after the song the pads stop pulsing", !(await phones[1].evaluate(() => document.body.classList.contains("beating"))));
  check("after the song a Scripted pad is back on the stage", (await layout(phones[1])).worn === "stage", (await layout(phones[1])).worn);
  check("no errors on the TV or the phones (the relay took the moods)", errors.length === 0, errors.join(" | "));
} finally {
  await browser.close();
}
const failed = results.filter((r) => !r).length;
console.log(`guitarpad: ${results.length} checks, ${failed} failed.`);
process.exit(failed ? 1 : 0);
