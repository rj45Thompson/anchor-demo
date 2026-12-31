// The token machine's card in the hall: can a gamepad close it, and what does a phone's Back button do while it is up?
// Real: coins.js (imported), main.js pads() and the back-guard line (sliced), void-titan/backkey.js (imported), lobby.js setPad (sliced).
import fs from 'node:fs'; import {pathToFileURL} from 'node:url'; import {mkEl} from './hall-kit.mjs';
const AD = import.meta.dirname.replaceAll('\\', '/') + '/../../';
const tell = (s) => { console.log(s); if (s.startsWith('FAIL')) process.exitCode = 1; };
const made = []; const kids = {}; document.createElement = () => { const e = mkEl(); e.setAttribute = () => {}; const q = {}; e.querySelector = (s) => q[s] || (q[s] = Object.assign(mkEl(), {getContext: mkEl().getContext})); made.push(e); return e; }; globalThis.Image = class {}; globalThis.cancelAnimationFrame = () => {};
const {createCoins} = await import(pathToFileURL(AD + 'arcade/coins.js').href), {createBackGuard} = await import(pathToFileURL(AD + 'void-titan/backkey.js').href), {makeLeave} = await import(pathToFileURL(AD + 'arcade/play3d/padkeys.js').href);
const main = fs.readFileSync(AD + 'arcade/main.js', 'utf8'), a0 = main.indexOf('  const padOf = [];'), padsSrc = main.slice(a0, main.indexOf('  let last = performance.now();', a0));
const b0 = main.indexOf('  const press = (id) =>'), backLine = main.slice(b0, main.indexOf('\n', main.indexOf('const back = createBackGuard(', b0)));
const coins = createCoins({sfx: {play() {}}}); let pushes = 0, padv = {x: 0, z: 0};
const menuEl = mkEl(); menuEl.hidden = true; const els = {'#arcMenu': menuEl, '#hubAct': {onclick: () => coins.open()}}; let pad1 = null;
const env = new Function('$', 'navigator', 'game', 'lobby', 'menu', 'profile', 'introOpen', 'createBackGuard', 'history', 'cardUp', 'coins', 'hoops', 'poster', 'makeLeave', 'guestAt', `${backLine}\n${padsSrc}\n return {pads, back};`)((s) => els[s], {getGamepads: () => [pad1]}, {cab: null}, {setPad: (x, z) => { padv = {x, z}; }}, (on) => { menuEl.hidden = !on; }, {isOpen: () => false, gamepad() {}, close() {}}, () => false, createBackGuard, {pushState() { pushes++; }, back() {}}, () => false, coins, {isOpen: false}, () => {}, makeLeave, null);
const press = (n, axes = [0, 0]) => { pad1 = {axes, buttons: Array.from({length: 17}, (_, i) => ({pressed: i === n}))}; env.pads(); pad1 = {axes: [0, 0], buttons: Array(17).fill({pressed: false})}; env.pads(); };
press(9); tell((!menuEl.hidden ? 'ok   ' : 'FAIL ') + 'control: START opens the menu'); press(1); tell((menuEl.hidden ? 'ok   ' : 'FAIL ') + 'control: B closes the menu');
menuEl.hidden = false; env.back.sync(); tell((pushes === 1 ? 'ok   ' : 'FAIL ') + 'control: menu open, a spare Back step is kept (' + pushes + ')'); menuEl.hidden = true; env.back.pop(); pushes = 0;
press(0); tell((coins.isOpen ? 'ok   ' : 'FAIL ') + 'A at THE MACHINE opens its card');
for (let b = 0; b < 17; b++) if (b !== 9) press(b); tell((!coins.isOpen ? 'ok   ' : 'FAIL ') + 'gamepad: every button pressed once, card still up = ' + coins.isOpen + ' (B should close it, as it closes the menu)');
pad1 = {axes: [1, 0], buttons: Array(17).fill({pressed: false})}; coins.open(); env.pads(); tell((!padv.x ? 'ok   ' : 'FAIL ') + 'stick right with the card up: the hero under it is told to walk ' + JSON.stringify(padv));
env.back.sync(); tell((pushes === 1 ? 'ok   ' : 'FAIL ') + 'phone: card up, spare Back step kept = ' + (pushes === 1) + ' (without one, Back leaves the arcade)');
coins.close(); tell((!coins.isOpen ? 'ok   ' : 'FAIL ') + 'control: STEP AWAY closes it');
process.exit(process.exitCode || 0);
