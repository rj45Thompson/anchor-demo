// touch.js - the drag race on a phone: bigger controls, a settings sheet in place of the row of small pills, and a control size (S, M, L)
// the player picks and the page keeps. Only on a touch screen (pointer:coarse) in the drag-only page (?drag=only, dragrace/); a computer's
// layout is untouched. Every size is AUTHORED against the screens the owner plays on (844x390, 915x360, 740x360 on their side, 412x800
// upright); dragrace/hud_check.py measures them in a browser (each control at least THUMB px each way, clear of the others, the middle of
// the screen and both cars kept free).
import { createBackGuard } from '../void-titan/backkey.js';
export const SIZES = { S: 0.85, M: 1, L: 1.2 };
export const SIZE_KEY = 'dragrace.cs';
export const THUMB = 56;   // px, the least a control is, each way (the owner: "super small and hard to move")

export const readSize = () => { try { const s = localStorage.getItem(SIZE_KEY); return Object.hasOwn(SIZES, s) ? s : 'M'; } catch (e) { return 'M'; } };
export function setSize(s) {
  if (!Object.hasOwn(SIZES, s)) throw new Error('touch.js: no control size ' + s);
  document.documentElement.dataset.cs = s;
  try { localStorage.setItem(SIZE_KEY, s); } catch (e) { /* a private window: kept for this visit */ }
  for (const b of document.querySelectorAll('#dset [data-cs]')) b.setAttribute('aria-pressed', String(b.dataset.cs === s));
}

// the sizes come from the screen's height (landscape) or width (upright) times --cs; --L and --R are what the gauge cluster and the times
// leave to the controls at each side
const CSS = `
html.touchui{--cs:1}html.touchui[data-cs="S"]{--cs:.85}html.touchui[data-cs="L"]{--cs:1.2}
html.touchui header>button.pill,html.touchui header>span.pill{display:none!important}
html.touchui #dhow{display:none!important}
#dgear{display:none}
html.touchui #dgear{display:flex;align-items:center;justify-content:center;position:fixed;z-index:60;top:calc(8px + env(safe-area-inset-top,0px));left:calc(8px + env(safe-area-inset-left,0px));width:${THUMB}px;height:${THUMB}px;padding:0;border-radius:16px;
  background:rgba(14,16,20,.88);border:2px solid rgba(255,255,255,.35);color:#fff;font:800 13px/1 'Chakra Petch',system-ui,sans-serif;letter-spacing:.02em;touch-action:manipulation}
html.touchui #dgear:active{background:var(--accent)}
html.touchui #auto{top:calc(8px + env(safe-area-inset-top,0px))!important;left:calc(${THUMB + 16}px + env(safe-area-inset-left,0px))!important;min-height:${THUMB}px;min-width:${THUMB + 24}px;padding:0 18px!important;font-size:16px!important;border-radius:16px;z-index:60}
html.touchui #dset{position:fixed;inset:0;z-index:2147482000;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;padding:8px}
html.touchui #dset[hidden]{display:none}
#dset .box{width:min(760px,100%);max-height:100%;overflow:auto;background:#14171c;border:1px solid rgba(255,255,255,.2);border-radius:18px;padding:12px 14px;box-sizing:border-box;color:#e8ecef;font-family:'Chakra Petch',system-ui,sans-serif}
#dset h2{margin:0 0 8px;font-size:15px;letter-spacing:.12em;text-transform:uppercase;color:#ffb38f}
#dset .rows{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
#dset button{min-height:${THUMB}px;min-width:${THUMB}px;border-radius:14px;border:2px solid rgba(255,255,255,.25);background:#1f242b;color:#e8ecef;font:700 15px/1.15 'Chakra Petch',system-ui,sans-serif;padding:6px 10px;touch-action:manipulation}
#dset button[aria-pressed="true"]{border-color:#ffb38f;background:#2a2320}
#dset .row2{display:flex;gap:8px;align-items:center;margin-top:8px;flex-wrap:wrap}#dset .row2 b{font-size:13px;letter-spacing:.06em;color:#a3abb0;margin-right:4px}
#dset .seg{display:flex;gap:6px}#dset .seg button{width:${THUMB + 10}px;font-size:20px}#dset .seg button[aria-pressed="true"]{background:var(--accent);border-color:#ffb38f;color:#fff}
#dset .acts{display:flex;gap:8px;margin-top:8px}#dset .acts button{flex:1}#dset .acts .go{background:var(--accent);border-color:#ffb38f;color:#fff}
@media (orientation:portrait){#dset .rows{grid-template-columns:repeat(2,1fr)}}
@media (pointer:coarse) and (orientation:landscape){
  html.touchui body.dragmode{--pk:clamp(80px,calc(28vh*var(--cs)),200px);--gate:clamp(120px,calc(42vh*var(--cs)),250px);--sw:calc(var(--pk)*.9);--sh:clamp(110px,calc(36vh*var(--cs)),240px);--nos:clamp(72px,calc(22vh*var(--cs)),130px);--gz:calc(var(--pk)*1.15);--shw:calc(var(--pk)*1.2);--L:0px;--R:0px}
  html.touchui body.dragmode:not(.clutchmode){--L:calc(10px + var(--gz) + 12px);--R:calc(8px + var(--shw) + 12px)}
  html.touchui body.dragmode:not(.clutchmode).hasnos{--L:calc(10px + var(--gz) + 8px + var(--nos) + 12px)}
  html.touchui body.dragmode.clutchmode{--L:calc(10px + var(--sw) + 12px);--R:calc(6px + var(--gate) + 8px + var(--pk) + 12px)}
  html.touchui body.dragmode.clutchmode.hasnos{--R:calc(6px + var(--gate) + 8px + var(--pk) + 8px + var(--nos) + 12px)}
  html.touchui #dtouch{padding:0}
  html.touchui body.dragmode:not(.clutchmode) #dgas{position:fixed;left:10px;bottom:calc(10px + env(safe-area-inset-bottom,0px));width:var(--gz);height:var(--gz);font-size:22px}
  html.touchui body.dragmode.clutchmode #dgas{position:fixed;left:auto;right:calc(6px + var(--gate) + 8px);bottom:calc(6px + env(safe-area-inset-bottom,0px));width:var(--pk);height:var(--pk);font-size:20px}
  html.touchui body.dragmode:not(.clutchmode) #dtouch .shiftcol{position:fixed;right:8px;bottom:calc(10px + env(safe-area-inset-bottom,0px));width:var(--shw);gap:8px;align-items:stretch}
  html.touchui body.dragmode #dtouch .shiftcol button{width:100%;height:calc(var(--pk)*1.0);font-size:22px}
  html.touchui body.dragmode #dtouch .shiftcol button.down{height:max(${THUMB + 6}px,calc(var(--pk)*.5));font-size:20px}
  html.touchui body.dragmode.clutchmode #dslider{position:fixed;left:10px;bottom:calc(10px + env(safe-area-inset-bottom,0px));margin:0;width:var(--sw);height:var(--sh)}
  html.touchui body.dragmode.clutchmode #dgate{right:6px;bottom:calc(8px + env(safe-area-inset-bottom,0px))}
  html.touchui body.dragmode #dtree{top:72px}
  html.touchui body.dragmode.hascluster #dcluster{bottom:46px;left:var(--L);right:var(--R);margin:0 auto;transform:none;width:min(calc(100vw - var(--L) - var(--R)),calc(25vh*var(--clar,1.6)))}   /* 12-24 above the times line, not behind it (the panel cut the gauge's lower rim) */
  html.touchui body.dragmode #dpanel{left:var(--L);right:var(--R)}
  html.touchui body.dragmode:not(.hascluster) #hud-speed{bottom:calc(46px + env(safe-area-inset-bottom,0px));width:clamp(96px,24vmin,200px);height:clamp(96px,24vmin,200px)}   /* 12-24 landscape: the round gauge above the times line (the panel cut its lower rim) */
  html.touchui body.dragmode #dnos{position:fixed;bottom:calc(10px + env(safe-area-inset-bottom,0px));width:var(--nos);height:var(--nos)}
  html.touchui body.dragmode:not(.clutchmode) #dnos{left:calc(10px + var(--gz) + 8px)}
  html.touchui body.dragmode.clutchmode #dnos{right:calc(6px + var(--gate) + 8px + var(--pk) + 8px)}
}
@media (pointer:coarse) and (orientation:portrait){
  html.touchui body.dragmode{--pk:clamp(96px,calc(26vw*var(--cs)),170px);--gate:min(calc(100vw - 16px),calc(62vw*var(--cs)),340px);--sw:calc(var(--pk)*.95);--sh:calc(var(--pk)*1.7);--nos:clamp(56px,calc(100vw - 10px - var(--pk)*1.3 - 16px - var(--pk)*1.5 - 10px),calc(var(--pk)*.75))}   /* 12-25 upright: the NOS button is whole, at least 56 px wide, in the gap between GAS and SHIFT (it was cut off by SHIFT) */
  html.touchui body.dragmode #dtouch{padding:0}
  html.touchui body.dragmode:not(.clutchmode) #dgas{position:fixed;left:10px;bottom:calc(12px + env(safe-area-inset-bottom,0px));width:calc(var(--pk)*1.3);height:calc(var(--pk)*1.3);font-size:22px}
  html.touchui body.dragmode:not(.clutchmode) #dtouch .shiftcol{position:fixed;right:10px;bottom:calc(12px + env(safe-area-inset-bottom,0px));width:calc(var(--pk)*1.5);gap:8px;align-items:stretch}
  html.touchui body.dragmode #dtouch .shiftcol button{width:100%;height:calc(var(--pk)*1.2);font-size:22px}
  html.touchui body.dragmode #dtouch .shiftcol button.down{height:max(${THUMB + 6}px,calc(var(--pk)*.6))}
  html.touchui body.dragmode.clutchmode #dgas{position:fixed;left:10px;right:auto;bottom:calc(var(--gate) + 28px + env(safe-area-inset-bottom,0px));width:var(--pk);height:var(--pk);margin:0}
  html.touchui body.dragmode.clutchmode #dgate{left:auto;right:8px;bottom:calc(12px + env(safe-area-inset-bottom,0px))}
  html.touchui body.dragmode.clutchmode #dslider{position:fixed;left:10px;bottom:calc(12px + env(safe-area-inset-bottom,0px));margin:0;width:var(--sw);height:calc(var(--gate) - 4px)}
  html.touchui body.dragmode #dnos{position:fixed;width:var(--nos);height:var(--nos)}
  html.touchui body.dragmode:not(.clutchmode) #dnos{left:calc(10px + var(--pk)*1.3 + 8px);bottom:calc(12px + env(safe-area-inset-bottom,0px))}
  html.touchui body.dragmode.clutchmode #dnos{left:calc(10px + var(--pk) + 8px);bottom:calc(var(--gate) + 28px + env(safe-area-inset-bottom,0px))}
  html.touchui body.dragmode{--ledt:calc(100px + env(safe-area-inset-top,0px))}   /* under MENU, AUTO, BACK and the full-screen ask: the shift lights are what the player is told to watch */
  html.touchui body.dragmode #dleds{top:var(--ledt)}
  html.touchui body.dragmode #dtrac{top:calc(var(--ledt) + clamp(14px,3.6vmin,34px) + 10px)}
  html.touchui body.dragmode #dpanel{top:calc(var(--ledt) + clamp(14px,3.6vmin,34px) + 10px + clamp(20px,3.2vmin,30px) + 30px)}
  html.touchui body.dragmode #dtree{top:76px}
  html.touchui body.dragmode.hascluster #dcluster{left:auto;right:10px;width:calc(100vw - var(--pk)*1.1 - 30px);bottom:calc(var(--gate) + 24px + env(safe-area-inset-bottom,0px))}
  html.touchui body.dragmode:not(.clutchmode).hascluster #dcluster{bottom:calc(var(--pk)*1.9 + 36px);left:0;right:0;margin:0 auto;transform:none;width:min(calc(100vw - 20px),440px)}
  html.touchui body.dragmode #hud-speed{bottom:calc(var(--gate) + 24px)}
  /* 12-23 (the lobby, from the live pictures): upright mid-race the gauge lay on the car and the times table over the upper middle. The gauge goes down
     between GAS and SHIFT (a little under each button's edge: the gap is only 70 px on a 390 px phone), the times are one thin line under the bar */
  html.touchui body.dragmode:not(.clutchmode) #hud-speed{left:50%;right:auto;transform:translateX(-50%);width:max(84px,min(170px,calc(100vw - 20px - var(--pk)*2.8 + 22px)));height:max(84px,min(170px,calc(100vw - 20px - var(--pk)*2.8 + 22px)));bottom:calc(12px + env(safe-area-inset-bottom,0px));pointer-events:none;z-index:1}
  html.touchui body.dragmode:not(.clutchmode).hasnos #hud-speed{bottom:calc(var(--nos) + 22px + env(safe-area-inset-bottom,0px))}   /* the nitrous button fills the gap: the gauge stands on it */
  html.touchui body.dragmode #dpanel{left:8px;right:8px;width:auto;max-width:none;min-width:0;display:flex;justify-content:center;align-items:center;gap:8px;padding:1px 8px;line-height:1.1;border-radius:8px;background:rgba(10,10,10,.5);top:calc(var(--ledt) + clamp(14px,3.6vmin,34px) + 10px + clamp(20px,3.2vmin,30px) + 26px)}   /* under the traction word (HOOKED) */
  html.touchui body.dragmode #dcar{display:none}
  html.touchui body.dragmode #dtimes{display:flex;gap:10px;flex-wrap:nowrap}
  html.touchui body.dragmode #dtimes div{flex-direction:row;align-items:baseline;gap:3px;line-height:1.25;white-space:nowrap}
  html.touchui body.dragmode #dtimes span{font-size:10px}html.touchui body.dragmode #dtimes b{font-size:12px}
  html.touchui body.dragmode #dtimes [data-k="kmh100"]{display:none}
}
/* the result: MENU stays reachable but out of the RACE AGAIN bar's way (it lay over it, sideways) */
html.touchui body.dragover #dgear{top:auto!important;bottom:calc(8px + env(safe-area-inset-bottom,0px));left:calc(8px + env(safe-area-inset-left,0px))!important}
`;

// it plays held upright too (2026-12-17): the layout above has its own portrait places, and no turn-your-phone wall
function uprightOption() { document.documentElement.classList.add('upright'); }
const PILLS = ['mute', 'radio', 'motion', 'dcam', 'dbox', 'rain', 'look', 'pic', 'auto'];   // 12-24 'look': night or day (app.js)

/** hooks: { garage(): open the garage, how(): show the controls card } */
export function initTouch(hooks) {
  if (!matchMedia('(pointer:coarse)').matches) return false;
  const root = document.documentElement;
  root.classList.add('touchui'); uprightOption();
  const st = document.createElement('style'); st.id = 'touchcss'; st.textContent = CSS; document.head.appendChild(st);
  const gear = document.createElement('button');
  gear.id = 'dgear'; gear.type = 'button'; gear.setAttribute('aria-label', 'Settings'); gear.textContent = 'MENU';
  const set = document.createElement('div');
  set.id = 'dset'; set.hidden = true; set.setAttribute('role', 'dialog'); set.setAttribute('aria-label', 'Settings');
  set.innerHTML = '<div class="box"><h2>Settings</h2><div class="rows"></div><div class="row2"><b>CONTROL SIZE</b><div class="seg">' +
    Object.keys(SIZES).map((k) => '<button type="button" data-cs="' + k + '" aria-pressed="false">' + k + '</button>').join('') +
    '</div></div><div class="acts"><button type="button" data-act="garage">GARAGE</button><button type="button" data-act="how">HOW TO DRIVE</button><button type="button" class="go" data-act="close">DONE</button></div></div>';
  document.body.append(gear, set);
  const rows = set.querySelector('.rows');
  const sync = () => { for (const b of rows.children) { const p = document.getElementById(b.dataset.pill); if (p) { b.textContent = p.dataset.menu && !/ ON$/.test(p.textContent) ? p.dataset.menu : p.textContent; b.setAttribute('aria-pressed', p.getAttribute('aria-pressed') || 'false'); } } };
  for (const id of PILLS) {
    const p = document.getElementById(id); if (!p) continue;
    const b = document.createElement('button'); b.type = 'button'; b.dataset.pill = id;
    b.addEventListener('click', () => { p.click(); setTimeout(sync, 60); });
    rows.appendChild(b);
  }
  const open = () => { sync(); set.hidden = false; };
  const close = () => { set.hidden = true; };
  gear.addEventListener('click', open);
  gear.addEventListener('touchend', (e) => { if (e.cancelable) e.preventDefault(); open(); });   // a second finger gets no click: the other thumb is on the gas
  // the phone's Back shuts the garage or this sheet; with neither open it leaves as before
  const garage = () => document.querySelector('#dgarage:not([hidden])');
  const back = createBackGuard({ isOpen: () => !set.hidden || !!garage(), close: () => { const g = garage(); if (g) g.querySelector('[data-close]').click(); else close(); }, hist: history });
  addEventListener('popstate', back.pop);
  new MutationObserver(back.sync).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
  set.addEventListener('click', (e) => { if (e.target === set) close(); });
  set.addEventListener('keydown', (e) => e.stopPropagation());
  for (const b of set.querySelectorAll('[data-cs]')) b.addEventListener('click', () => setSize(b.dataset.cs));
  set.querySelector('[data-act="close"]').addEventListener('click', close);
  set.querySelector('[data-act="garage"]').addEventListener('click', () => { close(); hooks.garage && hooks.garage(); });
  set.querySelector('[data-act="how"]').addEventListener('click', () => { close(); hooks.how && hooks.how(); });
  setSize(readSize());
  return true;
}
