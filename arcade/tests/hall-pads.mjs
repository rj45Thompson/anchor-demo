// Two gamepads plugged in: can player 1 walk in the hall? Slices main.js's pads() and lobby.js's setPad + walking lines, and profile.js's gamepad().
import fs from 'node:fs'; import {pathToFileURL} from 'node:url';
const AD = import.meta.dirname.replaceAll('\\', '/') + '/../../';
const main = fs.readFileSync(AD + 'arcade/main.js', 'utf8'), lob = fs.readFileSync(AD + 'arcade/lobby.js', 'utf8'), prof = fs.readFileSync(AD + 'arcade/profile.js', 'utf8');
const a0 = main.indexOf('  const padOf = [];'), a1 = main.indexOf('  let last = performance.now();', a0), padsSrc = main.slice(a0, a1);
const setPadSrc = lob.split('\n').find((l) => l.includes('const setPad = (x, z)'));
const l0 = lob.split('\n').find((l) => l.includes('let vx = (held.r')), l1 = lob.split('\n').find((l) => l.includes('if (!vx && !vz && target)')), l2 = lob.split('\n').find((l) => l.includes('const L = Math.hypot(vx, vz), push')), l3 = lob.split('\n').find((l) => l.includes('if (L) { const sp = walkSpeed(push)'));
const g0 = prof.indexOf('  const pads = [];'), g1 = prof.indexOf('  paint();', g0), gpSrc = prof.slice(g0, g1);
const P = await import(pathToFileURL(AD + 'arcade/places.js')), {STREET} = await import(pathToFileURL(AD + 'void-titan/server/lobby.js')), {WORLD} = await import(pathToFileURL(AD + 'arcade/floor.js')), {TERRACE} = await import(pathToFileURL(AD + 'arcade/terrace-map.js'));
const boundSrc = 'const BOUND = ' + /BOUND = (ROOM === 'hall' \? \{[^}]*\} : \{[^}]*\});/.exec(lob)[1] + ';';   // the edge of the one floor (2cefd8ec)
const btn = (...on) => Array.from({length: 17}, (_, i) => ({pressed: on.includes(i)}));
function hall(padsNow, frames = 60, card = false) {
  const log = {acts: 0, menuOpen: 0, menuShut: 0, steps: 0}, els = {'#arcMenu': {hidden: true}, '#hubAct': {onclick() { log.acts++; }}, '#siGo': {click() {}}}, $ = (s) => els[s];
  const env = new Function('$', 'log', 'P', 'STREET', 'navigator', 'game', 'introOpen', 'card', 'ROOM', 'WORLD', 'TERRACE', `
    ${boundSrc}
    const held = {}, stickV = {x: 0, z: 0}, padV = {x: 0, z: 0}, a = {x: P.START.x, z: P.START.z}, walkRound = P.walkRound, SPEED = 6.5, walkSpeed = (p) => SPEED * p; let target = null, arrived = false;
    ${setPadSrc}
    const lobby = {setPad}; const menu = (on) => { $('#arcMenu').hidden = !on; on ? log.menuOpen++ : log.menuShut++; };
    const step = () => { log.steps++; }, done = () => {}, close = () => {};
    const openCard = () => null, profile = {isOpen: () => card, gamepad: (() => { ${gpSrc}; return gamepad; })()};
    ${padsSrc}
    return {pads, a, walk(dt) { ${l0}\n ${l1}\n ${l2}\n ${l3}\n }};`)($, log, P, STREET, {getGamepads: () => padsNow.map((p, i) => p && {...p, index: i})}, {cab: null}, () => false, card, 'hall', WORLD, TERRACE);
  for (let i = 0; i < frames; i++) { env.pads(); env.walk(1 / 60); }
  return {moved: +Math.hypot(env.a.x - P.START.x, env.a.z - P.START.z).toFixed(2), ...log};
}
const idle = {axes: [0, 0], buttons: btn()}, drift = {axes: [0.04, -0.03], buttons: btn()};
const right = {axes: [1, 0], buttons: btn()}, A = {axes: [0, 0], buttons: btn(0)}, S = {axes: [0, 0], buttons: btn(9)};
const t = (name, got, want, ok) => console.log((ok ? 'ok   ' : 'FAIL ') + name + ': ' + JSON.stringify(got) + '  (should be ' + want + ')', ok || (process.exitCode = 1) ? '' : '');
let r = hall([right]); t('control, one pad, stick right 1 s', r.moved, 'about 6.5 m', r.moved > 5);
r = hall([null, right]); t('control, one pad in slot 2', r.moved, 'about 6.5 m', r.moved > 5);
r = hall([right, idle]); t('two pads, P1 stick right 1 s, P2 at rest', r.moved, 'about 6.5 m', r.moved > 5);
r = hall([right, drift]); t('two pads, P2 at rest with normal drift', r.moved, 'about 6.5 m', r.moved > 5);
r = hall([idle, right]); t('two pads, P2 stick right', r.moved, 'about 6.5 m', r.moved > 5);
r = hall([A]); t('control, one pad, A held 1 s: presses', r.acts, '1', r.acts === 1);
r = hall([A, idle]); t('two pads, P1 holds A 1 s: presses', r.acts, '1', r.acts === 1);
r = hall([S]); t('control, one pad, START held 1 s: menu opens/shuts', [r.menuOpen, r.menuShut], '[1,0]', r.menuOpen === 1 && r.menuShut === 0);
r = hall([S, idle]); t('two pads, P1 holds START 1 s: menu opens/shuts', [r.menuOpen, r.menuShut], '[1,0]', r.menuOpen === 1 && r.menuShut === 0);
r = hall([right], 60, true); t('control, profile card, one pad, one push of the stick: steps', r.steps, '1', r.steps === 1);
r = hall([right, idle], 60, true); t('profile card, two pads, one push: steps', r.steps, '1', r.steps === 1);
