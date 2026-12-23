// the 30 s aim clock must still read 30 at GO, however long the count-in and the machine's load took
import { serve, ok, fails, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import { globSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..'); const srv = await serve([['/', ROOT + '/']]), BASE = 'http://127.0.0.1:' + srv.address().port;
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
await p.goto(BASE + '/grabnight/index.html'); await sleep(1200); await p.click('#cnt [data-n="1"]');
const clock = () => p.evaluate(() => document.getElementById('fr').contentDocument?.querySelector('#time')?.textContent);
ok(await p.waitForFunction(() => document.getElementById('cin').textContent === '2', null, { timeout: 30000 }).then(() => true, () => false), 'count-in runs');
ok(await clock() === '30', 'clock still 30 during the count-in', await clock());
ok(await p.waitForFunction(() => document.getElementById('cin').textContent === 'GO!', null, { timeout: 8000 }).then(() => true, () => false), 'GO shows');
const at = await clock(); ok(at === '30', 'clock shows the full 30 at GO', at);
await sleep(2500); const later = await clock(); ok(+later < 30 && +later >= 25, 'clock runs after GO', later);
ok(!errs.length, 'no page errors', errs.join('|'));
await b.close(); srv.close(); process.exit(fails() ? 1 : 0);
