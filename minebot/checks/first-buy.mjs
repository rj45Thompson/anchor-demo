// How soon can a newcomer make a first purchase? node minebot/checks/first-buy.mjs
// 20 seeds. A: the starter rules only (mine, sell): when does the first $60 exist? B: starter + "shoot pirates near" (the first thing a player teaches):
// when does the coach offer the turret (wave >= 1, two kills, $60 -- the test in index.html), and when is the turret standing if the player taps that offer right then?
import {createWorld, step, STARTER} from '../game.js';
const SHOOT = {c: 'enemy_near', a: 'SHOOT'}, BUILD = {c: 'can_build', a: 'BUILD'};
const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
const t60 = [], offer = [], built = [], never = [];
for (let seed = 1; seed <= 20; seed++) {
  let w = createWorld(seed), t = null;
  for (let i = 0; i < 400 / 0.05 && t === null; i++) { step(w, STARTER); if (w.money >= 60) t = w.t; }
  t60.push(t ?? 999);
  w = createWorld(seed); let rules = [SHOOT, ...STARTER], o = null, b = null;
  for (let i = 0; i < 600 / 0.05 && b === null && !w.over; i++) {
    step(w, rules);
    if (o === null && w.wave >= 1 && w.kills >= 2 && w.money >= 60) { o = w.t; rules = [SHOOT, BUILD, ...STARTER]; }
    if (o !== null && w.turrets.length) b = w.t;
  }
  offer.push(o ?? 999); built.push(b ?? 999); if (b === null) never.push(seed);
}
const f = (a) => `median ${med(a).toFixed(0)} s, worst ${Math.max(...a).toFixed(0)} s, best ${Math.min(...a).toFixed(0)} s`;
console.log('A first $60 with starter rules:', f(t60));
console.log('B coach offers the turret:', f(offer));
console.log('B turret standing after tapping the offer:', f(built), never.length ? 'seeds with none: ' + never.join() : 'all 20 seeds buy');
const slow = built.filter((x) => x > 180).length; console.log(`first buy later than 3 minutes: ${slow} of 20`);
