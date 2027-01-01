// Grab Night: the page. Nights, rush, two claws, today's wish (modes.js) by the rules (core.js) with a finger, the mouse, keys or the camera. The rules decide, view.js draws, this file joins them: input, sounds, words.
// One finger plays it all: it leads the claw, lifting it sends the claw down, and then it carries the toy to the chute. A tap on a toy does the first two at once.
import { createView } from './view.js';
import { Hand, DT, BOX, CHUTE } from './core.js';
import { STAGES, LAMP, placeOf, GOALS, FRIENDS, NAME, ladder, rush, today, duel, begin, have, load, settle, helpFor } from './modes.js';
import { createMenu, pictures, toy } from './menu.js';
import { icon } from '../beachkeeper/menu.js';
import { createHud } from '../beachkeeper/hud.js';
import { makeCard, makeCount } from '../beachkeeper/page.js';
import { cue, music } from '../audio/arcade/api.js';
import { CamSetup, FakeSource } from '../gameui/camsetup.js';
import { Plane } from '../core/motion/plane.js';
import { Motion } from '../core/motion/motion.js';
import { faces } from './friends.js';
import { camHands } from './camhand.js';
const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id); await document.fonts.load("700 40px 'Chakra Petch'");
// tokens that the old Grab Night had set aside for a computer's turn go back into the player's pocket, once
try { const v = localStorage.getItem('grabnight-wallet-stash'); if (v !== null) { const K = 'anchor-arcade-tokens-v1'; localStorage.setItem(K, String((parseInt(v, 10) || 0) + Math.max(0, parseInt(localStorage.getItem(K), 10) || 0))); localStorage.removeItem('grabnight-wallet-stash'); } } catch { /* no storage */ }
const [V, hud] = await Promise.all([createView(), createHud($('hud')), pictures()]), face = await faces(V.r), SND = { ui: 'ui', wrong: 'wrong', star: 'gold', drop: 'motor', close: 'dink', win: 'gold', hold: 'grab', slip: 'whomp', cheer: 'cheer', over: 'win' }, play = (n) => cue(SND[n] || n), snd = { unlock() {}, suspend(on) { music(on ? null : mode === 'play' ? 'play' : 'menu'); } };
const count = makeCount(hud, q.has('nocount')), card = makeCard(hud, snd, play), KEY = 'grabnight.save', P = load(localStorage.getItem(KEY)), keep = () => localStorage.setItem(KEY, JSON.stringify(P)); if (localStorage.getItem(KEY) === null) keep();
const fit = () => hud.fit(innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1)); addEventListener('resize', fit); fit();
let mode = 'card', M = null, G = null, bot = null, seed = +(q.get('seed') || 0), hub = null, motion = null, plane = null, shot = -1, acc = 0, last = 0, goals = [], told = false, camHand = null, camTell = null, low = 0;
const menu = createMenu({ hud, P, keep, play, face, onPick: (m) => { V.place(placeOf(m.mode, m.stage, m.day)); const two = menu?.mode === 'duel'; hud.label($('touch'), matchMedia('(pointer:coarse)').matches ? 'PLAY ON TOUCH' : 'PLAY', 'gold'); hud.label($('cam'), two ? 'WITH THE CAMERA' : 'PLAY WITH CAMERA'); } });

// ---------- fingers: each claw has one; the claw hangs above the fingertip, so the hand hides nothing ----------
const F = [0, 1].map(() => ({ id: null, x: 0, z: 0, tap: false, on: false, t: 0, far: 0 })), LIFT = 34, onPause = (e) => Math.hypot(e.clientX - hud.pause.x, e.clientY - hud.pause.y) < hud.pause.r + 6;
const aim = (f, e) => { const c = G.claws[F.indexOf(f)], p = V.field(e.clientX, e.clientY - (e.pointerType === 'mouse' ? 0 : LIFT), c.state === 'carry' ? 0.4 : 0.3); f.x = p.x; f.z = p.z; f.on = true; };
/** Two players: a finger takes the free claw that hangs nearest to it. */
const own = (e) => { const d = (i) => { const c = G.claws[i], [x, y] = V.screen(V.at(c.x, 0.4, c.z)); return Math.hypot(x - e.clientX, y - e.clientY) + (F[i].id == null ? 0 : 1e6); }, i = d(0) <= d(1) ? 0 : 1; return F[i].id == null ? F[i] : null; };
const people = () => (M?.mode === 'duel' && !M.cpu ? 2 : 1);
addEventListener('pointerdown', (e) => { if (e.target.closest?.('button') || !$('cs')?.hidden && $('cs') || mode !== 'play') return; if (onPause(e)) { stop(); return; } if (hub || count.on) return; const f = people() > 1 ? own(e) : F[0].id == null ? F[0] : null; if (!f) return; f.id = e.pointerId; f.t = G.t; f.x0 = e.clientX; f.y0 = e.clientY; f.far = 0; f.was = G.claws[F.indexOf(f)].state; aim(f, e); });
addEventListener('pointermove', (e) => { const f = F.find((o) => o.id === e.pointerId); if (f && mode === 'play') { f.far = Math.max(f.far, Math.hypot(e.clientX - f.x0, e.clientY - f.y0)); aim(f, e); } });
const up = (e, ok) => { const f = F.find((o) => o.id === e.pointerId); if (!f) return; f.id = null; if (ok && mode === 'play' && f.was === 'aim' && G.claws[F.indexOf(f)].state === 'aim') f.tap = true; told = true; };   // lifted: down it goes, as soon as the claw has come to the place
addEventListener('pointerup', (e) => up(e, true)); addEventListener('pointercancel', (e) => up(e, false)); addEventListener('contextmenu', (e) => e.preventDefault());
const keys = new Set(); addEventListener('keydown', (e) => { if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'pause') resume(); else stop(); return; } keys.add(e.code); if ((e.code === 'Space' || e.code === 'Enter') && mode === 'play' && !e.repeat) { e.preventDefault(); F[0].tap = true; } }); addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { if (!hub) stop(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
/** What each claw is told this step. */
function hands() {
  return G.claws.map((c, i) => { const f = F[i]; if (i && M.cpu) return bot.hand(G); if (hub) return camHand?.[i] || null;
    if (!i) { const kx = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0), kz = (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0); if (kx || kz) { f.on = true; f.x = c.x + kx * 0.14; f.z = c.z + kz * 0.14; } else if (keys.size === 0 && f.byKey) { f.x = c.x; f.z = c.z; } f.byKey = !!(kx || kz); }
    if (!f.on) return null; const x = Math.max(-BOX.x + 0.12, Math.min(BOX.x - 0.12, f.x)), z = Math.max(-BOX.z + 0.12, Math.min(BOX.z - 0.12, f.z)), near = Math.hypot(c.x - x, c.z - z) < 0.07, tap = f.tap && c.state === 'aim' && near; if (tap || c.state !== 'aim') f.tap = false; return { x, z, tap }; });
}
/** The camera: camhand.js says what the hand means. One picture of the camera = one new answer. */
function camera(now) { motion.read(hub, now); if (hub.frames === shot) { camHand?.forEach((h) => h && (h.tap = false)); return; } const dt = Math.min(0.2, (now - low) / 1000); low = now; shot = hub.frames; camHand = G.claws.map((c, i) => camTell.read(i, plane.raw(motion, i, now), dt)); }

// ---------- pause, round, end ----------
const setup = new CamSetup({ players: 1, source: q.get('fake') ? (window.__fakeSource = new FakeSource((now) => (window.__pose ? window.__pose(now) : []))) : undefined, fallbackLabel: 'PLAY ON TOUCH', onTouch: () => start(null), onReady: (h, lock) => start(h, lock), onCancel: () => { $('card').hidden = false; if (mode === 'card') menu.show(true); } });
const openCam = () => { hud.banner(null); $('menu').hidden = true; $('card').hidden = true; setup.open(); };
function stop() { if (mode !== 'play') return; mode = 'pause'; F.forEach((f) => { f.id = null; f.tap = false; }); keys.clear(); snd.suspend(true); hud.banner(null); hud.extra = () => hud.text('PAUSED', innerWidth / 2, innerHeight * 0.3, 44, 'white', 'center'); card('stop', 'RESUME', 'START OVER', resume, () => start(hub, hub?.lock)); }
function resume() { $('card').hidden = true; mode = 'play'; snd.suspend(false); count.go(); }
function start(h, lock) {
  const m = menu.mode, sd = seed++ || (Math.random() * 1e6) | 0, easy = P.easy; keep(); $('menu').hidden = true; $('card').hidden = true;
  M = m === 'ladder' ? ladder(menu.stage, { easy, help: helpFor(P, m, menu.stage) }) : m === 'today' ? today(menu.day, { easy, help: helpFor(P, m, menu.day) }) : m === 'duel' ? duel({ easy, seed: sd, cpu: menu.cpu || h ? 'wren' : null }) : rush({ easy });
  V.place(placeOf(m, M.stage, M.day)); G = begin(M, sd); bot = M.cpu ? new Hand(sd, easy ? 0.1 : 0.55, 1) : null; hub = h; setup.round(h); motion = h ? new Motion({ kinds: ['slash'], n: 1, lock }) : null; plane = h ? new Plane({ w: 1, y0: 0.1, y1: 1.7, shoulder: 0.8 }) : null; shot = -1; camHand = null; camTell = camHands(); acc = 0; goals = []; flights.length = 0; told = false; V.back = 0; V.menu = false; F.forEach((f) => Object.assign(f, { id: null, on: false, tap: false }));
  mode = 'play'; hud.said = null; count.go(); hud.banner(M.goal ? GOALS[M.goal[0]](M.goal[1], M.goal[2]) + '!' : M.mode === 'duel' ? 'WHO CATCHES MORE?' : 'GRAB THEM ALL!', 'gold'); music('play');
}
function home() { mode = 'card'; hub = null; M = null; setup.round(null); V.back = 1; V.menu = true; G = begin(ladder(9), 5); hud.banner(null); hud.extra = null; music('menu'); card('menu', '', '', () => start(null), openCam); $('out').hidden = true; menu.show(true); }
function finish() {
  const h = hub, ro = M, m = M.mode, s = G.won[0]; mode = 'over'; if (h) setup.result(); music('menu'); play('over'); let title, rows = null, stars = [], say = [], again = 'AGAIN', next = () => start(h, h?.lock), good = true;
  if (m === 'duel') { const [a, b] = ro.T.map((t) => t.n); title = a === b ? 'A DRAW!' : ro.cpu ? (a > b ? 'YOU WIN!' : 'WREN WINS!') : `PLAYER ${a > b ? 1 : 2} WINS!`; good = !ro.cpu || a >= b; again = 'REMATCH'; settle(P, M, G); keep(); }
  else { const o = settle(P, M, G); keep(); good = o.pass; stars = o.stars; if (m === 'ladder') { title = good ? 'NIGHT ' + (M.stage + 1) + ' DONE!' : M.T[0].n >= M.win - 1 ? 'SO CLOSE!' : 'TRY AGAIN!'; rows = [`CATCH ${M.win}`, `CATCH ${M.two}`, GOALS[M.goal[0]](M.goal[1], M.goal[2])]; if (good && M.stage < 9) { again = 'NEXT NIGHT'; menu.stage = M.stage + 1; } } else if (m === 'today') { title = good ? 'WISH GRANTED!' : 'NOT TODAY... YET!'; rows = [GOALS[M.goal[0]](M.goal[1], M.goal[2])]; say = [good ? `${P.streak} IN A ROW` : 'THE SAME WISH UNTIL MIDNIGHT']; } else title = o.best ? 'NEW BEST!' : 'GOOD NIGHT!'; if (o.fresh.length) say.unshift(`NEW ON YOUR SHELF: ${NAME[o.fresh[0]]}!`); if (!good) say.push('NEXT TIME A LITTLE EASIER'); }
  hud.banner(title, 'gold', true); setTimeout(() => { hud.banner(null); if (mode !== 'over') return; result(title, rows, stars, say, ro, s); stars.forEach((v, i) => v && setTimeout(() => play('star'), 150 + i * 220)); card('end', again, 'ALL GAMES', next, home); $('card').classList.add('mid'); }, 1300);
}
/** The board after a round: the stars, and the toys that were caught standing on a shelf. */
function result(title, rows, stars, say, m, s) {
  const g = $('sum').firstChild.getContext('2d'); g.clearRect(0, 0, 720, 560); hud.text(title, 360, 92, Math.min(58, 560 / hud.width(title, 1)), 'aqua', 'center', g); let y = 165;
  if (rows) rows.forEach((r, i) => { icon(g, stars[i] ? 'star' : 'hollow', 130, y + i * 58, 48); hud.text(r, 170, y + i * 58, Math.min(39, 480 / hud.width(r, 1)), stars[i] ? 'gold' : 'white', 'left', g); }); else if (m.mode === 'duel') [[m.cpu ? 'YOU' : 'PLAYER 1', m.T[0].n], [m.cpu ? 'WREN' : 'PLAYER 2', m.T[1].n]].forEach((r, i) => { hud.text(r[0], 110, y + 20 + i * 76, 42, 'white', 'left', g); hud.text(String(r[1]), 610, y + 20 + i * 76, 54, 'gold', 'right', g); }); else [['SCORE', s], ['YOUR BEST', P.best[P.easy ? 1 : 0]]].forEach((r, i) => { hud.text(r[0], 110, y + 20 + i * 76, 42, 'white', 'left', g); hud.text(String(r[1]), 610, y + 20 + i * 76, 54, 'gold', 'right', g); });
  const L = G.got[0].slice(0, 12), w = Math.min(78, 520 / Math.max(1, L.length)), sy = 418; g.fillStyle = '#4a2b14'; g.fillRect(84, sy, 552, 16); g.fillStyle = '#9a6a34'; g.fillRect(84, sy - 4, 552, 7); L.forEach((k, i) => toy(g, k, 360 + (i - (L.length - 1) / 2) * w, sy - 42, Math.min(80, w * 1.15))); if (!L.length) hud.text('THE SHELF IS STILL EMPTY', 360, sy - 40, 38, 'white', 'center', g); say.slice(0, 1).forEach((t, i) => hud.text(t, 360, 486, Math.min(39, 600 / hud.width(t, 1)), i ? 'white' : 'aqua', 'center', g));
}
// ---------- signs over the case: how many, the friend's wish with its toy, the clock ----------
/** What was caught this round stands on a shelf: under the case on a tall phone, beside it on a wide one. A new toy flies there from the lit corner. */
const flights = []; const slot = (i) => { const por = innerHeight > innerWidth, n = por ? 7 : 4, s = por ? Math.min(46, (innerWidth - 40) / 7) : 44, x0 = por ? (innerWidth - n * s) / 2 : innerWidth - n * s - 22, k = por ? i % 7 : i % 12, row = por ? 0 : Math.floor(k / 4); return { x: x0 + (k % n + 0.5) * s, y: por ? innerHeight - 58 : innerHeight * 0.36 + row * 62, s, x0, w: n * s }; };
function shelf(g) { const L = G.got[0], per = innerHeight > innerWidth ? 7 : 12, page = Math.floor(Math.max(0, L.length - 1) / per) * per, T = performance.now() / 1000; if (!L.length) return; for (const r of innerHeight > innerWidth ? [0] : [0, 4, 8]) { if (r && L.length - page <= r) continue; const p = slot(r); g.fillStyle = '#2e1a0c'; g.fillRect(p.x0 - 8, p.y + p.s / 2 + 3, p.w + 16, 9); g.fillStyle = '#8a5a2c'; g.fillRect(p.x0 - 8, p.y + p.s / 2 - 1, p.w + 16, 6); g.fillStyle = '#c08a4c'; g.fillRect(p.x0 - 8, p.y + p.s / 2 - 1, p.w + 16, 2); } L.slice(page).forEach((k, i) => { const p = slot(i), f = flights.find((f) => f.i === page + i), a = f ? Math.min(1, (T - f.t) / 0.6) : 1, e = a * a * (3 - 2 * a); toy(g, k, f ? f.x + (p.x - f.x) * e : p.x, f ? f.y + (p.y - f.y) * e - Math.sin(a * 3.14) * 60 : p.y, p.s * (a < 1 ? 1.5 - 0.5 * e : 1)); }); }
const flying = () => { const T = performance.now() / 1000; while (flights.length && T - flights[0].t > 0.7) flights.shift(); return flights.length ? T : 0; };
function signs() { const o = board(), more = o.more; if (M && G) { o.tag = [mode === 'over', o.tag, G.got[0].length, flying()].join(); o.more = (g, y, por) => { more?.(g, y, por); if (mode !== 'over') shelf(g); }; } return o; }
function board() {
  const left = G ? Math.max(0, Math.ceil(G.len - G.t)) : 0; if (!M) return { score: 0, left }; const T = M.T[0], por = innerHeight > innerWidth; if (M.mode === 'duel') return { label: M.cpu ? 'YOU' : 'P1', score: `${T.n}:${M.T[1].n}`, left, tag: 'd', more: null };
  if (M.mode === 'rush') return { label: 'SCORE', score: G.won[0], left, tag: G.torch };
  const [a, b] = have(T, M.goal), st = M.stars(), L = M.mode === 'ladder', need = T.n < M.win ? M.win : M.two; return { label: L ? 'TOYS' : 'WISH', score: L ? `${T.n}/${need}` : `${a}/${b}`, left, tag: st.join() + a, more: (g, y) => { const w = 132, h = 50; hud.plank(8, y + 4, w, h); const f = face(M.who); if (f) g.drawImage(f, 14, y + 7, 44, 44); if (M.goal[0] === 'bring') toy(g, M.goal[2], 80, y + 29, 36); else icon(g, 'star', 80, y + 29, 26); hud.text(`${a}/${b}`, 118, y + 30, 19, a >= b ? 'gold' : 'white', 'center'); if (L) { hud.plank(8 + w + 5, y + 4, 86, 50); st.forEach((s, i) => icon(g, s ? 'star' : 'hollow', w + 35 + i * 21, y + 29, 19)); } } };
}
function won() { if (!M?.stars) return; M.stars().forEach((s, i) => { if (s && !goals[i]) { goals[i] = true; play('star'); hud.pop(i === 2 || M.mode === 'today' ? `${FRIENDS[M.who]}: THANK YOU!` : i ? 'SECOND STAR!' : 'STAR!', innerWidth / 2, innerHeight * 0.34, 'gold', 34, 1.3); } }); }
const at = (e) => V.screen(V.at(e.q?.x ?? 0, (e.q?.y ?? 0.3) + 0.3, e.q?.z ?? 0));
function tell(e) {
  if (['drop', 'close', 'hold', 'slip', 'win'].includes(e.type)) play(e.type); if (e.type === 'win') play('cheer'); const mine = e.who === 0 || M?.mode === 'duel'; if (!mine) return;
  if (e.type === 'hold') { const [x, y] = at(e); hud.pop(e.fit > 0.75 ? 'PERFECT GRIP!' : e.fit > 0.4 ? 'GOT IT!' : 'BARELY!', x, y, e.fit > 0.75 ? 'aqua' : e.fit > 0.4 ? 'gold' : 'coral', 27, 0.8); if (!e.who && !hub) told = true; } else if (e.type === 'slip') { const [x, y] = at(e); hud.pop('SLIPPED!', x, y, 'coral', 28, 0.8); } else if (e.type === 'miss') { play('wrong'); const c = G.claws[e.who], [x, y] = V.screen(V.at(c.x, 0.6, c.z)); hud.pop('MISSED!', x, y, 'white', 24, 0.6); } else if (e.type === 'win') { const [x, y] = V.screen(V.at((CHUTE.x - BOX.x) / 2, 0.5, (CHUTE.z + BOX.z) / 2)); hud.pop(`${NAME[e.q.kind]}!`, x, y, 'gold', 32, 1.1); if (!e.who) flights.push({ i: G.got[0].length - 1, t: performance.now() / 1000, x, y: y + 30 }); }
}
const lead = () => { const c = G.claws[0]; if (hud.said === 'x') return; const w = c.state === 'carry' ? (hub ? 'BRING IT TO THE LIGHT. SLOWLY!' : 'DRAG IT TO THE LIGHT. SLOWLY!') : G.torch ? 'THE WATCHMAN! TOYS PLAY DEAD!' : M.T[0].n === 0 && G.t > 1.2 && c.state === 'aim' ? (hub ? 'HOVER, THEN DROP YOUR HAND!' : 'SLIDE OVER A TOY, THEN LET GO!') : null; if (w !== hud.said && G.t > 1) { if (M.T[0].n < 1 || G.torch || hud.said) hud.banner(M.T[0].n < 1 || G.torch ? w : null, G.torch ? 'aqua' : 'gold'); hud.said = w; } };
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016); V.pace((now - last) / 1000); last = now; const ev = [], halt = window.__gn.still;
  if (mode === 'play' && !halt) { if (count.on) count.tick(dt); else { if (hub) camera(now); acc += dt; while (acc >= DT) { acc -= DT; ev.push(...M.see(G.step(hands()))); } lead(); won(); } } else if (mode === 'card' && G) { acc += dt; while (acc >= DT) { acc -= DT; G.t += DT; G.acts(DT); G.heap(DT); } }
  V.who = M?.who || (M?.cpu ? 'wren' : M ? 'prof' : menu.who || 'nana'); V.wish = M?.goal?.[0] === 'bring' ? M.goal[2] : null; V.rival = M?.mode === 'duel' ? (M.cpu ? 1 : null) : 0;
  V.tint = M?.mode === 'ladder' ? LAMP[M.stage] : M?.mode === 'today' ? LAMP[M.day % 10] : 0xffe9ff; V.light = M && mode === 'play' ? 1 : 0.9; ev.forEach(tell); V.draw(G, mode === 'pause' || halt ? 0 : dt, ev); hud.off = mode === 'card'; hud.draw(signs()); if (mode === 'play' && G.over) finish(); requestAnimationFrame(frame);
}
window.__setup = setup; window.__gn = { P, menu, home, V, hud, setup, get G() { return G; }, get M() { return M; }, get mode() { return mode; }, get counting() { return count.on; }, still: false }; home(); $('touch').disabled = false; requestAnimationFrame(frame);
