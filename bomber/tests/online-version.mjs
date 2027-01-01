// Online: a friend with other rules, and a friend with a page from before the version check, never get into the room; the same rules do. node online-version.mjs
import { url, settle } from './fakenet.mjs';
const N = await import(url('net.js')); let bad = 0; const say = (ok, m) => { if (!ok) bad = 1; console.log((ok ? 'PASS ' : 'FAIL ') + m); }, real = globalThis.fetch;
const open = async (code, host, other) => { const s = { seats: [], roster: 1, snaps: 0 }; globalThis.fetch = other ? async (u, o) => String(u).endsWith('core.js') ? new Response('other rules') : real(u, o) : real; s.room = await N.openRoom(code, host, { onRoster: (r) => { s.roster = r.length; }, onWelcome: (x) => s.seats.push(x), onSnap: () => s.snaps++ }); globalThis.fetch = real; await settle(); return s; };
{ const h = await open('SAME', true), g = await open('SAME', false); h.room.sendSnap({ r: 1 }); await settle(); say(h.roster === 2 && g.seats.join() === '1' && g.snaps === 1, 'the same rules: in, and the game arrives'); }
{ const h = await open('DIFF', true), g = await open('DIFF', false, true); h.room.sendSnap({ r: 1 }); await settle(); say(h.roster === 1 && !g.seats.length && !g.snaps, 'other rules: no seat, no game, the host stays free');
  const ok = await open('DIFF', false); say(h.roster === 2 && ok.seats.join() === '1', 'and a friend with the right page still gets in afterwards'); }
{ const h = await open('OLDP', true), old = globalThis.__trystero.joinRoom({}, 'bb-OLDP'); let seat = 0; old.makeAction('hi').onMessage = () => seat++; await settle(); say(h.roster === 1 && !seat, 'a page from before the check: no seat'); }
process.exit(bad);
