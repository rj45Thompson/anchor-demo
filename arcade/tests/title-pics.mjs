// makes the first pictures of Ring Roll, Rim Riot, Whomp Hollow (gameui/early.js) from the live title itself, without buttons: <game>/art/title-up.png and title-side.png, then webp with Pillow.   node arcade/tests/title-pics.mjs
import { serve, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs'; import { globSync, unlinkSync } from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { execFileSync } from 'node:child_process';
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..'), srv = await serve([['/', ROOT + '/']]), U = `http://127.0.0.1:${srv.address().port}/`;
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
for (const g of ['ringroll', 'rimriot', 'whomp']) for (const [k, w, h] of [['up', 390, 844], ['side', 844, 390]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1.5, hasTouch: true, isMobile: true }), p = await c.newPage(); await p.goto(U + g + '/index.html?seed=5'); await p.waitForFunction(() => window.__early && !window.__early.pic, null, { timeout: 60000 }); await sleep(2500);
  await p.addStyleTag({ content: '#menu,#menu *,#arcMute,#h,#thand,#tpic{visibility:hidden!important}' }); await p.waitForFunction(() => { const c = (performance.now() / 2000) % 1; return c > 0.2 && c < 0.3; }); const f = `${ROOT}/${g}/art/title-${k}.png`; await p.screenshot({ path: f });
  execFileSync('python', ['-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).convert("RGB").save(sys.argv[1][:-3]+"webp",quality=72,method=6)', f]); unlinkSync(f); console.log(g, k); await c.close(); }
await b.close(); srv.close();
