// The d-pad has been unpressable more than once (RJ 12-17 "This dpad issue has happened before"). On an iPhone-sized touch screen, both ways up and
// after turning the phone: points all over the lobby's stick must hit the stick and a real drag must walk; in every game with a stick or d-pad,
// opened from the lobby, points where the thumbs go must reach the game (nothing of the arcade's on top, no strip taken), and the game's own
// stick area must take them. Fails if anything else receives the tap.
//   node arcade/tests/touch-controls.cjs        (PLAYWRIGHT_CORE=<path to playwright-core> if it is not installed here)
const path = require('path'), http = require('http'), fs = require('fs');
let pw; for (const m of [process.env.PLAYWRIGHT_CORE, 'playwright-core', (require('node:fs').globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] || 'playwright-core')].filter(Boolean)) { try { pw = require(m); break; } catch (e) {} }
if (!pw) throw new Error('playwright-core not found');
const ROOT = path.resolve(__dirname, '../..');
const MIME = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm'};
const srv = http.createServer((q, s) => {
  let f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  fs.readFile(f, (e, b) => { if (e) { s.writeHead(404); s.end(); } else { s.writeHead(200, {'Content-Type': MIME[path.extname(f)] || 'application/octet-stream'}); s.end(b); } });
});
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const SZ = {land: {vp: {width: 852, height: 393}, ins: {top: 0, left: 59, bottom: 21, right: 59}}, port: {vp: {width: 393, height: 852}, ins: {top: 59, left: 0, bottom: 34, right: 0}}};
// game -> the element inside it that must receive a thumb (null: the game reads the whole screen, so only "it reaches the game" is checked)
const GAMES = {claw: '#stick', whack: null, skee: null, hoops: null, bomber: '#stickZone', brawler: '#stickZone', swarmbreak: null, undertow: null, volley: null};
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const BASE = `http://127.0.0.1:${srv.address().port}/`;
  const exe = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  const br = await pw.chromium.launch({executablePath: fs.existsSync(exe) ? exe : undefined, headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']});
  try {
    const ctx = await br.newContext({viewport: SZ.land.vp, hasTouch: true, isMobile: true, userAgent: UA}), pg = await ctx.newPage(), s = await ctx.newCDPSession(pg);
    const turn = async (k) => { await pg.setViewportSize(SZ[k].vp); await s.send('Emulation.setSafeAreaInsetsOverride', {insets: SZ[k].ins}).catch(() => {}); await pg.waitForTimeout(900); };
    const touch = (type, pts) => s.send('Input.dispatchTouchEvent', {type, touchPoints: pts.map(([x, y], i) => ({x, y, id: i + 1}))});
    await turn('land');
    await pg.goto(BASE + 'arcade/?offline');
    await pg.waitForFunction('window.__arcade && window.__arcade.lobby.me', null, {timeout: 120000});
    await pg.evaluate(() => { const p = document.querySelector('#profile'); if (p && !p.hidden) document.querySelector('#pfGo').click(); });
    await pg.waitForTimeout(5000);
    for (const [k, tag] of process.env.TABS_ONLY ? [] : [['land', 'sideways'], ['port', 'turned upright'], ['land', 'turned back sideways']]) {
      await turn(k);
      for (const [where, x, z] of [['at the start', 0, 2.6], ['at the lab door', null, null]]) {
        await pg.evaluate(async ([x, z]) => { const P = await import(new URL('../arcade/places.js', document.baseURI)); const at = x === null ? P.DOOR.arrive : {x, z}; window.__arcade.lobby.place(at.x, at.z, 0); }, [x, z]);
        await pg.waitForTimeout(700);
        const r = await pg.evaluate(() => {
          const st = document.querySelector('#lStick'), b = st.getBoundingClientRect(), miss = [];
          for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) { const x = b.x + b.width * (i + .5) / 7, y = b.y + b.height * (j + .5) / 7; if (Math.hypot(x - b.x - b.width / 2, y - b.y - b.height / 2) > b.width / 2) continue; const e = document.elementFromPoint(x, y); if (!e || !st.contains(e)) miss.push(Math.round(x) + ',' + Math.round(y) + ' -> ' + (e && (e.id || e.className || e.tagName))); }
          return {c: [b.x + b.width / 2, b.y + b.height / 2], miss};
        });
        ok(!r.miss.length, `lobby ${tag}, ${where}: the whole stick takes the tap ${r.miss.slice(0, 4).join(' | ')}`);
        const before = await pg.evaluate(() => window.__arcade.lobby.me.x);
        const dir = where === 'at the start' ? -1 : 1;
        await touch('touchStart', [r.c]); await touch('touchMove', [[r.c[0] + dir * 50, r.c[1]]]); await pg.waitForTimeout(900);
        const mid = await pg.evaluate(() => window.__arcade.lobby.me.x); await touch('touchEnd', []);
        ok((mid - before) * dir > 0.3, `lobby ${tag}, ${where}: a real thumb drag walks (${before.toFixed(2)} -> ${mid.toFixed(2)})`);
      }
    }
    for (const [id, own] of process.env.TABS_ONLY ? [] : Object.entries(GAMES)) for (const k of ['land', 'port']) {
      await turn(k);
      await pg.goto(BASE + 'arcade/play.html?g=' + id);
      await pg.waitForSelector('#arcGame iframe', {timeout: 20000});
      await pg.waitForTimeout(6500);
      const r = await pg.evaluate(([own, ins]) => {
        const f = document.querySelector('#arcGame iframe'), b = f.getBoundingClientRect(), miss = [], W = innerWidth, H = innerHeight;
        for (const fx of [0.02, 0.08, 0.2, 0.35, 0.65, 0.8, 0.92, 0.98]) for (const fy of [0.35, 0.55, 0.75, 0.9, 0.98]) {
          const x = ins.left + (W - ins.left - ins.right) * fx, y = ins.top + (H - ins.top - ins.bottom) * fy, e = document.elementFromPoint(x, y);
          if (e !== f) miss.push(Math.round(x) + ',' + Math.round(y) + ' -> ' + (e && (e.id || e.tagName)));
        }
        const c = document.querySelector('#arcClose'), close = getComputedStyle(c).display !== 'none';
        let zone = null;
        if (own) { const d = f.contentDocument, z = d && d.querySelector(own); zone = !!z; }
        return {miss, close, zone};
      }, [own, SZ[k].ins]);
      ok(!r.miss.length, `${id} ${k}: taps where the thumbs go reach the game ${r.miss.slice(0, 4).join(' | ')}`);
      ok(!r.close, `${id} ${k}: CLOSE has gone away during play`);
      if (own) ok(r.zone, `${id} ${k}: the game's stick area ${own} is there`);
      await pg.locator('#arcTab').tap(); await pg.waitForTimeout(400);
      ok(await pg.locator('#arcClose').isVisible(), `${id} ${k}: the tab at the top brings CLOSE back`);
    }
    // the little tab that brings Back or CLOSE back: a thumb's size, and on none of the page's own buttons (it lay on Pause, AUTO, MENU and Motion)
    const HOMES = [['resume squadron', 'games/resume-arkanoid.html', 'port'], ['drag race', 'dragrace/', 'land'], ['drag race', 'dragrace/', 'port'], ['house of cars', process.env.HOC || 'houseofcars/', 'land']];
    for (const [name, url, k] of HOMES) {
      await turn(k);
      await pg.goto(BASE + url);
      await pg.waitForTimeout(8500);
      const look = () => pg.evaluate(() => {
        const t = document.querySelector('#fsTab'); if (!t || getComputedStyle(t).display === 'none') return null;
        const b = t.getBoundingClientRect(), on = [];
        for (const e of document.querySelectorAll('button,a[href],input,select,[role=button]')) {
          const r = e.getBoundingClientRect(), c = getComputedStyle(e);
          if (e === t || e.id === 'fsBack' || !r.width || c.visibility === 'hidden' || c.pointerEvents === 'none') continue;
          const hit = document.elementFromPoint(Math.min(Math.max(r.left + r.width / 2, 0), innerWidth - 1), Math.min(Math.max(r.top + r.height / 2, 0), innerHeight - 1));
          if (hit && hit !== t && hit !== e && !e.contains(hit)) continue;
          if (b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top) on.push(e.id || e.textContent.trim().slice(0, 30) || e.tagName);
        }
        return {w: b.width, h: b.height, x: b.left, y: b.top, on};
      });
      let a = await look();
      if (!a) { console.log(`ok   ${name} ${k}: the page hides Back itself, so there is no tab`); continue; }
      ok(a.w >= 44 && a.h >= 44, `${name} ${k}: the Back tab is a thumb's size (${a.w}x${a.h})`);
      ok(!a.on.length, `${name} ${k}: the Back tab lies on none of the page's buttons ${a.on.join(' | ')}`);
      await pg.evaluate(([x, y]) => { const n = document.createElement('button'); n.id = 'lateBtn'; n.textContent = 'LATE'; n.style.cssText = `position:fixed;z-index:2147482000;left:${x}px;top:${y}px;width:44px;height:44px`; document.body.appendChild(n); }, [a.x, a.y]);
      for (let w = 0; w < 12 && (await look())?.on.includes('lateBtn'); w++) await pg.waitForTimeout(700);
      a = await look();
      ok(a && !a.on.includes('lateBtn'), `${name} ${k}: the tab moves off a button that appears under it`);
    }
  } finally { await br.close(); srv.close(); }
  console.log(bad ? `FAIL touch controls (${bad})` : 'ok   touch controls: all');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
