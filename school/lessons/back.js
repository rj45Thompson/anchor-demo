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
// on a phone on its side "Next one" comes up below the fold, and a right answer looks like nothing happened: bring it on screen
const nextBtn = document.querySelector('#next');
if (nextBtn) new MutationObserver(() => { if (!nextBtn.hidden) nextBtn.scrollIntoView({block: 'nearest'}); }).observe(nextBtn, {attributes: true, attributeFilter: ['hidden']});
if (dots) new MutationObserver(() => {
  if ([...dots.children].every((d) => d.classList.contains('on'))) try { localStorage.setItem('lab.done.' + id, '1'); } catch (e) { /* a private window keeps nothing */ }
}).observe(dots, {subtree: true, attributes: true, attributeFilter: ['class']});
// and when it is finished, the way on is right there: the next lesson not yet done, with how far along you are (design review 12-16)
const ORDER = [['priorgpt', 'Beat the machine'], ['headhunt', 'Where is it looking?'], ['engine', 'Connect the dots'], ['arena', 'Teach the robot'],
  ['vecscope', 'The word map'], ['gatefly', 'A brain made of switches'], ['fly', 'Bug detective'], ['snipershot', 'One good shot']];
const isDone = (k) => { try { return localStorage.getItem('lab.done.' + k) === '1'; } catch (e) { return false; } };
if (dots) new MutationObserver(() => {
  if (document.querySelector('#onward') || ![...dots.children].every((d) => d.classList.contains('on'))) return;
  const done = (k) => k === id || isDone(k), n = ORDER.filter(([k]) => done(k)).length, at = ORDER.findIndex(([k]) => k === id);
  const next = [...ORDER.slice(at + 1), ...ORDER.slice(0, at)].find(([k]) => !done(k));
  const box = document.createElement('div'); box.id = 'onward'; box.style.cssText = 'text-align:center;margin-top:14px';
  const p = document.createElement('p'); p.textContent = next ? n + ' of ' + ORDER.length + ' lessons done.' : 'That was every lesson in the lab. All ' + ORDER.length + '.';
  const a = document.createElement('a'); a.className = 'btn'; a.href = next ? '../' + next[0] + '/' : '../../'; a.textContent = next ? 'Next lesson: ' + next[1] : 'Back to the lab';
  box.append(p, a); dots.after(box);
}).observe(dots, {subtree: true, attributes: true, attributeFilter: ['class']});
