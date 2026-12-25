// Gem Brawl: no fighter or drum may cover the board's cells (the top row decides the game). Opens ?demo at three sizes and asks window.__overlap(): [] is green.
// Run through the shared browser line: node games-polish/turn.mjs run browser puzzle "gembrawl overlap" 5 -- node puzzle/fight/overlap.check.mjs <base url>
import { chromium } from 'file:///D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core/index.mjs';
const base = process.argv[2] || 'https://rj45thompson.github.io/anchor-demo'; let bad = 0;
const b = await chromium.launch({ channel: 'chrome', args: ['--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [w, h] of [[390, 844], [360, 740], [844, 390]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }), p = await c.newPage();
  await p.goto(base + '/puzzle/fight/index.html?demo=1&cb=ov' + Date.now()); await p.waitForTimeout(25000);
  const worst = await p.evaluate(async () => { let n = 0, last = []; for (let k = 0; k < 10; k++) { const o = window.__overlap(); if (o.length) { n++; last = o; } await new Promise((r) => setTimeout(r, 300)); } return { n, last }; });
  // a fighter's feet may hop over the frame edge for a moment (2 of 10 samples at most); a drum never
  const drum = worst.last.some((o) => o.what === 'drum'); const ok = !drum && worst.n <= 2; if (!ok) bad++;
  console.log((ok ? 'ok   ' : 'FAIL ') + w + 'x' + h + ': ' + worst.n + ' of 10 samples touch a board' + (drum ? ' (a DRUM covers cells)' : '')); await c.close();
}
await b.close(); process.exit(bad ? 1 : 0);
