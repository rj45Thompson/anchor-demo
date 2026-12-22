// strip.js - what the drag race says when it cannot start (dragrace/LOAD_FAILURE_NOTE.md): a file that did not download gets a plain
// message and a Try again button, never "Rolling the car to the strip..." for ever; and a browser that runs the strip on WebGL 2 instead
// of WebGPU is told, on the strip, that the picture is the lower-quality one. Both are drawn here (no dependence on the page's own
// loading screen), so the strip and the story that embeds it get them alike.

const CSS = `
#lerr{position:fixed;inset:0;z-index:2147483100;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(8,9,12,.94);font-family:'Chakra Petch',system-ui,sans-serif;color:#e8ecef}
#lerr[hidden]{display:none}
#lerr .box{max-width:460px;text-align:center}
#lerr b{display:block;font-size:22px;margin-bottom:8px}
#lerr p{margin:0 0 6px;font-size:15px;line-height:1.4;color:#c4cbd1}#lerr small{display:block;margin:6px 0 16px;color:#8b949b;font-size:12px;word-break:break-word}
#lerr button{min-width:180px;min-height:56px;font:800 18px 'Chakra Petch',system-ui,sans-serif;letter-spacing:.06em;color:#fff;background:#f25827;border:2px solid #ffb38f;border-radius:14px;padding:10px 22px;touch-action:manipulation}
#dgfx{position:fixed;z-index:2147482500;left:50%;top:calc(8px + env(safe-area-inset-top,0px));transform:translateX(-50%);width:min(460px,calc(100vw - 16px));display:flex;gap:10px;align-items:center;padding:8px 10px 8px 14px;
  border-radius:14px;background:rgba(16,16,16,.96);border:1px solid #ffb38f;color:#d5dade;font:13px/1.35 'Chakra Petch',system-ui,sans-serif;box-sizing:border-box}
#dgfx[hidden],body:has(#dgarage:not([hidden])) #dgfx{display:none}#dgfx p{margin:0;flex:1}#dgfx b{color:#fff}
#dgfx button{min-height:44px;min-width:76px;font:800 14px 'Chakra Petch',system-ui,sans-serif;color:#fff;background:#f25827;border:0;border-radius:10px;padding:0 14px;touch-action:manipulation}
@media (pointer:coarse){html.touchui #dgfx{left:auto;right:8px;top:8px;transform:none;width:min(330px,calc(100vw - 2 * 8px - 300px));z-index:2147482500}html.touchui #dgfx button{min-height:56px}html.touchui body:has(#fsBack) #dgfx{top:calc(max(8px,env(safe-area-inset-top,0px)) + 52px)}}
`;
const css = () => { if (!document.getElementById('stripcss')) { const s = document.createElement('style'); s.id = 'stripcss'; s.textContent = CSS; document.head.appendChild(s); } };

/** the words for an error: a car file that did not come down says so; anything else says the strip did not start */
export function failWords(err) {
  const m = String((err && err.message) || err || '');
  if (/\.glb|HTTP \d|Failed to fetch|NetworkError|Load failed|network/i.test(m) || (err && err.name === 'TypeError' && /fetch/i.test(m)))
    return { title: 'The car did not download', text: 'The file for this car did not come down, probably the connection. Check it and try again.', detail: m };
  return { title: 'The drag strip did not start', text: 'Something went wrong while the strip was loading. Try again.', detail: m };
}

/** the loading screen is covered by a plain error and one Try again button; retry() runs the load again (the loading screen shows
 *  itself again there) */
export function showLoadFail(err, retry, words) {
  css();
  let el = document.getElementById('lerr');
  if (!el) { el = document.createElement('div'); el.id = 'lerr'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-live', 'assertive'); document.body.appendChild(el); }
  const w = Object.assign(failWords(err), words || {});
  el.innerHTML = '<div class="box"><b></b><p></p><small></small><button type="button" id="lretry">Try again</button></div>';
  el.querySelector('b').textContent = w.title; el.querySelector('p').textContent = w.text; el.querySelector('small').textContent = w.detail;
  el.hidden = false;
  const btn = el.querySelector('#lretry');
  btn.onclick = () => { el.hidden = true; retry(); };
  btn.focus();
}
export const hideLoadFail = () => { const el = document.getElementById('lerr'); if (el) el.hidden = true; };

/** WebGL 2 instead of WebGPU: the lower-quality note, on the strip, until it is taken (remembered for this backend) */
export function gfxNotice(backend, why) {
  if (backend === 'WebGPU') return false;
  try { if (localStorage.getItem('dragrace.gfx') === backend) return false; } catch (e) { /* shown each visit */ }
  css();
  const el = document.createElement('div');
  el.id = 'dgfx'; el.setAttribute('role', 'status'); if (why) el.title = why;
  el.innerHTML = '<p><b>Lower picture quality.</b> Running on ' + backend + ', not WebGPU. Same race, plainer look.</p><button type="button">Got it</button>';
  el.querySelector('button').onclick = () => { el.hidden = true; try { localStorage.setItem('dragrace.gfx', backend); } catch (e) { /* not kept */ } };
  document.body.appendChild(el);
  setTimeout(() => { el.hidden = true; }, 6000);   // not kept: it is read again next visit unless Got it was pressed; never over the HUD for long
  const away = (e) => { if (e.target && e.target.closest && e.target.closest('#dgfx')) return; el.hidden = true; removeEventListener('pointerdown', away, true); removeEventListener('keydown', away, true); };
  addEventListener('pointerdown', away, true); addEventListener('keydown', away, true);
  return true;
}
/** the strip's START: the note has been read or ignored, and the rev lights need the top of the screen */
export const hideGfx = () => { const el = document.getElementById('dgfx'); if (el) el.hidden = true; };
