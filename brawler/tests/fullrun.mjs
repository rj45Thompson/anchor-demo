// Plays Suds & Thunder from New game to Monsieur Starch with scripted players, on the real rules, no browser.
// It answers: can the game be finished, how long does it take, and how often do the players go down.
//   node brawler/tests/fullrun.mjs [players 1|2] [seeds]
import * as C from '../core.js';

const DT = 1 / 30;
const ROUTE = [['yards', 'bigcoo'], ['market', 'crumb'], ['ledger', 'auditor'], ['tower', 'starch']];
const ORDER = ['yards', 'spin', 'market', 'ledger', 'tower'];
const MENU = [['books', 'spin'], ['dumpling', 'noodles'], ['gym', 'brick'], ['dumpling', 'pot'], ['books', 'cling'], ['gym', 'grip'], ['dumpling', 'pot'], ['books', 'slam'], ['gym', 'syrup'], ['dumpling', 'pot'], ['gym', 'brick'], ['dumpling', 'pot']];

function bot(g, p, clock, want) {
  if (p.state === 'ko') return {};
  let e = null, bd = 1e9;
  for (const f of g.fighters) if (f.team === 1 && f.state !== 'ko' && f.x > -1 && f.x < C.AREAS[g.area].length + 1) {
    const d = Math.abs(f.x - p.x) + Math.abs(f.z - p.z) * 2;
    if (d < bd) { bd = d; e = f; }
  }
  if (!e) {
    if (g.area !== want) return {x: ORDER.indexOf(want) > ORDER.indexOf(g.area) ? 1 : -1};
    const mid = C.AREAS[g.area].length * 0.5;
    return {x: Math.abs(p.x - mid) > 3 ? Math.sign(mid - p.x) : 0};
  }
  const dx = e.x - p.x, dz = e.z - p.z, beat = Math.floor(clock / 0.2) % 2 === 0;
  // a charge or a slam cannot be blocked: step out of its lane, and punish it afterwards
  if (e.state === 'attack' && (e.move === 'charge' || e.move === 'slam') && e.t < C.MOVES[e.move].b && Math.abs(dz) < 1.9) return {z: p.z > C.DEPTH / 2 ? -1 : 1, x: e.move === 'slam' ? -Math.sign(dx) : 0};
  if (Math.abs(dz) > 0.4 || Math.abs(dx) > 1.3) return {x: Math.abs(dx) > 1.15 ? Math.sign(dx) : 0, z: Math.abs(dz) > 0.2 ? Math.sign(dz) : 0};
  if ((dx > 0) !== (p.face > 0)) return {x: Math.sign(dx) * 0.3};
  if (e.state === 'attack' && e.move && C.MOVES[e.move].dmg > 11 && e.t < C.MOVES[e.move].a) return {block: true};
  if (e.state === 'down' || e.state === 'getup') return {};
  if (p.special && p.hp > C.maxHp(p) * 0.55 && Math.floor(clock * 1.3) % 5 === 0) return {special: beat};
  return Math.floor(clock / 1.7) % 3 === 2 ? {kick: beat} : {punch: beat};
}

export function fullRun(players, seed, limit = 150 * 60) {
  const g = C.newGame({seed});
  if (players === 2) C.addPlayer(g, 'dez');
  let clock = 0, downs = 0, bought = 0, limbs = 0;
  const times = {};
  let step = 0, last = 0, best = 1;
  while (!g.won && clock < limit) {
    const [want, boss] = ROUTE[step];
    if (g.beaten.includes(boss)) {
      times[boss] = (clock - last) / 60; last = clock; step++;
      // between leaders: home for a rest, and spend the quarters
      C.rest(g);
      while (bought < MENU.length) {
        const [shop, item] = MENU[bought], p = g.players[bought % g.players.length];
        const r = C.buy(g, p, shop, item);
        if (r === 'poor') break;
        bought++;
      }
      if (step === ROUTE.length) break;
      continue;
    }
    const inputs = g.players.map((p) => {
      const inp = bot(g, p, clock, want), at = ORDER.indexOf(g.area), to = ORDER.indexOf(want);
      // never chase anybody off the wrong end of the street
      if (inp.x < 0 && p.x < 2 && to >= at) inp.x = 0;
      if (inp.x > 0 && p.x > C.AREAS[g.area].length - 2 && to <= at) inp.x = 0;
      return inp;
    });
    C.step(g, DT, inputs);
    for (const f of g.fighters) if (C.KINDS[f.kind].boss && f.kind === boss) best = Math.min(best, f.hp / (f.max || C.maxHp(f)));
    if (g.beaten.includes(boss)) best = 1;
    for (const ev of g.events) if (ev.type === 'limb' && ev.player >= 0) limbs++;
    if (g.over) { downs++; C.revive(g); }
    clock += DT;
  }
  return {won: g.won, minutes: clock / 60, downs, limbs, times, stuckAt: g.won ? null : `${ROUTE[Math.min(step, 3)][1]} (leader down to ${Math.round(best * 100)}%)`};
}

if (process.argv[1]?.endsWith('fullrun.mjs')) {
  const players = +(process.argv[2] || 2), seeds = +(process.argv[3] || 6);
  for (let s = 1; s <= seeds; s++) {
    const r = fullRun(players, s * 7919);
    console.log(`${players}p seed ${s}: ${r.won ? 'WON' : 'stuck at ' + r.stuckAt} in ${r.minutes.toFixed(1)} min, knocked out ${r.downs}, limbs lost ${r.limbs}, ` +
      Object.entries(r.times).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', '));
  }
}
