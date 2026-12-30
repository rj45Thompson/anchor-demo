// takes a play-scene picture (1024x576) of each new machine's game from its own page: node arcade/tests/play-pics.mjs id1,id2 [outdir]. Clicks START/PLAY buttons, never a menu left on screen without a look by a person.
import { serve, sleep } from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import { globSync, mkdirSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const { chromium } = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = process.argv[3] || 'C:/Users/r_jay/AppData/Local/Temp/p3pics'; mkdirSync(OUT, { recursive: true });
const URLS = { swarmbreak: 'swarmbreak/', severance: 'severance/', brawler: 'brawler/', dragrace: 'dragrace/', dday: 'dday/', doom: 'games/doom/', doommods: 'games/doommods/', bossripper: 'void-titan/?play' };
const srv = await serve([['/', ROOT + '/']]), b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] });
for (const id of (process.argv[2] || Object.keys(URLS).join(',')).split(',')) {
  const c = await b.newContext({ viewport: { width: 1024, height: 576 } }), p = await c.newPage(); p.on('pageerror', () => {});
  try { await p.goto(`http://127.0.0.1:${srv.address().port}/${URLS[id]}`, { timeout: 30000 }); await sleep(5000);
    for (let r = 0; r < 4; r++) { const n = await p.evaluate(() => { let k = 0; for (const e of document.querySelectorAll('button,[role=button],.btn,#play,#go')) { const t = (e.innerText || e.id || '').trim(); const st = getComputedStyle(e), rc = e.getBoundingClientRect(); if (/^(start|play|enter|begin|deploy|go|new game|solo|single|continue|press|launch|i understand|i am|skip)/i.test(t) && !/swipe|quit|exit|back|settings|shop/i.test(t) && rc.width > 0 && st.visibility !== 'hidden' && !e.disabled) { e.click(); k++; break; } } return k; }); if (!n) { await p.keyboard.press('Enter'); await p.mouse.click(512, 300); } await sleep(2500); if (id !== 'dragrace') { await p.keyboard.down('Space'); await sleep(200); await p.keyboard.up('Space'); } }
    await sleep(id === 'dragrace' ? 500 : 4000); await p.screenshot({ path: `${OUT}/${id}.png` }); console.log('shot', id); } catch (e) { console.log('FAIL', id, String(e).slice(0, 100)); }
  await c.close(); }
await b.close(); srv.close();
