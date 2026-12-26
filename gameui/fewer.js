// The title screen of the camera games shows three big buttons: PLAY WITH CAMERA, PLAY ON TOUCH (one player) and MORE. Two to four players on touch and the CPU rivals stand behind MORE.
// Call it once after rivalButton(). The screen after a round has its own three (again.js, endstage.js); the style is in menu.css.
export function fewer() {
  const $ = (i) => document.getElementById(i), menu = $('menu'), cam = $('cam'), cnt = $('cnt'); if (!menu || !cam || !cnt) return;
  const one = () => cnt.querySelector('[data-n="1"]').click(), E = window.__early;
  if (E && $('touch1')) { $('touch1').onclick = one; setTimeout(E.ready); return; }   // early.js made the buttons already; a tap that came too early is done once the page's own script has run to its end
  if ($('tmore')) return;
  const mk = (id, text, fn) => { const b = document.createElement('button'); b.type = 'button'; b.id = id; b.className = 'btn alt'; b.textContent = text; b.onclick = fn; return b; };
  const more = mk('tmore', 'MORE', () => { more.textContent = menu.classList.toggle('tmore') ? 'BACK' : 'MORE'; });
  cam.after(mk('touch1', 'PLAY ON TOUCH', one)); menu.append(more);
}
