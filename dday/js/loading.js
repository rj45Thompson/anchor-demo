// While the game loads: a few seconds of real film, a B-17 crewman having a smoke, and the word LOADING with a bar. There is nothing to skip
// yet, so no button: CONTINUE appears when the game is ready. The film goes when the game is ready and it has played through once, at once
// on CONTINUE, and by itself if the film will not play. It never holds up a game it cannot entertain.
import {seenFilm, markFilm} from './seen.js';
const SRC = new URL('../video/smoke.mp4', import.meta.url).href;

export function loadingClip() {
  if (new URLSearchParams(location.search).has('noclip') || seenFilm('load')) return {loaded() {}, drop() {}};
  const css = document.createElement('style');
  css.textContent = `#smoke { position: fixed; inset: 0; z-index: 70; background: #070807; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1.6vh; }
    #smoke video { width: min(760px, 88vw, 84vh); aspect-ratio: 4 / 3; object-fit: cover; background: #000; border: 18px solid transparent; border-image: url(art/panel.png) 34 fill / 18px; filter: sepia(.16) contrast(1.06); }
    #smoke b { font: 400 22px var(--stencil); letter-spacing: .2em; color: var(--amber); }
    #smoke p { font: 12px var(--type); letter-spacing: .06em; color: #8d897b; text-align: center; padding: 0 12px; }
    #smoke .btn { position: absolute; right: 2vw; bottom: 2vh; font-size: 16px; }
    #smoke .btn[hidden] { display: none; }
    #smoke .bar { width: min(420px, 70vw); height: 10px; border: 2px solid #8a7640; background: #0b0c08; overflow: hidden; position: relative; }
    #smoke .bar u { position: absolute; top: 0; bottom: 0; width: 34%; background: linear-gradient(90deg, #6b4a14, #e0902a, #6b4a14); animation: sweep 1.3s ease-in-out infinite alternate; }
    #smoke.ready .bar u { width: 100%; animation: none; left: 0; }
    @keyframes sweep { from { left: -4%; } to { left: 70%; } }
    @media (max-height: 560px) { #smoke { gap: 4px; } #smoke video { width: min(88vw, 84vh); border-width: 10px; border-image-width: 10px; } #smoke b { font-size: 14px; } #smoke video { width: min(88vw, 76vh); } }`;
  const box = document.createElement('div');
  box.id = 'smoke';
  box.innerHTML = '<video muted loop playsinline preload="auto"></video><b>Loading…</b><i class="bar"><u></u></i><p>Real film: a B-17 crewman has a smoke. “The Memphis Belle: A Story of a Flying Fortress” (USAAF, 1944) · US National Archives · public domain</p><button class="btn" type="button" hidden>Continue</button>';
  document.head.append(css);
  document.body.append(box);
  const v = box.querySelector('video');
  // a browser asks for the picture of a hidden button only once it is shown: CONTINUE stood there as bare text until its plate came
  const plate = new Image(); plate.src = new URL('../art/btn.png', import.meta.url).href; const plated = Promise.race([plate.decode().catch(() => {}), new Promise((r) => setTimeout(r, 12000))]);
  let ready = false, seen = false, gone = false, timer = 0;
  const drop = () => {
    if (gone) return;
    gone = true; clearTimeout(timer);
    v.pause(); v.removeAttribute('src'); v.load();
    box.remove(); css.remove();
    removeEventListener('keydown', key, true);
  };
  const maybe = () => { if (ready && seen) drop(); };
  const fail = (e) => { if (gone) return; console.warn('D-Day: the loading film did not play', e); drop(); };
  // keys belong to the film while it is up, or Enter would start a run behind it
  const key = (e) => {
    e.stopImmediatePropagation();
    if (ready && !e.repeat && ['Space', 'Enter', 'NumpadEnter', 'Escape'].includes(e.code)) { e.preventDefault(); drop(); }
  };
  addEventListener('keydown', key, true);
  box.querySelector('.btn').onclick = drop;
  v.muted = true;
  v.addEventListener('error', () => fail(v.error));
  v.addEventListener('playing', () => {
    clearTimeout(timer); markFilm('load');
    timer = setTimeout(() => { seen = true; maybe(); }, 5600);
  }, {once: true});
  timer = setTimeout(() => fail('no picture after 6 s'), 6000);
  v.src = SRC;
  v.play().catch(fail);
  return {loaded() {
    ready = true; box.classList.add('ready');
    box.querySelector('b').textContent = 'Ready';
    plated.then(() => { box.querySelector('.btn').hidden = false; });
    maybe();
  }, drop};
}
