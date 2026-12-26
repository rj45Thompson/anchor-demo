// PC: sound was OFF in the hall; the player opens a game over the hall, turns sound ON in it, comes back. Is the hall audible?
// Real: audio/mute.js in the hall page and in the game's frame (two vm windows, one storage, 'storage' events between them); main.js sound(), its __auMute lines, onOpen, onClose (sliced).
import fs from 'node:fs'; import vm from 'node:vm';
const AD = import.meta.dirname.replaceAll('\\', '/') + '/../../', MUTE = fs.readFileSync(AD + 'audio/mute.js', 'utf8'), main = fs.readFileSync(AD + 'arcade/main.js', 'utf8').replaceAll('\r', '');
const store = new Map(), pages = [];
function page() { const L = {}; const w = {addEventListener: (k, f) => (L[k] ||= []).push(f), dispatchEvent() {}, CustomEvent: class {}, document: {currentScript: null}, fire: (k) => (L[k] || []).forEach((f) => f({}))};
  w.localStorage = {getItem: (k) => store.has(k) ? store.get(k) : null, setItem: (k, v) => { store.set(k, v); for (const p of pages) if (p !== w) p.fire('storage'); }}; w.window = w; pages.push(w); vm.runInContext(MUTE, vm.createContext(w)); return w; }
function round(startMuted, inGame) { store.clear(); pages.length = 0; if (startMuted) store.set('au.muted', '1'); const hall = page();
  const lines = main.split('\n'), a = lines.findIndex((l) => l.startsWith('  const sound = () =>')), b = lines.findIndex((l, i) => i > a && l === '  sound();');
  const on = lines.find((l) => l.startsWith('    onOpen() {')), cl = lines.find((l) => l.startsWith('    onClose() { lobby.pause(false)')).replace(/\}\);\s*$/, '');
  const h = new Function('window', 'localStorage', `const view = {audio: {muted: false}, AC: () => null}, save = {data: {settings: {sound: true}}, save() {}}; let muted = false, cab = null; void muted; const lobby = {pause() {}, pushIn() {}}, prompt = () => {};
    ${lines.slice(a, b + 1).join('\n')}
    const o = {${on}\n${cl}}; return {o, view, save};`)(hall, hall.localStorage);
  h.o.onOpen(); const game = page(); if (inGame !== null) game.__auMute.set(inGame); h.o.onClose();
  return {menuSaysSound: h.save.data.settings.sound ? 'ON' : 'OFF', shared: hall.__auMute.muted() ? 'OFF' : 'ON', hallEffects: h.view.audio.muted ? 'silent' : 'play'}; }
let bad = 0; const t = (n, r, ok) => console.log((ok || bad++, '') + (ok ? 'ok   ' : 'FAIL ') + n + ': ' + JSON.stringify(r));
let r = round(false, null); t('control: ON, game opened and closed', r, r.hallEffects === 'play'); r = round(true, null); t('control: OFF, game opened and closed', r, r.hallEffects === 'silent');
r = round(true, false); t('OFF in the hall, turned ON inside the game, back', r, r.hallEffects === 'play');
r = round(false, true); t('ON in the hall, turned OFF inside the game, back', r, r.hallEffects === 'silent');
process.exit(bad ? 1 : 0);
