// Runs the SHIPPED bomber/main.js game-flow code (sliced by line anchors, not rewritten) on a small stub page, with the shipped core.js.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { pathToFileURL } from 'node:url';
// BOMBER_DIR=<another bomber folder> runs the same tests against that copy (an older version, for a before and after).
export const DIR = process.env.BOMBER_DIR || path.join(import.meta.dirname, '..');
import { First } from '../../core/first/first.js'; import { createPunch } from '../../core/punch/punch.js';
export const core = await import(pathToFileURL(path.join(DIR, 'core.js')).href);
const src = fs.readFileSync(path.join(DIR, 'main.js'), 'utf8').replace(/\r/g, '');
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error('anchor ' + a + ' / ' + b); return src.slice(i, j); };
export function page({ pads = [], store = {} } = {}) {
  let clock = 1000; const timers = [], docL = [], winL = {};
  const mk = (id) => ({ id, innerHTML: '', textContent: '', hidden: false, dataset: {}, style: { setProperty() {} }, children: [], onclick: null, tagName: 'DIV', focus() { document.activeElement = this; }, classList: { s: new Set(), add(x) { this.s.add(x); }, remove(x) { this.s.delete(x); }, toggle() {}, contains(x) { return this.s.has(x); } }, addEventListener() {}, appendChild() {}, remove() {}, closest() { return null; }, querySelector: () => mk('q'), offsetParent: {}, click() { this.onclick?.({ currentTarget: this }); } });
  const perm = {}, inMenu = {}; const menu = perm.menu = mk('menu');
  let html = ''; Object.defineProperty(menu, 'innerHTML', { get: () => html, set: (v) => { html = v; for (const k in inMenu) delete inMenu[k]; } });
  menu.querySelectorAll = () => [...html.matchAll(/<button[^>]*id="(\w+)"/g)].map((m) => $(m[1]));
  const $ = (id) => { if (perm[id]) return perm[id]; if (html.includes(`id="${id}"`)) return (inMenu[id] ??= mk(id)); if (['banner', 'hud', 'howto', 'board', 'kofeed', 'ff', 'pauseBtn', 'netwait', 'touch', 'c0', 'c1', 'c2', 'c3', 'clock'].includes(id)) return (perm[id] = mk(id)); return null; };
  const document = { activeElement: null, createElement: mk, addEventListener: (t, f) => docL.push(f) };
  const sfx = new Proxy({}, { get: () => () => {} });
  const ctx = { ...core, First, createPunch, Hand: class { show() {} }, popWord() {}, lastDanger: new Set(), vkeys: new Set(), W: core.W, H: core.H, console, Math, JSON, Object, Number, String, Set, Array, URLSearchParams, document, menu, $, sfx, banner: $('banner'), hud: $('hud'), location: { search: '' }, navigator: { getGamepads: () => pads }, performance: { now: () => clock },
    localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, setTimeout: (f, ms) => { timers.push([clock + ms, f]); return timers.length; }, clearTimeout() {}, matchMedia: () => ({ matches: false }),
    addEventListener: (t, f) => (winL[t] ??= []).push(f), startAudio() {}, toggleMusic() {}, toggleSfx() {}, musicLabel: () => 'Music', sfxLabel: () => 'Sounds', CSS: ['a', 'b', 'c', 'd'], COLORS: [1, 2, 3, 4], buildLevel() {}, clearDyn() {}, WORLD: () => ({ x: 0, z: 0 }), boomFx() {}, flash() {}, ringAt() {}, boltAt() {}, popCharm() {}, puff() {}, fxAt() {}, dyn: { players: [] }, shake: 0, chainN: 0, chainT: 0, hitHold: 0, setSafe() {}, safe: 0 };
  ctx.globalThis = ctx; vm.createContext(ctx);
  const code = [
    cut('const held = new Set()', "$('touch').addEventListener('pointerdown'"),   // keys + pads
    cut("let startHold = 0, mode = 'menu'", 'const encode = () =>'),               // cfg .. newRound .. simStep .. standings .. events
    cut('function start(o)', 'function onlineMenu()'),                             // start, pause, BACK, leaveNet
    cut('const padWas = {}', '/* ---- if the level draws black'),                  // padMenu
    'function mainMenu(){ kos.fill(0); mode="menu"; paused=false; menu.innerHTML="MAIN"; }',   // stub: only the state lines of the shipped one
    // the frame loop's own game lines, in the shipped order, without drawing
    'let acc_=0; function tick(dt,nowMs){ ' + cut("  if (mode === 'play' && !paused && g && isHost) {", "  if (mode === 'play' && net && !isHost)") + ' padMenu(); showStandings(view); bell(view); }',
    'globalThis.X = { get g(){return g}, get mode(){return mode}, get paused(){return paused}, get view(){return view}, cfg, wins, held, start, newRound, simStep, showStandings, onRoundEnd, togglePause, tick, padMenu };',
  ].join('\n');
  vm.runInContext(code, ctx);
  return { X: ctx.X, $, menu, store, docClick: (id) => { const el = { click() { this.left = true; } }; const e = { target: { closest: (s) => (s === '#' + id ? el : null) }, stopPropagation() {}, preventDefault() {} }; for (const f of docL) f(e); return el; },
    key: (t, code) => { for (const f of winL[t] || []) f({ code, target: { tagName: 'DIV' }, preventDefault() {}, repeat: false }); },
    run(sec, hz = 60, each) { for (let i = 0; i < Math.round(sec * hz); i++) { clock += 1000 / hz; each?.(i); for (let k = timers.length - 1; k >= 0; k--) if (timers[k] && timers[k][0] <= clock) { const f = timers[k][1]; timers[k] = null; f(); } ctx.X.tick(1 / hz, clock); } } };
}
export const say = (ok, m) => { if (!ok) process.exitCode = 1; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
