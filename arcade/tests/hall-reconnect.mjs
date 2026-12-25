// The hall's shared room: the wifi blinks once (or is out for the first 5 s). Does the hall ever dial again?
// Real: void-titan/net.js (imported), lobby.js goOnline()+lost() and main.js onLost/online()/setNet() (sliced by text). Fake: WebSocket, clock, the DOM.
import fs from 'node:fs'; import {pathToFileURL} from 'node:url';
const AD = import.meta.dirname.replaceAll('\\', '/') + '/../../', CASE = process.argv[2] || 'blip';
let now = 0, timers = [], id = 1; globalThis.setTimeout = (f, ms = 0) => { timers.push({id, at: now + ms, f}); return id++; }; globalThis.clearTimeout = (i) => { timers = timers.filter((t) => t.id !== i); }; globalThis.document = {hidden: false}; globalThis.setInterval = (f, ms) => { const t = {id: id++, at: now + ms, f: () => { t.at = now + ms; timers.push(t); f(); }}; timers.push(t); return t.id; };
let up = CASE !== 'late', dials = []; const socks = [], WL = {}; globalThis.addEventListener = (k, f) => (WL[k] ||= []).push(f);
globalThis.location = {search: ''};
globalThis.WebSocket = class { constructor(u) { dials.push([(now / 1000).toFixed(0) + 's', up ? 'reached' : 'no network']); this.readyState = 0; socks.push(this); const ok = up; setTimeout(() => { if (ok) { this.readyState = 1; this.onopen(); setTimeout(() => this.onmessage({data: JSON.stringify({t: 'lwelcome', id: 7})}), 20); } else this.onclose?.(); }, 50); } send() {} close() { this.readyState = 3; } drop() { this.readyState = 3; this.onclose(); } };
const net = await import(pathToFileURL(AD + 'void-titan/net.js').href);
const lob = fs.readFileSync(AD + 'arcade/lobby.js', 'utf8'), main = fs.readFileSync(AD + 'arcade/main.js', 'utf8');
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error('slice ' + a); return s.slice(i, j); };
const L = cut(lob, '  async function goOnline() {', '  function leave() {'), online = cut(main, '  function online() {', '  if (askProfile)'), onLost = cut(main, 'onLost: (w) =>', '}});').replace(/^onLost: /, 'const onLost = ');
const el = () => ({value: 'P', textContent: '', className: '', title: '', classList: {toggle() {}}}), els = {};
const api = new Function('net', '$', `
  let open = true, link = null, dialing = null, dialTok = 0, pendId = null, carry = null, ticket = null, parties = [], invite = null, myId = -1, ch = 0, netState = 'off', netWhy = '', said = null, others = 0, wentOnline = false, leaving = false; const LOCAL_ID = -1, ROOM = 'hall', mode = 'on', PARTY = false, CAMERA = false;
  const save = {data: {}}, me = () => ({x: 0, z: 0, tf: 0}), wire = (c) => c, readPcode = () => null, status = () => {}, onMsg = () => {}, avs = new Map([[-1, me()]]), send = () => {}, packFace = () => 0, ui = () => {}, drop = () => {}, avatar = () => ({}), dress = () => {}, crew = () => {};
  ${onLost}; const hub = {onLost};
  ${L}
  const lobby = {goOnline, note() {}};
  function setNet(state, reason = '') { netState = state; netWhy = reason; }
  ${online}
  online(); return () => netState;`)(net, (s) => els[s] || (els[s] = el()));
const run = async (sec) => { const end = now + sec * 1000; while (now < end) { now += 50; for (const t of timers.filter((t) => t.at <= now)) { timers = timers.filter((x) => x !== t); t.f(); } for (let i = 0; i < 4; i++) await null; } };
await run(3); console.log('after 3 s:', api()); if (CASE === 'blip') { up = false; socks[0].drop(); await run(5); up = true; console.log('the network was away for 5 s:', api()); } if (CASE === 'late') { await run(2); up = true; }
await run(600); for (const k of ['online', 'visibilitychange', 'focus']) (WL[k] || []).forEach((f) => f({})); await run(5);
console.log((api() === 'online' ? 'ok   ' : 'FAIL ') + CASE + ': network back for 10 minutes, hall is "' + api() + '"; dials: ' + JSON.stringify(dials)); process.exitCode = api() === 'online' ? 0 : 1;
