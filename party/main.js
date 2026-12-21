import { SEATS, COLORS, NAMES, Match, rank, pickRandom, rng, Sfx, Pads, startPhones } from './framework.js';
import { Stage } from './stage.js';
import sprint from './games/sprint.js'; import coin from './games/coinrain.js'; import echo from './games/echotiles.js'; import potato from './games/potato.js'; import red from './games/redlight.js';
import maths from './games/quickmaths.js'; import clash from './games/colorclash.js'; import cake from './games/cakestack.js'; import balloon from './games/balloon.js'; import hurdle from './games/hurdle.js';
import rps from './games/rps.js'; import heart from './games/heartbeat.js'; import swim from './games/swim.js'; import pit from './games/pitstop.js'; import limbo from './games/limbo.js';
import balance from './games/balance.js'; import whack from './games/whack.js'; import boulder from './games/boulder.js'; import magnet from './games/magnet.js'; import rocket from './games/rocket.js';
export const GAMES = [sprint, coin, echo, potato, red, maths, clash, cake, balloon, hurdle, rps, heart, swim, pit, limbo, balance, whack, boulder, magnet, rocket];
const $ = (id) => document.getElementById(id), sfx = new Sfx(), pads = new Pads(), S = new Stage($('c')), COL = [0xff5a3c, 0x2f9bff, 0xffd23a, 0x3ddc84];
let humans = 1, match = null, mode = 'idle', core = null, mod = null, view = null, tmr = 0, phones = null, lastBig = '', seed = Date.now() % 100000, single = false;
// plates: chunky voxel-bevel bitmaps drawn once (no CSS gradients, no rounded corners)
function plate(hex, dark) { const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d'); const f = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  f('#20123a', 4, 0, 40, 48); f('#20123a', 0, 4, 48, 40); f(dark, 4, 4, 40, 40); f(hex, 6, 6, 36, 34); f('#ffffff55', 6, 6, 36, 4); f('#ffffff33', 6, 6, 4, 34); f('#0003', 6, 36, 36, 4); return c.toDataURL(); }
const SH = ['#7a1f10', '#0f3f80', '#8a6a00', '#126a3a']; const P = COLORS.map((h, i) => plate(h, SH[i])); const PW = plate('#fff1c4', '#a8803a'), PD = plate('#8a7ab0', '#3a2a66');
const skin = (el, url) => { el.style.borderImageSource = `url(${url})`; el.style.background = 'none'; };
document.querySelectorAll('.btn').forEach((b) => skin(b, PW)); ['dl', 'dr', 'du', 'dd', 'ba'].forEach((i) => skin($(i), i === 'ba' ? P[0] : PD));
$('hud').innerHTML = '<div class="chip"></div><div class="chip"></div><span id="timer"></span><div class="chip"></div><div class="chip"></div>'; $('hud').querySelectorAll('.chip').forEach((d, i) => skin(d, P[i]));
const setHud = () => [...$('hud').querySelectorAll('.chip')].forEach((d, i) => { const sc = core ? core.score[i] : 0; d.textContent = NAMES[i] + (i >= humans ? ' BOT' : '') + ' ' + Math.floor(sc); });
$('np').innerHTML = [1, 2, 3, 4].map((n) => `<button class="btn" data-n="${n}">${n} PLAYER${n > 1 ? 'S' : ''}</button>`).join(''); document.querySelectorAll('#np .btn').forEach((b) => { skin(b, PW); b.onclick = () => { humans = +b.dataset.n; mark(); }; });
const mark = () => document.querySelectorAll('#np .btn').forEach((b) => b.classList.toggle('on', +b.dataset.n === humans)); mark();
$('plist').innerHTML = GAMES.map((g, i) => `<button class="btn" data-i="${i}">${g.name}</button>`).join(''); document.querySelectorAll('#plist .btn').forEach((b) => { skin(b, PW); b.onclick = () => { match = new Match([GAMES[+b.dataset.i]], 1); single = true; next(); }; });
$('b5').onclick = () => { match = new Match(pickRandom(GAMES, 5, seed++), 5); single = false; next(); };
$('ball').onclick = () => { match = new Match(GAMES, GAMES.length); single = false; next(); };
$('bpick').onclick = () => { $('menu').hidden = true; $('pick').hidden = false; }; $('bback').onclick = () => { $('pick').hidden = true; $('menu').hidden = false; };
$('bph').onclick = async () => { try { if (!phones) phones = await startPhones({ b0: 'GO', b1: 'GO' }); phones.drawQR($('qr'), 5); $('qrbox').hidden = false; $('qrcode').textContent = phones.code; humans = Math.max(humans, 2); mark(); } catch (e) { $('bph').textContent = 'PHONES OFFLINE'; } };
// on-screen pad (coarse pointers): d-pad + big button for seat 0
const touch = { x: 0, y: 0, h: false }; pads.touch = touch; const hold = (id, fn) => { const e = $(id); e.addEventListener('pointerdown', (ev) => { ev.preventDefault(); fn(true); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => e.addEventListener(n, () => fn(false))); };
hold('dl', (d) => (touch.x = d ? -1 : touch.x === -1 ? 0 : touch.x)); hold('dr', (d) => (touch.x = d ? 1 : touch.x === 1 ? 0 : touch.x)); hold('du', (d) => (touch.y = d ? -1 : 0)); hold('dd', (d) => (touch.y = d ? 1 : 0)); hold('ba', (d) => { touch.h = d; if (d) pads.L.press(0); });
function big(t, ms = 0) { if (lastBig === t) return; lastBig = t; $('big').textContent = t; $('big').style.color = '#ffd23a'; if (ms) setTimeout(() => { if (lastBig === t) { $('big').textContent = ''; } }, ms); }
function next() { hideBand(); if (match.finished) return champion(); mod = match.current; ['menu', 'pick', 'res'].forEach((i) => ($(i).hidden = true)); $('hud').style.display = 'none'; $('pad').classList.remove('live');
  mode = 'load'; view = null; const my = mod; S.preload(mod.models || []).then(() => { if (mod !== my) return; S.theme = mod.theme; S.clear(); core = mod.make(seed++ * 7 + 3, SEATS); S.fit = mod.fit; S.fit.tilt = .95; S.place(); view = mod.build(S, core, COL); tmr = 0; lastBig = ''; mode = 'card'; });
  const c = $('card'); c.hidden = false; c.innerHTML = `<p>ROUND ${match.i + 1} OF ${match.rounds}</p><h1>${mod.name}</h1><h2>${mod.rule}</h2><p>${mod.controls}</p>`; }
function pop(e) { const t = { good: '+1', pop: '+2', fin: 'WIN', bad: 'MISS', boom: 'BOOM', hit: '' }[e[0]]; const i = e[1]; if (!t || i === undefined || typeof i !== 'number') return; const ch = $('hud').querySelectorAll('.chip')[i]; if (!ch) return; const r = ch.getBoundingClientRect(), d = document.createElement('div'); d.textContent = t; d.style.cssText = `position:fixed;left:${r.left + r.width / 2}px;top:${r.bottom}px;transform:translateX(-50%);color:${e[0] === 'bad' || e[0] === 'boom' ? '#ff5a3c' : '#ffd23a'};font-size:5vmin;text-shadow:0 .1em 0 #20123a;pointer-events:none;transition:all .7s ease-out;z-index:3`; document.body.appendChild(d); requestAnimationFrame(() => { d.style.top = r.bottom + 40 + 'px'; d.style.opacity = 0; }); setTimeout(() => d.remove(), 800); }
function hideBand() { const b = $('lightband'); if (b) b.style.display = 'none'; }
function results() { hideBand(); mode = 'res'; sfx.play('end'); const pts = match.record(core.score), pl = rank(core.score); $('pad').classList.remove('live'); const r = $('res'); r.hidden = false;
  const order = [0, 1, 2, 3].sort((a, b) => pl[a] - pl[b]), hs = [34, 26, 20, 14];
  r.innerHTML = `<h2>${mod.name}</h2><div class="pod">${order.map((i, k) => `<div data-i="${i}" style="height:${hs[k] * 2.2}%">${NAMES[i]}<br>${Math.floor(core.score[i])}<br>+${pts[i]}</div>`).join('')}</div><p>TOTAL ${NAMES.map((n, i) => n + ' ' + match.total[i]).join('  ')}</p><div class="row"><button class="btn" id="rn">${match.finished ? 'CHAMPION' : 'NEXT ROUND'}</button><button class="btn" id="rr">REPLAY</button></div>`;
  r.querySelectorAll('.pod div').forEach((d) => skin(d, P[+d.dataset.i])); r.querySelectorAll('.btn').forEach((b) => skin(b, PW)); $('rn').onclick = next; $('rr').onclick = () => { match.i--; match.history.pop(); pts.forEach((p, k) => { match.total[k] -= p; match.raw[k] -= core.score[k]; }); next(); }; if (single) $('rn').textContent = 'MENU', $('rn').onclick = toMenu; else if (match.finished) $('rr').style.display = 'none'; }
function champion() { mode = 'champ'; sfx.play('win'); const w = match.champion(), r = $('res'); r.hidden = false; r.innerHTML = `<p>CHAMPION</p><h1 style="color:${COLORS[w]}">${NAMES[w]}</h1><p>${NAMES.map((n, i) => n + ' ' + match.total[i]).join('   ')}</p><button class="btn" id="rn">PLAY AGAIN</button>`; skin($('rn'), PW); $('rn').onclick = toMenu; for (let k = 0; k < 5; k++) setTimeout(() => S.burst((Math.random() - .5) * 10, 3, 0, COL[w], 30, 8), k * 300); }
function toMenu() { hideBand(); mode = 'idle'; $('res').hidden = true; $('menu').hidden = false; $('hud').style.display = 'none'; S.clear(); view = null; }
$('card').onclick = () => { if (mode === 'card' && tmr > 0.4) tmr = 3; };
let last = performance.now();
function loop(now) { const dt = Math.min(.05, (now - last) / 1000); last = now; requestAnimationFrame(loop);
  if (mode === 'card') { tmr += dt; if (tmr >= 3) { mode = 'count'; tmr = 0; $('card').hidden = true; $('hud').style.display = 'flex'; $('pad').classList.add('live'); sfx.play('tick'); } }
  else if (mode === 'count') { tmr += dt; const n = 3 - Math.floor(tmr); if (tmr < 3) { if (lastBig !== String(n)) sfx.play('tick'); big(String(n)); } else { $('big').textContent = ''; big('GO!', 700); sfx.play('go'); mode = 'play'; tmr = 0; } }
  else if (mode === 'play') { tmr += dt; const inp = pads.read(), r = rng(Math.floor(tmr * 30) + 1); const h = Math.max(humans, ...[...pads.seatsLive].map((s) => s + 1));
    for (let i = h; i < SEATS; i++) Object.assign(inp[i], { a: false, h: false, x: 0, y: 0 }, core.bot(i, tmr, r)); for (let i = 0; i < Math.min(h, SEATS); i++) { if (!pads.seatsLive.has(i) && i >= 1 && false) continue; }
    core.step(dt, inp); core.ev.forEach((e) => { pop(e); sfx.play({ fin: 'win', boom: 'end', pop: 'pop' }[e[0]] || e[0]); }); setHud(); $('timer').textContent = Math.max(0, Math.ceil(mod.secs - core.t));
    if (core.done) { mode = 'over'; tmr = 0; big('TIME!'); } }
  else if (mode === 'over') { tmr += dt; if (tmr > 1.2) { $('big').textContent = ''; lastBig = ''; $('timer').textContent = ''; results(); } }
  if (view) mod.update(S, core, view, dt); S.frame(dt);
  if (mode === 'idle' || mode === 'champ') S.root.rotation.y = Math.sin(S.t * .3) * .2; else S.root.rotation.y = 0; }
requestAnimationFrame(loop);
window.__party = { get phones() { return phones; }, get pads() { return pads; }, get mode() { return mode; }, get core() { return core; }, start: (n) => { humans = n || 1; $('b5').click(); }, skip: () => { tmr = 3; }, GAMES };
addEventListener('error', (e) => console.error('ERR', e.message));
