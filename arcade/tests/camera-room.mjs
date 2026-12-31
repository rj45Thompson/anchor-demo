// The Camera Room (12-29): every camera game stands on the beach arc, six COMING SOON crates stand on the free places, nothing overlaps, every front can be reached,
// Don't Move has the dark corner AND stays in the hall, and adding a game is one line (CAMERA_IDS). node --test arcade/tests/camera-room.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import {execFileSync} from 'node:child_process';
const here = new URL('../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const run = (room, code) => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', `globalThis.ARCADE_ROOM = ${JSON.stringify(room)}; const P = await import('file:///${here}places.js'), Q = await import('file:///${here}puzzleroom.js'); ${code}`], {encoding: 'utf8'}).trim());
test('the camera games stand in the Camera Room, the crates fill the rest, nothing overlaps, every front is on the walk area', () => {
  const r = run('camera', `console.log(JSON.stringify({ids: P.PLACED.map((s) => s.cab.id), soon: P.SOON, slots: Q.CAMERA_SLOTS, soonN: Q.CAMERA_SOON, spots: P.PLACED.map((s) => [s.x, s.z]), fronts: P.PLACED.map((s) => [s.front.x, s.front.z]), door: P.DOOR.cab.href, beachy: P.BEACHY}))`);
  assert.deepEqual(r.ids.sort(), ['airhockey', 'grabnight', 'rimriot', 'ringroll', 'severance', 'whomp']);
  assert.equal(r.soon.length, 6); assert.equal(r.soonN, 6); assert.equal(r.beachy, true);
  assert.equal(r.ids.length - 2 + r.soon.length, r.slots, 'games + crates = the free places: a new game takes one crate away (the big one and the dark corner are not on them)');
  const all = [...r.spots, ...r.soon.map((s) => [s.x, s.z])]; for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) assert.ok(Math.hypot(all[i][0] - all[j][0], all[i][1] - all[j][1]) > 1.6, `places ${i} and ${j} are too close`);
  const half = (z) => 4.2 + Math.max(0, z) * 1.2; for (const [x, z] of r.fronts) assert.ok(Math.abs(x) <= half(z) + 0.3, `a front at ${x},${z} is off the walk area`);
  assert.match(r.door, /at=cameraroom/);
});
test("the one floor (2cefd8ec, 5d2ca0f4: RJ 12-29 one lobby with every game) has them all: four camera games on the Camera Deck, Don't Move in the Dark Alley; Rim Riot, Ring Roll, Air Hockey stay in the Party Room as well", () => {
  const h = run('hall', `const F = await import('file:///${here}floor.js'); console.log(JSON.stringify({hall: P.PLACED.map((s) => s.cab.id), deck: P.PLACED.filter((s) => ['whomp', 'grabnight', 'rimriot', 'ringroll'].includes(s.cab.id)).map((s) => [s.cab.id, F.GAME_AREA[s.cab.id], F.AREAS.camera.rect, s.x, s.z]), sub: P.CAMERA_DOOR && P.CAMERA_DOOR.cab.sub}))`);
  assert.ok(h.hall.includes('severance')); assert.equal(h.deck.length, 4, 'each camera game stands once on the floor'); for (const [id, area, [x0, z0, x1, z1], x, z] of h.deck) assert.ok(area === 'camera' && x > x0 && x < x1 && z > z0 && z < z1, `${id} stands on the Camera Deck (${x}, ${z})`); assert.match(h.sub, /PROP YOUR PHONE/);
  const p = run('party', `console.log(JSON.stringify(P.PLACED.map((s) => s.cab.id)))`); assert.ok(['rimriot', 'ringroll', 'airhockey'].every((id) => p.includes(id)));
});
test('the old camera links keep working: camera/index.html is the room; ?at=whomp and ?at=grabnight are places on the one floor (no redirect since 5d2ca0f4)', async () => {
  const fs = await import('node:fs'); assert.match(fs.readFileSync(here + '../camera/index.html', 'utf8'), /ARCADE_ROOM = 'camera'/);
  const main = fs.readFileSync(here + 'main.js', 'utf8'); assert.doesNotMatch(main, /want === 'whomp'/, 'nobody is sent away from the floor');
  assert.match(main, /const at = want === 'featured' \? null : SPOTS\.find\(\(s\) => \(s\.at \|\| s\.cab\.id\) === want\)/); const ids = run('hall', `console.log(JSON.stringify(P.SPOTS.map((s) => s.at || s.cab.id)))`); assert.ok(ids.includes('whomp') && ids.includes('grabnight'));
});
