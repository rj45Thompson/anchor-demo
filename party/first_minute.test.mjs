// The first minute of a party game with one button, on the shipped main.js: a touch anywhere on the picture is the button, hits land (in PILLOW 414 of 418 swings used to bounce off, because the bots got new random numbers every frame), nothing throws.   node party/first_minute.test.mjs
import { boot } from './test_harness.mjs';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
let hits = 0, bounced = 0, rounds = 0, withHit = 0;
for (let k = 0; k < 8; k++) {
  const w = await boot({ query: '?game=pillow&cpu=1', dateNow: 1000 + k * 977, touch: true }); await w.until(() => w.P.mode === 'play', 40); if (w.P.mode !== 'play') { ok(false, 'round ' + k + ' starts'); continue; }
  const c = w.P.core, push = c.ev.push.bind(c.ev); let h = 0; c.ev.push = (...a) => { for (const e of a) if (e[1] === 0) { if (e[0] === 'pop') h++; else if (e[0] === 'bad') bounced++; } return push(...a); };
  for (let f = 0; w.P.mode === 'play' && c.alive[0] && f < 60 * 20; f++) { if (f % 24 === 0) w.$('c').fire('pointerdown', { pointerId: 1, pointerType: 'touch', clientX: 200, clientY: 200 }); if (f % 24 === 3) w.fire('pointerup', { pointerId: 1 }); await w.frame(); }
  rounds++; hits += h; if (h) withHit++;
}
ok(hits + bounced > 10, `a touch on the picture swings the pillow (${hits + bounced} swings landed or bounced)`);
ok(hits > (hits + bounced) * 0.25, `hits land: ${hits} of ${hits + bounced}`); ok(withHit >= rounds - 2, `a beginner who only taps lands a hit in ${withHit} of ${rounds} rounds`);
// a new player's first rain starts with three coins near the middle; somebody who has done it before gets the usual rain
for (const known of [false, true]) { let easy = 0; for (let k = 0; k < 6; k++) { const w = await boot({ query: '?game=coinrain&cpu=1', dateNow: 1000 + k * 977, touch: true, ...(known ? { store: { 'first.party.tilt': '1' } } : {}) }); await w.until(() => w.P.mode === 'play', 40); if (w.P.core.items.slice(0, 3).every((i) => !i.bomb && Math.abs(i.x) < .55)) easy++; }
  if (!known) ok(easy === 6, `COIN RAIN: a new player's first three coins fall near the middle (${easy} of 6)`); else ok(easy < 6, `COIN RAIN: known players get the usual rain (${easy} of 6 start easy, by chance)`); }
// the finger names the right button at that moment: whoever presses only what it shows makes no mistake
for (const [id, secs] of [['pit', 12], ['whack', 12], ['redlight', 14], ['heart', 14]]) {
  const w = await boot({ query: `?game=${id}&cpu=1`, dateNow: 5000, touch: true }); await w.until(() => w.P.mode === 'play', 40); const c = w.P.core, mod = w.P.mod || (await import('./main.js')).GAMES.find((g) => g.id === id), push = c.ev.push.bind(c.ev); let good = 0, wrong = 0; c.ev.push = (...a) => { for (const e of a) if (e[1] === 0) { if (e[0] === 'good' || e[0] === 'pop') good++; else if (e[0] === 'bad') wrong++; } return push(...a); };
  let down = null; for (let f = 0; w.P.mode === 'play' && f < 60 * secs; f++) { const p = mod.point(c), want = p && (p.hold || f % 20 < 6) ? p.id : null; if (want !== down) { if (down) { w.$(down).fire('pointerup', { pointerId: 1, pointerType: 'touch' }); w.fire('pointerup', { pointerId: 1 }); } if (want) w.$(want).fire('pointerdown', { pointerId: 1, pointerType: 'touch' }); down = want; } await w.frame(); }
  ok(wrong === 0 && (id === 'redlight' ? c.score[0] > 5 : good > 2), `${id}: doing what the finger shows works (${id === 'redlight' ? c.score[0].toFixed(0) + ' m' : good + ' right'}, ${wrong} wrong)`); }
process.exit(bad ? 1 : 0);
