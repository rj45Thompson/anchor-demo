// review 1228 finding 5: one tap counted twice. A press on the boss-select screen must not fire in the next fight. node presscarry.test.mjs
import {ROSTER, newState, addHero, step, pickBoss} from './sim.js';
export let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL presscarry:', m); } };
const hawk = ROSTER.findIndex((r) => r.n === 'Hawk'), DT = 1 / 60;
const S = newState({pace: 1}), h = addHero(S, {ch: hawk >= 0 ? hawk : 0});
const pc = {s2: 1};                                   // J pressed once on boss select (the super)
step(S, DT, {[h.id]: {pc}}); step(S, DT, {[h.id]: {pc}});   // phase 'select': the press is seen there
const mana0 = h.mana; ok(pickBoss(S, 'vharaxis'), 'pick');
step(S, DT, {[h.id]: {pc}});                          // the same counter, now in the fight: no new press
ok(h.mana >= mana0 - 1e-6 && !(h.sup || (h.cd && h.cd[2] > 0)), 'the select-screen press did not fire the super in the fight (mana ' + mana0.toFixed(1) + ' -> ' + h.mana.toFixed(1) + ', cd ' + (h.cd && h.cd[2]) + ')');
step(S, DT, {[h.id]: {pc: {s2: 2}}});                 // a real press in the fight still works
ok(h.sup || (h.cd && h.cd[2] > 0) || h.mana < mana0, 'a press made in the fight still fires');
if (!fails) console.log('PASS presscarry');
if (fails) process.exit(1);
