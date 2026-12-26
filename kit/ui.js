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
.kit-panel h1{margin:6px -10px 14px;padding:4px 0;font-size:clamp(28px,7vw,48px);font-weight:400;background:rgba(0,0,0,.38);border-top:3px solid ${A.ink};border-bottom:3px solid ${A.ink}}
.menu{align-items:flex-end!important;justify-content:center;padding-bottom:max(14px,env(safe-area-inset-bottom))}
.menu .kit-panel{border:none;border-image:none;background:rgba(10,8,18,.42);min-width:min(94vw,440px);padding:12px 32px 10px;box-sizing:border-box}
.menu h1{font-size:clamp(40px,12.5vw,76px);line-height:.95;margin:0 0 6px;-webkit-text-stroke:5px #14100c;paint-order:stroke fill;letter-spacing:.04em}
.menu .kit-sub{font-size:clamp(15px,4.2vw,19px);margin:0 0 14px;-webkit-text-stroke:3px #14100c;paint-order:stroke fill}
.menu .kit-play{min-height:78px;font-size:clamp(28px,8vw,44px)}
.menu .kit-small{min-width:0;display:grid;grid-template-columns:1fr 1fr;gap:0 8px}.menu .kit-small .kit-btn{min-height:40px;font-size:clamp(13px,3.6vw,17px);margin:2px 0}
.menu-land{}
@media (min-aspect-ratio:13/10){#kit-ui.dock{justify-content:flex-end;align-items:center!important;padding:0 2vw 0 0}.dock .kit-panel{width:min(52vw,470px);min-width:0;padding:2px 14px;max-height:94vh;box-sizing:border-box;overflow:hidden}.dock h1{font-size:20px;margin:2px -6px 2px;padding:2px 0}.kit-stars svg{width:28px;height:36px}.dock .kit-big{font-size:44px;margin:0 0 2px}.dock .kit-row{font-size:12px}.dock .kit-btns .kit-btn{min-height:30px;font-size:14px;margin:3px 0;border-width:9px;border-image-width:9px}.dock .kit-stars{margin:0}}
@media (min-aspect-ratio:13/10){#kit-ui.menu{justify-content:flex-start;align-items:center!important;padding:0 0 0 3vw}.menu .kit-panel{min-width:0;width:44vw;max-width:480px}.menu h1{font-size:clamp(30px,6.5vh,60px)!important}}
.dock{align-items:flex-end!important;padding-bottom:max(10px,env(safe-area-inset-bottom))}
.dock .kit-panel{min-width:min(94vw,440px);padding:4px 18px}.dock h1{margin:2px 0 4px;font-size:clamp(24px,6vw,36px)}.dock .kit-btns{display:grid;grid-template-columns:1fr 1fr;gap:0 8px}.dock .kit-btns .kit-btn:first-child{grid-column:1/3}.dock .kit-btn{margin:4px 0;min-height:42px;font-size:clamp(14px,4vw,20px);padding:0 6px}.dock .kit-row{font-size:clamp(13px,3.6vw,17px);padding:0}.dock .kit-bigwrap{position:relative}
.dock .kit-burst{width:140px;height:140px;margin:-70px 0 0 -70px;opacity:.8}.dock .kit-new{left:6px;top:50%;transform:translateY(-50%) rotate(-6deg);font-size:13px;padding:0 6px;letter-spacing:.05em}.kit-burst{position:absolute;left:50%;top:50%;width:230px;height:230px;margin:-115px 0 0 -115px;animation:kitspin 12s linear infinite;pointer-events:none}.kit-new{position:absolute;left:50%;top:-4px;transform:translateX(-50%) rotate(-4deg);background:#d83a2a;color:#fff2a0;border:3px solid #14100c;padding:0 10px;font-size:clamp(14px,4vw,20px);letter-spacing:.08em;z-index:2}.kit-bigwrap .kit-big{position:relative;z-index:1}
@keyframes kitspin{to{transform:rotate(360deg)}}
.kit-stars{margin:0}.dock .kit-stars{display:flex;justify-content:center;gap:6px;margin:0 0 4px}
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
export function showPanel(root, { burst, menu, sub, after = [], dock, stars, titleColor, title, big, rows = [], buttons = [], extra = [] }) {
  root.classList.toggle('dock', !!dock); root.classList.toggle('menu', !!menu); root.replaceChildren(); const p = document.createElement('div'); p.className = 'kit-panel';
  const h = document.createElement('h1'); h.textContent = title; if (menu) h.style.fontSize = Math.min(76, (innerWidth - 96) / (title.length * 0.54)) + 'px'; if (titleColor) { h.style.color = titleColor; h.style.webkitTextStroke = '2px #14100c'; h.style.paintOrder = 'stroke fill'; } p.appendChild(h);
  if (sub) { const d = document.createElement('div'); d.className = 'kit-sub'; d.textContent = sub; p.appendChild(d); }
  if (stars !== undefined) { const r = document.createElement('div'); r.className = 'kit-stars'; for (let i = 0; i < 3; i++) { const on = i < stars, c1 = on ? ['#f2c230', '#b8860b', '#fff2a0'][0] : '#2a2218', ring = on ? '#b8860b' : '#14100c'; r.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 40 52" width="40" height="52"><path d="M10 0h8l6 18h-9z M30 0h-8l-6 18h9z" fill="${on ? '#c8452e' : '#2a1a18'}" stroke="#14100c" stroke-width="2"/><circle cx="20" cy="32" r="16" fill="${c1}" stroke="#14100c" stroke-width="3"/><circle cx="20" cy="32" r="11.5" fill="none" stroke="${ring}" stroke-width="2"/><polygon points="20,23 22.6,29.4 29.5,29.8 24.2,34.2 26,41 20,37.2 14,41 15.8,34.2 10.5,29.8 17.4,29.4" fill="${on ? '#fff2a0' : '#14100c'}" stroke="#14100c" stroke-width="1.2" stroke-linejoin="miter"/></svg>`); } p.appendChild(r); }
  if (big !== undefined) { const w = document.createElement('div'); w.className = 'kit-bigwrap'; if (burst) { let pts = ''; for (let i = 0; i < 32; i++) { const a = i / 32 * 6.283, r = i % 2 ? 34 : 50; pts += (50 + Math.cos(a) * r).toFixed(1) + ',' + (50 + Math.sin(a) * r).toFixed(1) + ' '; } w.insertAdjacentHTML('beforeend', `<svg class="kit-burst" viewBox="-10 -10 120 120"><polygon points="${pts}" fill="#f2c230" opacity=".55"/></svg><div class="kit-new">NEW BEST</div>`); } const b = document.createElement('div'); b.className = 'kit-big'; b.textContent = big; w.appendChild(b); p.appendChild(w); }
  for (const [a, b] of rows) { const r = document.createElement('div'); r.className = 'kit-row'; const x = document.createElement('span'), y = document.createElement('span'); x.textContent = a; y.textContent = b; r.append(x, y); p.appendChild(r); }
  for (const e of extra) p.appendChild(e);
  const bw = document.createElement('div'); bw.className = 'kit-btns'; for (const [l, f] of buttons) bw.appendChild(btn(l, f)); p.appendChild(bw); if (menu) bw.firstChild?.classList.add('kit-play'); for (const row of (Array.isArray(after[0]) ? after : [after])) if (row.length) { const sm = document.createElement('div'); sm.className = 'kit-small'; sm.style.gridTemplateColumns = `repeat(${row.length},1fr)`; for (const e of row) sm.appendChild(e); p.appendChild(sm); }
  root.appendChild(p); root.hidden = false; p.querySelector('button')?.focus();
}
export const hidePanel = (root) => { root.hidden = true; root.replaceChildren(); };
