// The guide layer of the solo game (opts.guide): what is coming and what beats it, and the small choice between two real upgrades after every second wave.
// Pure data and functions; sim.js calls into it. Off by default, so co-op, versus and the old numbers are untouched.
import { RING, EL_NAME } from './elements.js';
import { TYPES, BOSSES } from './threat.js';

// pic: the picture on its card, a model that already is in the repo (assets/models/icons/ from the party and brawler games; arrow and barrel are ogtd's own), drawn by View.icon().
// Real upgrades: every one changes a number in the rules (see sim.js: towerDamageMult, intervalOf, rangeOf, kill, priceOf, creepSpeed, takePerk).
export const PERKS = [
  { id: 'dmg',   name: 'Sharper Points', pic: 'arrow', text: 'Every tower hits 12% harder',        max: 4, per: 0.12 },
  { id: 'speed', name: 'Quick Hands',    pic: 'fist',  text: 'Every tower shoots 10% faster',      max: 4, per: 0.10 },
  { id: 'range', name: 'Long Reach',     pic: 'magnet', text: 'Every tower reaches 8% further',     max: 3, per: 0.08 },
  { id: 'gold',  name: 'Lucky Coins',    pic: 'coins', text: 'Enemies drop 15% more gold',         max: 3, per: 0.15 },
  { id: 'cheap', name: 'Bargain Bin',    pic: 'barrel', text: 'New towers cost 8% less',            max: 3, per: 0.08 },
  { id: 'slow',  name: 'Muddy Road',     pic: 'boots', text: 'Enemies walk 6% slower',             max: 3, per: 0.06 },
  { id: 'life',  name: 'Mended Gate',    pic: 'heart', text: 'The castle gets 3 lives back',       max: 9, per: 3 },
];
export const newPerks = () => Object.fromEntries(PERKS.map((p) => [p.id, 0]));
// the factor a perk gives, 1 when the game has no guide layer
export const perkMul = (g, id, sign = 1) => (g.perks ? 1 + sign * g.perks[id] * PERKS.find((p) => p.id === id).per : 1);

// Which two perks are offered: two different ones that are not used up, picked with the game's own generator so a replay sees the same offer.
export function offerPerks(g, rand) {
  const pool = PERKS.filter((p) => g.perks[p.id] < p.max && !(p.id === 'life' && g.lives >= g.startLives));
  const a = pool.splice(Math.floor(rand(g) * pool.length), 1)[0], b = pool.splice(Math.floor(rand(g) * pool.length), 1)[0];
  return [a, b].filter(Boolean).map((p) => p.id);
}

// Which tower deals with a kind, in words a newcomer knows.
const COUNTER = {
  grunt:    ['Watchtower', 'plain walkers: anything works'],
  runner:   ['Drum Cannon', 'a fast swarm: splash catches it'],
  brute:    ['Drum Cannon', 'armoured: weak hits bounce, big hits count'],
  flyer:    ['Watchtower', 'flies over: arrows, not cannon splash'],
  medic:    ['Watchtower', 'mends the others: shoot it first'],
  splitter: ['Drum Cannon', 'bursts into minis: splash cleans them'],
  burrower: ['Watchtower', 'dives under the road: keep shooting when it pops up'],
  warden:   ['Drum Cannon', 'a ward soaks small hits: big hits break it'],
};
// the element that does double to an armour: the one before it in the ring
export const beatenBy = (armor) => { const i = RING.indexOf(armor); return i < 0 ? null : RING[(i + 5) % 6]; };

// What wave n brings, counted from the plan that will really be played. plan = planWave(...), info = waveInfo(...).
export function advise(info, plan, n) {
  const seen = new Map();
  if (plan) for (const q of plan.queue) { const k = (q.rank === 'elite' ? 'elite:' : '') + q.type; seen.set(k, (seen.get(k) || 0) + 1); }
  else seen.set('boss', 30);
  const kinds = [];
  for (const [k, count] of seen) {
    const id = k.replace('elite:', ''), boss = BOSSES.find((b) => b.id === id), t = TYPES[id];
    if (k === 'mini' || (!t && !boss)) continue;
    kinds.push({ id, count, elite: k.startsWith('elite:'), boss: !!boss, name: boss ? boss.name : (k.startsWith('elite:') ? 'Elite ' : '') + t.name });
  }
  kinds.sort((a, b) => (b.boss - a.boss) || (b.elite - a.elite) || b.count - a.count);
  const lead = kinds.find((k) => !k.boss || kinds.length === 1) || kinds[0];
  const [tower, why] = (lead && COUNTER[lead.id]) || (lead && lead.boss ? ['Upgraded towers', 'a boss: everything you have'] : ['Watchtower', '']);
  const el = beatenBy(info.armor);
  return {
    n, rank: plan ? plan.rank : 'boss', armor: info.armor, kinds, tower, why, beat: el,
    text: kinds.slice(0, 3).map((k) => `${k.name} x${k.count}`).join(', '),
    tip: `Use ${tower}s (${why}).` + (el ? ` ${EL_NAME[el]} towers hit ${EL_NAME[info.armor]} armour double.` : ''),
  };
}
