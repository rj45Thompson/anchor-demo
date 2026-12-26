// The guide layer of the solo game (opts.guide): what is coming and what beats it, and the small choice between two real upgrades after every second wave.
// Pure data and functions; sim.js calls into it. Off by default, so co-op, versus and the old numbers are untouched.
import { RING, EL_NAME } from './elements.js';
import { TYPES, BOSSES, TWISTS } from './threat.js';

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

// What a creep that gets through costs in the guided game, and it is spent (it does not run the road again): a small one 1 life, a sturdy one 2,
// an elite 5, a boss 12, an element guardian 3. A beginner who forgets to build loses a few lives per wave, not the game.
const STURDY = new Set(['brute', 'warden', 'medic', 'splitter']);
export function leakCost(c) {
  let cost = c.kind === 'guardian' ? 3 : c.kind === 'boss' || c.rank === 'boss' ? 12 : c.rank === 'elite' ? 5 : STURDY.has(c.type) ? 2 : 1;
  if (c.ability === 'bulky') cost *= 2;
  return Math.min(15, cost);
}
// One free square near the path where a tower would have stopped what just got through: the one that covers most of the last stretch of the road,
// not touching a tower already there. canPlace(g, cx, cy) is the rules' own check (falsy = free).
export function hintSpot(g, canPlace) {
  const b = g.board; if (b.kind !== 'classic') return null;
  const pts = []; let acc = 0; const total = b.legs.reduce((a, l) => a + l.len, 0);
  for (const l of b.legs) { for (let d = 0; d < l.len; d += 40) { if (acc + d >= total * 0.5) { const k = d / l.len; pts.push([l.ax + (l.bx - l.ax) * k, l.ay + (l.by - l.ay) * k]); } } acc += l.len; }
  let best = null, bn = -1;
  for (let cx = 0; cx < b.cols; cx++) for (let cy = 0; cy < b.rows; cy++) {
    if (canPlace(g, cx, cy)) continue;
    const x = (cx + 0.5) * b.tile, y = (cy + 0.5) * b.tile;
    if (g.towers.some((t) => Math.abs(t.x - x) < b.tile * 1.5 && Math.abs(t.y - y) < b.tile * 1.5)) continue;
    let n = 0; for (const [px, py] of pts) if ((px - x) ** 2 + (py - y) ** 2 < 480 * 480) n++;
    if (n > bn) { bn = n; best = { cx, cy }; }
  }
  return best;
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
// the element that does triple to an armour: the one before it in the ring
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
  // A wave with flyers needs a tower that hits them: Drum Cannons cannot, so the advice names BOTH ("Drum Cannons for the Zippits, Watchtowers for the flying Puffs").
  const flyer = kinds.find((k) => (k.boss ? BOSSES.find((b) => b.id === k.id).fly : TYPES[k.id].fly) && (!lead || k.id !== lead.id));
  const both = !!(flyer && tower === 'Drum Cannon' && lead);
  const towers = both ? ['Drum Cannon', 'Watchtower'] : [tower];
  const plural = (nm) => nm.replace(/^Elite /, '') + 's';
  const el = beatenBy(info.armor);
  const twist = plan && plan.twist ? TWISTS.find((t) => t.id === plan.twist) : null;
  return {
    n, rank: plan ? plan.rank : 'boss', armor: info.armor, kinds, tower, towers, why, beat: el,
    twist: twist ? { id: twist.id, name: twist.name, text: twist.text, pic: twist.pic } : null,
    thief: plan && plan.thief ? { name: 'Gold thief', text: 'Catch him: +40 gold', pic: 'thief' } : null,
    text: (twist ? twist.name + ': ' : '') + kinds.slice(0, 3).map((k) => `${k.name} x${k.count}`).join(', '),
    tip: (both ? `Drum Cannons for the ${plural(lead.name)}, Watchtowers for the flying ${plural(flyer.name)}.` : `Use ${tower}s (${why}).`) + (el ? ` Right element: ${EL_NAME[el]} towers do triple damage to ${EL_NAME[info.armor]} armour. Wrong one: half.` : '') + (tower === 'Drum Cannon' && !both ? " Drum Cannons are great against swarms and brutes. They can't hit flyers." : ''),
  };
}
