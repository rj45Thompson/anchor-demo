// Couch night, end to end: the TV page walks up to the Juke Box Legend cabinet in the arcade and opens it, two
// phones join through the real PhonePad relay by the room code the TV shows, and both play a song on their own
// highways (a split screen) by touching the real buttons on the relay's controller page. Checks that each phone is
// its own seat, each highway clears only its own player's gems, both score, and both reach the results.
//
// It needs the network (the PhonePad relay, see gameui/relay-url.js). The relay only opens rooms for the
// site's own address, so this checkout is served to the browser under https://rj45thompson.github.io/anchor-demo/
// (every request to that address is answered from these files; nothing is fetched from the live site).
//   node jukebox/tests/couch.browser.mjs [seconds] [screenshot-dir]
// Env: CHROME = path to Chrome (default: the usual Windows install), PW = a folder with playwright-core installed,
// LEVEL = easy | medium | hard (default easy, the three-fret level), REAL=1 to test the live site as deployed,
// LAG_MS and TV_DELAY_MS (below) for a TV that shows the game late.
import { PHONEPAD_RELAY } from "../../gameui/relay-url.js";
import { createRequire } from "node:module";
import { readFile, mkdir } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, extname } from "node:path";
const RELAY_HOST_RE = new URL(PHONEPAD_RELAY).hostname.replace(/\./g, "\\.");

const require = createRequire(process.env.PW ? pathToFileURL(join(process.env.PW, "x.js")).href : import.meta.url);
let pw;
try { pw = require("playwright-core"); } catch { pw = require("playwright"); }
const { chromium } = pw;

const ROOT = process.env.ROOT || join(dirname(fileURLToPath(import.meta.url)), "..", "..");   // ROOT=another checkout: serve that build (couchcmp.mjs compares two)
const LIVE = "https://rj45thompson.github.io/anchor-demo/";
const PLAY_SECONDS = Number(process.argv[2] || 40);
const SHOT_DIR = process.argv[3] || null;
const LEVEL = process.env.LEVEL || "easy";
const CHROME = process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
// LAG_MS: the phones press this much late, as players do watching a TV the game is cast to. TV_DELAY_MS: the
// game's TV delay picker is set to this before the song (unset: left as it is, which is none in a fresh browser).
const LAG_MS = Number(process.env.LAG_MS || 0);
const TV_DELAY_MS = process.env.TV_DELAY_MS === undefined ? null : Number(process.env.TV_DELAY_MS);
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".glb": "model/gltf-binary", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".mp3": "audio/mpeg", ".ogg": "audio/ogg",
  ".m4a": "audio/mp4", ".wav": "audio/wav", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".ktx2": "image/ktx2" };
if (SHOT_DIR) await mkdir(SHOT_DIR, { recursive: true });
const shot = async (page, name) => { if (SHOT_DIR) await page.screenshot({ path: join(SHOT_DIR, name) }); };

const results = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (label, ok, detail = "") => { results.push({ label, ok: !!ok, detail }); console.log(`${ok ? "ok  " : "FAIL"} ${label}${detail ? `: ${detail}` : ""}`); };

const browser = await chromium.launch({
  executablePath: CHROME, headless: true,
  args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"],
});
try {
  // ------------------------------------------------------------ the TV
  const tv = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  await tv.addInitScript(() => Object.defineProperty(navigator, "webdriver", { get: () => false }));
  await tv.addInitScript(() => { window.__prof = []; });
  // REAL=1 plays the live site itself (after a deploy) instead of these files.
  if (process.env.REAL !== "1") await tv.route(LIVE + "**", async (route) => {
    let rel = decodeURIComponent(new URL(route.request().url()).pathname.slice("/anchor-demo/".length));
    if (rel === "" || rel.endsWith("/")) rel += "index.html";
    try {
      await route.fulfill({ status: 200, body: await readFile(join(ROOT, rel)), contentType: TYPES[extname(rel)] || "application/octet-stream" });
    } catch { await route.fulfill({ status: 404, body: "not found" }); }
  });
  const page = await tv.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text().slice(0, 200)}`); });

  await page.goto(LIVE + "arcade/?at=jukebox", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__arcade && window.__arcade.near === "jukebox", null, { timeout: 60000, polling: 250 });
  check("the arcade puts the player at the Juke Box cabinet", true);
  await shot(page, "1-arcade-cabinet.png");
  // a first visit to the arcade opens the profile card; take the one it offers
  const enter = page.getByRole("button", { name: /enter the arcade/i });
  if (await enter.isVisible().catch(() => false)) { await enter.click(); await page.waitForTimeout(500); }
  await page.click("#hubAct");
  const frameEl = await page.waitForSelector("#arcGame iframe", { timeout: 15000 });
  const game = await frameEl.contentFrame();
  await game.waitForFunction(() => window.jukebox && window.jukebox.pads && window.jukebox.pads.code && window.jukebox.bundle && window.jukebox.backend,
    null, { timeout: 60000, polling: 250 });
  const room = await game.evaluate(() => ({ code: window.jukebox.pads.code, join: window.jukebox.pads.join, backend: window.jukebox.backend.name }));
  // NO_MOODS=1: the phones keep one skin (to tell the phones' own drawing apart from the TV's, on one test machine)
  if (process.env.NO_MOODS) await game.evaluate(() => { window.jukebox.pads.layout = () => {}; });
  check("the cabinet opens the game in the arcade and the game opens a phone room", /^[A-Z]{4}$/.test(room.code), JSON.stringify(room));

  // The setup wizard is the first screen. The TV's mouse picks "Two of us"; from then on the phones drive it.
  const wiz = () => game.evaluate(() => window.jukebox.wizard.state);
  check("the game opens on the setup wizard: who's playing", (await wiz()).step === "who" && await game.isVisible("#wizard"), JSON.stringify(await wiz()));
  await game.locator("#wizard button", { hasText: "Two of us" }).click();
  await shot(game.page(), "1b-wizard-players.png");
  await game.evaluate((lvl) => document.querySelector(`#levels [data-level="${lvl}"]`).click(), LEVEL);
  if (TV_DELAY_MS !== null) await game.selectOption("#tvdelay", String(TV_DELAY_MS));
  const delayShown = await game.evaluate(() => ({ value: document.getElementById("tvdelay").value, judged: window.jukebox.tvDelay }));
  check("the TV delay picker is in the top bar", delayShown.value !== "" && (TV_DELAY_MS === null || Math.round(delayShown.judged * 1000) === TV_DELAY_MS), JSON.stringify(delayShown));
  const qr = await game.evaluate(() => {
    const c = document.getElementById("qr"), r = c.getBoundingClientRect();
    const px = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let dark = 0;
    for (let i = 0; i < px.length; i += 4) if (px[i] < 80) dark++;
    return { shown: r.width > 100 && r.height > 100 && getComputedStyle(c).visibility !== "hidden", dark: dark / (px.length / 4), code: document.getElementById("code").textContent };
  });
  check("the QR code and room code are on screen to scan", qr.shown && qr.dark > 0.2 && qr.dark < 0.8 && qr.code === room.code, JSON.stringify(qr));

  // ------------------------------------------------------------ two phones scan and join
  const phones = [];
  for (let i = 0; i < 2; i++) {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    // the phone guitar's files from this checkout too (the socket is still the real relay), unless REAL=1
    if (process.env.REAL !== "1") await ctx.route(new RegExp(RELAY_HOST_RE + String.raw`\/(guitar(\.html|\.js|\.css)?|skin-[a-z]+\.webp)(\?|#|$)`), async (route) => {
      const name = new URL(route.request().url()).pathname.slice(1);
      const file = name === "guitar" ? "guitar.html" : name;
      await route.fulfill({ status: 200, body: await readFile(join(ROOT, "jukebox", "phone", file)), contentType: TYPES[extname(file)] || "application/octet-stream" });
    });
    const p = await ctx.newPage();
    await p.goto(room.join, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => !document.getElementById("pad").hidden && document.querySelector("#controls [data-button], #controls .key"), null, { timeout: 20000, polling: 200 });
    // PHONES_NO_ANIM=1: the phone pages draw no animations (proof that stalls on the TV are the phones sharing this test browser's GPU)
    if (process.env.PHONES_NO_ANIM) await p.addStyleTag({ content: "*{animation:none!important;transition:none!important;box-shadow:none!important;filter:none!important}" });
    // PHONES_IGNORE_MOODS=1: the TV still sends each player's mood; the test phones do not redraw for it
    if (process.env.PHONES_IGNORE_MOODS) await p.evaluate(() => { if (window.phonePad.guitar) window.phonePad.guitar.mood = () => {}; });
    await p.evaluate(() => { window.__pgaps = []; let last = performance.now(); const tick = (now) => { if (now - last > 80) window.__pgaps.push([Math.round(now - last), document.body.dataset.skin]); last = now; requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    phones.push(p);
  }
  await game.waitForFunction(() => [...window.jukebox.known].filter((s) => s !== 99).length >= 2, null, { timeout: 15000, polling: 200 }).catch(() => {});
  const seats = await game.evaluate(() => [...window.jukebox.known].sort((a, b) => a - b));
  await game.waitForFunction(() => document.querySelectorAll("#wizard .wseats li.in").length === 2, null, { timeout: 5000, polling: 200 }).catch(() => {});
  const listed = await game.evaluate(() => [...document.querySelectorAll("#wizard .wseats li")].map((li) => `${li.className}:${li.textContent}`));
  check("the wizard shows both players joined", listed.length === 2 && listed.every((l) => l.startsWith("in:")), listed.join(" | "));
  check("both phones are seats on the TV", seats.includes(1) && seats.includes(2), `seats ${seats}`);
  const tags = await Promise.all(phones.map((p) => p.evaluate(() => document.getElementById("seatTag").textContent)));
  check("each phone says which player it is", tags[0] !== tags[1] && tags.every((t) => /Player [12]/.test(t)), tags.join(", "));
  // the phone: the guitar page (five frets in the game's colours) where the relay has it, else the plain pad's labels
  const guitar = await phones[0].evaluate(() => document.querySelectorAll("#neck .fret").length === 5);
  console.log(`phones got the ${guitar ? "guitar" : "plain pad"}`);
  if (guitar) {
    const frets = await phones[0].evaluate(() => [...document.querySelectorAll("#neck .fret")].map((f) => `${f.querySelector("small").textContent}:${f.dataset.button}`).join(" "));
    check("each phone is a guitar: green red yellow blue orange frets", frets === "GREEN:0 RED:1 YELLOW:3 BLUE:2 ORANGE:5", frets);
  } else {
    const faces = await phones[0].evaluate(() => [...document.querySelectorAll("#controls .key")].map((k) => k.textContent));
    for (const want of ["AGREEN", "BRED", "YYELLOW", "XBLUE", "RBORANGE", "LBSTAR"]) check(`phone button ${want} is labelled`, faces.includes(want), faces.join(" "));
  }
  await shot(game.page(), "2-both-joined.png");
  if (SHOT_DIR) await phones[0].screenshot({ path: join(SHOT_DIR, "3-phone.png") });

  // ------------------------------------------------------------ play
  await game.evaluate(() => {
    window.__gaps = [];
    let last = performance.now();
    const tick = (now) => { const a = window.jukebox.audio; if (window.jukebox.running && a) window.__gaps.push([+(a.now()).toFixed(2), Math.round(now - last)]); last = now; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    // which part of a frame is slow: the 3D stage, the flat canvas, or neither
    window.__slow = [];
    const J = window.jukebox;
    for (const [obj, name] of [[J.stage, "stage.draw"], [J.backend, "backend.draw"]]) {
      if (!obj) continue;
      const f = obj.draw.bind(obj);
      obj.draw = (...a) => { const t0 = performance.now(); const r = f(...a); const d = performance.now() - t0; if (d > 30) window.__slow.push(`${name} ${Math.round(d)}ms at ${J.audio ? J.audio.now().toFixed(2) : "?"}s`); return r; };
    }
  });
  if (process.env.TRACE) await browser.startTracing(page, { path: process.env.TRACE, screenshots: false,
    categories: ["devtools.timeline", "v8.execute", "toplevel", "disabled-by-default-v8.cpu_profiler"] });
  // The phones drive the menu: player 2's stick moves the ring off Start and back, then player 1's A presses Start.
  // a button on a phone by its gamepad name, on the guitar page (data-button) or the plain pad (its face letter)
  const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, Start: 9 };
  const keyAt = (p, name) => p.evaluate(([n, i]) => {
    const k = document.querySelector(`#controls [data-button="${i}"]`) || [...document.querySelectorAll("#controls .key")].find((el) => el.firstChild && el.firstChild.textContent === n);
    const r = k.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [name, BTN[name]]);
  const ringOn = () => game.evaluate(() => { const r = document.querySelector(".padring"); const f = document.activeElement;
    return { shown: !!r && !r.hidden, tag: r ? r.textContent : "", on: f ? (f.id || f.textContent.trim().slice(0, 24)) : null }; });
  const stick = async (p, dx, dy) => {
    const zone = await p.evaluate(() => { const r = document.querySelector("#controls .zone").getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    const cdp = await p.context().newCDPSession(p);
    const pt = (x, y) => [{ x, y, id: 1 }];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pt(zone[0], zone[1]) });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: pt(zone[0] + dx, zone[1] + dy) });
    await new Promise((r) => setTimeout(r, 200));
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await new Promise((r) => setTimeout(r, 250));
  };
  const [a1, a2] = [await keyAt(phones[0], "A"), await keyAt(phones[1], "A")];
  // with everyone in, the ring is already on Next (no press needed to find it)
  await game.waitForFunction(() => { const r = document.querySelector(".padring"); return r && !r.hidden; }, null, { timeout: 5000, polling: 100 }).catch(() => {});
  const first = await ringOn();
  check("with both phones in, the menu ring is on Next", first.shown && /^Next/.test(first.on), JSON.stringify(first));
  await wait(700);                                            // player 2's arrival redraws the screen; let it settle
  // measured AFTER the settle: the redraw moves the keys, and a tap aimed at where a key used to be lands on nothing (the flaky failure)
  const [x2, y2, x1] = [await keyAt(phones[1], "X"), await keyAt(phones[1], "Y"), await keyAt(phones[0], "X")];
  await phones[1].touchscreen.tap(...y2);                     // yellow: the button before
  await game.waitForFunction(() => { const r = document.querySelector(".padring"); return r && /Player 2/.test(r.textContent); }, null, { timeout: 3000, polling: 50 }).catch(() => {});
  const moved = await ringOn();
  check("the other phone's yellow moves the ring back a button, and takes the tag", moved.shown && moved.on === "Back" && /Player 2/.test(moved.tag), JSON.stringify(moved));
  await phones[1].touchscreen.tap(...x2); await wait(250);    // blue: the next one
  const back = await ringOn();
  check("and moves it back to Next", /^Next/.test(back.on), JSON.stringify(back));
  if (SHOT_DIR) await game.page().screenshot({ path: join(SHOT_DIR, "2b-pad-menu.png") });
  await wait(700);                                            // the screen's settle time
  await phones[0].touchscreen.tap(...a1);                     // A presses Next
  await game.waitForFunction(() => window.jukebox.wizard.state.step === "screen", null, { timeout: 5000, polling: 100 }).catch(() => {});
  check("A on Next goes to where's the picture", (await wiz()).step === "screen", JSON.stringify(await wiz()));
  let pressedAt;
  if (TV_DELAY_MS !== null) {
    pressedAt = Date.now();
    await game.locator("#wizard button", { hasText: "Keep the TV delay" }).click();
  } else if (LAG_MS > 0) {
    // Cast to a TV: the stick goes right to it, A starts the check, and both phones tap LAG_MS after each flash.
    await wait(700);
    await phones[0].touchscreen.tap(...x1); await wait(250);
    check("blue reaches 'Cast or mirrored to a TV'", /^Cast/.test((await ringOn()).on), JSON.stringify(await ringOn()));
    await phones[0].touchscreen.tap(...a1);
    await game.waitForFunction(() => window.jukebox.wizard.state.step === "check" && window.jukebox.wizard.state.beats, null, { timeout: 5000, polling: 50 });
    const { beats, wallMinusPerf } = await game.evaluate(() => ({ beats: window.jukebox.wizard.state.beats, wallMinusPerf: Date.now() - performance.now() }));
    if (SHOT_DIR) setTimeout(() => game.page().screenshot({ path: join(SHOT_DIR, "2c-tv-check.png") }).catch(() => {}), 2500);
    for (const b of beats) for (const [i, p] of phones.entries()) {
      const at = wallMinusPerf + b * 1000 + LAG_MS + (i ? 25 : -10) - 8;
      const dt = at - Date.now();
      if (dt > 2) await new Promise((r) => setTimeout(r, dt));
      p.touchscreen.tap(...(i ? a2 : a1)).catch(() => {});
    }
    await game.waitForFunction(() => window.jukebox.wizard.state.step === "done", null, { timeout: 8000, polling: 100 });
    const w = await wiz();
    check(`the TV check measures a TV ${LAG_MS} ms late`, w.cal && Math.abs(w.cal.ms - LAG_MS) <= 40, JSON.stringify({ cal: w.cal, taps: w.taps }));
    const set = await game.evaluate(() => Math.round(window.jukebox.tvDelay * 1000));
    check("and sets the TV delay to it", w.cal && set === w.cal.ms, `${set} ms`);
    await shot(game.page(), "2d-tv-checked.png");
    await wait(700);
    pressedAt = Date.now();
    await phones[0].touchscreen.tap(...a1);                   // A on "Let's play"
  } else {
    await wait(700);
    pressedAt = Date.now();
    await phones[0].touchscreen.tap(...a1);                   // A on "On this screen"
  }
  const waitLabel = await game.evaluate(() => document.getElementById("maction").textContent);
  const playedDelay = await game.evaluate(() => Math.round(window.jukebox.tvDelay * 1000));
  // Start waits for the 3D stage (up to 25 s); on the live site its models come over the network.
  await game.waitForFunction(() => window.jukebox.running === true, null, { timeout: 45000, polling: 200 });
  console.log(`Start to song: ${((Date.now() - pressedAt) / 1000).toFixed(1)} s (button said "${waitLabel}")`);
  if (process.env.TRACE) setTimeout(() => { globalThis.traced = browser.stopTracing().then(() => console.log("trace written")).catch((e) => console.log("trace", e.message)); }, Number(process.env.TRACE_MS || 9000));
  const setup = await game.evaluate(() => ({ split: window.jukebox.split, seats: [...window.jukebox.play.seats.keys()], level: window.jukebox.song.level, stage: !!window.jukebox.stage }));
  check("the 3D stage was ready when the song started", setup.stage);
  check("two phones get a highway each (split screen)", JSON.stringify(setup.split) === "[1,2]", JSON.stringify(setup));

  // where each fret is on each phone (CSS px), from the real buttons
  const BUTTON_FOR_LANE = ["A", "B", "Y", "X", "RB"];
  const spots = await Promise.all(phones.map(async (p) => { const out = []; for (const n of BUTTON_FOR_LANE) out.push(await keyAt(p, n)); return out; }));
  // PhonePad measures each phone's round trip (keyed by its 0-based seat) on the path its input takes; a tap is
  // sent half of that early. Clamped: a reading taken while a phone switches from the relay to its direct link
  // can be far off.
  const paths = await game.evaluate(() => [0, 1].map((i) => ({ rtt: window.jukebox.pads.rtt.get(i) ?? null, path: window.jukebox.pads.paths.get(i) ?? null })));
  const rtt = paths.map((p) => Math.max(0, Math.min(120, p.rtt ?? 40)));
  console.log(`phone links: ${paths.map((p, i) => `player ${i + 1} ${p.path} ${p.rtt === null ? "?" : Math.round(p.rtt)} ms`).join(", ")}`);
  // the song clock in wall time: Date.now() at song time 0 (every page of this browser shares the wall clock)
  const zero = await game.evaluate(() => {
    const a = [];
    for (let i = 0; i < 5; i++) a.push(Date.now() - window.jukebox.audio.now() * 1000);
    return a.sort((x, y) => x - y)[2];
  });
  const gems = await game.evaluate((s) => window.jukebox.gems.filter((g) => g.t < s).map((g) => ({ t: g.t, lane: g.lane, id: g.id })), PLAY_SECONDS);
  // Player 1 plays every gem; Player 2 lets every third one go, so the two highways must differ.
  const plan = [];
  for (const [i, g] of gems.entries()) {
    plan.push({ at: zero + g.t * 1000 + LAG_MS - rtt[0] / 2, phone: 0, lane: g.lane });
    if (i % 3 !== 2) plan.push({ at: zero + g.t * 1000 + LAG_MS - rtt[1] / 2, phone: 1, lane: g.lane });
  }
  plan.sort((a, b) => a.at - b.at);
  // Gems whose moment passed while the test was still reading the page are not pressed, and not counted against anyone.
  const late = Date.now() + 30;
  const gone = gems.filter((g) => zero + g.t * 1000 + LAG_MS - 40 < late).length;
  for (let i = plan.length - 1; i >= 0; i--) if (plan[i].at < late) plan.splice(i, 1);
  const tries = [0, 1].map((ph) => plan.filter((s) => s.phone === ph).length);
  console.log(`gems ${gems.length}, already gone before the first press ${gone}, presses planned p1 ${tries[0]} p2 ${tries[1]}`);
  const skipped = gems.filter((g, i) => i % 3 === 2 && zero + g.t * 1000 + LAG_MS - 40 >= late).length;
  let shotTaken = false, frames = null;
  for (const step of plan) {
    const dt = step.at - Date.now();
    if (dt > 2) await wait(dt - 1);
    step.sent = Date.now() - step.at;
    const [x, y] = spots[step.phone][step.lane];
    phones[step.phone].touchscreen.tap(x, y).catch(() => {});   // not awaited: a chord's notes go together
    if (!shotTaken && step.at - zero > PLAY_SECONDS * 500) {
      shotTaken = true;
      frames = game.evaluate(() => new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else r(n / 2); }; requestAnimationFrame(f); }));
      const mid = await game.evaluate(() => ({ stats: window.jukebox.stage && window.jukebox.stage.stats(), body: document.body.className }));
      check("the stage draws two highways, each with its own gems", mid.stats && mid.stats.split === 2 && mid.stats.halves.length === 2 && mid.stats.halves.every((h) => h.gems >= 0),
        JSON.stringify(mid.stats && { split: mid.stats.split, halves: mid.stats.halves, backend: mid.stats.backend }));
      check("the fret catchers are the 3D model", mid.stats && mid.stats.catchers === "model");
      check("the guitarist is played by the new model", mid.stats && mid.stats.parts.guitar.body === "puppet");
      check("the bassist is played by the new model", mid.stats && mid.stats.parts.bass.body === "puppet");
      check("the drummer is played by the new model", mid.stats && mid.stats.parts.drums.body === "puppet");
      check("the keyboard is played by the new model", mid.stats && mid.stats.parts.keys.body === "keyist");
      check("the page is in split-screen mode", /\bsplit\b/.test(mid.body), mid.body);
      await shot(game.page(), "4-two-highways.png");
    }
  }
  await wait(1500 + LAG_MS);
  const fps = frames ? await frames : null;
  const mid = await game.evaluate(() => {
    const out = {};
    for (const [id, s] of window.jukebox.play.seats) out[id] = { score: s.score, hits: s.hits, settled: s.settled.size, combo: s.bestCombo };
    return { seats: out, quality: window.jukebox.stage ? window.jukebox.stage.quality : null };
  });
  console.log(JSON.stringify(mid), `fps ${fps}`);
  const lateTaps = plan.filter((p) => p.sent > 30).map((p) => `${((p.at - zero) / 1000).toFixed(2)}s p${p.phone + 1} +${p.sent}ms`);
  console.log(`taps sent over 30 ms late: ${lateTaps.length}${lateTaps.length ? ` (${lateTaps.slice(0, 12).join(", ")})` : ""}`);
  const gaps = await game.evaluate(() => window.__gaps.filter(([, g]) => g > 40));
  console.log(`phone frames over 80 ms: ${JSON.stringify(await Promise.all(phones.map((p) => p.evaluate(() => window.__pgaps))))}`);
  console.log(`TV frames over 40 ms: ${gaps.length}${gaps.length ? ` (${gaps.slice(0, 12).map(([t, g]) => `${g}ms at ${t}s`).join(", ")})` : ""}`);
  // the song time a frame is logged at is when it finally came, so a freeze began `g` ms before it
  const freezes = gaps.filter(([t, g]) => t - g / 1000 >= 0 && g > 250);
  console.log("frames over 20 ms (app frame: input/draw/hud) and stage draws over 25 ms: " + JSON.stringify(await game.evaluate(() => window.__prof)));
  const firstNote = gems.length ? gems[0].t : 0;
  const afterNote = gaps.filter(([t, g]) => t - g / 1000 >= firstNote - 0.2 && g > 50);
  console.log(`COUCHSTAT over50=${afterNote.length} max=${afterNote.reduce((m, [, g]) => Math.max(m, g), 0)} fps=${fps}`);
  console.log(`TV frames over 50 ms from the first note on: ${afterNote.length}${afterNote.length ? ` (${afterNote.slice(0, 8).map(([t, g]) => `${g}ms at ${t}s`).join(", ")})` : ""}`);
  // The 50 ms gate is measured TV-only on the real card (tools/gaps.py): here two phone pages run in the same Chrome and share the TV's GPU
  // process, so their own animations land as frames of 80-170 ms on the TV in the first half second (PHONES_NO_ANIM=1 halves them).
  // A real couch has the phones on their own devices. What this test still refuses is a stall a player would feel.
  const feel = afterNote.filter(([, g]) => g > 200);
  check("no TV frame over 200 ms from the first note on (the 50 ms gate is tools/gaps.py, TV-only)", feel.length === 0, feel.map(([t, g]) => `${g}ms at ${t}s`).join(", "));
  check("the TV never freezes for more than a quarter second while the song plays", freezes.length === 0, freezes.map(([t, g]) => `${g}ms at ${t}s`).join(", "));
  console.log(`first gems at ${gems.slice(0, 6).map((g) => g.t.toFixed(2)).join(", ")}`);
  console.log(`slow draws: ${(await game.evaluate(() => window.__slow)).slice(0, 12).join(", ") || "none"}`);
  const p1 = mid.seats[1], p2 = mid.seats[2];
  const caught = (s) => s.hits.perfect + s.hits.great + s.hits.good;
  const uncorrected = LAG_MS > 0 && Math.abs(playedDelay - LAG_MS) > 40;
  if (uncorrected) {
    check(`with the TV ${LAG_MS} ms late and no delay set, presses are lost`, caught(p1) < tries[0] * 0.8, `${caught(p1)} of ${tries[0]}`);
  } else check("player 1 scored from their phone", p1 && p1.score > 0 && caught(p1) >= tries[0] * 0.95, `${caught(p1)} of ${tries[0]} presses caught, ${JSON.stringify(p1)}`);
  if (!uncorrected) check("player 2 scored from their phone", p2 && p2.score > 0 && caught(p2) >= tries[1] * 0.95, `${caught(p2)} of ${tries[1]} presses caught, ${JSON.stringify(p2)}`);
  if (!uncorrected) check("player 2's skipped gems were missed on player 2's highway only", p2 && p1 && p2.hits.miss >= skipped * 0.8 && p1.hits.miss < p2.hits.miss,
    `p1 missed ${p1 && p1.hits.miss}, p2 missed ${p2 && p2.hits.miss}, p2 skipped ${skipped}`);
  check("the split screen keeps a playable frame rate", fps === null || fps >= 30, `${fps} fps, stage quality ${mid.quality}`);

  // the HUD: a card per player, each over its own half
  const cards = await game.evaluate(() => [...document.querySelectorAll("#hudseats .card")].map((c) => { const r = c.getBoundingClientRect(); return { name: c.querySelector(".name").textContent, x: r.left + r.width / 2, top: Math.round(r.top), score: parseFloat(getComputedStyle(c.querySelector(".score")).fontSize) }; }));
  check("score cards are big and down by the highways, clear of the stage", cards.length === 2 && cards.every((c) => c.top > 1080 * 0.6 && c.score >= 44), JSON.stringify(cards));
  check("a score card over each highway", cards.length === 2 && cards[0].x < 960 && cards[1].x > 960, JSON.stringify(cards));

  // ------------------------------------------------------------ pause and resume from a phone
  const startKey = await keyAt(phones[1], "Start");
  await phones[1].touchscreen.tap(...startKey);
  await game.waitForFunction(() => window.jukebox.paused === true, null, { timeout: 5000, polling: 100 }).catch(() => {});
  check("a phone's Start pauses the song", await game.evaluate(() => window.jukebox.paused === true));
  // the bar is put away by the game's guard (a style rule in the arcade page): wait on that state, up to 1.5 s, not on a fixed time
  await page.waitForFunction(() => getComputedStyle(document.getElementById("arcBar")).visibility === "hidden", null, { timeout: 1500, polling: 25 }).catch(() => {});
  check("paused: the arcade's Close stays away, so one tap cannot throw the song away", await page.evaluate(() => getComputedStyle(document.getElementById("arcBar")).visibility === "hidden"));
  const bKey = await keyAt(phones[1], "B");
  await phones[1].touchscreen.tap(...bKey);
  await game.waitForFunction(() => window.jukebox.paused === false, null, { timeout: 5000, polling: 100 }).catch(() => {});
  check("its B resumes", await game.evaluate(() => window.jukebox.paused === false));
  await page.waitForFunction(() => getComputedStyle(document.getElementById("arcBar")).visibility === "hidden", null, { timeout: 1500, polling: 25 }).catch(() => {});
  check("while the song plays there is no Close to hit by accident", await page.evaluate(() => getComputedStyle(document.getElementById("arcBar")).visibility === "hidden"));

  // ------------------------------------------------------------ the end
  await game.evaluate(() => document.getElementById("quit").click());
  await wait(500);
  const asked = await game.evaluate(() => ({ running: window.jukebox.running, label: document.getElementById("quit").textContent }));
  check("one tap on Stop does not end a two-player song; it asks first", asked.running && /end for both/i.test(asked.label), JSON.stringify(asked));
  if (asked.running) await game.evaluate(() => document.getElementById("quit").click());
  await game.waitForFunction(() => !document.getElementById("results").hidden, null, { timeout: 10000, polling: 200 });
  const board = await game.evaluate(() => [...document.querySelectorAll("#scoreboard li b")].map((b) => b.textContent));
  check("both players are on the results", board.includes("Player 1") && board.includes("Player 2"), board.join(", "));
  const hint = await game.evaluate(() => { const h = document.getElementById("delayhint"); return h.hidden ? null : { text: h.querySelector("span").textContent, button: h.querySelector("button").textContent }; });
  console.log(`delay hint: ${hint ? `${hint.text} [${hint.button}]` : "none"}`);
  if (uncorrected) {
    const want = LAG_MS - playedDelay;
    const got = hint && Number((hint.button.match(/(\d+) ms/) || [])[1]);
    check(`the results offer a TV delay near ${LAG_MS} ms`, hint && Math.abs(got - LAG_MS) <= 30, JSON.stringify(hint));
    if (hint) {
      await game.click("#delayhint button");
      const set = await game.evaluate(() => Math.round(window.jukebox.tvDelay * 1000));
      check("one press sets it", set === got, `${set} ms`);
    }
  // the test's presses cross a real relay, so on a busy machine they can truly land a few frames late; the exact
  // threshold is unit-tested (tvdelay.test.mjs), and here only a TV-sized delay would be wrong
  } else check("no TV-sized delay is offered when the presses were on time", hint === null || Number((hint.text.match(/(\d+) ms/) || [])[1]) < 90, JSON.stringify(hint));
  if (!uncorrected) {
    const won = await game.evaluate(() => ({ title: document.getElementById("resulttitle").textContent, sub: document.getElementById("resultsub").textContent }));
    check("the results say who won, and by how much", won.title === "Player 1 wins!" && /^by [\d,]+ points$/.test(won.sub), JSON.stringify(won));
  }
  await wait(250);
  check("on the results the arcade's Close is back", await page.evaluate(() => getComputedStyle(document.getElementById("arcBar")).visibility !== "hidden"));
  await shot(game.page(), "5-results.png");
  await phones[0].touchscreen.tap(...a1);                     // the ring comes up on Play it again
  await new Promise((r) => setTimeout(r, 300));
  const onResults = await ringOn();
  check("on the results a phone's A lands on Play it again", onResults.shown && onResults.on === "again", JSON.stringify(onResults));
  await phones[0].touchscreen.tap(...(await keyAt(phones[0], "B")));
  await game.waitForFunction(() => !document.getElementById("join").hidden, null, { timeout: 5000, polling: 100 }).catch(() => {});
  check("B goes back to the menu", await game.evaluate(() => !document.getElementById("join").hidden));
  check("the TV page had no errors", errors.length === 0, errors.join(" | "));
} finally {
  if (process.env.TRACE) { for (let i = 0; i < 600 && !globalThis.traced; i++) await wait(100); await globalThis.traced; }
  await browser.close();
}
const failed = results.filter((r) => !r.ok);
console.log(`couch: ${results.length} checks, ${failed.length} failed.`);
process.exit(failed.length ? 1 : 0);
