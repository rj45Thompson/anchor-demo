// CPU rivals: off by default; with 1 rival chosen the menu starts human + CPU, the CPU scores but is beatable, and Grab Night's CPU turns never spend the player's tokens.
import { serve, ok, fails, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import { globSync } from 'node:fs'; import { pathToFileURL } from 'node:url';
const go = async (p) => p.tap(await p.locator('#touch1').isVisible() ? '#touch1' : '#cnt [data-n="1"]');   // Grab Night has no PLAY ON TOUCH
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const srv = await serve([['/', new URL('../../', import.meta.url).pathname.slice(1)]]), base = 'http://127.0.0.1:' + srv.address().port;
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] });
for (const [g, h] of [['ringroll', '__ring'], ['rimriot', '__rim'], ['whomp', '__whomp']]) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p = await c.newPage(); const e = []; p.on('pageerror', (x) => e.push(String(x).slice(0, 150)));
  await p.goto(`${base}/${g}/index.html`); await sleep(1500);
  ok((await p.textContent('#rival')) === 'CPU RIVALS: OFF', g + ': rivals off by default');
  await go(p); await sleep(400);
  ok(await p.evaluate((h) => window[h].lanes.length, h) === 1, g + ': off = solo, no bots');
  await p.reload(); await sleep(1500); await p.evaluate(() => document.getElementById('tmore')?.offsetWidth && document.getElementById('tmore').click()); await p.tap('#rival'); ok((await p.textContent('#rival')) === 'CPU RIVALS: 1', g + ': button cycles');
  await p.reload(); await sleep(1500); ok((await p.textContent('#rival')) === 'CPU RIVALS: 1', g + ': choice is remembered');
  await go(p); await sleep(500);
  ok(await p.evaluate((h) => window[h].lanes.length, h) === 2, g + ': 1 human + 1 CPU lane');
  await sleep(g === 'ringroll' ? 14000 : 12000);
  const sc = await p.evaluate((h) => window[h].lanes.map((L) => L.score), h); console.log(g, 'scores', JSON.stringify(sc));
  ok(sc[1] > 0, g + ': the CPU scores');
  ok(e.length === 0, g + ': no page errors', e.join('|'));
  await c.close();
}
{ const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p = await c.newPage(); const e = []; p.on('pageerror', (x) => e.push(String(x).slice(0, 150)));
  await p.goto(`${base}/grabnight/index.html`); await sleep(1200);
  await p.evaluate(() => { localStorage.setItem('cam-cpu-rivals', '1'); localStorage.setItem('anchor-arcade-tokens-v1', '5'); localStorage.setItem('anchor-claw-free-v1', '1'); });
  await p.reload(); await sleep(1200); await go(p);
  ok(await p.evaluate(() => window.__turns.n) === 2, 'grab night: human + CPU');
  await p.waitForFunction(() => window.__turns.cur === 1, null, { timeout: 90000 }).catch(() => {});
  await sleep(1500);
  ok(await p.evaluate(() => localStorage.getItem('anchor-arcade-tokens-v1')) === '0', 'grab night: wallet set aside on the CPU turn');
  await p.waitForFunction(() => window.__turns.over || window.__turns.cur === 0 && window.__turns.grab >= 1, null, { timeout: 120000 }).catch(() => {});
  ok(await p.evaluate(() => localStorage.getItem('anchor-arcade-tokens-v1')) !== '0', 'grab night: tokens given back after the CPU turn');
  ok(e.length === 0, 'grab night: no page errors', e.join('|')); await c.close(); }
await b.close(); srv.close(); process.exit(fails() ? 1 : 0);
