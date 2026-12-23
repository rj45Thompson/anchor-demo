// title screen vs after-round screen: after a round the same menu says PLAY AGAIN, the scores stay under the heading
export function again(on) {
  const cam = document.getElementById('cam'), sp = document.querySelector('#cnt span'), p = document.querySelector('#menu p');
  if (cam) cam.textContent = on ? 'PLAY AGAIN WITH CAMERA' : 'PLAY WITH CAMERA';
  if (sp) sp.textContent = on ? 'AGAIN, TOUCH:' : 'TOUCH:';
  if (p) { if (on) { p.dataset.t = p.dataset.t || p.textContent; p.textContent = 'Round over. Pick how many play next.'; } else if (p.dataset.t) p.textContent = p.dataset.t; }
}
