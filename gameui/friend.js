// CHALLENGE A FRIEND for the camera games, on top of gameui/challenge.js: the link carries the game, the seed, the score to beat and how it was played (TOUCH or CAMERA).
// Everything from a link is shown as text only.
import * as Ch from './challenge.js';
const HOW = { TOUCH: 'by touch', CAMERA: 'with the camera' }, how = (l) => (HOW[l] ? ' ' + HOW[l] : '');
export function friend(game, title) {
  const c = Ch.fromHash(location.hash), chal = c.ok && c.g === game ? c : null; let data = null, label = '';
  addEventListener('hashchange', () => location.reload());
  if (chal) { const d = document.createElement('div'); d.id = 'dare'; d.style.cssText = 'font-size:clamp(20px,5.4vw,30px);letter-spacing:.04em;color:#fff2a0;margin:0 16px;text-shadow:0 2px 6px #000'; d.textContent = `A FRIEND SCORED ${Ch.fmt(chal.p)}${how(chal.l).toUpperCase()}. CAN YOU BEAT IT?`; document.querySelector('#menu h1').after(d); }
  const b = document.createElement('button'); b.id = 'chal'; b.className = 'btn alt'; b.hidden = true;
  b.onclick = async () => { const r = await Ch.share({ base: location.href, title, data }); if (r === 'copied' || r === 'failed') { b.textContent = r === 'copied' ? 'LINK COPIED' : 'SHARING IS NOT AVAILABLE'; setTimeout(() => { b.textContent = label; }, 2500); } };
  return {
    chal, seed: (fresh) => (chal ? chal.s : fresh),
    // after a round: shows the button inside `row`; answering a friend alone returns the verdict to show, else null
    over(row, { score, seed, cam, solo }) {
      const asked = !!chal && solo; data = { g: game, s: seed, p: score, r: '', l: cam ? 'CAMERA' : 'TOUCH' };
      label = asked ? 'SEND YOUR SCORE BACK' : 'CHALLENGE A FRIEND'; b.textContent = label; b.hidden = !score && !asked; b.classList.toggle('alt', !asked); row.append(b);
      const dare = document.getElementById('dare'); if (dare) dare.hidden = true;
      return asked ? { head: Ch.outcome(score, chal).text, line: `YOU: ${Ch.fmt(score)}${how(data.l)}   FRIEND: ${Ch.fmt(chal.p)}${how(chal.l)}` } : null;
    },
  };
}
