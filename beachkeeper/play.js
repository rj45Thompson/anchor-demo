// Beach Keeper: the page. Ladder, storm, shoot-out and today's game (modes.js; ?mode=classic&len= is the old minute, for tests) by the rules (core.js) with fingers, mouse or the camera. The rules decide, view.js draws, this file only joins them: input, sounds, the catch moment.
import { createView, place } from './view.js';
import { createHud } from './hud.js';
import { newMatch, step, arriveAt, REST, DT, ROUND } from './core.js';
import { Keeper, MIN } from './keeper.js';
import { Motion } from '../core/motion/motion.js';
import { CamSetup, FakeSource } from '../gameui/camsetup.js';
import { Sound } from '../audio/sound.js';
import { createPunch } from '../core/punch/punch.js';
import { Shake } from '../core/punch/shake.js';
import { First, Hand } from '../core/first/first.js';
import { makeCard, makeCount, makeFit, onScreen } from './page.js';
import { createMenu, icon } from './menu.js';
import { STAGES, GOALS, GLOVES, STORM_STARS, EACH, ladder, storm, today, shootout, load, settleRound, done } from './modes.js';

const q = new URLSearchParams(location.search), LEN = Math.max(5, Math.min(60, +(q.get('len') || ROUND))), $ = (id) => document.getElementById(id);
const later = []; let calm = 0;
const play = (n, wait = 0, match = false) => (wait ? later.push([wait, n, match]) : snd.play(n));   // match: waits by the match's clock, which can stand still
await document.fonts.load("700 40px 'Chakra Petch'");
const V = await createView($('c'), innerWidth, innerHeight), hud = await createHud($('hud'));
const snd = new Sound(new URL('./sfx/', import.meta.url), { reverb: 0, output: 0.67 });   // the sounds come after the picture: the button waits for none of them
const fit = makeFit(V, hud), count = makeCount(hud, q.has('nocount')), card = makeCard(hud, snd, play);
// ---------- what is kept, the first page, the throwers' pictures ----------
const KEY = 'beachkeeper.save', P = load(localStorage.getItem(KEY)), isNew = !localStorage.getItem(KEY); if (isNew) P.easy = true;   // a first visit starts on EASY
const keep = () => localStorage.setItem(KEY, JSON.stringify(P)), faces = {}, wear = (i) => V.gloves(GLOVES[i].skin ?? null, GLOVES[i].band ?? null); for (const w in V.cast) faces[w] = V.portrait(w); wear(P.glove);
const menu = createMenu({ hud, P, keep, play: (n) => { snd.unlock(); snd.play(n); }, pic: (w) => faces[w], onGlove: wear, onLook: (who, m) => { V.seat(who); V.bare(true); V.stormy = m === 'storm' ? 1 : 0; }, onPick: () => buttons() });
let R = null, say = [];   // R: the rules of the mode being played (null = the old minute)
const HARD = (n) => Math.min(2, P.lost[n] >> 1);

let S = newMatch({ seed: 1 }), mode = 'card', acc = 0, freeze = 0, clock = 0, last = 0, seed = +(q.get('seed') || 0), hub = null, motion = null, keeper = null, best = +(localStorage.getItem('beachkeeper.best') || 0), ended = 0, throwNow = false, input = { hands: REST.map((h) => ({ ...h })) };

// ---------- the feel of a catch and the first minute (core/punch, core/first): the picture and the pace only, never the rules ----------
const shake = new Shake(), punch = createPunch({ seed: 7, juice: { shake: (px) => shake.add(px * 0.6), pop: (s, x, y, o) => { said = [s, 0, o.color === 'aqua', o.size]; } } });
const first = new First({ key: 'beachkeeper', idle: 3, pace: 0.6 }), two = new First({ key: 'beachkeeper.two', misses: 2, pace: 0.55 }), hand = new Hand(), ring = V.camera.position.clone();   // two: the first heavy ball teaches the second hand
/** The hand over the ring of the ball that comes next: one finger until the first catch, two for the first heavy ball. Fingers only. */
function showHow(dt) {
  V.tell = R?.mode === 'shootout' && versus && R.thrower === 0; const b = !hub && R?.mode !== 'shootout' && mode === 'play' && !count.on && hold <= 0 && S.lanes[0].balls.filter((o) => !o.touched && o.state !== 'done').sort((p, r) => arriveAt(p) - arriveAt(r))[0], heavy = b && b.kind === 'heavy'; if (!b || !(heavy ? !two.done || two.trouble : first.show) || (heavy ? fingers.down.size > 1 : 0)) { hand.show(null); return; }
  V.at(0, b.tx, b.ty, ring); const at = px(ring); hand.show({ kind: heavy ? 'two' : 'hold', at, apart: Math.min(innerWidth, innerHeight) * 0.2 }, dt);
}
/** The match's clock: slower while the first ball flies and nobody has caught one, and again for the first heavy ball. */
function pace(dt) { const fly = S.lanes[0].balls.filter((b) => !b.touched && b.state === 'fly'); first.tick(dt); two.tick(dt); return Math.min(first.slow(fly.length > 0), two.slow(fly.some((b) => b.kind === 'heavy'))); }

// ---------- fingers: a finger takes the nearer hand, two fingers take both, one finger held still brings the second hand to it (heavy balls). The hand stands a little above the finger, so you see it ----------
class Fingers {
  constructor() { this.down = new Map(); this.hands = REST.map((h) => ({ ...h })); this.still = 0; }
  at(e) { return V.toPlane(e.clientX, e.clientY - (e.pointerType === 'mouse' ? 0 : 22)); }
  press(e) { const p = this.at(e), taken = [...this.down.values()].map((f) => f.k); let k = Math.hypot(this.hands[0].x - p.x, this.hands[0].y - p.y) <= Math.hypot(this.hands[1].x - p.x, this.hands[1].y - p.y) ? 0 : 1; if (this.down.size === 0 && Math.abs(p.x) > 0.25) k = p.x < 0 ? 0 : 1; if (taken.includes(k)) k = 1 - k; if (taken.length < 2) this.down.set(e.pointerId, { k, p }); this.still = 0; const b = this.down.size === 1 && this.big(); if (b && Math.hypot(b.tx - p.x, b.ty - p.y) < 0.75) this.both = { x: p.x, y: p.y, k, t: 0.45 }; }
  /** The heavy ball that comes next: one touch near its ring brings both hands there and leaves them for a moment, so a tap can catch it too (12-30: only a finger held still could, and nothing said so). */
  big() { return S.lanes[0].balls.filter((b) => !b.touched && b.state !== 'done').sort((a, b) => arriveAt(a) - arriveAt(b)).find((b, i) => i === 0 && b.kind === 'heavy'); }
  move(e) { const f = this.down.get(e.pointerId); if (!f) return; const p = this.at(e); if (Math.hypot(p.x - f.p.x, p.y - f.p.y) > 0.03) this.still = Math.max(0, this.still - 0.15); f.p = p; }
  up(e) { this.down.delete(e.pointerId); this.still = 0; }
  read(dt) { const want = [null, null], F = hold > 0 ? [] : [...this.down.values()]; for (const f of F) want[f.k] = f.p; if (F.length === 1 && (this.still += dt) > 0.3 && S.lanes[0].balls.some((b) => b.kind === 'heavy' && !b.touched && b.state !== 'done')) { const o = 1 - F[0].k; want[o] = { x: F[0].p.x + (o ? 0.45 : -0.45), y: F[0].p.y }; }
    if (this.both) { const B = this.both, f = F.find((q) => q.k === B.k), p = f ? f.p : B; B.x = p.x; B.y = p.y; if (F.length > 1 || hold > 0 || !this.big() || (!f && (B.t -= dt) <= 0)) this.both = null; else { want[B.k] = { x: B.x + (B.k ? 0.22 : -0.22), y: B.y }; want[1 - B.k] = { x: B.x + (B.k ? -0.22 : 0.22), y: B.y }; } }
    this.hands.forEach((h, k) => { const to = want[k] || REST[k], a = 1 - Math.exp(-dt * (want[k] ? 26 : hold > 0 ? 14 : 5)); h.x += (to.x - h.x) * a; h.y += (to.y - h.y) * a; }); return { hands: this.hands }; }
}
const fingers = new Fingers(), onPause = (e) => Math.hypot(e.clientX - hud.pause.x, e.clientY - hud.pause.y) < hud.pause.r + 6;
addEventListener('pointerdown', (e) => { if (e.target.closest?.('button') || !$('cs')?.hidden) return; if (mode !== 'play') return; if (onPause(e)) { stop(); return; } if (R?.mode === 'shootout' && flickDown(e)) return; if (S.lanes[0].burning && !count.on) throwNow = true; first.touch(); two.touch(); if (!hub) fingers.press(e); });
addEventListener('pointermove', (e) => { flickMove(e); if (!hub) fingers.move(e); }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => { flickUp(e, n === 'pointercancel'); fingers.up(e); }); addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('blur', () => { fingers.down.clear(); if (!hub) stop(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); }); addEventListener('keydown', (e) => { if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'pause') resume(); else stop(); } });

// ---------- the shoot-out's thrower: put a finger on a thrower, drag towards the corner you want, let go. Only the thrower's way of aiming; two people share the picture ----------
let flick = null; const kidAt = (i) => { const k = V.spikers[i]; return k ? px(k.root.position.clone().add(new V.P.scene.position.constructor(0, 1.2 * k.look.tall, 0))) : null; };
function flickDown(e) {
  if (R.phase !== 'aim' || flick || count.on || (R.cpu && R.thrower === 1)) return false; const reach = Math.min(innerWidth, innerHeight) * (R.cpu ? 0.5 : 0.17); let sp = -1, d = reach;
  for (let i = 0; i < 3; i++) { const at = kidAt(i); if (!at) continue; const q = Math.hypot((e.clientX - at[0]) * 1.2, (e.clientY - at[1]) * 0.8); if (q < d) { d = q; sp = i; } } if (sp < 0) return !!R.cpu;
  flick = { id: e.pointerId, sp, x: e.clientX, y: e.clientY, ax: 0, ay: 0.5 }; snd.play('jump'); return true;
}
function flickMove(e) { if (flick?.id !== e.pointerId) return; const k = Math.min(innerWidth, innerHeight) * 0.2; flick.ax = Math.max(-1, Math.min(1, (e.clientX - flick.x) / k)); flick.ay = Math.max(0, Math.min(1, 0.5 - (e.clientY - flick.y) / k / 2)); }
function flickUp(e, off) { if (flick?.id !== e.pointerId) return; const f = flick; flick = null; if (!off && R?.phase === 'aim' && mode === 'play') { R.shoot(S, f.sp, f.ax, f.ay); hud.banner(null); } }

// ---------- the card with the two buttons: before a round, in a pause, after a round ----------
const camera = () => { hud.banner(null); $('menu').hidden = true; $('card').hidden = true; setup.open(); };
function stop() { if (mode !== 'play') return; mode = 'pause'; fingers.down.clear(); snd.suspend(true); hud.banner(null); hud.extra = () => hud.text('PAUSED', innerWidth / 2, innerHeight * 0.3, 44, 'white', 'center'); card('stop', 'RESUME', 'START OVER', resume, () => { snd.suspend(false); start(hub, hub?.lock); }); }
function resume() { snd.suspend(false); $('card').hidden = true; mode = 'play'; count.go(); }

// ---------- a round ----------
const setup = new CamSetup({ players: 1, source: q.get('fake') ? (window.__fakeSource = new FakeSource((now) => (window.__pose ? window.__pose(now) : []))) : undefined, fallbackLabel: 'PLAY ON TOUCH', onTouch: () => start(null), onReady: (h, lock) => start(h, lock), onCancel: () => { $('card').hidden = false; if (mode === 'card') menu.show(true); } });
function start(h, lock) {
  hub = h; setup.round(h); motion = h ? new Motion({ kinds: ['armsup'], n: 1, lock, min: MIN }) : null; keeper = h ? new Keeper(motion, 0) : null; fingers.down.clear();
  const sd = seed++ || (Math.random() * 1e6) | 0, easy = P.easy, m = classic ? 'classic' : menu.mode; $('menu').hidden = true; flick = null; if (!classic) localStorage.setItem(KEY, JSON.stringify(P));
  R = m === 'ladder' ? ladder(menu.stage, { easy, help: HARD(menu.stage) }) : m === 'storm' ? storm({ easy, seed: sd }) : m === 'today' ? Object.assign(today(menu.day, { easy, help: P.tried === menu.day ? Math.min(2, P.tries) : 0 }), { day: menu.day }) : m === 'shootout' ? shootout({ cpu: versus, easy, seed: sd }) : null;
  S = newMatch({ seed: m === 'today' ? menu.day : sd, rules: R, lanes: [{ kind: q.get('bot') ? 'bot' : 'human', skill: 0.9 }] }); V.bare(false); if (R) V.seat(R.who); V.stormy = m === 'storm' ? 1 : 0; V.sign = R ? board3d : null; V.throws.clear(); V.burnt = -1; V.quiet = false; V.wave = null; taught = false; first.start(); two.start(); acc = freeze = hold = 0; said = null; later.length = 0; ended = 0; mode = 'play'; $('card').hidden = true; fingers.hands.forEach((f, k) => Object.assign(f, REST[k])); count.go(); board.src ||= '../volley/ui/board.png';
  hud.banner(m === 'shootout' ? turn() : h ? 'HANDS TO THE RING!' : 'TOUCH THE RING!'); snd.loop('storm', m === 'storm' ? 'storm' : null); snd.unlock(); snd.loop('sea', 'sea'); snd.loop('music', 'music.match'); play('roar'); }
const turn = () => (versus ? (R.thrower === 0 ? 'YOU THROW: DRAG A THROWER!' : 'YOU KEEP!') : `P${R.thrower + 1} THROWS, P${R.keeper + 1} KEEPS`);
let versus = false; const classic = q.get('mode') === 'classic';
/** The first page: signs, board and the two ways to begin. */
function buttons() { const two = menu.mode === 'shootout'; hud.label($('touch'), two ? 'TWO PLAYERS' : matchMedia('(pointer:coarse)').matches ? 'PLAY ON TOUCH' : 'PLAY', 'gold'); hud.label($('cam'), two ? 'AGAINST THE BEACH' : 'PLAY WITH CAMERA'); }
function home() { mode = 'card'; hub = null; R = null; V.sign = null; setup.round(null); S = newMatch({ seed: 1 }); hud.banner(null); hud.extra = null; snd.loop('music', null); snd.loop('storm', null); card('menu', '', '', () => { versus = false; start(null); }, () => { if (menu.mode === 'shootout') { versus = true; start(null); } else camera(); }); $('out').hidden = true; menu.show(true); }
/** After a round of a mode: what was reached, star by star, and the way on. */
function finishMode() {
  const L = S.lanes[0], h = hub, m = R.mode; mode = 'over'; if (h) setup.result(); snd.loop('music', null); snd.loop('storm', null); play('whistle'); L.burning = null; let good, title, rows, stars = [], again = 'AGAIN';
  if (m === 'shootout') { const w = R.winner(); good = versus ? w !== 1 : true; title = w < 0 ? 'A DRAW!' : versus ? (w ? 'THE BEACH WINS' : 'YOU WIN!') : `PLAYER ${w + 1} WINS!`; if (versus && w === 0) { P.wins++; keep(); } rows = null; again = 'REMATCH'; }
  else { const o = settleRound(P, S, L); keep(); good = o.pass; stars = o.stars; if (o.glove > 0) wear(P.glove);
    if (m === 'ladder') { const s = STAGES[R.stage]; title = good ? `STAGE ${R.stage + 1} DONE!` : 'SO CLOSE!'; if (!good && L.saves < R.win / 2) title = 'TRY AGAIN!'; rows = [`CATCH ${R.win}`, `CATCH ${R.two}`, GOALS[s.goal[0]](s.goal[1])]; if (good && R.stage < 9) { again = 'NEXT STAGE'; menu.stage = R.stage + 1; } }
    else if (m === 'storm') { title = o.best ? 'NEW BEST!' : `${Math.floor(S.t)} SECONDS`; rows = STORM_STARS.map((s) => `HOLD FOR ${s} SECONDS`); }
    else { title = good ? 'WISH GRANTED!' : 'NOT TODAY... YET!'; rows = [GOALS[R.goal[0]](R.goal[1])]; }
    say = [m === 'storm' ? `YOUR BEST: ${P.storm} SECONDS` : m === 'today' ? (P.streak ? `${P.streak} ${P.streak > 1 ? 'DAYS' : 'DAY'} IN A ROW` : 'THE SAME WISH UNTIL MIDNIGHT') : `CAUGHT ${L.saves} OF ${L.thrown}`, o.glove > 0 ? `NEW GLOVES: ${GLOVES[o.glove].name}!` : (m === 'today' && !good && P.tries < 3) || (m === 'ladder' && !good && P.lost[R.stage] % 2 === 0) ? 'NEXT TIME A LITTLE SLOWER' : `BEST ROW ${L.best}`]; }
  L.balls.length = 0; play(good ? 'stinger_win' : 'stinger_lose', 0.5); if (good) { play('roar', 0.3); V.party = 2; } hud.banner(title, 'gold', true); const ro = R;
  setTimeout(() => { hud.banner(null); if (mode !== 'over') return; result(title, rows, stars, ro); stars.forEach((s, i) => s && play('star', 0.15 + i * 0.22)); card('end', again, 'ALL GAMES', () => start(h, h?.lock), home); }, 1300);
}
function result(title, rows, stars, ro) {
  const c = $('sum').firstChild, g = c.getContext('2d'); g.clearRect(0, 0, 720, 560); hud.text(title, 360, 96, Math.min(62, 560 / hud.width(title, 1)), 'aqua', 'center', g);
  if (!rows) { for (const i of [0, 1]) { const y = 220 + i * 120; hud.text(versus ? ['YOU', 'BEACH'][i] : `P${i + 1}`, 118, y, 48, 'white', 'left', g); ro.marks[i].slice(-7).forEach((v, k) => icon(g, 'dot', 310 + k * 42, y, 34, { x: v ? '#ffd23a' : '#5b4038' })); hud.text(String(ro.goals[i]), 650, y, 72, 'gold', 'right', g); } hud.text('GOLD: IN THE GOAL', 360, 470, 34, 'white', 'center', g); return; }
  const y0 = rows.length === 1 ? 240 : 180; rows.forEach((r, i) => { icon(g, stars[i] ? 'star' : 'hollow', 150, y0 + i * 78, 62); hud.text(r, 202, y0 + i * 78, Math.min(42, 440 / hud.width(r, 1)), stars[i] ? 'gold' : 'white', 'left', g); }); say.forEach((s, i) => hud.text(s, 360, 424 + i * 54, Math.min(36, 580 / hud.width(s, 1)), i ? 'aqua' : 'white', 'center', g));
}
/** What the big scoreboard on the beach shows in a mode. */
const have = (L, w) => ({ throws: L.throws, perfect: L.perfect, combo: Math.max(L.combo, done(L, w) ? w[1] : 0), heavy: L.heavySaved, golden: L.goldSaved || 0, saves: L.saves }[w[0]]);
function board3d() { const L = S.lanes[0]; if (R.mode === 'shootout') return { a: R.goals[0], b: R.goals[1], la: versus ? 'YOU' : 'P1', lb: versus ? 'BEACH' : 'P2', marks: R.marks }; if (R.mode === 'storm') return { top: 'WAVE', big: String(R.wave + 1), on: R.wave > 3 }; return { top: GOALS[R.goal[0]](R.goal[1]), big: done(L, R.goal) ? 'DONE!' : `${Math.min(have(L, R.goal), R.goal[1])} / ${R.goal[1]}`, on: done(L, R.goal) }; }
/** The signs of the mode under the planks: the wish and how far, the hearts, the shoot-out's balls. */
function signs() {
  const L = S.lanes[0]; if (!R) return { score: L.score, left: mode === 'card' ? 0 : Math.max(0, Math.ceil(LEN - S.t)), combo: L.combo, mult: L.mult };
  if (R.mode === 'shootout') { const aim = flick && R.cpu ? flick : null; return { label: versus ? 'YOU V BEACH' : 'P1 V P2', score: `${R.goals[0]}-${R.goals[1]}`, left: 99, clock: R.extra ? 'EXTRA' : `BALL ${Math.min(EACH, R.n + (R.phase === 'aim' ? 1 : 0)) || 1}`, tag: JSON.stringify(flick && [flick.sp, flick.ax, flick.ay]), more: (g, y) => { if (flick) { const at = kidAt(flick.sp); g.strokeStyle = '#ffd23a'; g.lineWidth = 5; g.beginPath(); g.arc(at[0], at[1], Math.min(innerWidth, innerHeight) * 0.11, 0, 7); g.stroke(); } if (aim) { V.at(0, aim.ax * 1.25, 0.66 + 1.04 * aim.ay, spot); const [x, yy] = px(spot); g.strokeStyle = '#5a2f08'; g.lineWidth = 9; g.beginPath(); g.arc(x, yy, 30, 0, 7); g.stroke(); g.strokeStyle = '#ffd23a'; g.lineWidth = 5; g.beginPath(); g.arc(x, yy, 30, 0, 7); g.stroke(); } } }; }
  if (R.mode === 'storm') return { label: P.storm ? 'BEST' : 'WAVE', score: P.storm ? `${P.storm} SEC` : R.wave + 1, left: Math.floor(S.t), clock: `${Math.floor(S.t / 60)}:${String(Math.floor(S.t) % 60).padStart(2, '0')}`, tag: R.hearts + '/' + R.max, more: (g, y) => { const d = R.max > 3 ? 17 : 24; hud.plank(8, y + 3, R.max * d + 14, d + 9); for (let i = 0; i < R.max; i++) icon(g, i < R.hearts ? 'heart' : 'broken', 15 + (i + 0.5) * d, y + 8 + d / 2, d - 3); } };
  const w = R.goal, ok = done(L, w), left = R.balls - R.fired + L.balls.filter((b) => !b.touched && b.state !== 'done').length, need = R.mode === 'ladder' ? (L.saves < R.win ? R.win : L.saves < R.two ? R.two : R.balls) : w[1]; const show = R.mode === 'ladder' ? L.saves : Math.min(have(L, w), w[1]);
  return { label: R.mode === 'ladder' ? 'CATCH' : 'WISH', score: `${show}/${need}`, left, clock: `${left} LEFT`, tag: [ok, L.saves >= R.win, L.saves >= R.two].join(), more: (g, y) => { const st = R.mode === 'ladder' ? [L.saves >= R.win, L.saves >= R.two, ok] : [ok]; hud.plank(8, y + 3, st.length * 23 + 12, 30); st.forEach((s, i) => icon(g, s ? 'star' : 'hollow', 25.5 + i * 23, y + 18, 19)); } };
}
function finish() {
  const L = S.lanes[0], top = L.score > best && best > 0; best = Math.max(best, L.score); localStorage.setItem('beachkeeper.best', best); mode = 'over'; if (hub) setup.result(); snd.loop('music', null); play('over'); play(L.saves >= L.misses ? 'stinger_win' : 'stinger_lose', 0.5); if (L.saves >= L.misses) { play('roar', 0.3); V.cheer = 1; }
  L.balls.length = 0; L.burning = null; hud.banner(top ? 'NEW BEST!' : 'TIME!', 'gold', true); setTimeout(() => { hud.banner(null); if (mode !== 'over') return; sum(L, top); const h = hub; card('end', 'PLAY AGAIN', h ? 'PLAY ON TOUCH' : 'PLAY WITH CAMERA', () => start(h, h?.lock), h ? () => start(null) : camera); }, 1300); }
const board = new Image();
function sum(L, top) { const g = $('sum').firstChild.getContext('2d'); g.clearRect(0, 0, 720, 560); hud.text(top ? 'NEW BEST!' : L.saves > L.misses * 3 ? 'WELL CAUGHT!' : 'ROUND OVER', 360, 100, 66, 'aqua', 'center', g); [['SCORE', L.score], ['CAUGHT', `${L.saves} OF ${L.thrown}`], ['BEST COMBO', L.best], ['YOUR BEST', best]].forEach(([a, b], i) => { hud.text(a, 95, 205 + i * 88, 46, 'white', 'left', g); hud.text(String(b), 640, 205 + i * 88, 56, 'gold', 'right', g); }); }

// ---------- what the rules report becomes sound, sand and words ----------
const SAND = [0xf6d998, 0xe8c88a, 0xfff0c0], px = (v) => onScreen(V, v), spot = V.camera.position.clone();
function tell(e) {
  const b = e.ball;
  if (e.type === 'mood') { V.feel(e.spiker, e.saved, e.mood); if (e.who === 'ray' && e.saved && e.mood > 1) play('angry', 0.25); }
  else if (e.type === 'heart') { play(e.n > 0 ? 'heart_won' : 'heart_lost', 0.12); if (e.n > 0) hud.pop('HEART BACK!', innerWidth / 2, innerHeight * 0.36, 'coral', 30, 1.1); }
  else if (e.type === 'wave') { play('thunder'); V.flash(); hud.pop(`WAVE ${e.n}`, innerWidth / 2, innerHeight * 0.34, 'aqua', 40, 1.4); }
  else if (e.type === 'swap' || e.type === 'extra') { play('whistle'); fingers.down.clear(); hud.pop(e.type === 'swap' ? 'CHANGE OVER!' : 'ONE MORE EACH!', innerWidth / 2, innerHeight * 0.36, 'gold', 38, 1.6); setTimeout(() => { if (mode === 'play' && R?.mode === 'shootout') hud.banner(turn(), 'aqua'); }, 1300); }
  else if (e.type === 'aim') { if (R.n < 1 && !(versus && e.who === 1)) hud.banner(turn(), 'aqua'); }
  else if (e.type === 'run') { play('jump', Math.max(0, b.hitAt - S.t - 0.36), true); if (b.kind === 'heavy' && !two.done && R?.mode !== 'shootout') hud.banner('BOTH HANDS!', 'coral'); }
  else if (e.type === 'hit') { play('throw_' + (b.shot || (b.kind === 'heavy' ? 'heavy' : 'plain'))); if (R?.mode === 'shootout') hud.banner(null); if (b.kind === 'heavy') hud.banner('BOTH HANDS!', 'coral'); }
  else if (e.type === 'save') { V.at(0, b.tx, b.ty, spot); V.burst(spot, [0xffe36b, 0xfff6d0, ...SAND], e.perfect ? 22 : 12, e.perfect ? 3.2 : 2.2, 0.05); const L = S.lanes[0]; first.win(); if (b.kind === 'heavy') two.win(); freeze = punch({ x: 0, y: 0, power: b.kind === 'heavy' ? 0.9 : e.perfect ? 0.75 : 0.45, text: R ? (R.mode === 'shootout' ? 'SAVED!' : b.kind === 'golden' ? 'GOLDEN!' : e.perfect ? 'PERFECT!' : ['GOT IT!', 'NICE!', 'CAUGHT!', 'YOURS!'][b.id & 3]) : e.perfect ? `PERFECT +${b.points}` : `+${b.points}`, color: e.perfect ? 'aqua' : 'gold' }).stop; play(b.kind === 'heavy' ? 'bigglove' : 'glove'); play(e.perfect ? 'perfect' : 'save', 0.05); kick = 1; V.cheer = 1; if (L.combo % 3 === 0) play('roar', 0.1); hud.banner(null); }
  else if (e.type === 'miss') { V.at(0, b.tx, 0, spot); spot.y = 0.05; spot.z += 0.4; V.burst(spot, SAND, 18, 2.4, 0.07); play('miss'); first.miss(); if (R?.mode === 'shootout') { hud.pop('GOAL!', innerWidth / 2, innerHeight * 0.4, 'gold', 46, 1.1); play('roar', 0.1); V.cheer = 1; calm = S.t; } if (b.kind === 'heavy') { two.miss(); hud.banner(null); } punch({ x: 0, y: 0, power: 0.2 }); if (S.t - calm > 2) { play('ohh', 0.1); calm = S.t; } V.cheer = 0.2; }
  else if (e.type === 'burn') { play('stinger_riser'); hud.banner(hub ? 'ARMS UP!' : 'TAP TO THROW!', 'coral', false, () => { const [x, y, r] = held(); return [x, y + r * 1.05]; }); }
  else if (e.type === 'drop') { hud.banner(null); play('toss'); }
  else if (e.type === 'throw') { hud.banner(null); play('super'); play('crush', 0.22); punch({ x: 0, y: 0, power: 1 }); kick = 1.6; hold = HOLD; bonus = e.bonus; lead(); }
}
// the fall into the sea: the match itself stands still for HOLD seconds (no ball, no clock), only your hands and the view go on; so it costs nobody a catch
const HOLD = 2.0, held = () => { const p = V.heldAt.clone(), [x, y] = px(p), d = p.distanceTo(V.camera.position); return [x, y, V.heldR / d * innerHeight / 2 / Math.tan(V.camera.fov * Math.PI / 360)]; };
V.onSplash = (i, top) => { play('dive'); play('roar', 0.05); const [x, y] = px(top); hud.pop(R ? 'SPLASH!' : `SPLASH +${bonus}`, x, y, 'coral', 32, 1.1); kick = 1; }; let kick = 0, hold = 0, back = 0, taught = false; const drop = REST.map((h) => ({ ...h })); let bonus = 15, said = null;
// a ball that was already close when you threw gets its way anew, so that your hands have LEAD seconds after the fall; never less time than the rules gave, only more
const LEAD = 1.15;
function lead() { const L = S.lanes[0], live = L.balls.filter((b) => !b.touched && b.state !== 'done'); if (!live.length) return; const d = LEAD - Math.min(...live.map(arriveAt)) + S.t; if (d <= 0) return; for (const b of live) { b.hitAt += d; b.runAt += d; b.showAt += d; } L.nextAt += d; L.lastArrive += d; for (const s of later) if (s[2]) s[0] += d; }
function frame(now) {
  const raw = (now - last) / 1000; if (mode === 'play') fit.pace(raw);
  const dt = Math.min(0.05, raw || 0.016); last = now; clock += dt; const run = mode === 'play' || mode === 'over'; let shown = 0;
  if (run) for (let i = later.length - 1; i >= 0; i--) if (!(later[i][2] && (hold > 0 || freeze > 0)) && (later[i][0] -= dt) <= 0) snd.play(later.splice(i, 1)[0][1]);
  if (mode === 'play') {
    if (hub) { const r = keeper.read(motion.read(hub, now), now); input = r; if (r.throw) throwNow = true; } else input = fingers.read(dt);
    if (hub && (hold > 0 || back > 0)) { back = hold > 0 ? 0.3 : back - dt; const k = 1 - Math.exp(-dt * (hold > 0 ? 14 : 18)); drop.forEach((d, i) => { const to = hold > 0 ? REST[i] : input.hands[i]; d.x += (to.x - d.x) * k; d.y += (to.y - d.y) * k; }); input = { ...input, hands: drop }; } else input.hands.forEach((h, i) => Object.assign(drop[i], { x: h.x, y: h.y }));   // after a throw the arms go down at once
    if (count.on) { count.tick(dt); if (S.lanes[0].kind !== 'bot') S.lanes[0].hands.forEach((h, k) => { h.x = input.hands[k].x; h.y = input.hands[k].y; }); } else {
    V.quiet = hold > 0; if (hold > 0) hold -= dt; else if (freeze > 0) freeze -= dt; else { acc += dt * pace(dt); while (acc >= DT) { acc -= DT; shown += DT; step(S, [{ hands: input.hands, throw: throwNow }]); throwNow = false; for (const e of S.events) tell(e); S.events.length = 0; } }
    }
    if (S.lanes[0].thrown >= 3 && !taught) { taught = true; hud.banner(null); }
    if (R) { if (S.over) finishMode(); } else if (S.t >= LEN && !S.lanes[0].balls.some((b) => b.state === 'fly' && !b.touched) || S.t > LEN + 2.5) finish();
  }
  if (mode === 'card' || mode === 'over') { S.t += dt; fingers.down.clear(); const r = fingers.read(dt).hands; S.lanes[0].hands.forEach((h, k) => { h.x = r[k].x; h.y = r[k].y; }); }   // before and after a round the beach lives on
  if ((freeze > 0 || hold > 0) && mode === 'play' && S.lanes[0].kind !== 'bot') S.lanes[0].hands.forEach((h, k) => { h.x = input.hands[k].x; h.y = input.hands[k].y; });
  kick = Math.max(0, kick - dt * 5); const cam = V.camera, z = 1 + 0.03 * kick; if (cam.zoom !== z) { cam.zoom = z; cam.updateProjectionMatrix(); }
  place(V, S, mode === 'pause' ? 0 : dt); showHow(dt); shake.draw(cam, V.W, V.H, dt, () => V.frame(clock, mode === 'pause' ? 0 : dt));
  if (said) { const [bx, y, r] = held(), por = innerHeight > innerWidth, up = Math.max(innerHeight * (por ? 0.235 : 0.17), y - r * 3), clear = innerWidth * 0.2; let x = bx; if (!por && up < innerHeight * 0.32 && Math.abs(x - innerWidth / 2) < clear) x = innerWidth / 2 + (x < innerWidth / 2 ? -clear : clear);   // never over the big scoreboard
    hud.pop(said[0], x, up, said[2] ? 'aqua' : 'gold', said[3]); said = null; }   // a ball's height above the ball
  hud.off = mode === 'card' && !classic; hud.draw(signs()); requestAnimationFrame(frame);
}
place(V, S, 0.016); if (classic) { hud.banner('BEACH KEEPER', 'gold', true); card('', 'PLAY ON TOUCH', 'PLAY WITH CAMERA', () => start(null), camera); } else home(); requestAnimationFrame(frame); $('touch').disabled = false;
window.__bk = { P, menu, home, fingers, get R() { return R; }, get flick() { return flick; }, first, two, V, hud, setup, get S() { return S; }, get mode() { return mode; }, get input() { return input; }, snd, arriveAt };
