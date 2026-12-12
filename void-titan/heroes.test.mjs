// aaa-default-hero: a new save opens on a modelled flagship; CPU allies are never the stick heroes.
import {ROSTER} from './sim.js';
import {OPENING_HERO, openingHero, cpuHero} from './heroes.js';

let bad = 0;
const ok = (c, m) => { if (!c) { bad++; console.log('FAIL ' + m); } };
const ID = n => ROSTER.findIndex(r => r.n === n);
const fresh = i => !ROSTER[i].lock, all = () => true;

ok(ROSTER[openingHero(null, fresh)].n === OPENING_HERO, 'new save opens on the flagship');
ok(!ROSTER[openingHero(null, all)].stick, 'all unlocked, no pick yet: still not a stick hero');
ok(openingHero(ID('Sketch'), fresh) === ID('Sketch'), 'your own last pick is kept, stick or not');
ok(openingHero(ID('Echo'), fresh) === ID(OPENING_HERO), 'a last pick that is locked now opens the flagship');

const seen = new Set();
for (const usable of [fresh, all]) for (let f = 0; f < 200; f++) {
  const taken = new Set([ID(f % 2 ? 'Storm' : 'Doodle')]);
  for (let k = 0; k < 4; k++) {
    const c = cpuHero(taken, usable);
    ok(!ROSTER[c].stick, 'CPU picked stick hero ' + ROSTER[c].n);
    ok(!taken.has(c), 'CPU picked a taken hero ' + ROSTER[c].n);
    ok(usable(c), 'CPU picked a locked hero ' + ROSTER[c].n);
    taken.add(c); seen.add(c);
  }
}
ok(seen.size === ROSTER.filter(r => !r.stick).length, 'every other hero can still be a CPU ally, saw ' + seen.size);

console.log(bad ? 'heroes: ' + bad + ' FAILED' : 'heroes: ALL PASS');
process.exit(bad ? 1 : 0);
