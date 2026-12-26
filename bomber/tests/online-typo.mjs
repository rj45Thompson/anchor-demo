// Bakudan Bash, ONLINE screen: type a wrong code, then the right one. The shipped leaveNet / hostRoom / joinRoom are cut out of bomber/main.js and run against the
// shipped bomber/net.js over the fake network; only `import('./net.js')` is pointed at it and setTimeout is a hand-driven clock.
import fs from 'node:fs'; import { DIR, url, settle } from './fakenet.mjs'; let bad = 0; const say = (m) => { if (m.startsWith('FAIL')) bad = 1; console.log(m); };
const src = fs.readFileSync(DIR + '/main.js', 'utf8'), N = await import(url('net.js')), core = await import(url('core.js'));
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error('not found ' + a); return src.slice(i, j); };
const text = (cut('function leaveNet()', 'function onlineMenu()') + cut('async function hostRoom()', 'function showRoster(') + cut('async function joinRoom(', '/* ----')).replaceAll("import('./net.js')", 'importNet()');
function page() {
  const els = {}, $ = (id) => els[id] ||= { style: {}, dataset: {}, set innerHTML(v) {}, get innerHTML() { return ''; } }, timers = []; let now = 0;
  const p = new Function('$', 'importNet', 'setTimeout', 'NAMES', 'castFor', `let net = null, mode = 'menu', isHost = true, mySlot = 0, round = 0, here = [0], cast = [0,1,2,3], wins = [0,0,0,0], menu = {}; const cfg = {}, picks = {}, remote = {}, remoteAt = {}, remoteTap = {}, localStorage = { getItem: () => null }, location = { origin: '', pathname: '' }, log = [];
    const startAudio = () => {}, lobbyChanged = () => {}, optionsHtml = () => '', wireOptions = () => {}, mainMenu = () => log.push('back at the main menu'), clearDyn = () => {}, showBanner = (a, b) => log.push(b), guestLobby = () => {}, onSnap = () => {}, newRound = () => {};
    ${text}; return { joinRoom, hostRoom, log, get net() { return net; }, get slot() { return mySlot; } };`)($, async () => N, (f, ms) => timers.push([now + ms, f]), core.NAMES, core.castFor);
  p.wait = async (ms) => { now += ms; for (const t of timers.splice(0)) if (t[0] <= now) t[1](); else timers.push(t); await settle(); }; p.msg = () => $('oMsg').textContent; p.code = () => p.hostCode; return p; }
async function host() { let roster; const h = await N.openRoom('GOOD', true, { onRoster: (r) => { roster = r; } }); await settle(); return { here: () => roster?.length ?? 1, h }; }
{ const h = await host(), a = page(); await a.joinRoom('GOOD'); await settle(); await a.wait(16000);
  say((h.here() === 2 && a.net ? 'PASS' : 'FAIL') + ` control, right code first time, 16 s later: in the room = ${!!a.net}, host counts ${h.here()} of 4; screen says "${a.msg()}"`); h.h.leave(); await settle(); }
{ const h = await host(), a = page(); await a.joinRoom('GOOP'); await settle(); await a.wait(8000); await a.joinRoom('GOOD'); await settle(); const was = `${h.here()} of 4, "${a.msg()}"`; await a.wait(8000);
  say((h.here() === 2 && a.net ? 'PASS' : 'FAIL') + ` wrong code, 8 s later the right code (joined: ${was}), 8 s after that: in the room = ${!!a.net}, host counts ${h.here()} of 4; screen says "${a.msg()}"`); h.h.leave(); await settle(); }
{ const a = page(); await a.joinRoom('GOOP'); await settle(); await a.wait(5000); await a.hostRoom(); await settle(); const was = !!a.net; await a.wait(11000);
  say((a.net ? 'PASS' : 'FAIL') + ` wrong code, 5 s later HOST A ROOM (open: ${was}), 11 s after that: the hosted room is open = ${!!a.net}`); }
process.exit(bad);
