// blueprint.js: the Blueprint page. The game runs in the frame on one side. On the other is a graph in the style of a visual-scripting
// editor, read from core.js (blueprint_graph.js): a box per method of class Game, a wire per call. watch() counts every real call, and
// each box and wire lights as the code behind it runs. Pan, pinch or wheel to move about; FOLLOW keeps the latest event in view.
import { extractGraph, layout, watch, humanize, SIZE, HIDE_WIRES_FROM } from './blueprint_graph.js';

const $ = (s) => document.querySelector(s), NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
const FLASH = 480, STEADY = 20, HOT = '#ffd166', CALM = '#8fd8ff';   // a method that runs 20+ times a second is shown steady and calm; a rare one flashes
//                                 // ms a box or wire stays lit after its code runs
const HEAD = { event: '#b4231f', fn: '#2a5fa8', pure: '#2f8a3e' };
const PIN = ['#6ee7b7', '#fca5a5', '#fde68a', '#a5b4fc', '#f9a8d4', '#7dd3fc'];

async function main() {
  const src = await (await fetch('core.js')).text();
  const graph = extractGraph(src), L = layout(graph), svg = $('#bp'), world = el('g', {}, svg);
  const wireEls = new Map(), nodeEls = new Map();
  const anchor = (id, k, side) => { const p = L.pos.get(id); return side === 'in' ? [p.x, p.y + SIZE.head + SIZE.row / 2] : [p.x + p.w, p.y + SIZE.head + SIZE.row * (1 + k) + SIZE.row / 2]; };
  // wires first, so the boxes sit over them
  for (const w of graph.wires) {
    const [x1, y1] = anchor(w.from, w.pin, 'out'), [x2, y2] = anchor(w.to, 0, 'in'), d = Math.max(36, (x2 - x1) / 2);
    wireEls.set(w.from + '>' + w.to, el('path', { d: `M${x1},${y1} C${x1 + d},${y1} ${x2 - d},${y2} ${x2},${y2}`, class: 'wire' }, world));
  }
  for (const n of graph.nodes.values()) {
    const p = L.pos.get(n.id), g = el('g', { class: 'node', transform: `translate(${p.x},${p.y})`, 'data-id': n.id, tabindex: 0, role: 'button', 'aria-label': humanize(n.id) }, world);
    const kind = n.id === graph.root ? 'event' : n.pure ? 'pure' : 'fn';
    el('rect', { class: 'body', width: p.w, height: p.h, rx: 7 }, g);
    const head = el('path', { class: 'head', d: `M0,7 a7,7 0 0 1 7,-7 h${p.w - 14} a7,7 0 0 1 7,7 v${SIZE.head - 7} h-${p.w} z`, fill: HEAD[kind] }, g);
    el('text', { class: 'title', x: 10, y: 16 }, g).textContent = (n.id === graph.root ? 'Event ' : '') + humanize(n.id);
    const badge = el('text', { class: 'count', x: p.w - 2, y: -3, 'text-anchor': 'end' }, g);
    // pins: the way in (a white arrow for a step that changes things, a dot for one that only answers), then its inputs, then one way out per call
    const rowY = (k) => SIZE.head + SIZE.row * (1 + k) + SIZE.row / 2;
    if (n.id !== graph.root) el(n.pure ? 'circle' : 'path', n.pure ? { cx: 0, cy: rowY(-1), r: 4.5, class: 'pin data' } : { d: `M-5,${rowY(-1) - 5} l9,5 l-9,5 z`, class: 'pin exec' }, g);
    n.params.forEach((q, i) => { el('circle', { cx: 0, cy: rowY(i), r: 4, fill: PIN[i % PIN.length], class: 'pin data' }, g); el('text', { class: 'pl', x: 9, y: rowY(i) + 3.5 }, g).textContent = q; });
    n.calls.filter((c) => c !== HIDE_WIRES_FROM).forEach((c, i) => { el('path', { d: `M${p.w - 4},${rowY(i) - 5} l9,5 l-9,5 z`, class: 'pin exec' }, g); el('text', { class: 'pl', x: p.w - 11, y: rowY(i) + 3.5, 'text-anchor': 'end' }, g).textContent = humanize(c).toLowerCase(); });
    nodeEls.set(n.id, { g, head, badge, base: HEAD[kind], p });
  }
  svg.insertBefore(world, null);

  /* ---------------- the code behind a box ---------------- */
  let selected = null;
  function select(id) {
    selected = id; for (const [k, v] of nodeEls) v.g.classList.toggle('sel', k === id);
    if (!id) { $('#code').hidden = true; return; }
    const n = graph.nodes.get(id), s = graph.sourceOf(id);
    $('#codeTitle').textContent = `${graph.className}.${id}()  ·  core.js line ${s.from}`;
    $('#codeDoc').textContent = n.doc || (n.calls.length ? 'calls ' + n.calls.join(', ') : 'a leaf: it calls no other method');
    $('#codeSrc').textContent = s.text.replace(/^ {2}/gm, '');
    $('#code').hidden = false;
  }
  $('#codeX').onclick = () => select(null);

  /* ---------------- the game's frame, and the watcher on its rules ---------------- */
  const frame = $('#game'); let w = null;
  const hook = () => {
    const G = frame.contentWindow && frame.contentWindow.shatterbelt && frame.contentWindow.shatterbelt.Game;
    if (!G || (w && w.G === G)) return;
    if (w) w.stop();
    w = Object.assign(watch(G, graph), { G }); $('#wait').hidden = true;
  };
  const poll = setInterval(hook, 250); hook();
  // Esc shuts the code, from the page or from inside the game
  const esc = (e) => { if (e.key === 'Escape' && !$('#code').hidden) { e.preventDefault(); e.stopPropagation(); select(null); } };
  const escIn = () => { try { frame.contentWindow.addEventListener('keydown', esc, true); } catch (_) {} };
  addEventListener('keydown', esc, true); frame.addEventListener('load', escIn); escIn();
  addEventListener('pagehide', () => { clearInterval(poll); if (w) w.stop(); });

  /* ---------------- pan, zoom, fit, follow ---------------- */
  let vb = { x: 0, y: 0, w: L.W, h: L.H }, follow = matchMedia('(max-width:700px), (max-height:500px)').matches, drag = null, free = 0;
  const paneBox = () => svg.getBoundingClientRect();
  const apply = () => svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
  function fit() {
    const r = paneBox(), k = Math.min(r.width / L.W, r.height / L.H, 1.4), w2 = r.width / k, h2 = r.height / k;
    vb = { x: (L.W - w2) / 2, y: (L.H - h2) / 2, w: w2, h: h2 }; apply();
  }
  const upp = () => vb.w / (paneBox().width || 1);   // graph units a screen pixel covers
  function zoomAt(f, cx, cy) {
    const r = paneBox(), ux = vb.x + (cx - r.left) * upp(), uy = vb.y + (cy - r.top) * upp(), nw = Math.min(L.W * 2, Math.max(180, vb.w * f)), k = nw / vb.w;
    vb = { x: ux - (ux - vb.x) * k, y: uy - (uy - vb.y) * k, w: nw, h: vb.h * k }; apply();
  }
  const pts = new Map(); let pinch = 0, moved = 0;
  svg.addEventListener('pointerdown', (e) => { svg.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; if (pts.size === 2) pinch = Math.hypot(...[...pts.values()].reduce((a, p) => [a[0] - p.x, a[1] - p.y], [0, 0])); });
  svg.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; moved += Math.abs(dx) + Math.abs(dy);
    if (pts.size === 1) { if (moved > 6) { vb.x -= dx * upp(); vb.y -= dy * upp(); apply(); free = performance.now(); } }
    else if (pts.size === 2) { p.x = e.clientX; p.y = e.clientY; const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) zoomAt(pinch / d, (a.x + b.x) / 2, (a.y + b.y) / 2); pinch = d; free = performance.now(); return; }
    p.x = e.clientX; p.y = e.clientY;
  });
  const up = (e) => {
    if (pts.size === 1 && moved <= 6) { const g = document.elementFromPoint(e.clientX, e.clientY)?.closest('.node'); select(g ? g.dataset.id : null); frame.focus(); }
    pts.delete(e.pointerId); pinch = 0;
  };
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', (e) => { pts.delete(e.pointerId); pinch = 0; });
  svg.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(Math.exp(e.deltaY * 0.0015), e.clientX, e.clientY); free = performance.now(); }, { passive: false });
  svg.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset && e.target.dataset.id) { e.preventDefault(); select(e.target.dataset.id); } });
  const setFollow = (on) => { follow = on; $('#follow').setAttribute('aria-pressed', String(on)); if (on) { free = 0; const r = paneBox(); const k = Math.min(1.15, Math.max(0.55, 560 / Math.max(r.width, 1))); vb.w = r.width * k; vb.h = r.height * k; apply(); } else fit(); };
  $('#fit').onclick = () => { setFollow(false); };
  $('#follow').onclick = () => setFollow(!follow);
  $('#codeBtn').onclick = () => select(selected ? null : graph.root);   // CODE: the main loop's own source, or close it
  // a mouse or a finger on the page's buttons does not take the keys from the game (a button worked with the keyboard keeps them)
  for (const id of ['#fit', '#follow', '#codeBtn', '#codeX']) $(id).addEventListener('click', (e) => { if (e.detail) frame.focus(); });
  new ResizeObserver(() => { if (follow) setFollow(true); else fit(); }).observe(svg);

  /* ---------------- the frame loop: light what ran ---------------- */
  const rate = new Map(), prev = new Map(); let rateT = 0, badgeT = 0, last = performance.now();
  function frameLoop(now) {
    requestAnimationFrame(frameLoop); const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!w) return;
    if (now - rateT > 1000) { for (const [id, h] of w.hits) { rate.set(id, h.n - (prev.get(id) || 0)); prev.set(id, h.n); } rateT = now; }
    let fx = 0, fy = 0, fn = 0;
    for (const [id, h] of w.hits) {
      const v = nodeEls.get(id), steady = (rate.get(id) || 0) >= STEADY, raw = Math.max(0, 1 - (now - h.t) / FLASH), a = steady ? Math.min(raw, 0.5) : raw, hot = steady ? CALM : HOT;
      v.g.style.setProperty('--lit', a.toFixed(2)); v.g.style.setProperty('--hot', hot); v.head.setAttribute('fill', a > 0.02 ? mix(v.base, hot, a) : v.base);
      if (a > 0.3 && (rate.get(id) || 0) < 20 && id !== graph.root) { fx += v.p.x + v.p.w / 2; fy += v.p.y + v.p.h / 2; fn++; }
    }
    if (now - badgeT > 250) { for (const [id, h] of w.hits) nodeEls.get(id).badge.textContent = (id === HIDE_WIRES_FROM ? `${graph.nodes.get(id).callers.size} callers, wires not drawn  ` : '') + (h.n ? (h.n > 9999 ? '×' + Math.round(h.n / 1000) + 'k' : '×' + h.n) : ''); badgeT = now; }
    for (const [key, v] of wireEls) { const t = w.wires.get(key), steady = (rate.get(key.split('>')[1]) || 0) >= STEADY, a = t ? Math.max(0, 1 - (now - t) / FLASH) * (steady ? 0.55 : 1) : 0; v.style.setProperty('--lit', a.toFixed(2)); v.style.setProperty('--hot', steady ? CALM : HOT); }
    if (follow && fn && now - free > 2500 && !pts.size) {   // glide to the events that just ran
      const k = Math.min(1, dt * 3), tx = fx / fn - vb.w / 2, ty = fy / fn - vb.h / 2;
      vb.x += (tx - vb.x) * k; vb.y += (ty - vb.y) * k; apply();
    }
  }
  requestAnimationFrame(frameLoop);
  const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  function mix(a, b, t) { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); }

  setFollow(follow); if (!follow) fit();
  $('#stat').textContent = `${graph.nodes.size} methods, ${graph.wires.length} calls, read from core.js`;
  window.__blueprint = { graph, layout: L, get hits() { return w && w.hits; }, get wires() { return w && w.wires; }, get watching() { return !!w; }, select, get selected() { return selected; } };
}
main().catch((e) => { $('#wait').hidden = false; $('#wait').textContent = 'The graph could not load: ' + e.message; console.error(e); });
document.addEventListener('click', (e) => { if (e.target.closest('#gamePane') && e.target.id !== 'game') $('#game').focus(); });
