// Ends and restarts: solo never gets a CPU player; a co-op fight ends once, "get back up" restores everybody cleanly (score and seat kept, no stale jump or buffered press);
// a phone that dropped (away) and comes back keeps its fighter and score; versus: the match ends once and a rematch starts from zero.   node brawler/tests/endgame.mjs
import * as C from '../core.js';
const DT = 1 / 60; let bad = 0; const check = (c, what) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + what); };
const run = (g, secs, inps = () => [{}]) => { let over = 0; for (let t = 0; t < secs; t += DT) { C.step(g, DT, inps(t)); over += g.events.filter((e) => e.type === 'over').length; } return over; };
// 1. solo
{ const g = C.newGame({seed: 5}); let max = 1, seats = 1;
  for (let t = 0; t < 150; t += DT) { C.step(g, DT, [{x: 1, punch: (t * 60 | 0) % 12 === 0}]); max = Math.max(max, g.players.length); seats = Math.max(seats, g.fighters.filter((f) => f.player >= 0).length); if (g.over) { C.revive(g); } }
  check(max === 1 && seats === 1, `solo: 150 s of play, area changes and revives never add a player (players ${max}, player fighters ${seats})`);
  const h = C.newGame({seed: 5}); check(h.players.length === 1 && !h.versus, 'a fresh solo game has exactly one player'); }
// 2. co-op over, once, and get back up
{ const g = C.newGame({seed: 6}); C.addPlayer(g, 'dez'); const [a, b] = g.players; a.score = 120; b.score = 340; a.kills = 3; b.kills = 7; g.money = 90;
  b.state = 'jump'; b.vy = 3; b.y = 0.4; b.takeoff = 0.05; b.landT = 0.05; b.buffer = {k: 'punch', t: 0.2, dir: 1, dx: 1};   // mid-jump with a press waiting when the last blow lands
  for (const p of g.players) C.damage(g, p, 9999, 1, 5, true, g.fighters.find((f) => f.team === 1) || a);
  const overs = run(g, 6); check(g.over && overs === 1, `co-op: both down -> over fires once (${overs})`);
  check(run(g, 3) === 0, 'co-op: and does not fire again while waiting');
  C.revive(g);
  check(!g.over && g.players.every((p) => p.state === 'idle' && p.hp > 0 && p.y === 0 && !p.takeoff && !p.landT && !p.buffer), 'co-op: get back up -> everybody alive, idle, on the floor, nothing stale');
  check(a.score === 120 && b.score === 340 && a.kills === 3 && b.kills === 7 && g.players.length === 2, 'co-op: scores, kills and both seats kept');
  const fine = run(g, 20) === 0 && !g.over; check(fine, 'co-op: 20 s after getting up nobody is over'); }
// 3. a seat that drops and comes back
{ const g = C.newGame({seed: 7}); C.addPlayer(g, 'dez'); const [a, b] = g.players; b.score = 410; b.kills = 5; b.hp = 77;
  b.away = true; const run1 = run(g, 5); check(run1 === 0 && b.hp === 77 && b.state === 'idle', 'dropped phone: its fighter is left alone (no damage, no turn to act) while away');
  a.state = 'ko'; a.hp = 0; const ov = run(g, 6); check(g.over && ov === 1, 'dropped phone: the one left standing going down ends the round once');
  C.revive(g); b.away = false; check(b.score === 410 && b.kills === 5 && b.player === 1 && g.players[1] === b, 'dropped phone: back in the same seat with its score and kills');
  check(run(g, 10) === 0, 'dropped phone: and the street carries on'); }
// 4. all players away, then back (nobody on the screen)
{ const g = C.newGame({seed: 8}); C.addPlayer(g, 'dez'); g.players.forEach((p) => { p.away = true; }); const ov = run(g, 20); check(ov === 0 && !g.over, 'everybody away: the game waits, it is not over'); g.players.forEach((p) => { p.away = false; }); check(run(g, 5) === 0, 'everybody back: the game resumes'); }
// 5. versus: one match ends once, rematch from zero
{ const g = C.newGame({seed: 9, versus: true}); let matches = 0, rounds = 0;
  for (let t = 0; t < 90 && !g.versus.over; t += DT) { const inp = [{x: 1, punch: (t * 60 | 0) % 10 === 0}, {x: -1, punch: (t * 60 | 0) % 14 === 0}]; C.step(g, DT, inp); for (const e of g.events) { if (e.type === 'match') matches++; if (e.type === 'round') rounds++; } if (g.players.some((p) => p.state !== 'ko') === false) break; }
  for (let t = 0; t < 30; t += DT) { C.step(g, DT, [{}, {}]); for (const e of g.events) { if (e.type === 'match') matches++; } }
  check(matches <= 1, `versus: the match end event fires at most once (${matches} after ${rounds} rounds)`);
  const r = C.newGame({seed: 10, versus: true}); check(r.versus.wins[0] === 0 && r.versus.wins[1] === 0 && !r.versus.over && r.players.length === 2 && r.players.every((p) => p.hp === C.maxHp(p) && p.state === 'idle'), 'versus rematch: a fresh game, 0-0, both at full health'); }
// 6. ?short=1: a co-op street and a versus bout both end in under 60 s
{ const g = C.newGame({seed: 21, short: true}); C.addPlayer(g, 'dez'); g.players.forEach((p) => { p.hp = 1e5; }); let won = 0, t = 0;
  for (; t < 90 && !won; t += DT) { g.fighters.forEach((f) => { if (f.team === 1 && f.state !== 'ko' && Math.abs(f.x - g.players[0].x) < 2) { f.hp = 0; f.state = 'ko'; f.t = 9; } }); C.step(g, DT, g.players.map(() => ({x: 1}))); won += g.events.filter((e) => e.type === 'won').length; }   // the fighting is not what is tested here: foes that reach a player fall, the players walk on
  check(won === 1 && t < 60, `short co-op: the first street ends the run with one 'won' event after ${t.toFixed(0)} s`); }
{ const g = C.newGame({seed: 22, versus: true, short: true}); let t = 0, matches = 0; for (; t < 90 && !g.versus.over; t += DT) { C.step(g, DT, [{}, {}]); matches += g.events.filter((e) => e.type === 'match').length; }
  check(g.versus.over && matches === 1 && t < 60, `short versus: even two idle fighters finish a match in ${t.toFixed(0)} s`); }
console.log(bad ? `FAIL ${bad}` : 'ok   endings and restarts are clean'); process.exit(bad ? 1 : 0);
