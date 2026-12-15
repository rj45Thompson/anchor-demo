// aaa-default-hero: a new save opens on a modelled flagship; CPU allies are never the stick heroes.
import {readFileSync} from 'node:fs';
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

// blade-sword-bent: Blade's sword follows the right hand only (polish/tools/bind_sword.py); a re-exported model loses that and bends.
for (const [file, least] of [['heroes/blade.meshy.glb', 900], ['low/heroes/blade.meshy.glb', 300]]) {
  const b = readFileSync(new URL(file, import.meta.url));
  const doc = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
  const at = doc.meshes[0].primitives[0].attributes;
  const hand = doc.skins[0].joints.findIndex(j => doc.nodes[j].name === 'mixamorig:RightHand' || doc.nodes[j].name === 'mixamorigRightHand');
  const bin = b.subarray(28 + b.readUInt32LE(12));
  const first = acc => {
    const s = doc.accessors[acc].sparse; if (!s) return null;
    const v = doc.bufferViews[s.values.bufferView];
    return {count: s.count, quads: bin.subarray(v.byteOffset, v.byteOffset + v.byteLength)};
  };
  const j = first(at.JOINTS_0), w = first(at.WEIGHTS_0);
  ok(hand >= 0 && j && w && j.count >= least && w.count === j.count, file + ': the sword override is missing');
  if (j && w) ok(j.quads.every((x, i) => x === (i % 4 ? 0 : hand)) && w.quads.every((x, i) => x === (i % 4 ? 0 : 255)),
    file + ': a sword vertex is not fully on the right hand');
}

console.log(bad ? 'heroes: ' + bad + ' FAILED' : 'heroes: ALL PASS');
process.exit(bad ? 1 : 0);
