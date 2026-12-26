// Stills of the end screen, both formats: 5 stars, 1 star, and 4 players, reached with ?test=1 (autoplay at a hit rate, jump to 10 s before the end).
//   node jukebox/tools/endstills.mjs <checkout-root> <out-prefix>      (env PW, CHROME; browser turn)
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { join, extname } from "node:path";
const require = createRequire(process.env.PW ? pathToFileURL(join(process.env.PW, "x.js")).href : import.meta.url);
let pw; try { pw = require("playwright-core"); } catch { pw = require("playwright"); }
const ROOT = process.argv[2], OUT = process.argv[3], LIVE = "https://rj45thompson.github.io/anchor-demo/";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".glb": "model/gltf-binary", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav" };
const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
const CASES = [["5stars", "hit=1&end=1"], ["95pct", "hit=0.96&end=1"], ["1star", "hit=0.3&end=1"], ["4players", "hit=0.9&end=1&players=4"]];
const only = process.env.ONLY ? process.env.ONLY.split(",") : null;
try {
  for (const [fmt, vp] of [["844x390", { width: 844, height: 390 }], ["667x375", { width: 667, height: 375 }], ["390x844", { width: 390, height: 844 }], ["360x640", { width: 360, height: 640 }]]) {
    for (const [name, q] of CASES) {
      if (only && !only.includes(name)) continue;
      if (process.env.FMT && !process.env.FMT.split(",").includes(fmt)) continue;
      if (name === "1star" && !/^(844x390|390x844)$/.test(fmt)) continue;
      const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
      await ctx.route(LIVE + "**", async (route) => {
        let rel = decodeURIComponent(new URL(route.request().url()).pathname.slice("/anchor-demo/".length)); if (!rel || rel.endsWith("/")) rel += "index.html";
        try { await route.fulfill({ status: 200, body: await readFile(join(ROOT, rel)), contentType: TYPES[extname(rel)] || "application/octet-stream" }); } catch { await route.fulfill({ status: 404, body: "not found" }); }
      });
      const page = await ctx.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
      try {
        await page.goto(`${LIVE}jukebox/?wizard=off&test=1&${q}`);
        await page.waitForFunction(() => window.jukebox?.bundle && window.jukebox.backend && window.jukebox.test, null, { timeout: 90000, polling: 250 });
        if (name === "4players") { await page.waitForTimeout(1500); await page.evaluate(() => [...document.getElementById("modes").children].find((b) => /band party/i.test(b.textContent)).click()); await page.waitForTimeout(400); }
        else await page.keyboard.press("KeyK");
        await page.waitForFunction(() => { const b = document.getElementById("maction"); return b && !b.disabled; }, null, { timeout: 60000 });
        await page.evaluate(() => document.getElementById("maction").click());
        await page.waitForFunction(() => window.jukebox.running === true, null, { timeout: 60000 });
        await page.waitForFunction(() => window.jukebox.running === false && document.body.dataset.screen === "results", null, { timeout: 90000, polling: 250 });
        await page.waitForTimeout(4500);
        const st = await page.evaluate(() => window.jukebox.test.state());
        const real = await page.evaluate(() => { const rows = [...window.jukebox.play.seats.values()]; return rows.length === 1 ? Math.round(rows[0].score).toLocaleString() : null; });
        console.log(`${fmt} ${name}: ${st.verdict.slice(0, 120)} | errors ${errors.length}${errors.length ? " " + JSON.stringify([...new Set(errors)].slice(0, 3)) : ""}`);
        const lay = await page.evaluate((real) => {
          const W = innerWidth, H = innerHeight, r = (el) => { const b = el.getBoundingClientRect(); return { x: b.left, y: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
          const board = r(document.getElementById("results")), inside = (b) => b.x >= -0.5 && b.y >= -0.5 && b.r <= W + 0.5 && b.b <= H + 0.5;
          const items = [...document.querySelectorAll("#again, #back, #scoreboard li, #resulttitle")].map((el) => [el.id || el.tagName, r(el)]);
          const bad = items.filter(([, b]) => !inside(b) || b.b > board.b - 6 || b.r > board.r - 6).map(([n, b]) => `${n}:${Math.round(b.x)},${Math.round(b.y)},${Math.round(b.r)},${Math.round(b.b)}`);
          const heads = ["guitar", "bass", "drums", "keys", "vocals"].map((p) => { try { return [p, window.jukebox.stage.headOnScreen(p, W, H)]; } catch { return [p, null]; } }).filter(([, h]) => h);
          const under = heads.filter(([, h]) => h.x >= board.x && h.x <= board.r && h.y >= board.y && h.y <= board.b).map(([p]) => p);
          const lis = [...document.querySelectorAll("#scoreboard li")].filter((li) => li.offsetParent), rowBad = [];
          for (const li of lis) {
            const lb = r(li);
            if (li.scrollHeight > li.clientHeight + 1) rowBad.push(`scrollHeight ${li.scrollHeight}>${li.clientHeight}`);
            if (lb.h < (W < H ? 43.5 : 33.5)) rowBad.push(`row ${Math.round(lb.h)} px high`);
            for (const c of li.querySelectorAll("b, .pts, .rank, .detail")) { if (!c.offsetParent) continue; const cb = r(c); if (cb.y < lb.y - 0.5 || cb.b > lb.b + 0.5 || cb.x < lb.x - 0.5 || cb.r > lb.r + 0.5) rowBad.push(`${c.className || c.tagName} outside its row`); }
          }
          const small = [...document.querySelectorAll("#results h1, #results .resultsub, #results .verdict *, #results .scoreboard *, #results .controls button")].filter((e) => e.offsetParent && e.textContent.trim() && e.children.length === 0 && parseFloat(getComputedStyle(e).fontSize) < 13).map((e) => `${e.textContent.trim().slice(0, 12)}:${getComputedStyle(e).fontSize}`);
          const rows = lis.length;
          const solo = !document.getElementById("results").classList.contains("versus");
          const shownScore = (document.querySelector("#verdict .count") || {}).textContent, scoreVisible = !!document.querySelector("#verdict .count")?.offsetParent;
          const ctrl = [...document.querySelectorAll("#results .controls button")].map(r), sideBySide = ctrl.length === 2 && Math.abs(ctrl[0].y - ctrl[1].y) < 4;
          const starsPx = parseFloat(getComputedStyle(document.querySelector("#verdict .stars i") || document.body).fontSize);
          if (solo && real !== null && shownScore !== real) rowBad.push(`score shows ${shownScore}, real ${real}`);
          if (solo) { if (!scoreVisible) rowBad.push("solo score not visible"); if (!sideBySide) rowBad.push("buttons not side by side"); }
          return { solo, shownScore, starsPx, rows, rowBad, small, vw: W, vh: H, board: [Math.round(board.x), Math.round(board.y), Math.round(board.r), Math.round(board.b)], boardW: Math.round(board.w / W * 100) + "%", bad, headsUnderBoard: under, heads: heads.map(([p, h]) => `${p}@${Math.round(h.x)},${Math.round(h.y)}`) };
        }, real);
        console.log(`   layout ${fmt} ${name}: ${lay.bad.length || lay.headsUnderBoard.length || lay.rowBad.length || lay.small.length ? "FAIL" : "ok"} solo ${lay.solo} score ${lay.shownScore} stars ${lay.starsPx}px rows ${lay.rows} rowBad ${JSON.stringify(lay.rowBad)} fontsUnder13 ${JSON.stringify(lay.small)} board ${JSON.stringify(lay.board)} (${lay.boardW} wide) outside/over-edge: ${JSON.stringify(lay.bad)} heads under board: ${JSON.stringify(lay.headsUnderBoard)} heads ${JSON.stringify(lay.heads)}`);
        await page.screenshot({ path: `${OUT}-${name}-${fmt}.png` });
      } catch (e) { console.log(`${fmt} ${name}: FAILED ${e.message.split("\n")[0]}`); }
      await ctx.close();
    }
  }
} finally { await browser.close(); }
