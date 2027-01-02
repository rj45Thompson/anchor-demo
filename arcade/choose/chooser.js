// CHOOSE GAME: the one list of every game. The page arcade/choose/ and the lobby (main.js, over the floor) both build it from here and from catalog.js.
//   createChooser({parent, onPlay(game), onWalk(game) | null, onClose(), closeText})  -> {open, close, isOpen, step(dx, dy), press()}
// A real button or link on every card (touch, mouse, keys, a controller); the moving pictures are live.js on top.
import {sections, find, recent, CATALOG, ARCADE} from './catalog.js';
import {createLive} from './live.js';

const BASE = new URL('./', import.meta.url);
// small marks, drawn (no emoji): who can play and with what
const svg = (d, label) => `<svg viewBox="0 0 24 24" role="img" aria-label="${label}"><title>${label}</title>${d}</svg>`;
const ICON = {
  player: '<circle cx="12" cy="7" r="4.6"/><path d="M3 22c0-6 4-9 9-9s9 3 9 9z"/>',
  phone: '<path d="M6 1h12v22H6zm2 3v14h8V4zm3 16v1.6h2V20z" fill-rule="evenodd"/>',
  keys: '<path d="M1 5h22v14H1zm3 3v2.6h2.6V8zm4.5 0v2.6h2.6V8zm4.4 0v2.6h2.6V8zm4.5 0v2.6H20V8zM6 13.6v2.4h12v-2.4z" fill-rule="evenodd"/>',
  pad: '<path d="M6 5h12l5 11c1 4-3 5-5 2l-2-3H8l-2 3c-2 3-6 2-5-2zm0 3v2H4v2h2v2h2v-2h2v-2H8V8zm9.5 1.2a1.6 1.6 0 1 0 .01 0zm3 2.6a1.6 1.6 0 1 0 .01 0z" fill-rule="evenodd"/>',
  camera: '<path d="M2 6h5l2-3h6l2 3h5v15H2zm10 3a5 5 0 1 0 .01 0zm0 2.6a2.4 2.4 0 1 1-.01 0z" fill-rule="evenodd"/>',
};
export function marks(g) {
  const [lo, hi] = g.players, n = lo === hi ? String(lo) : lo + '-' + hi;
  return `<span class="chzWho" aria-label="${n} ${hi === 1 ? 'player' : 'players'}">${svg(ICON.player, hi === 1 ? 'player' : 'players')}<b>${n}</b></span>`
    + (g.phone ? svg(ICON.phone, 'phone') : '') + (g.keys ? svg(ICON.keys, 'keyboard') : '') + (g.pad ? svg(ICON.pad, 'controller') : '') + (g.camera ? svg(ICON.camera, 'camera') : '')
    + (g.age ? `<em class="chzAge">${g.age}</em>` : '') + (g.computer ? '<em class="chzPc">NEEDS A COMPUTER</em>' : '') + (g.guest ? '<em class="chzPc">ANOTHER SITE</em>' : '');
}
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

export function createChooser({parent = document.body, onPlay, onWalk = null, onClose = () => {}, closeText = 'BACK', list = CATALOG} = {}) {
  if (!document.getElementById('chzCss')) { const l = document.createElement('link'); l.id = 'chzCss'; l.rel = 'stylesheet'; l.href = new URL('choose.css', BASE).href; document.head.appendChild(l); }
  const root = el('div', 'chz'); root.hidden = true; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Choose a game');
  root.innerHTML = `<header class="chzTop"><h1>CHOOSE GAME</h1><input class="chzFind" type="search" placeholder="Search" aria-label="Search the games" autocomplete="off" spellcheck="false"><button type="button" class="chzBtn chzClose"></button></header>
  <div class="chzScroll"><nav class="chzTabs" aria-label="Groups"></nav><div class="chzBody"></div><p class="chzNone" hidden>No game by that name.</p></div><canvas class="chzGl" aria-hidden="true"></canvas>`;
  parent.appendChild(root);
  const q = (s) => root.querySelector(s), scroll = q('.chzScroll'), body = q('.chzBody'), tabs = q('.chzTabs'), search = q('.chzFind'), canvas = q('.chzGl'), closer = q('.chzClose');
  closer.textContent = closeText; closer.onclick = () => api.close();

  const seen = new Map();   // picture element -> id, the ones in view
  const watch = 'IntersectionObserver' in window ? new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) seen.set(e.target, e.target.closest('.chzCard').dataset.cab); else seen.delete(e.target); dirty(); }, {root: scroll}) : null;
  function card(g, sec) {
    const c = el('article', 'chzCard'); c.dataset.cab = g.id; c.dataset.group = g.group;
    const go = el('button', 'chzGo'); go.type = 'button'; go.setAttribute('aria-label', 'Play ' + g.title);
    const pic = el('span', 'chzPic'); pic.dataset.key = sec + '-' + g.id; const im = el('img'); im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; im.width = 320; im.height = 180; im.src = new URL('clips/' + g.id + '.still.webp', BASE).href; im.onerror = () => { im.onerror = null; im.src = new URL('ui/list/' + g.id + '.webp', ARCADE).href; }; pic.appendChild(im);
    const m = el('span', 'chzMarks'); m.innerHTML = marks(g);
    go.append(pic, el('b', 'chzName', g.title), el('small', 'chzLine', g.line), m); go.onclick = () => onPlay(g); c.appendChild(go);
    if (onWalk) { const w = el('button', 'chzWalk', 'WALK THERE'); w.type = 'button'; w.setAttribute('aria-label', 'Walk to ' + g.title + ' in the arcade'); w.onclick = () => onWalk(g); c.appendChild(w); }
    if (watch) watch.observe(pic);
    return c;
  }
  function build() {
    if (watch) watch.disconnect(); seen.clear(); body.textContent = ''; tabs.textContent = '';
    const words = search.value.trim(), shown = words ? [{id: 'found', name: 'FOUND', games: find(words, list)}] : sections(recent(), list);
    tabs.hidden = !!words; q('.chzNone').hidden = !(words && !shown[0].games.length);
    for (const s of shown) {
      if (!s.games.length) continue;
      const box = el('section', 'chzSec'); box.dataset.group = s.id; box.appendChild(el('h2', '', s.name));
      const grid = el('div', 'chzGrid'); for (const g of s.games) grid.appendChild(card(g, s.id)); box.appendChild(grid); body.appendChild(box);
      if (!words && s.id !== 'last') { const t = el('button', 'chzBtn', s.name); t.type = 'button'; t.dataset.to = s.id; t.onclick = () => { box.scrollIntoView({block: 'start', behavior: still.matches ? 'auto' : 'smooth'}); box.querySelector('.chzGo').focus({preventScroll: true}); }; tabs.appendChild(t); }
    }
    dirty();
  }

  /* ---------------- the moving pictures ---------------- */
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let live = null, asked = false, raf = 0, last = -1, quiet = 0, stop = false;
  const dirty = () => { last = -1; };
  const hush = () => { quiet = performance.now() + 140; canvas.style.visibility = 'hidden'; dirty(); };
  scroll.addEventListener('scroll', hush, {passive: true}); addEventListener('resize', hush);
  function tick(t) {
    raf = requestAnimationFrame(tick); pad(t);
    if (!live || stop || still.matches || t < quiet || document.hidden) { if (still.matches) canvas.style.visibility = 'hidden'; return; }
    const step = Math.floor(t / 1000 * 8); if (step === last) return; last = step;
    try { const n = live.draw([...seen].map(([e, id]) => ({el: e, id})), t / 1000); canvas.style.visibility = ''; window.__chooseLive = {backend: live.backend, shown: n, inView: seen.size}; } catch (e) { stop = true; canvas.style.visibility = 'hidden'; console.warn('choose: pictures stand still', e); }
  }
  function startLive() {
    if (asked || still.matches) return; asked = true;
    // after the stills have had their turn
    setTimeout(() => createLive(canvas, BASE).then((l) => { live = l; dirty(); }).catch((e) => console.warn('choose: no 3D here, still pictures', e)), 600);
  }

  /* ---------------- keys and a controller ---------------- */
  function step(dx, dy) {
    const all = [...root.querySelectorAll('button, input')].filter((b) => b.offsetParent), cur = all.includes(document.activeElement) ? document.activeElement : null;
    if (!cur) { const f = body.querySelector('.chzGo'); if (f) f.focus(); return; }
    const mid = (b) => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [cx, cy] = mid(cur); let best = null, bd = 1e9;
    for (const b of all) { if (b === cur) continue; const [x, y] = mid(b), on = (x - cx) * dx + (y - cy) * dy, off = Math.abs((x - cx) * dy) + Math.abs((y - cy) * dx); if (on < 8 || dx && off > 40) continue; const d = on + off * 2; if (d < bd) { bd = d; best = b; } }
    if (best) { best.focus({preventScroll: true}); (best.closest('.chzCard') || best).scrollIntoView({block: 'nearest'}); }
  }
  const press = () => { const f = document.activeElement; if (f && root.contains(f) && f.tagName === 'BUTTON') f.click(); else step(1, 0); };
  let held = {k: '', at: 0, a: true, b: true};
  function pad(t) {
    if (!navigator.getGamepads) return; const p = [...navigator.getGamepads()].find(Boolean); if (!p) return;
    const B = (i) => !!(p.buttons[i] && p.buttons[i].pressed), ax = p.axes[0] || 0, ay = p.axes[1] || 0;
    const dx = B(15) || ax > 0.55 ? 1 : B(14) || ax < -0.55 ? -1 : 0, dy = dx ? 0 : B(13) || ay > 0.55 ? 1 : B(12) || ay < -0.55 ? -1 : 0, k = dx + ',' + dy;
    if ((dx || dy) && (k !== held.k || t > held.at)) { held.at = t + (k === held.k ? 140 : 380); step(dx, dy); } held.k = k;
    const a = B(0), b = B(1) || B(3); if (a && !held.a) press(); held.a = a; if (b && !held.b) api.close(); held.b = b;
  }
  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const typing = e.target === search, d = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[e.code];
    e.stopPropagation();   // the hall under the list does not walk
    if (e.code === 'Escape') { e.preventDefault(); if (typing && search.value) { search.value = ''; build(); } else api.close(); return; }
    if (d && !(typing && d[0])) { e.preventDefault(); step(...d); return; }
    if (typing) { if (e.code === 'Enter') { e.preventDefault(); const f = body.querySelector('.chzGo'); if (f) f.click(); } return; }
    if (e.code === 'KeyG' && !e.repeat) { e.preventDefault(); api.close(); return; }
    if (e.key.length === 1 && e.key !== ' ' && matchMedia('(pointer:fine)').matches) search.focus();   // just start typing
  }
  search.addEventListener('input', () => { build(); scroll.scrollTop = 0; });

  const api = {
    root,
    isOpen: () => !root.hidden,
    open() {
      if (!root.hidden) return; root.hidden = false; search.value = ''; build(); scroll.scrollTop = 0;
      held = {k: '', at: 0, a: true, b: true};   // a button still down from opening does nothing
      addEventListener('keydown', onKey, true); raf = requestAnimationFrame(tick); startLive(); hush();
      if (matchMedia('(pointer:fine)').matches) { const f = body.querySelector('.chzGo'); if (f) f.focus({preventScroll: true}); }
    },
    close() { if (root.hidden) return; root.hidden = true; cancelAnimationFrame(raf); removeEventListener('keydown', onKey, true); canvas.style.visibility = 'hidden'; onClose(); },
    step, press,
  };
  return api;
}
