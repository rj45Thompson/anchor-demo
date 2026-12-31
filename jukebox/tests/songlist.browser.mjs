// The song list opened before the songs are read (a slow line, a quick thumb): it says so, fills by itself when they arrive, and a pick then works. It used to stay empty until it was closed and opened again.
//   node jukebox/tests/songlist.browser.mjs [screenshot-dir]
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join, extname, normalize } from "node:path";
import { suite } from "./harness.mjs";

const require = createRequire(process.env.PW ? join(process.env.PW, "x.js") : import.meta.url);
let chromium;
try { ({ chromium } = require("playwright-core")); } catch { ({ chromium } = require("playwright")); }
const CHROME = process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const root = process.env.JUKE_ROOT || join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SHOTS = process.argv[2] || null, t = suite("song list opened early");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".glb": "model/gltf-binary" };
let letGo = null, fail = false;   // the list of songs is held back until the test lets it go
const server = createServer(async (req, res) => {
  const rel = normalize(decodeURIComponent(req.url.split("?")[0])).replace(/^(\.\.[/\\])+/, "");
  if (rel.replaceAll("\\", "/").endsWith("songs/music/credits.json")) { await new Promise((r) => { letGo = r; }); if (fail) { res.writeHead(503); res.end("busy"); return; } }
  const file = join(root, /[/\\]$/.test(rel) ? `${rel}index.html` : rel);
  try { const body = await readFile(file); res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream" }); res.end(body); }
  catch { res.writeHead(404); res.end("not found"); }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const browser = await chromium.launch({ executablePath: CHROME, args: ["--use-angle=d3d11", "--enable-gpu", "--mute-audio"] });
const list = () => ({ open: !document.getElementById("songpick").hidden, cards: document.querySelectorAll("#songgrid button").length, songs: document.getElementById("songsel").options.length, says: document.getElementById("songgrid").innerText.trim(), focus: document.activeElement?.dataset?.id || document.activeElement?.id || "", current: document.querySelector('#songgrid [aria-current="true"]')?.dataset.id || "", value: document.getElementById("songsel").value });
for (const [width, height] of [[1280, 720], [390, 844]]) {
  const page = await (await browser.newContext({ viewport: { width, height } })).newPage(), at = `${width}x${height}: `; letGo = null; fail = false;
  await page.goto(`http://127.0.0.1:${server.address().port}/jukebox/?backend=gl&stage=keep&notap=1`, { waitUntil: "domcontentloaded" });
  for (let i = 0; i < 300 && !letGo; i++) await page.waitForTimeout(100);
  await page.evaluate(() => document.getElementById("pickbtn").click());
  const early = await page.evaluate(list); t.check(at + "opened early it says it is loading", early.open && !early.songs && /loading/i.test(early.says), JSON.stringify(early)); t.eq(at + "the focus is on Close, so a gamepad or a keyboard can leave", early.focus, "songclose");
  if (SHOTS) await page.screenshot({ path: join(SHOTS, `songlist-early-${width}.png`) });
  letGo(); await page.waitForFunction(() => window.jukebox && window.jukebox.bundle, null, { timeout: 60000, polling: 100 });
  const full = await page.evaluate(list); t.check(at + "the open list fills when the songs arrive", full.open && full.songs > 3 && full.cards === full.songs && !/loading/i.test(full.says), JSON.stringify(full).slice(0, 200)); t.eq(at + "the marked song is the chosen one", full.current, full.value);
  await page.waitForFunction(() => document.getElementById("fsBack"), null, { timeout: 20000 }).catch(() => {}); await page.waitForTimeout(3500);   // BACK looks for a free place a few times in its first seconds
  const over = await page.evaluate(() => { const shown = (e) => e && e.getClientRects().length && getComputedStyle(e).visibility !== "hidden", cards = [...document.querySelectorAll("#songgrid button")].map((c) => c.getBoundingClientRect()); return { back: !!document.getElementById("fsBack"), hit: ["fsBack", "fsTab", "songclose"].filter((id) => { const e = document.getElementById(id); if (!shown(e)) return false; const r = e.getBoundingClientRect(); return cards.some((c) => r.left < c.right && r.right > c.left && r.top < c.bottom && r.bottom > c.top); }) }; });
  t.check(at + "no button of the page lies over a song card (BACK did, upright)", over.back && !over.hit.length, JSON.stringify(over));
  if (SHOTS) await page.screenshot({ path: join(SHOTS, `songlist-full-${width}.png`) });
  const want = await page.evaluate(() => { const b = [...document.querySelectorAll("#songgrid button")].find((q) => q.getAttribute("aria-current") !== "true"); b.click(); return b.dataset.id; });
  await page.waitForFunction((id) => window.jukebox.bundle?.id === id, want, { timeout: 60000, polling: 100 }).catch(() => {});
  const after = await page.evaluate(list); t.check(at + "a pick closes the list and is the song", !after.open && after.value === want && await page.evaluate(() => window.jukebox.bundle.id) === want, JSON.stringify(after).slice(0, 200));
  await page.context().close();
}
{ const page = await (await browser.newContext({ viewport: { width: 844, height: 390 } })).newPage(); letGo = null; fail = true;
  await page.goto(`http://127.0.0.1:${server.address().port}/jukebox/?backend=gl&stage=keep&notap=1`, { waitUntil: "domcontentloaded" }); for (let i = 0; i < 300 && !letGo; i++) await page.waitForTimeout(100);
  await page.evaluate(() => document.getElementById("pickbtn").click()); letGo(); await page.waitForTimeout(2500);
  const s = await page.evaluate(list); t.check("the songs cannot be read: the list says so and does not go on loading", s.open && !/loading/i.test(s.says) && s.says.length > 10, JSON.stringify(s)); await page.context().close(); }
await browser.close(); server.close(); t.done();
