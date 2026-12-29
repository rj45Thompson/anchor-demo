// Beach Keeper, one round of a minute (?len= for tests) by the rules (core.js) with fingers, mouse or the camera. The rules decide, view.js draws, this file only joins them: input, sounds, the catch moment.
import { createView, place } from './view.js';
import { createHud } from './hud.js';
import { newMatch, step, arriveAt, REST, DT, ROUND } from './core.js';
import { Keeper, MIN } from './keeper.js';
import { Motion } from '../core/motion/motion.js';
import { CamSetup, FakeSource } from '../gameui/camsetup.js';
import { Sound } from '../audio/sound.js';

const q = new URLSearchParams(location.search), LEN = Math.max(5, Math.min(60, +(q.get('len') || ROUND))), $ = (id) => document.getElementById(id);
const later = []; let calm = 0;
const play = (n, wait = 0, match = false) => (wait ? later.push([wait, n, match]) : snd.play(n));   // match: waits by the match's clock, which can stand still
await document.fonts.load("700 40px 'Chakra Petch'");
const V = await createView($('c'), innerWidth, innerHeight), hud = await createHud($('hud'));
const snd = new Sound(new URL('../volley/sfx/', import.meta.url), { reverb: 0, output: 0.67 });   // the sounds come after the picture: the button waits for none of them
let sharp = Math.min(2, devicePixelRatio || 1), slow = 0;
const fit = () => { V.fit(innerWidth, innerHeight, sharp); hud.fit(innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1)); }; addEventListener('resize', fit); fit();

let S = newMatch({ seed: 1 }), mode = 'card', acc = 0, freeze = 0, clock = 0, last = 0, seed = +(q.get('seed') || 0), hub = null, motion = null, keeper = null, best = +(localStorage.getItem('beachkeeper.best') || 0), ended = 0, throwNow = false, input = { hands: REST.map((h) => ({ ...h })) };

// ---------- fingers: a finger takes the nearer hand, two fingers take both, one finger held still brings the second hand to it (heavy balls). The hand stands a little above the finger, so you see it ----------
class Fingers {
  constructor() { this.down = new Map(); this.hands = REST.map((h) => ({ ...h })); this.still = 0; }
  at(e) { return V.toPlane(e.clientX, e.clientY - (e.pointerType === 'mouse' ? 0 : 22)); }
  press(e) { const p = this.at(e), taken = [...this.down.values()].map((f) => f.k); let k = Math.hypot(this.hands[0].x - p.x, this.hands[0].y - p.y) <= Math.hypot(this.hands[1].x - p.x, this.hands[1].y - p.y) ? 0 : 1; if (this.down.size === 0 && Math.abs(p.x) > 0.25) k = p.x < 0 ? 0 : 1; if (taken.includes(k)) k = 1 - k; if (taken.length < 2) this.down.set(e.pointerId, { k, p }); this.still = 0; }
  move(e) { const f = this.down.get(e.pointerId); if (!f) return; const p = this.at(e); if (Math.hypot(p.x - f.p.x, p.y - f.p.y) > 0.03) this.still = Math.max(0, this.still - 0.15); f.p = p; }
  up(e) { this.down.delete(e.pointerId); this.still = 0; }
  read(dt) { const want = [null, null], F = hold > 0 ? [] : [...this.down.values()]; for (const f of F) want[f.k] = f.p; if (F.length === 1 && (this.still += dt) > 0.3 && S.lanes[0].balls.some((b) => b.kind === 'heavy' && !b.touched && b.state !== 'done')) { const o = 1 - F[0].k; want[o] = { x: F[0].p.x + (o ? 0.45 : -0.45), y: F[0].p.y }; }
    this.hands.forEach((h, k) => { const to = want[k] || REST[k], a = 1 - Math.exp(-dt * (want[k] ? 26 : hold > 0 ? 14 : 5)); h.x += (to.x - h.x) * a; h.y += (to.y - h.y) * a; }); return { hands: this.hands }; }
}
const fingers = new Fingers(), onPause = (e) => Math.hypot(e.clientX - hud.pause.x, e.clientY - hud.pause.y) < hud.pause.r + 6;
addEventListener('pointerdown', (e) => { if (e.target.closest?.('button') || !$('cs')?.hidden) return; if (mode !== 'play') return; if (onPause(e)) { stop(); return; } if (S.lanes[0].burning && !count.on) throwNow = true; if (!hub) fingers.press(e); });
addEventListener('pointermove', (e) => { if (!hub) fingers.move(e); }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => fingers.up(e)); addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('blur', () => { fingers.down.clear(); if (!hub) stop(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); }); addEventListener('keydown', (e) => { if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'pause') resume(); else stop(); } });

// ---------- the card with the two buttons: before a round, in a pause, after a round ----------
let count = { t: 0, start(d = 2.4) { this.t = d; }, get on() { return this.t > 0; }, tick(dt) { this.t -= dt; } };   // until gameui's (with its beeps) has come in
const card = (kind, a, b, onA, onB) => { $('card').className = kind; $('sum').hidden = kind !== 'end'; hud.label($('touch'), a, 'gold'); hud.label($('cam'), b); $('touch').onclick = () => { snd.unlock(); play('ui'); onA(); }; $('cam').onclick = () => { snd.unlock(); play('ui'); onB(); }; $('cam').hidden = false; $('card').hidden = false; };
const camera = () => { hud.banner(null); $('card').hidden = true; setup.open(); };
function stop() { if (mode !== 'play') return; mode = 'pause'; fingers.down.clear(); snd.suspend(true); hud.banner(null); hud.extra = () => hud.text('PAUSED', innerWidth / 2, innerHeight * 0.3, 44, 'white', 'center'); card('stop', 'RESUME', 'START OVER', resume, () => { snd.suspend(false); start(hub, hub?.lock); }); }
function resume() { snd.suspend(false); $('card').hidden = true; mode = 'play'; counting(); }
function counting() { count.start(); hud.extra = count.on ? () => { const f = count.t % 1, s = count.t > 0.4 ? String(Math.ceil(count.t)) : 'GO!'; hud.text(s, innerWidth / 2, innerHeight * 0.42, Math.min(innerWidth, innerHeight) * (0.26 + 0.08 * f), 'gold', 'center'); } : null; }

// ---------- a round ----------
const setup = new CamSetup({ players: 1, source: q.get('fake') ? (window.__fakeSource = new FakeSource((now) => (window.__pose ? window.__pose(now) : []))) : undefined, fallbackLabel: 'PLAY ON TOUCH', onTouch: () => start(null), onReady: (h, lock) => start(h, lock), onCancel: () => { $('card').hidden = false; } });
function start(h, lock) {
  hub = h; setup.round(h); motion = h ? new Motion({ kinds: ['armsup'], n: 1, lock, min: MIN }) : null; keeper = h ? new Keeper(motion, 0) : null; fingers.down.clear();
  S = newMatch({ seed: seed++ || (Math.random() * 1e6) | 0, lanes: [{ kind: q.get('bot') ? 'bot' : 'human', skill: 0.9 }] }); V.throws.clear(); V.burnt = -1; V.quiet = false; V.wave = null; taught = false; acc = freeze = hold = 0; said = null; later.length = 0; ended = 0; mode = 'play'; $('card').hidden = true; fingers.hands.forEach((f, k) => Object.assign(f, REST[k])); counting(); board.src ||= '../volley/ui/board.png';
  hud.banner(h ? 'HANDS TO THE RING!' : 'TOUCH THE RING!'); snd.unlock(); snd.loop('sea', 'sea'); snd.loop('music', 'music.match'); play('roar'); }
function finish() {
  const L = S.lanes[0], top = L.score > best && best > 0; best = Math.max(best, L.score); localStorage.setItem('beachkeeper.best', best); mode = 'over'; if (hub) setup.result(); snd.loop('music', null); play('over'); play(L.saves >= L.misses ? 'stinger_win' : 'stinger_lose', 0.5); if (L.saves >= L.misses) { play('roar', 0.3); V.cheer = 1; }
  L.balls.length = 0; L.burning = null; hud.banner(top ? 'NEW BEST!' : 'TIME!', 'gold', true); setTimeout(() => { hud.banner(null); if (mode !== 'over') return; sum(L, top); const h = hub; card('end', 'PLAY AGAIN', h ? 'PLAY ON TOUCH' : 'PLAY WITH CAMERA', () => start(h, h?.lock), h ? () => start(null) : camera); }, 1300); }
const board = new Image();
function sum(L, top) { const g = $('sum').firstChild.getContext('2d'); g.clearRect(0, 0, 720, 560); hud.text(top ? 'NEW BEST!' : L.saves > L.misses * 3 ? 'WELL CAUGHT!' : 'ROUND OVER', 360, 100, 66, 'aqua', 'center', g); [['SCORE', L.score], ['CAUGHT', `${L.saves} OF ${L.thrown}`], ['BEST COMBO', L.best], ['YOUR BEST', best]].forEach(([a, b], i) => { hud.text(a, 95, 205 + i * 88, 46, 'white', 'left', g); hud.text(String(b), 640, 205 + i * 88, 56, 'gold', 'right', g); }); }

// ---------- what the rules report becomes sound, sand and words ----------
const SAND = [0xf6d998, 0xe8c88a, 0xfff0c0], px = (v) => { const p = v.clone().project(V.camera); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; }, spot = V.camera.position.clone();
function tell(e) {
  const b = e.ball;
  if (e.type === 'run') play('jump', Math.max(0, b.hitAt - S.t - 0.36), true);
  else if (e.type === 'hit') { play(b.kind === 'heavy' ? 'super' : 'spike'); if (b.kind === 'heavy') hud.banner('BOTH HANDS!', 'coral'); }
  else if (e.type === 'save') { V.at(0, b.tx, b.ty, spot); V.burst(spot, [0xffe36b, 0xfff6d0, ...SAND], e.perfect ? 22 : 12, e.perfect ? 3.2 : 2.2, 0.05); const L = S.lanes[0]; said = [e.perfect ? `PERFECT +${b.points}` : `+${b.points}`, 0, e.perfect]; play(b.kind === 'heavy' ? 'block' : 'dig'); if (e.perfect) play('perfect'); freeze = e.perfect ? 0.1 : 0.07; kick = 1; V.cheer = 1; if (L.combo % 3 === 0) play('roar', 0.1); hud.banner(null); navigator.vibrate?.(e.perfect ? 30 : 15); }
  else if (e.type === 'miss') { V.at(0, b.tx, 0, spot); spot.y = 0.05; spot.z += 0.4; V.burst(spot, SAND, 18, 2.4, 0.07); play('land'); if (S.t - calm > 2) { play('ohh', 0.1); calm = S.t; } V.cheer = 0.2; }
  else if (e.type === 'burn') { play('stinger_riser'); hud.banner(hub ? 'ARMS UP!' : 'TAP TO THROW!', 'coral', false, () => { const [x, y, r] = held(); return [x, y + r * 1.05]; }); }
  else if (e.type === 'drop') { hud.banner(null); play('toss'); }
  else if (e.type === 'throw') { hud.banner(null); play('super'); play('crush', 0.22); kick = 1.6; hold = HOLD; bonus = e.bonus; lead(); }
}
// the fall into the sea: the match itself stands still for HOLD seconds (no ball, no clock), only your hands and the view go on; so it costs nobody a catch
const HOLD = 2.0, held = () => { const p = V.heldAt.clone(), [x, y] = px(p), d = p.distanceTo(V.camera.position); return [x, y, V.heldR / d * innerHeight / 2 / Math.tan(V.camera.fov * Math.PI / 360)]; };
V.onSplash = (i, top) => { play('dive'); play('roar', 0.05); const [x, y] = px(top); hud.pop(`SPLASH +${bonus}`, x, y, 'coral', 32, 1.1); kick = 1; }; let kick = 0, hold = 0, back = 0, taught = false; const drop = REST.map((h) => ({ ...h })); let bonus = 15, said = null;
// a ball that was already close when you threw gets its way anew, so that your hands have LEAD seconds after the fall; never less time than the rules gave, only more
const LEAD = 1.15;
function lead() { const L = S.lanes[0], live = L.balls.filter((b) => !b.touched && b.state !== 'done'); if (!live.length) return; const d = LEAD - Math.min(...live.map(arriveAt)) + S.t; if (d <= 0) return; for (const b of live) { b.hitAt += d; b.runAt += d; } L.nextAt += d; L.lastArrive += d; for (const s of later) if (s[2]) s[0] += d; }
function frame(now) {
  const raw = (now - last) / 1000; if (mode === 'play' && raw < 0.2) { slow += ((raw > 0.024 ? 1 : 0) - slow) * 0.01; if (slow > 0.6 && sharp > 1.05) { sharp = Math.max(1, sharp * 0.75); slow = 0; fit(); } }   // a phone that cannot keep up gets a softer picture, not a slower game
  const dt = Math.min(0.05, raw || 0.016); last = now; clock += dt; const run = mode === 'play' || mode === 'over'; let shown = 0;
  if (run) for (let i = later.length - 1; i >= 0; i--) if (!(later[i][2] && (hold > 0 || freeze > 0)) && (later[i][0] -= dt) <= 0) snd.play(later.splice(i, 1)[0][1]);
  if (mode === 'play') {
    if (hub) { const r = keeper.read(motion.read(hub, now), now); input = r; if (r.throw) throwNow = true; } else input = fingers.read(dt);
    if (hub && (hold > 0 || back > 0)) { back = hold > 0 ? 0.3 : back - dt; const k = 1 - Math.exp(-dt * (hold > 0 ? 14 : 18)); drop.forEach((d, i) => { const to = hold > 0 ? REST[i] : input.hands[i]; d.x += (to.x - d.x) * k; d.y += (to.y - d.y) * k; }); input = { ...input, hands: drop }; } else input.hands.forEach((h, i) => Object.assign(drop[i], { x: h.x, y: h.y }));   // after a throw the arms go down at once
    if (count.on) { count.tick(dt); if (!count.on) hud.extra = null; S.lanes[0].hands.forEach((h, k) => { h.x = input.hands[k].x; h.y = input.hands[k].y; }); } else {
    V.quiet = hold > 0; if (hold > 0) hold -= dt; else if (freeze > 0) freeze -= dt; else { acc += dt; while (acc >= DT) { acc -= DT; shown += DT; step(S, [{ hands: input.hands, throw: throwNow }]); throwNow = false; for (const e of S.events) tell(e); S.events.length = 0; } }
    }
    if (S.lanes[0].thrown >= 3 && !taught) { taught = true; hud.banner(null); }
    if (S.t >= LEN && !S.lanes[0].balls.some((b) => b.state === 'fly' && !b.touched) || S.t > LEN + 2.5) finish();
  }
  if (mode === 'card' || mode === 'over') { S.t += dt; fingers.down.clear(); const r = fingers.read(dt).hands; S.lanes[0].hands.forEach((h, k) => { h.x = r[k].x; h.y = r[k].y; }); }   // before and after a round the beach lives on
  if ((freeze > 0 || hold > 0) && mode === 'play') S.lanes[0].hands.forEach((h, k) => { h.x = input.hands[k].x; h.y = input.hands[k].y; });
  kick = Math.max(0, kick - dt * 5); const cam = V.camera, z = 1 + 0.03 * kick; if (cam.zoom !== z) { cam.zoom = z; cam.updateProjectionMatrix(); }
  place(V, S, mode === 'pause' ? 0 : dt); V.frame(clock, mode === 'pause' ? 0 : dt);
  if (said) { const [bx, y, r] = held(), por = innerHeight > innerWidth, up = Math.max(innerHeight * (por ? 0.235 : 0.17), y - r * 3), clear = innerWidth * 0.2; let x = bx; if (!por && up < innerHeight * 0.32 && Math.abs(x - innerWidth / 2) < clear) x = innerWidth / 2 + (x < innerWidth / 2 ? -clear : clear);   // never over the big scoreboard
    hud.pop(said[0], x, up, said[2] ? 'aqua' : 'gold', said[2] ? 30 : 26); said = null; }   // a ball's height above the ball
  const L = S.lanes[0]; hud.draw({ score: L.score, left: mode === 'card' ? LEN : Math.max(0, Math.ceil(LEN - S.t)), combo: L.combo, mult: L.mult }); requestAnimationFrame(frame);
}
place(V, S, 0.016); hud.banner('BEACH KEEPER', 'gold', true); requestAnimationFrame(frame); card('', matchMedia('(pointer:coarse)').matches ? 'PLAY ON TOUCH' : 'PLAY', 'PLAY WITH CAMERA', () => start(null), camera); $('touch').disabled = false;
import('../gameui/countin.js').then((m) => { if (!count.on) count = new m.CountIn(q.has('nocount')); });
window.__bk = { V, hud, setup, get S() { return S; }, get mode() { return mode; }, get input() { return input; }, snd, arriveAt };
