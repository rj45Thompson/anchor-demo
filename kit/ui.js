// Menu / pause / results UI. Buttons are IMAGES (UI_STANDARD.md): 9-slice art plates with normal, hover and pressed states, square corners, no gradients.
// A game passes art:{plate, hover, down, panel, font, ink} to use its own set; the defaults are in kit/art/.
const D = new URL('./art/', import.meta.url).href;
export function installStyle(art = {}) {
  if (document.getElementById('kit-style')) return;
  const A = { plate: D + 'plate.svg', hover: D + 'plate-hover.svg', down: D + 'plate-down.svg', panel: D + 'panel.svg', font: 'Impact,sans-serif', ink: '#fff2a0', ...art };
  const s = document.createElement('style'); s.id = 'kit-style';
  s.textContent = `#kit-ui{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;font-family:${A.font};color:${A.ink};letter-spacing:.06em;z-index:50}
#kit-ui[hidden]{display:none}
.kit-panel{border:24px solid;border-image:url(${A.panel}) 16 fill/24px;padding:10px 24px;min-width:min(86vw,420px);text-align:center;box-sizing:border-box}
.kit-panel h1{margin:6px 0 14px;font-size:clamp(28px,7vw,48px);font-weight:400}
.dock{align-items:flex-end!important;padding-bottom:max(10px,env(safe-area-inset-bottom))}
.dock .kit-panel{min-width:min(94vw,440px);padding:4px 18px}.dock h1{margin:2px 0 4px;font-size:clamp(24px,6vw,36px)}.dock .kit-btns{display:grid;grid-template-columns:1fr 1fr;gap:0 8px}.dock .kit-btns .kit-btn:first-child{grid-column:1/3}.dock .kit-btn{margin:4px 0;min-height:42px;font-size:clamp(14px,4vw,20px);padding:0 6px}.dock .kit-row{font-size:clamp(13px,3.6vw,17px);padding:0}.dock .kit-stars{margin:0}.dock .kit-stars{display:flex;justify-content:center;gap:6px;margin:0 0 4px}
.kit-big{font-size:clamp(44px,13vw,72px);margin:0 0 6px}
.kit-big{font-size:clamp(60px,20vw,104px);line-height:1;margin:2px 0 12px;-webkit-text-stroke:4px #14100c;paint-order:stroke fill}
.kit-row{display:flex;justify-content:space-between;gap:24px;font-size:clamp(16px,4.4vw,24px);padding:3px 0}
.kit-btn{display:block;width:100%;margin:10px 0;min-height:48px;font:inherit;font-size:clamp(18px,5vw,26px);color:inherit;letter-spacing:inherit;cursor:pointer;border:16px solid;border-image:url(${A.plate}) 16 fill/16px;background:none;padding:2px 10px}
.kit-btn:hover,.kit-btn:focus-visible{border-image-source:url(${A.hover});outline:none}
.kit-btn:active{border-image-source:url(${A.down})}
#kit-canvas{position:fixed;inset:0;width:100%;height:100%;display:block;touch-action:none;background:#000}`;
  document.head.appendChild(s);
}
export function mountRoot() { let r = document.getElementById('kit-ui'); if (!r) { r = document.createElement('div'); r.id = 'kit-ui'; r.hidden = true; document.body.appendChild(r); } return r; }
export function btn(label, onclick) { const b = document.createElement('button'); b.className = 'kit-btn'; b.textContent = label; b.onclick = onclick; return b; }
/** show a panel with a title, optional rows [[left,right]], and buttons [[label, fn]] */
export function showPanel(root, { dock, stars, title, big, rows = [], buttons = [], extra = [] }) {
  root.classList.toggle('dock', !!dock); root.replaceChildren(); const p = document.createElement('div'); p.className = 'kit-panel';
  const h = document.createElement('h1'); h.textContent = title; p.appendChild(h);
  if (stars !== undefined) { const r = document.createElement('div'); r.className = 'kit-stars'; for (let i = 0; i < 3; i++) r.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 24 24" width="34" height="34"><polygon points="12,1.5 15,8.6 22.6,9.2 16.8,14.2 18.6,21.7 12,17.7 5.4,21.7 7.2,14.2 1.4,9.2 9,8.6" fill="${i < stars ? '#f2c230' : '#2a2218'}" stroke="#14100c" stroke-width="1.6" stroke-linejoin="miter"/></svg>`); p.appendChild(r); }
  if (big !== undefined) { const b = document.createElement('div'); b.className = 'kit-big'; b.textContent = big; p.appendChild(b); }
  for (const [a, b] of rows) { const r = document.createElement('div'); r.className = 'kit-row'; const x = document.createElement('span'), y = document.createElement('span'); x.textContent = a; y.textContent = b; r.append(x, y); p.appendChild(r); }
  for (const e of extra) p.appendChild(e);
  const bw = document.createElement('div'); bw.className = 'kit-btns'; for (const [l, f] of buttons) bw.appendChild(btn(l, f)); p.appendChild(bw);
  root.appendChild(p); root.hidden = false; p.querySelector('button')?.focus();
}
export const hidePanel = (root) => { root.hidden = true; root.replaceChildren(); };
