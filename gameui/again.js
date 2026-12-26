// title screen vs after-round screen: the scores move up under the heading, one PLAY AGAIN repeats the last way of playing (touch or camera), the other way stays below as a small choice
export function again(on, last) {
  const re = document.getElementById('resume'); if (re) re.hidden = true;
  const $ = (i) => document.getElementById(i), menu = $('menu'), cam = $('cam'), cnt = $('cnt'), sp = cnt?.querySelector('span'), p = document.querySelector('#menu p'); if (!cam || !cnt) return null;
  let row = $('arow'), b = $('again');
  if (!row) { row = document.createElement('div'); row.id = 'arow'; b = document.createElement('button'); b.id = 'again'; b.className = 'btn'; b.textContent = 'PLAY AGAIN'; b.onclick = () => (b.dataset.n ? cnt.querySelector(`[data-n="${b.dataset.n}"]`) : cam)?.click(); row.append(b); cam.before(row); }
  const touch = on && !last?.cam; menu.classList.toggle('over', !!on); row.hidden = !on; b.dataset.n = touch ? last?.n || 1 : ''; if (p) p.hidden = !!on;
  cam.hidden = on && !touch; cam.classList.toggle('alt', !!touch); cam.textContent = on ? 'WITH CAMERA' : 'PLAY WITH CAMERA';
  if (sp) sp.textContent = on ? 'OR TOUCH:' : 'TOUCH:';
  return row;
}
// pause in a touch round: the title menu with RESUME on top. go() puts the stopped round back; starting anything else drops it (again() hides the button)
export function pauseMenu(title, go) {
  const $ = (i) => document.getElementById(i), menu = $('menu'), cam = $('cam'); let b = $('resume');
  if (!b) { b = document.createElement('button'); b.id = 'resume'; b.className = 'btn'; b.textContent = 'RESUME'; cam.before(b); }
  b.hidden = false; b.onclick = () => { b.hidden = true; menu.hidden = true; go(); }; menu.hidden = false; menu.querySelector('h1').textContent = title;
}
