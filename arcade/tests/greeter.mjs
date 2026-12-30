// the lobby greeter in a real browser, at 390x844, 915x412 and a PC: node arcade/tests/greeter.mjs [outdir]
// The live site's address is answered from this checkout (so the page looks like the real one); the inbox relay is answered by a stand-in here,
// except with LIVE=1, which sends one real message to the real relay and prints its text for lobby-inbox.mjs to find.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const {chromium} = await import(process.env.PLAYWRIGHT || 'file:///D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core/index.mjs');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), OUT = process.argv[2] || 'D:/_greet_out';
const BASE = 'https://rj45thompson.github.io/anchor-demo/', INBOX = 'https://lobby-inbox.tami-play.workers.dev/msg';
const T = {'.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav'};
fs.mkdirSync(OUT, {recursive: true});
let bad = 0;
const check = (c, what) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + what); };
const SIZES = [{n: 'phone-390x844', w: 390, h: 844, touch: true}, {n: 'phone-915x412', w: 915, h: 412, touch: true}, {n: 'pc-1280x720', w: 1280, h: 720, touch: false}];

const browser = await chromium.launch({executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']});
async function ctxFor(s, sent) {
  const ctx = await browser.newContext({viewport: {width: s.w, height: s.h}, hasTouch: s.touch, isMobile: s.touch, deviceScaleFactor: 1});
  await ctx.route(BASE + '**', async (r) => {
    let u = decodeURIComponent(new URL(r.request().url()).pathname.replace('/anchor-demo', '')), f = path.join(ROOT, u);
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) return r.fulfill({status: 404, body: ''});
    r.fulfill({status: 200, contentType: T[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f)});
  });
  if (!process.env.LIVE) await ctx.route(INBOX, async (r) => {
    const req = r.request(); sent.push(req.postDataJSON());
    r.fulfill({status: 200, contentType: 'application/json', headers: {'access-control-allow-origin': 'https://rj45thompson.github.io'}, body: JSON.stringify({ok: true})});
  });
  return ctx;
}
const rect = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); if (!e || e.hidden || !e.offsetParent && getComputedStyle(e).position !== 'fixed') return null; const r = e.getBoundingClientRect(); return {l: r.left, t: r.top, r: r.right, b: r.bottom}; }, sel);
const hit = (a, b) => a && b && a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
const within = (a, w, h) => !!a && a.l >= -1 && a.t >= -1 && a.r <= w + 1 && a.b <= h + 1;

for (const s of SIZES) {
  console.log('--- ' + s.n);
  const sent = [], ctx = await ctxFor(s, sent), p = await ctx.newPage(), errs = []; p.setDefaultTimeout(90000);
  p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => { const SEL = ['#lStick', '#hubAct', '#hubGames', '#grTab', '#lobby .ltop'], R = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return {left: r.left, top: r.top, right: r.right, bottom: r.bottom}; };
    new MutationObserver(() => { const e = document.querySelector('#grSay'); if (!e) return; const on = !e.hidden && (e.offsetParent || getComputedStyle(e).position === 'fixed');
      if (on && !window.__say) window.__say = {t0: performance.now(), l: R(e), all: Object.fromEntries(SEL.map((q) => [q, R(document.querySelector(q))])), focus: !!document.querySelector('#greeter')?.contains(document.activeElement), panelHidden: !!document.querySelector('#grPanel')?.hidden};
      if (!on && window.__say && !window.__say.t1) window.__say.t1 = performance.now(); }).observe(document, {subtree: true, childList: true, attributes: true}); });
  await p.goto(BASE + 'arcade/?inbox=live', {waitUntil: 'domcontentloaded'});   // a test browser sends nothing unless asked (the relay is answered by a stand-in below)
  await p.waitForSelector('#grTab', {timeout: 60000});
  // (the first line shows 0.9 s after the page opens and stays 3 s: do not wait for the loading cover first)
  // a first visit: one short line by itself, no panel; it takes no focus and no taps, covers no control and leaves after 5 s
  // the line is recorded IN the page (a slow first load may have shown and removed it before a test step could look): when it is first shown, its box and the boxes of the controls; when it hides
  await p.waitForFunction(() => window.__say && window.__say.t1, null, {timeout: 60000});
  const rec = await p.evaluate(() => window.__say);
  { const l = rec.l, all = rec.all; const bx = (r) => r && {l: r.left, t: r.top, r: r.right, b: r.bottom};
    check(within(bx(l), s.w, s.h) && Object.values(all).every((r) => !hit(bx(l), bx(r))), 'the first line is on screen and covers no control');
    check(l.bottom - l.top < 40, 'it is one line (' + Math.round(l.bottom - l.top) + ' px tall)');
    check(!rec.focus && rec.panelHidden, 'no panel opens by itself and nothing steals the keyboard focus');
    check(rec.t1 - rec.t0 > 2000 && rec.t1 - rec.t0 < 5500, 'the line stays about 3 s and leaves by itself (' + Math.round(rec.t1 - rec.t0) + ' ms)'); }
  await p.screenshot({path: path.join(OUT, s.n + '-0-line.png')});
  await p.click('#grTab'); await p.waitForSelector('#grPanel:not([hidden])', {timeout: 8000});
  check(/automated/i.test(await p.textContent('#grBody')) && !/live chat/i.test(await p.textContent('#grBody')), 'the greeting says it is automated, and keeps the "not a live chat" note for the comment form');
  { const h = await rect(p, '#grPanel'); check(h.b - h.t <= (s.h < 500 ? 215 : 250), 'the greeting is compact (' + Math.round(h.b - h.t) + ' px tall)'); }
  check(await p.evaluate(() => { const n = document.querySelector('#lNote'), c = document.querySelector('#lChatHead'); if (!n.textContent) return true; const a = n.getBoundingClientRect(), b = c.getBoundingClientRect(); return !(a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top); }), 'the lobby note is not behind the player chat button');
  const panel = await rect(p, '#grPanel'), stick = await rect(p, '#lStick'), act = await rect(p, '#hubAct'), tab = await rect(p, '#grTab');
  check(within(panel, s.w, s.h), 'the panel is on screen');
  check(!hit(panel, stick) && !hit(panel, act), 'the panel does not cover the walking stick or the action button');
  check(!hit(tab, stick) && !hit(tab, act) && within(tab, s.w, s.h), 'the small button is on screen and covers neither');
  await p.waitForTimeout(700); await p.screenshot({path: path.join(OUT, s.n + '-1-hello.png')});
  // the three questions and the picks
  await p.click('text=PICK ME A GAME'); await p.click('text=ME AND FRIENDS'); await p.click('text=FUNNY'); await p.click('#grBody >> text=PC');
  await p.waitForSelector('.gpick');
  const n = await p.locator('.gpick').count(); check(n >= 1 && n <= 3, 'it offers 1 to 3 picks (' + n + ')');
  const pr = await rect(p, '#grPanel'); check(within(pr, s.w, s.h) && !hit(pr, stick) && !hit(pr, act), 'the picks panel is on screen and uncovered');
  await p.screenshot({path: path.join(OUT, s.n + '-2-picks.png')});
  // a pick walks the player there
  const before = await p.evaluate(() => ({...window.__arcade.lobby.pos?.() }) ).catch(() => ({}));
  await p.locator('.gpick button').first().click();
  check(await p.evaluate(() => document.querySelector('#grPanel').hidden), 'taking a pick closes the panel');
  await p.waitForTimeout(600);
  check(await p.evaluate(() => !!window.__arcade.lobby.target), 'the player is walking towards it');
  await p.evaluate(() => window.__arcade.lobby.halt());   // stop here: arriving at a door would leave the page
  // the message: honest words, a honeypot nobody sees, the text is sent as data
  await p.click('#grTab'); await p.click("text=SEND A COMMENT");
  check(/not a live chat/i.test(await p.textContent('#grBody')) && /automated system/i.test(await p.textContent('#grBody')) && /personal details/i.test(await p.textContent('#grBody')), 'the comment screen says: automated system, not a live chat, no personal details');
  check(await p.evaluate(() => { const h = document.querySelector('#grWebsite'); const r = h.getBoundingClientRect(); return r.right < 0 || r.width <= 1; }), 'the honeypot is out of sight');
  await p.selectOption('#grGame', 'airhockey'); await p.fill('#grText', '"><img src=x onerror=window.__pwned=1> hello <b>there</b>'); await p.fill('#grNick', 'Sam');
  await p.screenshot({path: path.join(OUT, s.n + '-3-message.png')});
  await p.click('#grBody button.go:has-text("SEND")'); await p.waitForFunction(() => /Thanks|test browser/.test((document.querySelector('.gsay') || {}).textContent || ''), null, {timeout: 20000}).catch(async () => { console.log('BODY: ' + (await p.evaluate(() => document.querySelector('#grBody').innerHTML)).slice(0, 700)); });
  const say = await p.textContent('.gsay');
  if (!process.env.LIVE) { check(sent.length === 1 && sent[0].name === 'Sam' && sent[0].website === '' && sent[0].game === 'airhockey' && sent[0].dev === (s.touch ? 'phone' : 'pc') && sent[0].scr === s.w + 'x' + s.h && sent[0].text.includes('onerror'), 'one comment went out: nickname, game, device, screen size, empty honeypot'); check(say.startsWith('Thanks!') && /creator's OK/.test(say), 'the visitor gets the agreed thanks'); }
  check(await p.evaluate(() => !window.__pwned && !document.querySelector('#greeter img[src="x"], #grBody b')), 'markup in the visitor text did nothing');
  await p.screenshot({path: path.join(OUT, s.n + '-4-sent.png')});
  // Esc closes, and it is remembered: a reload does not greet again, but the button is still there
  await p.keyboard.press('Escape'); check(await p.evaluate(() => document.querySelector('#grPanel').hidden), 'Esc closes it');
  await p.goto(BASE + 'arcade/', {waitUntil: 'domcontentloaded'}); await p.waitForSelector('#grTab', {timeout: 60000}); await p.waitForTimeout(3500);
  check(await p.evaluate(() => document.querySelector('#grPanel').hidden && document.querySelector('#grSay').hidden), 'the next visit has neither the line nor the panel');
  check(await rect(p, '#grTab') !== null, 'the small button is still there');
  check(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await ctx.close();
}
{ // a device marked known (?known=1) is never greeted, and the button is just the face
  const sent = [], ctx = await ctxFor(SIZES[2], sent), p = await ctx.newPage();
  await p.goto(BASE + 'arcade/?known=1', {waitUntil: 'domcontentloaded'}); await p.waitForSelector('#grTab', {timeout: 60000}); await p.waitForTimeout(3500);
  check(await p.evaluate(() => document.querySelector('#grPanel').hidden && document.querySelector('#grSay').hidden && document.querySelector('#grTab').classList.contains('known')), 'a known device is not greeted, and its button is small');
  await p.screenshot({path: path.join(OUT, 'pc-known.png')});
  await p.goto(BASE + 'arcade/', {waitUntil: 'domcontentloaded'}); await p.waitForSelector('#grTab', {timeout: 60000}); await p.waitForTimeout(3500);
  check(await p.evaluate(() => document.querySelector('#grPanel').hidden), 'and it stays known on the next visit without the link');
  await ctx.close();
}
{ // the comment box offers the game they last played
  const sent = [], ctx = await ctxFor(SIZES[2], sent), p = await ctx.newPage(); p.setDefaultTimeout(90000);
  await p.addInitScript(() => localStorage.setItem('arcade.last', 'airhockey'));
  await p.goto(BASE + 'arcade/', {waitUntil: 'domcontentloaded'}); await p.click('#grTab'); await p.waitForSelector('#grPanel:not([hidden])');
  await p.click("text=SEND A COMMENT");
  check(await p.inputValue('#grGame') === 'airhockey', 'the comment box is about the game they last played');
  await ctx.close();
}
{ // the AI helper (the relay is a stand-in): labelled, suggests a real game, and falls back to the set lines with no error screen
  const CH = 'https://lobby-inbox.tami-play.workers.dev/chat'; let mode = 'ai', asked = [];
  const ctx = await ctxFor(SIZES[2], []), p = await ctx.newPage(); p.setDefaultTimeout(90000);
  await ctx.route(CH, async (r) => { const q = r.request(), h = {'access-control-allow-origin': 'https://rj45thompson.github.io', 'content-type': 'application/json'};
    if (q.method() === 'OPTIONS') return r.fulfill({status: 204, headers: {...h, 'access-control-allow-headers': 'Content-Type'}});
    if (q.method() === 'GET') return r.fulfill({status: 200, headers: h, body: JSON.stringify({ok: true, on: true})});
    asked.push(q.postDataJSON()); r.fulfill({status: 200, headers: h, body: JSON.stringify(mode === 'ai' ? {ok: true, mode: 'ai', text: 'Try Air Hockey: up to four can play and bots fill empty seats.', suggest: ['airhockey']} : {ok: true, mode: 'lines', why: 'cap'})}); });
  await p.goto(BASE + 'arcade/?inbox=live', {waitUntil: 'domcontentloaded'}); await p.click('#grTab'); await p.waitForSelector('#grPanel:not([hidden])'); await p.click('text=CHAT WITH THE AI HELPER');
  check(/AI HELPER/.test(await p.textContent('#grBody')) && /not a person/i.test(await p.textContent('#grBody')), 'the chat is labelled AI HELPER and says an AI answers, not a person');
  await p.fill('#grChat', 'what should we play with friends?'); await p.click('#grBody button.go:has-text("ASK")'); await p.waitForSelector('.gline.ai >> nth=1');
  check(asked.length === 1 && asked[0].text === 'what should we play with friends?', 'the question went to the relay');
  check((await p.locator('.gline.ai b').allTextContents()).every((t) => t === 'AI HELPER'), 'every helper line is labelled AI HELPER');
  check(await p.locator('#grBody button:has-text("TAKE ME TO AIR HOCKEY")').count() === 1, 'a suggested game is a button, from the real list');
  await p.screenshot({path: path.join(OUT, 'pc-ai-chat.png')});
  mode = 'lines'; await p.fill('#grChat', 'and another?'); await p.click('#grBody button.go:has-text("ASK")'); await p.waitForSelector('text=resting right now');
  check(/set lines/.test(await p.textContent('#grBody')) && await p.locator('#grBody button:has-text("PICK ME A GAME")').count() === 1 && !/error|failed/i.test(await p.textContent('#grBody')), 'at the cap it falls back to the set lines, no error screen');
  await p.screenshot({path: path.join(OUT, 'pc-ai-fallback.png')});
  await ctx.close();
}
await browser.close();
console.log(bad ? bad + ' FAILED' : 'all ok'); process.exit(bad ? 1 : 0);
