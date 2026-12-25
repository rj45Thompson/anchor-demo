// The title screen of the camera games shows three big buttons: PLAY WITH CAMERA, PLAY ON TOUCH (one player) and MORE. Two to four players on touch and the CPU rivals stand behind MORE.
// Call it once after rivalButton(). The screen after a round has its own three (again.js, endstage.js); the style is in menu.css.
export function fewer() {
  const $ = (i) => document.getElementById(i), menu = $('menu'), cam = $('cam'), cnt = $('cnt'); if (!menu || !cam || !cnt || $('tmore')) return;
  const mk = (id, text, fn) => { const b = document.createElement('button'); b.type = 'button'; b.id = id; b.className = 'btn alt'; b.textContent = text; b.onclick = fn; return b; };
  const more = mk('tmore', 'MORE', () => { more.textContent = menu.classList.toggle('tmore') ? 'BACK' : 'MORE'; });
  cam.after(mk('touch1', 'PLAY ON TOUCH', () => cnt.querySelector('[data-n="1"]').click())); menu.append(more);
}
