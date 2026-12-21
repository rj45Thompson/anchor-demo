// Combo builder (controls option A): the blows switched on are what one PUNCH button chains, in the order jab, straight, hook, uppercut, front kick. Classic is jab, straight, uppercut.
import * as C from '../core.js';
let bad = 0; const check = (c, what) => { if (!c) { bad++; console.log('FAIL ' + what); } else console.log('ok   ' + what); };
const DT = 1 / 60;
function chainOf(set, n) {
  const g = C.newGame({seed: 3}); g.objects = []; g.spawnT = 1e9; g.fighters = [g.players[0]]; const p = g.players[0]; p.x = 20; p.z = 2;
  if (set) C.setChain(p, set);
  const seen = [];
  for (let i = 0; i < n; i++) {
    C.step(g, DT, [{punch: true}]); C.step(g, DT, [{}]);
    seen.push(p.move);
    for (let t = 0; t < 2 && p.state === 'attack'; t += DT) C.step(g, DT, [{}]);   // let the blow finish, then press again inside the chain window
  }
  return seen.join(',');
}
check(chainOf(null, 4) === 'jab,cross,upper,jab', `classic: ${chainOf(null, 4)}`);
check(chainOf(['jab', 'hook'], 4) === 'jab,hook,jab,hook', `jab and hook only: ${chainOf(['jab', 'hook'], 4)}`);
check(chainOf(['jab', 'cross', 'hook', 'upper', 'front'], 6) === 'jab,cross,hook,upper,front,jab', `all five: ${chainOf(['jab', 'cross', 'hook', 'upper', 'front'], 6)}`);
check(chainOf(['upper'], 3) === 'upper,upper,upper', `one blow repeats: ${chainOf(['upper'], 3)}`);
process.exit(bad ? 1 : 0);
