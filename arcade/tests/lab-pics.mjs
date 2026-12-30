// the Lab's play pictures (1024x576): the "Try it" toy of each lesson, scrolled to the top of the screen after its own first buttons are pressed. node arcade/tests/lab-pics.mjs id1,id2 [outdir] [clicks]
import { serve, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import { globSync, mkdirSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = process.argv[3] || 'C:/Users/r_jay/AppData/Local/Temp/labpics', CL = +(process.argv[4] || 3); mkdirSync(OUT, { recursive: true });
const srv = await serve([['/', ROOT + '/']]), b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
for (const id of (process.argv[2] || 'headhunt,gatefly,vecscope,priorgpt,engine,arena,fly,snipershot').split(',')) {
  const p = await (await b.newContext({ viewport: { width: 1024, height: 576 } })).newPage(); p.on('pageerror', () => {});
  await p.goto(`http://127.0.0.1:${srv.address().port}/school/lessons/${id}/`); await sleep(2500);
  const btns = p.locator('section#try button:visible'); const n = Math.min(await btns.count(), CL);
  for (let i = 0; i < n; i++) { await btns.nth(i).click({ timeout: 2000 }).catch(() => {}); await sleep(900); }
  await p.evaluate(() => { const e = document.querySelector('section#try'); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 16); }); await sleep(800);
  await p.screenshot({ path: `${OUT}/${id}.png` }); console.log('shot', id, n); await p.close();
}
await b.close(); srv.close();
