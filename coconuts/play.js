// Coconuts: the page. Ladder, one minute, two players, today's wish (modes.js; ?mode=classic&len= is the old minute, for tests) by the rules (rules.js) with fingers, mouse or the camera. The rules decide, view.js draws, this file only joins them: input, sounds, words.
import { createView, place } from './view.js';
import { createHud } from '../beachkeeper/hud.js';
import { makeCard, makeCount, makeFit, onScreen } from '../beachkeeper/page.js';
import { Round, FIELD, ROUND_S, bestLine, BIG_HITS } from './rules.js';
import { createMenu, icon } from './menu.js';
import { STAGES, GOALS, WATERS, ladder, minute, today, duel, begin, lead, have, load, settle, helpFor } from './modes.js';
import { Plane } from '../core/motion/plane.js';
import { Motion } from '../core/motion/motion.js';
import { CamSetup, FakeSource } from '../gameui/camsetup.js';
import { Sound } from '../audio/sound.js';
import { createPunch } from '../core/punch/punch.js';
import { Shake } from '../core/punch/shake.js';
import { First, Hand } from '../core/first/first.js';

const q = new URLSearchParams(location.search), LEN = Math.max(5, Math.min(ROUND_S, +(q.get('len') || ROUND_S))), $ = (id) => document.getElementById(id);
await document.fonts.load("700 40px 'Chakra Petch'");
const V = await createView($('c'), innerWidth, innerHeight), hud = await createHud($('hud'));
// two boxes of recorded sounds: this game's own, and sea, crowd, music and signs from Saltwater Slam
const own = new Sound(new URL('./sfx/', import.meta.url), { reverb: 0, output: 0.8, voiceLimit: 14 }), base = new Sound(new URL('../volley/sfx/', import.meta.url), { reverb: 0, output: 0.67 });
const OWN = new Set(['swish', 'dull', 'nut', 'crate', 'knock', 'pop', 'coin', 'sting', 'breaker', 'melon', 'smash', 'burst', 'ice', 'gold', 'whale', 'star', 'thunder', 'storm']), later = [], play = (n, wait = 0) => { if (wait) later.push([wait, n]); else (OWN.has(n) ? own : base).play(n); };
const snd = { unlock() { own.unlock(); base.unlock(); }, suspend(on) { own.suspend(on); base.suspend(on); } };
const fit = makeFit(V, hud), count = makeCount(hud, q.has('nocount')), card = makeCard(hud, snd, play);

// ---------- what is kept, the first page, the pictures of the things ----------
const KEY = 'coconuts.save', isNew = !localStorage.getItem(KEY), P = load(localStorage.getItem(KEY)), classic = q.get('mode') === 'classic'; if (isNew) { P.easy = true; P.best[0] = +(localStorage.getItem('coconuts.best') || 0); P.best[1] = +(localStorage.getItem('coconuts.best.up') || 0); }   // a first visit starts on EASY; the best scores from before the stages stay
const keep = () => localStorage.setItem(KEY, JSON.stringify(P)), pics = {}, wear = (i) => V.water(WATERS[i].c); wear(P.water);
const menu = createMenu({ hud, P, keep, play: (n) => { snd.unlock(); play(n); }, pic: (w) => (pics[w] ||= V.portrait(w)), onWater: wear, onLook: (l) => { V.light = l; }, onPick: () => buttons() });
let M = null, slow = 0;   // M: the mode being played (null = the old minute); slow: seconds of slow clock after a fine line

let R = new Round({ seed: 1 }), mode = 'card', last = 0, clock = 0, seed = +(q.get('seed') || 0), hub = null, motion = null, plane = null, shot = -1, best = 0, kick = 0, taught = false, long = 0, heard = new WeakSet();

// ---------- the feel of a hit and the first minute (core/punch, core/first): the picture and the pace only, never the rules ----------
const shake = new Shake(), punch = createPunch({ seed: 7, juice: { shake: (px) => shake.add(px * 0.55), pop: (s, x, y, o) => hud.pop(s, x, y, o.color, o.size, 0.7) } });
const first = new First({ key: 'coconuts', idle: 3, wins: 2 }), hand = new Hand(), tip = V.lastCut.clone();   // a success is a line of two or more
/** One hit: the things stand still, the picture shakes, the phone buzzes; text: a number near the last thing that was cut. */
function hit(power, text, color = 'gold') { let at = {}; if (text) { const [x, y] = onScreen(V, V.lastCut), m = Math.min(innerWidth, innerHeight); at = { x: x + (x > innerWidth * 0.8 ? -1 : 1) * m * 0.24, y: y - m * 0.09 }; } V.hold = Math.max(V.hold, punch({ ...at, power, text, color }).stop); }

// A new player's first shapes stand on one steep line over the middle of the sand, where a stroke from below goes by itself, and their finger is led a little sideways onto it. Until one line of three has worked, then never again
let novice = false;
const learning = () => novice && !hub && long < 3;
function layOut(S) {
  const n = S.pts.length, Q = R.things.filter((q) => q.S === S && q.on); if (n < 3 || S.giant || S.line.length < 3 || Q.length !== n) return;
  const [x0, dx, y0, dy] = R.tall ? [-0.08, 0.1, 0.5, n > 3 ? 0.3 : 0.4] : [-0.14, n > 3 ? 0.22 : 0.2, 0.42, n > 3 ? 0.31 : 0.37]; S.pts = Q.map((q, i) => [S.side * (x0 + dx * i), y0 + dy * i]); S.line = bestLine(S.pts); Q.forEach((q, i) => ([q.x, q.y] = S.pts[i])); }
function led([x, y]) {
  const S = learning() && R.shapes.find((o) => o.pts.length > 2 && !o.giant && R.t > o.top - 0.2 && R.t < o.top + o.hang + 0.2); if (!S) return [x, y]; const L = S.pts, a = L[0], b = L.at(-1); if (y < a[1] - 0.25 || y > b[1] + 0.3) return [x, y];
  const to = a[0] + (b[0] - a[0]) * Math.max(0, Math.min(1, (y - a[1]) / (b[1] - a[1]))); const most = R.tall ? 0.3 : 0.45; return [x + Math.max(-most, Math.min(most, to - x)), y]; }

// ---------- fingers: a finger is one hand as long as it is down; lifting it is a rest ----------
const down = new Map(), at = (e) => V.toField(e.clientX, e.clientY - (e.pointerType === 'mouse' ? 0 : 12)), onPause = (e) => Math.hypot(e.clientX - hud.pause.x, e.clientY - hud.pause.y) < hud.pause.r + 6;
const letGo = (id) => { const f = down.get(id); if (f) { R.lift(0, f.k); down.delete(id); } };
addEventListener('pointerdown', (e) => { if (e.target.closest?.('button') || !$('cs')?.hidden || mode !== 'play') return; if (onPause(e)) { stop(); return; } if (hub) return; first.touch(); if (!first.done) for (const B of R.blades[0]) B.need = 0;   /* a new player: every stroke is sharp until two lines have worked; after that the rest between strokes counts as always */
  const p = at(e), used = [...down.values()].map((f) => f.k), k = [p[0] < 0 ? 0 : 1, p[0] < 0 ? 1 : 0].find((h) => !used.includes(h)); hand.show(null); if (k != null) down.set(e.pointerId, { k, p, p0: p, t: R.t }); });
addEventListener('pointermove', (e) => { const f = down.get(e.pointerId); if (f) f.p = at(e); }); // a finger that only taps a thing knocks it, for a point, like a stroke that is too slow
addEventListener('pointerup', (e) => { const f = down.get(e.pointerId); if (f && mode === 'play' && R.t - f.t < 0.3 && Math.hypot(f.p[0] - f.p0[0], f.p[1] - f.p0[1]) < 0.08) R.poke(0, V.toField(e.clientX, e.clientY)); }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => letGo(e.pointerId)); addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('blur', () => { if (!hub) stop(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); }); addEventListener('keydown', (e) => { if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'pause') resume(); else stop(); } });
const drop = () => { for (const id of [...down.keys()]) letGo(id); };

// ---------- pause, round, end ----------
const camera = () => { hud.banner(null); $('menu').hidden = true; $('card').hidden = true; setup.open(); };
function stop() { if (mode !== 'play') return; mode = 'pause'; drop(); V.touch = false; snd.suspend(true); hud.banner(null); hud.extra = () => hud.text('PAUSED', innerWidth / 2, innerHeight * 0.3, 44, 'white', 'center'); card('stop', 'RESUME', 'START OVER', resume, () => { snd.suspend(false); start(hub, hub?.lock); }); }
function resume() { snd.suspend(false); $('card').hidden = true; mode = 'play'; count.go(); }
const setup = new CamSetup({ players: 1, source: q.get('fake') ? (window.__fakeSource = new FakeSource((now) => (window.__pose ? window.__pose(now) : []))) : undefined, fallbackLabel: 'PLAY ON TOUCH', onTouch: () => start(null), onReady: (h, lock) => start(h, lock), onCancel: () => { $('card').hidden = false; if (mode === 'card' && !classic) menu.show(true); } });
function start(h, lock, second = null) {
  const m = menu.mode, sd = seed++ || (Math.random() * 1e6) | 0, easy = P.easy; $('menu').hidden = true; slow = 0; if (!classic) keep();
  M = classic ? null : second || (m === 'ladder' ? ladder(menu.stage, { easy, help: helpFor(P, m, menu.stage) }) : m === 'today' ? today(menu.day, { easy, help: helpFor(P, m, menu.day) }) : m === 'duel' ? duel({ easy, seed: sd }) : minute({ easy }));
  hub = h; setup.round(h); motion = h ? new Motion({ kinds: ['slash'], n: 1, lock }) : null; plane = h ? new Plane(FIELD) : null; shot = -1; down.clear(); later.length = 0; novice = !first.known; R = M ? begin(M, { seed: sd, tall: V.por }) : new Round({ seed: sd, tall: V.por }); V.light = M?.light || 'day'; goals = []; V.missed = null; V.strokes = []; V.halves.length = V.drop.length = 0; V.hold = 0; taught = false; long = 0; first.start(); told = -9;
  mode = 'play'; $('card').hidden = true; count.go(); board.src ||= '../volley/ui/board.png'; hud.banner(M?.mode === 'duel' ? `PLAYER ${M.turn + 1}!` : M?.mode === 'ladder' && M.stage ? SAY_NEW[STAGES[M.stage].new] || 'FOLLOW THE DROPS!' : 'FOLLOW THE DROPS!', 'gold'); snd.unlock(); own.loop('storm', V.light === 'storm' ? 'storm' : null); base.loop('sea', 'sea'); base.loop('music', 'music.match'); play('roar'); }
const board = new Image(); let goals = [];
const SAY_NEW = { crate: 'CUT A CRATE, TOUCH THE COIN!', puff: 'POP THE FISH AS IT RISES!', mine: 'GO ROUND THE JELLYFISH!', melon: 'A MELON COUNTS AS TWO!', whale: 'WATCH FOR THE WHALE!', chest: 'CUT THE CHEST THREE WAYS!', ice: 'ICE STOPS THE CLOCK!', big: 'HIT THE BIG MELON!', star: 'GOLD PAYS DOUBLE!' };
/** The first page: signs, board and the two ways to begin. */
function buttons() { const two = menu.mode === 'duel'; hud.label($('touch'), matchMedia('(pointer:coarse)').matches ? 'PLAY ON TOUCH' : 'PLAY', 'gold'); hud.label($('cam'), two ? 'WITH THE CAMERA' : 'PLAY WITH CAMERA'); }
function home() { mode = 'card'; hub = null; M = null; V.missed = null; V.strokes = []; V.touch = false; setup.round(null); R = new Round({ seed: 1, order: [] }); hud.banner(null); hud.extra = null; base.loop('music', null); own.loop('storm', null); card('menu', '', '', () => start(null), camera); $('out').hidden = true; menu.show(true); }
/** After a round of a mode: what was reached, star by star, and the way on. */
function finishMode() {
  const h = hub, m = M.mode, T = M.T, s = R.score[0], ro = M; mode = 'over'; drop(); V.touch = false; R.things.length = R.shapes.length = 0; R.whale = null; R.ink[0] = -9; if (h) setup.result(); base.loop('music', null); own.loop('storm', null); play('over'); let title, rows = null, stars = [], say = [], again = 'AGAIN', next = () => start(h, h?.lock), good = true;
  if (m === 'duel') { M.points[M.turn] = s; if (M.turn === 0) { title = `${s} POINTS!`; again = 'PLAYER 2: READY'; next = () => { ro.turn = 1; start(h, h?.lock, ro); }; } else { const [a, b] = M.points; title = a === b ? 'A DRAW!' : `PLAYER ${a > b ? 1 : 2} WINS!`; again = 'REMATCH'; } }
  else { const o = settle(P, M, R); keep(); good = o.pass; stars = o.stars; if (o.water > 0) wear(P.water);
    if (m === 'ladder') { const g = STAGES[M.stage].goal; title = good ? `STAGE ${M.stage + 1} DONE!` : T.cut < M.win / 2 ? 'TRY AGAIN!' : 'SO CLOSE!'; rows = [`CUT ${M.win}`, `CUT ${M.two}`, GOALS[g[0]](g[1])]; if (good && M.stage < 9) { again = 'NEXT STAGE'; menu.stage = M.stage + 1; } say = [`CUT ${T.cut} OF ${M.of}.${T.best ? ` LONGEST LINE X${T.best}` : ''}`]; }
    else if (m === 'today') { title = good ? 'WISH GRANTED!' : 'NOT TODAY... YET!'; rows = [GOALS[M.goal[0]](M.goal[1])]; say = [P.streak ? `${P.streak} ${P.streak > 1 ? 'DAYS' : 'DAY'} IN A ROW` : 'THE SAME WISH UNTIL MIDNIGHT']; }
    else { title = o.best ? 'NEW BEST!' : T.best > 3 ? 'CLEAN CUT!' : 'TIME!'; }
    if (o.water > 0) say.push(`NEW WATER: ${WATERS[o.water].name}!`); else if (!good) say.push('NEXT TIME A LITTLE EASIER'); }
  play(good ? 'stinger_win' : 'stinger_lose', 0.5); if (good) { play('roar', 0.3); V.cheer = 1.5; } hud.banner(title, 'gold', true);
  setTimeout(() => { hud.banner(null); if (mode !== 'over') return; result(title, rows, stars, say, ro, s); stars.forEach((v, i) => v && play('star', 0.15 + i * 0.22)); card('end', again, 'ALL GAMES', next, home); $('card').classList.add('mid'); }, 1300);
}
function result(title, rows, stars, say, m, s) {
  const g = $('sum').firstChild.getContext('2d'), line = (a, b, i) => { hud.text(a, 95, 230 + i * 105, 48, 'white', 'left', g); hud.text(String(b), 632, 230 + i * 105, 62, 'gold', 'right', g); }; g.clearRect(0, 0, 720, 560); hud.text(title, 360, 100, Math.min(62, 560 / hud.width(title, 1)), 'aqua', 'center', g);
  if (m.mode === 'duel') { line('PLAYER 1', m.points[0], 0); line('PLAYER 2', m.turn ? m.points[1] : '?', 1); hud.text(m.turn ? 'SAME COCONUTS FOR BOTH' : 'GIVE THE PHONE TO PLAYER 2', 360, 450, 39, 'white', 'center', g); return; }
  if (!rows) { line('SCORE', s, 0); line('LONGEST LINE', m.T.best ? 'X' + m.T.best : '-', 1); line('YOUR BEST', P.best[(P.easy ? 2 : 0) + (R.tall ? 1 : 0)], 2); return; }
  const y0 = rows.length === 1 ? 240 : 180; rows.forEach((r, i) => { icon(g, stars[i] ? 'star' : 'hollow', 150, y0 + i * 78, 62); hud.text(r, 202, y0 + i * 78, Math.min(42, 460 / hud.width(r, 1)), stars[i] ? 'gold' : 'white', 'left', g); }); say.forEach((t, i) => hud.text(t, 360, 424 + i * 54, Math.min(39, 600 / hud.width(t, 1)), i ? 'aqua' : 'white', 'center', g));
}
/** The planks of a mode: how many are cut, how many the next star wants, the clock; under them the stars or the hits on the big melon. */
function signs() {
  const left = Math.max(0, Math.ceil(R.len - R.t)), big = R.things.find((o) => o.type === 'big' && !o.gone && R.t > o.S.top - 0.5), hits = big ? big.hits.length : -1, bar = (g, y) => { if (hits < 0) return; const w = 178, x = innerWidth / 2 - w / 2, yy = y + (innerHeight > innerWidth ? 14 : -36); hud.plank(x, yy, w, 34); for (let i = 0; i < BIG_HITS; i++) { g.fillStyle = i < hits ? '#ff4a3a' : '#5b4038'; g.fillRect(x + 21 + i * 17.4, yy + 10, 14, 14); } };
  if (!M || M.mode === 'minute' || M.mode === 'duel') return { label: M?.mode === 'duel' ? `P${M.turn + 1}` : 'SCORE', score: R.score[0], left: mode === 'card' ? LEN : M ? left : Math.max(0, Math.ceil(LEN - R.t)), tag: String(hits), more: M ? bar : null };
  const T = M.T, st = M.stars(), [a, b] = have(T, M.goal), L = M.mode === 'ladder', need = T.cut < M.win ? M.win : T.cut < M.two ? M.two : M.of;
  return { label: L ? 'CUT' : 'WISH', score: L ? `${T.cut}/${need}` : `${a}/${b}`, left, tag: st.join() + a + hits, more: (g, y) => { hud.plank(8, y + 3, st.length * 23 + 12, 30); st.forEach((s, i) => icon(g, s ? 'star' : 'hollow', 25.5 + i * 23, y + 18, 19)); bar(g, y); } };
}
/** Says a star aloud the moment it is won. */
function won() { const now = M?.goal ? M.stars() : []; now.forEach((s, i) => { if (s && !goals[i]) { goals[i] = true; play('star'); hud.pop(i === 2 || M.mode === 'today' ? 'GOAL!' : i ? 'SECOND STAR!' : 'STAR!', innerWidth / 2, innerHeight * 0.3, 'gold', 40, 1.2); } }); }
function finish() {
  const s = R.score[0], key = 'coconuts.best' + (R.tall ? '.up' : ''); best = +(localStorage.getItem(key) || 0);   // upright and sideways are scored differently, so each keeps its own best
  const top = s > best && best > 0; best = Math.max(best, s); localStorage.setItem(key, best); mode = 'over'; drop(); R.things.length = R.shapes.length = 0; R.ink[0] = -9; if (hub) setup.result(); base.loop('music', null); play('over'); play('stinger_win', 0.5); play('roar', 0.3); V.cheer = 1.5; hud.banner(top ? 'NEW BEST!' : 'TIME!', 'gold', true);
  setTimeout(() => { hud.banner(null); if (mode !== 'over') return; V.missed = R.missed[0] && { S: R.missed[0].S, line: R.missed[0].line }; hud.extra = () => { const por = innerHeight > innerWidth, x = innerWidth * (por ? 0.5 : 0.26), y = innerHeight * (por ? 0.1 : 0.24); hud.text(V.missed ? 'YOUR BEST MISSED LINE' : 'NOT ONE LINE MISSED!', x, y, por ? 24 : 26, 'white', 'center'); };
    const g = $('sum').firstChild.getContext('2d'); g.clearRect(0, 0, 720, 560); hud.text(top ? 'NEW BEST!' : long > 3 ? 'CLEAN CUT!' : 'ROUND OVER', 360, 105, 66, 'aqua', 'center', g); [['SCORE', s], ['LONGEST LINE', long ? 'X' + long : '-'], ['YOUR BEST', best]].forEach(([a, b], i) => { hud.text(a, 95, 230 + i * 105, 48, 'white', 'left', g); hud.text(String(b), 632, 230 + i * 105, 62, 'gold', 'right', g); });
    const h = hub; card('end', 'PLAY AGAIN', h ? 'PLAY ON TOUCH' : 'PLAY WITH CAMERA', () => start(h, h?.lock), h ? () => start(null) : camera); }, 1300); }

// ---------- what the rules report becomes sound and words ----------
const flash = $('flash'), sting = (q) => { V.slimeSide = R.place(q, R.t * 1000)[0] < 0 ? -1 : 1; flash.style.transition = 'none'; flash.style.opacity = 0.85; requestAnimationFrame(() => requestAnimationFrame(() => { flash.style.transition = 'opacity .28s'; flash.style.opacity = 0; })); play('sting'); play('ohh', 0.1); kick = 1.4; hit(0.9); };
function tell(e) {
  if (e.type === 'cut') { const t = e.q.type; play(t === 'melon' || t === 'ice' ? t : t === 'star' ? 'gold' : t === 'crate' || t === 'chest' || t === 'gold' ? 'crate' : t === 'puff' || (t === 'nut' && e.q.id % 6 === 4) ? 'pop' : 'nut'); kick = Math.max(kick, 0.6); if (t === 'ice') hud.pop('SLOW...', innerWidth / 2, innerHeight * (V.por ? 0.19 : 0.17), 'aqua', 36, 1.2); hit(t === 'chest' || t === 'gold' || t === 'star' || t === 'melon' ? 0.7 : t === 'crate' ? 0.5 : 0.35); }
  else if (e.type === 'push') { play('knock'); const [x, y] = onScreen(V, V.at(...R.place(e.q, R.t * 1000), tip)); punch({ x, y: y - 22, power: 0.12, text: e.p ? '+' + e.p : null, color: 'white' }); }
  else if (e.type === 'stroke') { long = Math.max(long, e.n); if (e.n > 0) hit(e.all ? 1 : Math.min(0.8, 0.1 + 0.2 * e.n), (e.n > 1 ? 'X' + e.n + ' ' : '') + '+' + e.p, e.all ? 'aqua' : 'gold'); if (e.n > 2) slow = e.all ? 0.4 : 0.25; if (e.star) play('coin', 0.06); if (e.n > 1) { first.win(); window.__co.popped = [R, R.t, e.n]; taught = true; } if (e.all) { play('perfect'); play('roar', 0.08); kick = 1.4; } else if (e.n > 2) play('point', 0.05); }
  else if (e.type === 'coin') play('coin'); else if (e.type === 'chest') { play('crate'); play('coin', 0.08); play('coin', 0.2); play('roar', 0.1); kick = 1.2; hit(1, '+6'); }
  else if (e.type === 'smash') { play('smash'); kick = Math.max(kick, 0.8); hit(0.45, e.n < BIG_HITS ? '+2' : null, 'coral'); } else if (e.type === 'burst') { play('burst'); play('roar', 0.1); slow = 0.5; kick = 1.6; first.win(); hit(1, 'BURST! +15', 'aqua'); } else if (e.type === 'whale') { play('whale'); play('breaker'); hud.pop('A WHALE!', innerWidth / 2, innerHeight * 0.3, 'aqua', 40, 1.5); }
  else if (e.type === 'mine') sting(e.q); else if (e.type === 'prick') { play('sting'); kick = 1; }
  else if (e.type === 'wave') play('breaker'); else if (e.type === 'shape') { if (e.S.giant) { play('breaker'); play('stinger_riser'); hud.banner('THE BIG ONE!', 'coral', true); setTimeout(() => { if (mode === 'play') hud.banner(null); }, 1100); } }
}
// until the first good stroke, and while no finger is down, a finger runs along the drops, so a child sees what to do without reading. It runs beside the line, never over the things. It only moves a picture: nothing is cut or scored
let told = -9;
const SAY = { dull: ['WAIT, THEN SWIPE!', 'HOLD STILL, THEN STRIKE!'], line: ['SWIPE ALONG THE DROPS!', 'STRIKE ALONG THE DROPS!'] };   // what keeps going wrong, in three words (first.why)
function showHow() {
  const S = (!taught || first.trouble) && !down.size && R.shapes.find((o) => (o.pts.length > 1 || o.kind === 'chest') && R.t > o.top - 0.35 && R.t < o.top + o.hang + 0.1); if (!S) { hand.show(null); return; }
  const L = S.line, u = Math.min(1, Math.max(0, (R.t - S.top + 0.2) / 0.9)), e = u * u * (3 - 2 * u) * (L.length - 1), i = Math.min(L.length - 2, Math.floor(e)), f = e - i, px = (p) => { const [x, y] = onScreen(V, V.at(p[0], p[1], tip)); return [x, y]; }, a = px(L[i]), b = px(L[i + 1]);
  let nx = a[1] - b[1], ny = b[0] - a[0]; const len = Math.hypot(nx, ny) || 1, far = Math.min(innerWidth, innerHeight) * 0.12 / len, way = (Math.abs(ny) > Math.abs(nx) ? ny : nx) < 0 ? -far : far;   // below a flat line, right of a steep one: there the finger hides nothing
  hand.show({ kind: 'drag', at: [a[0] + (b[0] - a[0]) * f + nx * way, a[1] + (b[1] - a[1]) * f + ny * way] }, 1 / 60);
}
function frame(now) {
  const raw = (now - last) / 1000, dt = Math.min(0.05, raw || 0.016); last = now; if (mode === 'play') fit.pace(raw); let events = []; const halt = window.__co.still;   // tests: hold the picture
  if (mode === 'play' || mode === 'over') for (let i = later.length - 1; i >= 0; i--) if ((later[i][0] -= dt) <= 0) play(later.splice(i, 1)[0][1]);
  if (mode === 'play' && !halt) {
    if (hub) { motion.read(hub, now); if (hub.frames !== shot) { shot = hub.frames; plane.raw(motion, 0, now).forEach((h, k) => (count.on ? R.at[0][k] = h : R.hand(0, k, h))); } }
    else for (const f of down.values()) count.on ? R.at[0][f.k] = f.p : (R.hand(0, f.k, M?.lead && !learning() ? lead(R, f.p, M.lead) : led(f.p)), R.at[0][f.k] = f.p); V.touch = !hub;
    if (!hub && !count.on) showHow();
    if (count.on) count.tick(dt); else {
      first.tick(dt); R.tall = V.por; slow = Math.max(0, slow - dt); events = R.update(dt * (slow > 0 ? 0.35 : 1) * (M ? M.pace * R.pace : 1) * first.slow(R.shapes.some((o) => R.t > o.top - 0.3 && R.t < o.top + o.hang))); if (M) { M.see(events); won(); } if (learning()) for (const e of events) if (e.type === 'shape' && !R.wave) layOut(e.S); for (const B of R.blades[0]) if (B.s && B.s.len > 0.25 && !heard.has(B.s)) { heard.add(B.s); play(B.s.sharp ? 'swish' : 'dull'); if (!B.s.sharp && !R.shapes.some((o) => o.kind === 'big')) first.miss('dull'); }
      for (const o of R.shapes) if (o.pts.length > 1 && o.best < 2 && R.t > o.top + o.hang + 0.7 && !heard.has(o)) { heard.add(o); first.miss('line'); }
      if (first.why && R.t - told > 9 && !R.giant && !R.shapes.some((o) => o.kind === 'big')) { told = R.t; const w = SAY[first.why][hub ? 1 : 0]; hud.banner(w, 'gold'); setTimeout(() => { if (mode === 'play' && !R.giant) hud.banner(null); }, 2200); }
    }
    if (!taught && R.t > 7 && long > 0) taught = true; if (taught && hud.said !== R) { hud.said = R; hud.banner(null); }
  }
  kick = Math.max(0, kick - dt * 5); const z = 1 + 0.025 * kick, cam = V.camera; if (cam.zoom !== z) { cam.zoom = z; cam.updateProjectionMatrix(); }
  const step = mode === 'pause' || halt ? 0 : dt; clock += V.hold > 0 ? 0 : step; if (mode === 'pause') V.hold = Math.max(V.hold, 0); place(V, R, events, step); events.forEach(tell); if (mode !== 'play') hand.show(null); shake.draw(cam, V.W, V.H, step, () => V.frame(clock, step));
  hud.off = mode === 'card' && !classic; hud.draw(signs()); if (mode === 'play' && (R.over || !M && R.t >= LEN)) { if (M) finishMode(); else finish(); } requestAnimationFrame(frame);
}
// the first picture of the old minute shows the whole game: a shape and the one line through it
if (classic) { const pts = V.por ? [[-0.95, 0.7], [-0.62, 1.12], [0, 1.3], [0.62, 1.12], [0.95, 0.7]] : [[-0.92, 0.8], [-0.46, 1.1], [0, 1.2], [0.46, 1.1], [0.92, 0.8]]; V.missed = { S: { pts }, line: V.por ? [[-1.1, 0.5], ...pts, [1.1, 0.5]] : [[-1.2, 0.6], ...pts, [1.2, 0.6]], mid: true }; }
if (!classic) home(); place(V, R, [], 0.016); V.weather(0.016, true); if (classic) { hud.banner('COCONUTS', 'gold', false, () => [innerWidth / 2, innerHeight * (innerHeight > innerWidth ? 0.15 : 0.17)]); card('', matchMedia('(pointer:coarse)').matches ? 'PLAY ON TOUCH' : 'PLAY', 'PLAY WITH CAMERA', () => start(null), camera); } $('touch').disabled = false;
window.__co = { P, menu, home, get M() { return M; }, first, V, hud, setup, own, base, get R() { return R; }, get mode() { return mode; }, get long() { return long; }, get counting() { return count.on; }, still: false };
requestAnimationFrame(frame);
