// rj-ragdoll-summons: node summonends.test.mjs
import {expired} from './summonends.js';
let bad = 0; const is = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : ' got ' + JSON.stringify(got))); };
const s = (k, x, t, own = 1) => ({k, x, t, own}), names = a => a.map(p => p.k + '@' + p.x);
is('a turret that ran out leaves a body', names(expired([s('turret', 2, .02)], [])), ['turret@2']);
is('a turret still up leaves none', names(expired([s('turret', 2, 5)], [s('turret', 2, 4.98)])), []);
is('one removed early (its owner left) leaves none', names(expired([s('treant', 0, 6)], [])), []);
is('three clones ending together leave three', names(expired([s('clone', -3, .01), s('clone', 0, .01), s('clone', 3, .01)], [])), ['clone@-3', 'clone@0', 'clone@3']);
is('a new turret set down on the frame the old one ends', names(expired([s('turret', 2, .01)], [s('turret', 2, 8)])), ['turret@2']);
is('a walking treant is the same treant', names(expired([s('treant', 5, .2)], [s('treant', 4.95, .18)])), []);
is('another player\'s turret is not this one', names(expired([s('turret', 2, .01, 1)], [s('turret', 2, .01, 2)])), ['turret@2']);
console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);