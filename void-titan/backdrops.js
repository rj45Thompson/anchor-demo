// backdrop hooks: the bet card, the game hall and the trainer are DOM panels over a background layer. A 3D scene module (Meshy art, like shop3d.js)
// registers itself here and the screens mount it into the layer when they open:
//     import {registerBackdrop} from './backdrops.js';
//     registerBackdrop('bets', container => { ...build into container...; return {dispose() {...}}; });   // names: 'bets', 'hall', 'trainer'
// Containers are  #betsBg  (inside the bets card),  #hallBg and #trainerBg  (inside the hall panel). With nothing registered the layer stays empty.
const factories = {}, live = {};
export const registerBackdrop = (name, factory) => { factories[name] = factory; };
export function showBackdrop(name) {
 const box = document.getElementById(name + 'Bg'); if (!box) throw new Error('backdrops: no #' + name + 'Bg container');
 if (live[name] || !factories[name]) return false;
 live[name] = factories[name](box) || {}; return true;
}
export function hideBackdrop(name) { const l = live[name]; if (!l) return; delete live[name]; if (l.dispose) l.dispose(); const box = document.getElementById(name + 'Bg'); if (box) box.innerHTML = ''; }
