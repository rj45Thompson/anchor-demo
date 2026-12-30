// the profile card: the whole head of every TOUGH and SHOW character is in the picture with about 5% air above it, and a cute one is framed as before (both formats)
//   node arcade/tests/card-head.mjs
import { serve, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import fs, { globSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
import { createLobby } from '../../void-titan/server/lobby.js';
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = ROOT + '/arcade/tests/out', OLD = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const at = async (dir) => `http://127.0.0.1:${(await serve([['/', dir + '/']])).address().port}/`, NEW = await at(ROOT), b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', m, x === undefined ? '' : JSON.stringify(x)); };
const ready = async (p) => { await p.waitForFunction(() => window.__arcade && __arcade.hall && __arcade.hall.ready && __arcade.lobby.me && __arcade.lobby.me.hero, null, { timeout: 90000, polling: 300 }); await sleep(1500); }, mine = (p) => p.evaluate(() => __arcade.lobby.me.heroCh), saved = (p) => p.evaluate(() => { const s = JSON.parse(localStorage.getItem('brp-save') || 'null'); return s && s.picks.avatar; });
const page = async (w, h, url, prep) => { const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1.5 }), p = await c.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(String(e).slice(0, 250))); if (prep) await prep(p); await p.goto(url); await ready(p); return p; };
const AIR = [0.04, 0.2], SHOT = process.env.SHOT === '1';
const CUTES = ['usagi', 'sprout-red'], tall = ['mags', 'dez', 'wren', 'nana-bea', 'butcher', 'suit', 'show-host', 'show-hostess', 'show-red', 'show-blue'];
for (const [w, h] of [[844, 390], [390, 844]]) try {
  const t = `${w}x${h}`, p = await page(w, h, NEW + 'arcade/?offline');
  await p.evaluate(() => { document.querySelector('#amProfile').click(); }); await sleep(1500);
  for (const id of [...CUTES, ...tall]) {
    const r = await p.evaluate(async (id) => {
      const L = __arcade.lobby, me = L.me, V = __arcade.view.showcase, T = V.THREE, ch = 100 + (await import('../arcade/chars.js')).CHARS.findIndex((c) => c.id === id);
      L.setHero(ch, false); for (let i = 0; i < 300 && !(me.heroCh === ch && me.hero && me.hero.group.parent); i++) await new Promise((r) => setTimeout(r, 100));
      await new Promise((r) => setTimeout(r, 3500)); V.camera.updateMatrixWorld(); const bb = new T.Box3().setFromObject(me.hero.group, true), top = new T.Vector3((bb.min.x + bb.max.x) / 2, bb.max.y, (bb.min.z + bb.max.z) / 2).project(V.camera), bot = new T.Vector3((bb.min.x + bb.max.x) / 2, bb.min.y, (bb.min.z + bb.max.z) / 2).project(V.camera);
      const q = document.querySelector('#signpost'), sr = q && getComputedStyle(q).display !== 'none' ? q.getBoundingClientRect() : null, W = innerWidth, H = innerHeight, hx = (top.x + 1) / 2 * W, hy = (1 - top.y) / 2 * H;
      return {air: +((1 - top.y) / 2).toFixed(3), bottom: +bot.y.toFixed(2), covered: !!sr && hx > sr.left && hx < sr.right && hy < sr.bottom + 0.12 * H};
    }, id);
    if (SHOT && (CUTES.includes(id) || id === 'mags' || id === 'show-host')) await p.screenshot({ path: `${OUT}/card-head-${process.env.TAG || 'now'}-${id}-${w}.png`, timeout: 90000 });
    if (CUTES.includes(id)) ok(r.air > 0.02 && r.bottom > -1 && !r.covered, `${t}: ${id} (cute, as before) stays in the picture`, r); else ok(r.air >= AIR[0] && r.air <= AIR[1] && r.bottom > -1 && !r.covered, `${t}: ${id}: whole head in the picture, 4% to 20% air above it, nothing hung over it`, r);
  }
  ok(!p.errs.length, t + ': no page errors', p.errs);
} catch (e) { ok(false, `${w}x${h}: ran through`, String(e).slice(0, 300)); }
process.exit(bad ? 1 : 0);
