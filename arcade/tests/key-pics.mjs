// play pictures of the DOS classics, the Chord Trainer and Blueprint's game: press keys, wait, take 1024x576 stills at the marks.   node arcade/tests/key-pics.mjs id outdir
import { serve, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import { globSync, mkdirSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = process.argv[3] || 'C:/Users/r_jay/AppData/Local/Temp/keypics'; mkdirSync(OUT, { recursive: true });
// seq: ['Key', waitMs] pairs, 'shot:name' takes a still, 'click:selector' clicks, 'clickxy:x,y'
const PLAN = {
  tyrian: ['games/tyrian/', 3000, 'click:text=PLAY', 22000, ...Array(10).fill(['Enter', 3000, 'shot:s']).flat().map((v, i) => v === 'shot:s' ? 'shot:s' + (i / 3 | 0) : v)],
  jazz: ['games/jazz/', 3000, 'click:text=PLAY', 6000, 'Escape', 3000, ...Array(8).fill(['Enter', 3500, 'shot:s']).flat().map((v, i) => v === 'shot:s' ? 'shot:s' + (i / 3 | 0) : v), 6000, 'shot:z'],
  omf: ['games/omf/', 3000, 'click:text=PLAY', 7000, 'Escape', 3000, ...Array(8).fill(['Enter', 3500, 'shot:s']).flat().map((v, i) => v === 'shot:s' ? 'shot:s' + (i / 3 | 0) : v), 6000, 'shot:z'],
  guitar: ['guitar/', 3000, 'click:text=Watch a demo', 4000, 'scroll:.stage, canvas', 3000, 'shot:a'],
  blueprint: ['shatterbelt/', 4000, 'click:text=Play', 3000, 'ArrowUp', 'ArrowUp', 'ArrowUp', 2500, 'Space', 'Space', 2000, 'shot:a'],
};
const srv = await serve([['/', ROOT + '/']]), b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] });
const id = process.argv[2], plan = PLAN[id], p = await (await b.newContext({ viewport: { width: 1024, height: 576 } })).newPage(); p.on('pageerror', () => {});
await p.goto(`http://127.0.0.1:${srv.address().port}/${plan[0]}`); 
for (const s of plan.slice(1)) {
  if (typeof s === 'number') await sleep(s); else if (s.startsWith('shot:')) { await p.screenshot({ path: `${OUT}/${id}-${s.slice(5)}.png` }); console.log('shot', s); } else if (s.startsWith('scroll:')) await p.evaluate((q) => { const e = document.querySelector(q); if (e) window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 20); }, s.slice(7)); else if (s.startsWith('click:')) await p.click(s.slice(6), { timeout: 3000 }).catch((e) => console.log('noclick', s)); else { await p.keyboard.press(s, { delay: 120 }); await sleep(500); }
}
await b.close(); srv.close();
