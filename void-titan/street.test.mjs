// street: the lobby crowd, the chat rules and the server's clamp; each check prints whether it held
import {STREET, createLobby} from './server/lobby.js';
import {makeCrowd} from '../arcade/crowd.js';
import {PLACED} from '../arcade/places.js';
import {cleanChat, mayChat, CHAT_MAX, CHAT_BURST} from './chatrule.js';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const doors = PLACED.map((s) => s.front);
let k = 1; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647;
const c = makeCrowd({n: 8, doors, street: STREET, heroes: 20, rnd});
let inside = true, moved = 0; const x0 = c.list.map(b => b.x);
for (let i = 0; i < 3000; i++) { c.step(1 / 30); for (const b of c.list) if (Math.abs(b.x) > STREET.x + .01 || b.z < STREET.z0 - .01 || b.z > STREET.z1 + .01) inside = false; }
c.list.forEach((b, i) => { if (Math.abs(b.x - x0[i]) > 1) moved++; });
ok(inside, 'strollers never leave the server\'s walk area'); ok(moved >= 5, 'strollers walk about (' + moved + ' of 8 moved)');
ok(new Set(c.list.map(b => b.name)).size === 8, 'no two strollers share a name');
{ const d = makeCrowd({n: 8, doors, street: STREET, heroes: [3, 5], rnd}); ok(d.list.every(b => b.ch === 3 || b.ch === 5), 'strollers only wear the heroes they are given');
  ok(new Set(makeCrowd({n: 6, doors, street: STREET, heroes: [1,2,3,4,5,6,7,8], rnd}).list.map(b => b.ch)).size === 6, 'no two strollers look alike'); }
ok(cleanChat('  hi‮   there\n') === 'hi there', 'control and direction characters are removed');
ok(cleanChat('x'.repeat(500)).length === CHAT_MAX, 'a line is capped');
ok(cleanChat('oh shit') === 'oh s***', 'swearing is starred');
{ const t = []; let n = 0; for (let i = 0; i < 20; i++) n += mayChat(t, i * .1) ? 1 : 0; ok(n === CHAT_BURST, 'a flood is stopped at ' + CHAT_BURST); ok(mayChat(t, 30), 'and allowed again later'); }
const L = createLobby({rnd}); const a = L.join(null, {name: 'A', ch: 0}), b = L.join(null, {name: 'B', ch: 1}); L.drain();
ok(L.chat(a, '<b>hello</b>', 1) === 'ok', 'a line is accepted');
const out = L.drain().filter(o => o.m.t === 'chat'); ok(out.length === 1 && out[0].to === '*' && out[0].m.name === 'A' && out[0].m.text === '<b>hello</b>', 'it goes to everyone with the sender name');
ok(L.chat(a, '   ', 2) === 'empty' && L.chat(999, 'x', 2) === 'no-player', 'empty lines and strangers are refused');
L.move(b, {x: 999, z: -999, f: 0, m: 0}); const p = L.players.get(b); ok(p.x === STREET.x && p.z === STREET.z0, 'the server keeps a player on the street');
console.log(bad ? 'FAIL street' : 'PASS street: crowd, chat'); process.exit(bad ? 1 : 0);
