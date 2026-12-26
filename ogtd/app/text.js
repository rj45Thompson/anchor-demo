// Every name and description the player reads. All names are ours.
import { EL_NAME, multiplier } from '../rules/elements.js';
// The element rule in words, made FROM the numbers in the rules (so the help can never state a number the mode does not use). guided = the guided solo game.
const WORD = (m) => (m === 3 ? 'triple' : m === 2 ? 'double' : m === 0.5 ? 'half' : Math.abs(m - 1 / 3) < 1e-9 ? 'a third' : m === 1 ? 'full' : String(m));
export function elementRuleWords(guided) { return { match: WORD(multiplier('fire', 'nature', guided)), weak: WORD(multiplier('fire', 'water', guided)), other: WORD(multiplier('fire', 'earth', guided)) }; }
export function elementHelp(guided) {
  const w = elementRuleWords(guided);
  return guided ? `Right element: <b>${w.match}</b> damage. Wrong one: <b>${w.other}</b>. Weak here: <b>${w.weak}</b> (the element just before it in the chain).` : `Each element does <b>${w.match}</b> damage to the next and <b>${w.weak}</b> to the one before:`;
}
export { EL_NAME };
export const EL_COLOR = { composite: '#d9d2c0', fire: '#ff6a2b', water: '#35a7ff', nature: '#5fd14a', earth: '#c89045', light: '#ffe45e', dark: '#b06cff' };
export const EL_MARK = { composite: '○', fire: '▲', water: '●', nature: '♣︎', earth: '■', light: '✦', dark: '◆' };
const E = { FIRE: 'fire', WATER: 'water', NATURE: 'nature', EARTH: 'earth', LIGHT: 'light', DARK: 'dark' };
const SINGLE = {
  FIRE: ['Brazier', 'Forge', 'Furnace Keep', 'Little Volcano'],
  WATER: ['Rain Barrel', 'Fountain', 'Water Wheel', 'Whale Keep'],
  NATURE: ['Sapling Hut', 'Treehouse', 'Great Oak', 'Flowering Giant'],
  EARTH: ['Boulder Sling', 'Stone Fist', 'Quarry Tower', 'Sleeping Mountain'],
  LIGHT: ['Lantern Post', 'Lighthouse', 'Sun Mirror', 'Star Spire'],
  DARK: ['Owl Perch', 'Raven Tower', 'Moon Dial', 'Eclipse Keep'],
};
const FAM = {
  'FIRE+WATER': 'Steam Kettle', 'FIRE+NATURE': 'Pepper Plant', 'FIRE+EARTH': 'Anvil and Bellows', 'FIRE+LIGHT': 'Spark Rod', 'FIRE+DARK': 'Candle Hat',
  'WATER+NATURE': 'Vine Spring', 'WATER+EARTH': 'Geyser Rock', 'WATER+LIGHT': 'Icicle Lamp', 'WATER+DARK': 'Cauldron',
  'NATURE+EARTH': 'Mossback', 'NATURE+LIGHT': 'Heart Blossom', 'NATURE+DARK': 'Toadstool Ring',
  'EARTH+LIGHT': 'Crystal Cairn', 'EARTH+DARK': 'Powder Keg', 'LIGHT+DARK': 'Two-Faced Mirror',
  'FIRE+WATER+NATURE': 'Reed Ballista', 'FIRE+WATER+EARTH': 'Mill Gun', 'FIRE+WATER+LIGHT': 'Weathercock', 'FIRE+WATER+DARK': 'Alembic',
  'FIRE+NATURE+EARTH': 'Stump Driver', 'FIRE+NATURE+LIGHT': 'Cracker Bush', 'FIRE+NATURE+DARK': 'Scarecrow',
  'FIRE+EARTH+LIGHT': 'Coin Press', 'FIRE+EARTH+DARK': 'Pitch Sprayer', 'FIRE+LIGHT+DARK': 'Bell of Runes',
  'WATER+NATURE+EARTH': 'Dandelion Clock', 'WATER+NATURE+LIGHT': 'Shell Horn', 'WATER+NATURE+DARK': 'Bog Pump',
  'WATER+EARTH+LIGHT': 'Snow Globe', 'WATER+EARTH+DARK': 'Mud Catapult', 'WATER+LIGHT+DARK': 'Grumble Cloud',
  'NATURE+EARTH+LIGHT': 'Beehive', 'NATURE+EARTH+DARK': 'Bramble Claw', 'NATURE+LIGHT+DARK': 'Comet Sling',
  'EARTH+LIGHT+DARK': 'Stargazer', PRISM: 'Carousel of Six',
};
const ROMAN = { 1: ' I', 2: ' II', 3: ' III' };
export function towerName(def) {
  if (def.fam === 'ARCHER') return def.id === 'ARCHER' ? 'Watchtower' : EL_NAME[def.el] + ' Watchtower';
  if (def.fam === 'CANNON') return def.id === 'CANNON' ? 'Drum Cannon' : EL_NAME[def.el] + ' Drum Cannon';
  if (SINGLE[def.fam]) return SINGLE[def.fam][def.tier - 1];
  if (def.fam === 'PRISM') return FAM.PRISM;
  return FAM[def.fam] + ROMAN[def.tier];
}
export function recipe(def) {
  return Object.entries(def.req).map(([e, l]) => `${EL_MARK[e]} ${EL_NAME[e]} ${l}`).join('  ') + (def.essence ? '  + 1 essence' : '');
}
const t3 = (def, a) => a[def.tier - 1];
const n = (x) => x.toLocaleString('en-US');
const SPECIAL = {
  ARCHER: () => 'Fast shots at one enemy.',
  CANNON: () => "Shells that splash: full damage close in, half further out. Can't hit flyers.",
  FIRE: () => 'Splash that grows with every hit on the same enemy.',
  WATER: () => 'Splash, then one bounce to a nearby enemy for 25%.',
  NATURE: () => '+15% damage for each other enemy standing near the target.',
  EARTH: () => 'Splash, then an aftershock in the same spot for 50%.',
  LIGHT: (d) => `Long range. +${n(t3(d, [5, 35, 250, 2500]))} damage with every hit on the same enemy.`,
  DARK: () => 'Damage left over from a kill jumps to another enemy.',
  PRISM: () => 'Six shots at once, one of each element.',
  'FIRE+EARTH': (d) => `Support: also gives a nearby tower +${t3(d, [15, 30, 100])}% damage for 60 s.`,
  'NATURE+DARK': () => 'Finisher: hits far harder the less health the target has.',
  'FIRE+LIGHT': (d) => `Chain lightning, ${n(t3(d, [240, 1200, 6000]))} damage, up to 7 jumps, +20% each jump.`,
  'FIRE+NATURE': (d) => `Sets a stacking burn: ${n(t3(d, [60, 300, 1500]))} a second around the target for 5 s.`,
  'EARTH+DARK': (d) => `A bomb that bursts into 4 blasts of ${n(t3(d, [50, 250, 1250]))}. Can shell a spot.`,
  'WATER+EARTH': (d) => `A kill sets off a geyser for ${n(t3(d, [700, 3500, 17500]))}.`,
  'WATER+LIGHT': (d) => `Splash, and freezes the target for ${t3(d, [0.15, 0.25, 0.4])} s.`,
  'NATURE+LIGHT': (d) => `Gives back 1 life every ${t3(d, [8, 6, 2])} kills. +50% damage while you are hurt.`,
  'FIRE+DARK': () => 'Starts with huge range and loses some with each shot. Rests to get it back.',
  'NATURE+EARTH': () => 'Heavy splash. Keeps shooting the same big enemy.',
  'WATER+DARK': (d) => `Splash, plus stacking poison: ${n(t3(d, [80, 400, 2000]))} a second for 10 s.`,
  'EARTH+LIGHT': () => 'Splash. +15% damage per hit on the same enemy, up to 11 times.',
  'LIGHT+DARK': (d) => `Support: also makes a working copy of a nearby tower for ${t3(d, [10, 20, 75])} s.`,
  'FIRE+WATER': (d) => `Pulses around itself: ${n(t3(d, [60, 300, 1500]))} plus ${n(t3(d, [30, 150, 750]))} per enemy in range.`,
  'WATER+NATURE': (d) => `Support: also gives a nearby tower +${t3(d, [15, 30, 100])}% attack speed for 60 s.`,
  'NATURE+EARTH+LIGHT': (d) => `Curse: enemies take +${t3(d, [10, 23, 80])}% damage for 10 s, +${t3(d, [18, 42, 140])}% if nearly alone.`,
  'WATER+NATURE+EARTH': (d) => `Huge damage that fades while it keeps firing (down ${t3(d, [60, 40, 20])}% at most).`,
  'FIRE+WATER+DARK': (d) => `Acid around the target: ${n(t3(d, [100, 500, 1500]))} a second, and +${t3(d, [15, 36, 120])}% damage taken.`,
  'FIRE+EARTH+DARK': (d) => `Splash that marks enemies. A marked enemy explodes for ${n(t3(d, [180, 900, 2700]))} per mark.`,
  'WATER+NATURE+DARK': (d) => `Leaves a pool for 4 s: ${n(t3(d, [220, 1100, 3600]))} a second. Pools stack.`,
  'FIRE+EARTH+LIGHT': () => 'Money maker: its kills pay 35% more gold.',
  'WATER+LIGHT+DARK': (d) => `${t3(d, [15, 20, 25])}% chance of x5 damage. Every ${t3(d, [14, 13, 12])}th shot hits everything around.`,
  'FIRE+WATER+EARTH': () => 'Spins up: each shot comes faster, down to one every 0.18 s.',
  'FIRE+WATER+NATURE': (d) => `The further the shot flies, the harder it hits: ${n(t3(d, [3300, 16500, 50000]))} per 1,000 range.`,
  'FIRE+NATURE+DARK': (d) => `Jinx: cursed enemies keep taking ${t3(d, [6, 15, 45])}% of the health they have lost.`,
  'EARTH+LIGHT+DARK': () => 'One enormous beam, weaker when the target is in a crowd.',
  'WATER+EARTH+DARK': (d) => `Splash, and slows everything near it by ${t3(d, [12, 28, 52])}% for 5 s.`,
  'FIRE+NATURE+LIGHT': (d) => `Explodes around itself for ${n(t3(d, [300, 1500, 6000]))} and slows by ${t3(d, [12, 28, 52])}%.`,
  'NATURE+LIGHT+DARK': () => 'A shot whose blast grows the further it flies.',
  'WATER+EARTH+LIGHT': (d) => `Splash, and freezes off ${t3(d, [12, 27, 60])}% of the target's health for 10 s.`,
  'FIRE+NATURE+EARTH': (d) => `Every 5th hit slams everything in range for ${n(t3(d, [1800, 9000, 27000]))} plus ${t3(d, [1, 2.5, 4])}% of health.`,
  'NATURE+EARTH+DARK': (d) => `A line of brambles: ${t3(d, [12, 28, 52])}% slow and ${n(t3(d, [100, 500, 2500]))} a second. Can hold a spot.`,
  'FIRE+LIGHT+DARK': () => 'Every 9 s, for 3 s, its shots also hit everyone next to the target.',
  'WATER+NATURE+LIGHT': (d) => `Splash that tightens with each shot while damage rises by ${n(t3(d, [45, 225, 675]))}.`,
  'FIRE+WATER+LIGHT': (d) => `Calls a whirlwind every 5 s: ${n(t3(d, [600, 3000, 9000]))} a second and a ${t3(d, [12, 28, 52])}% slow. Can hold a spot.`,
};
export function specialText(def) { return SPECIAL[def.fam] ? SPECIAL[def.fam](def) : ''; }
export const ABILITY = {
  undead: ['Undead', 'gets back up once'], fast: ['Fast', 'sprints every few seconds'], regen: ['Regen', 'heals itself'],
  healer: ['Healers', 'heal their friends when they fall'], bulky: ['Bulky', 'half as many, twice as tough'], mechanical: ['Mechanical', 'shakes off effects and shields up'],
  timelapse: ['Time lapse', 'rewinds once when nearly dead'], vengeance: ['Vengeance', 'weakens towers that stand near its death'], boss: ['Bosses', 'every trick at once'],
  split: ['Split', ''], image: ['Image', ''],
};
export const MODE_NAME = { closest: 'Closest', farthest: 'Farthest', lowest: 'Lowest health', highest: 'Highest health', oldest: 'Oldest', newest: 'Newest' };
export function fmt(x) {
  x = Math.round(x);
  if (x < 1e4) return x.toLocaleString('en-US');
  for (const [v, s] of [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'k']]) if (x >= v) return (x / v >= 100 ? Math.round(x / v) : (x / v).toFixed(1).replace(/\.0$/, '')) + s;
  return String(x);
}
