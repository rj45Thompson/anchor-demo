// core/loading/loading.js - ONE call puts a loading screen in a game:
//   import { Loading } from '../core/loading/loading.js';
//   const L = Loading.show({ steps: [{id:'files', weight:6}, {id:'models', weight:3}, {id:'first', weight:1}],
//                            look: {font:'Cinzel', color:'#ffe9a8', bg:'#120c04', fill:'#e0a020', plate:'../ogtd/assets/ui/panel.webp'},
//                            film: {still:'film/still.webp', land:'film/land.mp4', port:'film/port.mp4', lines:['HOLD TO GUARD','AIM AT THE BOATS']} });
//   L.progress('files', 0.4);  L.done('models');  ...  L.ready();   // ready() = the game answers to a tap now: 100 and it fades
//   L.fail('The island did not download.', () => reload())          // plain words + TRY AGAIN
// Rules: LOADING_ORDER.md. Numbers: model.js. No emoji, no gradients, no pills: square blocks, the game's own plate/colours/font.
import { LoadingModel, fetchAll, filmAllowed, filmEnv, tipAt } from './model.js';
export { LoadingModel, fetchAll, filmAllowed, filmEnv, tipAt };

const CSS = `
.ldg{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2vmin;background:var(--ldg-bg,#111);color:var(--ldg-color,#fff);font-family:var(--ldg-font,system-ui,sans-serif);text-align:center;opacity:1;transition:opacity .35s}
.ldg.ldg-out{opacity:0;pointer-events:none}
.ldg video,.ldg .ldg-still{width:min(84vw,calc(60vh*16/9));aspect-ratio:16/9;object-fit:cover;display:block;background:#000}
@media (orientation:portrait){.ldg video,.ldg .ldg-still{width:min(60vw,calc(46vh*9/16));aspect-ratio:9/16}}
.ldg-film{position:relative}.ldg-film video{position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity .4s}.ldg-film video.on{opacity:1}
.ldg-tip{min-height:1.4em;font-size:max(14px,2.6vmin);letter-spacing:.08em;text-transform:uppercase}
.ldg-pct{font-size:max(44px,12vmin);font-weight:900;line-height:1;font-variant-numeric:tabular-nums}
.ldg-bar{width:min(80vw,640px);height:max(18px,3.4vmin);border:max(3px,.5vmin) solid var(--ldg-color,#fff);box-sizing:border-box;position:relative;overflow:hidden}
.ldg-bar.ldg-plate{border-style:solid;border-color:transparent;border-width:var(--ldg-pw,12px);border-image-source:var(--ldg-plate,none);border-image-slice:var(--ldg-ps,52) fill;border-image-width:var(--ldg-pw,12px);border-image-repeat:stretch;padding:0;height:var(--ldg-bh,max(44px,7vmin))}
.ldg-fill{height:100%;width:0;background:var(--ldg-fill,#e0a020);transition:width .25s linear}
.ldg-work .ldg-fill::after{content:"";position:absolute;top:0;bottom:0;width:12%;left:-12%;background:var(--ldg-bg,#111);opacity:.45;animation:ldg-run 1.1s steps(8) infinite}
@keyframes ldg-run{to{left:100%}}
.ldg-label{font-size:max(14px,2.8vmin);letter-spacing:.14em}
.ldg-err{max-width:80vw;font-size:max(16px,3vmin)}
.ldg-btn{font:inherit;color:inherit;background:var(--ldg-fill,#e0a020);border:0;padding:1.6vmin 4vmin;min-height:48px;cursor:pointer}
@media (prefers-reduced-motion:reduce){.ldg-work .ldg-fill::after{animation:none}}`;

export const Loading = {
  /** Build the screen, return the controller. look.plate = a panel picture (nine-slice) like the game's own menus. */
  show({ steps, look = {}, film = null, mount, stallMs, secondVisit = false, expectedMs = Infinity } = {}) {
    const doc = document, root = doc.createElement('div'); root.className = 'ldg'; root.setAttribute('role', 'progressbar'); root.setAttribute('aria-live', 'polite');
    const st = doc.createElement('style'); st.textContent = CSS; root.appendChild(st);
    const s = root.style; if (look.font) s.setProperty('--ldg-font', look.font + ',system-ui,sans-serif'); if (look.color) s.setProperty('--ldg-color', look.color);
    if (look.bg) s.setProperty('--ldg-bg', look.bg); if (look.fill) s.setProperty('--ldg-fill', look.fill);
    if (look.plate) s.setProperty('--ldg-plate', 'url(' + look.plate + ')');
    if (look.plateSlice) s.setProperty('--ldg-ps', look.plateSlice); if (look.plateWidth) s.setProperty('--ldg-pw', look.plateWidth); if (look.barHeight) s.setProperty('--ldg-bh', look.barHeight);
    const el = (cls, tag = 'div') => { const e = doc.createElement(tag); e.className = cls; return e; };
    const model = new LoadingModel(steps, { stallMs });
    const filmBox = el('ldg-film'), tip = el('ldg-tip'), pct = el('ldg-pct'), bar = el('ldg-bar' + (look.plate ? ' ldg-plate' : '')), fill = el('ldg-fill'), label = el('ldg-label'), err = el('ldg-err'), btn = el('ldg-btn', 'button');
    bar.appendChild(fill); btn.textContent = 'TRY AGAIN'; err.hidden = btn.hidden = true;
    root.append(filmBox, tip, pct, bar, label, err, btn); (mount || doc.body).appendChild(root);
    let video = null, tipTimer = 0, t0 = Date.now(), filmStarted = false;
    const stopFilm = () => { clearInterval(tipTimer); if (video) { try { video.pause(); } catch {} video.removeAttribute('src'); video.load(); video.remove(); video = null; } };
    const render = () => { const p = model.percent; pct.textContent = p + '%'; fill.style.width = p + '%'; root.setAttribute('aria-valuenow', p); label.textContent = model.label; root.classList.toggle('ldg-work', model.stalled);
      err.hidden = btn.hidden = !model.error; if (model.error) err.textContent = model.error.words; };
    model.onChange(render); render();
    const poll = setInterval(render, 500);   // "STILL WORKING" appears without any progress call
    btn.onclick = () => { const r = model.error && model.error.retry; model.clearError(); if (r) r(); };
    // the film: only after the still and the game's first files, low priority, never when it could slow loading down
    if (film && film.still) {
      const still = el('ldg-still', 'img'); still.src = film.still; still.alt = ''; filmBox.appendChild(still);
      tipTimer = setInterval(() => { tip.textContent = tipAt(film.lines, Date.now() - t0); }, 500); tip.textContent = tipAt(film.lines, 0);
      const maybe = () => { if (filmStarted || model.isReady || model.error) return; if (!filmAllowed({ secondVisit, expectedMs, ...filmEnv(window) })) return;
        if (model.step(steps[0].id).f < 1) return;   // wait for the game's first files
        filmStarted = true; const v = doc.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto';
        const portrait = window.matchMedia && matchMedia('(orientation:portrait)').matches; v.src = portrait ? film.port : film.land;
        v.addEventListener('canplay', () => { v.classList.add('on'); v.play().catch(() => {}); }, { once: true }); filmBox.appendChild(v); video = v; };
      model.onChange(maybe); maybe();
    } else filmBox.hidden = true;
    return {
      model, el: root,
      progress: (id, f) => model.progress(id, f), done: (id) => model.done(id),
      /** download files with real byte progress into a step: await L.fetch('files', [urls]) */
      fetch: (id, files) => fetchAll(files, (f) => model.progress(id, f)),
      ready() { model.ready(); stopFilm(); clearInterval(poll); root.classList.add('ldg-out'); setTimeout(() => root.remove(), 450); },
      fail: (words, retry) => model.fail(words, retry), remove() { stopFilm(); clearInterval(poll); root.remove(); },
    };
  },
};
