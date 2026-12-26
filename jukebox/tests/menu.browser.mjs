// The join screen at the sizes it must read at (phone on its side, upright, desktop): the top bar, the modes, the card
// and the big button never cover each other or leave the screen, every mode's button is live, a song without a
// recording says so, and "Share its sound" with nobody seated does not just refuse.
//   node jukebox/tests/menu.browser.mjs [screenshot-dir]
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join, extname, normalize } from "node:path";

const require = createRequire(process.env.PW ? join(process.env.PW, "x.js") : import.meta.url);
let chromium;
try { ({ chromium } = require("playwright-core")); } catch { ({ chromium } = require("playwright")); }
const CHROME = process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const root = process.env.JUKE_ROOT || join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SHOT_DIR = process.argv[2] || null;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".glb": "model/gltf-binary" };
const server = createServer(async (req, res) => {
  const rel = normalize(decodeURIComponent(req.url.split("?")[0])).replace(/^(\.\.[/\\])+/, "");
  const file = join(root, /[/\\]$/.test(rel) ? `${rel}index.html` : rel);
  try { const body = await readFile(file); res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream" }); res.end(body); }
  catch { res.writeHead(404); res.end("not found"); }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const browser = await chromium.launch({ executablePath: CHROME, args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--autoplay-policy=no-user-gesture-required"] });
const checks = [], errors = [];
for (const [width, height] of [[1280, 720], [844, 390], [740, 360], [390, 844]]) {
  const touch = width < 900;
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/jukebox/?backend=gl&stage=keep&notap=1`);
  await page.waitForFunction(() => window.jukebox && window.jukebox.bundle && window.jukebox.backend && window.jukebox.duet, null, { timeout: 90000, polling: 250 });
  const modes = await page.evaluate(() => document.querySelectorAll("#modes button").length);
  checks.push([`${width}x${height}: a button for every mode`, modes >= 5, `${modes}`]);
  const bad = [];
  for (let i = 0; i < modes; i++) {
    bad.push(...await page.evaluate((i) => {
      document.querySelectorAll("#modes button")[i].click();
      // What a player sees: the infocard counts only when it shows something (upright on a phone it is an empty frame), the menu row by its visible buttons.
      const union = (els) => { const rs = els.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0); return rs.length ? { left: Math.min(...rs.map((r) => r.left)), top: Math.min(...rs.map((r) => r.top)), right: Math.max(...rs.map((r) => r.right)), bottom: Math.max(...rs.map((r) => r.bottom)) } : null; };
      const boxes = [[".topbar", document.querySelector(".topbar").getBoundingClientRect()], ["#modes", document.querySelector("#modes").getBoundingClientRect()]];
      const card = document.querySelector("#infocard"); if (card && card.innerText.trim()) boxes.push(["#infocard", card.getBoundingClientRect()]);
      const nav = union([...document.querySelectorAll(".menunav button")].filter((b) => b.offsetParent)); if (nav) boxes.push([".menunav", nav]);
      const out = [], mode = document.getElementById("mtitle").textContent;
      for (const [q, r] of boxes) if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(`${mode}: ${q} off screen`);
      for (let a = 0; a < boxes.length; a++) for (let b = a + 1; b < boxes.length; b++) {
        const [p, x] = boxes[a], [q, y] = boxes[b];
        if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1) out.push(`${mode}: ${p} over ${q}`);
      }
      if (document.getElementById("maction").disabled) out.push(`${mode}: its button is dead`);
      return out;
    }, i));
  }
  checks.push([`${width}x${height}: menu fits, nothing overlaps, no dead button`, bad.length === 0, bad.join("; ")]);
  await page.evaluate(() => document.body.classList.add("optsopen"));   // the part, level and credits controls are folded under OPTIONS (front.js)
  if (touch) {
    const small = await page.evaluate(() => [...document.querySelectorAll("#parts button, #levels button, #pickbtn, #optbtn")]
      .filter((b) => b.getBoundingClientRect().height < 39.5).length);
    checks.push([`${width}x${height}: part, level and song controls are 40px to the finger`, small === 0, `${small} smaller`]);
  }
  // Credits open as a sheet of their own, with a solid back and a Close button.
  const credits = await page.evaluate(() => {
    const d = document.querySelector("details.credits"), sum = d && d.querySelector("summary");
    if (!sum || !sum.getClientRects().length) return "no Credits to tap";
    sum.click();
    const sheet = d.querySelector(".sheet"), close = d.querySelector(".close");
    if (!sheet || !close) return "no sheet or no Close";
    const r = sheet.getBoundingClientRect(), alpha = getComputedStyle(sheet).backgroundColor;
    if (r.left < 0 || r.top < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) return "sheet off screen";
    if (/rgba\(.*,\s*0?\.\d+\)|transparent/.test(alpha)) return `see-through back ${alpha}`;
    for (const [x, y] of [[r.left + 8, r.top + 8], [r.right - 8, r.bottom - 8], [r.left + r.width / 2, r.top + r.height / 2]]) {
      { const hit = document.elementFromPoint(x, y); if (!sheet.contains(hit)) return `something lies over the sheet: ${hit && (hit.id || hit.className || hit.tagName)} at ${Math.round(x)},${Math.round(y)}`; }
    }
    const c = close.getBoundingClientRect();
    if (c.bottom > innerHeight || c.height < 39.5) return "Close is off screen or tiny";
    close.click();
    return d.open ? "Close does not close it" : "";
  });
  checks.push([`${width}x${height}: Credits open on their own sheet and close`, credits === "", credits]);
  // The results' two buttons are on the screen without scrolling.
  await page.evaluate(() => { document.querySelector("#parts [data-part=guitar]").click(); document.querySelectorAll("#modes button")[0].click(); document.getElementById("maction").click(); });
  await page.waitForFunction(() => window.jukebox.running && window.jukebox.audio.now() > 0.3, null, { timeout: 60000, polling: 250 });
  await page.evaluate(() => { const b = document.getElementById("quit"); b.click(); if (window.jukebox.running) b.click(); });
  await page.waitForTimeout(1800);
  const below = await page.evaluate(() => ["again", "back"].filter((id) => document.getElementById(id).getBoundingClientRect().bottom > innerHeight));
  checks.push([`${width}x${height}: results buttons are on the screen`, below.length === 0, below.join(",")]);
  if (SHOT_DIR) await page.screenshot({ path: join(SHOT_DIR, `results_${width}x${height}.png`), timeout: 180000 });
  await page.evaluate(() => document.getElementById("back").click());
  if (width === 1280) {
    const help = await page.evaluate(async () => {
      const seen = (id) => document.getElementById(id).getClientRects().length > 0;
      const wait = () => new Promise((r) => setTimeout(r, 300));
      document.querySelectorAll("#modes button")[0].click();
      await wait();
      const out = { card: seen("infocard"), button: seen("helpbtn") };
      if (out.button) { document.getElementById("helpbtn").click(); await wait(); out.opens = seen("infocard"); document.getElementById("helpbtn").click(); await wait(); out.closes = !seen("infocard"); }
      return out;
    });
    checks.push(["on a TV, after a song has been played, help is behind How to play and off the guitarist", !help.card && help.button && help.opens && help.closes, JSON.stringify(help)]);
  }
  if (width === 1280) {
    const songs = await page.evaluate(() => ({
      duet: [...document.querySelectorAll("#duet [data-id=song] option")].map((o) => o.textContent),
      band: [...document.querySelectorAll("#songsel option")].map((o) => o.value),
    }));
    checks.push(["every Duet song has its recording (none says 'no recording yet')", songs.duet.length === 4 && songs.duet.every((t) => !/no recording/.test(t)), songs.duet.join(" | ")]);
    const listed = await page.evaluate(() => [...document.querySelectorAll("details.credits li")].map((l) => l.textContent).join("\n"));
    checks.push(["the credit screen lists every recording and the rock tracks", ["Marine Band", "Navy Band", "Gateway Brass", "Electric Rock", "Steel Commander", "Ragnar Random"].every((k) => listed.includes(k)), listed.slice(-400)]);
    const here = JSON.parse(await readFile(join(root, "jukebox/songs/music/credits.json"))).filter((m) => !m.waiting).map((m) => m.id);
    checks.push(["songs still waiting for a recording are not offered", songs.band.join(",") === here.join(","), songs.band.join(",")]);
    await page.evaluate(() => {
      navigator.mediaDevices.getDisplayMedia = () => Promise.reject(new Error("closed"));
      document.getElementById("ytplay").click();
    });
    await page.waitForTimeout(400);
    const note = await page.evaluate(() => document.getElementById("ytnote").textContent);
    checks.push(["sharing with nobody seated takes a seat instead of refusing", !/Take a seat/.test(note), note]);
  }
  if (width === 1280) {
    // every part plays: the drum pads are labelled and nothing throws
    for (const part of ["drums", "bass"]) {
      const before = errors.length;
      await page.evaluate((part) => {
        document.querySelector(`#parts [data-part=${part}]`).click();
        document.querySelectorAll("#modes button")[0].click();
        document.getElementById("maction").click();
      }, part);
      await page.waitForFunction(() => window.jukebox.running && window.jukebox.audio.now() > 0.3, null, { timeout: 60000, polling: 250 });
      await page.waitForTimeout(1500);
      checks.push([`${part} plays without errors`, errors.length === before, [...new Set(errors.slice(before))].join(" | ")]);
      await page.evaluate(() => { const b = document.getElementById("quit"); b.click(); if (window.jukebox.running) b.click(); });
      await page.evaluate(() => document.getElementById("back").click());
    }
  }
  if (SHOT_DIR) await page.screenshot({ path: join(SHOT_DIR, `menu_${width}x${height}.png`), timeout: 180000 });
  await context.close();
}
checks.push(["no page errors", errors.length === 0, errors.join(" | ")]);
await browser.close();
server.close();
let failed = 0;
for (const [name, ok, detail] of checks) { if (!ok) failed++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : ` -- ${detail}`}`); }
console.log(`${checks.length} checks, ${failed} failed.`);
process.exit(failed ? 1 : 0);
