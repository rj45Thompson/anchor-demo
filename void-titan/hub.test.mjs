// UC-HUB (polish/UC_HUB.md): the hub's layout and its online rule, without a browser. Run by sim.test.mjs.
import {STATIONS, byId, SPAWN, stationAt, DOOR_R, LAND_R, netMode} from './hubstations.js';
import {HUB_R} from './server/lobby.js';
export let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL hub:', m); } };
const ids = STATIONS.map((s) => s.id);
ok(new Set(ids).size === ids.length, 'station ids are unique');
for (const want of ['gate', 'armory', 'party', 'pit', 'training', 'mirror', 'notice', 'theatre', 'workshop', 'shrine', 'versus']) ok(byId[want], 'UC-HUB 2 lists the ' + want + ' station');
for (const s of STATIONS) {
  ok(Math.hypot(s.door.x, s.door.z) <= HUB_R, s.id + ': the door is inside the walkable ring (the server clamps to HUB_R)');
  ok(stationAt(s.door.x, s.door.z) === s, s.id + ': standing at its door gives its own prompt');
  ok(['sheet', 'direct'].includes(s.open) && s.label && s.verb, s.id + ': has a label, a prompt verb and an open kind');
}
for (const a of STATIONS) for (const b of STATIONS) if (a !== b) ok(Math.hypot(a.door.x - b.door.x, a.door.z - b.door.z) > a.reach + b.reach, `${a.id} and ${b.id}: reach circles do not overlap`);
ok(stationAt(SPAWN.start.x, SPAWN.start.z) === null, 'UC-HUB 1: the start spot is in no station reach (no prompt on arrival)');
ok(stationAt(SPAWN.gate.x, SPAWN.gate.z) === byId.gate, 'UC-HUB 4: after a fight the hero stands in the Boss Gate reach');
ok(!(SPAWN.gate.z < -HUB_R + 3 && Math.abs(SPAWN.gate.x) < 3.2), 'UC-HUB 4: the gate spot is outside the online search zone (lobby.js portal-gate)');
ok(LAND_R > HUB_R && DOOR_R < HUB_R, 'landmarks stand past the walkway, doors inside it');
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
