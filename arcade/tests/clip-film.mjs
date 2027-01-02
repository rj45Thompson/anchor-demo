// films a short piece of REAL play of each game from its own page, for the CHOOSE GAME strips (arcade/choose/clips/).
//   node arcade/tests/clip-film.mjs id1,id2 <outdir>      then  python arcade/tests/clip-strips.py <outdir>
// Run it only through the browser turn (games-polish/turn.mjs), a few games at a time.
const { serve, sleep } = await import(process.env.ARCADE_TEST_LIB);   // serve(root) and sleep(ms), from our own test tools
import { globSync, mkdirSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT || process.env.PW || 'playwright');
const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = process.argv[3]; mkdirSync(OUT, { recursive: true });
const { CATALOG } = await import('../choose/catalog.js'), { FILM } = await import('./clip-games.mjs');
const W = 960, H = 540, FRAMES = 16;
const srv = await serve([['/', ROOT + '/']]), base = `http://127.0.0.1:${srv.address().port}`;
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--enable-unsafe-webgpu', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--mute-audio'] });
const START = /^(start|play|enter|begin|deploy|go\b|new game|solo|single|continue|press|launch|i understand|i am|skip|ok|got it|watch|demo|1 player|one player|vs cpu|computer|easy|normal|fight|race|drop|ready|let|tap to|yes|next|mine|run)/i, NO = /change|swipe|quit|exit|back|settings|shop|invite|friend|online|join|host|phone|camera|share|arcade|download|full screen|how to/i;
// push through menus: click the first button that reads like "start", in this page and in its frames
async function press(p) {
  for (const f of p.frames()) { const n = await f.evaluate(([a, z]) => { const yes = new RegExp(a, 'i'), no = new RegExp(z, 'i'); for (const e of document.querySelectorAll('button,[role=button],.btn,#play,#go,#start,a.go,[data-act]')) { const t = (e.getAttribute('aria-label') || e.innerText || e.id || '').trim(), s = getComputedStyle(e), r = e.getBoundingClientRect(); if (yes.test(t) && !no.test(t) && r.width > 0 && r.top < innerHeight && r.top >= 0 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05 && !e.disabled) { e.click(); return t.slice(0, 30); } } return ''; }, [START.source, NO.source]).catch(() => ''); if (n) return n; }
  return '';
}
// what a hand does while it films, by kind of game
const drive = {
  keys: async (p, i) => { const k = ['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown'][(i >> 2) % 4]; await p.keyboard.down(k); await p.keyboard.press(i % 3 ? 'Space' : 'KeyJ'); await sleep(40); await p.keyboard.up(k); },
  run: async (p, i) => { if (i % 8 === 0) await p.keyboard.down(i % 16 ? 'ArrowLeft' : 'ArrowRight'); if (i % 8 === 7) await p.keyboard.up(i % 16 > 7 ? 'ArrowLeft' : 'ArrowRight'); if (i % 2 === 0) await p.keyboard.press(i % 4 ? 'KeyJ' : 'KeyK'); },
  swipe: async (p, i) => { const x = 250 + (i * 137) % 460, y = 200 + (i * 71) % 200; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + (i % 2 ? 160 : -160), y - (i % 3 ? 120 : -60), { steps: 4 }); await p.mouse.up(); },
  tap: async (p, i) => { await p.mouse.click(300 + (i * 97) % 380, 170 + (i * 61) % 250); await p.keyboard.press(['ArrowLeft', 'ArrowRight', 'Space', 'Enter'][i % 4]); },
  aim: async (p, i) => { await p.mouse.move(480 + Math.sin(i / 2.5) * 260, 250 + Math.cos(i / 3) * 110, { steps: 3 }); if (i === 0) await p.mouse.down(); await p.keyboard.press('Space'); },
  drive: async (p, i) => { if (i === 0) { await p.keyboard.down('ArrowUp'); await p.keyboard.down('Space'); } if (i % 4 === 3) await p.keyboard.press('KeyE'); },
  watch: async () => {},
  // a lesson: its first toy near the top of the window, and one of its own buttons pressed now and then (never a link further down the page)
  lesson: async (p, i) => { await p.evaluate((i) => { const bs = [...document.querySelectorAll('main button, button')].filter((e) => !e.disabled && e.offsetParent && !/open|lesson|sound|back|arcade|deeper|home/i.test(e.innerText || e.getAttribute('aria-label') || '')); if (!bs.length) return; const head = bs[0].closest('section, .card, .box, .panel') || bs[0]; if (i === 0) scrollTo(0, Math.max(0, head.getBoundingClientRect().top + scrollY - 8)); if (i % 3 === 1) { const near = bs.filter((e) => head.contains(e)); if (near.length) near[(i / 3 | 0) % near.length].click(); } }, i); },
};
for (const id of process.argv[2].split(',')) {
  const g = CATALOG.find((q) => q.id === id); if (!g) { console.log('no game', id); continue; }
  const f = FILM[id] || {}, [vw, vh] = f.view || [W, H], c = await b.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: W / vw, permissions: ['camera'] }), p = await c.newPage(); p.on('pageerror', () => {}); p.on('dialog', (d) => d.dismiss().catch(() => {}));
  try {
    const url = f.url ? base + '/' + f.url : new URL(g.url, base + '/arcade/').href;
    await p.goto(url, { timeout: 45000 }); await sleep(f.load ?? 5000);
    const said = [];
    for (let r = 0; r < (f.rounds ?? 5); r++) { const n = await press(p); if (n) said.push(n); else if (r < 2 && !f.noEnter) { await p.keyboard.press('Enter'); await p.mouse.click(W / 2, H / 2); } await sleep(1300); }
    for (const sel of f.click || []) { await p.locator(sel).first().click({ timeout: 3000 }).catch(() => {}); await sleep(1500); }
    for (const [x, y] of f.at || []) { await p.mouse.click(x, y); await sleep(2000); }
    for (let r = 0; r < (f.again || 0); r++) { const n = await press(p); if (n) said.push(n); await sleep(1500); }
    for (const k of f.keys || []) { await p.keyboard.press(k); await sleep(700); }
    if (f.scroll) await p.evaluate((y) => scrollTo(0, y), f.scroll);
    const hand = drive[f.hand || 'keys'];
    for (let i = 0; i < (f.warm ?? 20); i++) { await hand(p, i); await sleep(f.warmGap ?? 250); }
    for (let i = 0; i < FRAMES; i++) { await hand(p, i); await p.screenshot({ path: `${OUT}/${id}_${String(i).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 88 }); await sleep(f.gap ?? 70); }
    console.log('filmed', id, said.join(' > '));
  } catch (e) { console.log('FAIL', id, String(e).split('\n')[0].slice(0, 120)); }
  await c.close();
}
await b.close(); srv.close();
