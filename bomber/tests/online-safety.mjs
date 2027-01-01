// Online: what a stranger in the room may do. A host, a guest and a third browser that sends whatever it likes, over the fake network. node online-safety.mjs
import fs from 'node:fs'; import assert from 'node:assert'; import { DIR, url, settle } from './fakenet.mjs';
const N = await import(url('net.js')), core = await import(url('core.js')), src = fs.readFileSync(DIR + '/main.js', 'utf8'); let bad = 0;
const say = (ok, m) => { if (!ok) bad = 1; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
const got = { seats: [], snaps: [], lobby: [], full: 0, gone: 0 }, inputs = [];
const evil = globalThis.__trystero.joinRoom({}, 'bb-SAFE'), E = Object.fromEntries(['hi', 'snap', 'lobby', 'inp', 'pick', 'ver'].map((k) => [k, evil.makeAction(k)]));
const { rulesVersion } = await import(url('../core/rooms/version.js')), v = await rulesVersion(url('net.js'), ['core.js', 'net.js']); evil.onPeerJoin = (id) => E.ver.send({ v }, { target: id });   // the stranger knows the right version: the check is for old pages, not a lock
const host = await N.openRoom('SAFE', true, { onInput: (s, d) => inputs.push([s, d]) }); await settle();   // the stranger holds seat 1
const guest = await N.openRoom('SAFE', false, { onWelcome: (s) => got.seats.push(s), onSnap: (d) => got.snaps.push(d), onLobby: (d) => got.lobby.push(d), onFull: () => got.full++, onHostGone: () => got.gone++ }); await settle();
say(guest.slot === 2, `the guest is seated by the host: seat ${guest.slot}`);
E.hi.send({ slot: 3 }); E.hi.send({ full: true }); await settle();
say(guest.slot === 2 && got.seats.join() === '2' && !got.full, `a stranger deals seats and says "full": guest still in seat ${guest.slot}, told full ${got.full} times`);
E.snap.send({ r: 9, evil: 1 }); await settle(); say(!got.snaps.length, `a stranger's picture of the game: ${got.snaps.length} taken`);
E.lobby.send({ cast: { c: [3, 2, 1, 0], here: [0] } }); await settle(); say(!got.lobby.length, `a stranger's lobby: ${got.lobby.length} taken`);
host.sendSnap({ r: 1, p: [['<img src=x onerror=alert(1)>', '"><b>']], ev: [] }); await settle();
say(got.snaps.length === 1 && !/[<>&"'`]/.test(got.snaps[0].p[0].join('')), `markup inside the host's numbers arrives as plain words: ${got.snaps[0]?.p[0].join(' | ')}`);
for (const d of [null, 'x', 7, { b: '<b>' }]) E.inp.send(d); await settle(); say(inputs.length === 1 && inputs[0][1].b === 'b', `junk key presses: ${inputs.length} of 4 reach the game, as ${JSON.stringify(inputs[0]?.[1])}`);
// honest traffic arrives whole: real matches with a full board, compared before and after the wire
{ const i = src.indexOf('const encode = () =>'), j = src.indexOf('let lastSnap', i), make = new Function('H', 'W', 'S', `let { g, round, cast, wins, pendingEv } = S; ${src.slice(i, j)}; return { encode, decode };`); let n = 0, longest = 0, wrong = 0;
  for (let map = 0; map < core.MAPS.length; map++) { const g = core.makeGame(map + 3, 4, { map }), m = [0, 1, 2, 3].map(() => ({ cool: 0, hunt: 1 })); g.target = 3;
    g.players.forEach((p) => { p.maxBombs = 6; p.range = 8; p.shield = 1; });
    for (let k = 0; k < 900; k++) { for (const p of g.players) m[p.id].cool -= core.DT; core.step(g, Object.fromEntries(g.players.map((p) => [p.id, core.botInput(g, p, m[p.id])])));
      if (k % 30) continue; const { encode, decode } = make(core.H, core.W, { g, round: 1, cast: [2, 0, 1, 3], wins: [1, 2, 0, 0], pendingEv: [...g.events] }), sent = encode(), b4 = got.snaps.length; longest = Math.max(longest, JSON.stringify(sent).length); host.sendSnap(sent); await settle(3); while (got.snaps.length === b4) await settle(3); n++;
      try { assert.deepEqual(got.snaps.at(-1), sent); assert.deepEqual(decode(got.snaps.at(-1)), decode(sent)); } catch { wrong++; } } }
  say(!wrong, `${n} real pictures on ${core.MAPS.length} maps arrive unchanged (longest ${longest} characters): ${wrong} differ`); }
host.sendLobby({ c: [0, 1, 2, 3], here: [0, 1, 2] }); await settle(); say(got.lobby.at(-1)?.here.join() === '0,1,2', 'the lobby list arrives whole');
host.leave(); await settle(); say(got.gone === 1, 'the real host leaving is still noticed'); process.exit(bad);
