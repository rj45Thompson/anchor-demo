// one slim help line at the bottom: shows the first step not done yet, gone once every step is done. It never takes touches.
// steps: [{text, done()}]; `active()` false hides it (menus). A step once done stays done for the page's life. During camera setup it says step back / hold still.
export function helpLine(steps, active, up = 0) {   // up: px above the bottom edge, for a game with something there
  const el = document.createElement('div'); el.id = 'helpline'; el.hidden = true;
  el.style.cssText = 'position:fixed;left:0;right:0;bottom:' + up + 'px;z-index:100000;pointer-events:none;text-align:center;padding:5px 8px calc(5px + env(safe-area-inset-bottom));font:700 clamp(14px,3.6vw,18px) Impact,sans-serif;letter-spacing:.06em;color:#fff2a0;background:rgba(20,16,12,.78)';
  document.body.appendChild(el); const left = [...steps];
  setInterval(() => {
    const st = window.__setup?.step; let txt = null;
    if (st === 'allow' || st === 'place' || st === 'find') txt = st === 'find' && window.__setup.k > 0 ? 'HOLD STILL' : 'STEP BACK UNTIL YOUR HANDS SHOW';
    else if (!st && active()) { while (left.length && left[0].done()) left.shift(); txt = left[0] ? (typeof left[0].text === 'function' ? left[0].text() : left[0].text) : null; }
    if (el.textContent !== (txt || '')) el.textContent = txt || ''; el.hidden = !txt;
  }, 150);
  return el;
}
