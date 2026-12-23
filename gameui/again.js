// title screen vs after-round screen: one PLAY AGAIN that repeats the last way of playing (touch or camera), the other way stays below as a small choice
export function again(on, last) {
  const cam = document.getElementById('cam'), cnt = document.getElementById('cnt'), sp = cnt?.querySelector('span'), p = document.querySelector('#menu p'); if (!cam || !cnt) return;
  let b = document.getElementById('again');
  if (!b) { b = document.createElement('button'); b.id = 'again'; b.className = 'btn'; b.textContent = 'PLAY AGAIN'; b.hidden = true; cam.before(b); b.onclick = () => (b.dataset.n ? cnt.querySelector(`[data-n="${b.dataset.n}"]`) : cam)?.click(); }
  if (p) { p.dataset.t = p.dataset.t || p.textContent; p.textContent = on ? 'Round over.' : p.dataset.t; }
  const touch = on && !last?.cam; b.hidden = !on; b.dataset.n = touch ? last?.n || 1 : '';
  cam.hidden = on && !touch; cam.classList.toggle('alt', !!touch); cam.textContent = on ? 'OR WITH CAMERA' : 'PLAY WITH CAMERA';
  if (sp) sp.textContent = on ? 'OR TOUCH:' : 'TOUCH:';
}
