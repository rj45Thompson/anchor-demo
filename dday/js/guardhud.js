// Whom to save, on the screen: her name and how much of her is left over the ship under attack, the same at the edge of the glass with an arrow while she is out of view,
// the call and how it ended in big letters, and the eight ships in a row at the top. Nothing is written to the page that has not changed.
import * as THREE from 'three';
import {HURT_AT, tally} from './guard.js';
const RED_AT = 30;   // below this her bar is red and blinks

const PLANE = '<svg viewBox="0 0 40 30" aria-hidden="true"><path d="M20 1c1.6 0 2.2 2 2.3 5l.2 4 15 2.6c1.6.4 1.6 3.4 0 3.6L22.6 17l-.7 7 5 1.6c.8.4.8 2.2 0 2.4H13.100c-.8-.2-.8-2 0-2.400l5-1.600-.7-7-14.900-.8c-1.600-.2-1.600-3.200 0-3.600l15-2.600.2-4C17.800 3 18.400 1 20 1z"/></svg>';
const CSS = `
.gtag { position: absolute; left: 0; top: 0; width: 140px; margin-left: -70px; white-space: nowrap; text-align: center; pointer-events: none; will-change: transform; z-index: 3; }
.gtag b { display: block; font: 400 17px var(--stencil); letter-spacing: .1em; color: #ffe9c0; text-shadow: 0 0 5px #000, 0 2px 0 #000, 0 0 2px #000; }
.gtag i { display: block; height: 9px; margin: 2px 20px 0; border: 1px solid #e8dcb8; background: #140d08d0; box-shadow: 0 0 5px #000; }
.gtag u { display: block; height: 100%; width: 100%; transform-origin: 0 50%; background: #8fbf5a; }
.gtag[data-s=hurt] u { background: #f0a83a; } .gtag[data-s=burn] u { background: #ff2f1a; animation: gblink 1.1s steps(2, jump-none) infinite; }
@keyframes gblink { from { opacity: 1; } to { opacity: .35; } }
@media (prefers-reduced-motion: reduce) { .gtag u { animation: none !important; } }
.high::after { content: ''; position: absolute; left: 50%; top: 3px; margin-left: -8px; border: 8px solid transparent; border-top: 0; border-bottom: 13px solid #ff4a3a; }
.gtag s { display: none; width: 34px; height: 22px; margin: 7px auto 0; background: #ffb03a; clip-path: polygon(0 0, 100% 50%, 0 100%, 26% 50%); }   /* a long dart: a triangle with three equal sides points three ways */
.gtag.edge s { display: block; }
#gsay { position: absolute; left: 50%; top: 21%; transform: translateX(-50%); width: min(620px, 94vw); text-align: center; font: 400 30px/1.15 var(--stencil); letter-spacing: .06em; color: #ffdfae; text-shadow: 0 0 14px #000, 0 3px 0 #000, 0 0 3px #000; pointer-events: none; opacity: 0; transition: opacity .25s; z-index: 4; }
#gsay.on { opacity: 1; } #gsay.good { color: #c4e69a; } #gsay.bad { color: #ff8a6a; }
#gsay small { display: block; font: 400 15px var(--stencil); letter-spacing: .14em; color: #efe3c4; margin-top: 3px; }
#ghome { position: absolute; left: 50%; top: max(8px, env(safe-area-inset-top)); transform: translateX(-50%); display: flex; gap: 5px; pointer-events: none; z-index: 2; }
#ghome svg { width: 27px; height: 20px; fill: #d9cfae; filter: drop-shadow(0 1px 2px #000); }
#ghome svg[data-s=hurt] { fill: #f0a83a; } #ghome svg[data-s=burn] { fill: #ff4a2a; } #ghome svg[data-s=lost] { fill: #3a3a40; } #ghome svg[data-s=helps] { fill: #a9d977; }
body.guard:not(.touch) #ghome { top: 54px; }   /* a PC has the gun's name plate at the top */
body.cine #ghome, body.cine .gtag, body.seg #ghome { display: none; }
body.guard.cine #tFire, body.guard.cine #tZoom { display: none; }   /* the bombs fall by themselves */
body.guard.touch #calls { display: none; }
body.guard #chatter { bottom: 19%; background: #0b0a07b8; padding: 3px 9px 4px; } /* never over the fight: on the dark of the gun */
@media (orientation: portrait) { body.guard.touch #chatter { left: 114px; right: 8px; width: auto; max-width: none; transform: none; top: auto; bottom: calc(env(safe-area-inset-bottom) + 98px); font-size: 14px; } }
@media (orientation: landscape) and (max-height: 520px) { body.guard.touch #chatter { top: auto; right: auto; left: calc(env(safe-area-inset-left) + 112px); transform: none; bottom: 8px; max-width: 232px; } }   /* sideways: on the dark of the left gun, clear of the sight, the dials and Fire */
#fleet { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px 8px; margin: 0; padding: 0; list-style: none; }
#fleet li { position: relative; text-align: center; }
#fleet i { display: block; aspect-ratio: 1; border: 2px solid #8a7640; background: #3d4029 url(art/nose.webp) 0 0 / 400% 200%; box-shadow: 0 2px 4px #000a; }
#fleet b { display: block; font: 400 14px/1.1 var(--stencil); letter-spacing: .03em; margin-top: 4px; white-space: nowrap; color: var(--paper); }
#fleet span { display: block; font-size: 12px; line-height: 1.2; color: #bdb191; }
#fleet li.saved span { color: #a9d977; }
#fleet li.lost i { filter: grayscale(1) brightness(.38); border-color: #5a4a3a; } #fleet li.lost b { color: #97907c; text-decoration: line-through; } #fleet li.lost span { color: #ff8a6a; }
#results.fleet .card.small { width: min(480px, 94vw); }
@media (max-width: 480px) { #results.fleet .card { padding: 2px 0; gap: 8px; } #results.fleet h2 { font-size: 27px; } #results.fleet .date { font-size: 13px; } #results.fleet .sub { font-size: 15px; line-height: 1.3; } #fleet b { font-size: 12px; letter-spacing: 0; } #fleet span { font-size: 11px; } #fleet li.saved span, #fleet span { white-space: nowrap; } }
@media (max-height: 560px) { #fleet { grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 6px; } #fleet b { font-size: 12px; letter-spacing: 0; } #fleet span { font-size: 11px; } #results.fleet .card.small { width: min(760px, 94vw); gap: 5px 10px; padding: 0 10px; } #results.fleet #resRows { grid-template-columns: repeat(3, 1fr auto); padding: 4px 6px; } }
@media (orientation: portrait) { body.guard.touch #goal { top: calc(env(safe-area-inset-top) + 92px); } #gsay { top: 17%; font-size: 26px; } #ghome { top: calc(env(safe-area-inset-top) + 62px); } }
@media (orientation: landscape) and (max-height: 520px) { #gsay { top: 13%; font-size: 26px; } #ghome { top: 8px; } #ghome svg { width: 23px; height: 17px; } }`;

export function makeGuardHud(camera) {
  const css = document.createElement('style'); css.textContent = CSS; document.head.append(css); document.body.classList.add('guard');
  const hud = document.querySelector('#hud'), v = new THREE.Vector3();
  const tags = [0, 1, 2, 3].map(() => { const d = document.createElement('div'); d.className = 'gtag'; d.hidden = true; d.innerHTML = '<b></b><i><u></u></i><s></s>'; hud.append(d); return {d, name: d.children[0], bar: d.querySelector('u'), arrow: d.children[2], was: {}}; });
  const say = document.createElement('div'); say.id = 'gsay'; say.setAttribute('role', 'status'); hud.append(say);
  const row = document.createElement('div'); row.id = 'ghome'; row.setAttribute('aria-label', 'The ships we look after'); row.innerHTML = PLANE.repeat(8); hud.append(row);
  const goal = ['long', 'short'].map((k) => document.querySelector('#goal .' + k)), words = goal.map((g) => g.textContent);
  // the gun camera of a PC, looked up twice a second: a name goes under it, not over its caption
  const cam0 = document.querySelector('#guncam'); let box = null, look = 0;
  let left = 0, floor = 0;   // floor: where the headline ends; her name never slides under it
  const show = (big, small, kind, secs) => { say.className = kind + ' on'; say.textContent = big; if (small) { const s = document.createElement('small'); s.textContent = small; say.append(s); } left = secs; floor = say.offsetTop + say.offsetHeight + 6; };
  const set = (t, k, x, f) => { if (t.was[k] !== x) { t.was[k] = x; f(x); } };
  const state = (s) => (s.state === 'falling' || s.state === 'gone' ? 'lost' : s.hp < RED_AT ? 'burn' : s.hp < HURT_AT ? 'hurt' : s.helps ? 'helps' : 'ok');
  return {
    event(e, b) {
      const n = (id) => b.squad.ships[id].name.toUpperCase();
      if (e.type === 'call') show(e.ids.length > 1 ? `Fighters on ${n(e.ids[0])} and ${n(e.ids[1])}!` : `Fighters on ${n(e.ids[0])}!`, e.ids.length > 1 ? 'Both sides' : b.guard.side < 0 ? 'Left side' : 'Right side', '', 3.2);
      if (e.type === 'dive') show('Down on them!', 'Out of the clouds', '', b.guard.film === false ? 1.7 : 3);
      if (e.type === 'beside') show(e.ids ? '' : `Save ${b.guard.targets.map(n).join(' and ')}!`, '', '', 1.6);
      if (e.type === 'saved') show(`${n(e.id)} is saved!`, '“You saved us! God bless you!”', 'good', 3.4);
      if (e.type === 'held') show(`${n(e.id)} is still flying`, '', '', 3);
      if (e.type === 'shiplost') show(`We lost ${n(e.id)}`, '', 'bad', 3);
      if (e.type === 'turn') show("He's coming for us!", '', 'bad', 1.8);
      if (e.type === 'driven') show('Back into the cloud', 'Patching the holes', 'bad', 3);
    },
    // the raid is ours to show, or the real mission has the screen
    show(on) { document.body.classList.toggle('guard', on); row.hidden = say.hidden = !on; goal.forEach((g, i) => { g.textContent = on ? 'You wait above the clouds. Save the bombers below.' : words[i]; }); if (!on) for (const t of tags) t.d.hidden = true; },
    // two: the cameras of two gunners, each with half the screen
    update(b, on, dt, two = null) {
      if (left > 0 && (left -= dt) <= 0) say.classList.remove('on');
      if (!on) { for (const t of tags) if (!t.d.hidden) t.d.hidden = true; }
      const W = two ? innerWidth / 2 : innerWidth, H = innerHeight, side = W > H && H < 520 ? 178 : 72, g = b.guard, called = on && (g.stage === 'call' || (g.stage === 'drop' && g.film === false && g.t <= 1.9)), live = called || (on && ['fight', 'drop'].includes(g.stage));   // called: she is still under the cloud, so her name waits at the edge she will be on
      b.squad.ships.forEach((s, i) => { const el = row.children[i], q = state(s); if (el.__s !== q) { el.__s = q; el.dataset.s = q; } });
      if ((look -= dt) <= 0) { look = 0.5; const q = on && cam0 && !cam0.hidden ? cam0.getBoundingClientRect() : null; box = q && q.width && !document.body.classList.contains('touch') ? q : null; }
      const put = [];
      if (on) tags.forEach((t, i) => {
        const view = two ? i >> 1 : 0, cam = two ? two[view] : camera, which = two ? i % 2 : i, s = live && (two || i < 2) && which < g.targets.length ? b.squad.ships[g.targets[which]] : null, up = !!s && s.state !== 'falling' && s.state !== 'gone';
        if (t.d.hidden === up) t.d.hidden = !up;
        if (!up) return;
        set(t, 'n', s.name, (x) => { t.name.textContent = x; });
        set(t, 'h', Math.round(s.hp / 2) * 2, (x) => { t.bar.style.transform = `scaleX(${x / 100})`; });
        set(t, 's', state(s), (x) => { t.d.dataset.s = x; });
        v.fromArray(s.pos).applyMatrix4(cam.matrixWorldInverse);
        const behind = v.z > -1, dx = v.x, dy = v.y, k = 1 / Math.tan(cam.fov * Math.PI / 360);
        let x = behind ? 9 : v.x / -v.z * k / cam.aspect, y = behind ? 9 : v.y / -v.z * k;
        const edge = called || behind || Math.abs(x) > 0.9 || y > 0.86 || y < -0.3;   // low is behind the gun and the buttons: an arrow then
        set(t, 'e', edge, (q) => t.d.classList.toggle('edge', q));
        let px, py;
        if (edge) { const a = called ? (s.x < 0 ? Math.PI : 0) : Math.atan2(dy, dx); px = W / 2 + Math.max(-W / 2 + side, Math.min(W / 2 - side, Math.cos(a) * W)); py = H * 0.42 - Math.max(-H * 0.04, Math.min(H * 0.2, Math.sin(a) * H * 0.4)); set(t, 'a', Math.round(-a * 20) / 20, (q) => { t.arrow.style.transform = `rotate(${q}rad)`; }); }
        else { px = Math.max(side > 100 ? 158 : 66, Math.min(W - 66, (x + 1) / 2 * W)); py = Math.max(H * 0.2, (1 - y) / 2 * H - 9 / -v.z * k * H / 2 - 40); }
        if (side > 100 && px > W - 440) py = Math.min(py, H - 190);   // sideways the crew's line has the place over the dials: her name stays above it   // over her: under her are the guns
        if (left > 0) py = Math.max(py, floor);
        if (box && px + 72 > box.left && px - 72 < box.right && py < box.bottom + 8) py = box.bottom + 8;
        for (const o of put) if (o[2] === view && Math.abs(o[0] - px) < 132 && Math.abs(o[1] - py) < 62) {   // two names never lie on each other: side by side, or one under the other at the edge
          const to = o[0] + (px < o[0] ? -132 : 132); if (to > side && to < W - 66) px = to; else py = o[1] + (o[1] > H * 0.4 ? -64 : 64);
        }
        put.push([px, py, view]);
        set(t, 'p', `translate(${Math.round(px + view * W)}px, ${Math.round(py)}px)`, (q) => { t.d.style.transform = q; });
      });
    },
  };
}

// the last screen: how many of the eight came home, and each of them by her picture and her name
const TIMES = ['', 'You saved her', 'Saved twice', 'Saved three times'];
export function endScreen(b) {
  const all = tally(b), n = all.filter((s) => s.home).length, saves = all.reduce((k, s) => k + s.saves, 0), box = document.querySelector('#results');
  box.classList.add('fleet');
  let ul = document.querySelector('#fleet');
  if (!ul) { ul = document.createElement('ul'); ul.id = 'fleet'; document.querySelector('#resRows').before(ul); }
  ul.replaceChildren(...all.map((s, i) => {
    const li = document.createElement('li'), pic = document.createElement('i'), name = document.createElement('b'), how = document.createElement('span');
    li.className = s.home ? (s.saves ? 'saved' : '') : 'lost';
    pic.style.backgroundPosition = `${i % 4 / 3 * 100}% ${i > 3 ? 100 : 0}%`;
    name.textContent = s.name; how.textContent = s.home ? TIMES[s.saves] ?? `Saved ${s.saves} times` : 'Shot down';
    if (s.home && !s.saves) how.textContent = 'Came home';
    li.append(pic, name, how); return li;
  }));
  return {n, saves, title: `${n} of ${all.length} ships came home`,
    line: n === 8 ? 'Every one of them. They will be talking about you for years.' : n >= 6 ? 'Eighty men went out. Most of them owe you a drink.' : n >= 3 ? 'They hit us hard. The ones who made it know who to thank.' : n ? 'A bad night. Too many empty bunks.' : 'Nobody came back with us.'};
}
