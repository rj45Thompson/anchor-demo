// The way out of a lesson: a plate at the top of the page, in the flow, so nothing floats over the reading. In the arcade's frame it closes
// the machine (the lab comes back as it was); opened by itself it goes to the lab, at this lesson's machine.
const id = location.pathname.replace(/index\.html$/, '').split('/').filter(Boolean).pop();
const b = document.createElement('button');
b.type = 'button'; b.id = 'toLab'; b.textContent = 'Back to the lab';
b.style.cssText = 'display:flex;margin:-40px 0 14px';
b.onclick = () => { if (parent !== window) parent.postMessage({arcade: 'close'}, location.origin); else location.assign('../../?at=' + id); };
document.querySelector('main').prepend(b);
// Esc closes the machine, as it does in the hall
if (parent !== window) addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.repeat) b.click(); });
// a finished challenge is remembered on this device, so the lab can say so at its machine
const dots = document.querySelector('#dots');
if (dots) new MutationObserver(() => {
  if ([...dots.children].every((d) => d.classList.contains('on'))) try { localStorage.setItem('lab.done.' + id, '1'); } catch (e) { /* a private window keeps nothing */ }
}).observe(dots, {subtree: true, attributes: true, attributeFilter: ['class']});
