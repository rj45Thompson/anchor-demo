// Engine restart mini-game (prototype, behind an option: ?restart, or T to switch it on and off; remembered).
// When an engine malfunctions the crew says so and a gauge comes up: a needle sweeps and R (or a tap on the gauge) stops it.
// In the green the engine catches; outside it, the engine is lost. Left alone it runs out of time and is lost. With the option off, a
// malfunction restarts by itself with a chance (rules.js), so nobody has to play it.
import {restartEngine, ENG_WORD} from './rules.js';

const KEY = 'dday-restart';
export function makeRestart({S, battle, call}) {
  let on = location.search.includes('restart') || (() => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } })();
  const css = document.createElement('style');
  css.textContent = `#restart { position: absolute; left: 50%; top: 11%; transform: translateX(-50%); width: min(360px, 60vw); border: 12px solid transparent; border-image: url(art/panel.png) 34 fill / 12px; padding: 2px 8px 6px; text-align: center; pointer-events: auto; touch-action: manipulation; display: none; }
    #restart.on { display: block; }
    #restart b { display: block; font: 13px var(--stencil); font-weight: 400; letter-spacing: .2em; color: var(--amber); }
    #restart i { display: block; position: relative; height: 18px; margin: 6px 0 4px; background: #0b0c08; border: 2px solid #8a7640; }
    #restart u { position: absolute; top: 0; bottom: 0; background: #4f8a3a99; }
    #restart s { position: absolute; top: -3px; bottom: -3px; width: 4px; margin-left: -2px; background: #ffd27a; text-decoration: none; }
    #restart span { font-size: 13px; letter-spacing: .06em; color: var(--paper); }`;
  const box = document.createElement('div');
  box.id = 'restart';
  box.innerHTML = '<b></b><i><u></u><s></s></i><span></span>';
  document.head.append(css);
  document.querySelector('#hud').append(box);
  const [title, bar, hint] = [box.querySelector('b'), box.querySelector('i'), box.querySelector('span')];
  const [zone, needle] = [box.querySelector('u'), box.querySelector('s')];
  let k = -1, t = 0, lo = 0.4, hi = 0.6;
  const stop = () => {
    const b = battle(); if (k < 0) return;
    const x = 0.5 - 0.5 * Math.cos(t * 4.2), ok = x >= lo - 0.03 && x <= hi + 0.03, n = k;
    k = -1; box.classList.remove('on');
    const ev = []; restartEngine(b, n, ok, ev);
    for (const e of ev) call(e.to === 'ok' ? 'TOP' : 'PILOT', e.to === 'ok' ? `Engine ${ENG_WORD[n]} is running again.` : `Lost engine ${ENG_WORD[n]}, emergency!`);
    if (ok) S.restarted = (S.restarted || 0) + 1;
  };
  addEventListener('keydown', (e) => {
    if (S.mode !== 'play') return;
    if (e.code === 'KeyT' && !e.repeat) { on = !on; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* not kept */ } battle().manual = on; call('PILOT', on ? 'Restart drill on: you work the engines. T to turn it off.' : 'Restart drill off: engines restart by themselves.'); }
    if (e.code === 'KeyR' && !e.repeat && k >= 0) { e.preventDefault(); stop(); }
  });
  box.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (k >= 0) stop(); });
  return {
    get on() { return on; },
    // one frame: bring the gauge up for the first engine in trouble, sweep the needle, drop it when the engine is settled
    update(dt) {
      const b = battle();
      b.manual = on;
      const m = on ? b.eng.findIndex((e) => e.s === 'mal') : -1;
      if (m < 0) { if (k >= 0) { k = -1; box.classList.remove('on'); } return; }
      if (m !== k) {
        k = m; t = 0;
        const w = 0.2 + b.engRnd() * 0.04; lo = 0.35 + b.engRnd() * 0.3; hi = lo + w;
        zone.style.left = lo * 100 + '%'; zone.style.width = (hi - lo) * 100 + '%';
        title.textContent = `ENGINE ${ENG_WORD[k].toUpperCase()}: RESTART`;
        hint.textContent = document.body.classList.contains('touch') ? 'Tap in the green' : 'R in the green';
        box.classList.add('on');
      }
      t += dt;
      needle.style.left = (0.5 - 0.5 * Math.cos(t * 4.2)) * 100 + '%';
    },
  };
}
