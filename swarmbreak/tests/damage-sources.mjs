// Every place that can take hit points away must carry a NAMED source with a warning model (or an explicit 'no damage' status). Source scan, no browser:
//   node swarmbreak/tests/damage-sources.mjs
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0; const ok = (n, g, i = '') => { console.log((g ? 'ok   ' : 'FAIL ') + n, i); if (!g) bad++; };
// 1) the only function that lowers .hits is down(): no other assignment decreases it
const decs = [...src.matchAll(/\.hits\s*(?:--|-=\s*\d+)|\.hits\s*=\s*\(?\s*\(?\s*[\w.]+\.hits\s*\|\|\s*\d+\)\s*-\s*1/g)].map((m) => src.slice(0, m.index).split('\n').length);
const downStart = src.indexOf('function down(p, by, cause)'), downEnd = src.indexOf('\n}\n', downStart);
const downLine0 = src.slice(0, downStart).split('\n').length, downLine1 = src.slice(0, downEnd).split('\n').length;
ok('every decrease of the hit points is inside down()', decs.length >= 1 && decs.every((l) => l >= downLine0 && l <= downLine1), decs);
// 2) every call of down(...) names its cause from the list, with a warning model
const MODELS = {boss: 'slam/shell circle: telegraph disc >= 0.75 s (shells 1.25 s), strict verdict evalArea', blast: 'the boom twist: announced by the twist banner (explicit)', mine: 'a visible mine, only after it has been in the picture 0.55 s', shot: 'aim glow 0.3 s + 4.8 m + in the picture, boxed-in players are not shot at', lunge: 'wind-up disc 0.5 s in the picture (grunt, sprinter, brute, gunner, drone, orb)', charge: 'mascot charge lane 0.9 s, only started in the picture', bosscharge: 'boss charge lane telegraph >= 0.75 s'};
const calls = [...src.matchAll(/(?<!function )down\(([^;]*?)\)(?=[;\s)\]}]|$)/g)].map((m) => m[1]).filter((a) => /^p,/.test(a.trim()));
const causes = new Set(); let unnamed = 0;
for (const a of calls) { const lits = [...a.matchAll(/'(\w+)'/g)].map((m) => m[1]); if (!lits.length) { unnamed++; continue; } lits.forEach((l) => causes.add(l)); }
ok('every down() call carries a cause name', unnamed === 0, {calls: calls.length, unnamed});
ok('every cause is one with a warning model', [...causes].every((c) => c in MODELS || c === 'contact'), [...causes]);
// 3) 'contact' damage exists only in the old ?contact=1 rule: the call is behind the CONTACT switch or a named kind
const contactCall = src.match(/down\(p, f, f\.at === 'lunge' \? 'lunge' : f\.boss \? 'bosscharge' : f\.k\?\.big && f\.cs === 'charge' \? 'charge' : 'contact'\)/);
ok("the contact cause is only reachable when ?contact=1 is on or the foe is not a named melee kind", !!contactCall && /!CONTACT && \(\(MELEE\[f\.kind\]/.test(src));
// 4) melee kinds, shooters
ok('drones and orbs are melee kinds (touch pushes, hurts only after a wind-up)', /const MELEE = \{[^}]*drone: 1[^}]*orb: 1/.test(src));
ok('every foe with a shoot value is an aimer (glow first)', /const aimer = !!f\.k\.shoot/.test(src));
ok('an orb death burst waits for a fuse', /fuses\.push\(\{x: f\.x/.test(src) && !/if \(f\.kind === 'orb'\) for \(let k = 0; k < 6; k\+\+\) enemyFire/.test(src));
console.log(bad ? 'FAILED ' + bad : 'PASS damage sources'); process.exit(bad ? 1 : 0);
