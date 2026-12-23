// both demos in real time, a picture every 0.4 s, as a grader sees them -> ringroll/tests/out/look-*.png
import { serve, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import { globSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..'), srv = await serve([['/', ROOT + '/']]), b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
for (const d of ['hit', 'miss']) { const p = await (await b.newContext({ viewport: { width: 915, height: 412 }, hasTouch: true, isMobile: true })).newPage(); p.on('pageerror', (e) => console.log('ERROR', String(e).slice(0, 300)));
  await p.goto(`http://127.0.0.1:${srv.address().port}/rimriot/index.html?demo=${d}`); await p.waitForFunction(() => document.querySelector('#cnt .btn')?.onclick, null, { timeout: 40000 }); await sleep(1500); await p.tap('#cnt [data-n="1"]');
  for (let k = 0; k < 8; k++) { await p.screenshot({ path: `${ROOT}/ringroll/tests/out/look-${d}-${k}.png` }); await sleep(300); } await p.context().close(); }
await b.close(); srv.close();
