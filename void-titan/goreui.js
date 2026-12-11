// UC-SBF23: the GORE meter and the WIPER on the screen (the maths and the stored level live in goremeter.js; this file is the DOM).
//   #gore       a vertical slider on the right edge of the fight HUD. Drag it, tap the track, or use Up/Down/Home/End on it. 100 = max (the default).
//   #goreWipe   the windshield-wiper button above the slider, shown only while the meter is at FULL. The Q key and gamepad Back press it too.
//   #stGore     the same level as a slider on the SETTINGS screen; both redraw from the one 'sbf-settings' event.
//   #wiper      the blade: an arm pivoting under the bottom edge, drawn while a sweep runs; each frame it tells the lens (screenblood.js wipe) which
//               sector it just passed.
import {getGore, setGore, isFull, wipeAngle, wipeReach, WIPE_S, WIPE_COOLDOWN, WIPE_PIVOT} from './goremeter.js';
import {sfx} from './sfx.js';

export function createGoreUI({getLens, active = () => true}) {
  const $ = (s) => document.querySelector(s);
  const hud = $('#hud'), root = document.createElement('div');
  root.id = 'gore';
  root.innerHTML = '<button id="goreWipe" type="button" aria-label="Wipe the blood off the screen (Q)" title="Wipe the screen (Q)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20 A 17 17 0 0 1 21 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M12 20 L5.5 8.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="20" r="1.8" fill="currentColor"/></svg></button>'
    + '<div id="goreTrack" role="slider" tabindex="0" aria-label="Gore" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100"><i id="goreFill"></i><b id="goreThumb"></b></div>'
    + '<div id="goreLab">GORE</div>';
  hud.appendChild(root);
  const arm = document.createElement('div'); arm.id = 'wiper'; arm.hidden = true; arm.innerHTML = '<i></i>'; document.body.appendChild(arm);
  const track = $('#goreTrack'), fill = $('#goreFill'), thumb = $('#goreThumb'), btn = $('#goreWipe'), st = $('#stGore'), stVal = $('#stGoreVal');

  function draw() {
    const L = getGore(), pct = Math.round(L * 100);
    fill.style.height = pct + '%'; thumb.style.bottom = `calc(${pct}% - 7px)`;
    track.setAttribute('aria-valuenow', pct); track.setAttribute('aria-valuetext', pct + ' percent');
    root.classList.toggle('full', isFull(L)); btn.hidden = !isFull(L);
    if (st && +st.value !== pct) st.value = pct;
    if (stVal) stVal.textContent = pct + '%';
  }
  addEventListener('sbf-settings', draw);

  // slider: pointer capture, value from the pointer's height on the track
  let drag = null;
  const fromPointer = (e) => { const r = track.getBoundingClientRect(), v = 1 - (e.clientY - r.top) / r.height; setGore(v > .97 ? 1 : v < .03 ? 0 : v); };   // the ends snap, so max and 0 are easy to hit with a thumb
  track.addEventListener('pointerdown', (e) => { e.preventDefault(); drag = e.pointerId; try { track.setPointerCapture(drag); } catch (_) { } fromPointer(e); });
  track.addEventListener('pointermove', (e) => { if (e.pointerId === drag) fromPointer(e); });
  const end = (e) => { if (e.pointerId === drag) drag = null; };
  track.addEventListener('pointerup', end); track.addEventListener('pointercancel', end);
  track.addEventListener('keydown', (e) => {
    const d = {ArrowUp: .05, ArrowRight: .05, ArrowDown: -.05, ArrowLeft: -.05, PageUp: .2, PageDown: -.2}[e.code];
    if (d !== undefined) setGore(Math.round((getGore() + d) * 100) / 100); else if (e.code === 'Home') setGore(0); else if (e.code === 'End') setGore(1); else return;
    e.preventDefault(); e.stopPropagation();
  });
  if (st) st.addEventListener('input', () => setGore(+st.value / 100));

  // the wiper. nowS: the sweep's clock; polish/tools/shot_gore_meter.py sets globalThis.__sbfWipeNow to hold the blade mid-sweep for a frame
  const nowS = () => (globalThis.__sbfWipeNow ? globalThis.__sbfWipeNow() : performance.now() / 1000);
  let sweep = null, cool = 0, lastT = 0;
  function wipe() {
    if (!isFull(getGore()) || sweep || nowS() < cool || !active()) return false;
    sweep = {t0: nowS(), a: Math.PI};
    sfx.play('wiper'); sfx.play('wiper_sq');
    arm.hidden = false; requestAnimationFrame(tick); return true;
  }
  function tick() {
    if (!sweep) return;
    const t = nowS() - sweep.t0, a1 = wipeAngle(t), lens = getLens();
    if (lens) lens.wipe(sweep.a, a1);
    sweep.a = a1;
    const asp = innerWidth / innerHeight, L = wipeReach(asp) * innerHeight;   // px
    arm.style.cssText = `left:${WIPE_PIVOT[0] * 100}vw;bottom:${WIPE_PIVOT[1] * 100}vh;height:${L}px;transform:rotate(${(Math.PI / 2 - a1) * 180 / Math.PI}deg)`;
    if (t >= WIPE_S) { if (lens) lens.wipe(sweep.a, 0); sweep = null; arm.hidden = true; cool = nowS() + WIPE_COOLDOWN; return; }
    requestAnimationFrame(tick);
  }
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); wipe(); });
  btn.addEventListener('keydown', (e) => { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); e.stopPropagation(); wipe(); } });
  addEventListener('keydown', (e) => { if (e.code === 'KeyQ' && e.target.tagName !== 'INPUT' && !e.repeat) wipe(); });
  draw();
  return {wipe, draw, get sweeping() { return !!sweep; }};
}
