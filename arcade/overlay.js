// A game in a full-screen frame over whatever walked up to it: the arcade room (main.js) and the town street (void-titan/hubarcade.js).
// CLOSE or a phone's Back button leaves it; Escape too, for a game that has no use of its own for that key.
import {createBackGuard} from '../void-titan/backkey.js';

const CSS = `
#arcGame{position:fixed;left:0;top:0;width:100%;height:100dvh;height:var(--fs-h,100dvh);background:#000;z-index:60;color:#f4f1ff;font-family:system-ui,sans-serif;touch-action:none}
#arcGame[hidden],#arcSplash[hidden],#arcStage[hidden]{display:none}
#arcBar{position:absolute;z-index:3;top:max(8px,env(safe-area-inset-top));left:max(8px,env(safe-area-inset-left));display:flex;gap:6px;align-items:center;pointer-events:none;font-weight:800;letter-spacing:.1em;font-size:13px}
#arcName{display:none}
#arcClose{pointer-events:auto;font:800 13px system-ui,sans-serif;letter-spacing:.08em;color:#fff;background:#120d2a;border:2px solid #8b7bd8;border-radius:12px;padding:0 14px;min-width:44px;height:44px;opacity:.45;transition:opacity .12s;cursor:pointer;white-space:nowrap;touch-action:manipulation}
#arcClose:hover,#arcClose:active,#arcClose:focus-visible{opacity:1}
#arcStage{display:none!important}
/* CLOSE has a strip of its own beside the game (a phone on its side, a desktop) or above it (an upright phone): laid over the picture it sat on games' own MENU and SETTINGS */
#arcGame:not(.ownbar) iframe{left:calc(env(safe-area-inset-left) + 52px);width:calc(100% - env(safe-area-inset-left) - 52px)}
@media (orientation:landscape){#arcBar{left:calc(env(safe-area-inset-left) + 4px)}#arcClose{padding:0;width:44px;font-size:0!important}#arcClose::before{content:'\\2715';font-size:19px}}
@media (orientation:portrait){#arcBar{top:calc(env(safe-area-inset-top) + 2px)}#arcGame:not(.ownbar) iframe{left:0;width:100%;top:calc(env(safe-area-inset-top) + 48px);height:calc(100% - env(safe-area-inset-top) - 48px)}}
@media (max-width:500px){#arcStage i{display:none}#arcBar{letter-spacing:.02em}}
#arcStage{color:#1b1230;background:#ffd166;border-radius:6px;padding:2px 8px;font-size:11px;margin-left:6px}
#arcSplash{position:absolute;left:50%;top:60px;transform:translateX(-50%);pointer-events:none;z-index:2;background:#ffd166;color:#1b1230;border-radius:12px;padding:10px 20px;font:900 17px system-ui,sans-serif;letter-spacing:.08em;text-align:center;white-space:nowrap;box-shadow:0 6px 30px #000a;animation:arcSplash 3.5s forwards}
#arcSplash small{display:block;font-weight:600;font-size:12px;letter-spacing:.02em}
@keyframes arcSplash{0%,80%{opacity:1}100%{opacity:0}}
#arcGame iframe{position:absolute;left:0;top:0;width:100%;height:100%;border:0;display:block}
#arcGame.ownbar iframe{left:env(safe-area-inset-left);top:env(safe-area-inset-top);width:calc(100% - env(safe-area-inset-left) - env(safe-area-inset-right));height:calc(100% - env(safe-area-inset-top) - env(safe-area-inset-bottom))}
#arcGame.ownbar #arcBar{display:none}
#arcTab{display:none}
/* a touch screen (RJ 12-17 "a button got stuck on top and took up screen space", "I couldnt press the dpad"): the game gets the whole safe area, no strip.
   CLOSE shows for a moment at the top middle, then goes away to a small tab there; a tap on the tab brings it back. */
@media (pointer:coarse){
#arcGame:not(.ownbar) iframe{left:env(safe-area-inset-left)!important;top:env(safe-area-inset-top)!important;width:calc(100% - env(safe-area-inset-left) - env(safe-area-inset-right))!important;height:calc(100% - env(safe-area-inset-top) - env(safe-area-inset-bottom))!important}
#arcBar{left:50%!important;top:env(safe-area-inset-top)!important;transform:translateX(-50%)}
#arcClose{opacity:.85}
#arcGame.away #arcClose{display:none}
#arcGame.away #arcTab{display:block;pointer-events:auto;box-sizing:border-box;width:44px;height:44px;margin:0;padding:0;border:0;border-radius:0;position:fixed;z-index:4;opacity:.5;background:url(${new URL('./ui/tab.svg', import.meta.url).href}) center/28px no-repeat transparent;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
#arcGame.away #arcBar{transform:none}
}`;
const HTML = `<div id="arcBar"><button type="button" id="arcTab" aria-label="Show the close button"></button><button type="button" id="arcClose" aria-label="Close">&#10005; CLOSE</button><span><span id="arcName"></span><b id="arcStage" hidden>PRE-ALPHA</b></span></div><div id="arcSplash" hidden>PRE-ALPHA PROTOTYPE<small>Early build. Expect bugs and rough edges.</small></div>`;

const LEAVE_MS = 1500;

export function createGameOverlay({onOpen = () => {}, onClose = () => {}} = {}) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const root = document.createElement('div'); root.id = 'arcGame'; root.hidden = true; root.innerHTML = HTML; document.body.appendChild(root);
  const el = (id) => root.querySelector('#' + id);
  let cab = null, splashT = 0, awayT = 0, ivA = 0, ivB = 0, dirty = true, force = true, sig = '', lastAt = 0;   // dirty: the game's page changed since the last look (MutationObserver in the game's own window); force: look now (open, tap, turn)
  const show = () => { root.classList.remove('away'); clearTimeout(awayT); awayT = setTimeout(() => { root.classList.add('away'); force = true; put(); }, 3200); };
  // the tab stands where none of the game's own buttons are, and moves if one appears under it
  // CLOSE itself too, for the moment it shows on a touch screen: at the top middle it lay on Pop Stack's PLAY with the phone held sideways, and a quick tap left the game
  function put() {
    const bar = el('arcBar'), away = root.classList.contains('away'); if (away || !cab) bar.removeAttribute('style');
    if (!cab || !window.arcFit?.spot || !away && !matchMedia('(pointer:coarse)').matches) return;
    const f = root.querySelector('iframe:not([data-leaving])'), t = el(away ? 'arcTab' : 'arcClose'); let doc = null, b = null;
    try { doc = f && f.contentDocument; b = f && f.getBoundingClientRect(); } catch { /* another site's game */ }
    if (!away && !(doc && doc.body && doc.body.childElementCount)) return;
    // arcFit.spot reads every control and word of the game's page (forced layout): ask it only when the page changed, and in play (bar away) at most every 2 s
    if (doc) { const now = performance.now(), sg = innerWidth + 'x' + innerHeight + (away ? 'a' : 'b') + '/' + doc.getElementsByTagName('*').length; if (!force && !dirty && sg === sig) return; if (!force && away && now - lastAt < 2000) return; sig = sg; lastAt = now; dirty = force = false; }
    const [x, y] = window.arcFit.spot(doc || document, doc ? b.left : 0, doc ? b.top : 0, t, away ? 44 : t.offsetWidth, cab.tabWide && innerWidth > innerHeight ? cab.tabWide.map(([px, py]) => [px < 0 ? innerWidth - (away ? 44 : t.offsetWidth) : px, py]) : cab.tabRight ? [innerWidth - (away ? 44 : t.offsetWidth), cab.tabRight] : innerWidth > innerHeight ? (cab.tabLeft ? [0, 18] : undefined) : (cab.tabUp ? [0, cab.tabUp] : undefined), true);   // tabLeft (play3d/list.js): held sideways this game's own picture fills the top middle; upright its plates stand left and right and the middle is free
    if (!away) { for (const [k, v] of [['left', x + 'px'], ['top', y + 'px'], ['transform', 'none']]) bar.style.setProperty(k, v, 'important'); return; }
    t.style.left = x + 'px'; t.style.top = y + 'px';
  }
  const timers = () => { if (ivA) return; ivA = setInterval(put, 700); ivB = setInterval(() => { if (cab && !root.classList.contains('away')) put(); }, 150); };   // only while a game is open; gone on close and on leaving the page
  const untimers = () => { clearInterval(ivA); clearInterval(ivB); ivA = ivB = 0; };
  addEventListener('pagehide', untimers); addEventListener('resize', () => { force = true; }); addEventListener('orientationchange', () => { force = true; });   // CLOSE shows while the game is still loading: when its top row appears, CLOSE steps aside at once
  // a phone's Back button closes the game, not the page under it
  const back = createBackGuard({isOpen: () => !!cab, close: () => close(), hist: history});
  addEventListener('popstate', () => back.pop());
  function open(c) {
    if (cab) return;
    cab = c; force = dirty = true; timers();
    onOpen(c);
    el('arcName').textContent = c.title;
    // said at once, before the game has loaded; it fades by itself and never blocks a tap
    el('arcStage').hidden = !c.preAlpha; el('arcSplash').hidden = !c.preAlpha; clearTimeout(splashT); if (c.preAlpha) splashT = setTimeout(() => { el('arcSplash').hidden = true; }, 3500);
    const f = document.createElement('iframe');
    f.title = c.title;
    f.allow = 'fullscreen; gamepad; autoplay; clipboard-write; microphone; camera';   // Juke Box (its Duet mode too) listens when the player says yes
    f.src = new URL(c.url, import.meta.url).href;   // the list's addresses are from the arcade's own folder, whoever opens them
    f.addEventListener('load', () => {
      root.classList.remove('ownbar');   // a reloaded game has to ask again
      // Escape pressed inside a game without its own use for it (same site) closes it too; other games keep the key
      if (!c.keepEsc) f.contentWindow.addEventListener('keydown', (e) => { if (e.code === 'Escape' && !e.repeat) close(); }, true);
      try { const w = f.contentWindow; new w.MutationObserver(() => { dirty = true; }).observe(w.document.documentElement, {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'hidden']}); } catch { /* another site's game */ }
      force = true; f.focus(); put(); setTimeout(() => { force = true; put(); }, 250);
    });
    root.appendChild(f);
    root.hidden = false; show();
    // opened by a tap: the game takes the whole screen, address bar and all (a refusal changes nothing)
    try { (window.arcFit ? window.arcFit.full(root) : root.requestFullscreen?.({navigationUI: 'hide'})?.catch(() => {})); } catch { /* no full screen here */ }
    back.sync();
  }
  function close() {
    if (!cab) return;
    unload(root.querySelector('iframe:not([data-leaving])'));
    root.hidden = true;
    try { if (document.fullscreenElement === root) document.exitFullscreen().catch(() => {}); } catch { /* not full screen */ }
    root.classList.remove('ownbar');
    el('arcSplash').hidden = true; clearTimeout(splashT);
    const c = cab; cab = null; untimers();
    window.focus();
    onClose(c);
  }
  // unloading stops the game's loop and sound. A game of this site with something to write first (arcadeLeave) is
  // given up to LEAVE_MS for it, out of sight
  function unload(f) {
    let done = null;
    try { done = f.contentWindow.arcadeLeave?.(); } catch { /* another site's game: nothing to ask */ }
    if (!done) { f.remove(); return; }
    f.dataset.leaving = '1'; f.style.display = 'none';
    Promise.race([done, new Promise((r) => setTimeout(r, LEAVE_MS))]).catch((e) => console.warn('leave', e)).then(() => f.remove());
  }
  el('arcClose').addEventListener('click', close);
  el('arcTab').addEventListener('pointerup', (e) => { e.preventDefault(); force = true; setTimeout(show, 60); });   // after the tap is over, or its click would land on CLOSE
  // a game with a CLOSE of its own (the DOS player on a touch screen) may have this bar's room for its picture
  addEventListener('message', (e) => {
    const f = root.querySelector('iframe:not([data-leaving])');
    if (!cab || !f || e.source !== f.contentWindow || e.origin !== location.origin) return;
    if (e.data?.arcade === 'close') close();
    if (e.data?.arcade === 'ownbar') { root.classList.add('ownbar'); f.contentWindow.postMessage({arcade: 'ownbar'}, location.origin); }
  });
  // while a game is up, the keys are the game's: nothing under it hears them
  addEventListener('keydown', (e) => {
    if (!cab) return;
    e.stopImmediatePropagation();
    if (e.code === 'Escape' && !cab.keepEsc) close();
  }, true);
  return {open, close, get cab() { return cab; }};
}
