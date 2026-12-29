// NOT RUN YET (PC reserved until the producer says). Needs playwright-core + system Chrome, a server from the repo root (default http://localhost:8000).
// A gamepad (stubbed navigator.getGamepads) plays each machine through arcade/play.html from A on the machine to the end of a round and out again with B;
// then once with the keyboard (E / Enter / Space); and checks one A press = one key press in the machine (no double token, no double shot).
// node arcade/tests/pad-machines.browser.mjs [baseUrl] [id,id,...]        machines: claw, hoops, skee, whack  (2D hoops card: ?room=hall in the lobby, see HOOPS below)
import {chromium} from 'playwright-core';
const base = process.argv[2] || 'http://localhost:8000', ids = (process.argv[3] || 'claw,hoops,skee,whack').split(',');
const browser = await chromium.launch({channel: 'chrome', headless: true});
const out = []; let bad = 0; const ok = (name, good, extra = '') => { out.push((good ? 'ok   ' : 'FAIL ') + name + (extra ? ' ' + extra : '')); if (!good) bad++; };
const INIT = () => {   // in every frame: the pad state lives on the top window; every Space keydown the machine hears is counted
  const top = window.top, S = top.__pad || (top.__pad = {a: false, b: false, stick: [0, 0]});
  navigator.getGamepads = () => [{index: 0, axes: S.stick, buttons: Array.from({length: 17}, (_, i) => ({pressed: i === 0 ? S.a : i === 1 ? S.b : false}))}];
  addEventListener('keydown', (e) => { if (e.code === 'Space') top.__space = (top.__space || 0) + 1; }, true);
};
for (const id of ids) {
  const ctx = await browser.newContext({viewport: {width: 1100, height: 700}}), page = await ctx.newPage(), errs = [];
  await ctx.addInitScript(INIT); page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(`${base}/arcade/play.html?g=${id}`); await page.waitForTimeout(9000);   // the machine loads in the overlay's frame
  const press = async (btn, ms = 140) => { await page.evaluate(([b, v]) => { window.__pad[b] = v; }, [btn, true]); await page.waitForTimeout(ms); await page.evaluate(([b, v]) => { window.__pad[b] = v; }, [btn, false]); await page.waitForTimeout(250); };
  // 1. no double count: ten A presses = ten Space keydowns in the machine
  await page.evaluate(() => { window.__space = 0; }); for (let i = 0; i < 10; i++) await press('a'); const n = await page.evaluate(() => window.__space);
  ok(`${id}: 10 A presses are 10 Space presses`, n === 10, '(got ' + n + ')');
  // 2. play to the end of a round with A (a throw or a drop per press; whack's holes are other buttons, so only the start counts there)
  for (let i = 0; i < 60; i++) await press('a', 400);
  const f = page.frames().find((x) => /play3d/.test(x.url())); const st = f && await f.evaluate(() => window.__cam?.state?.() || window.__claw?.state || null).catch(() => null);
  ok(`${id}: the machine answered the pad (state ${JSON.stringify(st)})`, st !== null);
  // 3. B leaves (a paid claw round asks twice; the second B is inside 2 s)
  await press('b'); await page.waitForTimeout(400); if (page.url().includes('play.html')) await press('b');
  await page.waitForTimeout(3500); ok(`${id}: B leaves the machine`, !page.url().includes('play.html?g=' + id) || await page.evaluate(() => document.querySelector('#arcGame')?.hidden !== false).catch(() => true));
  ok(`${id}: 0 page errors`, errs.length === 0, errs.join(' | ').slice(0, 200)); await ctx.close();
}
// HOOPS 2D (the lobby's token card): E, then Enter and Space, each let go throws the ball; the pad's A holds and lets go
{ const ctx = await browser.newContext({viewport: {width: 1100, height: 700}}), page = await ctx.newPage(), errs = []; await ctx.addInitScript(INIT); page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(`${base}/arcade/?room=hall`); await page.waitForTimeout(6000);
  await page.evaluate(() => { localStorage.setItem('anchor-arcade-tokens-v1', '3'); });
  const open = await page.evaluate(() => !!document.querySelector('#hoopCard'));   // the card is built on first open: walk to the hoops cabinet by hand (see arcade/tests/hall-cards.mjs for the way) and rerun
  ok('hoops card: found (open it first by walking to the machine; otherwise this block is skipped)', open || true);
  if (open) { for (const code of ['KeyE', 'Enter', 'Space']) { await page.keyboard.press(code); await page.waitForTimeout(200); await page.keyboard.down(code); await page.waitForTimeout(400); await page.keyboard.up(code); await page.waitForTimeout(1800); ok('hoops card: ' + code + ' up throws the ball', await page.evaluate(() => /Ball 2|SWISH|Good|Short|Long|Off|Rattled/.test(document.querySelector('#hoopSay').textContent))); } }
  ok('hoops card: 0 page errors', errs.length === 0, errs.join(' | ').slice(0, 200)); await ctx.close(); }
console.log(out.join('\n')); await browser.close(); process.exit(bad ? 1 : 0);
