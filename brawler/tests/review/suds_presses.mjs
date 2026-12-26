// Strikes pressed during the freeze after a hit; strikes from an online friend; the combo builder; player 2's Zone.
import {loadSuds, check, done, pad, press} from './suds.mjs';
const which = process.argv[2] || 'freeze';
const classic = process.argv[3] === 'classic';
const P = await loadSuds({store: {'suds.introSeen': '1', ...(classic ? {'suds.layout': 'classic'} : {})}}); await P.frame(16, 3); const C = __suds.core;
const start = async () => { __suds.start('story', 'mags'); await P.frame(16, 5); const g = __suds.g; g.fighters = [...g.players]; g.objects = []; g.spawnT = 1e9; return g; };
if (which === 'freeze') {
  for (const hz of [60, 144]) {
    let lost = 0, n = 0, clost = 0, cn = 0;
    for (const during of [true, false]) for (let k = 0; k < 20; k++) {
      const g = await start(), p = g.players[0]; p.x = 20; p.z = 2; p.face = 1; const f = C.spawnForTest(g, 'baker', 21.1, 2); f.hp = f.max = 500; f.frozen = true;
      P.key('KeyU'); await P.frame(1000 / hz); P.key('KeyU', false);
      let t = 0; while (!(g.hitstop > 0) && t++ < 200) await P.frame(1000 / hz);            // the jab lands: the picture freezes for 30 ms
      if (!during) while (g.hitstop > 0) await P.frame(1000 / hz);                          // control: the same press just after the freeze
      P.key('KeyI'); await P.frame(1000 / hz); P.key('KeyI', false);                         // medium punch, "light may be cancelled into a stronger one"
      let got = false; for (let i = 0; i < hz * 0.5; i++) { await P.frame(1000 / hz); if (p.move === 'hook') got = true; }
      if (during) { n++; if (!got) lost++; } else { cn++; if (!got) clost++; }
    }
    check(clost === 0, `control ${hz} Hz: medium punch pressed just after the freeze: ${cn - clost} of ${cn} come out`);
    check(lost === 0, `${hz} Hz: medium punch pressed in the freeze right after a jab lands: ${n - lost} of ${n} come out`);
  }
}
if (which === 'often') {   // how often does that happen to somebody mashing strikes at about 6 a second?
  const g = await start(), p = g.players[0]; const keys = ['KeyU', 'KeyJ', 'KeyI', 'KeyK']; let sent = 0, frozen = 0, r = 7; const rnd = () => (r = (r * 1664525 + 1013904223) >>> 0) / 4294967296;
  p.x = 20; p.z = 2; let next = 0, t = 0; const near = () => { let f = g.fighters.find((o) => o.team === 1 && o.state !== 'ko'); if (!f) { f = C.spawnForTest(g, 'baker', p.x + 1.1, p.z); } f.frozen = true; f.hp = f.max = 500; if (f.state === 'idle') { f.x = p.x + 1.1; f.z = p.z; f.y = 0; } };
  while (t < 60) { near(); p.hp = 120; t += 1 / 60; if (t > next) { next = t + 0.12 + rnd() * 0.1; const k = keys[Math.floor(rnd() * 4)]; sent++; if (g.hitstop > 0) frozen++; P.key(k); await P.frame(1000 / 60); P.key(k, false); } else await P.frame(1000 / 60); }
  check(frozen === 0, `mashing the strike buttons for a minute on one Butcher: ${frozen} of ${sent} presses fell in a freeze and did nothing`);
}
if (which === 'friend') {
  P.$('#start').click(); await P.frame(16, 2); P.$('#versus').click(); P.$('#host').click(); for (let i = 0; i < 5; i++) { await P.flush(); await P.frame(16); } const R = __room; R.joined = true; R.h.onGuest(); P.$('#go').click(); await P.frame(16, 2); P.$('#fight').click(); await P.frame(16, 2); P.$('#fight').click(); await P.frame(16, 5);
  const g = __suds.g, b = g.players[1];
  const go = async (d, seen) => {
    Object.assign(b, {state: 'idle', t: 0, move: null, landT: 0, buffer: null, y: 0, vy: 0, takeoff: 0, prev: {}, hp: 130}); R.h.onInput({x: 0, z: 0}); await P.frame(1000 / 60, 3); let got = false;
    R.h.onInput({x: 0, z: 0, ...d}); if (seen) await P.frame(1000 / 60); R.h.onInput({x: 0, z: 0});
    for (let i = 0; i < 20; i++) { await P.frame(1000 / 60); if (b.state === 'attack' || b.state === 'jump') got = true; } await P.frame(1000 / 60, 40); return got; };
  // the friend's page sends a strike for one frame, then "nothing": both messages reach the host between two of its frames
  check(await go({jump: true}, false), 'control: a jump whose two messages arrive between two host frames comes out');
  check(await go({move: 'jab'}, true), 'control: a light punch whose messages are a frame apart comes out');
  for (const m of ['jab', 'hook', 'upper', 'front', 'kick', 'heavykick']) check(await go({move: m}, false), `the friend's ${m}, both messages between two host frames, comes out`);
}
if (which === 'chain') {
  P.mem.set('suds.chain', JSON.stringify(['jab', 'hook', 'front'])); const g = await start(), p = g.players[0]; p.x = 20; console.log('combo builder set to:', p.chainSet ? p.chainSet.join(', ') : 'nothing');
  const pd = pad(0); globalThis.pads = [pd]; const seen = {};
  const tries = [...'QWRTYUIOASDFGHJKLZXVBNM'].map((c) => 'Key' + c).concat(['Space', 'ShiftLeft', 'ShiftRight', 'Tab', 'Comma', 'Period', 'Numpad1', 'Numpad2']);
  const run = async (on, off, name) => { const s = []; for (let k = 0; k < 3; k++) { Object.assign(p, {hp: 120, x: 20}); on(); await P.frame(1000 / 60, 2); s.push(p.state === 'attack' ? p.move : '-'); off(); for (let i = 0; i < 100 && p.state !== 'idle'; i++) await P.frame(1000 / 60); } await P.frame(1000 / 60, 60); if (s.join() === 'jab,hook,front') seen[name] = 1; };
  for (const c of tries) await run(() => P.key(c), () => P.key(c, false), c);
  for (let n = 0; n < 17; n++) await run(() => press(pd, n), () => press(pd, n, false), 'pad ' + n);
  console.log('buttons that play the built combo:', Object.keys(seen).join(', ') || 'none', '| layout:', document.body.classList.contains('classic') ? 'classic' : 'arcade (default); the touch PUNCH button is hidden by style.css line 160');
  check(Object.keys(seen).some((k) => !['Comma', 'Numpad1'].includes(k)), 'one of player 1\'s own buttons plays the built combo');
}
if (which === 'zone') {
  const Z = [];
  for (const who of [0, 1]) {
    const g = await start(); if (g.players.length < 2) C.addPlayer(g, 'dez'); const q = g.players[who], o = g.players[1 - who]; q.x = 20; q.z = 2; o.x = 14; o.z = 3; for (const d of [1, 2, 3]) { const f = C.spawnForTest(g, 'baker', 20 + d, 2); f.hp = f.max = 5000; }
    q.meter = 1; const step = (inp) => { const a = [{}, {}]; a[who] = inp; C.step(g, 1 / 60, a); }; step({special: true}); let t = 0; const seq = ['jab', 'hook', 'front', 'kick']; let k = 0;
    while (g.zone && t < 12) { step(Math.round(t * 60) % 18 === 0 ? {move: seq[k++ % 4]} : {}); t += 1 / 60; }
    Z[who] = t; console.log(`player ${who + 1} opens THE ZONE and strikes three times a second, the other one stands still: it lasts ${t.toFixed(1)} s, ${k} strikes`);
  }
  check(Math.abs(Z[0] - Z[1]) < 1, `player 2's Zone lasts as long as player 1's: ${Z[1].toFixed(1)} s against ${Z[0].toFixed(1)} s`);
}
done();
