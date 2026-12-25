// 1. QUICK FIGHT on the first screen and a saved run.  2. "Online > Host a game" and what the host starts.
import {loadSuds, check, done} from './suds.mjs';
const SAVE = JSON.stringify({v: 1, area: 'ledger', x: 20, money: 240, score: 9000, beaten: ['bigcoo', 'crumb'], progress: {yards: 9, market: 10}, players: [{kind: 'mags', look: 'mags', stats: {punch: 30, kick: 24, weapon: 10, throw: 10, agility: 12, defence: 18, strength: 18, stamina: 24, willpower: 12}, moves: ['spin', 'slam'], special: 'slam', gear: []}]});
const P = await loadSuds({store: {'suds.save.v1': SAVE, 'suds.introSeen': '1'}}); await P.frame(16, 3);
const run = () => { const s = JSON.parse(P.mem.get('suds.save.v1') || 'null'); return s ? `${s.area}, $${s.money}, bosses beaten ${s.beaten.length}` : 'none'; };
if (process.argv[2] !== 'online') {
  console.log('saved run before:', run(), '| first screen offers:', P.$$('#panel button').map((b) => b.textContent).join(' / '));
  if (process.argv[2] === 'control') { P.$('#start').click(); await P.frame(16, 2); P.$('#mstory').click(); await P.frame(16, 2); check(run() !== 'none', 'control: Story > "A new run" alone leaves the run in place: ' + run()); done(); }
  P.$('#quick').click(); await P.frame(16, 5);
  const asked = P.$('#leave') || /sure|lose|erase|leave/i.test(P.$('#panel').textContent) && !P.$('#screen').hidden;
  check(run() !== 'none' || asked, `one tap on QUICK FIGHT keeps the saved run or asks first: save is now ${run()}, asked=${!!asked}, already in play=${__suds.mode === 'play'}`);
  P.fireWin('pagehide'); console.log('after closing the page the save is:', run());
} else {
  const host = async (open) => { __suds.start; await open(); for (let i = 0; i < 5; i++) { await P.flush(); await P.frame(16); } const r = __room; r.joined = true; r.h.onGuest(); const label = P.$('#go').textContent; P.$('#go').click(); await P.frame(16, 5); return label; };
  P.$('#start').click(); await P.frame(16, 2); console.log('title says:', P.$('#online').textContent); P.$('#online').click(); await P.frame(16, 2); console.log('screen:', P.$('#panel h2').textContent, '| buttons:', P.$$('#panel button').map((b) => b.textContent).join(' / '));
  const label = await host(async () => P.$('#host').click());
  console.log('button read:', label, '| now on screen:', P.$('#panel h2').textContent);
  if (P.$('#fight')) { P.$('#fight').click(); await P.frame(16, 2); P.$('#fight')?.click(); await P.frame(16, 5); }
  const g = __suds.g; check(!g.versus && g.area === 'ledger', `Online > Host a game continues the story together: versus match=${!!g.versus}, street=${g.area}, player 2 is ${g.players[1]?.team === 0 ? 'on your side' : 'your enemy (team ' + g.players[1]?.team + ')'}`);
}
done();
