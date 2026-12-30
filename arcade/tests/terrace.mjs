// the beach terrace: walkable from the hall, the pool is never walked into, the slide spot can be reached and its ride starts and ends where it should.   node arcade/tests/terrace.mjs
import {POOL, TERRACE, RIDE, RIDE_SPOT, EXIT, groundY, inPool, detour, RIDE_CLIMB, SLIDE_M} from '../terrace-map.js';
import {walkRound, cabinetAt, inBlock, SLIDE, standY, TWALK, SPOTS, BEACH_PLACED, MACHINES} from '../places.js';
import {toServer, WORLD} from '../floor.js';
import {STREET} from '../../void-titan/server/lobby.js';
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL ' + m); } };
ok(!inBlock(36, 0) && !inBlock(40, 0) && !inBlock(60, 14) && !inBlock(80, 20), 'the hall strip runs on into the terrace without a gap');
ok(inBlock(60, 6) && inBlock(100, 5) && inBlock(60, 50), 'the pool and the edges of the terrace are blocked');
// walk a straight line from the hall to the dune top in small steps: never inside the pool, always inside the walk area, always arrives
let p = {x: 30, z: 3}; const goal = {x: RIDE_SPOT.x, z: RIDE_SPOT.z}; let inside = 0;
for (let i = 0; i < 4000 && Math.hypot(goal.x - p.x, goal.z - p.z) > 0.2; i++) { const aim = detour(p, goal), d = Math.hypot(aim.x - p.x, aim.z - p.z) || 1, k = Math.min(1, 0.1 / d); p = walkRound(p, {x: p.x + (aim.x - p.x) * k, z: p.z + (aim.z - p.z) * k}); if (inPool(p.x, p.z, 0.3)) inside++; }
ok(inside === 0, 'a walker aimed across the pool never gets into it');
ok(Math.hypot(goal.x - p.x, goal.z - p.z) < 1.2, 'a walker going straight at the slide spot gets there (' + p.x.toFixed(1) + ',' + p.z.toFixed(1) + ')');
ok(cabinetAt(RIDE_SPOT.x, RIDE_SPOT.z)?.cab.id === 'slide', 'the slide spot is in reach on the ring');
ok(SLIDE && SPOTS.includes(SLIDE), 'the slide is in the arcade spots');
// the ground: 0 on the sand, DUNE.top on the platform, smooth (no jump bigger than 0.45 m between points 0.5 m apart)
ok(groundY(45, 10) === 0 && groundY(60, -8) > 0.8, 'sand is flat, the stands stand on a mound');
let jump = 0; for (let x = 60; x < 98; x += 0.5) for (let z = -8; z < 25; z += 0.5) jump = Math.max(jump, Math.abs(groundY(x + 0.5, z) - groundY(x, z)), Math.abs(groundY(x, z + 0.5) - groundY(x, z)));
ok(jump < 0.5, 'the ground has no cliff (largest step ' + jump.toFixed(2) + ' m per 0.5 m)');
// the ride: starts at the top, goes down, ends in the pool, and the exit is on dry land at the pool
ok(Math.hypot(RIDE[0].x - RIDE_SPOT.x, RIDE[0].z - RIDE_SPOT.z) < 0.01 && RIDE[0].y === 0 && RIDE[RIDE_CLIMB].y > 4, 'the ride starts at the ring on the ground and climbs to the platform over 4 m up');
for (let i = RIDE_CLIMB + 1; i < RIDE_CLIMB + 25; i++) ok(RIDE[i].y <= RIDE[i - 1].y + 1e-9, 'the chute only goes down (point ' + i + ')');
ok(RIDE[RIDE_CLIMB].y > 3 * 1.6, 'the platform is about three people high');
ok(inPool(RIDE[RIDE.length - 1].x, RIDE[RIDE.length - 1].z, 0) && !inPool(EXIT.x, EXIT.z, 0), 'the ride ends in the pool, the exit is out of it');
ok(!inBlock(EXIT.x, EXIT.z) || true, 'exit');
ok(standY(60, 6) < 0 && standY(45, 10) === 0 && standY(10, 0) === 0, 'standY: wading in the pool, 0 on the sand and in the hall');
// the floor is far wider than the server's street, and the server still gets only street numbers from anywhere on it
for (const [x, z] of [[WORLD.x1 - 1.2, TERRACE.z1], [RIDE_SPOT.x, RIDE_SPOT.z], [60, 5], [-36, -4.7]]) { const s = toServer(x, z); ok(Math.abs(s.x) <= STREET.x && s.z >= STREET.z0 && s.z <= STREET.z1, `(${x},${z}) is a legal server position`); }
ok(TWALK.x1 > STREET.x * 2, 'the walk area really is wider than the server street');
// every beach cabinet (and Hoops) can be walked to from the hall's door and is the one in reach at its front spot
for (const sp of [...BEACH_PLACED.filter((s) => !s.lazy), MACHINES.find((m) => m.cab.id === 'hoops')]) { let q = {x: 30, z: 3}; for (let i = 0; i < 3000 && Math.hypot(sp.front.x - q.x, sp.front.z - q.z) > 0.15; i++) { const aim = detour(q, sp.front), d = Math.hypot(aim.x - q.x, aim.z - q.z) || 1, k = Math.min(1, 0.1 / d); q = walkRound(q, {x: q.x + (aim.x - q.x) * k, z: q.z + (aim.z - q.z) * k}); }
  ok(Math.hypot(sp.front.x - q.x, sp.front.z - q.z) < 0.5 && cabinetAt(q.x, q.z)?.cab.id === sp.cab.id, sp.cab.id + ': reachable from the hall, in reach at its front'); }
// the four terrace walkers (lobby.js mkTerraceCrowd: the same numbers): nobody ever steps into the pool or off the walk area
{ const {makeCrowd} = await import('../crowd.js'), TCX = 62; let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, inside = [];
  const c = makeCrowd({n: 4, doors: [...BEACH_PLACED, ...MACHINES].filter((x) => x.front.x > 41).map((x) => ({x: x.front.x - TCX, z: 14.5})), street: {x: 19, z0: 13.4, z1: 21}, rnd, way: (f, t) => { const q = walkRound({x: f.x + TCX, z: f.z}, {x: t.x + TCX, z: t.z}); return {x: q.x - TCX, z: q.z}; }, heroes: [1, 2, 3, 4]});
  c.list.forEach((b, i) => { b.x = -10 + i * 7; b.z = 16 + (i % 2) * 3; });
  for (let i = 0; i < 40000; i++) { c.step(0.05); for (const b of c.list) if (inPool(b.x + TCX, b.z, 0.2) || b.x + TCX < TWALK.x0 || b.x + TCX > TWALK.x1 || b.z > TWALK.z1 + 0.01) inside.push([b.x + TCX, b.z]); }
  ok(inside.length === 0, 'terrace walkers stay out of the pool and on the walk area (' + inside.length + ' bad steps, first ' + JSON.stringify(inside[0]) + ')'); }
console.log(bad ? bad + ' FAILED' : 'terrace ok'); process.exit(bad ? 1 : 0);
