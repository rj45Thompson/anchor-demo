// The level-end pieces any game can reuse: a wooden sign with stars that drop onto it, a place for the winner in the middle of the picture,
// and the CSS for an end screen with no veil (buttons stay where the game puts them, only restyled). Nothing here runs unless a game imports it.
const CSS = `
.scene{background:none!important;pointer-events:none;justify-content:flex-end!important;padding-bottom:4vh;gap:10px!important}
.scene>*{pointer-events:auto}
.scene .title,.scene .lbl.hide{display:none}
.scene .endbtn{opacity:0;animation:endbtn .35s .45s forwards}
@keyframes endbtn{to{opacity:1}}
.endsign{padding:12px 26px 8px;text-align:center;border:5px solid #4e2a12;border-radius:12px;background:#a56a3a;box-shadow:0 5px 0 #4e2a12,0 10px 18px rgba(0,0,0,.35);color:#ffe9b0;font:700 24px "Chakra Petch",sans-serif;text-shadow:0 2px 0 #3a1c08}
.endsign.plain{padding:0;border:0;background:none;box-shadow:none;text-shadow:none}
.endsign .stars{display:flex;gap:10px;justify-content:center}
.endsign .st{width:54px;height:52px;opacity:0;transform:translateY(-300px) scale(1.6);animation:enddrop .5s cubic-bezier(.3,1.5,.5,1) forwards}
@keyframes enddrop{0%{opacity:0;transform:translateY(-300px) scale(1.6)}60%{opacity:1}100%{opacity:1;transform:none}}
.endsign .txt{margin-top:6px;opacity:0;animation:endbtn .4s .9s forwards}
@media (min-aspect-ratio:11/10){.scene{zoom:.78;padding-left:62vw!important;padding-bottom:0!important;justify-content:center!important}}
`;
export function endCss() { if (document.getElementById('endscene-css')) return; const s = document.createElement('style'); s.id = 'endscene-css'; s.textContent = CSS; document.head.appendChild(s); }
/* put the sign at the top of `parent` (a column of buttons); stars drop one after another, each with a rising note from tone(freq) */
export function endSign(parent, { stars = 3, text = '', tone = null, delay = .6, layout = true, plain = false, missing = '#4a3326', step = .4 } = {}) {   // plain: no sign of our own, just the stars and text: the game draws its own sign and the caller positions this over it
  endCss(); clearEnd(parent); if (layout) parent.classList.add('scene');
  const el = document.createElement('div'); el.className = 'endsign' + (plain ? ' plain' : ''); el.id = 'endsign';
  const poly = (on) => '<polygon points="12,1 15,8 23,9 17,14 19,22 12,18 5,22 7,14 1,9 9,8" fill="' + (on ? '#ffc933' : missing) + '" stroke="#4e2a12" stroke-width="1.4" stroke-linejoin="round"/>';
  el.innerHTML = '<div class="stars">' + [0, 1, 2].map(i => '<svg class="st" style="animation-delay:' + (delay + i * step) + 's" viewBox="0 0 24 23" shape-rendering="crispEdges">' + poly(i < stars) + '</svg>').join('') + '</div><div class="txt">' + text + '</div>';
  parent.insertBefore(el, parent.firstChild);
  if (tone) for (let i = 0; i < stars; i++) setTimeout(() => { try { tone(660 * Math.pow(1.26, i)); } catch (e) { /* silence is fine */ } }, (delay + .15 + i * step) * 1000);
  return el;
}
export function clearEnd(parent) { const o = document.getElementById('endsign'); if (o) o.remove(); parent.classList.remove('scene'); }
export const ease = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
/* a point in the world that lies at screen position (nx, ny) in -1..1, `dist` in front of the camera */
export function ndcPoint(cam, nx, ny, dist) { const V = cam.position.constructor, v = new V(nx, ny, .5).unproject(cam); return cam.position.clone().add(v.sub(cam.position).normalize().multiplyScalar(dist)); }
/* the scale at which an object `height` tall fills `fill` of the picture height at distance `dist` */
export function fitScale(cam, height, fill, dist) { return fill * 2 * dist * Math.tan(cam.fov * Math.PI / 360) / height; }
