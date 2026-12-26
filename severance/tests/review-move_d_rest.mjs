// MOVE-4: one picture of the "rest" fails to download. main.js's own theRest() and arrived() run with stubs; Zones, THEMES, themeOf and FLOORS are the shipped ones.
import { registerHooks } from 'node:module'; import fs from 'node:fs'; import { pathToFileURL, fileURLToPath } from 'node:url';
const AD = fileURLToPath(new URL('../../', import.meta.url)).replace(/\\/g, '/'), V = pathToFileURL(AD + 'party/vendor/').href, S = pathToFileURL(AD + 'severance/').href;
registerHooks({
  resolve(s, c, n) { if (s === 'three') return { url: V + 'build/three.module.min.js', shortCircuit: true }; if (s.endsWith('objects/Reflector.js') || s.endsWith('geometries/DecalGeometry.js')) return { url: 'stub:' + s, shortCircuit: true }; if (s.startsWith('three/addons/')) return { url: V + 'jsm/' + s.slice(13), shortCircuit: true }; return n(s, c); },
  load(u, c, n) { return u.startsWith('stub:') ? { format: 'module', shortCircuit: true, source: 'export class Reflector{} export class DecalGeometry{}' } : n(u, c); } });
const FAIL = process.argv[2] === 'none' ? '' : process.argv[2] || 'fx/blood.webp';
// <img>: every file loads but the one that fails
globalThis.document = { createElementNS: () => { const h = {}; return { style: {}, width: 4, height: 4, addEventListener(t, f) { h[t] = f; }, removeEventListener() {}, set src(v) { setTimeout(() => (FAIL && v.includes(FAIL) ? h.error : h.load).call(this, { type: 'x' }), 1); } }; } };
console.warn = () => {};
const { loadBlood } = await import(S + 'js/fx.js'), { Zones, THEMES, themeOf } = await import(S + 'js/zones.js'), { FLOORS, KINDS, Game } = await import(S + 'js/core.js');
const main = fs.readFileSync(AD + 'severance/js/main.js', 'utf8'), T = (re) => re.exec(main)[0], ok = async () => {};
const zones = new Zones({}, false); zones.propsFor = ok;
const world = { zones, loadDoor: ok, interior: { kit: null, async load() { this.kit = {}; } }, length: 1e9, cellTheme: { get: (k) => themeOf(FLOORS[floorAt], Number(k.split(',')[0])) }, frameAt: (s) => ({ pos: { x: s, z: 0 } }) };
let floorAt = 0; const api = { loaded: false }, g = new Game({ seed: 3 }), logged = [];
const [theRest, arrived] = new Function('world', 'need', 'needStump', 'loadBlood', 'gore', 'warmSplats', 'weapons', 'refresh', 'audio', 'torch', 'api', 'KINDS', 'THEMES', 'have', 'game',
  'const prewarm = { gate: null };' + T(/async function theRest\(\) \{[\s\S]*?\n\}/) + T(/const SMALL = [\s\S]*?\nfunction arrived\(\) \{[\s\S]*?\n\}/) + ';return [theRest, arrived]')
  (world, ok, ok, loadBlood, { ready() {} }, () => {}, { load: ok }, () => {}, { start() {} }, { load: ok }, api, KINDS, THEMES, () => true, g);
await zones.surfacesFor('ward');                               // main.js:1000 loads the first place before Play
theRest().catch((e) => logged.push(1));                       // main.js:1006 only logs it
await new Promise((r) => setTimeout(r, 1500));
let out = [];
for (floorAt = 0; floorAt < 3; floorAt++) { let stop = null; for (let s = 0; s < (FLOORS[floorAt].path.length) * 4 && stop === null; s += 0.25) { g.phase = 'walk'; g.s = s; g.beat = 99; if (!arrived()) stop = s; } out.push(`floor ${floorAt + 1}: ${stop === null ? 'open to the end' : 'the walk stops at ' + stop + ' m of ' + FLOORS[floorAt].path.length * 4 + ', "...loading what is next", for good'}`); }
console.log(api.loaded ? 'PASS' : 'FAIL', 'failed file:', FAIL || '(none)', '| everything loaded:', api.loaded, '| error only logged:', logged.length, '|', out.join(' | '));
process.exit(0);
