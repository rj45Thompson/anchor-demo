// Bakudan Bash: a friend joins a room, gets tired of waiting, presses BACK and starts a solo game. Then the host presses Start.
// Shipped leaveNet / joinRoom / mainMenu / onlineMenu / start / onSnap cut out of bomber/main.js, over the shipped net.js on the fake network.
import fs from 'node:fs'; import { DIR, url, settle } from './fakenet.mjs'; let bad = 0; const say = (m) => { if (m.startsWith('FAIL')) bad = 1; console.log(m); };
const src = fs.readFileSync(DIR + '/main.js', 'utf8'), N = await import(url('net.js')), core = await import(url('core.js'));
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error('not found ' + a); return src.slice(i, j); };
const text = (cut('function leaveNet()', 'async function hostRoom()') + cut('async function joinRoom(', '/* ----') + cut('function start(o)', 'function togglePause') + cut('function mainMenu()', 'function optionsHtml') + cut('function onSnap(s)', '/* ----')).replaceAll("import('./net.js')", 'importNet()');
async function run(name, solo, leaveFirst) {
  const els = {}, $ = (id) => els[id] ||= { style: {}, dataset: {}, classList: { remove() {}, add() {} } };
  const p = new Function('$', 'importNet', 'setTimeout', 'NAMES', `let net = null, mode = 'menu', isHost = true, mySlot = 0, round = 0, here = [0], cast = [0,1,2,3], view = null, g = null, paused = false, lastSnap = 0; const wins = [0,0,0,0], kos = [0], cfg = {}, picks = {}, remote = {}, menu = {}, hud = { dataset: {} }, banner = $('banner'), localStorage = { getItem: () => null }, sfx = { win() {}, champion() {} };
    const startAudio = () => {}, musicLabel = () => '', sfxLabel = () => '', clearDyn = () => {}, showBanner = () => {}, guestLobby = () => {}, setupMenu = () => {}, hostRoom = () => {}, buildLevel = () => {}, readyBanner = () => {}, howTo = () => {}, handleEvents = () => {}, decode = (s) => s;
    const newRound = () => { round++; g = { name: 'the solo game', winner: null }; view = g; };
    ${text}; return { joinRoom, onlineMenu, start, leaveNet, get net() { return net; }, get mode() { return mode; }, get view() { return view; }, get g() { return g; } };`)($, async () => N, () => 0, core.NAMES);
  const h = await N.openRoom(name.slice(0, 4), true, {}); await settle(); p.onlineMenu(); await p.joinRoom(name.slice(0, 4)); await settle();
  if (!p.net) throw new Error('did not join'); if (leaveFirst) p.leaveNet(); $('oBack').onclick(); if (solo) p.start({ couch: false, online: false });
  h.sendSnap({ name: 'the host\'s match', r: 1, ev: [], winner: null }); await settle();
  const want = solo ? 'the solo game' : undefined, got = p.view?.name, ok = got === want && (solo || p.mode === 'menu');
  say(`${ok ? 'PASS' : 'FAIL'} ${name}: after the host starts, the screen shows ${got ?? 'the menu'}, mode ${p.mode}${solo ? ', but the keys still drive ' + p.g.name : ''}`); }
await run('AAAA control, room left properly, solo', true, true); await run('BBBB BACK, then solo', true, false); await run('CCCC BACK, sitting at the main menu', false, false); process.exit(bad);
