// MINE-1: the rule the game starts with, "my cargo is full -> sell my ore at the base": how much of the load is sold on a trip?
const G = await import('file:///D:/_wt_mb4/minebot/game.js');
console.log('starter rules:', G.STARTER.map((r) => `${G.CONDITIONS[r.c]} -> ${G.ACTIONS[r.a]}`).join(' | '), '; CAP', G.CAP);
function shift(rules, secs) {
  const w = G.createWorld(1); w.nextWave = 1e9; const trips = []; let from = null;
  while (w.t < secs) { const c = w.drone.cargo; G.step(w, rules, 0.05); if (w.drone.act === 'SELL' && w.drone.cargo < c) from ??= c; else if (from !== null) { trips.push([+from.toFixed(1), +c.toFixed(1)]); from = null; } }
  return { trips, money: Math.round(w.money) };
}
const a = shift(G.STARTER, 120), b = shift([{ c: 'at_base', a: 'SELL' }, ...G.STARTER], 120);
console.log('control, with an extra rule "at the base -> sell":', b.trips.length, 'trips, cargo before -> after', JSON.stringify(b.trips.slice(0, 3)), 'money after 120 s $' + b.money);
const left = a.trips.reduce((s, t) => s + t[1], 0) / a.trips.length;
console.log(left < 1 ? 'PASS' : 'FAIL', 'the starter rules:', a.trips.length, 'trips, cargo before -> after', JSON.stringify(a.trips.slice(0, 3)), 'money after 120 s $' + a.money, `- the drone flies off again with ${left.toFixed(1)} of ${G.CAP} still aboard`);
const adv = [{ c: 'enemy_near', a: 'SHOOT' }, ...G.STARTER.slice(0, 1), { c: 'can_build', a: 'BUILD' }, { c: 'can_upgrade', a: 'UPGRADE' }, G.STARTER[1]];
for (const [n, r] of [['every rule the game teaches', adv], ['the same + "at the base -> sell"', [adv[0], { c: 'at_base', a: 'SELL' }, ...adv.slice(1)]]]) { let e = 0, win = 0; for (let s = 1; s <= 60; s++) { const w = G.createWorld(s); while (!w.over && w.t < 900) G.step(w, r); e += w.earned; win += w.over === 'won'; } console.log('  ' + n + ': earned $' + Math.round(e / 60) + ' a shift, won', win + '/60'); }
