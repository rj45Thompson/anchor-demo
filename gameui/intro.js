// The first look at a hall machine (Hoops, Skee Ball, Whack a Mole): the title board, one short line and the moving finger of title.js over the running machine. There is no PLAY:
// the first swipe or tap in the scene is already the first throw or hit. MORE leads to the same game for more players and with the camera. AGAIN never brings it back.
//   const IN = intro(scene, { name, line, best, to, toName, board: {...title.js colours} });
//   every frame, camera placed: if (IN.frame(cam, top, low, ms, base)) IN.hand(...)     base: the machine's own picture shift in px     IN.done() on the first throw
import { title } from './title.js';
// the plates of the score are only see-through while the title stands: the back tab (fit.js) must keep off their places
const CSS = `body.intro .plate.hud{opacity:0}body.intro #fsPrompt{bottom:calc(env(safe-area-inset-bottom) + 10px)!important}body.intro #arcMute{top:max(10px,env(safe-area-inset-top))!important}
#intro{position:fixed;inset:0;z-index:3;pointer-events:none;display:flex;flex-direction:column;align-items:center;gap:10px;box-sizing:border-box;padding:max(74px,calc(env(safe-area-inset-top) + 66px)) 12px calc(env(safe-area-inset-bottom) + 126px);transition:opacity .2s}
#intro.off{opacity:0}#intro.off button{pointer-events:none!important}#intro h1{visibility:hidden;flex:none;width:min(86vw,520px);height:clamp(100px,18.5vh,200px);margin:0 0 auto;font-size:20px}
#intro p{margin:0;padding:7px 18px;background:#1b0f33;border:3px solid #22e4ff;color:#fff;font:400 clamp(20px,5.6vw,28px) Impact,"Haettenschweiler","Arial Narrow Bold",sans-serif;letter-spacing:.05em}
#intro button{pointer-events:auto;box-sizing:border-box;min-width:112px;min-height:52px;padding:4px 14px;border:8px solid transparent;border-image:url(${new URL('../arcade/ui/plate.svg', import.meta.url).href}) 12 fill;background:none;color:#fff;font:400 20px Impact,"Haettenschweiler","Arial Narrow Bold",sans-serif;letter-spacing:.06em;cursor:pointer;touch-action:none;-webkit-tap-highlight-color:transparent}
#intro #imore{position:absolute;left:max(12px,env(safe-area-inset-left));bottom:calc(env(safe-area-inset-bottom) + 62px)}#intro #igo,#intro.tmore p{display:none}#intro.tmore #igo{display:block;min-height:72px;padding:4px 20px;font-size:22px;line-height:1.25;white-space:pre}#intro.tmore #imore{position:static}
@media (max-aspect-ratio:11/10){#intro p{white-space:pre-line;text-align:center;line-height:1.1}}@media (min-aspect-ratio:11/10){#intro p{white-space:nowrap}}
#thand{position:fixed;left:0;top:0;width:52px;height:65px;pointer-events:none;transform-origin:25px 6px}#thand[hidden],#intro.tmore #thand{display:none}
@media (max-aspect-ratio:11/10) and (max-height:700px){#intro h1{width:73vw;height:85px}}
@media (min-aspect-ratio:11/10){body.intro #fsPrompt{left:auto!important;right:max(10px,env(safe-area-inset-right))!important;transform:none!important}#intro{width:50vw;right:auto;justify-content:center;padding:12px 8px 12px max(16px,env(safe-area-inset-left))}#intro h1{width:min(94%,640px);height:clamp(96px,30vh,230px);margin:0}#intro p{font-size:clamp(18px,2.6vw,30px)}#intro #imore{position:static}}`;
export function intro(scene, { name, line, best = 0, to, toName, board = {} }) {
  const mk = (tag, id, text) => { const e = document.createElement(tag); if (id) e.id = id; if (text) e.textContent = text; return e; }, st = mk('style'); st.textContent = CSS; document.head.append(st);
  const el = mk('div', 'intro'), h1 = mk('h1', '', name), p = mk('p', '', line), go = mk('button', 'igo', toName), more = mk('button', 'imore', 'MORE'); go.type = more.type = 'button';
  more.onclick = () => { more.textContent = el.classList.toggle('tmore') ? 'BACK' : 'MORE'; }; go.onclick = () => { location.href = to; }; for (const e of [h1, p, go, more]) el.append(e); document.body.append(el); document.body.classList.add('intro');
  const TT = title(scene, { ...board, root: el, h1, line: p, best: () => (best > 0 ? `BEST: ${best}` : '') }); let w = 1, open = true, last = 0;
  return {
    get open() { return open; },
    // true while the title still stands: the machine may play its little demo then. After the first throw the board goes up and the picture glides to the machine's own view
    frame(cam, top, low, ms, base = 0) { if (w <= 0) return false; const dt = Math.min(50, Math.max(0, ms - last)); last = ms; if (!open) w = Math.max(0, w - dt / 380); TT.off(); if (w > 0) TT.on(cam, innerWidth, innerHeight, top, low, ms, w * w * (3 - 2 * w), base); else { if (base) cam.setViewOffset(innerWidth, innerHeight, 0, base, innerWidth, innerHeight); el.remove(); } return open; },
    hand: (...a) => TT.hand(...a), hide: () => TT.hide(),
    done() { if (!open) return; open = false; el.classList.add('off'); document.body.classList.remove('intro'); document.body.classList.add('live'); },
  };
}
