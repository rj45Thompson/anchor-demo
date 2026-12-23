// garage.js - the drag race's garage: cash, cars, upgrades. Pure (no DOM, no three): node (dragrace/dragrace.test.mjs) and the page run the
// same rules. The page (garage_ui.js, houseofcars/app.js) holds the save in localStorage and shows the prices; nothing here is paid
// with real money. Every number is AUTHORED (balance, not a measurement), each said:
//  - the first car (the Ghost) is free; the others are the strip's own sim cars (houseofcars/data/sim_cars), dearer the quicker they are
//    (their stock quarter miles, MEASURED with dragrace/garage_balance.mjs: Ghost 13.82 s, Wraith 13.53, Porsche 12.69, Bentley 12.73,
//    i8 12.07, E 63 S 11.72)
//  - a clean run pays about $400-700: the cheapest upgrade (tyres 1, $1,000) is 3 races away, the dearest car ($22,000) needs about
//    forty good runs plus whatever is spent on upgrades
//  - upgrades belong to the car they were bought for; they change the sim (applyUpgrades: torque, the curve's top end, grip, mass) or
//    the run (nitrous, a button that adds torque for a few seconds, once a run)

export const SAVE_KEY = 'dragrace.garage.v1';
export const FREE_CAR = 'rolls_royce_ghost_2014';

export const CARS = [
  { key: 'rolls_royce_ghost_2014', short: 'Valmont Sovereign', price: 0, z100: 6.33, et: 13.82, blurb: 'The first car: heavy, smooth, forgiving.' },
  { key: 'rolls_royce_wraith_2017', short: 'Valmont Tempest', price: 3500, z100: 6.17, et: 13.53, blurb: 'The Sovereign\'s coupe cousin, a little lighter.' },
  { key: 'bentley_flying_spur_2018', short: 'Norden Fleetwind', price: 7500, z100: 4.39, et: 12.73, blurb: 'Twin-turbo V8 and all-wheel grip.' },
  { key: 'porsche_911_c4_2012', short: 'Kessel R4', price: 8000, z100: 4.47, et: 12.69, blurb: 'Rear-engine bite off the line.' },
  { key: 'bmw_i8_2016', short: 'Aurion Volt GT', price: 14000, z100: 4.32, et: 12.07, blurb: 'Hybrid, all-wheel drive, quick to 100.' },
  { key: 'mercedes_amg_e63s_2021', short: 'Stellan Apex S', price: 22000, z100: 4.11, et: 11.72, blurb: 'The quickest on the strip.' },
  { key: 'tripo_hotrod', short: 'Hot Rod', price: 5000, z100: 6.17, et: 13.53, skin: true, blurb: 'Open-wheel noise on a Tempest\'s sim: cheap, loud, a bit light.' },
  { key: 'tripo_muscle', short: 'Muscle', price: 9500, z100: 4.39, et: 12.73, skin: true, blurb: 'Big engine, all-wheel grip, Fleetwind sim.' },
  { key: 'tripo_import', short: 'Tuner Import', price: 11000, z100: 4.47, et: 12.69, skin: true, blurb: 'Rear-engine bite, R4 sim, tuner paint.' },
  { key: 'tripo_supercar', short: 'Supercar', price: 30000, z100: 4.11, et: 11.72, skin: true, blurb: 'The quickest thing on the strip (Apex S sim).' },
];

CARS.sort((a, b) => a.price - b.price);   // the picker shows them cheapest first

// level prices, level 1 first; the shape of the effect of each level (applyUpgrades, nitrousOf)
export const UPGRADES = {
  tyres: { name: 'Tyres', prices: [1000, 2200, 4000], what: ['+12 % grip', '+25 % grip', '+40 % grip'], note: 'Launch without the wheelspin' },
  weight: { name: 'Weight', prices: [1200, 2600, 4800], what: ['6 % lighter', '12 % lighter', '18 % lighter'], note: 'Stripped seats, thinner glass' },
  engine: { name: 'Engine', prices: [1800, 3800, 6500], what: ['+10 % torque', '+20 % torque', '+32 % torque'], note: 'Tune, intake, exhaust' },
  turbo: { name: 'Turbo', prices: [3000, 6500], what: ['more top-end pull', 'much more top-end pull'], note: 'Needs Engine 1', needs: { engine: 1 } },
  nitrous: { name: 'Nitrous', prices: [2000, 4500], what: ['a 2.5 s shot a run', 'a 4 s shot a run'], note: 'Once a run: X or the NOS button' },
};
export const UPGRADE_KEYS = Object.keys(UPGRADES);
const TORQUE = [1, 1.1, 1.2, 1.32], GRIP = [1, 1.12, 1.25, 1.4], MASS = [1, 0.94, 0.88, 0.82], BOOST = [0, 0.2, 0.4];
export const NITROUS = { seconds: [0, 2.5, 4], torque: 1.45 };

// what a run pays
export const PAY = { finish: 120, win: 220, perfectShift: 35, reaction: [[0.2, 150], [0.35, 90], [0.6, 40]], streakStep: 0.1, streakMax: 0.5 };

export const emptyUpg = () => ({ tyres: 0, weight: 0, engine: 0, turbo: 0, nitrous: 0 });
export const newSave = () => ({ v: 1, cash: 0, car: FREE_CAR, owned: { [FREE_CAR]: emptyUpg() }, streak: 0, races: 0, wins: 0, earned: 0, size: 'M' });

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
  save.cash -= priceOfNext(save, car, k); save.owned[car][k]++; return save;
}
export function applyPay(save, pay, won) {
  save.cash += pay.total; save.earned += pay.total; save.races++; if (won) save.wins++; save.streak = pay.streak; return save;
}

/** the car file (a copy; the page's cached one is never changed) with the upgrades in the sim: torque, the curve's top end, grip, mass */
export function applyUpgrades(carJson, upg) {
  const c = structuredClone(carJson);
  if (!upg) return c;
  c.engine.max_torque.value *= TORQUE[upg.engine || 0];
  const boost = BOOST[upg.turbo || 0];
  if (boost > 0) {   // the turbo pulls harder the higher the revs: the curve's keys weighted from nothing at idle to the full boost at 6000 rpm
    const m = /Keys=\(([\s\S]*)\)\)/.exec(c.engine.torque_curve.t3d);
    if (!m) throw new Error('garage: the torque curve has no keys');
    const lo = c.engine.torque_curve.range[0], hi = Math.min(6000, c.engine.max_rpm.value * 6 / 7);
    c.engine.torque_curve.t3d = c.engine.torque_curve.t3d.replace(/\(Time=([\d.]+),Value=([\d.]+)\)/g, (all, t, v) => {
      const w = Math.max(0, Math.min(1, (+t - lo) / (hi - lo)));
      return '(Time=' + t + ',Value=' + (+v * (1 + boost * w)).toFixed(6) + ')';
    });
  }
  for (const w of c.wheels) w.setup.friction_force_multiplier.value *= GRIP[upg.tyres || 0];   // the paddle tyre; the clutch tyre's own peak reads upgrades.grip (chaos_vehicle.js gripScale)
  c.upgrades = { grip: GRIP[upg.tyres || 0] };
  c.movement.mass.value *= MASS[upg.weight || 0];
  return c;
}
export const nitrousOf = (upg) => ({ level: (upg && upg.nitrous) || 0, seconds: NITROUS.seconds[(upg && upg.nitrous) || 0], torque: NITROUS.torque });
export const isStock = (upg) => !upg || UPGRADE_KEYS.every((k) => !upg[k]);
