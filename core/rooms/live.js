// Inside our own downloads (the Android app, the Windows program) online play opens the live page of the same game: everyone online has the newest version,
// and the room servers only know the live site. One line says so first. In a browser this file does nothing.
const LIVE = 'https://rj45thompson.github.io/', w = globalThis;
export const inApp = () => !!(w.AppHost || w.ARCADE_PC);
export const liveUrl = (path, more = '') => LIVE + (/^\/astro\//.test(path) ? 'starfighter/remix/' + path.slice(7) : 'anchor-demo' + path).replace(/index\.html$/, '') + more;
export const LINE = 'Online uses the web version. Progress there is separate.';
// more: '?join=ABCD' when a friend's code has to come along. The promise never ends: either the live page opens, or BACK starts this page again.
export function goLive(more = '', {doc = w.document, go = (u) => { location.href = u; }, back = () => location.replace(location.pathname), path = location.pathname} = {}) {
  doc.getElementById('golive')?.remove(); const ui = new URL('../../arcade/ui/', import.meta.url).href, box = doc.createElement('div'); box.id = 'golive'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Play online');
  box.innerHTML = `<style>#golive{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;background:#05030fd9;color:#fff;font:600 18px/1.4 "Chakra Petch",system-ui,sans-serif;text-align:center}
#golive>div{max-width:440px;padding:20px;background:#120a26;border:3px solid #f0cd7a}#golive h2{margin:0 0 8px;font:inherit;font-weight:700;font-size:26px;color:#f0cd7a}#golive p{margin:0 0 12px}
#golive button{min-width:170px;margin:2px;font:inherit;font-weight:700;color:#fff;cursor:pointer;background:none;padding:2px 8px;border:16px solid transparent;border-radius:0;border-image:url(${ui}plate.svg) 16 fill/16px/0 stretch}#golive .go{border-image-source:url(${ui}plate-gold.svg)}
#golive button:hover,#golive button:focus-visible{border-image-source:url(${ui}plate-hover.svg);outline:none}#golive .go:hover,#golive .go:focus-visible{border-image-source:url(${ui}plate-gold-hover.svg)}#golive button:active{border-image-source:url(${ui}plate-down.svg)}</style>
<div><h2>PLAY ONLINE</h2><p>${LINE}</p><p>${w.ARCADE_PC ? 'F9 brings you back here.' : 'The Back button brings you back here.'}</p><button class="go" type="button">GO ONLINE</button><button type="button">NOT NOW</button></div>`;
  const [yes, no] = box.querySelectorAll('button'); yes.onclick = () => go(liveUrl(path, more)); no.onclick = back;
  for (const e of ['pointerdown', 'pointerup', 'click', 'touchstart', 'touchend', 'keydown']) box.addEventListener(e, (x) => x.stopPropagation());
  doc.body.append(box); yes.focus(); return new Promise(() => {});
}
