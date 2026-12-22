// The private room. Nothing here names a game or ships a ROM or BIOS: the player adds their own disc images with a file picker,
// they are kept in THIS browser's IndexedDB (never uploaded), and one cabinet is drawn per file. The emulator itself is not in the repo:
// put a web Dreamcast core in sega/emu/ (gitignored, local only) exporting window.DCEmu.start({el, file, pads}) and the Play button runs it.
import {PHONEPAD_RELAY} from '../gameui/relay-url.js';
const $ = (id) => document.getElementById(id);
const q = new URLSearchParams(location.search);
const KEY = 'arcade.sega';
try { if (q.get('unlock') === '1') localStorage.setItem(KEY, '1'); if (q.get('unlock') === '0') localStorage.removeItem(KEY); } catch {}
let on = false; try { on = localStorage.getItem(KEY) === '1'; } catch {}
if (!on) { document.title = 'Private room'; throw new Error('locked'); }   // the page shows nothing else
document.body.classList.remove('locked'); document.title = 'Dreamcast room';

// ---- the library: IndexedDB, files only on this device ----
const db = new Promise((ok, no) => { const r = indexedDB.open('dcroom', 1); r.onupgradeneeded = () => r.result.createObjectStore('games'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (m, f) => { const d = await db; return new Promise((ok, no) => { const t = d.transaction('games', m), s = t.objectStore('games'), r = f(s); t.oncomplete = () => ok(r.result); t.onerror = () => no(t.error); }); };
const EXT = /\.(gdi|cdi|chd|cue|iso|zip|7z|m3u)$/i;
const clean = (n) => n.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').replace(/\s*[\[(][^\])]*[\])]/g, '').trim() || n;
async function add(list) {
  let n = 0;
  for (const f of list) { if (!EXT.test(f.name)) continue; await tx('readwrite', (s) => s.put(f, f.name)); n++; }   // a .gdi needs its track files beside it: the folder picker keeps them together
  if (!n) say('No disc images in that pick (.gdi .cdi .chd .cue .iso .zip).'); await draw();
}
$('files').onchange = (e) => add([...e.target.files]); $('dir').onchange = (e) => add([...e.target.files]);

// ---- cabinets: one per disc, tracks of a .gdi folded into it ----
let games = [], sel = 0;
async function draw() {
  const names = await tx('readonly', (s) => s.getAllKeys());
  const all = (await Promise.all(names.map((k) => tx('readonly', (s) => s.get(k))))).filter(Boolean);
  const tracks = new Set(); /* .raw/.bin tracks hide behind their .gdi/.cue */
  games = all.filter((f) => /\.(gdi|cdi|chd|cue|iso|zip|7z|m3u)$/i.test(f.name)).sort((a, b) => a.name.localeCompare(b.name));
  const hall = $('hall'); hall.textContent = '';
  if (!games.length) { hall.innerHTML = '<div id="empty">The room is empty.<br><br>Press <b>ADD GAMES</b> (or <b>ADD A FOLDER</b> for discs that come as many files) and pick your own Dreamcast game files. A cabinet appears for each one.</div>'; return; }
  games.forEach((g, i) => {
    const c = document.createElement('div'); c.className = 'cab' + (i === sel ? ' sel' : '');
    c.innerHTML = '<div class="scr"></div><div class="nm"></div><button class="go">PLAY</button>';
    c.querySelector('.scr').textContent = clean(g.name).slice(0, 28).toUpperCase(); c.querySelector('.nm').textContent = clean(g.name);
    c.onclick = () => { sel = i; mark(); }; c.querySelector('.go').onclick = (e) => { e.stopPropagation(); play(i); };
    hall.append(c);
  });
}
const mark = () => { [...$('hall').children].forEach((c, i) => c.classList.toggle('sel', i === sel)); $('hall').children[sel]?.scrollIntoView({inline: 'center', block: 'nearest', behavior: 'smooth'}); };
function say(t, ms = 5000) { const m = $('msg'); m.textContent = t; m.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => m.classList.remove('on'), ms); }

// ---- the emulator slot ----
async function play(i) {
  const g = games[i]; if (!g) return;
  try { await import('./emu/loader.js'); } catch { /* not installed */ }
  if (!window.DCEmu) { say('No emulator is installed on this device yet. Drop a web Dreamcast core into sega/emu/ (see sega/README.md).', 9000); return; }
  $('stage').classList.add('on');
  try { await window.DCEmu.start({el: $('emu'), file: g, pads: () => [...navigator.getGamepads()].filter(Boolean)}); } catch (e) { $('stage').classList.remove('on'); say('The emulator would not start: ' + e.message, 9000); }
}
$('quit').onclick = () => { try { window.DCEmu?.stop?.(); } catch {} $('emu').textContent = ''; $('stage').classList.remove('on'); };

// ---- phones as controllers (the PhonePad relay): a phone pad also walks the cabinets ----
let pad = null;
$('phones').onclick = async () => {
  if (!pad) try { const {PhonePad} = await import(/* webpackIgnore: true */ `${PHONEPAD_RELAY}/phonepad-host.js`); pad = await PhonePad.start({relay: PHONEPAD_RELAY, layout: 'pad', seats: 4}); } catch { say('Phones are offline right now.'); return; }
  $('join').classList.toggle('on'); try { pad.drawQR($('qr'), 4); } catch {} $('code').textContent = pad.code || '';
};
let prev = {};
setInterval(() => {
  const gps = [...navigator.getGamepads()].filter((g) => g && /phonepad/i.test(g.id));
  $('pads').textContent = gps.length ? gps.length + ' PHONE' + (gps.length > 1 ? 'S' : '') + ' READY' : '';
  if ($('stage').classList.contains('on')) return;
  const g = gps[0]; if (!g) return; const ax = g.axes[0] || 0, a = g.buttons[0]?.pressed, bk = g.buttons[1]?.pressed;
  const dir = ax > 0.6 ? 1 : ax < -0.6 ? -1 : 0;
  if (dir && !prev.dir && games.length) { sel = (sel + dir + games.length) % games.length; mark(); }
  if (a && !prev.a) play(sel); if (bk && !prev.b) $('back').click();
  prev = {dir, a, b: bk};
}, 60);
addEventListener('keydown', (e) => { if ($('stage').classList.contains('on')) return; if (e.key === 'ArrowRight' && games.length) { sel = Math.min(games.length - 1, sel + 1); mark(); } if (e.key === 'ArrowLeft') { sel = Math.max(0, sel - 1); mark(); } if (e.key === 'Enter') play(sel); });
$('back').onclick = () => { location.href = '../arcade/?at=segaroom'; };
draw();
