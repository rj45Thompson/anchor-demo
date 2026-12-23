// title screen vs after-round screen: the scores move up under the heading, one PLAY AGAIN repeats the last way of playing (touch or camera), the other way stays below as a small choice
export function again(on, last) {
  const $ = (i) => document.getElementById(i), menu = $('menu'), cam = $('cam'), cnt = $('cnt'), sp = cnt?.querySelector('span'), p = document.querySelector('#menu p'); if (!cam || !cnt) return null;
  let row = $('arow'), b = $('again');
  if (!row) { row = document.createElement('div'); row.id = 'arow'; b = document.createElement('button'); b.id = 'again'; b.className = 'btn'; b.textContent = 'PLAY AGAIN'; b.onclick = () => (b.dataset.n ? cnt.querySelector(`[data-n="${b.dataset.n}"]`) : cam)?.click(); row.append(b); cam.before(row); }
  const touch = on && !last?.cam; menu.classList.toggle('over', !!on); row.hidden = !on; b.dataset.n = touch ? last?.n || 1 : ''; if (p) p.hidden = !!on;
  cam.hidden = on && !touch; cam.classList.toggle('alt', !!touch); cam.textContent = on ? 'OR WITH CAMERA' : 'PLAY WITH CAMERA';
  if (sp) sp.textContent = on ? 'OR TOUCH:' : 'TOUCH:';
  return row;
}
