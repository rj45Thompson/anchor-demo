// CHOOSE GAME lists exactly the games that stand on the floor, every link leads somewhere, every card has its pictures, rough games come last.   node arcade/tests/choose.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { CATALOG, GROUPS, ROUGH, sections, find, makeCatalog, recent, played, ARCADE } from '../choose/catalog.js';
import { PLACED, MACHINES } from '../places.js';
import { GAME_AREA } from '../floor.js';
const ROOT = path.resolve(import.meta.dirname, '../..');
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL ' + m); } };
const floor = new Set([...PLACED, ...MACHINES].map((s) => s.cab.id)), page = CATALOG.map((g) => g.id), onPage = new Set(page);
for (const id of floor) ok(onPage.has(id), id + ': stands on the floor and is missing on CHOOSE GAME');
for (const id of page) ok(floor.has(id), id + ': is on CHOOSE GAME and does not stand on the floor');
for (const id of Object.keys(GAME_AREA)) ok(floor.has(id), id + ': floor.js has it, no machine stands');
ok(page.length === onPage.size, 'no game twice');
let threw = false; try { makeCatalog({...GAME_AREA, newgame: 'hall'}); } catch (e) { threw = true; } ok(threw, 'a game put on the floor without a line for the list fails');
// links
for (const g of CATALOG) {
  const u = new URL(g.url, ARCADE);
  if (u.protocol === 'file:') { let f = fileURLToPath(u); if (f.endsWith(path.sep) || f.endsWith('/')) f += 'index.html'; ok(fs.existsSync(f), g.id + ': the link leads nowhere: ' + g.url); }
  else ok(/^https:\/\/(rj45thompson\.github\.io\/starfighter\/|hellfall\.online)/.test(u.href), g.id + ': an outside link nobody checked: ' + u.href);
  for (const f of [...(g.guest ? [] : [g.id + '.webp']), g.id + '.still.webp'])   /* a guest's game runs on its maker's site: we keep one still */ ok(fs.existsSync(path.join(ROOT, 'arcade/choose/clips', f)), g.id + ': no picture choose/clips/' + f);
  ok(g.line.length > 8 && g.line.length <= 70, g.id + ': one short line (' + g.line.length + ')'); ok(g.players[0] >= 1 && g.players[1] >= g.players[0], g.id + ': players'); ok(g.phone || g.keys || g.pad, g.id + ': something to play it with'); ok(GROUPS.some((x) => x.id === g.group), g.id + ': group');
}
const strips = fs.readdirSync(path.join(ROOT, 'arcade/choose/clips')); ok(strips.every((f) => onPage.has(f.split('.')[0])), 'no stray picture');
const size = strips.reduce((a, f) => a + fs.statSync(path.join(ROOT, 'arcade/choose/clips', f)).size, 0); ok(size < 12e6, 'the pictures stay small: ' + (size / 1e6).toFixed(1) + ' MB');
// order: rough last, and never in JUST PLAYED (it stands on top)
ok(GROUPS.at(-1).id === ROUGH, 'shooting and scary is the last group');
const s = sections(['doom', 'volley', 'hellfall', 'claw']); ok(s[0].id === 'last' && s[0].games.map((g) => g.id).join() === 'volley,claw', 'JUST PLAYED: newest first, no rough game above the children: ' + s[0].games.map((g) => g.id));
ok(s.at(-1).id === ROUGH && s.slice(0, -1).every((x) => x.games.every((g) => g.group !== ROUGH)), 'rough games only at the end');
ok(sections([])[0].id === 'together', 'a new visitor sees PLAY TOGETHER first');
for (const id of ['doom', 'doommods', 'quake', 'hellfall', 'severance', 'dday']) ok(CATALOG.find((g) => g.id === id).group === ROUGH, id + ': is in the last group');
ok(CATALOG.find((g) => g.id === 'dday').age === '18+' && CATALOG.find((g) => g.id === 'hellfall').age === '18+', 'the 18+ marks');
ok(sections().flatMap((x) => x.games).length === CATALOG.length, 'every game shows');
// search and memory
ok(find('hock').map((g) => g.id).sort().join() === 'airhockey,hockey', 'search: hockey ' + find('hock').map((g) => g.id)); ok(find('resume').some((g) => g.id === 'breakout'), 'search without the accent'); ok(find('zzz').length === 0, 'search: nothing');
const mem = new Map(), store = {getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v)}; played('claw', store); played('volley', store); played('claw', store); played('nonsense', store); ok(recent(store).join() === 'claw,volley', 'last played, newest first: ' + recent(store));
// one list: the lobby opens the same component, and FIND A GAME is gone
const main = fs.readFileSync(path.join(ROOT, 'arcade/main.js'), 'utf8'); ok(main.includes("from './choose/chooser.js'") && !main.includes('FIND A GAME') && !main.includes('amList'), 'the lobby uses the one list');
for (const r of ['arcade', 'camera', 'partyroom', 'puzzle', 'quake', 'school']) { const h = fs.readFileSync(path.join(ROOT, r, 'index.html'), 'utf8'); ok(h.includes('id="amChoose"') && !h.includes('amList'), r + ': its menu opens CHOOSE GAME'); }
console.log(bad ? `${bad} of ${n} FAILED` : `choose: all ${n} checks ok, ${page.length} games`); process.exit(bad ? 1 : 0);
