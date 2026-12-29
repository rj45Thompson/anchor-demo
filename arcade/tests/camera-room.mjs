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
test("Don't Move stands in the hall too; the camera games leave the hall (Rim Riot, Ring Roll, Air Hockey stay in the Party Room as well)", () => {
  const h = run('hall', `console.log(JSON.stringify({hall: P.PLACED.map((s) => s.cab.id), sub: P.CAMERA_DOOR && P.CAMERA_DOOR.cab.sub}))`);
  assert.ok(h.hall.includes('severance')); assert.ok(!h.hall.includes('whomp') && !h.hall.includes('grabnight')); assert.match(h.sub, /PROP YOUR PHONE/);
  const p = run('party', `console.log(JSON.stringify(P.PLACED.map((s) => s.cab.id)))`); assert.ok(['rimriot', 'ringroll', 'airhockey'].every((id) => p.includes(id)));
});
test('the old camera links keep working: camera/index.html is the room and the hall sends whomp and grabnight there', async () => {
  const fs = await import('node:fs'); assert.match(fs.readFileSync(here + '../camera/index.html', 'utf8'), /ARCADE_ROOM = 'camera'/);
  assert.match(fs.readFileSync(here + 'main.js', 'utf8'), /want === 'whomp' \|\| want === 'grabnight'\) \? new URL\('\.\.\/camera\/\?at='/);
});
