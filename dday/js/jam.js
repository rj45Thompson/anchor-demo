// A jammed mount and how it is cleared: a clutch and a gear lever, the gearbox from House of Cars. Clutch in, the lever out of gear,
// across the gate and down into CLEAR, clutch out. Moving the lever with the clutch up grinds and throws away a step.
// The top of this file is the mechanism alone (no DOM: dday.test.mjs runs it); makeJam() is the plate, the film and the hands on it.
import {clearJam} from './rules.js';

export const PATH = [
  {dir: 'down', say: 'Out of gear', at: [30, 50]},
  {dir: 'right', say: 'Across the gate', at: [70, 50]},
  {dir: 'down', say: 'Down into clear', at: [70, 80]},
];
export const HOME = [30, 20];
export const CLUTCH = {travel: 0.22, in: 0.95, up: 0.2, throw: 0.22, grind: 0.45};

export const newMini = () => ({step: 0, pedal: 0, busy: 0});

// the lever is asked to go dir. 'notch' it went, 'grind' the clutch was up, 'block' the gate is in the way, 'busy' it is still moving
export function leverMove(m, dir) {
  if (m.busy > 0) return 'busy';
  if (m.pedal < CLUTCH.in) { m.step = Math.max(0, m.step - 1); m.busy = CLUTCH.grind; return 'grind'; }
  if (PATH[m.step]?.dir !== dir) return 'block';
  m.step++; m.busy = CLUTCH.throw;
  return 'notch';
}

// one frame of the pedal. 'floor' as the clutch bottoms, 'clear' as it comes up with the lever home in CLEAR
export function stepMini(m, held, dt) {
  const was = m.pedal;
  m.busy = Math.max(0, m.busy - dt);
  m.pedal = Math.min(1, Math.max(0, m.pedal + (held ? dt : -dt) / CLUTCH.travel));
  if (m.step >= PATH.length && !held && m.pedal <= CLUTCH.up && m.busy <= 0) return 'clear';
  return was < CLUTCH.in && m.pedal >= CLUTCH.in ? 'floor' : null;
}

// one frame of a jammed gun under somebody's hands. dir: a lever move asked for this frame, or null. Makes the sounds; true once it is clear.
export function workJam(g, held, dir, dt, sound) {
  const m = (g.jam ||= newMini());
  const r = stepMini(m, held, dt);
  if (r === 'floor') sound.jam('clutch');
  if (r === 'clear') { clearJam(g); sound.jam('clack'); return true; }
  if (dir) {
    const out = leverMove(m, dir);
    m.last = out;
    if (out === 'grind') sound.jam('grind');
    else if (out === 'notch') sound.jam(m.step === 1 ? 'out' : m.step === PATH.length ? 'in' : 'gate');
    else if (out === 'block') sound.jam('gate');
  }
  return false;
}

// the guard raid's jam: no lever, nothing over the picture. Hold the clutch, or press FIRE again and hold it, for EASY.hold seconds; who does nothing gets the gun back from the waist gunner after EASY.crew seconds.
// The finger that was on FIRE when she jammed does not count: it has to come up first. Returns 'you' or 'crew' once it is clear.
export const EASY = {hold: 0.8, crew: 4.5, left: 0.1};
export function workEasy(g, clutch, firing, dt, sound) {
  const m = (g.jam ||= {hold: 0, wait: 0, up: false});
  if (!firing) m.up = true;
  const on = clutch || (firing && m.up);
  if (on && !m.on) sound.jam('clutch');
  m.on = on; m.wait += dt; m.hold = on ? m.hold + dt : Math.max(0, m.hold - dt * 2);
  const by = m.hold >= EASY.hold ? 'you' : m.wait >= EASY.crew ? 'crew' : null;
  if (by) { clearJam(g); g.heat = Math.min(g.heat, EASY.left); sound.jam('clack'); }
  return by;
}

export const KEY_DIRS = {KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right'};
const KEY_NAMES = {up: 'W', down: 'S', left: 'A', right: 'D'};

// a drag of the mouse, a finger or a stick as a lever move, once it has gone far enough one way
export function dirFrom(x, y, far) {
  if (Math.max(Math.abs(x), Math.abs(y)) < far) return null;
  return Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : (y > 0 ? 'down' : 'up');
}

const CSS = `#jam { position: absolute; left: 50%; bottom: 24px; transform: translateX(-50%); width: min(380px, 29.5vw); min-width: 320px; border: 14px solid transparent; border-image: url(art/panel.png) 34 fill / 14px; padding: 2px 4px 4px; pointer-events: none; color: var(--paper); }
#jam[hidden] { display: none; }
#jam h3 { font: 19px var(--stencil); font-weight: 400; letter-spacing: .26em; text-align: center; color: #ff5b3d; text-shadow: 0 2px 0 #000c; margin-bottom: 7px; }
#jam .row { display: grid; grid-template-columns: 1.3fr 1fr 22px; gap: 10px; align-items: stretch; }
#jam .film { position: relative; overflow: hidden; align-self: center; aspect-ratio: 4 / 3; background: #0b0c08; box-shadow: 0 0 0 2px #8a7640; }
#jam .film video { display: block; width: 100%; height: 100%; object-fit: cover; filter: sepia(.5) contrast(1.12) brightness(.95) saturate(.75); animation: jam-flicker 1.4s steps(6) infinite; }
#jam .film::after { content: ''; position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 50%, #0000 52%, #000b 100%); }
@keyframes jam-flicker { 0%, 100% { opacity: 1; } 31% { opacity: .88; } 66% { opacity: .95; } }
#jam svg { display: block; width: 100%; aspect-ratio: 1; touch-action: none; }
#jam .pedal { position: relative; background: #0b0c08; box-shadow: inset 0 0 0 1px #8a7640, inset 0 3px 8px #000; overflow: hidden; }
#jam .pedal u { position: absolute; left: 2px; right: 2px; height: 26px; top: calc(2px + (100% - 30px) * var(--d, 0)); background: repeating-linear-gradient(#5d5a4c 0 3px, #2d2b23 3px 6px); box-shadow: 0 2px 4px #000; }
#jam .pedal.in u { background: repeating-linear-gradient(#e0a43c 0 3px, #6e4f16 3px 6px); }
#jam p { margin-top: 7px; text-align: center; font: 15px var(--stencil); letter-spacing: .1em; min-height: 1.3em; text-shadow: 0 2px 0 #000c; }
#jam p b { font-weight: 400; color: var(--amber); }
#jam p.bad { color: #ff5b3d; }
#jam.shake { animation: jam-shake .09s linear 4; }
@keyframes jam-shake { 25% { transform: translateX(calc(-50% - 5px)) rotate(-.5deg); } 75% { transform: translateX(calc(-50% + 5px)) rotate(.5deg); } }
#jam .clutch { display: none; }
body:has(#jam:not([hidden])) #keys { visibility: hidden; }
body.touch #jam { bottom: auto; top: 34px; width: min(330px, 44vw); border-width: 12px; border-image-width: 12px; }
body.touch #jam h3 { font-size: 13px; margin-bottom: 4px; }
body.touch #jam p { font-size: 11px; margin-top: 4px; letter-spacing: .05em; }
body.touch #jam svg { pointer-events: auto; }
body.touch #jam .clutch { display: block; position: absolute; pointer-events: auto; touch-action: none; left: calc(100% + 18px); top: 12%; min-width: 96px; min-height: 84px; font-size: 14px; border-width: 12px; border-image-width: 12px; }
@media (max-width: 600px) { body.touch #jam { width: 92vw; top: 120px; } body.touch #jam .clutch { left: auto; right: 0; top: calc(100% + 112px); } }`;

const SVG = `<svg viewBox="0 0 100 100" aria-label="Gear lever">
<defs><linearGradient id="jamPlate" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a4838"/><stop offset=".5" stop-color="#24241b"/><stop offset="1" stop-color="#38372a"/></linearGradient>
<radialGradient id="jamKnob" cx=".36" cy=".3" r=".75"><stop offset="0" stop-color="#f3ecd6"/><stop offset=".2" stop-color="#b9ae8a"/><stop offset=".6" stop-color="#655b3c"/><stop offset="1" stop-color="#1f1b0f"/></radialGradient></defs>
<path d="M2 2H98V98H2Z" fill="url(#jamPlate)" stroke="#8a7640" stroke-width="1.2"/>
<g fill="#1a1a12" stroke="#8a7640" stroke-width=".8"><circle cx="9" cy="9" r="2.6"/><circle cx="91" cy="9" r="2.6"/><circle cx="9" cy="91" r="2.6"/><circle cx="91" cy="91" r="2.6"/></g>
<path d="M30 20V50H70V80" fill="none" stroke="#8a7640" stroke-width="13" opacity=".55"/>
<path d="M30 20V50H70V80" fill="none" stroke="#060604" stroke-width="10"/>
<g font-family="'Black Ops One', Impact, sans-serif" font-size="9" text-anchor="middle" letter-spacing="1">
<text x="62" y="23" fill="#8d897b">FIRE</text><text x="34" y="84" fill="#ffb03a">CLEAR</text></g>
<path class="way" d="" fill="none" stroke="#ffb03a" stroke-width="2.4" stroke-dasharray="4 4"><animate attributeName="stroke-dashoffset" from="8" to="0" dur=".5s" repeatCount="indefinite"/></path>
<g class="knob"><circle cx="1.5" cy="3" r="13" fill="#000" opacity=".55"/><circle r="12.5" fill="url(#jamKnob)" stroke="#0b0a06" stroke-width=".8"/><circle r="6" fill="#0d0c07" stroke="#8a7640" stroke-width=".7"/><ellipse cx="-4" cy="-7" rx="4" ry="2" fill="#fff" opacity=".35"/></g>
</svg>`;

export function makeJam({S, sound, coopOn, flying, gun, guard = () => false}) {
  const css = document.createElement('style');
  css.textContent = CSS;
  document.head.append(css);
  const box = document.createElement('aside');
  box.id = 'jam';
  box.hidden = true;
  box.innerHTML = `<h3>GUN JAMMED</h3><div class="row"><div class="film"></div><div class="gate">${SVG}</div><div class="pedal"><u></u></div></div><p role="status"></p><button class="btn clutch">Clutch</button>`;
  document.querySelector('#hud').append(box);
  const $ = (s) => box.querySelector(s);
  const film = document.createElement('video');
  Object.assign(film, {muted: true, loop: true, playsInline: true, preload: 'metadata'});
  let filmDead = false;
  const filmFail = (e) => { if (filmDead) return; filmDead = true; $('.film').hidden = true; console.error('D-Day: the jam film could not be played', e); };
  film.addEventListener('error', () => filmFail(film.error));
  film.src = new URL('../video/jam.mp4', import.meta.url).href;
  $('.film').append(film);

  const keys = new Set();
  let active = false, shown = null, rmb = false, finger = false, padClutch = false, padArmed = true;
  let asked = null, drag = {x: 0, y: 0}, touch = null, kind = 'keys', knob = [...HOME], badT = 0, asking = false;
  const held = () => keys.has('ShiftLeft') || keys.has('ShiftRight') || rmb || finger || padClutch;
  const letGo = () => { keys.clear(); rmb = finger = padClutch = false; touch = null; asked = null; drag = {x: 0, y: 0}; };

  addEventListener('keydown', (e) => {
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { keys.add(e.code); if (active) kind = 'keys'; }
    const d = KEY_DIRS[e.code];
    if (d && active && !e.repeat) { asked = d; kind = 'keys'; }
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', letGo);
  addEventListener('pagehide', letGo);
  document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); });
  addEventListener('mousedown', (e) => { if (e.button === 2 && active) { rmb = true; kind = 'keys'; drag = {x: 0, y: 0}; } });
  addEventListener('mouseup', (e) => { if (e.button === 2) rmb = false; });
  addEventListener('mousemove', (e) => {
    if (!active || !held() || finger || padClutch) return;
    if (!document.pointerLockElement && !e.buttons) return;
    drag.x += e.movementX; drag.y += e.movementY;
    const d = dirFrom(drag.x, drag.y, 55);
    if (d) { asked = d; drag = {x: 0, y: 0}; }
  });
  const pedalBtn = $('.clutch');
  pedalBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); pedalBtn.setPointerCapture(e.pointerId); finger = true; kind = 'touch'; });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) pedalBtn.addEventListener(t, () => { finger = false; });
  const svg = $('svg');
  svg.addEventListener('pointerdown', (e) => { if (!active) return; e.preventDefault(); svg.setPointerCapture(e.pointerId); touch = {id: e.pointerId, x: e.clientX, y: e.clientY}; kind = 'touch'; });
  svg.addEventListener('pointermove', (e) => {
    if (!touch || e.pointerId !== touch.id) return;
    const d = dirFrom(e.clientX - touch.x, e.clientY - touch.y, 26);
    if (d) { asked = d; touch.x = e.clientX; touch.y = e.clientY; }
  });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) svg.addEventListener(t, (e) => { if (touch?.id === e.pointerId) touch = null; });

  function pad() {
    const p = [...(navigator.getGamepads?.() || [])].find(Boolean);
    if (!p) { padClutch = false; return; }
    padClutch = !!p.buttons[6]?.pressed;
    let x = p.axes[0] || 0, y = p.axes[1] || 0;
    if (p.buttons[12]?.pressed) y = -1; if (p.buttons[13]?.pressed) y = 1; if (p.buttons[14]?.pressed) x = -1; if (p.buttons[15]?.pressed) x = 1;
    if (Math.max(Math.abs(x), Math.abs(y)) < 0.3) padArmed = true;
    const d = padArmed && dirFrom(x, y, 0.65);
    if (d) { asked = d; padArmed = false; }
    if (padClutch || d) kind = 'pad';
  }

  function prompt(m) {
    const touchUi = kind === 'touch' || document.body.classList.contains('touch');
    if (badT > 0) return m.pedal < CLUTCH.in ? 'Grinding! Clutch in first' : 'Grinding!';
    if (m.step >= PATH.length) return 'Let the clutch out';
    if (m.pedal < CLUTCH.in) return kind === 'pad' ? 'Hold <b>LT</b>: clutch in' : touchUi ? 'Hold <b>CLUTCH</b>' : 'Hold <b>SHIFT</b> or <b>right mouse</b>: clutch in';
    const p = PATH[m.step];
    return `${p.say}: ${kind === 'pad' ? `stick <b>${p.dir}</b>` : touchUi ? `drag <b>${p.dir}</b>` : `<b>${KEY_NAMES[p.dir]}</b> or drag ${p.dir}`}`;
  }
  let said = '';
  function draw(m, dt) {
    const to = m.step ? PATH[m.step - 1].at : HOME, k = 1 - Math.exp(-22 * dt);
    knob = [knob[0] + (to[0] - knob[0]) * k, knob[1] + (to[1] - knob[1]) * k];
    const jit = badT > 0 ? (Math.random() - 0.5) * 3 : 0;
    $('.knob').setAttribute('transform', `translate(${(knob[0] + jit).toFixed(2)} ${(knob[1] + jit).toFixed(2)})`);
    const nx = PATH[m.step];
    $('.way').setAttribute('d', nx ? `M${to[0]} ${to[1]}L${nx.at[0]} ${nx.at[1]}` : '');
    const ped = $('.pedal');
    ped.style.setProperty('--d', m.pedal.toFixed(3));
    ped.classList.toggle('in', m.pedal >= CLUTCH.in);
    const t = prompt(m), p = $('p');
    if (t !== said) { said = t; p.innerHTML = t; }
    p.classList.toggle('bad', badT > 0);
  }

  let wasFiring = false;
  // the guard raid: FIRE itself becomes the clutch and pulses, with one short line at it; without a touch screen the line stands alone under the sight
  const fireBtn = document.querySelector('#tFire'), line = document.createElement('div'); line.id = 'jamLine'; line.hidden = true; line.innerHTML = '<span></span><i><u></u></i>'; document.querySelector('#hud').append(line);
  let shownEasy = false;
  function easy(on, g) {
    if (on !== shownEasy) { shownEasy = on; line.hidden = !on; fireBtn.classList.toggle('clutch', on); fireBtn.textContent = on ? 'Clutch' : 'Fire'; }
    if (!on) return;
    const t = document.body.classList.contains('touch') ? 'JAMMED: hold' : kind === 'pad' ? 'JAMMED: hold LT' : 'JAMMED: hold SHIFT';
    if (line.firstChild.textContent !== t) line.firstChild.textContent = t;
    line.lastChild.firstChild.style.transform = `scaleX(${Math.min(1, (g.jam?.hold || 0) / EASY.hold).toFixed(3)})`;
  }
  return {
    // the mount in hand is jammed: the lever has the keys and the left stick
    get active() { return active; },
    // the clutch and the lever without a hand on them, for the test hook
    get easy() { return shownEasy; }, foot(on) { finger = !!on; if (on) kind = 'touch'; }, lever(dir) { asked = dir; },
    // the clutch is down: the mouse moves the lever and not the guns
    get takesMouse() { return active && held(); },
    update(dt, firing) {
      const g = gun();
      const on = S.mode === 'play' && flying() && !coopOn() && S.moving <= 0 && g.locked, plain = guard();
      if (plain || shownEasy) easy(plain && on, g);
      if (plain) {
        active = false; asked = null; box.hidden = true; if (!film.paused) film.pause();
        if (S.mode !== 'play') letGo();
        if (!on) return null;
        pad(); asked = null;
        if (!g.jam) sound.jam('dead');
        const by = workEasy(g, held(), firing, dt, sound); if (by) easy(false, g);
        return by;
      }
      if (on && !active) { asked = null; drag = {x: 0, y: 0}; badT = 0; }
      active = on;
      if (!on) {
        if (!box.hidden) { box.hidden = true; film.pause(); }
        if (S.mode !== 'play') letGo();
        rmb = false; wasFiring = firing;
        return;
      }
      S.zoom = false;
      pad();
      const fresh = !g.jam;
      if (fresh || shown !== g) { shown = g; if (fresh) film.currentTime = 0; const m = g.jam; knob = [...(m?.step ? PATH[m.step - 1].at : HOME)]; }
      if (firing && !wasFiring && !fresh) sound.jam('dead');
      if (fresh) sound.jam('dead');
      wasFiring = firing;
      box.hidden = false;
      if (film.paused && !asking && !filmDead) {
        asking = true;
        film.play().then(() => { asking = false; }, (e) => { asking = false; if (e.name !== 'AbortError') filmFail(e); });
      }
      const dir = asked;
      asked = null;
      badT = Math.max(0, badT - dt);
      if (workJam(g, held(), dir, dt, sound)) { box.hidden = true; film.pause(); active = false; shown = null; return; }
      if (dir && g.jam.last === 'grind') {
        badT = 0.8;
        box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
      }
      draw(g.jam, dt);
    },
  };
}
