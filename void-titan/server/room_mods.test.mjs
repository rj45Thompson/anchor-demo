// The room server runs a creator's mod for everyone in the room: checked, applied before anyone joins, handed to every joiner,
// refused with its reasons when it fails, never run in a public room. Drives the real Room class (worker.js) with stand-in sockets.
import {Room} from './worker.js';
import {ROSTER, step} from '../sim.js';
import {EXAMPLES} from '../mod_examples.js';
export let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL room mods:', m); } };
const sock = () => ({sent: [], closed: null, send(x) { this.sent.push(JSON.parse(x)); }, close(code, why) { this.closed = why; }});
const room = () => { const r = new Room({}, {}); r.start = () => {}; return r; };
const frost = ROSTER.findIndex((r) => r.n === 'Frost');
const mod = EXAMPLES.find((e) => e.id === 'ex-frostking');

{ const r = room(), a = sock(), b = sock();
  r.onMsg(a, {t: 'hello', ch: 0, create: true, mod: mod.mod, modId: mod.id}, 'ABCD');
  ok(a.sent[0].t === 'welcome' && a.sent[0].mod && a.sent[0].mod.id === 'ex-frostking' && a.sent[0].mod.mod.name === 'The Frozen Tyrant', 'the creator is welcomed with the room\'s mod');
  ok(r.S.mod && r.S.mod.name === 'The Frozen Tyrant', 'the fight runs the mod');
  r.onMsg(b, {t: 'hello', ch: frost}, 'ABCD');
  ok(b.sent[0].t === 'welcome' && b.sent[0].mod.mod.name === 'The Frozen Tyrant', 'a joiner is handed the same mod');
  const hb = r.S.heroes.find((h) => h.id === b.sent[0].id); ok(hb.name === 'Winter', 'the joiner\'s Frost is the mod\'s Winter: ' + hb.name);
  r.onMsg(a, {t: 'pick', ch: frost}, 'ABCD'); ok(r.S.heroes[0].name === 'Winter', 'changing hero in the room picks up the mod\'s name');
  r.onMsg(a, {t: 'boss', id: 'knight'}, 'ABCD'); ok(r.S.boss.n === 'The Frozen Tyrant' && r.S.phase === 'play', 'the boss rises as the mod\'s boss');
  step(r.S, 1 / 60, {}); r.onClose(a); r.onClose(b); ok(r.S === null && r.modMsg === null, 'the mod leaves with the last player'); }
{ const r = room(), a = sock(); r.onMsg(a, {t: 'hello', ch: 0, create: true, mod: {...mod.mod, rules: {gravity: 50}}}, 'EFGH');
  ok(a.sent[0].t === 'badmod' && a.sent[0].errors.some((e) => /gravity/.test(e)) && a.closed === 'badmod' && r.S === null, 'a mod that fails is refused with its reasons and no room opens'); }
{ const r = room(), a = sock(); r.onMsg(a, {t: 'hello', ch: 0, create: true, mod: mod.mod}, 'PUB1');
  ok(a.sent[0].t === 'welcome' && a.sent[0].mod === null && !r.S.mod, 'a public room never runs a mod'); }
{ const r = room(), a = sock(); r.onMsg(a, {t: 'hello', ch: 0, create: true}, 'JKLM');
  ok(a.sent[0].t === 'welcome' && a.sent[0].mod === null && !r.S.mod, 'a room with no mod plays the normal game and says mod: null'); }
if (!fails) console.log('PASS room mods: creator\'s mod checked, applied, handed to joiners; refused with reasons; never in public rooms');
if (fails) process.exitCode = 1;
