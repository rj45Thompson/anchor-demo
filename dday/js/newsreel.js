// The newsreel: real 1944 combat film, shown once between "Man the guns" and the run. Any way it ends, the run starts.
import {seenFilm, markFilm} from './seen.js';
let justSeen = -1e9;
export const filmed = () => performance.now() - justSeen < 3000;   // the newsreel has just ended
const SRC = new URL('../video/raid-cut.mp4', import.meta.url).href;
const VOL = {quiet: 0.16, normal: 0.28, loud: 0.4};   // as loud as the turret it leads into: -27.6 (js/sound.js, HOUSE)
// a 10 s cut of the film (flak over the clouds, the gunner, his gun, a bomber going down); a tap on it goes straight into the turret
const CUT = {from: 0, to: 10.2};

export function makeNewsreel({S, sound, lock, start, pause}) {
  if (new URLSearchParams(location.search).has('noclip')) return {play: start, skip() {}};
  // a repeat visit goes straight to the guns: the film plays once per device (?film plays it again)
  if (seenFilm('reel')) return {play: start, skip() {}};
  const css = document.createElement('style');
  css.textContent = `#reel { position: fixed; inset: 0; z-index: 60; background: #000; display: none; }
    body[data-mode=clip] #reel { display: block; }
    #reel video { position: absolute; left: 0; top: 7vh; width: 100%; height: 82vh; object-fit: contain; }
    #reel footer { position: absolute; left: calc(env(safe-area-inset-left) + 14px); right: calc(env(safe-area-inset-right) + 2vw); bottom: calc(env(safe-area-inset-bottom) + 1.5vh); display: flex; align-items: center; gap: 14px; }   /* side by side: the button lay on the source line on a phone */
    #reel p { flex: 1; margin: 0; text-align: center; font: 12px "Special Elite", monospace; letter-spacing: .06em; color: #8d897b; }
    body.touch #reel p { text-align: left; }
    #reel .btn { flex: none; font-size: 16px; }`;
  const box = document.createElement('div');
  box.id = 'reel';
  box.innerHTML = '<video playsinline preload="auto"></video><footer><p>Real combat film, 1943: “The Memphis Belle: A Story of a Flying Fortress” (USAAF, 1944) · US National Archives · public domain</p><button class="btn" type="button">Skip</button></footer>';
  document.head.append(css);
  document.body.append(box);
  const v = box.querySelector('video');
  v.src = SRC;
  let t0 = 0, watchdog = 0;
  const on = () => S.mode === 'clip';
  const armed = () => on() && performance.now() - t0 > 400;
  function finish(gesture) {
    if (!on()) return;
    if (gesture) markFilm('intro');   // a tap or a key on the film also skips the flyover: one tap, straight into the turret
    clearTimeout(watchdog); justSeen = performance.now();
    v.pause();
    S.mode = 'title';
    start();
    // pointer lock needs a click or a key: without one the run waits on the standing-by card
    if (!gesture) setTimeout(() => { if (S.mode === 'play' && !document.pointerLockElement && !S.pad && !document.body.classList.contains('touch')) pause(); }, 500);
  }
  function fail(e) {
    if (!on()) return;
    console.error('D-Day: the newsreel did not play, starting the run', e);
    finish(false);
  }
  function play() {
    if (on()) return;
    if (seenFilm('reel')) return start();   // seen a moment ago, in this same sitting
    document.activeElement?.blur?.();
    S.mode = 'clip';
    document.body.dataset.mode = 'clip';
    t0 = performance.now(); markFilm('reel');
    sound.wake(); sound.mood('paused');
    // the mouse is taken now, on the click, so it is already held when the film runs out
    lock();
    if (v.error) return fail(v.error);
    v.currentTime = CUT.from;
    v.muted = sound.muted; v.volume = VOL[sound.volume] ?? 0.7;
    v.play().catch((e) => {
      if (!on()) return;
      if (e.name !== 'NotAllowedError') return fail(e);
      v.muted = true;
      v.play().catch(fail);
    });
    watchdog = setTimeout(() => { if (v.currentTime < CUT.from + 0.2) fail('no picture after 8 s'); }, 8000);
  }
  v.addEventListener('ended', () => finish(false));
  v.addEventListener('error', () => fail(v.error));
  v.addEventListener('timeupdate', () => { if (!sound.muted !== !v.muted) v.muted = sound.muted; if (on() && v.currentTime >= CUT.to) finish(false); });
  addEventListener('mousedown', (e) => {
    if (!on()) return;
    e.stopImmediatePropagation();
    if (armed()) finish(true);
  }, true);
  addEventListener('keydown', (e) => {
    if (!on() || !['Space', 'Enter', 'NumpadEnter', 'Escape'].includes(e.code)) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (armed() && !e.repeat) finish(e.code !== 'Escape');
  }, true);
  // under pointer lock the browser keeps Esc for itself: losing the lock is the Esc
  document.addEventListener('pointerlockchange', () => { if (on() && !document.pointerLockElement) finish(false); });
  return {play, skip() { if (armed()) finish(false); }};
}
