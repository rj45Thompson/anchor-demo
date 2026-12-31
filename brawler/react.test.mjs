// Every blow, zone, side and body size asks for a clip that exists; reduced motion asks for none.  node brawler/react.test.mjs
import {readFileSync} from 'fs'; import {standClip} from './react.js'; import {MOVES} from './core.js';
const C = JSON.parse(readFileSync(new URL('../anim/clips/react.json', import.meta.url))).clips, used = new Set(); let n = 0, bad = 0;
for (const move of [null, 'unknown', ...Object.keys(MOVES)]) for (const zone of [null, 'head', 'torso', 'hips', 'thighL', 'shinR', 'foreL']) for (const fromFront of [true, false]) for (const solid of [true, false]) for (const big of [true, false]) for (const alt of [1, -1]) {
  const r = standClip({move, zone, fromFront, solid, big, alt}); n++; used.add(r.name); if (!C[r.name] || !(r.k > 0 && r.k <= 1.3)) { bad++; console.log('BAD', move, zone, r); }
}
if (standClip({move: 'jab', zone: 'head', reduced: true}) !== null) { bad++; console.log('BAD reduced'); }
const idle = Object.keys(C).filter((k) => !used.has(k)); if (idle.length) { bad++; console.log('BAD never used', idle); }
console.log(`react: ${n + 2 - bad}/${n + 2} passed`); process.exit(bad ? 1 : 0);
