// node severance/tests/splash.test.mjs   a splash of blood laid over a wall: right place, right size, and quick enough to happen in a fight
import { readFileSync } from 'node:fs';
class Vector3 { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  applyQuaternion(q) { const { x, y, z } = this, ix = q.w * x + q.y * z - q.z * y, iy = q.w * y + q.z * x - q.x * z, iz = q.w * z + q.x * y - q.y * x, iw = -q.x * x - q.y * y - q.z * z; this.x = ix * q.w - iw * q.x - iy * q.z + iz * q.y; this.y = iy * q.w - iw * q.y - iz * q.x + ix * q.z; this.z = iz * q.w - iw * q.z - ix * q.y + iy * q.x; return this; } }
const src = readFileSync(new URL('../js/fx.js', import.meta.url), 'utf8').replace(/\r/g, ''), take = (a) => src.slice(src.indexOf(a), src.indexOf('\n}\n', src.indexOf(a)) + 3);
const { makeGrid, project } = new Function('THREE', src.match(/^const cell = .*$/m)[0] + take('function makeGrid(') + take('function project(') + 'return { makeGrid, project };')({ Vector3 });
let pass = 0; const bad = [], ok = (l, c, d = '') => { c ? pass++ : bad.push(`${l}: ${d}`); };
// a wall 4 x 3 m in the plane z = 0, facing +z, in 96 x 72 squares, with a second sheet that faces away
const pts = [], N = [96, 72]; for (let i = 0; i < N[0]; i++) for (let j = 0; j < N[1]; j++) { const x = (u) => (u / N[0] - 0.5) * 4, y = (v) => v / N[1] * 3, q = [[x(i), y(j)], [x(i + 1), y(j)], [x(i + 1), y(j + 1)], [x(i), y(j + 1)]]; for (const t of [[0, 1, 2], [0, 2, 3]]) { for (const k of t) pts.push([...q[k], 0]); for (const k of [...t].reverse()) pts.push([...q[k], -0.1]); } }
const geo = { index: null, attributes: { position: { count: pts.length, getX: (i) => pts[i][0], getY: (i) => pts[i][1], getZ: (i) => pts[i][2] } } };
const grid = makeGrid(geo), I = { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] };
const lay = (deg, w, h) => { const a = deg * Math.PI / 360, at = new Vector3(0.3, 1.4, -0.05); return project(grid, grid.near(at, 1.5), I, at, { x: 0, y: 0, z: Math.sin(a), w: Math.cos(a) }, w, h, 1.25, new Vector3(0, 0, 1)); };
const area = (p) => { let s = 0; for (let i = 0; i < p.length; i += 9) { const a = [p[i + 3] - p[i], p[i + 4] - p[i + 1]], b = [p[i + 6] - p[i], p[i + 7] - p[i + 1]]; s += Math.abs(a[0] * b[1] - a[1] * b[0]) / 2; } return s; };
for (const deg of [0, 30, 77]) { const { kp, ku, kn } = lay(deg, 1.2, 0.9); ok(`turned ${deg}: covers its own size, once`, Math.abs(area(kp) - 1.08) < 0.002, area(kp).toFixed(4)); ok(`turned ${deg}: the picture fits on it`, Math.min(...ku) > -1e-6 && Math.max(...ku) < 1 + 1e-6 && Math.min(...ku) < 0.01 && Math.max(...ku) > 0.99); ok(`turned ${deg}: only the side that faces out`, kn.every((v, i) => i % 3 !== 2 || v > 0.99) && kp.every((v, i) => i % 3 !== 2 || Math.abs(v - 0.006) < 1e-6)); }
for (let i = 0; i < 40; i++) lay(i, 1.2, 1.2); const each = []; for (let i = 0; i < 40; i++) { const t = performance.now(); lay(i * 9, 1.6, 1.6); each.push(performance.now() - t); } const ms = each.sort((a, b) => a - b)[20];   // the middle one: another program on the PC must not decide it
ok('a splash takes under 8 ms (measure on a quiet PC)', ms < 8, ms.toFixed(1) + ' ms');
console.log(`splash: ${pass + bad.length} checks, ${bad.length} failed. ${ms.toFixed(1)} ms a splash`); for (const b of bad) console.log('FAIL ' + b); process.exit(bad.length ? 1 : 0);
