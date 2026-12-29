// MOVE-3: one creature file fails to download (weak signal). Shipped monsters.js, small.js, spiders.js run with the repo's own three.js copy;
// viewFor(), arrived() and theRest() are main.js's own text, evaluated with stubs. fetch serves AD's files from disk, except the one that fails.
import { registerHooks } from 'node:module'; import fs from 'node:fs'; import { pathToFileURL, fileURLToPath } from 'node:url';
const AD = fileURLToPath(new URL('../../', import.meta.url)).replace(/\\/g, '/'), V = pathToFileURL(AD + 'party/vendor/').href, S = pathToFileURL(AD + 'severance/').href;
registerHooks({ resolve(s, c, n) { if (s === 'three') return { url: V + 'build/three.module.min.js', shortCircuit: true }; if (s.startsWith('three/addons/')) return { url: V + 'jsm/' + s.slice(13), shortCircuit: true }; return n(s, c); } });
const FAIL = process.argv[2] === 'none' ? '' : process.argv[2] || 'skitterer';
globalThis.self = globalThis; globalThis.window = globalThis;
globalThis.ProgressEvent = class { constructor(t, o) { Object.assign(this, o); this.type = t; } };
globalThis.createImageBitmap = async () => ({ width: 4, height: 4, close() {} });
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'Chrome' }, configurable: true });
const real = globalThis.fetch; let tries = 0;
globalThis.Request = class { constructor(u) { this.url = u; } };
globalThis.fetch = async (r) => { const u = r.url || r; if (u.startsWith('blob:')) return real(u); if (FAIL && u.includes(FAIL)) { tries++; throw new TypeError('Failed to fetch'); } return new Response(fs.readFileSync(u.startsWith('file:') ? fileURLToPath(u) : AD + 'severance/' + u)); };
const warn = console.warn; console.warn = () => {}; console.error = () => {};
const M = await import(S + 'js/monsters.js'), { SmallView } = await import(S + 'js/small.js'), { SpiderView } = await import(S + 'js/spiders.js'), { KINDS, FLOORS, Game } = await import(S + 'js/core.js'), THREE = await import('three');
const keys = ['skitter', 'infant', 'worm', 'crawler', 'spider', 'spiderBone', 'spiderSac'];
await M.need(keys); await M.need(keys);
console.log('file that failed:', FAIL || '(none)', '- downloads tried:', tries, '- not here:', keys.filter((k) => !M.have(k)).join() || 'nothing');
const main = fs.readFileSync(AD + 'severance/js/main.js', 'utf8');
const arrivedSrc = /const SMALL = [\s\S]*?\nfunction arrived\(\) \{[\s\S]*?\n\}/.exec(main)[0], viewLine = /const v = new \(VIEW\[.*\r?\n/.exec(main)[0];
const scene = new THREE.Scene(), frame = { room: 8, at: () => ({ pos: new THREE.Vector3(), right: new THREE.Vector3(1, 0, 0), dir: new THREE.Vector3(0, 0, 1), fwd: new THREE.Vector3(0, 0, 1) }) };
const viewFor = new Function('VIEW', 'KINDS', 'MonsterView', 'scene', 'gore', 'return (m, frame) => {' + viewLine + 'return v}')({ any: SmallView, spider: SpiderView }, KINDS, M.MonsterView, scene, { world: { push() {}, zones: { props: [] } } });
const kinds = Object.keys(KINDS).filter((k) => KINDS[k].small);
// the first floor as shipped, played until the first beat that brings a small one
const g = new Game({ seed: 3 });
const api = { loaded: true };   // theRest() has finished: need() swallows the failure
const arrived = new Function('KINDS', 'api', 'game', 'world', 'THEMES', 'have', 'prewarm', arrivedSrc + ';return arrived')(KINDS, api, g, { frameAt: () => ({ pos: { x: 0, z: 0 } }), length: 99, cellTheme: new Map(), interior: { kit: 1 }, zones: { surf: {} } }, {}, M.have, { gate: null });
const OWN = (m) => KINDS[m.kind].rig === 'any' || KINDS[m.kind].rig === 'spider';   // the ones with a view of their own (main.js:11); the big ones have a stand-in body
let bad = 0, frames = 0, crashed = 0, first = null, seen = new Set(), hp0 = g.hp;
for (let i = 0; i < 60 * 240 && g.phase !== 'dead' && g.phase !== 'won'; i++) {
  if (arrived()) { g.sense(0, 0); g.step(1 / 60); g.drain(); }
  if (g.phase === 'clear') { seen.clear(); }
  frames++; bad = 0;
  try { for (const m of g.monsters) if (OWN(m) && !seen.has(m.id)) { viewFor(m, frame); seen.add(m.id); } }
  catch (e) { crashed++; bad = 1; if (!first) first = { at: (i / 60).toFixed(1) + ' s', beat: g.beat, phase: g.phase, error: e.message, hearts: g.hp }; }
  if (i % 12 === 0 && !g.freeze?.on) for (const m of g.monsters) if (['coming', 'strike'].includes(m.state) && (seen.has(m.id) || !OWN(m))) { g.slash(m.id, ['head']); break; }
}
console.log(crashed ? 'FAIL' : 'PASS', `frames that threw before anything was drawn: ${crashed}; game went on: phase ${g.phase}, hearts ${g.hp}`, first ? JSON.stringify(first) : '');
process.exit(0);
