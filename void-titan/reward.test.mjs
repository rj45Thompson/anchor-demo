// end-xp-run-on: every reward fact is its own item.
import { rewardItems } from './reward.js';
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL ' + m); } };
const got = rewardItems('+202 XP\nLEVEL UP: 2\nYou have 100 gold');
ok(got.length === 3 && got[0] === '+202 XP' && got[1] === 'LEVEL UP: 2' && got[2] === 'You have 100 gold', 'three items: ' + JSON.stringify(got));
ok(rewardItems('').length === 0 && rewardItems(undefined).length === 0, 'no reward draws nothing');
ok(rewardItems('+5 XP\n\n').length === 1, 'no empty items');
console.log(bad ? bad + ' FAIL' : 'ALL PASS'); process.exit(bad ? 1 : 0);
