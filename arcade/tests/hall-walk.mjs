// Every place x every start: does tapping a machine / door walk there and open it? Runs the shipped walking lines of arcade/lobby.js (sliced by text)
// with the shipped places.js + server STREET, and main.js's own "auto" line. usage: node walk.mjs <hall|school|quake|puzzle|camera|party> [Hz=60] [grid]
import fs from 'node:fs'; import {pathToFileURL} from 'node:url';
const AD = import.meta.dirname.replaceAll('\\', '/') + '/../../';
const room = process.argv[2] || 'hall', HZ = +(process.argv[3] || 60), GRID = process.argv[4] === 'grid'; if (room !== 'hall') globalThis.ARCADE_ROOM = room;
const P = await import(pathToFileURL(AD + 'arcade/places.js')), {STREET} = await import(pathToFileURL(AD + 'void-titan/server/lobby.js'));
const src = fs.readFileSync(AD + 'arcade/lobby.js', 'utf8'), main = fs.readFileSync(AD + 'arcade/main.js', 'utf8');
const l1 = src.split('\n').find((l) => l.includes('if (!vx && !vz && target)')).replace("ROOM === 'hall' ? detour(a, viaWest(a, target)) : target", 'viaWest(a, target)'), l2 = src.split('\n').find((l) => l.includes('if (L) { const sp = walkSpeed(push)')).replace(/BOUND\.x0/g, '-73.8').replace(/BOUND\.x1/g, 'STREET.x').replace(/BOUND\.z0/g, '-8.2').replace(/BOUND\.z1/g, '46');   // (the terrace lifts the street clamp: this test is about the hall's own machines)
const speed = src.match(/SPEED = ([\d.]+)/), SPEED = speed ? +speed[1] : 3.6;
const autoLine = main.split('\n').find((l) => l.includes('if (auto) { if (cab === auto)'));
if (!l1 || !l2 || !autoLine) throw new Error('slice');
const m0 = main.indexOf('  let stuckT = 0, was = null;'), movedSrc = main.slice(m0, main.indexOf('  function onFrame', m0));
const sim = new Function('a', 'spot', 'viaWest', 'walkRound', 'STREET', 'cabinetAt', 'SPEED', 'dt', 'T', `
  let target = {x: spot.front.x, z: spot.front.z}, arrived = false, auto = spot, cab = null, played = null; const push = 1, walkSpeed = (p) => SPEED * p, lobby = {get target() { return target; }, get arrived() { return arrived; }, halt() { target = null; }};
  ${movedSrc}
  const play = (s) => { played = s; };
  for (let t = 0; t < T; t += dt) { let vx = 0, vz = 0; ${l1}
    const L = Math.hypot(vx, vz); ${l2}
    cab = cabinetAt(a.x, a.z); ${autoLine}
    if (played) return {t, played}; if (!auto) return {t, played: null, ended: true}; }
  return {t: T, played: null, x: a.x, z: a.z, running: !!target};`);
const run = (from, s) => sim({x: from.x, z: from.z}, s, P.viaWest, P.walkRound, STREET, P.cabinetAt, SPEED, 1 / HZ, 40);
console.log('room', room, 'WALK', JSON.stringify(P.WALK), 'STREET', JSON.stringify(STREET), 'speed', SPEED);
const starts = [['START', P.START], ...P.SPOTS.filter((s) => s.front.x <= STREET.x).map((s) => ['at ' + s.cab.id + (s.at || ''), s.front])].map(([n, p]) => [n, {x: p.x, z: p.z}]);
for (const id of ['wobbletower','partygames','hoops']) { const s = P.SPOTS.find((x) => x.cab.id === id); if (s && room === 'party') console.log('  ', id, 'front', JSON.stringify(s.front), 'also', JSON.stringify(s.also || null), '| walk half-width at that z =', P.halfAt(s.front.z).toFixed(2)); }
let bad = 0, wrong = 0, n = 0;
for (const s of P.SPOTS.filter((x) => !x.cab.slide && x.front.x <= STREET.x)) for (const [name, p] of starts) { n++; const r = run(p, s); if (!r.played) { bad++; console.log('FAIL', name, '->', s.cab.id + (s.at || ''), r.ended ? 'walk ended, nothing opened' : `after 40 s still running on the spot at ${r.x.toFixed(2)},${r.z.toFixed(2)} (target ${s.front.x},${s.front.z})`); } else if (r.played !== s) { wrong++; console.log('WRONG', name, '->', s.cab.id, 'opened', r.played.cab.id); } }
console.log(`${n} walks from START and every machine: ${bad} never arrive, ${wrong} open another`);
if (!GRID) process.exit(bad + wrong ? 1 : 0);
let gb = 0, gn = 0; const by = {};
for (let x = -P.WALK.x - 10; x <= P.WALK.x + 10; x += 0.5) for (let z = P.WALK.z0; z <= Math.min(STREET.z1, P.WALK.z1); z += 0.5) { if (P.inBlock(x, z)) continue; const q = P.walkRound({x, z}, {x, z}); if (Math.hypot(q.x - x, q.z - z) > 0.01) continue;
  for (const s of P.SPOTS.filter((x) => !x.cab.slide && x.front.x <= STREET.x)) { gn++; const r = run({x, z}, s); if (r.played !== s) { gb++; (by[s.cab.id + (s.at || '')] ||= []).push([x, z, r.played ? r.played.cab.id : r.ended ? 'ended' : 'stuck']); } } }
console.log(`grid: ${gn} walks, ${gb} bad`); for (const k in by) console.log('  ', k, by[k].length, JSON.stringify(by[k].slice(0, 6)));
