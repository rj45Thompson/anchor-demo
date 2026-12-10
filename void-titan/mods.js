// BossRipperPro Community Game Builder - the MOD FORMAT: what a mod may change, the check that refuses anything else, and
// applyMod(S, mod), which hands a checked mod to the fight (sim.js reads S.mod).
//
// WHAT A MOD IS
// Plain JSON. It never carries code: every value is a number in a range, a name picked from a closed list (a hero, a boss,
// an attack, an ability) or a short piece of text that is only ever shown, never run. A mod builds on the game's own parts:
// a hero keeps its model and moves but can be renamed, made tougher or faster, and have any of its three abilities swapped
// for another hero's; a boss keeps its body but can get any attacks, HP, speed, a name and its own platforms; the minion
// waves and the world's rules (gravity, damage, timers, boss rush) are numbers.
//
// ONE SCHEMA, THREE READERS
// SCHEMA below is a JSON Schema (the subset validateMod understands). The same object is
//   1. what validateMod walks, here in the page, in the room server (server/worker.js) and in the mod relay,
//   2. what the mod relay sends Claude so it knows the exact shape to write (mods-relay/src/worker.js),
//   3. what MODS.md documents.
// So the format cannot drift between the three: there is only one.
//
// NOTHING IS REPAIRED
// validateMod either returns the mod (a fresh object, only the keys the schema names) or refuses it with every reason, each
// one a path and a sentence. It never clamps a number into range or drops an unknown key and carries on: a mod that asks for
// something the game cannot do is refused, and the person who wrote it is told why.
//
// Use case: MODS.md "a player makes a mod by chatting", steps 3-5, and "a player plays a shared mod".
import {ROSTER, BOSSES, BOSS_ATTACKS, LV_MAX, ARENA, MOB} from './sim.js';

export const MOD_FORMAT = 'bossripper-mod', MOD_VERSION = 1;

/* ---------------------------------------------------------------- the closed lists a mod picks from (all from sim.js) */
export const HERO_NAMES = ROSTER.map((r) => r.n);
export const BOSS_IDS = BOSSES.map((b) => b.id);
export const ATTACK_IDS = Object.keys(BOSS_ATTACKS).filter((k) => !BOSS_ATTACKS[k].sup);
export const SUPER_IDS = Object.keys(BOSS_ATTACKS).filter((k) => BOSS_ATTACKS[k].sup);
// an ability as a building block: "<hero>.<slot>", e.g. "Frost.1" is Frost Nova
export const ABILITY_IDS = ROSTER.flatMap((r) => [0, 1, 2].map((s) => r.n + '.' + s));

const num = (minimum, maximum, description) => ({type: 'number', minimum, maximum, description});
const int = (minimum, maximum, description) => ({type: 'integer', minimum, maximum, description});
const text = (maxLength, description, minLength = 0) => ({type: 'string', minLength, maxLength, pattern: '^[^<>{}`\\\\]*$', description});
const obj = (properties, required = [], description) => ({type: 'object', additionalProperties: false, required, properties, description});
const COLOR = {type: 'string', pattern: '^#[0-9a-fA-F]{6}$', description: 'a colour as #rrggbb'};

export const SCHEMA = obj({
  format: {const: MOD_FORMAT, description: 'always "' + MOD_FORMAT + '"'},
  version: {const: MOD_VERSION, description: 'always ' + MOD_VERSION},
  name: text(40, 'the mod\'s title, shown on the MODS screen', 1),
  description: text(280, 'one or two sentences: what is different when you play it'),
  author: text(40, 'who made it (a player name, never a real person\'s identity)'),
  rules: obj({
    gravity: num(0.2, 3, 'multiplier on gravity for heroes and minions; 1 is normal, 0.4 is floaty, 2 is heavy'),
    heroDamage: num(0.1, 5, 'multiplier on all damage heroes deal'),
    bossDamage: num(0.1, 5, 'multiplier on all damage bosses and minions deal'),
    bossHp: num(0.1, 10, 'multiplier on every boss\'s health'),
    bossSpeed: num(0.3, 3, 'multiplier on how fast every boss attacks'),
    heroHp: num(0.25, 5, 'multiplier on every hero\'s health'),
    heroSpeed: num(0.5, 2, 'multiplier on how fast heroes run'),
    cooldowns: num(0.25, 4, 'how fast ability cooldowns tick; 2 means abilities come back twice as fast'),
    manaRegen: num(0, 5, 'multiplier on mana regeneration'),
    gold: num(0, 10, 'multiplier on gold earned'),
    timeLimit: int(0, 1800, 'seconds to beat each boss; 0 means no limit. Running out of time loses the fight'),
    startLevel: int(1, LV_MAX, 'the level every hero starts at (1 to ' + LV_MAX + ')'),
    startGold: int(0, 5000, 'gold every hero starts with'),
    bossRush: {type: 'boolean', description: 'true: when a boss falls the next one rises at once, no boss select, heroes heal between; beat them all to win'},
    cpuAllies: int(0, 4, 'how many CPU heroes join a SOLO game of this mod'),
  }, [], 'the world\'s numbers; leave a field out to keep the normal value'),
  heroes: {type: 'array', maxItems: ROSTER.length, uniqueBy: 'hero', description: 'tuned heroes; each keeps its model and moves', items: obj({
    hero: {enum: HERO_NAMES, description: 'which hero this changes'},
    name: text(20, 'a new name for the hero', 1),
    tip: text(160, 'a new one-line tip for the hero'),
    hp: num(0.25, 5, 'multiplier on this hero\'s health'),
    damage: num(0.1, 5, 'multiplier on this hero\'s damage'),
    heal: num(0, 5, 'multiplier on this hero\'s healing'),
    speed: num(0.5, 2, 'multiplier on this hero\'s run speed'),
    abilities: {type: 'array', maxItems: 3, uniqueBy: 'slot', description: 'replace or retune ability slots 0, 1 and 2 (slot 2 is the super)', items: obj({
      slot: int(0, 2, 'which of the hero\'s three buttons'),
      from: {enum: ABILITY_IDS, description: 'the ability to put on that button, as "<Hero>.<slot>"; leave out to keep the hero\'s own'},
      name: text(24, 'a new name for the ability', 1),
      cd: num(0.5, 60, 'cooldown in seconds'),
    }, ['slot'])},
  }, ['hero'])},
  bosses: {type: 'array', maxItems: BOSSES.length, uniqueBy: 'boss', description: 'tuned bosses; each keeps its body', items: obj({
    boss: {enum: BOSS_IDS, description: 'which boss this changes'},
    name: text(32, 'a new name for the boss', 1),
    tip: text(160, 'a new one-line tip for the boss'),
    stars: int(1, 5, 'difficulty 1-5: how often it uses its signature attacks and how strong they get'),
    hp: num(0.1, 10, 'multiplier on this boss\'s health'),
    speed: num(0.3, 3, 'multiplier on how fast this boss attacks'),
    attacks: {type: 'array', minItems: 1, maxItems: 12, uniqueItems: true, items: {enum: ATTACK_IDS}, description: 'the attacks it picks from; any boss may use any attack'},
    supers: {type: 'array', maxItems: SUPER_IDS.length, uniqueItems: true, items: {enum: SUPER_IDS}, description: 'its super moves, used from phase 2; [] for none'},
    laser: COLOR,
    platforms: {type: 'array', maxItems: 6, description: 'its stage: soft platforms as [left x, right x, top y]; [] for a flat stage', items: {
      type: 'array', minItems: 3, maxItems: 3, prefixItems: [num(-ARENA, ARENA, 'left edge'), num(-ARENA, ARENA, 'right edge'), num(1, 5, 'height of the top')],
      check: 'platform'}},
  }, ['boss'])},
  minions: obj({
    count: num(0, 4, 'multiplier on how many minions each Brood wave brings; 0 means no minions'),
    grunt: obj({hp: int(1, 1000, 'health'), speed: num(0.5, 10, 'run speed'), damage: int(0, 100, 'damage per claw')}, [], 'the grunt that chases heroes'),
    shield: obj({hp: int(1, 1000, 'health'), speed: num(0.5, 10, 'run speed'), damage: int(0, 100, 'damage per hit'), guard: int(1, 10, 'light hits to break its guard')}, [], 'the shield-bearer that blocks heavies'),
  }, [], 'the minion waves the boss\'s Brood attack spits out'),
  text: obj({
    intro: text(80, 'the line under the boss\'s name when it rises'),
    win: text(120, 'shown when the team wins'),
    lose: text(120, 'shown when the team loses'),
  }, [], 'captions'),
}, ['format', 'version', 'name'], 'a BossRipperPro mod');

export const MAX_MOD_BYTES = 16000;

/* ---------------------------------------------------------------- validateMod: the mod, rebuilt from its schema, or every reason it is refused */
const kindOf = (v) => v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

function walk(v, s, path, errs) {
  const at = path || 'the mod';
  if ('const' in s) { if (v !== s.const) errs.push(at + ' must be ' + JSON.stringify(s.const)); return v; }
  if (s.enum) { if (!s.enum.includes(v)) errs.push(at + ' must be one of the game\'s names: ' + JSON.stringify(v) + ' is not (' + (s.enum.length > 12 ? s.enum.slice(0, 12).join(', ') + ', ... ' + s.enum.length + ' in all' : s.enum.join(', ')) + ')'); return v; }
  const k = kindOf(v);
  if (s.type === 'object') {
    if (k !== 'object') { errs.push(at + ' must be an object, not ' + k); return undefined; }
    const out = {};
    for (const key of Object.keys(v)) if (!own(s.properties, key)) errs.push(at + ' has a field the format does not know: "' + key + '"');
    for (const key of s.required) if (!own(v, key)) errs.push(at + ' is missing "' + key + '"');
    for (const key of Object.keys(s.properties)) if (own(v, key)) out[key] = walk(v[key], s.properties[key], path ? path + '.' + key : key, errs);
    return out;
  }
  if (s.type === 'array') {
    if (k !== 'array') { errs.push(at + ' must be a list, not ' + k); return undefined; }
    if (s.minItems != null && v.length < s.minItems) errs.push(at + ' needs at least ' + s.minItems + ' entries');
    if (s.maxItems != null && v.length > s.maxItems) { errs.push(at + ' has ' + v.length + ' entries; the most allowed is ' + s.maxItems); return undefined; }
    const out = s.prefixItems ? v.map((x, i) => s.prefixItems[i] ? walk(x, s.prefixItems[i], at + '[' + i + ']', errs) : x) : v.map((x, i) => walk(x, s.items, at + '[' + i + ']', errs));
    if (s.uniqueItems && new Set(v.map((x) => JSON.stringify(x))).size !== v.length) errs.push(at + ' lists the same thing twice');
    if (s.uniqueBy) { const seen = new Set(); for (const x of v) if (x && typeof x === 'object') { if (seen.has(x[s.uniqueBy])) errs.push(at + ' changes ' + s.uniqueBy + ' ' + JSON.stringify(x[s.uniqueBy]) + ' twice'); seen.add(x[s.uniqueBy]); } }
    if (s.check === 'platform' && out.length === 3 && out.every((x) => typeof x === 'number') && !(out[1] - out[0] >= 1.5)) errs.push(at + ' must be at least 1.5 wide (right x minus left x)');
    return out;
  }
  if (s.type === 'number' || s.type === 'integer') {
    if (k !== 'number' || !Number.isFinite(v)) { errs.push(at + ' must be a number, not ' + (k === 'number' ? String(v) : k)); return undefined; }
    if (s.type === 'integer' && !Number.isInteger(v)) errs.push(at + ' must be a whole number, not ' + v);
    if (v < s.minimum || v > s.maximum) errs.push(at + ' is ' + v + '; it must be from ' + s.minimum + ' to ' + s.maximum);
    return v;
  }
  if (s.type === 'boolean') { if (k !== 'boolean') errs.push(at + ' must be true or false, not ' + k); return v; }
  if (s.type === 'string') {
    if (k !== 'string') { errs.push(at + ' must be text, not ' + k); return undefined; }
    if (s.minLength && v.length < s.minLength) errs.push(at + ' must not be empty');
    if (s.maxLength != null && v.length > s.maxLength) errs.push(at + ' is ' + v.length + ' characters; the most allowed is ' + s.maxLength);
    if (s.pattern && !new RegExp(s.pattern).test(v)) errs.push(at + (s === COLOR ? ' must be a colour written #rrggbb, not ' + JSON.stringify(v) : ' contains a character a mod\'s text may not use (< > { } ` or a backslash)'));
    return v;
  }
  throw new Error('mods.js SCHEMA has a node validateMod cannot read at ' + at + ': ' + JSON.stringify(s).slice(0, 80));
}

/* Accepts a parsed object or JSON text. Returns {ok:true, mod} or {ok:false, errors:[sentence...]}. */
export function validateMod(input) {
  let v = input;
  if (typeof input === 'string') {
    if (input.length > MAX_MOD_BYTES) return {ok: false, errors: ['the mod is ' + input.length + ' characters; the most allowed is ' + MAX_MOD_BYTES]};
    try { v = JSON.parse(input); } catch (e) { return {ok: false, errors: ['the mod is not valid JSON: ' + e.message]}; }
  } else {
    let size;
    try { size = JSON.stringify(input).length; } catch (e) { return {ok: false, errors: ['the mod cannot be written as JSON: ' + e.message]}; }
    if (size > MAX_MOD_BYTES) return {ok: false, errors: ['the mod is ' + size + ' characters; the most allowed is ' + MAX_MOD_BYTES]};
  }
  const errs = [];
  const mod = walk(v, SCHEMA, '', errs);
  return errs.length ? {ok: false, errors: errs} : {ok: true, mod};
}

/* ---------------------------------------------------------------- summarizeMod: what the mod changes, in plain lines, for the chat and the MODS screen */
const times = (x) => x === 1 ? 'normal' : 'x' + x;
const RULE_LINE = {
  gravity: (v) => 'gravity ' + times(v), heroDamage: (v) => 'hero damage ' + times(v), bossDamage: (v) => 'boss damage ' + times(v),
  bossHp: (v) => 'boss health ' + times(v), bossSpeed: (v) => 'boss attack speed ' + times(v), heroHp: (v) => 'hero health ' + times(v),
  heroSpeed: (v) => 'hero run speed ' + times(v), cooldowns: (v) => 'cooldowns tick ' + times(v), manaRegen: (v) => 'mana regen ' + times(v),
  gold: (v) => 'gold ' + times(v), timeLimit: (v) => v ? v + ' s to beat each boss' : 'no time limit', startLevel: (v) => 'heroes start at level ' + v,
  startGold: (v) => 'heroes start with ' + v + ' gold', bossRush: (v) => v ? 'BOSS RUSH: the bosses come one after another' : 'boss select between fights',
  cpuAllies: (v) => v + ' CPU allies in solo',
};
/* what a player calls each attack: the signature attacks' own names (sim.js SIG n); the basic ones have none in sim.js, so these are
   the names the game's own banners use for them (fx 'w' in sim.js ATTACKS: BROOD, NOVA CANNON, BLACK HOLE) or what the attack does */
const BASIC_LABEL = {sweep: 'Laser Sweep', volley: 'Bolt Volley', shock: 'Hand Slam', starfall: 'Starfall', brood: 'Brood', nova: 'Nova Cannon', blackhole: 'Black Hole'};
export const attackLabel = (k) => BASIC_LABEL[k] || BOSS_ATTACKS[k].n;
export function abilityName(id) { const [h, s] = id.split('.'); const r = ROSTER.find((x) => x.n === h); return r ? r.ab[+s].n + ' (' + h + ')' : id; }
export function summarizeMod(mod) {
  const L = [];
  for (const k of Object.keys(mod.rules || {})) L.push(RULE_LINE[k](mod.rules[k]));
  for (const h of mod.heroes || []) {
    const r = ROSTER.find((x) => x.n === h.hero), bits = [];
    for (const k of ['hp', 'damage', 'heal', 'speed']) if (h[k] != null) bits.push(k + ' ' + times(h[k]));
    for (const a of h.abilities || []) bits.push('button ' + (a.slot + 1) + ': ' + (a.name || (a.from ? abilityName(a.from) : r.ab[a.slot].n)) + (a.from ? ' [' + abilityName(a.from) + ']' : '') + (a.cd != null ? ' every ' + a.cd + ' s' : ''));
    L.push((h.name ? h.name + ' (' + h.hero + ')' : h.hero) + (bits.length ? ': ' + bits.join(', ') : ''));
  }
  for (const b of mod.bosses || []) {
    const d = BOSSES.find((x) => x.id === b.boss), bits = [];
    if (b.stars != null) bits.push(b.stars + ' stars');
    for (const k of ['hp', 'speed']) if (b[k] != null) bits.push(k + ' ' + times(b[k]));
    if (b.attacks) bits.push('attacks: ' + b.attacks.map(attackLabel).join(', '));
    if (b.supers) bits.push(b.supers.length ? 'supers: ' + b.supers.map(attackLabel).join(', ') : 'no super moves');
    if (b.platforms) bits.push(b.platforms.length ? b.platforms.length + ' platforms' : 'a flat stage');
    L.push((b.name ? b.name + ' (' + d.n + ')' : d.n) + (bits.length ? ': ' + bits.join(', ') : ''));
  }
  const m = mod.minions;
  if (m) {
    if (m.count != null) L.push(m.count ? 'minion waves ' + times(m.count) : 'no minions');
    for (const k of ['grunt', 'shield']) if (m[k]) L.push(k + 's: ' + Object.entries(m[k]).map(([a, v]) => a + ' ' + v).join(', '));
  }
  if (!L.length) L.push('plays exactly like the normal game');
  return L;
}

/* ---------------------------------------------------------------- applyMod: hand a checked mod to a fight */
/* Compiles the mod into S.mod, the shape sim.js reads: rules with every default filled, each boss's merged definition, each tuned
   hero's kit by roster index, the minion stats and the platforms by boss id. Throws if the mod fails validateMod (callers show
   the reasons) or if heroes have already joined (their health and level were set without it). Returns S.mod. */
export const RULE_DEFAULTS = {gravity: 1, heroDamage: 1, bossDamage: 1, bossHp: 1, bossSpeed: 1, heroHp: 1, heroSpeed: 1, cooldowns: 1, manaRegen: 1, gold: 1,
  timeLimit: 0, startLevel: 1, startGold: 0, bossRush: false, cpuAllies: 2};
export class ModRefused extends Error { constructor(errors) { super('the mod was refused: ' + errors.join('; ')); this.errors = errors; } }

export function compileMod(mod, id = null) {
  const r = {...RULE_DEFAULTS, ...(mod.rules || {})};
  const bosses = {}, plats = {};
  for (const d of BOSSES) {
    const m = (mod.bosses || []).find((b) => b.boss === d.id) || {};
    bosses[d.id] = {...d, n: m.name || d.n, tip: m.tip || d.tip, stars: m.stars ?? d.stars, hp: d.hp * (m.hp ?? 1) * r.bossHp, spd: d.spd * (m.speed ?? 1) * r.bossSpeed,
      atk: m.attacks ? [...m.attacks] : d.atk, sups: m.supers ? [...m.supers] : d.sups, laser: m.laser || d.laser};
    if (m.platforms) plats[d.id] = m.platforms.map((p) => [...p]);
  }
  const heroes = {};
  for (const h of mod.heroes || []) {
    const ch = ROSTER.findIndex((x) => x.n === h.hero), base = ROSTER[ch];
    const ab = [0, 1, 2].map((s) => {
      const a = (h.abilities || []).find((x) => x.slot === s) || {}, from = a.from ? a.from.split('.') : [base.n, String(s)];
      const src = ROSTER.find((x) => x.n === from[0]).ab[+from[1]];
      return {fn: [from[0], +from[1]], n: a.name || src.n, ic: src.ic, cd: a.cd ?? src.cd};
    });
    heroes[ch] = {name: h.name || base.n, tip: h.tip || base.tip, hp: h.hp ?? 1, dmg: h.damage ?? 1, heal: h.heal ?? 1, spd: h.speed ?? 1, ab};
  }
  const mobs = {count: (mod.minions && mod.minions.count) ?? 1};
  for (const k of ['grunt', 'shield']) {
    const m = (mod.minions && mod.minions[k]) || {};
    mobs[k] = {...MOB[k], hp: m.hp ?? MOB[k].hp, spd: m.speed ?? MOB[k].spd, dmg: m.damage ?? MOB[k].dmg, ...(k === 'shield' ? {guard: m.guard ?? MOB[k].guard} : {})};
  }
  return {id, name: mod.name, r, bosses, heroes, mobs, plats, text: {...(mod.text || {})}};
}

export function applyMod(S, mod, id = null) {
  const v = validateMod(mod);
  if (!v.ok) throw new ModRefused(v.errors);
  if (S.heroes.length) throw new Error('applyMod: a mod must be applied before any hero joins (this fight already has ' + S.heroes.length + ')');
  S.mod = compileMod(v.mod, id);
  return S.mod;
}
