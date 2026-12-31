// The QUAKE MODS cabinet: LibreQuake (free/), or the player's own Quake, and a mod (files.js reads them), our hook (hook.js), the engine and touch controls of games/quake.
// The files are read into this page and kept in this browser (IndexedDB); there is no upload anywhere. SPDX-License-Identifier: GPL-2.0-only
import {readBase, readMod} from './files.js';
import {installHook} from './hook.js';
import {LEVELS, KIT, DIR, load, join} from './free/free.js';

const $ = (s) => document.querySelector(s), HERE = new URL('./', import.meta.url).href;
const pick = {base: null, mod: null, hook: localStorage.getItem('quakemods.hook') !== '0'};
let engine = false, hookState = null;

// ---------- kept on this device ----------
const db = () => new Promise((ok, no) => { const r = indexedDB.open('quakemods', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const store = async (mode, fn) => { const d = await db(); try { return await new Promise((ok, no) => { const t = d.transaction('files', mode), q = fn(t.objectStore('files')); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } };
const keep = (key, value) => store('readwrite', (s) => value ? s.put(value, key) : s.delete(key)).catch((e) => console.warn('quakemods: not kept for next time', e));
const kept = (key) => store('readonly', (s) => s.get(key)).catch(() => null);

// ---------- the picker ----------
const FREE = 'A free game by the LibreQuake team, in the style of Quake. Nine levels, real monsters.';
const say = (tile, text, how = '') => { const p = $(tile + ' .say'); p.textContent = text; $(tile).dataset.how = how; };
const MB = (g) => (g.paks.reduce((n, p) => n + p.length, 0) / 1e6).toFixed(0) || 0;
function show() {
  const {base, mod, hook} = pick;
  $('#tBase h2').textContent = base ? 'YOUR QUAKE' : 'LIBREQUAKE'; $('#tBase img').src = base ? 'ui/door.webp' : 'ui/free.webp'; $('#dropBase').hidden = !base; $('#pickBase').textContent = base ? 'PICK FILES' : 'USE MY QUAKE';
  if (base) say('#tBase', `Full game found, ${MB(base)} MB.`, 'ok'); else say('#tBase', FREE);
  if (mod) say('#tMod', `${mod.name.toUpperCase()}: ${mod.code ? 'mod' : 'levels'}${mod.maps.length ? `, ${mod.maps.length} level${mod.maps.length > 1 ? 's' : ''}` : ''}.`, 'ok');
  $('#dropMod').hidden = !mod;
  $('#hookOn').textContent = hook ? 'HOOK IS ON' : 'HOOK IS OFF'; $('#hookOn').setAttribute('aria-pressed', hook); $('#tHook').dataset.how = hook ? 'ok' : '';
  const mine = (mod ? mod.maps : []).map((m) => [m, m]), sel = $('#map'), was = sel.value, last = localStorage.getItem('quakemods.level');
  const theirs = (base ? [['start', 'start']] : LEVELS).filter(([m]) => !mine.some(([n]) => n === m)), first = mine.some(([m]) => m === 'start') ? [['start', 'start'], ...mine.filter(([m]) => m !== 'start'), ...theirs] : [...mine, ...theirs];
  sel.replaceChildren(...first.map(([m, t]) => new Option(t, m))); $('#mapRow').hidden = first.length < 2; for (const v of mod ? [was] : [was, last]) if (v && first.some(([m]) => m === v) && (!mine.length || mine.some(([m]) => m === v))) { sel.value = v; break; }
  $('#start').disabled = !engine;
  $('#why').textContent = !engine ? 'Getting ready.' : [mod ? mod.name : base ? 'Quake' : 'LibreQuake', hook ? 'with the hook' : ''].filter(Boolean).join(' ') + (base ? '. Ready.' : KIT.includes(sel.value) && !mod ? '. A hard level: you start with armour and two better guns.' : '. About 13 MB to load.');
  $('#forget').hidden = !(base || mod);
}
const bytes = (list) => Promise.all([...list].map(async (f) => ({path: f.webkitRelativePath || f.name, bytes: new Uint8Array(await f.arrayBuffer())})));
async function take(tile, key, input, reader) {
  if (!input.files.length) return;
  say(tile, 'Reading.');
  try {
    const got = await reader(await bytes(input.files));
    if (key === 'base' && !got.full) throw new Error('That is the free shareware part. It may not be changed, so mods need the full game: pick PAK1.PAK as well.');
    pick[key] = got; await keep(key, got);
  } catch (e) { pick[key] = null; keep(key, null); show(); say(tile, e.message, 'bad'); input.value = ''; return; }
  input.value = ''; show();
}
$('#pickBase').onclick = () => $('#inBase').click();
$('#pickMod').onclick = () => $('#inMod').click();
$('#pickDir').onclick = () => $('#inDir').click();
$('#inBase').onchange = (e) => take('#tBase', 'base', e.target, readBase);
$('#inMod').onchange = (e) => take('#tMod', 'mod', e.target, readMod);
$('#inDir').onchange = (e) => take('#tMod', 'mod', e.target, readMod);
if (matchMedia('(pointer: coarse)').matches) $('#pickDir').hidden = true;   // phones have no folder picker
const NONE = $('#tMod .say').textContent;
$('#dropBase').onclick = () => { pick.base = null; keep('base', null); show(); };
$('#map').onchange = (e) => { if (!pick.base && !pick.mod) localStorage.setItem('quakemods.level', e.target.value); show(); };
$('#dropMod').onclick = () => { pick.mod = null; keep('mod', null); say('#tMod', NONE); show(); };
$('#hookOn').onclick = () => { pick.hook = !pick.hook; localStorage.setItem('quakemods.hook', pick.hook ? '1' : '0'); show(); };
$('#forget').onclick = () => { pick.base = pick.mod = null; keep('base', null); keep('mod', null); say('#tMod', NONE); show(); };

const PAD = ['CTRL +attack', 'MOUSE1 +attack', 'SPACE +jump', 'ENTER +jump', 'UPARROW +forward', 'DOWNARROW +back', 'LEFTARROW +left', 'RIGHTARROW +right', ', +moveleft', '. +moveright', 'e "impulse 10"'].map((b) => `bind ${b}\n`).join('');
// ---------- what games/quake/app.js asks for when PLAY is pressed ----------
const home = () => pick.base ? 'myquake' : DIR, folder = () => pick.mod ? (pick.mod.flag ? pick.mod.flag.slice(1) : (pick.base ? 'mod-' : 'lq-') + pick.mod.name.replace(/[^\w-]/g, '_').slice(0, 30)) : home();
window.QuakeOwn = {
  get save() { return folder(); },
  get args() { return ` -basedir ${home()}` + (pick.mod ? pick.mod.flag ? ' ' + pick.mod.flag : ' -game ' + folder() : ''); },
  get map() { return $('#map').value || 'start'; },
  // LibreQuake's own settings (and some mods') clear every key first: the ones the touch pad and this page's key list use are set again
  get commands() { return PAD + (pick.hook ? 'bind f +hook\nbind mouse2 +hook\n' : 'unbind f\n'); },
  async ready(memory, tell) {
    document.body.classList.toggle('hook', pick.hook);
    const put = (dir, g) => g.paks.forEach((p, i) => { memory[`${dir}/pak${i}.pak`] = p.buffer.byteLength === p.length ? p.buffer : p.slice().buffer; });
    if (pick.base) put('myquake', pick.base); else await load(memory, this.map, (n) => { document.body.classList.add('filling'); $('#status').style.setProperty('--n', n + '%'); tell(`LIBREQUAKE ${n}%`); });
    document.body.classList.remove('filling');
    if (pick.mod) put(folder(), pick.mod);
    // the engine adds its own commands when it starts: ours go in right after
    const init = Host.InitLocal, {hook, base} = pick;
    Host.InitLocal = function () { init(); if (hook) hookState = installHook(); if (!base) join(window, (text, again) => { if (text) tell(text, again); else $('#status').hidden = true; }); };
  },
};

// the canvas, the touch pad, the pause screen and the engine's shaders are the QUAKE cabinet's: taken from its page, so there is one copy
async function borrow() {
  const r = await fetch(HERE + '../quake/index.html'); if (!r.ok) throw new Error('quake page ' + r.status);
  const page = new DOMParser().parseFromString(await r.text(), 'text/html');
  document.head.append(document.importNode(page.querySelector('style'), true));
  for (const e of page.querySelectorAll('#mainwindow,#progress,#loading,#pad,#top,#status,#paused,script[type^="x-shader"]')) document.body.append(document.importNode(e, true));
  const b = document.createElement('button'); b.type = 'button'; b.className = 'key hookKey'; b.dataset.name = 'HOOK'; b.dataset.key = 'f'; b.textContent = 'HOOK'; $('#buttons').append(b);
  await import('../quake/app.js');
}
const [base, mod] = await Promise.all([kept('base'), kept('mod'), borrow().then(() => { engine = true; }).catch((e) => { console.error(e); say('#tBase', 'The engine did not load. Check your connection and open this page again.', 'bad'); })]);
pick.base ||= base; pick.mod ||= mod;   // a file picked while the page was still loading wins over the kept one
show();
window.__quakemods = {pick, get hook() { return hookState; }};   // for the checks
