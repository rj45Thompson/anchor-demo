// The big rock on screen: stores and wave, the build bar (one tap builds), the small map and the big one, warnings, the hints of the first minutes, what a
// hit looks like, the pause card, the workshop, and what is kept between runs. index.html owns the loop and the robot's rule cards; it calls this module.
import {BASE, nearest, dist} from './game.js';
import * as B from './base.js';
import {createRobot, HELLO, NEAR} from './robot.js';
import {createPunch} from '../core/punch/punch.js';

const $ = (s) => document.querySelector(s), el = (tag, o = {}, ...kids) => { const e = document.createElement(tag); for (const k in o) if (k === 'class') e.className = o[k]; else if (k.startsWith('on')) e[k] = o[k]; else if (k === 'html') e.innerHTML = o[k]; else e.setAttribute(k, o[k]); e.append(...kids); return e; };
const costHtml = (c, stock) => B.KINDS.filter((k) => c[k]).map((k) => `<u class="${stock && stock[k] + 1e-6 < c[k] ? 'no' : ''}"><i class="o ${k}"></i>${c[k]}</u>`).join('');
const KEYS = ['wall', 'gun', 'mortar', 'trap', 'lamp', 'dome'], SAVE = 'minebot-base';
const COL = {home: '#d98a4a', silver: '#cfe0f5', geode: '#3fe0c4', wreck: '#ffb347', ruby: '#ff3a62'};
const PLATES = {raider: [0xa02a38, 0x6a1a2a, 0x161824], runner: [0x86d81e, 0x4c8a10, 0xb4f03a], armour: [0x5678e0, 0x3a56b8, 0xdfe6f5], sneak: [0x55409a, 0x2a1e50, 0xb060ff], ram: [0x4e4660, 0xffc030, 0x2a2630], boss: [0x9a1c30, 0xd8a030, 0x15131e, 0xffb03a]};

/* ---------- what is kept ---------- */
const fresh = () => ({v: 1, credit: 0, perks: {}, best: {}, wins: {}, runs: 0, snap: null, losses: {}, ease: {}, full: {}, pats: 0});
export function loadBase() { try { const s = JSON.parse(localStorage.getItem(SAVE)); if (s && s.v === 1) return {...fresh(), ...s}; } catch { /* blocked or broken: a clean start */ } return fresh(); }
export const saveBase = (s) => { try { localStorage.setItem(SAVE, JSON.stringify(s)); } catch { /* storage blocked: this visit only */ } };

export function createBaseUi(G) {   // G: {w(), view, cue, boom, banner, at, log, begin(mode), running(), learn, has}
  const app = $('#app'), stage = $('#stage'), keep = loadBase(); let icons = null, W = null, freeze = 0, camHold = 0, camAuto = true, hintKey = '', fight = false, lastBuilt = null;
  const floats = [], fxs = []; let edge = null, seen = {}, mineT = 0, sellT = 0, sellAcc = null, gunT = 0, dugWas = null, wasHull = 0, hurtT = 0, stockWas = {};
  /* ---------- the parts ---------- */
  const hud = el('div', {id: 'bhud', hidden: ''}); hud.innerHTML = `<div class="stat wave"><span><b id="bWave">WAVE 0/6</b><small id="bNext"></small></span></div><div class="stat" id="stores">${B.KINDS.map((k) => `<span data-k="${k}"><i class="o ${k}"></i><b style="font-size:inherit;display:inline">0</b></span>`).join('')}</div>
    <div class="stat bs"><img data-art="base" alt="dome"><span><b id="bDome">0</b><div class="bar"><u id="bbDome"></u></div></span></div><div class="stat bs"><img data-art="drone" alt="robot"><span><b id="bBot">100</b><div class="bar"><u id="bbBot"></u></div></span></div><div class="stat bs cargo"><img data-art="rock" alt="load"><span><b id="bLoad">0</b><div class="bar"><u id="bbLoad"></u></div></span></div>`;
  const bar = el('div', {id: 'bbar', hidden: ''}), mini = el('button', {id: 'mini', type: 'button', hidden: '', 'aria-label': 'map: choose where to dig'}, el('canvas')), cam = el('button', {id: 'cambtn', type: 'button', hidden: ''}), hint = el('div', {id: 'hint'}), sheet = el('div', {id: 'bsheet', hidden: ''}), sos = el('button', {id: 'sos', type: 'button', hidden: ''}), send = el('button', {id: 'send', type: 'button', hidden: ''}), sidepad = el('div', {id: 'sides', hidden: ''});
  // the four sides round the dome: which one a tap builds on, and which ones they come to next (red: not ready, green: ready)
  const sideE = [0, 1, 2, 3].map((s) => { const b = el('button', {type: 'button', class: 's' + s, 'aria-label': 'build on the ' + B.SIDES[s].toLowerCase() + ' side'}); b.innerHTML = `<b>${B.SIDES[s][0]}</b><i></i>`; b.onclick = () => face(s); sidepad.append(b); return b; }); sidepad.append(el('img', {alt: '', class: 'mid'}));
  function face(s) { if (!W || W.over || !G.running()) return; if (B.frontOf(W) !== s) G.log.push(W.t, 'SIDE ' + B.SIDES[s]); B.faceTo(W, s); G.cue('ui'); if (big()?.mode === 'robot') mode('base', 2.2); else camHold = Math.max(camHold, 1.5); barSig = ''; }
  function sideTick(running) {
    const f = B.frontOf(W), to = B.comingTo(W), lack = B.missingFor(W), fight = W.pirates.length > 0; if (!seen.sides && !W.over && to.some((s) => s !== f)) { seen.sides = true; sidepad.classList.add('fresh'); setTimeout(() => sidepad.classList.remove('fresh'), 1600); }
    const off = !seen.sides || !running || W.over; if (sidepad.hidden !== !!off) sidepad.hidden = !!off; if (off) return; const m = sidepad.lastChild; if (!m._s && icons?.base) { m._s = 1; m.src = icons.base; }
    sideE.forEach((b, s) => { const c = (s === f ? 'on ' : '') + (to.includes(s) ? (fight ? 'hit' : lack.some((q) => q.side === s) ? 'next' : 'ok') : ''); if (b._c !== c) { b._c = c; b.className = 's' + s + ' ' + c; } });
  }
  stage.append(hud, bar, mini, cam, hint, sos, send, sidepad); document.body.append(sheet);
  const btn = {}; for (const k of [...KEYS, 'fix', 'pulse']) { const id = k === 'fix' ? 'bFix' : k === 'pulse' ? 'bPulse' : 'b_' + k; btn[k] = el('button', {type: 'button', id, 'aria-label': k === 'fix' ? 'repair everything' : k === 'pulse' ? 'pulse: throws them back' : (B.BUILD[k] || B.DOME).name}); btn[k].innerHTML = `<img alt=""><b>${k === 'fix' ? 'REPAIR' : k === 'pulse' ? 'PULSE' : (k === 'trap' ? 'TRAP' : (B.BUILD[k] || B.DOME).name.toUpperCase())}</b><em></em><span class="pips"></span>`; bar.append(btn[k]); }
  const punch = createPunch({seed: 5, vibrate: matchMedia('(pointer:coarse)').matches, juice: {shake: (n) => { G.view.big?.kick(n * 0.008); }, burst() {}, ring() {}, flash() {}}});
  const hit = (power) => { const r = punch({x: 0, y: 0, power}); if (power >= 0.75) freeze = Math.max(freeze, r.stop); };
  const say = (text, x, y, color, size = 22) => { const m = floats.find((f) => f.t < 0.7 && Math.abs(f.x - x) + Math.abs(f.y - y) < 60 && f.color === color); if (m && /^\+\d+$/.test(text) && /^\+\d+$/.test(m.text)) { m.text = '+' + (parseInt(m.text.slice(1), 10) + parseInt(text.slice(1), 10)); m.t = Math.min(m.t, 0.2); return; } if (m && m.text === text) { m.t = Math.min(m.t, 0.2); return; } floats.push({text, x, y: y - 36 * floats.filter((f) => f.t < 0.8 && f.size > 20 && size > 20 && Math.abs(f.x - x) < 130 && Math.abs(f.y - y) < 60).length, color, size, t: 0}); if (floats.length > 14) floats.shift(); };
  const mode = (m, hold = 0) => { if (!G.view.big) return; G.view.big.mode = m; camHold = hold; };
  const big = () => G.view.big;

  /* ---------- building ---------- */
  function tapBuild(k, at) {
    if (btn[k].hidden && !sosDo) return; if (!W || W.over || !G.running()) return; const front = at ?? B.frontOf(W), n = B.nextOf(W, k, front), b = btn[k];
    if (!n || !B.afford(W, n.cost)) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); if (n) { const m = B.missing(W, n.cost); for (const o in m) { const s = hud.querySelector(`[data-k=${o}]`); s.classList.remove('short'); void s.offsetWidth; s.classList.add('short'); } tell('It needs ' + Object.entries(m).map(([o, v]) => v + ' more ' + (o === 'core' ? 'star core' : o)).join(' and ') + '. ' + ({copper: 'Copper lies round the base.', silver: 'Silver is on Silver Ridge.', ruby: 'Ruby is in the Ruby Rift: tap the map.', core: 'Star cores lie in the Old Freighter: tap the map.'})[Object.keys(m).at(-1)], 4); } else tell('Everything of this kind stands on the ' + B.SIDES[front].toLowerCase() + ' side. Tap another side.', 3); return; }
    B.build(W, k, front); for (const e of W.events.splice(0)) event(e); if (big()?.mode === 'robot') mode('base', 2.6); else camHold = Math.max(camHold, 1.5);
  }
  for (const k of KEYS) btn[k].onclick = () => tapBuild(k);
  btn.fix.onclick = () => { if (!W || W.over || !G.running()) return; const n = B.repair(W); if (!n) { tell(B.damage(W) < 1 ? 'Nothing is broken.' : 'Repairs need copper.', 2.5); return; } for (const e of W.events.splice(0)) event(e); if (big()?.mode === 'robot') mode('base', 2); };
  btn.pulse.onclick = () => { if (!W || W.over || !G.running()) return; if (!B.pulse(W)) { tell('The pulse is still charging.', 2); return; } for (const e of W.events.splice(0)) event(e); mode('base', 2.5); };
  addEventListener('keydown', (e) => { if (!W || e.repeat || !sheet.hidden || /INPUT|TEXTAREA/.test(e.target.tagName)) return; const i = '123456'.indexOf(e.key); if (e.key && i >= 0) tapBuild(KEYS[i]); else if (e.code === 'KeyR') btn.fix.click(); else if (e.code === 'Space') { e.preventDefault(); if (document.activeElement?.blur) document.activeElement.blur(); btn.pulse.click(); } else if (e.code.startsWith('Arrow') && !sidepad.hidden) { e.preventDefault(); face({ArrowRight: 0, ArrowDown: 1, ArrowLeft: 2, ArrowUp: 3}[e.code]); } else if (e.code === 'KeyV') cam.click(); else if (e.code === 'KeyG') openMap(); });
  const redE = el('div', {id: 'bred'}); stage.append(redE); let redWas = 0;   // the red rim: a plain layer, painting it into the picture every frame cost more than all the bars together
  // the dome is going: one big button with the thing that helps most right now, from half the hull down until it is mended
  let alarm = 0, sosDo = '', sosT = 0, sosSig = '';
  sos.onclick = () => { const k = sosDo; G.log.push(W ? W.t : 0, 'SOS ' + k); if (k === 'fix') btn.fix.click(); else if (k === 'pulse') btn.pulse.click(); else if (k === 'home') { W.big.recall = W.t + 12; tell('It drops everything and comes home.', 3); } else if (k) tapBuild(k, B.threat(W)); };
  // copper lies idle, every step wants another ore: one yellow button sends the robot for it, and it stays there until a step is paid
  let sendQ = null, sendSig = '', sentT = 0;
  send.onclick = () => { const q = sendQ && B.canSend(W); if (!q || !G.running()) return; G.log.push(W.t, 'SEND ' + q.zone + ' for ' + q.kind); B.sendFor(W, q); G.cue('ui'); for (const e of W.events.splice(0)) event(e); send.hidden = true; sendQ = null; tell('It stays on ' + B.LV(W).zones[q.zone].name + ' until the ' + nameOf(q.kind) + ' is paid.', 6); sentT = performance.now() + 6000; };
  const nameOf = (k) => (k === 'trap' ? 'TRAP' : (B.BUILD[k] || B.DOME).name.toUpperCase());
  function sendTick(running) { const q = running && !W.over && sos.hidden ? B.canSend(W) : null; sendQ = q; if (send.hidden !== !q) send.hidden = !q; if (!q) return; W.big.sendSeen = true; const sig = q.zone + q.kind + q.n + !!q.rail; if (sig === sendSig) return; sendSig = sig; send.innerHTML = `<b>SEND IT TO ${B.LV(W).zones[q.zone].name.toUpperCase()}</b><small>${nameOf(q.kind)} needs <i class="o ${q.ore}"></i>${q.n}${q.rail ? ', rail ' + costHtml(q.rail) : ''}</small>`; }
  const SOSNAME = {fix: 'REPAIR NOW', pulse: 'PULSE NOW', dome: 'ANOTHER DOME LAYER', gun: 'A GUN NOW', mortar: 'A MORTAR NOW', home: 'CALL THE ROBOT HOME'}; let picked = null, pickT = 0;
  // looked at four times a second, and it only changes its mind for something clearly better: a button must not turn into another one under the thumb
  function sosPick() {
    const now = performance.now(); if (now < pickT) return picked; pickT = now + 250; const list = B.rescue(W), was = picked && list.find((q) => q.do === picked[0]), q = was && list[0].secs < was.secs * 1.4 ? was : list[0];
    return (picked = q ? [q.do, SOSNAME[q.do], q.do === 'fix' ? `<i class="o copper"></i>${q.copper}` : q.cost ? costHtml(q.cost) : ''] : null);
  }
  function sosTick(running) {
    if (alarm && W.base.hull > W.big.max * 0.58 || W.over || !W.pirates.length) alarm = 0; const p = alarm && running && !W.over ? sosPick() : null; if (!p) { if (!sos.hidden) sos.hidden = true; sosDo = ''; sosSig = ''; } else { sosDo = p[0]; const sig = p.join() + alarm; if (sig !== sosSig) { sosSig = sig; sos.innerHTML = `<small>DOME ${alarm > 1 ? 'ALMOST GONE' : 'AT HALF'}</small><b>${p[1]}</b> <em>${p[2]}</em>`; sos.classList.toggle('last', alarm > 1); } sos.hidden = false; }
    if (alarm && running && performance.now() > sosT) { sosT = performance.now() + (alarm > 1 ? 900 : 1900); G.cue('explosion-small'); edge = Math.max(edge || 0, alarm > 1 ? 0.6 : 0.35); }
  }
  /* ---------- the Captain arrives: the fight waits 2.7 s while the picture is his. A tap skips it ---------- */
  const bossE = el('div', {id: 'bossin'}); stage.append(bossE); let intro = null, wallT = 0, slamT = 0, treadT = 0, turn = 0; const shots = new Map();
  function introStart(p, n) { if (!big()) return; intro = {p, t: 0, n}; big().introS = intro; freeze = 2.7; bossE.className = ''; bossE.innerHTML = `<div>${n > 1 ? 'TWO CAPTAINS' : 'THE CAPTAIN'}<small>${n > 1 ? 'One from each side. Keep the pulse for them.' : 'His shells hit one building at a time. Red rings show where.'}</small></div>`; app.classList.add('intro'); G.cue('horn', 1, {pan: 0}); G.log.push(W.t, 'CAPTAIN'); }
  function introEnd() { if (!intro) return; intro = null; freeze = 0; if (big()) big().introS = null; app.classList.remove('intro'); bossE.className = ''; if (W && !W.over) mode('base', 0); }
  function introTick(dt) { if (!intro) return; intro.t += dt; if (intro.t >= 0.62 && !intro.down) { intro.down = true; bossE.className = 'on'; G.cue('bossland'); hit(1); freeze = Math.max(freeze, 2.0); big()?.burst(intro.p.x, intro.p.y, 0.1, 40, [0xa87048, 0x6a4a34, 0xffd166, 0x8a5640], 1.7); } if (intro.t >= 2.7) introEnd(); }
  app.addEventListener('pointerdown', (e) => { if (intro && intro.t > 0.4) { e.preventDefault(); e.stopPropagation(); introEnd(); } }, true);
  /* ---------- the robot is somebody: Digby (robot.js has what it feels, here is when) ---------- */
  const soul = createRobot((n) => { const d = W?.drone; G.speak(n, d ? G.panOf(d.x, d.y) : 0); }); G.view.soul = soul; let meet = null, oreWas = 0, begged = false, patAt = -99, home1 = false;
  // the first run opens with it asleep: 4.6 s that are its own, the rock's clock waits, a tap ends it. After that it only waves
  function hello(kept, then) { soul.stop(); begged = home1 = false; oreWas = 1e9; if (kept) return false; if (keep.runs || keep.met || !big()) { soul.play('hi', 0.25); return false; } keep.met = 1; saveBase(keep); meet = {t: 0, then}; big().hello = {t: 0, out: 0, len: HELLO}; freeze = HELLO; soul.play('hello'); bossE.className = 'nice'; bossE.innerHTML = '<div>DIGBY<small>It digs. You build the base.</small></div>'; app.classList.add('hello'); return true; }
  function meetEnd() { if (!meet) return; const f = meet.then; meet = null; freeze = 0; bossE.className = ''; app.classList.remove('hello'); soul.stop('hello'); if (big()?.hello) big().hello.len = 0; if (W && f) f(); }
  function meetTick(dt) { if (!meet) return; meet.t += dt; freeze = Math.max(freeze, 0.2); if (meet.t > 3.6 && !meet.on) { meet.on = true; bossE.className = 'nice on'; } if (meet.t > HELLO) meetEnd(); }
  app.addEventListener('pointerdown', (e) => { if (meet && meet.t > 0.5) { e.preventDefault(); e.stopPropagation(); meetEnd(); } }, true);
  // a tap on the robot is a pat. The first one of a run it answers with three copper it had kept back
  function pat() {
    if (!W || W.over || meet || !G.running()) return false; const first = soul.act === 'beg', now = performance.now() / 1000, ok = first || now - patAt > 6; if (ok) { soul.stop(); patAt = now; } soul.play(ok ? 'pat' : 'tickle'); keep.pats = (keep.pats || 0) + 1; saveBase(keep); G.log.push(W.t, 'PAT');
    const n = B.pat(W); if (n) { say('+' + n + ' COPPER', W.drone.x, W.drone.y - 105, '#ffb347', 26); G.cue('pickup'); tell('Digby had kept ' + n + ' copper back for you.', 4); } else if (first) told = 0; return true;
  }
  function feel() { if (big()) big().near = NEAR.has(soul.act) && !W.pirates.length;   // what it notices by itself: a rock dug out, the first load at home
    const act = W.drone.act, n = W.ore.length; if (n < oreWas && (act === 'MINE' || act === 'RICH') && !W.pirates.length) soul.play('crack'); oreWas = n;
    const quiet = !W.pirates.length && B.warnIn(W) > 14; if (home1 && !begged && !keep.pats && quiet && W.wave < 3 && W.big.sides.some((s) => s.gun[0]) && !soul.act) { begged = big()?.mode === 'robot' && soul.play('beg'); if (begged) tell('Digby brought its first load home. Tap Digby: well done!', 9); }
    if (soul.act === 'beg' && (!quiet || soul.time > 14)) soul.stop('beg');
  }
  let finale = 0;
  let told = 0, tellText = ''; const tell = (s, secs) => { tellText = s; told = performance.now() + secs * 1000; };

  /* ---------- the map ---------- */
  const mx = (c, x) => (x - B.BOUNDS.x0) / (B.BOUNDS.x1 - B.BOUNDS.x0) * c.width, my = (c, y) => (y - B.BOUNDS.y0) / (B.BOUNDS.y1 - B.BOUNDS.y0) * c.height;
  function drawMap(c, now, names) {
    const g = c.getContext('2d'), L = B.LV(W), s = c.width / 300, X = (p) => mx(c, p.x), Y = (p) => my(c, p.y), sc = c.width / (B.BOUNDS.x1 - B.BOUNDS.x0); g.clearRect(0, 0, c.width, c.height); g.fillStyle = L.dark ? '#141d3c' : '#3a2430'; g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = '#ffffff14'; g.lineWidth = s; for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo(i * c.width / 8, 0); g.lineTo(i * c.width / 8, c.height); g.stroke(); } for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(0, i * c.height / 5); g.lineTo(c.width, i * c.height / 5); g.stroke(); }
    for (const k in L.zones) { const z = L.zones[k]; if (k !== 'home') { g.setLineDash(W.big.rails[k] ? [] : [4 * s, 5 * s]); g.strokeStyle = W.big.rails[k] ? '#dfe8ff' : '#ffffff30'; g.lineWidth = (W.big.rails[k] ? 3 : 1.5) * s; g.beginPath(); g.moveTo(X(BASE), Y(BASE)); g.lineTo(X(z), Y(z)); g.stroke(); g.setLineDash([]); } g.globalAlpha = 0.34; g.fillStyle = COL[k]; g.beginPath(); g.arc(X(z), Y(z), z.r * sc, 0, 7); g.fill(); g.globalAlpha = 1; if (W.big.site === k) { g.strokeStyle = '#57f287'; g.lineWidth = 3 * s; g.beginPath(); g.arc(X(z), Y(z), z.r * sc, 0, 7); g.stroke(); } }
    for (const o of W.ore) { g.fillStyle = {copper: '#ffb347', silver: '#eaf5ff', ruby: '#ff4a6e', core: '#5affea'}[o.kind]; const r = (o.kind === 'core' ? 2.6 : 1.5) * s; g.fillRect(X(o) - r, Y(o) - r, r * 2, r * 2); }
    const warn = B.warnIn(W); if (warn !== null && !W.pirates.length) for (const f of B.planOf(W, W.wave + 1)) { const a = f.side * Math.PI / 2, on = warn > 12 || Math.sin(now / 130) > -0.3; if (!on) continue; g.fillStyle = warn > 12 ? '#ff8a8088' : '#ff4a4a'; g.save(); g.translate(X(BASE) + Math.cos(a) * 480 * sc, Y(BASE) + Math.sin(a) * 440 * sc); g.rotate(a + Math.PI); g.beginPath(); g.moveTo(13 * s, 0); g.lineTo(-9 * s, -10 * s); g.lineTo(-9 * s, 10 * s); g.fill(); g.restore(); }
    for (const p of W.pirates) { g.fillStyle = p.cloak ? '#b060ff' : '#ff4a4a'; g.beginPath(); g.arc(X(p), Y(p), (p.kind === 'boss' ? 6 : 3) * s, 0, 7); g.fill(); }
    g.fillStyle = '#7df3ff'; g.strokeStyle = '#04050b'; g.lineWidth = 2 * s; { const x = X(BASE), y = Y(BASE), r = 8 * s; g.beginPath(); g.moveTo(x, y - r * 1.2); g.lineTo(x + r * 1.2, y); g.lineTo(x + r * 0.8, y); g.lineTo(x + r * 0.8, y + r); g.lineTo(x - r * 0.8, y + r); g.lineTo(x - r * 0.8, y); g.lineTo(x - r * 1.2, y); g.closePath(); g.fill(); g.stroke(); }
    for (const [d, col] of [[W.drone2, '#ff9a40'], [W.drone, '#ffd166']]) if (d) { g.fillStyle = col; g.beginPath(); g.arc(X(d), Y(d), 5.5 * s, 0, 7); g.fill(); g.stroke(); }
    if (names) { g.font = `700 ${Math.round(c.width / (c.clientWidth < 420 ? 24 : 34))}px Chakra Petch,sans-serif`; g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = '#000c'; for (const k in L.zones) { if (k === 'home') continue; const z = L.zones[k]; const low = Y(z) > c.height * 0.7, ty = low ? Y(z) - z.r * sc - 12 : Y(z) + z.r * sc + c.width / 28, tw = g.measureText(z.name).width / 2 + 8, tx = Math.max(tw, Math.min(c.width - tw, X(z))); g.strokeText(z.name, tx, ty); g.fillStyle = '#fff'; g.fillText(z.name, tx, ty); } }
  }
  const ZICON = {home: 'ore_copper', silver: 'ore_silver', geode: 'ore_copper', wreck: 'ore_core', ruby: 'ore_ruby'};
  function openMap() {
    if (!W || W.over) return; const L = B.LV(W); sheet.replaceChildren(el('div', {class: 'card'}, el('h3', {}, 'WHERE SHOULD IT DIG?'), el('div', {id: 'mapcols'}, el('canvas', {id: 'bigmap', width: '900', height: '542'}), el('div', {id: 'places'})), el('button', {type: 'button', id: 'bclose', onclick: closeSheet}, 'BACK TO THE ROCK'))); sheet.hidden = false;
    const draw = () => { const p = $('#places'); p.replaceChildren(...Object.entries(L.zones).map(([k, z]) => { const on = W.big.site === k, left = W.ore.filter((o) => o.zone === k).length, d = Math.round(dist(z, BASE) / 10); const row = el('div', {class: 'place' + (on ? ' on' : '')}, el('img', {src: icons?.[ZICON[k]] || '', alt: ''}), el('span', {html: `<b>${z.name}${d ? ' <span style="color:#8fa0d6;font-size:14px">' + d + ' m</span>' : ''}</b><small>${left ? z.line : 'Dug out'}</small>`}), z.rail && !W.big.rails[k] ? el('button', {type: 'button', 'data-rail': k, html: '<small>RAIL</small><br>' + costHtml(z.rail, W.big.stock), onclick: () => { if (B.layRail(W, k)) { for (const e of W.events.splice(0)) event(e); draw(); } else { const m = B.missing(W, z.rail); tellIn(row, 'Needs ' + Object.entries(m).map(([o, v]) => v + ' more ' + o).join(', ')); } }}) : el('span', {html: z.rail ? '<small style="color:#57f287">RAIL<br>RUNS</small>' : ''}), el('button', {type: 'button', class: on ? 'go' : '', 'data-dig': k, onclick: () => { pick(k); }}, on ? 'DIGGING' : 'DIG HERE')); return row; })); drawMap($('#bigmap'), performance.now(), true); };
    const pick = (k) => { B.setSite(W, k); G.cue('ui'); G.log.push(W.t, 'DIG ' + k); seen.site = true; closeSheet(); mode('robot', 0); tell('It digs here now: ' + L.zones[k].name + '.', 3); };
    $('#bigmap').onclick = (e) => { const c = e.target.getBoundingClientRect(), x = B.BOUNDS.x0 + (e.clientX - c.left) / c.width * (B.BOUNDS.x1 - B.BOUNDS.x0), y = B.BOUNDS.y0 + (e.clientY - c.top) / c.height * (B.BOUNDS.y1 - B.BOUNDS.y0); let b = null, bd = 1e9; for (const k in L.zones) { const d = dist({x, y}, L.zones[k]) - (k === 'home' ? 100 : 0); if (d < bd) { bd = d; b = k; } } if (b && bd < 260) pick(b); }; draw();
  }
  const tellIn = (row, s) => { const t = row.querySelector('small'); t.textContent = s; t.style.color = '#ff8a80'; };
  function closeSheet() { sheet.hidden = true; sheet.replaceChildren(); if (sheet._then) { const f = sheet._then; sheet._then = null; f(); } }
  mini.onclick = () => openMap(); sheet.addEventListener('click', (e) => { if (e.target === sheet) closeSheet(); }); addEventListener('keydown', (e) => { if (e.key === 'Escape' && !sheet.hidden) closeSheet(); });
  cam.onclick = () => { const to = big()?.mode === 'base' ? 'robot' : 'base'; camAuto = false; mode(to, 0); setCam(); };
  let camShown = ''; function setCam() { const m = big()?.mode; if (m === camShown) return; camShown = m; cam.innerHTML = `<img alt="" src="${icons ? icons[m === 'base' ? 'drone' : 'base'] : ''}">`; cam.setAttribute('aria-label', m === 'base' ? 'show the robot' : 'show the base'); }

  /* ---------- pause, workshop ---------- */
  function pauseCard(resume, leave) {
    const snd = el('button', {type: 'button', id: 'bSnd'}), sl = () => { snd.textContent = 'SOUND: ' + ($('#snd').getAttribute('aria-pressed') === 'true' ? 'ON' : 'OFF'); }; sl(); snd.onclick = () => { $('#snd').click(); sl(); };
    const send = el('button', {type: 'button', class: 'log'}, 'SEND MY GAME LOG'); send.onclick = () => G.log.send(send);
    sheet.replaceChildren(el('div', {class: 'card slim'}, el('h3', {}, 'PAUSED'), el('button', {type: 'button', class: 'go', id: 'bResume', onclick: () => closeSheet()}, 'GO ON'), W ? snd : '', send, el('button', {type: 'button', id: 'bLeave', onclick: () => { sheet._then = null; closeSheet(); leave(); }}, W ? 'STOP HERE, KEEP THE RUN' : 'STOP THIS SHIFT'))); sheet._then = resume; sheet.hidden = false;
  }
  function workshop(done) {
    const draw = () => { sheet.replaceChildren(el('div', {class: 'card slim shop'}, el('h3', {}, 'WORKSHOP: ' + keep.credit + ' CREDIT'), el('div', {html: '<small style="color:#cfd9ff">Every run pays, a lost one too. What you buy here stays.</small>'}), ...Object.entries(B.PERKS).map(([k, p]) => { const n = keep.perks[k] || 0, cost = p.price[n], b = el('button', {type: 'button', 'data-perk': k}, cost == null ? 'FULL' : String(cost)); if (cost == null || cost > keep.credit) b.disabled = true; else b.className = 'go'; b.onclick = () => { keep.credit -= cost; keep.perks[k] = n + 1; saveBase(keep); G.cue('levelup'); draw(); }; return el('div', {class: 'perk', style: 'text-align:left'}, el('span', {html: `<b>${p.name}</b><small>${p.line}</small>` + p.price.map((_, i) => `<i class="st ${i < n ? 'on' : ''}"></i>`).join('')}), b); }), el('button', {type: 'button', onclick: () => closeSheet()}, 'BACK'))); };
    sheet._then = done; draw(); sheet.hidden = false;
  }

  /* ---------- what happens becomes something to see and hear ---------- */
  function event(e) {
    if (e.msg) G.log.push(W.t, e.msg);
    if (e.built) { const b = e.built, up = b.lvl > 0; big()?.burst(b.x, b.y, 0.2, 12, [0x8a96b8, 0xffd166, 0xdfe6f5], 0.8); G.boom('levelup', b.x, b.y, 60); G.cue('turret'); say(up ? (b.kind === 'dome' ? 'DOME' : B.BUILD[b.kind].name.toUpperCase()) + ' STEP ' + (b.lvl + 1) : b.kind.toUpperCase(), b.x, b.y - 20, ['#57f287', '#ffd166', '#ff8ab0', '#ff8ab0'][b.lvl], 22); hit(0.3); lastBuilt = b; seen['b_' + b.kind] = true; soul.play('nod'); }
    if (e.fixed) { say('+' + e.fixed + ' HULL', BASE.x, BASE.y - 70, '#57f287', 26); G.boom('pickup', BASE.x, BASE.y, 90); seen.fix = true; }
    if (e.pulse != null) { big()?.ring(); G.cue('discharge'); G.boom('discharge', BASE.x, BASE.y, 200); hit(0.8); seen.pulse = true; }
    if (e.rail) { G.cue('turret'); G.cue('levelup'); G.banner('RAIL LAID', 'to ' + B.LV(W).zones[e.rail].name, true); }
    if (e.blast) { const s = e.blast; G.boom('explosion-small', s.x, s.y, 66); big()?.burst(s.x, s.y, 0.1, 6, [0xffb347, 0x6a4a34, 0x3a2a2a], 0.8); }
    if (e.dead && !W.pirates.length && !finale && big()?.mode === 'base') {   // the last one of the wave: the picture goes to it, time slows, and it goes up big
      const p = e.dead, q = big().mem.get(p); finale = 1.2; if (q) big().killS = {x: q.x, z: q.z, t: 0, far: p.kind === 'boss' ? 2 : 1}; big().burst(p.x, p.y, 0.4, 34, [...PLATES[p.kind], 0xffd166], 1.7); G.boom('explosion', p.x, p.y, 210); G.cue('bossdie', 0.8, {pan: G.panOf(p.x, p.y)}); hit(0.9); }
    if (e.dead) { const p = e.dead, boss = p.kind === 'boss'; big()?.fall(p); G.cue(boss ? 'bossdie' : 'topple', 1, {pan: G.panOf(p.x, p.y)}); big()?.burst(p.x, p.y, 0.35, boss ? 46 : p.kind === 'runner' ? 6 : 11, PLATES[p.kind], boss ? 1.9 : 1); G.boom('explosion', p.x, p.y, boss ? 240 : 70); say('+' + e.scrap, p.x, p.y - 14, '#ffb347', 20); if (boss) { hit(1); say('+3 STAR CORES', p.x, p.y - 50, '#5affea', 28); G.banner('CAPTAIN DOWN', 'three star cores', true); } else if (p.kind === 'ram' || p.kind === 'armour') hit(0.35); }
    if (e.down) { const b = e.down; big()?.burst(b.x, b.y, 0.3, 18, [0x7a86a6, 0x55607f, 0xc3cde4], 1.2); G.boom('explosion-small', b.x, b.y, 90); say(B.SIDES[b.side] + ' ' + B.BUILD[b.kind].name.toUpperCase() + ' DOWN', b.x, b.y - 24, '#ff6b6b', 24); hit(0.7); }
    if (e.wrecked) { G.boom('explosion', e.wrecked.x, e.wrecked.y, 110); G.cue('drone'); say('ROBOT DOWN', e.wrecked.x, e.wrecked.y - 20, '#ff6b6b', 26); hit(0.7); }
    if (e.aim) { fxs.push({kind: 'aim', p: e.aim, t: 0}); G.cue('wave'); }
    if (e.slam) { fxs.length = 0; big()?.burst(e.slam.x, e.slam.y, 0.1, 22, [0xff7a2a, 0x3a2a2a, 0xffd166], 1.4); G.boom('explosion', e.slam.x, e.slam.y, 130); hit(0.85); }
    if (e.warn) { soul.play('fright'); const s = e.warn.map((f) => B.SIDES[f.side]).join(' + '); G.banner((e.warn.length > 1 ? '' : 'FROM THE ') + s, whoText(e.warn), false); seen.warned = W.t; if (camAuto || big()?.mode === 'base') mode('base', 0); fight = true; }
    if (e.alarm) { alarm = e.alarm; if (!sosPick()) G.banner(e.alarm > 1 ? 'DOME ALMOST GONE' : 'DOME AT HALF', '', false); mode('base', 0); fight = true; if (navigator.vibrate) try { navigator.vibrate(e.alarm > 1 ? [80, 60, 80] : 60); } catch { /* not allowed yet */ } }
    if (e.wave) { G.boom('discharge', BASE.x, BASE.y, 1); const b = W.pirates.filter((p) => p.kind === 'boss'); if (b.length) introStart(b[0], b.length); else G.banner('WAVE ' + e.wave, whoText(B.planOf(W, e.wave)), false); const u = W.big.unmet; if (u) u.word = lackOf(u); if (!u || e.wave > 1) tell(u ? unmetText(u) + '. The guns there hit weakly.' : readyText(e.wave, ' ready. Everything there hits much harder.'), 5); }
    if (e.cleared) { soul.play('cheer', finale || big()?.mode === 'base' ? 2.1 : 0.2); if (e.cleared < B.lastOf(W)) G.banner('WAVE ' + e.cleared + ' BEATEN', B.warnIn(W) > 8 ? 'next in ' + Math.ceil(B.warnIn(W)) + ' s, from the ' + B.planOf(W, W.wave + 1).map((f) => B.SIDES[f.side].toLowerCase()).join(' and ') : '', true); W.big.side = null; fight = false; if (finale) mode('base', 1.7); else if (camAuto) mode('robot', 0); camAuto = true; keep.best[W.big.level] = Math.max(keep.best[W.big.level] || 0, e.cleared); snap(); }
  }
  const NAMES = {raider: 'raiders', runner: 'runners', armour: 'armoured', sneak: 'cloaked', ram: 'rams', boss: 'THE CAPTAIN'};
  const whoText = (plan) => { const n = {}; for (const f of plan) for (const k in f.who) n[k] = (n[k] || 0) + f.who[k]; return Object.entries(n).map(([k, v]) => (k === 'boss' ? NAMES.boss : v + ' ' + NAMES[k])).join(', '); };
  function snap() { try { keep.snap = W.over || W.pirates.length ? keep.snap : B.pack(W); saveBase(keep); } catch { /* a run that cannot be kept is only not kept */ } }

  /* ---------- every frame ---------- */
  function watch(dt, running) {
    if (!W) return;   // behind the start card
    if (finale > 0) finale = Math.max(0, finale - dt);
    const d = W.drone, g = W.big; freeze = Math.max(0, freeze - dt);
    if (camHold > 0 && running) { camHold -= dt; if (camHold <= 0 && !fight && camAuto) mode('robot', 0); }
    mineT -= dt; gunT -= dt; hurtT -= dt; const near = G.view.quality < 3;
    if (running && d.cargo > (dugWas ?? d.cargo) + 1e-6 && mineT <= 0 && big()?.mode === 'robot') { mineT = 0.15; G.cue('mine'); const o = nearest(d, W.ore); if (o) { big()?.burst(o.x, o.y, 0.2, near ? 3 : 1, {copper: [0xf08c05, 0xffd24d], silver: [0xe6f4ff, 0x8fb8dc], ruby: [0xb6020b, 0xff2b42], core: [0x5affea, 0xffd166]}[o.kind], 0.7); if (Math.random() < 0.5) G.boom('sparks', o.x, o.y, 40); } } dugWas = d.cargo;
    // unloading: what comes in is said in its own colour
    for (const k of B.KINDS) { const v = g.dug[k], was = stockWas[k] ?? v; if (v > was + 1e-6) { sellAcc = sellAcc || {}; sellAcc[k] = (sellAcc[k] || 0) + v - was; sellT = 0.3; } stockWas[k] = v; }
    if (sellAcc && (sellT -= dt) <= 0) { let i = 0; for (const k in sellAcc) { const n = Math.round(sellAcc[k]); if (n < 1) continue; say('+' + n + ' ' + (k === 'core' ? 'STAR CORE' : k.toUpperCase()), d.x, d.y - 30 - 34 * i++, {copper: '#ffb347', silver: '#dff1ff', ruby: '#ff6f95', core: '#5affea'}[k], 26); const s = hud.querySelector(`[data-k=${k}]`); s.classList.remove('pop'); void s.offsetWidth; s.classList.add('pop'); home1 = true; if (k !== 'copper' && !seen['ore_' + k]) { seen['ore_' + k] = true; soul.play('wow'); } } if (i) { G.cue('pickup'); G.boom('pickup', d.x, d.y, 44); } sellAcc = null; }
    // what is heard comes from where it stands: every gun in its turn, plates on the wall, the mortars, the Captain's tread
    if (running && !intro) {
      const biting = W.pirates.filter((p) => p.bite?.kind === 'wall' && p.kind !== 'ram'); if (biting.length && (wallT -= dt) <= 0) { wallT = 0.2 + Math.random() * 0.12; const b = biting[turn++ % biting.length]; G.cue('wallhit', 1, {pan: G.panOf(b.x, b.y), rate: 0.9 + Math.random() * 0.2}); big()?.burst(b.bite.x + (b.x - b.bite.x) * 0.7, b.bite.y + (b.y - b.bite.y) * 0.7, 0.3, 2, [0xc3cde4, 0xffd166], 0.6); }
      for (const s of g.sides) for (const b of s.mortar) if (b?.shot && b.shot !== shots.get(b)) { shots.set(b, b.shot); G.cue('mortar', 1, {pan: G.panOf(b.x, b.y)}); big()?.burst(b.x, b.y, 0.7, 3, [0xffc060, 0x8a8090], 0.5); }
      const boss = W.pirates.find((p) => p.kind === 'boss'); if (boss && (treadT -= dt) <= 0) { treadT = 1.05; G.cue('tread', 1, {pan: G.panOf(boss.x, boss.y)}); }
      for (const p of big()?.slams.splice(0) || []) { G.cue('ramhit', 1, {pan: G.panOf(p.x, p.y)}); if (slamT > W.t && slamT < W.t + 1) continue; slamT = W.t + 0.5; big()?.burst(p.x + (BASE.x - p.x) * 0.12, p.y + (BASE.y - p.y) * 0.12, 0.3, 7, [0xc3cde4, 0x7a86a6, 0xffd166], 0.9); hit(0.35); }
    } introTick(dt); meetTick(dt); if (running && !meet) feel(); for (const [x, y] of big()?.pops.splice(0) || []) { G.boom('explosion-small', x, y, 110); hit(0.3); }
    if (running && gunT <= 0) { let t = d.fire && turn % 3 === 0 && d; if (t) { turn++; G.boom('sparks', d.fire.x, d.fire.y, 46); } else { const l = []; for (const s of g.sides) for (const b of s.gun) if (b?.fire && b.hp > 0) l.push(b); if (l.length) { t = l[turn++ % l.length]; G.boom('sparks', t.fire.x, t.fire.y, 40); G.cue('turret', 0.75, {pan: G.panOf(t.x, t.y), rate: [1.15, 1, 0.82][t.lvl]}); } } if (t) gunT = 0.2; }
    if (W.base.hull < wasHull - 1e-6 && running) { if (hurtT <= 0) { hurtT = 0.5; G.boom('explosion-small', BASE.x + (Math.random() - 0.5) * 60, BASE.y + (Math.random() - 0.5) * 50, 60); hit(0.45); edge = 0.6; } } wasHull = W.base.hull; if (edge > 0) edge -= dt;
    for (const f of fxs) f.t += dt;
    if (W.over && !seen.over) { seen.over = true; if (W.over === 'won') { G.banner(g.on ? 'ALL 12 WAVES' : 'ROCK HELD', g.on ? 'both Captains are down' : 'the Captain is beaten', true); for (let i = 0; i < 7; i++) setTimeout(() => G.boom('levelup', BASE.x + (Math.random() - 0.5) * 420, BASE.y + (Math.random() - 0.5) * 300, 150), i * 240); } else { mode('base', 0); G.banner('DOME LOST'); G.boom('explosion', BASE.x, BASE.y, 330); big()?.burst(BASE.x, BASE.y, 0.6, 70, [0xdfe6f5, 0x8a96b8, 0xffe39a, 0x39384a], 2); hit(1); } }
    setCam();
  }
  const put = (e, t) => { if (e._t !== t) { e._t = t; e.textContent = t; } }, scale = (e, v, low) => { const q = Math.round(Math.max(0, Math.min(1, v)) * 100); if (e._q !== q) { e._q = q; e.style.transform = `scaleX(${q / 100})`; } if (e._l !== low) { e._l = low; e.parentNode.classList.toggle('low', !!low); } };
  let miniT = 0, barSig = '';
  const storeE = {};
  /* only what can be of use is on the screen: a wall and a gun in the first wave, the rest when its time comes (and then it stays) */
  const shown = new Set(); let stage1 = null, fixT = 0, rbE = null;
  function reveal() {
    const g = W.big, S = g.stock, c = g.cleared || 0, next = W.wave < B.lastOf(W) ? B.planOf(W, W.wave + 1) : [], now = performance.now(), open = (k, on) => { if (on && !shown.has(k)) { shown.add(k); if (btn[k] && W.wave > 0) { btn[k].classList.add('fresh'); setTimeout(() => btn[k].classList.remove('fresh'), 1600); } } };
    open('wall', true); open('gun', true); if (c >= 1) { open('mortar', true); open('trap', c >= 2 || g.sides.some((s) => s.trap[0])); open('lamp', c >= 6 || next.some((q) => q.who.sneak) || W.pirates.some((p) => p.kind === 'sneak')); open('dome', c >= 3 || (c >= 2 && S.silver >= 24)); }
    g.open = KEYS.filter((k) => shown.has(k));
    if (B.damage(W) > 8) fixT = now + 2500; const vis = {fix: now < fixT, pulse: c >= 1 && W.pirates.length > 0}; for (const k of KEYS) vis[k] = shown.has(k);
    let n = 0; for (const k in vis) { if (vis[k]) n++; if (btn[k].hidden === vis[k]) btn[k].hidden = !vis[k]; } const rows = Math.max(1, Math.ceil(n / 4)); if (bar._r !== rows) { bar._r = rows; app.style.setProperty('--barh', rows * 80 + 'px'); }
    for (const k of B.KINDS) { if (k === 'copper' || S[k] >= 1 || g.dug[k] > 0) shown.add('s_' + k); const e = hud.querySelector(`[data-k=${k}]`), h = !shown.has('s_' + k); if (e.hidden !== h) { e.hidden = h; $('#stores').classList.toggle('one', !['silver', 'ruby', 'core'].some((q) => shown.has('s_' + q))); } }
    const rb = (rbE ??= $('#bBot').closest('.stat')), hurt = W.drone.hull < (rb.hidden ? 88 : 99.5); if (rb.hidden === hurt) rb.hidden = !hurt;
    const first = c < 1 && g.site === 'home'; if (first !== stage1) { stage1 = first; mini.hidden = cam.hidden = first; app.classList.toggle('w1', first); }
  }
  function hudTick(_, running, cap) {
    if (!W) return; const now = performance.now();
    const g = W.big, warn = B.warnIn(W), soon = (warn !== null && warn <= 12) || W.pirates.length > 0; put($('#bWave'), 'WAVE ' + W.wave + '/' + B.lastOf(W)); const we = $('#bWave').closest('.stat'); if (we._s !== soon) { we._s = soon; we.classList.toggle('soon', soon); }
    put($('#bNext'), W.pirates.length ? W.pirates.length + ' left' : warn === null ? 'hold on' : ((p) => (p.length > 1 ? p.map((f) => B.SIDES[f.side][0]).join(' + ') : B.SIDES[p[0].side]))(B.planOf(W, W.wave + 1)) + ' ' + Math.ceil(warn) + 's');
    for (const k of B.KINDS) put(storeE[k] ??= hud.querySelector(`[data-k=${k}] b`), String(Math.floor(g.stock[k] + 1e-6))); put($('#bDome'), String(Math.max(0, Math.ceil(W.base.hull)))); scale($('#bbDome'), W.base.hull / g.max, W.base.hull < g.max * 0.4); put($('#bBot'), String(Math.max(0, Math.round(W.drone.hull)))); scale($('#bbBot'), W.drone.hull / 100, W.drone.hull < 40); put($('#bLoad'), Math.round(W.drone.cargo) + '/' + cap); scale($('#bbLoad'), W.drone.cargo / cap, false);
    sosTick(running); sideTick(running); sendTick(running); if (g.led && !seen.led && W.pirates.length && g.led.some((v) => v > 1)) { seen.led = true; tell('The robot stands guard: everything on its side hits half again as hard.', 6); }
    reveal();
    const front = B.frontOf(W), dmg = Math.round(B.damage(W)), sig = front + '|' + B.KINDS.map((k) => Math.floor(g.stock[k])).join() + '|' + g.built + '|' + (dmg > 0 ? Math.ceil(dmg / 14) : 0) + '|' + Math.round(g.pulse * 40) + hintKey;
    if (sig !== barSig) { barSig = sig;
      for (const k of KEYS) { const b = btn[k], n = B.nextOf(W, k, front), can = !!n && B.afford(W, n.cost); b.classList.toggle('can', can); b.classList.toggle('cant', !can && !!n); b.classList.toggle('done', !n); b.classList.toggle('tip', hintKey === k); const em = b.querySelector('em'), h = n ? costHtml(n.cost, g.stock) : 'FULL'; if (em._h !== h) { em._h = h; em.innerHTML = h; } const list = k === 'dome' ? [0, 1, 2].map((i) => (i < g.dome ? {lvl: i, hp: 1} : null)) : g.sides[front][k], pp = list.map((x) => `<i class="${x ? (x.hp <= 0 ? 'x' : 's' + (x.lvl + 1)) : ''}"></i>`).join(''), pe = b.querySelector('.pips'); if (pe._h !== pp) { pe._h = pp; pe.innerHTML = pp; } }
      const rc = B.repairCost(W), f = btn.fix; f.classList.toggle('need', dmg > 12); f.classList.toggle('cant', dmg <= 1); f.classList.toggle('tip', hintKey === 'fix'); const h = dmg > 1 ? `<u><i class="o copper"></i>${Math.min(rc, Math.max(1, Math.floor(g.stock.copper)))}</u>` : 'OK', em = f.querySelector('em'); if (em._h !== h) { em._h = h; em.innerHTML = h; }
      const p = btn.pulse; p.classList.toggle('ready', g.pulse >= 1 && W.pirates.length > 0); const pe = p.querySelector('em'); if (!pe.firstChild) pe.innerHTML = '<i></i>'; pe.firstChild.style.transform = `scaleX(${g.pulse})`; }
    if (now - miniT > 160) { miniT = now; if (big()) { let r = 0; if (stage.clientWidth > stage.clientHeight) for (const e of [$('#teach'), hint, send]) if (e.offsetWidth && !e.hidden && e.textContent) r = Math.max(r, e.offsetLeft + e.offsetWidth); big().plate = r; } const c = mini.firstElementChild; if (c.width !== 300) { c.width = 300; c.height = 181; } drawMap(c, now, false); }
    put(hint, !sos.hidden || !send.hidden ? '' : alarm && running ? (W.big.pulse < 1 ? 'Nothing in the store helps now. The pulse is ready in ' + Math.ceil((1 - W.big.pulse) * B.PULSE.every) + ' s.' : 'Nothing in the store helps now. Hold on.') : running && performance.now() < told ? tellText : running ? tip() : '');
    if (mini._t !== (hintKey === 'map')) { mini._t = hintKey === 'map'; mini.classList.toggle('tip', mini._t); }
  }
  // the first minutes, one line at a time, each gone for good once it is done; later only what is about to go wrong
  // what the next wave brings and what stops it: the plan the player can follow (needs() in base.js)
  // a plan carried out: the side they come to is ready, and hits much harder for it (missingFor() in base.js)
  const readyText = (n, t) => { const s = [...new Set(B.planOf(W, n).map((f) => B.SIDES[f.side]))]; return s.join(' and ') + (s.length > 1 ? ' are' : ' is') + t; };
  const lackOf = (q) => (q.kind === 'gun' && !q.lvl && W.big.sides[q.side].gun.some(Boolean) ? 'SECOND ' : q.lvl ? 'BETTER ' : '') + nameOf(q.kind), unmetText = (q) => `${B.SIDES[q.side]} WAS NOT READY: NO ${lackOf(q)}`;
  const needText = (q) => { const s = B.SIDES[q.side], up = q.lvl > 0 ? ' step ' + (q.lvl + 1) : ''; return {runner: `Next: ${q.n} runners, ${s}. Guns miss them. TRAP${up} stops them.`, armour: `Next: ${q.n} armoured, ${s}. Guns bounce off. MORTAR${up} cracks them.`, sneak: `Next: cloaked ones, ${s}. Guns only see them by a LAMP.`, ram: `Next: ${q.n} ${q.n > 1 ? 'rams' : 'ram'}, ${s}. MORTAR${up} stops them short of the wall.`, boss: `The Captain is next, ${s}. ${q.kind === 'wall' ? 'WALL' : 'MORTAR'}${up} holds him.`}[q.foe]; };
  function tip() {
    const g = W.big, S = g.stock, run1 = !keep.runs, f = B.frontOf(W), side = g.sides[f]; hintKey = '';
    if (W.over) return ''; if (g.errand) { const e = g.errand, n = e.side === f && B.nextOf(W, e.kind, f); if (n && B.afford(W, n.cost)) { hintKey = e.kind; return 'The ' + e.ore + ' is here. Tap ' + nameOf(e.kind) + '.'; } } const has = (k) => g.sides.some((s) => s[k].some(Boolean));
    if (g.pulse >= 1 && W.pirates.filter((p) => dist(p, BASE) < 220).length > 3 && !seen.pulse) { return 'PULSE throws them back. Tap it.'; }
    if (B.damage(W) > 60 && S.copper > 8 && !seen.fix && W.wave > 0) { hintKey = 'fix'; return 'Things are broken. REPAIR mends all of it for copper.'; }
    if (run1 && W.wave < 7) {
      if (!has('gun')) { if (S.copper >= 24) hintKey = 'gun'; return S.copper >= 24 ? 'Pirates land in the ' + B.SIDES[f].toLowerCase() + '. Tap GUN: it is built on that side.' : 'It is digging copper. Copper builds the base.'; }
      if (!has('wall')) { if (S.copper >= 16) hintKey = 'wall'; return S.copper >= 16 ? 'Now a WALL: it holds them where the gun can reach.' : ''; }
      if (g.dug.silver > 0 && !Object.keys(g.rails).length && S.copper >= 22) return 'A rail makes the trip three times faster. Tap the map.';
      if (S.silver >= 16 && S.copper >= 22 && !has('mortar')) { hintKey = 'mortar'; return 'A MORTAR breaks swarms and armour.'; }
    }
    if (W.wave >= 1 && !W.pirates.length) {
      // they come somewhere else than where the player builds: that comes before everything
      const to = B.comingTo(W), lack = B.missingFor(W), here = lack.some((o) => o.side === f), bad = lack[0]?.side; if (bad !== undefined && !here) return (to.includes(f) ? `The ${B.SIDES[f]} is ready. Also next: ` : 'They come next from the ') + `${B.SIDES[bad]}. Tap ${B.SIDES[bad][0]}: then you build there.`;
      const q = B.needs(W).find((o) => o.foe && o.side === f); if (q) { if (q.side === f && W.wave < 3) hintKey = q.kind; /* the tile glows for the first waves only: later the line has to be read, or tapping what is lit would be a plan (L110) */ return needText(q); } if (W.wave < B.lastOf(W) && !B.missingFor(W).length) return readyText(W.wave + 1, ' ready for them: everything there will hit much harder.'); const m = B.missingFor(W)[0]; if (m) return `Next: ${B.SIDES[m.side]}. A ${lackOf(m)} is missing there.`; }
    if (side.wall[0] && side.wall[0].hp <= 0 && S.copper > 10 && W.pirates.length) { hintKey = 'fix'; return ''; } return '';
  }
  // drawn over the field: health where something is hurt, the shells' landing places, the way home, the words that fly up
  function draw(g, dt, now, sw, sh) {
    if (!W) return;
    const at = G.at, V = big(), base = V && V.camS.k > 0.35, k = G.k(); g.textAlign = 'center'; g.lineJoin = 'round';
    for (const s of W.big.sides) for (const b of s.gun) if (b?.fire && b.hp > 0) G.beam({x: b.x, y: b.y, s: G.view.project(b.x, b.y, 0.45)}, b.fire, ['#7dff9a', '#ffd166', '#ff7aa8'][b.lvl]); if (W.drone.fire) G.beam({x: 0, y: 0, s: G.view.lampScreen()}, W.drone.fire, '#ffd166'); if (W.drone2?.fire) G.beam({x: W.drone2.x, y: W.drone2.y, s: G.view.project(W.drone2.x, W.drone2.y, 0.7)}, W.drone2.fire, '#ff9a40');
    const bars = [], hp = (x, y, h, v, wd, col) => { const p = G.view.project(x, y, h); if (p[0] < -40 || p[0] > sw + 40) return; bars.push([p[0] - wd / 2, p[1], wd, wd * Math.max(0, v), col]); };
    for (const p of W.pirates) if (!p.cloak && p.hp < p.max) hp(p.x, p.y, p.kind === 'boss' ? 2.9 : 0.95, p.hp / p.max, p.kind === 'boss' ? 90 : 34, p.kind === 'boss' ? '#ff9a3a' : '#ff5a63');
    if (base) for (const s of W.big.sides) for (const q in s) for (const b of s[q]) if (b && q !== 'trap' && b.hp < b.max * 0.98) hp(b.x, b.y, q === 'wall' ? 0.75 : 0.9, b.hp / b.max, q === 'wall' ? 54 : 26, b.hp < b.max * 0.35 ? '#ff5a63' : '#57f287');
    if (W.base.hull < W.big.max) hp(BASE.x, BASE.y, 1.6, W.base.hull / W.big.max, 80, W.base.hull < W.big.max * 0.4 ? '#ff5a63' : '#7df3ff');
    if (bars.length) { g.fillStyle = '#04050bcc'; g.beginPath(); for (const b of bars) g.rect(b[0] - 1.5, b[1] - 1.5, b[2] + 3, 7); g.fill(); let was = ''; for (const b of bars) { if (b[4] !== was) g.fillStyle = was = b[4]; g.fillRect(b[0], b[1], b[3], 4); } }
    for (let i = fxs.length - 1; i >= 0; i--) { const f = fxs[i]; if (f.t > 1.9) { fxs.splice(i, 1); continue; } const u = f.t / 1.9; for (const [r, w2] of [[40, 3], [40 * (1 - u), 5]]) { g.strokeStyle = '#ff4a3a'; g.lineWidth = w2; g.beginPath(); for (let a = 0; a <= 24; a++) { const q = at(f.p.x + Math.cos(a / 24 * 6.283) * r, f.p.y + Math.sin(a / 24 * 6.283) * r); a ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); } g.stroke(); } }
    // which side the taps build on (not while the banner says where they come from)
    let sideBox = null; if (base && !G.bannerLow() && !W.pirates.length) { const f = B.frontOf(W), a = f * Math.PI / 2, p = G.view.project(BASE.x + Math.cos(a) * 240, BASE.y + Math.sin(a) * (f % 2 ? 236 : 240), 0), t = B.SIDES[f]; g.font = '700 15px Chakra Petch,sans-serif'; g.lineWidth = 4; g.strokeStyle = '#000c'; const lx = Math.max(60, Math.min(sw - 60, p[0])), ly = Math.max(70, Math.min(sh - 120, p[1])); g.strokeText(t, lx, ly); g.fillStyle = '#ffd166'; g.fillText(t, lx, ly); sideBox = [lx, ly, g.measureText(t).width / 2 + 4, 16]; }
    // off the picture: the way home (blue) and where they are (red)
    const arrow = (x, y, col, label, r = 13) => { const p = G.view.project(x, y, 0.3), v = p[2] != null && p[2] < 0, cx = sw / 2, cy = sh / 2, m = 46, top = sh < 520 ? 74 : sw < 520 ? 250 : 96, bot = sw < 520 ? 330 : 116; let dx = p[0] - cx, dy = p[1] - cy; if (v) { dx = -dx; dy = Math.abs(dy) + 100; } if (!v && p[0] > 20 && p[0] < sw - 20 && p[1] > top - 30 && p[1] < sh - 60) return; const s = Math.min(Math.abs((cx - m) / (dx || 1e-6)), Math.abs((dy < 0 ? cy - top : cy - bot + (sh - 2 * cy)) / (dy || 1e-6))), ax = cx + dx * s, ay = cy + dy * s, a = Math.atan2(dy, dx); g.save(); g.translate(ax, ay); g.fillStyle = '#04050bd0'; g.beginPath(); g.arc(0, 0, r + 9, 0, 7); g.fill(); g.rotate(a); g.fillStyle = col; g.beginPath(); g.moveTo(r + 5, 0); g.lineTo(-r * 0.5, -r * 0.8); g.lineTo(-r * 0.1, 0); g.lineTo(-r * 0.5, r * 0.8); g.fill(); g.restore(); if (label) { g.font = '700 15px Chakra Petch,sans-serif'; g.lineWidth = 4; g.strokeStyle = '#000c'; g.strokeText(label, ax, ay + r + 23); g.fillStyle = col; g.fillText(label, ax, ay + r + 23); } };
    if (!base && V && !V.near) { arrow(BASE.x, BASE.y, '#7df3ff', 'HOME ' + Math.round(dist(W.drone, BASE) / 10) + ' m'); const n = W.pirates.length ? nearest(BASE, W.pirates) : null; if (n) arrow(n.x, n.y, '#ff5a63', W.pirates.length + ' AT THE BASE', 11); }
    // the words that fly up: under the banner while one is shown, off the mini map and the stores, and never on another word (then the smaller news waits, or is left out)
    const low = Math.max(sw < 520 ? 104 : 58, G.bannerLow() + 6), drawn = []; for (const f of floats) f.t += dt; for (let i = floats.length - 1; i >= 0; i--) if (floats[i].t > 1.25) floats.splice(i, 1);
    if (sideBox) drawn.push(sideBox); let news = 0; for (const f of [...floats].sort((a, b) => b.size - a.size)) {
      // while the base is watched no word stands on it: what happened there is said under the stores, two lines at most (one on a tall phone, where the dome is right below), and what the robot brings only makes the store jump
      const small = /^\+\d+$/.test(f.text), over = base && !small && dist(f, BASE) < 210; if (over && (/^\+\d+ (COPPER|SILVER|RUBY|STAR CORE)$/.test(f.text) || ++news > (sw < 520 ? 1 : 2))) continue;
      const p = G.view.project(f.x, f.y, 0.8), s = f.size * (sw < 520 ? 0.84 : 1) * (f.t < 0.14 ? 0.6 + f.t * 4 : 1.16 - Math.min(0.16, f.t - 0.14)); g.font = `700 ${Math.round(s)}px Chakra Petch,sans-serif`; const wd = (f.wd ??= g.measureText(f.text).width / s) * s / 2 + 5, h = s * 1.02, left = sh < 520 || sw < 520 ? 130 : 165;
      let x = over ? sw / 2 : Math.max(wd + 4, Math.min(sw - wd - 4, p[0])), y = over ? low + h : Math.max(low + h, Math.min(sh - (sw < 520 ? 230 : 92), p[1] - f.t * 42)); if (y - h < (sw < 520 ? 250 : sh < 520 ? 178 : 208) && x - wd < left) x = left + wd;
      let ok = false; for (let n = 0; n < 4 && !ok; n++) { ok = drawn.every((d) => Math.abs(d[0] - x) > d[2] + wd || Math.abs(d[1] - y) > (d[3] + h) / 2 + 1); if (!ok) y += h + 2; } if (!ok) continue; drawn.push([x, y, wd, h]);
      g.globalAlpha = f.t > 0.9 ? (1.25 - f.t) / 0.35 : 1; g.lineWidth = 5; g.strokeStyle = '#000c'; g.strokeText(f.text, x, y); g.fillStyle = f.color; g.fillText(f.text, x, y); g.globalAlpha = 1; }
    const red = edge > 0 ? Math.round(Math.min(0.42, edge) * 20) / 20 : 0; if (red !== redWas) { redWas = red; redE.style.opacity = red; }
  }
  // a tap on the ground while the base is shown picks the side to build on; a second tap on it gives the choice back
  function tapField(x, y) { if (big()?.mode !== 'base') return false; const sw = stage.clientWidth, sh = stage.clientHeight; if (sh > sw ? y > sh - 250 : y > sh - 96 || x < 260) return false; /* where tiles and big buttons come and go: a thumb that is late for one must not turn the base round */ const c = G.view.project(BASE.x, BASE.y), e = G.view.project(BASE.x + 100, BASE.y), s = G.view.project(BASE.x, BASE.y + 100), ux = (x - c[0]) / (e[0] - c[0]), uy = (y - c[1]) / (s[1] - c[1]); if (Math.hypot(ux, uy) < 0.35 || Math.hypot(ux, uy) > 2.6) return false; const side = B.sideAt({x: BASE.x + ux * 100, y: BASE.y + uy * 100}); face(side); return true; }

  /* ---------- the end, and the start card ---------- */
  // it names only what was really on this player's screen: a button never shown is never blamed (L110)
  function lesson() {
    const g = W.big, S = g.stock, built = (k) => g.sides.some((s) => s[k].some(Boolean)), killers = B.planOf(W, Math.max(1, W.wave)), saw = (k) => shown.has(k), mapSeen = !mini.hidden;
    if (!built('gun')) return 'Nothing was shooting back. Tap GUN as soon as you have 24 copper.'; if (!built('wall')) return 'Without a wall they walk straight to the guns. Tap WALL: it holds them in range.';
    if (killers.some((k) => k.who.sneak) && saw('lamp') && !built('lamp')) return 'The cloaked ones got through: guns only see them by a LAMP.';
    { const u = g.unmet, f = B.frontOf(W); if (u && u.wave > 1 && seen.sides && f !== u.side && !g.sides[u.side].gun.some(Boolean)) return 'Wave ' + u.wave + ' came from the ' + B.SIDES[u.side].toLowerCase() + ', and you were building in the ' + B.SIDES[f].toLowerCase() + '. Tap the side with the red mark: then you build there.'; if (u && u.wave > 1 && (u.kind === 'gun' || u.kind === 'wall' || saw(u.kind))) return 'The ' + B.SIDES[u.side].toLowerCase() + ' was not ready for wave ' + u.wave + ': no ' + (u.word || nameOf(u.kind)) + '. A side that has what the wave box asks for hits more than three times as hard.'; }
    if (S.copper > 90) return 'There were ' + Math.floor(S.copper) + ' copper left in the store. Spend it before the wave lands.';
    if (killers.some((k) => k.who.runner >= 5) && saw('trap') && !built('trap')) return 'Guns miss the fast runners. A TRAP on their side stops them.';
    if (g.dug.silver < 20 && g.sendSeen) return 'You hardly fetched silver. When the yellow button says SEND IT TO SILVER RIDGE, tap it.'; if (g.dug.silver < 20 && mapSeen) return 'You hardly fetched silver. Tap the small map and send the robot to Silver Ridge.';
    if (saw('mortar') && !built('mortar')) return 'Armour shrugs guns off. A MORTAR on each side they use breaks it.';
    if (g.on && g.dug.ruby < 15) return W.bot.drill ? 'From wave 8 on, guns and walls need their third step. That takes ruby: send the robot to the Ruby Rift on the map.' : 'From wave 8 on, guns and walls need their third step. That takes ruby: the bigger drill, then the Ruby Rift.';
    return 'The wave box says which side they come from. While it is quiet, build there first.';
  }
  function finish() {
    const won = W.over === 'won', pay = B.keeps(W), g = W.big, was = keep.best[g.level] || 0, first = !keep.wins[g.level]; keep.credit += pay; keep.snap = null; keep.best[g.level] = Math.max(was, g.cleared || 0);
    if (g.on) { if (won) keep.full[g.level] = (keep.full[g.level] || 0) + 1; } else { keep.runs++; if (won) keep.wins[g.level] = (keep.wins[g.level] || 0) + 1; keep.losses[g.level] = won ? 0 : (keep.losses[g.level] || 0) + 1; }
    const offer = won || g.on ? 0 : B.easeOffer(keep.losses[g.level], keep.wins[g.level] || 0, keep.ease[g.level] || 0); saveBase(keep); G.log.push(W.t, 'END ' + W.over + (g.on ? ' after going on' : '') + ' wave ' + W.wave + ' kept ' + pay + ' dug ' + B.KINDS.map((k) => Math.round(g.dug[k])).join('/'));
    return {won, pay, offer, on: !!g.on, choice: won && !g.on, tip: won ? (g.on ? '' : g.level === 0 && first ? 'NIGHT SIDE is open now.' : '') : lesson(), nums: [['WAVES BEATEN', (g.cleared || 0) + '/' + (g.cleared > B.lastOf(W) ? B.LV(W).waves : B.lastOf(W))], ['PIRATES', String(W.kills)], ['ORE DUG', String(Math.round(B.KINDS.reduce((a, k) => a + g.dug[k], 0)))]]};
  }
  // the win is paid; the same base stands on, and waves 7 to 12 come for better pay
  function further() { if (!W || !B.goOn(W)) return false; seen.over = false; G.log.push(W.t, 'GOES ON'); snap(); mode('robot', 0); camAuto = true; fight = false; return true; }
  const open = (lv) => lv === 0 || (keep.best[lv - 1] || 0) >= 6;
  return {
    keep, event, watch, draw, hud: hudTick, tapField, pauseCard, workshop, finish, further, lesson, openMap, closeSheet, open, costHtml, snap,
    save: () => saveBase(keep), get intro() { return !!(intro || meet); }, hello, pat, soul, // how fast the rock's clock runs: digging goes by quickly, the last twelve seconds before a wave and the fight itself do not, and the last hit of a wave is slow
    get pace() { if (!W) return 1; if (finale > 0.35) return 0.25; const n = B.warnIn(W); return !W.pirates.length && n !== null && n > 12 ? 1.5 : 1; }, get frozen() { return freeze > 0; }, get held() { return !sheet.hidden; }, get alarmed() { return !sos.hidden || !send.hidden || performance.now() < sentT; },
    setIcons(i) { icons = i; for (const k of B.KINDS) document.documentElement.style.setProperty('--ic-' + k, `url(${i['ore_' + k]})`); for (const k of ['wall', 'gun', 'mortar', 'trap', 'lamp']) btn[k].querySelector('img').src = i[k]; btn.dome.querySelector('img').src = i.base; btn.fix.querySelector('img').src = i.fix; btn.pulse.querySelector('img').src = i.pulse; camShown = ''; },
    enter(w) { W = w; alarm = 0; picked = null; sendSig = ''; introEnd(); if (meet) { meet.then = null; meetEnd(); } soul.stop(); app.classList.add('big'); for (const e of [hud, bar]) e.hidden = false; floats.length = fxs.length = 0; seen = {}; stockWas = {}; dugWas = null; sellAcc = null; wasHull = w.base.hull; camAuto = true; camHold = 0; fight = false; freeze = 0; edge = 0; barSig = ''; told = 0; finale = 0; shown.clear(); stage1 = null; mode('robot', 0); },
    leave() { introEnd(); if (meet) { meet.then = null; meetEnd(); } soul.stop(); W = null; sos.hidden = send.hidden = true; redE.style.opacity = redWas = 0; app.classList.remove('big'); for (const e of [hud, bar, mini, cam]) e.hidden = true; hint.textContent = ''; hint._t = ''; },
  };
}
