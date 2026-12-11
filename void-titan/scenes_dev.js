// UC-SBF23 dev flag: ?scene=hall|bets|trainer shows one shop-family backdrop alone (no menus), behind a stand-in card laid out like the real
// screens' CSS (side card on a wide window, a scrolling sheet along the bottom on a tall one), so the framing can be shot and judged without
// the DOM screens. ?card=0 leaves the card out. ?boss=knight picks the boss shown beyond the betting window.
import { mountHall } from './hall3d.js';
import { mountBets } from './bets3d.js';
import { mountTrainer } from './trainer3d.js';

export function runSceneDev(view) {
  const q = new URLSearchParams(location.search), which = q.get('scene');
  const st = document.createElement('style');
  st.textContent = `body>*:not(#view):not(#devScene){display:none!important}
#devScene{position:fixed;inset:0;display:flex;align-items:center;justify-content:flex-end;padding:0 3vw;pointer-events:none;font:700 14px sans-serif;color:#e8e0ff}
#devScene .in{width:min(40vw,520px);height:min(66vh,520px);background:#0b0620d9;border:2px solid #7c5cff;border-radius:14px;box-sizing:border-box;padding:14px;pointer-events:auto}
@media (max-width:900px) and (min-width:641px){#devScene .in{max-width:64vw}}
@media (max-aspect-ratio:5/4){#devScene{align-items:flex-end;justify-content:center;padding:0 0 6px}#devScene .in{width:min(96vw,680px);height:44dvh;max-height:62dvh}}`;
  document.head.appendChild(st);
  const el = document.createElement('div'); el.id = 'devScene';
  if (q.get('card') !== '0') el.innerHTML = '<div class="in">' + String(which).toUpperCase() + ' CARD (stand-in)</div>';
  document.body.appendChild(el);
  const s = which === 'hall' ? mountHall(view, el) : which === 'bets' ? mountBets(view, el, q.get('boss') || 'knight') : which === 'trainer' ? mountTrainer(view, el) : null;
  if (!s) throw new Error('?scene= must be hall, bets or trainer');
  window.__sbfScene = s; return s;
}
