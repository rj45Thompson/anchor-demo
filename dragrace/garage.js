// garage.js - the drag race's garage: cash, cars, upgrades. Pure (no DOM, no three): node (dragrace/dragrace.test.mjs) and the page run the
// same rules. The page (garage_ui.js, dragcars/app.js) holds the save in localStorage and shows the prices; nothing here is paid
// with real money. Every number is AUTHORED (balance, not a measurement), each said:
//  - the first car (the Ghost) is free; the others are the strip's own sim cars (dragcars/data/sim_cars), dearer the quicker they are
//    (their stock quarter miles, MEASURED with dragrace/garage_balance.mjs: Ghost 13.82 s, Wraith 13.53, Porsche 12.69, Bentley 12.73,
//    i8 12.07, E 63 S 11.72)
//  - a clean run pays about $400-700: the cheapest upgrade (tyres 1, $250) is one race away (see the money curve below)
//  - upgrades belong to the car they were bought for; they change the sim (applyUpgrades: torque, the curve's top end, grip, mass) or
//    the run (nitrous, a button that adds torque for a few seconds, once a run)

export const SAVE_KEY = 'dragrace.garage.v1';
export const FREE_CAR = 'tripo_muscle';

export const CARS = [
  { key: 'tripo_muscle', short: 'Muscle', price: 0, z100: 4.55, et: 12.70, skin: true, blurb: 'The first car: big engine, all-wheel grip, forgiving.' },
  { key: 'tripo_hotrod', short: 'Hot Rod', price: 2200, z100: 3.68, et: 11.72, skin: true, blurb: 'Open-wheel noise: a full second quicker than the Muscle, loud, a bit light.' },
];

CARS.sort((a, b) => a.price - b.price);   // the picker shows them cheapest first

// level prices, level 1 first; the shape of the effect of each level (applyUpgrades, nitrousOf)
export const UPGRADES = {
  tyres: { name: 'Tyres', prices: [250, 700, 1200], what: ['+12 % grip, lighter wheels', '+25 % grip, lighter wheels', '+40 % grip, lighter wheels'], note: 'Launch without the wheelspin; the wheels spin up quicker' },
  weight: { name: 'Weight', prices: [450, 900, 1300], what: ['6 % lighter', '12 % lighter, flat floor', '18 % lighter, smooth panels'], note: 'Stripped seats, thinner glass; the last levels cut the air drag' },
  engine: { name: 'Engine', prices: [650, 1100, 1600], what: ['+10 % torque', '+20 % torque', '+32 % torque'], note: 'Tune, intake, exhaust' },
  turbo: { name: 'Turbo', prices: [1000, 1600], what: ['+7 % torque on top of the engine', '+14 % torque on top of the engine'], note: 'Needs Engine 1', needs: { engine: 1 } },
  nitrous: { name: 'Nitrous', prices: [600, 1100], what: ['a 2.5 s shot a run', 'a 4 s shot a run'], note: 'Once a run: X or the NOS button' },
};
export const UPGRADE_KEYS = Object.keys(UPGRADES);
// 12-28 (review 2) z100 and et are the QUICK SHIFT house run's (the gearbox the page starts everybody on), from `node dragrace/garage_balance.mjs`; they were the clutch gearbox's, which made the
// Hot Rod look 1 s SLOWER than the Muscle (13.5 s v 12.7 s) when it is 1 s quicker (11.72 s). The price follows the speed: the Muscle needs about $2,000 of parts (engine 2 and tyres 1, or weight 2 and engine 1) to match it
// 12-24 rebalanced so that EVERY level of every upgrade on both strip cars is worth at least 0.05 s of the quarter mile over the level before it (dragrace/garage_gain.test.mjs holds it):
// before, the Muscle's tyres gave 0.03 s in all, its turbo's second level was slower than the first, the Hot Rod's turbo did nothing and its last weight level nothing.
// Tyres also lighten the wheels (a rotating mass, 1.5 % a level), the last two weight levels also cut the air drag (flat floor, smooth panels), the turbo is a torque on top of the engine's
const TORQUE = [1, 1.1, 1.2, 1.32], GRIP = [1, 1.12, 1.25, 1.4], MASS = [1, 0.94, 0.88, 0.82], TYREMASS = [1, 0.985, 0.97, 0.955], DRAGK = [1, 1, 0.95, 0.8], TURBOK = [1, 1.07, 1.14];
// 12-25 (lobby: the first part a child buys must be felt against the same rival): the Muscle is all-wheel drive and already holds the road, so grip alone is worth 0.10 s of its quarter (about one car length at the line).
// Its tyres lighten the wheels more (rotating mass, counted as mass): the first level is worth 0.21 s (2 car lengths), then 0.075 and 0.067. The other cars keep the shared table
const TYREMASS_BY_CAR = { tripo_muscle: [1, 0.96, 0.945, 0.93] };
export const NITROUS = { seconds: [0, 2.5, 4], torque: 1.45 };

// 12-25 the prices after the first part (the grader: tyres 2 at $1,500 was about 6 races): after the first buy something useful is affordable every 1-2 races through race 10, every 2-3 after
// (a newcomer who wins half; dragrace/economy_table.mjs prints it race by race, dragrace.test.mjs holds the gaps). Levels 2 and 3 got cheaper, level 1 and the effects did not change;
// a save holds levels and cash, never prices, so an old save keeps everything it owns
// what a run pays
// 12-24 the curve (the grader: 8-9 wins before a first purchase): a first part after race 1 (a win or a close loss), a second by race 3, every level-1 part by about race 8, the Hot Rod by about race 12; a loss pays
// about 40 % of a win. dragrace/economy_sim.mjs prints the race number of each purchase for a careful and a weak newcomer
export const PAY = { finish: 250, win: 300, perfectShift: 30, reaction: [[0.2, 150], [0.35, 90], [0.6, 40]], streakStep: 0.1, streakMax: 0.5 };

export const emptyUpg = () => ({ tyres: 0, weight: 0, engine: 0, turbo: 0, nitrous: 0 });
export const newSave = () => ({ v: 1, cash: 0, car: FREE_CAR, owned: { [FREE_CAR]: emptyUpg() }, streak: 0, races: 0, wins: 0, earned: 0, size: 'M', fresh: [] });   // fresh: parts bought and not yet raced with: [{ car, k, level }]

/** a save read back from storage (a string or null): a damaged or foreign one is a new save, never a thrown error */
export function loadSave(text) {
  try {
    const s = JSON.parse(text);
    if (!s || s.v !== 1 || typeof s.cash !== 'number' || !s.owned || typeof s.owned !== 'object') return newSave();
    const out = newSave();
    out.cash = Math.max(0, Math.floor(s.cash)); out.streak = Math.max(0, s.streak | 0); out.races = Math.max(0, s.races | 0); out.wins = Math.max(0, s.wins | 0);
    out.earned = Math.max(0, Math.floor(s.earned || 0)); out.size = ['S', 'M', 'L'].includes(s.size) ? s.size : 'M';
    for (const c of CARS) {
      const u = s.owned[c.key];
      if (!u) continue;
      const e = emptyUpg();
      for (const k of UPGRADE_KEYS) e[k] = Math.max(0, Math.min(UPGRADES[k].prices.length, u[k] | 0));
      out.owned[c.key] = e;
    }
    out.car = out.owned[s.car] ? s.car : FREE_CAR;
    if (Array.isArray(s.fresh)) out.fresh = s.fresh.filter((f) => f && out.owned[f.car] && UPGRADES[f.k] && f.level >= 1 && f.level <= out.owned[f.car][f.k]).map((f) => ({ car: f.car, k: f.k, level: f.level | 0 })).slice(-8);
    return out;
  } catch (e) { return newSave(); }
}

/** the cash one finished run pays: r = { finished, foul, auto, test, won, reaction_s, perfects }; the streak is the wins in a row before it.
 *  Returns { total, parts: [[label, dollars]], streak (after) }. A red light, a stall, an AUTO run and a test drive pay nothing */
export function payout(r, streak) {
  if (!r.finished || r.foul || r.auto || r.test) return { total: 0, parts: [], streak: r.test || r.auto ? streak : 0 };
  const parts = [['Finished the quarter', PAY.finish]];
  if (r.won) parts.push(['Beat the rival', PAY.win]);
  if (typeof r.reaction_s === 'number' && r.reaction_s >= 0) {
    const t = PAY.reaction.find(([lim]) => r.reaction_s <= lim);
    if (t) parts.push(['Reaction ' + r.reaction_s.toFixed(3) + ' s', t[1]]);
  }
  if (r.perfects > 0) parts.push([r.perfects + ' perfect shift' + (r.perfects > 1 ? 's' : ''), r.perfects * PAY.perfectShift]);
  const base = parts.reduce((a, p) => a + p[1], 0);
  const after = r.won ? streak + 1 : 0;
  const mult = r.won && streak > 0 ? Math.min(PAY.streakMax, PAY.streakStep * streak) : 0;   // a streak pays from the win after the first
  if (mult > 0) parts.push(['Win streak x' + streak, Math.round(base * mult)]);
  return { total: parts.reduce((a, p) => a + p[1], 0), parts, streak: after };
}

export const levelOf = (save, car, k) => (save.owned[car] ? save.owned[car][k] : 0);
export const priceOfNext = (save, car, k) => { const u = UPGRADES[k], l = levelOf(save, car, k); return l >= u.prices.length ? null : u.prices[l]; };

/** can this be bought now, and if not why not: { ok, why } */
export function canBuyCar(save, key) {
  const c = CARS.find((x) => x.key === key);
  if (!c) return { ok: false, why: 'unknown car' };
  if (save.owned[key]) return { ok: false, why: 'owned' };
  if (save.cash < c.price) return { ok: false, why: 'need $' + (c.price - save.cash).toLocaleString('en-US') + ' more' };
  return { ok: true, why: '' };
}
export function buyCar(save, key) {
  const t = canBuyCar(save, key);
  if (!t.ok) throw new Error('garage: cannot buy ' + key + ': ' + t.why);
  save.cash -= CARS.find((x) => x.key === key).price; save.owned[key] = emptyUpg(); save.car = key; return save;
}
export function canBuyUpgrade(save, car, k) {
  if (!save.owned[car]) return { ok: false, why: 'not your car' };
  const u = UPGRADES[k]; if (!u) return { ok: false, why: 'unknown upgrade' };
  const p = priceOfNext(save, car, k);
  if (p === null) return { ok: false, why: 'maxed' };
  if (u.needs) for (const n of Object.keys(u.needs)) if (levelOf(save, car, n) < u.needs[n]) return { ok: false, why: 'needs ' + UPGRADES[n].name + ' ' + u.needs[n] };
  if (save.cash < p) return { ok: false, why: 'need $' + (p - save.cash).toLocaleString('en-US') + ' more' };
  return { ok: true, why: '' };
}
export function buyUpgrade(save, car, k) {
  const t = canBuyUpgrade(save, car, k);
  if (!t.ok) throw new Error('garage: cannot buy ' + k + ': ' + t.why);
  save.cash -= priceOfNext(save, car, k); save.owned[car][k]++; (save.fresh = save.fresh || []).push({ car, k, level: save.owned[car][k] }); save.fresh = save.fresh.slice(-8); return save;
}
export function applyPay(save, pay, won) {
  save.cash += pay.total; save.earned += pay.total; save.races++; if (won) save.wins++; save.streak = pay.streak; return save;
}

/** the car file (a copy; the page's cached one is never changed) with the upgrades in the sim: torque, the curve's top end, grip, mass */
export function applyUpgrades(carJson, upg, key) {   // key: the car's key (a car may have its own tyre table)
  const c = structuredClone(carJson);
  if (!upg) return c;
  c.engine.max_torque.value *= TORQUE[upg.engine || 0] * TURBOK[upg.turbo || 0];
  for (const w of c.wheels) w.setup.friction_force_multiplier.value *= GRIP[upg.tyres || 0];   // the paddle tyre; the clutch tyre's own peak reads upgrades.grip (chaos_vehicle.js gripScale)
  c.upgrades = { grip: GRIP[upg.tyres || 0] };
  c.movement.mass.value *= MASS[upg.weight || 0] * (TYREMASS_BY_CAR[key] || TYREMASS)[upg.tyres || 0];
  c.movement.drag_coefficient.value *= DRAGK[upg.weight || 0];
  return c;
}
export const nitrousOf = (upg) => ({ level: (upg && upg.nitrous) || 0, seconds: NITROUS.seconds[(upg && upg.nitrous) || 0], torque: NITROUS.torque });
export const isStock = (upg) => !upg || UPGRADE_KEYS.every((k) => !upg[k]);

/** the first race after a buy says what the part did (12-25, the grader: the buy must be felt). From the parts bought and not yet raced with, on this car:
 *  [{ k, level, text, dq }] - dq is the quarter-mile seconds that level is worth (negative = quicker), from `gainOf(car, k, level)` = the sim's own figure (garage_gain.js, held to the sim by garage_gain.test.mjs);
 *  the nitrous has no such figure (a button, not a constant gain), so its line says what it is, not a time. Nothing is invented: a part with no figure and no fact gives no line */
export function freshLines(save, car, gainOf) {
  const out = [];
  for (const f of save.fresh || []) {
    if (f.car !== car) continue;
    const u = UPGRADES[f.k], name = u.name.toLowerCase(), g = gainOf(f.car, f.k, f.level), lead = f.level === 1 ? 'New ' + name : u.name + ' level ' + f.level;
    if (g && g[1] <= -0.005) out.push({ k: f.k, level: f.level, dq: g[1], text: lead + ': ' + (-g[1]).toFixed(2) + (f.level === 1 ? ' s faster over the quarter' : ' s faster than level ' + (f.level - 1)) });
    else if (f.k === 'nitrous') out.push({ k: f.k, level: f.level, dq: null, text: lead + ': a ' + NITROUS.seconds[f.level] + ' s shot once a run (X or the NOS button)' });
  }
  return out;
}
/** after the slip said it: those parts are raced with */
export function clearFresh(save, car) { save.fresh = (save.fresh || []).filter((f) => f.car !== car); return save; }
