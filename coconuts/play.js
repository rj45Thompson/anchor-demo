// Coconuts, one round of a minute (?len= for tests) by the rules (rules.js) with fingers, mouse or the camera. The rules decide, view.js draws, this file only joins them: input, sounds, words. One player.
import { createView, place } from './view.js';
import { createHud } from '../beachkeeper/hud.js';
import { makeCard, makeCount, makeFit, onScreen } from '../beachkeeper/page.js';
import { Round, FIELD, ROUND_S } from './rules.js';
import { Plane } from '../core/motion/plane.js';
import { Motion } from '../core/motion/motion.js';
import { CamSetup, FakeSource } from '../gameui/camsetup.js';
import { Sound } from '../audio/sound.js';

const q = new URLSearchParams(location.search), LEN = Math.max(5, Math.min(ROUND_S, +(q.get('len') || ROUND_S))), $ = (id) => document.getElementById(id);
await document.fonts.load("700 40px 'Chakra Petch'");
const V = await createView($('c'), innerWidth, innerHeight), hud = await createHud($('hud'));
// two boxes of recorded sounds: this game's own, and sea, crowd, music and signs from Saltwater Slam
const own = new Sound(new URL('./sfx/', import.meta.url), { reverb: 0, output: 0.8, voiceLimit: 14 }), base = new Sound(new URL('../volley/sfx/', import.meta.url), { reverb: 0, output: 0.67 });
const OWN = new Set(['swish', 'dull', 'nut', 'crate', 'knock', 'pop', 'coin', 'sting', 'breaker']), later = [], play = (n, wait = 0) => { if (wait) later.push([wait, n]); else (OWN.has(n) ? own : base).play(n); };
const snd = { unlock() { own.unlock(); base.unlock(); }, suspend(on) { own.suspend(on); base.suspend(on); } };
const fit = makeFit(V, hud), count = makeCount(hud, q.has('nocount')), card = makeCard(hud, snd, play);

let R = new Round({ seed: 1 }), mode = 'card', last = 0, clock = 0, seed = +(q.get('seed') || 0), hub = null, motion = null, plane = null, shot = -1, best = 0, kick = 0, taught = false, long = 0, heard = new WeakSet();

// ---------- fingers: a finger is one hand as long as it is down; lifting it is a rest ----------
const down = new Map(), at = (e) => V.toField(e.clientX, e.clientY - (e.pointerType === 'mouse' ? 0 : 12)), onPause = (e) => Math.hypot(e.clientX - hud.pause.x, e.clientY - hud.pause.y) < hud.pause.r + 6;
const letGo = (id) => { const f = down.get(id); if (f) { R.lift(0, f.k); down.delete(id); } };
addEventListener('pointerdown', (e) => { if (e.target.closest?.('button') || !$('cs')?.hidden || mode !== 'play') return; if (onPause(e)) { stop(); return; } if (hub) return; const p = at(e), used = [...down.values()].map((f) => f.k), k = [p[0] < 0 ? 0 : 1, p[0] < 0 ? 1 : 0].find((h) => !used.includes(h)); if (showing >= 0) { R.at[0][showing] = null; showing = -1; } if (k != null) down.set(e.pointerId, { k, p, p0: p, t: R.t }); });
addEventListener('pointermove', (e) => { const f = down.get(e.pointerId); if (f) f.p = at(e); }); // a finger that only taps a thing knocks it, for a point, like a stroke that is too slow
addEventListener('pointerup', (e) => { const f = down.get(e.pointerId); if (f && mode === 'play' && R.t - f.t < 0.3 && Math.hypot(f.p[0] - f.p0[0], f.p[1] - f.p0[1]) < 0.08) R.poke(0, V.toField(e.clientX, e.clientY)); }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => letGo(e.pointerId)); addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('blur', () => { if (!hub) stop(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); }); addEventListener('keydown', (e) => { if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'pause') resume(); else stop(); } });
const drop = () => { for (const id of [...down.keys()]) letGo(id); };

// ---------- pause, round, end ----------
const camera = () => { hud.banner(null); $('card').hidden = true; setup.open(); };
function stop() { if (mode !== 'play') return; mode = 'pause'; drop(); snd.suspend(true); hud.banner(null); hud.extra = () => hud.text('PAUSED', innerWidth / 2, innerHeight * 0.3, 44, 'white', 'center'); card('stop', 'RESUME', 'START OVER', resume, () => { snd.suspend(false); start(hub, hub?.lock); }); }
function resume() { snd.suspend(false); $('card').hidden = true; mode = 'play'; count.go(); }
const setup = new CamSetup({ players: 1, source: q.get('fake') ? (window.__fakeSource = new FakeSource((now) => (window.__pose ? window.__pose(now) : []))) : undefined, fallbackLabel: 'PLAY ON TOUCH', onTouch: () => start(null), onReady: (h, lock) => start(h, lock), onCancel: () => { $('card').hidden = false; } });
function start(h, lock) {
  hub = h; setup.round(h); motion = h ? new Motion({ kinds: ['slash'], n: 1, lock }) : null; plane = h ? new Plane(FIELD) : null; shot = -1; down.clear(); later.length = 0; R = new Round({ seed: seed++ || (Math.random() * 1e6) | 0, tall: V.por }); V.missed = null; V.strokes = []; V.halves.length = V.drop.length = 0; V.hold = 0; taught = false; long = 0;
  mode = 'play'; $('card').hidden = true; count.go(); board.src ||= '../volley/ui/board.png'; hud.banner('FOLLOW THE DROPS!', 'gold'); snd.unlock(); base.loop('sea', 'sea'); base.loop('music', 'music.match'); play('roar'); }
const board = new Image();
function finish() {
  const s = R.score[0], key = 'coconuts.best' + (R.tall ? '.up' : ''); best = +(localStorage.getItem(key) || 0);   // upright and sideways are scored differently, so each keeps its own best
  const top = s > best && best > 0; best = Math.max(best, s); localStorage.setItem(key, best); mode = 'over'; drop(); R.things.length = R.shapes.length = 0; R.ink[0] = -9; if (hub) setup.result(); base.loop('music', null); play('over'); play('stinger_win', 0.5); play('roar', 0.3); V.cheer = 1.5; hud.banner(top ? 'NEW BEST!' : 'TIME!', 'gold', true);
  setTimeout(() => { hud.banner(null); if (mode !== 'over') return; V.missed = R.missed[0] && { S: R.missed[0].S, line: R.missed[0].line }; hud.extra = () => { const por = innerHeight > innerWidth, x = innerWidth * (por ? 0.5 : 0.26), y = innerHeight * (por ? 0.1 : 0.24); hud.text(V.missed ? 'YOUR BEST MISSED LINE' : 'NOT ONE LINE MISSED!', x, y, por ? 24 : 26, 'white', 'center'); };
    const g = $('sum').firstChild.getContext('2d'); g.clearRect(0, 0, 720, 560); hud.text(top ? 'NEW BEST!' : long > 3 ? 'CLEAN CUT!' : 'ROUND OVER', 360, 105, 66, 'aqua', 'center', g); [['SCORE', s], ['LONGEST LINE', long ? 'X' + long : '-'], ['YOUR BEST', best]].forEach(([a, b], i) => { hud.text(a, 95, 230 + i * 105, 48, 'white', 'left', g); hud.text(String(b), 632, 230 + i * 105, 62, 'gold', 'right', g); });
    const h = hub; card('end', 'PLAY AGAIN', h ? 'PLAY ON TOUCH' : 'PLAY WITH CAMERA', () => start(h, h?.lock), h ? () => start(null) : camera); }, 1300); }

// ---------- what the rules report becomes sound and words ----------
const flash = $('flash'), sting = (q) => { V.slimeSide = R.place(q, R.t * 1000)[0] < 0 ? -1 : 1; flash.style.transition = 'none'; flash.style.opacity = 0.85; requestAnimationFrame(() => requestAnimationFrame(() => { flash.style.transition = 'opacity .28s'; flash.style.opacity = 0; })); play('sting'); play('ohh', 0.1); kick = 1.4; navigator.vibrate?.([40, 30, 40]); };
function tell(e) {
  if (e.type === 'cut') { const t = e.q.type; play(t === 'crate' || t === 'chest' || t === 'gold' ? 'crate' : t === 'puff' || (t === 'nut' && e.q.id % 6 === 4) ? 'pop' : 'nut'); kick = Math.max(kick, 0.6); navigator.vibrate?.(12); }
  else if (e.type === 'push') play('knock');
  else if (e.type === 'stroke') { long = Math.max(long, e.n); if (e.n > 1) { const [x, y] = onScreen(V, V.lastCut); hud.pop('X' + e.n, x + (x > innerWidth * 0.8 ? -1 : 1) * Math.min(innerWidth, innerHeight) * 0.24, y - Math.min(innerWidth, innerHeight) * 0.13, 'gold', e.all ? 54 : 40, 0.7); window.__co.popped = [R, R.t, e.n]; taught = true; } if (e.all) { play('perfect'); play('roar', 0.08); kick = 1.4; navigator.vibrate?.(35); } else if (e.n > 2) play('point', 0.05); }
  else if (e.type === 'coin') play('coin'); else if (e.type === 'chest') { play('crate'); play('coin', 0.08); play('coin', 0.2); play('roar', 0.1); kick = 1.2; }
  else if (e.type === 'mine') sting(e.q); else if (e.type === 'prick') { play('sting'); kick = 1; }
  else if (e.type === 'wave') play('breaker'); else if (e.type === 'shape') { if (e.S.giant) { play('breaker'); play('stinger_riser'); hud.banner('THE BIG ONE!', 'coral', true); setTimeout(() => { if (mode === 'play') hud.banner(null); }, 1100); } }
}
// until the first good stroke, and while no finger is down, your own hand draws the line of the drops, so a child sees what to do without reading. It only moves the picture: R.hand is never called, nothing is cut or scored
let showing = -1;
function showHow() {
  const S = !taught && !down.size && R.shapes.find((o) => R.t > o.top - 0.35 && R.t < o.top + o.hang + 0.1); if (!S) { if (showing >= 0) { R.at[0][showing] = null; showing = -1; } return; }
  const L = S.line, k = L[0][0] < 0 ? 0 : 1, u = Math.min(1, Math.max(0, (R.t - S.top + 0.2) / 0.9)), e = u * u * (3 - 2 * u) * (L.length - 1), i = Math.min(L.length - 2, Math.floor(e)), f = e - i; if (showing >= 0 && showing !== k) R.at[0][showing] = null; showing = k; R.at[0][k] = [L[i][0] + (L[i + 1][0] - L[i][0]) * f, L[i][1] + (L[i + 1][1] - L[i][1]) * f];
}
function frame(now) {
  const raw = (now - last) / 1000, dt = Math.min(0.05, raw || 0.016); last = now; if (mode === 'play') fit.pace(raw); let events = []; const halt = window.__co.still;   // tests: hold the picture
  if (mode === 'play' || mode === 'over') for (let i = later.length - 1; i >= 0; i--) if ((later[i][0] -= dt) <= 0) play(later.splice(i, 1)[0][1]);
  if (mode === 'play' && !halt) {
    if (hub) { motion.read(hub, now); if (hub.frames !== shot) { shot = hub.frames; plane.raw(motion, 0, now).forEach((h, k) => (count.on ? R.at[0][k] = h : R.hand(0, k, h))); } }
    else for (const f of down.values()) count.on ? R.at[0][f.k] = f.p : R.hand(0, f.k, f.p);
    if (!hub && !count.on) showHow();
    if (count.on) count.tick(dt); else { R.tall = V.por; events = R.update(dt); for (const B of R.blades[0]) if (B.s && B.s.len > 0.25 && !heard.has(B.s)) { heard.add(B.s); play(B.s.sharp ? 'swish' : 'dull'); } }
    if (!taught && R.t > 7 && long > 0) taught = true; if (taught && hud.said !== R) { hud.said = R; hud.banner(null); }
  }
  kick = Math.max(0, kick - dt * 5); const z = 1 + 0.025 * kick, cam = V.camera; if (cam.zoom !== z) { cam.zoom = z; cam.updateProjectionMatrix(); }
  const step = mode === 'pause' || halt ? 0 : dt; clock += V.hold > 0 ? 0 : step; if (mode === 'pause') V.hold = Math.max(V.hold, 0); place(V, R, events, step); events.forEach(tell); V.frame(clock, step);
  hud.draw({ score: R.score[0], left: mode === 'card' ? LEN : Math.max(0, Math.ceil(LEN - R.t)) }); if (mode === 'play' && (R.over || R.t >= LEN)) finish(); requestAnimationFrame(frame);
}
// the first picture shows the whole game: a shape and the one line through it
{ const pts = V.por ? [[-0.95, 0.7], [-0.62, 1.12], [0, 1.3], [0.62, 1.12], [0.95, 0.7]] : [[-0.92, 0.8], [-0.46, 1.1], [0, 1.2], [0.46, 1.1], [0.92, 0.8]]; V.missed = { S: { pts }, line: V.por ? [[-1.1, 0.5], ...pts, [1.1, 0.5]] : [[-1.2, 0.6], ...pts, [1.2, 0.6]], mid: true }; }
place(V, R, [], 0.016); hud.banner('COCONUTS', 'gold', false, () => [innerWidth / 2, innerHeight * (innerHeight > innerWidth ? 0.15 : 0.17)]); card('', matchMedia('(pointer:coarse)').matches ? 'PLAY ON TOUCH' : 'PLAY', 'PLAY WITH CAMERA', () => start(null), camera); $('touch').disabled = false;
window.__co = { V, hud, setup, own, base, get R() { return R; }, get mode() { return mode; }, get long() { return long; }, get counting() { return count.on; }, still: false };
requestAnimationFrame(frame);
