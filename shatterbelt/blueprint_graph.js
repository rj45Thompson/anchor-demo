// blueprint_graph.js: the graph the Blueprint page draws, read from the game's own rules file, and the watcher that lights it.
// No DOM, no three.js: node tests it (test/blueprint.test.js). Nothing here is written by hand about the game:
//   extractGraph(src)  reads core.js, finds `class Game`, and returns one node per method and one wire per `this.method(...)` call.
//   watch(Game, graph) wraps those methods on the prototype, so every real call is counted and the caller -> callee wire is stamped.
// emit() is called from a dozen places; its wires are left out (it is drawn as a node that lights, with how many callers it has).

const METHOD = /^  ([A-Za-z_]\w*)\(([^)]*)\)\s*\{\s*(?:\/\/.*)?$/;
const PURE = /^(first\w+|centreIsClear|farFromShip|snapshot)$/;   // they only look and answer; the rest change the world
export const HIDE_WIRES_FROM = 'emit';

export function extractGraph(src, className = 'Game', root = 'step') {
  const lines = src.replace(/\r/g, '').split('\n');
  const start = lines.findIndex((l) => l.startsWith(`export class ${className}`) || l.startsWith(`class ${className}`));
  if (start < 0) throw new Error('blueprint: no class ' + className);
  let end = start + 1; while (end < lines.length && lines[end] !== '}') end++;
  const nodes = new Map();
  let cur = null, doc = [];
  for (let i = start + 1; i < end; i++) {
    const l = lines[i], m = METHOD.exec(l);
    if (m && !['if', 'for', 'while', 'switch', 'catch'].includes(m[1]) && m[1] !== 'constructor') {
      cur = {id: m[1], params: m[2].split(',').map((p) => p.trim().replace(/\s*=.*$/, '')).filter(Boolean), line: i + 1, end: i + 1, doc: doc.join(' '), calls: [], pure: PURE.test(m[1]), callers: new Set()};
      nodes.set(cur.id, cur); doc = []; continue;
    }
    if (/^\s*\/\/\s*----/.test(l)) { doc = []; continue; } // a section heading is not the next method's description
    if (/^\s*\/\//.test(l) && /^  \S/.test(l)) { { const t = l.replace(/^\s*\/\/\s?/, '').replace(/^-+\s*|\s*-+$/g, '').trim(); if (t) doc.push(t); } continue; }
    if (l.trim() === '') { if (!cur || cur.end > 0) doc = doc.length && /^  \/\//.test(lines[i + 1] || '') ? doc : []; }
    if (/^  \}\s*$/.test(l) && cur) { cur.end = i + 1; cur = null; doc = []; continue; }
    if (cur) for (const c of l.replace(/\/\/.*$/, '').matchAll(/this\.([A-Za-z_]\w*)\(/g)) {
      if (!cur.calls.includes(c[1])) cur.calls.push(c[1]);
    }
  }
  for (const n of nodes.values()) n.calls = n.calls.filter((c) => nodes.has(c));
  for (const n of nodes.values()) for (const c of n.calls) nodes.get(c).callers.add(n.id);
  // the part of the class the main loop reaches
  const reach = new Set(); const walk = (id) => { if (reach.has(id)) return; reach.add(id); nodes.get(id).calls.forEach(walk); };
  if (!nodes.has(root)) throw new Error('blueprint: no ' + root + '() in ' + className);
  walk(root);
  for (const id of [...nodes.keys()]) if (!reach.has(id)) nodes.delete(id);
  const wires = [];
  for (const n of nodes.values()) for (const c of n.calls) if (c !== HIDE_WIRES_FROM) wires.push({from: n.id, to: c, pin: n.calls.filter((x) => x !== HIDE_WIRES_FROM).indexOf(c)});
  const sourceLines = lines;
  return {nodes, wires, root, className, sourceOf: (id) => { const n = nodes.get(id); return {from: n.line, text: sourceLines.slice(n.line - 1, n.end).join('\n')}; }};
}

// columns by the longest call chain from the main loop; rows stacked and ordered by where the callers' pins are
export const SIZE = {w: 170, head: 22, row: 17, gapX: 66, gapY: 10, pad: 18};
export function layout(graph) {
  const {nodes, root} = graph, col = new Map();
  const depth = (id, d) => { if ((col.get(id) ?? -1) >= d) return; col.set(id, d); for (const c of nodes.get(id).calls) if (c !== HIDE_WIRES_FROM) depth(c, d + 1); };
  depth(root, 0);
  const emit = nodes.get(HIDE_WIRES_FROM);
  if (emit) col.set(HIDE_WIRES_FROM, Math.max(...col.values()));
  const high = (n) => 1 + Math.max(n.params.length, n.calls.filter((c) => c !== HIDE_WIRES_FROM).length, 1);
  const hOf = (n) => SIZE.head + SIZE.row * high(n) + 6;
  const pos = new Map(), cols = [];
  for (const [id, c] of col) (cols[c] ||= []).push(id);
  const outY = (id, k) => pos.get(id).y + SIZE.head + SIZE.row * (1 + k) + SIZE.row / 2;
  cols.forEach((ids, c) => {
    const want = (id) => { const ys = []; for (const p of nodes.get(id).callers) if (pos.has(p) && p !== HIDE_WIRES_FROM) ys.push(outY(p, nodes.get(p).calls.filter((x) => x !== HIDE_WIRES_FROM).indexOf(id)) - SIZE.head - SIZE.row); return ys.length ? ys.reduce((a, b) => a + b) / ys.length : 0; };
    ids.sort((a, b) => want(a) - want(b));
    let y = SIZE.pad;
    for (const id of ids) { const n = nodes.get(id), top = Math.max(y, want(id)); pos.set(id, {x: SIZE.pad + c * (SIZE.w + SIZE.gapX), y: top, h: hOf(n), w: SIZE.w}); y = top + hOf(n) + SIZE.gapY; }
  });
  const W = SIZE.pad * 2 + cols.length * SIZE.w + (cols.length - 1) * SIZE.gapX, H = Math.max(...[...pos.values()].map((p) => p.y + p.h)) + SIZE.pad;
  return {pos, W, H, cols: cols.length};
}

// wrap the graph's methods on Game.prototype: every call is counted, and the wire from the method that made it is stamped.
// -> {hits: Map id -> {n, t}, wires: Map 'a>b' -> t, stop()}   (t: performance.now() of the last call)
export function watch(Game, graph, now = () => performance.now()) {
  const proto = Game.prototype, orig = new Map(), hits = new Map(), wires = new Map(), stack = [];
  for (const id of graph.nodes.keys()) {
    const f = proto[id]; if (typeof f !== 'function') throw new Error('blueprint: Game has no method ' + id);
    orig.set(id, f); hits.set(id, {n: 0, t: -1e9});
    proto[id] = function (...args) {
      const h = hits.get(id), t = now(); h.n++; h.t = t;
      if (stack.length) wires.set(stack[stack.length - 1] + '>' + id, t);
      stack.push(id);
      try { return f.apply(this, args); } finally { stack.pop(); }
    };
  }
  return {hits, wires, stop() { for (const [id, f] of orig) proto[id] = f; }};
}

export const humanize = (id) => id.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
