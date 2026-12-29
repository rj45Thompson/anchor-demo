// UC-HUB (polish/UC_HUB.md): the hub's layout and its online rule, without a browser. Run by sim.test.mjs.
import {readFileSync} from 'node:fs';
import {STATIONS, byId, SPAWN, stationAt, DOOR_Z, LAND_Z, netMode} from './hubstations.js';
import {STREET} from './server/lobby.js';
export let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL hub:', m); } };
const ids = STATIONS.map((s) => s.id);
ok(new Set(ids).size === ids.length, 'station ids are unique');
for (const want of ['gate', 'armory', 'party', 'pit', 'training', 'mirror', 'notice', 'theatre', 'workshop', 'shrine', 'versus']) ok(byId[want], 'UC-HUB 2 lists the ' + want + ' station');
for (const s of STATIONS) {
  ok(Math.abs(s.door.x) <= STREET.x && s.door.z >= STREET.z0 && s.door.z <= STREET.z1, s.id + ': the door is on the walkable street (the server clamps to STREET)');
  ok(stationAt(s.door.x, s.door.z) === s, s.id + ': standing at its door gives its own prompt');
  ok(['sheet', 'direct'].includes(s.open) && s.label && s.verb, s.id + ': has a label, a prompt verb and an open kind');
}
for (const a of STATIONS) for (const b of STATIONS) if (a !== b) ok(Math.hypot(a.door.x - b.door.x, a.door.z - b.door.z) > a.reach + b.reach, `${a.id} and ${b.id}: reach circles do not overlap`);
ok(stationAt(SPAWN.start.x, SPAWN.start.z) === null, 'UC-HUB 1: the start spot is in no station reach (no prompt on arrival)');
ok(stationAt(SPAWN.gate.x, SPAWN.gate.z) === byId.gate, 'UC-HUB 4: after a fight the hero stands in the Boss Gate reach');
ok(!(SPAWN.gate.z < STREET.z0 + 0.4 && Math.abs(SPAWN.gate.x) < 1.8), 'UC-HUB 4: the gate spot is outside the online search zone (lobby.js portal-gate)');
ok(LAND_Z < STREET.z0 && DOOR_Z > STREET.z0, 'the shop fronts stand past the walkway, doors on it');
// UC-HUB 1a-test: automation never dials the production lobby
ok(netMode('', true) === 'off', 'automation with no ?server stays offline');
ok(netMode('?server=wss://sbf-rooms.tami-play.workers.dev', true) === 'off', 'automation with a non-local ?server stays offline');
ok(netMode('?server=ws://127.0.0.1:8787', true) === 'try', 'automation with a localhost ?server dials it');
ok(netMode('', false) === 'try', 'a real player dials the lobby');
ok(netMode('?offline', false) === 'off', '?offline keeps a real player offline');
// a planted fault must be caught: a station moved onto another's door
{const f0 = fails, sv = byId.pit.door; byId.pit.door = {...byId.party.door}; const hits = STATIONS.filter((a) => STATIONS.some((b) => a !== b && Math.hypot(a.door.x - b.door.x, a.door.z - b.door.z) <= a.reach + b.reach)).length; byId.pit.door = sv; ok(hits > 0 && fails === f0, 'self-test: an overlap is seen');}
// aaa-hub-labels: the gate has one name on its label, its sheet's kicker and its board (the board takes it from this table)
{const src = (await import('node:fs')).readFileSync(new URL('./lobby.js', import.meta.url), 'utf8');
 ok(byId.gate.kick === 'THE ' + byId.gate.label, 'the gate sheet kicker is the gate label');
 ok(src.includes('STATION.gate.label') && !/RIFT GATE/.test(src), 'the gate board takes its name from the station table'); }
if (!fails) console.log('PASS hub: ' + STATIONS.length + ' stations, doors, reach, spawns, the offline rule');
// the town is Boss Ripper's own place: the arcade's cabinets and halls are not in it
for (const f of ['main.js', 'hub.js', 'lobby.js', 'hub3d.js', 'index.html']) ok(!/from '\.\.\/arcade\/|cabinet\.js|arcadehall|hubcabs|hubarcade/.test(readFileSync(new URL('./' + f, import.meta.url), 'utf8')), f + ': no arcade cabinets in the town');
// RJ 12-26 (live phone): "I can't get in the gate". Walking into a doorway opens it by itself; the way in is wide; the row is not opened by sliding along it.
{
  const {STATIONS, byId, stationAt, walksIn, SPAWN} = await import('./hubstations.js');
  let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
  const g = byId.gate;
  ok(stationAt(g.door.x + 2.8, g.door.z + 3) === g, 'the whole gate opening (half way to the next door) is in reach from the side and 3 units in front');
  ok(stationAt(0, 2) === null, 'the middle of the plaza is not a doorway');
  ok(STATIONS.every(s => stationAt(s.door.x, s.door.z) === s), 'every door stands in its own reach');
  ok(g.rect.hx >= 3 * 1.0, 'the gate way in is at least 3 hero widths wide');
  ok(walksIn(g, {x: 0, z: -4.4}, {x: 0, z: -4.7}, true, true), 'walking up into the gate opens it (at its foot, review 1228)');
  ok(!walksIn(g, {x: 0, z: -4.7}, {x: 0, z: -4.7}, false, true), 'standing in the gate does not');
  ok(!walksIn(g, {x: 0, z: -4.7}, {x: 0.3, z: -4.7}, true, true, 0.1), 'sliding along the row does not');
  ok(walksIn(g, {x: 1.2, z: -4.8}, {x: 1.0, z: -4.8}, true, true, 0.9), 'arriving along the row and staying in the opening: after he has stayed longer than a walk across it takes');
  ok(!walksIn(byId.workshop, {x: byId.workshop.door.x + .6, z: -4}, {x: byId.workshop.door.x + .2, z: -4}, true, true, 0.45), 'walking past a shop door along the row (0.45 s in its opening) does not open it');
  ok(!walksIn(byId.armory, {x: byId.armory.door.x + 0.9, z: -3.5}, {x: byId.armory.door.x + 0.75, z: -3.55}, true, true), 'a diagonal walk past a door to the gate does not open that door');
  ok(!walksIn(g, {x: 0, z: -4.4}, {x: 0, z: -4.7}, true, false), 'not armed (just left the sheet / spawned in the doorway): no');
  ok(!walksIn(byId.armory, {x: byId.armory.door.x, z: 0}, {x: byId.armory.door.x, z: -0.3}, true, true), 'far from the door: no');
  ok(SPAWN.gate.z <= g.door.z + g.rect.zf, 'after a fight the hero stands in the gate way and must walk out and in again (disarmed on enter)');
  // review 1228 finding 1 ("can't walk right up to it"): the hero must be able to stand at the gate's foot, and walking there never starts a match search
  const hub3d = readFileSync(new URL('./hub3d.js', import.meta.url), 'utf8'), lob = readFileSync(new URL('./lobby.js', import.meta.url), 'utf8');
  const dz = +/gate: \{scene: 'town\/gate\.glb', w: [\d.]+, h: [\d.]+, dz: (-?[\d.]+)\}/.exec(hub3d)[1], front = LAND_Z + dz + 1.35 / 2;   // the model is 1.35 deep (measured)
  ok(STREET.z0 - front >= 0 && STREET.z0 - front <= 1, 'the hero reaches within 1 m of the gate front (front z ' + front.toFixed(2) + ', nearest he can stand ' + STREET.z0 + ')');
  ok(g.inner.zf === 0 && g.door.z + g.inner.zf >= STREET.z0, 'the gate opens where the hero can stand, not before');
  ok(STATIONS.every(s => s.door.z >= STREET.z0 && Math.abs(s.door.x) <= STREET.x), 'every station door is on ground the hero can walk to');
  ok(!/act\.find\(\); gateQ/.test(lob) && !/zin/.test(lob), 'walking to the gate no longer starts a search');
  ok(/#bFind/.test(lob) && readFileSync(new URL('./index.html', import.meta.url), 'utf8').includes('id="bFind"'), 'the gate sheet has a FIND MATCH button');
  if (bad) { console.log('hub: gate way-in FAILED'); process.exit(1); }
  console.log('PASS hub: gate way-in: wide, walking in opens, sliding does not');
}
