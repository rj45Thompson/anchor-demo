// Upright: "YOUR SERVE" and a pop-up SUPER SLAM! keep out of the score plate and the big screen at the top.
// usage: node hud_free.test.mjs <playwright-core index.mjs> <base url>
const [pw, base] = process.argv.slice(2); const { chromium } = await import(pw.startsWith("file:") ? pw : "file:///" + pw.replace(/\\/g, "/"));
const b = await chromium.launch({ channel: "chrome", args: ["--use-gl=angle", "--enable-unsafe-swiftshader"] });
try {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, userAgent: "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36" });
  const p = await c.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(`${base}/volley/index.html?autostart=1`);
  await p.waitForFunction(() => window.__slam && window.__slam.screen === "play" && window.__slam.hud().hintY > 0, null, { timeout: 90000 });
  const a = await p.evaluate(() => ({ ...window.__slam.hud(), H: window.__slam.look().H }));
  console.log("hint", JSON.stringify(a));
  if (process.env.OUT) await p.screenshot({ path: process.env.OUT + "_serve.png" });
  if (!(a.hintY > a.H * 0.5 && a.hintY > a.b + 200)) throw new Error("hint is up at the board: " + JSON.stringify(a));
  await p.evaluate(() => { const b = window.__slam.m.ball; b.y = 14; b.z = -9; window.__slam.superNow(0); });   /* a high ball far up the court: its word is born at the top of the screen */
  await p.waitForFunction(() => window.__slam.hud().wordY > 0, null, { timeout: 20000 });
  const w = await p.evaluate(() => window.__slam.hud());
  console.log("word", JSON.stringify(w));
  if (process.env.OUT) await p.screenshot({ path: process.env.OUT + "_super.png" });
  if (w.wordL < w.r + 6 && w.wordY < w.b) throw new Error("SUPER SLAM! stands on the plate: " + JSON.stringify(w));
  if (errs.length) throw new Error("page errors " + errs.join("|"));
  console.log("hud_free ok");
} catch (e) { console.error("FAIL", e.message); process.exitCode = 1; } finally { await b.close(); }
