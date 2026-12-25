// Word Wheel "HOST FRIENDS ON PHONES" with 1, 2 friends: which seat does each friend's phone take? Shipped puzzle/words/net.js; control bomber/net.js.
import { url, settle } from './fakenet.mjs';
const W = await import(url('puzzle/words/net.js')), B = await import(url('bomber/net.js'));
async function words(friends) { const me = Array(friends).fill(null), said = Array(friends).fill(0);
  const host = await W.openRoom('AA' + friends, true, { onJoin() {}, onWord() {}, onHint() {} }); await settle();
  for (let i = 0; i < friends; i++) { await W.openRoom('AA' + friends, false, { onCfg: (d) => { me[i] = d.seat; }, onState() {}, onRes: () => { said[i]++; } }); await settle(); }
  host.sendCfg({ n: 1 + friends, levelNo: 1, ai: 0 }); await settle(); host.sendRes({ kind: 'bad' }, 1); await settle(); return { me, said }; }
async function bomber(friends) { const me = Array(friends).fill(null); await B.openRoom('BB' + friends, true, {}); await settle(); for (let i = 0; i < friends; i++) { await B.openRoom('BB' + friends, false, { onWelcome: (s) => { me[i] = s; } }); await settle(); } return me; }
const show = (name, got, want) => console.log((JSON.stringify(got) === JSON.stringify(want) ? 'PASS ' : 'FAIL ') + name + ': got ' + JSON.stringify(got) + ', want ' + JSON.stringify(want));
const one = await words(1), two = await words(2);
show('control, Word Wheel 1 friend, seat on the phone', one.me, [1]);
show('control, Bakudan Bash 2 friends, seat on each phone', await bomber(2), [1, 2]);
show('Word Wheel 2 friends, seat on each phone', two.me, [1, 2]);
show('Word Wheel, friend 1 swipes a non-word: NOT A WORD shown on', two.said, [1, 0]);
process.exit(0);
