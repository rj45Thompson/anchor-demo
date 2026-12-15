// arena-props: no stage hangs legs from a platform down to the floor, and the training room has its own dummy.
import {readFileSync} from 'fs';
const root = new URL('../../../', import.meta.url), {LEDGES, buildSkinnedLedge} = await import(new URL('ledges.js', root)), bad = [];
// a stub three.js that only remembers how low each part reaches
const made = [], ctx = new Proxy({}, {get: () => () => {}, set: () => true});
globalThis.document = {createElement: () => ({getContext: () => ctx})};
class Geo { constructor(a, b, c) { this.h = b; this.low = -b / 2; made.push(this); this.attributes = {position: {count: 0}, normal: {}, uv: {}}; } translate(x, y) { this.low += y; return this; } rotateZ() { return this; } }
class Cyl extends Geo { constructor(rt, rb, h) { super(0, h, 0); } }
const THREE = {BoxGeometry: Geo, CylinderGeometry: Cyl, CanvasTexture: class {}, MeshStandardMaterial: class {}, Mesh: class {}};
for (const [id, L] of Object.entries(LEDGES)) { made.length = 0; buildSkinnedLedge(THREE, () => ({}), {add() {}}, L, -12, -6, 2.6);
  const low = Math.min(...made.map(g => g.low)); if (low < 1) bad.push(`${id} reaches y=${low.toFixed(1)} under a slab at 2.6`); }
if (!/showDummy\(b\.n===/.test(readFileSync(new URL('view.js', root), 'utf8'))) bad.push('the training room shows the first boss, not a dummy');
console.log(bad.length ? 'FAIL ' + bad.join('; ') : 'ok   ledges float, the dummy is a dummy'); process.exit(bad.length ? 1 : 0);
