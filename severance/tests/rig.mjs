// The real creatures, the real levels and the real furniture in node: no browser, no picture. Used by the *.test.mjs files next to it.
// three.js is the repo's own copy; files come from disk; pictures are stand-ins.
import { registerHooks } from 'node:module';
import fs from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
export const AD = fileURLToPath(new URL('../../', import.meta.url)).replace(/\\/g, '/');
const V = pathToFileURL(AD + 'party/vendor/').href, S = pathToFileURL(AD + 'severance/').href;
registerHooks({ resolve(s, c, n) { if (s === 'three') return { url: V + 'build/three.module.min.js', shortCircuit: true }; if (s.endsWith('/Reflector.js')) return { url: 'data:text/javascript,export class Reflector {}', shortCircuit: true }; if (s.startsWith('three/addons/')) return { url: V + 'jsm/' + s.slice(13), shortCircuit: true }; return n(s, c); } });
globalThis.self = globalThis; globalThis.window = globalThis;
globalThis.ProgressEvent = class { constructor(t, o) { Object.assign(this, o); this.type = t; } };
globalThis.createImageBitmap = async () => ({ width: 4, height: 4, close() {} });
const nothing = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : nothing), apply: () => nothing, set: () => true });
globalThis.document = { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => nothing }) };
const real = globalThis.fetch;
globalThis.Request = class { constructor(u) { this.url = u; } };
globalThis.fetch = async (r) => { const u = String(r.url || r); return u.startsWith('blob:') ? real(u) : new Response(fs.readFileSync(u.startsWith('file:') ? fileURLToPath(u) : AD + 'severance/' + u)); };

let dice = 7; Math.random = () => ((dice = (dice * 16807) % 2147483647) / 2147483647);   // the same run every time
export const THREE = await import('three');
export const M = await import(S + 'js/monsters.js');
export const { Game, FLOORS, KINDS } = await import(S + 'js/core.js');
export const { THEMES } = await import(S + 'js/zones.js');
const { World } = await import(S + 'js/world.js');

// a level as the game builds it once everything has loaded. props: with the furniture (slower)
export async function makeWorld(props = true) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 844 / 390, 0.05, 60);
  const world = new World(scene, camera, false, false);
  const piece = { geo: new THREE.PlaneGeometry(1, 1), mat: new THREE.MeshBasicMaterial() };
  world.interior.kit = Object.fromEntries(['wall', 'floor', 'ceil', 'arch', 'backWall', 'backFloor', 'backCeil'].map((k) => [k, piece]));
  if (props) await Promise.all([world.loadDoor(), ...Object.keys(THEMES).map((k) => world.zones.propsFor(k))]);
  return world;
}
export const frameFor = (world, s) => ({ s, room: world.length - s - 0.4, at: (d) => world.frameAt(s + d) });
export const fx = (world) => ({ world, floorY: 0, pool() {}, land() {}, drip() {}, spray() {}, decal() {} });
// the lens where the walk puts it at s, looking down the corridor
export function look(world, s) {
  const f = world.frameAt(s), c = world.camera;
  c.position.copy(f.pos).setY(1.6); c.lookAt(f.pos.x + f.fwd.x, 1.57, f.pos.z + f.fwd.z); c.updateMatrixWorld(true);
  return c;
}

// Plays ONE beat of the game with the real bodies in it. each(t, game, views) is called on every frame; it returns true to stop.
// act(game, t) may do what a player does (sense, slash).
export function playBeat(world, plan, beat, { secs = 12, dt = 1 / 60, seed = 5, lane, act = () => {}, each = () => {} } = {}) {
  const g = new Game({ seed, strict: true });
  g.plan = { ...plan, beats: [beat, { at: 9999, scare: 'none' }] }; g.s = beat.at - 0.01; g.beat = 0; g.events = [];
  const views = new Map(), f = frameFor(world, beat.at), camera = look(world, beat.at), G = fx(world);
  for (let t = 0; t < secs; t += dt) {
    g.sense(0, 0); act(g, t); g.step(dt); g.drain();
    if (lane !== undefined) for (const m of g.monsters) m.lane = lane;
    for (const m of g.monsters) if (!views.has(m.id)) { views.set(m.id, new M.MonsterView(world.scene, m, f, G)); break; }
    for (const [id, v] of views) { v.held = !!g.freeze?.on; v.lurch = 0; v.update(g.monsters.find((m) => m.id === id), camera, dt, g.enc); }
    if (each(t, g, views, f)) break;
  }
  for (const v of views.values()) v.dispose();
  return g;
}

export function report(name) {
  let pass = 0; const bad = [];
  return {
    ok(label, cond, detail = '') { if (cond) pass++; else bad.push(label + (detail !== '' ? ': ' + detail : '')); },
    end() { console.log(`${name}: ${pass + bad.length} checks, ${bad.length} failed.`); for (const b of bad) console.log('FAIL ' + b); process.exit(bad.length ? 1 : 0); },
  };
}
