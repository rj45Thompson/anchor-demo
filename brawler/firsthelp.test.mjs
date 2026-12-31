// The words of the first street, played through with the real rules: shown while the answer is not known, gone after it worked, back after three failures; and no door or pickup plate while a foe is in reach.
import * as C from './core.js';
import {FirstHelp} from './firsthelp.js';
let bad = 0; const check = (c, what) => { if (!c) { bad++; console.log('FAIL ' + what); } else console.log('ok   ' + what); };
const DT = 1 / 60;
function meet(kind, n) { const g = C.newGame({seed: 9}), p = g.players[0]; g.objects = []; g.spawned = n; g.spawnT = 0; p.x = 20; p.z = 2.1; const h = new FirstHelp(null); return {g, p, h, kind}; }
function play({g, p, h}, secs, input) { let last = null, seen = new Set(); for (let t = 0; t < secs * 60; t++) { p.hp = 120; const f = g.fighters.find((o) => o.team === 1 && o.state !== 'ko'); C.step(g, DT, [input(f, t) || {}]); last = h.step(g, p, g.events, DT); if (last) seen.add(last.text[0]); } return {last, seen}; }
const coming = (f) => f && f.state === 'attack' && f.t > 0.2 && f.t < C.moveFor(f).b;
{ const s = meet('pigeon', 0); let r = play(s, 2.5, () => ({})); check([...r.seen].join() === 'He is quick. Hold the shield.', 'the Rat: says block'); r = play(s, 6, (f) => ({block: coming(f)})); check(s.h.first.block.done && !r.last, 'and stops saying it once a blow was blocked');
  r = play(s, 8, () => ({})); check(r.seen.size === 1, 'three blows taken in a row: it is said again'); }
{ const s = meet('presser', 1); let r = play(s, 2, () => ({})); check(r.seen.has('His guard is up. Tap the hand.'), 'the Enforcer: says grab');
  r = play(s, 9, (f, t) => !f ? {} : s.p.held != null ? {punch: t % 20 === 0} : {x: Math.abs(f.x - s.p.x) > 1.1 ? Math.sign(f.x - s.p.x) : 0, z: Math.abs(f.z - s.p.z) > 0.3 ? Math.sign(f.z - s.p.z) : 0, grab: t % 20 === 0}); check(r.seen.has('Now hit: throw him.') && s.h.first.grab.done, 'then throw him; a throw is the answer learnt'); }
{ const s = meet('baker', 2); let r = play(s, 4, () => ({})); check(r.seen.has('You cannot block that. Step up or down.'), 'the Butcher: says step aside');
  play(s, 6, () => ({})); check(!s.h.first.dodge.done, 'standing in it teaches nothing'); let d = 0; r = play(s, 12, (f) => { if (!coming(f)) { d = 0; return {}; } d ||= s.p.z > 2.1 ? -1 : 1; return Math.abs(f.z - s.p.z) < 1.2 ? {z: d} : {}; }); check(s.h.first.dodge.done && !r.last, 'a miss beside him is the answer learnt'); }
{ const g = C.newGame({seed: 3}), h = new FirstHelp(null); C.spawnForTest(g, 'pigeon', g.players[0].x + 2, 2); C.spawnForTest(g, 'baker', g.players[0].x + 2, 2); check(!h.step(g, g.players[0], [], DT), 'two foes at once: no lesson'); g.area = 'market'; g.fighters.pop(); check(!h.step(g, g.players[0], [], DT), 'another street: no lesson'); }
{ const g = C.newGame({seed: 3}), p = g.players[0], f = C.spawnForTest(g, 'pigeon', p.x + 2, 2); check(C.foeNear(g, p), 'a foe 2 m away is within reach'); f.state = 'down'; check(C.foeNear(g, p), 'on the ground too: he gets up again'); f.state = 'ko'; check(!C.foeNear(g, p), 'knocked out is not'); f.state = 'idle'; f.x = p.x + 3.5; check(!C.foeNear(g, p), '3.5 m away is not');
  const longest = Math.max(...['pigeon', 'baker', 'karate', 'presser'].flatMap((k) => C.KINDS[k].moves.map((m) => C.reachOf({...f, kind: k}, m)))); check(C.FOE_NEAR > longest, `the distance is longer than any street foe's blow (${longest.toFixed(2)} m)`); }
process.exit(bad ? 1 : 0);
