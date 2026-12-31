// The end of the story. a) read the credits: the street goes on behind them.  b) pause (or a phone call: the page hides) in the 2.6 s after Starch falls.
import {loadSuds, check, done} from './suds.mjs';
const how = process.argv[2] || 'credits';
const P = await loadSuds({store: {'suds.introSeen': '1'}}); await P.frame(16, 3);
const C = __suds.core;
const save = {v: 1, area: 'tower', x: 20, money: 300, score: 1, beaten: ['bigcoo', 'crumb', 'auditor'], progress: {yards: 9, market: 10, ledger: 12, tower: 10}, players: [{kind: 'mags', look: 'mags', stats: {...C.freshStats(), punch: 26, kick: 26, strength: 22, defence: 22, stamina: 22}, moves: [], special: null, gear: []}]};
P.mem.set('suds.save.v1', JSON.stringify(save)); P.$('#start').click(); await P.frame(16, 2); P.$('#cont').click(); P.$('#p1').click(); await P.frame(16, 5);
const g = () => __suds.g; const boss = () => g().fighters.find((f) => f.kind === 'starch');
for (let i = 0; i < 2000 && !boss(); i++) await P.frame(1000 / 60); console.log('street', g().area, 'boss out:', !!boss());
// the real fight, shortened: his health is cut to half through the shipped damage(), then to nothing
const me = g().players[0]; let n = 0;
const strike = async (share) => { while (boss() && boss().state !== 'ko' && boss().hp > boss().max * share && n++ < 4000) { me.hp = C.maxHp(me); boss().inv = 0; if (boss().state !== 'down' && !boss().inv) { const ev = g().events; C.damage(g(), boss(), 40, 1, 2, false, me); globalThis.__evs = g().events; } await P.frame(1000 / 60, 3); } };
await strike(0.5); console.log('half health: gang called in', g().fighters.filter((f) => f.team === 1 && f.state !== 'ko' && f.kind !== 'starch').length);
// the finishing blow is thrown by the player through the page, so its events reach the page as in play
boss().hp = 1; boss().inv = 0; for (let i = 0; i < 1500 && !g().won; i++) { const b = boss(); if (!b) break; me.hp = C.maxHp(me); if (['idle', 'walk'].includes(me.state)) { me.x = b.x - 1.1; me.z = b.z; me.face = 1; } b.hp = Math.min(b.hp, 1); if (i % 20 === 0) { P.key('KeyK'); } if (i % 20 === 3) P.key('KeyK', false); await P.frame(1000 / 60); }
console.log('Starch down:', g().won, 'screen:', __suds.mode, '| still standing in the street:', g().fighters.filter((f) => f.team === 1 && f.state !== 'ko').map((f) => C.KINDS[f.kind].name).join(', ') || 'nobody');
if (how === 'pad') {   // a pad player still mashing (two gang members are left) when the ending comes up
  const {pad, press} = await import('./page.mjs'); const pd = pad(0); globalThis.pads = [pd]; let seen = 0; for (let i = 0; i < 60 * 8; i++) { press(pd, 2, Math.floor(i / 5) % 2 === 0); me.hp = C.maxHp(me); await P.frame(1000 / 60); if (__suds.mode === 'won') seen++; }
  check(seen > 60, `mashing light punch on a pad as the ending comes up: "Wren is home" was on screen for ${(seen / 60).toFixed(2)} s, now the screen is ${__suds.mode}`);
} else if (how === 'credits') {
  let t = 0; while (__suds.mode !== 'won' && t < 6) { await P.frame(1000 / 60); t += 1 / 60; me.hp = C.maxHp(me); }
  if (process.argv[3]) me.hp = C.maxHp(me) * +process.argv[3];
  console.log('on screen after', t.toFixed(1), 's:', P.$('#panel h2').textContent, '| cash', g().money, '| health', Math.round(me.hp));
  t = 0; while (__suds.mode === 'won' && t < 300) { await P.frame(1000 / 60); t += 1 / 60; }
  check(__suds.mode === 'won', `the ending stays up for five minutes: after ${t.toFixed(0)} s on the credits the screen is "${P.$('#panel').textContent.slice(0, 110)}"`);
} else {
  const pauseAt = how === 'control' ? 9999 : 60; let shown = false;
  for (let i = 0; i < 60 * 40; i++) { if (i === pauseAt) { document.hidden = true; P.fireDoc('visibilitychange'); document.hidden = false; console.log('page hidden 1 s after the blow: screen', __suds.mode); } if (i === pauseAt + 240) { console.log('back 4 s later, taps', P.$('#back').textContent); P.$('#back').click(); } me.hp = C.maxHp(me); await P.frame(1000 / 60); if (__suds.mode === 'won') { shown = true; break; } }
  check(shown, `the ending is shown after Starch falls (${how}): ${shown ? P.$('#panel h2').textContent : 'never, 40 s later the screen is "' + __suds.mode + '"'}`);
  if (!shown) { P.$('#pauseBtn').click(); const s = P.mem.get('suds.save.v1'); console.log('saved run has Starch beaten:', JSON.parse(s).beaten.includes('starch')); __suds.g; }
}
done();
