import {face} from '../core/facing/face.js';
import {pick, nameFor} from './barks.js';
// Suds & Thunder: the rules, no DOM. x runs along the street in metres, z is depth (0 back wall .. DEPTH front), y is height.
// step(game, dt, inputs) advances the game; what happened this step is in game.events for sound and effects.

export const DEPTH = 4.2;
export const GRAV = 26;
// seconds from a knock-down to the start of the get-up (the drawing reads it too, so the body begins to rise in time)
export const SAFE = 0.6, SAFE_BLOW = 0.3, SAFE_TWICE = 1.2;
export const lieTime = (f) => (f.stats ? 1.25 * 10 / f.stats.willpower : (KINDS[f.kind].boss ? 0.9 : 1.35)) + 0.45;
// the jump has its own gravity (RJ 12-22: "jumps too high and unrealistic": it was 1.77 m, 0.74 s; a good standing jump is about 0.5-0.8 m). Short, low, committed, like Final Fight / Streets of Rage:
// 0.07 s crouch, peak ~0.79 m after 0.26 s, a faster fall (1.35x), 0.48 s in the air, 0.10 s of knees-bent recovery. Knockdowns, coins and debris keep GRAV.
export const JUMP = {vy: 6.1, vy1: 5.0, up: 23.7, down: 32, crouch: 0.07, land: 0.10, air: 0.48, foeKick: 6.4};
export const STAT_NAMES = ['punch', 'kick', 'weapon', 'throw', 'agility', 'defence', 'strength', 'stamina', 'willpower'];

// attack timings in seconds: [start of the hit window, end of it, whole move]
export const TURN_KICK_T = 0.18;   // seconds from reversing the stick to the kick press
export const MOVES = {
  jab:     {a: 0.07, b: 0.16, dur: 0.27, dmg: 6,  reach: 1.25, stat: 'punch', kb: 1.6},
  cross:   {a: 0.08, b: 0.17, dur: 0.29, dmg: 7,  reach: 1.3,  stat: 'punch', kb: 1.8},
  upper:   {a: 0.20, b: 0.31, dur: 0.58, dmg: 12, reach: 1.3,  stat: 'punch', kb: 5.5, down: true},
  kick:    {a: 0.16, b: 0.26, dur: 0.54, dmg: 14, reach: 1.55, stat: 'kick',  kb: 3.2},
  headbutt:{a: 0.16, b: 0.28, dur: 0.55, dmg: 9,  reach: 1.3,  stat: 'strength', kb: 3},
  hook:    {a: 0.15, b: 0.27, dur: 0.50, dmg: 11, reach: 1.3,  stat: 'punch', kb: 3},
  body:    {a: 0.11, b: 0.22, dur: 0.38, dmg: 8,  reach: 1.3,  stat: 'punch', kb: 2},
  burst:   {a: 0.05, b: 0.16, dur: 0.38, dmg: 4,  reach: 1.7,  stat: 'strength', kb: 8, both: true},   // the defensive special: invulnerable, throws everybody around you back
  heavykick:{a: 0.30, b: 0.44, dur: 0.78, dmg: 19, reach: 1.65, stat: 'kick', kb: 7, down: true},   // the strong kick: slow, long reach, knocks them down
  turnkick:{a: 0.30, b: 0.44, dur: 0.74, dmg: 17, reach: 1.55, stat: 'kick', kb: 6, down: true, both: true},   // the TURN KICK: reverse the stick and press a kick within TURN_KICK_T: a spinning back kick, a little slower and stronger than the kick, hits front and back
  front:   {a: 0.09, b: 0.18, dur: 0.38, dmg: 11, reach: 1.6,  stat: 'kick',  kb: 6},
  jumpkick:{a: 0.1, b: 0.40, dur: 0.50, dmg: 13, reach: 1.5,  stat: 'kick',  kb: 6,   down: true},
  swing:   {a: 0.16, b: 0.29, dur: 0.50, dmg: 16, reach: 1.9,  stat: 'weapon',kb: 5,   down: true},
  toss:    {a: 0.18, b: 0.19, dur: 0.42, dmg: 0,  reach: 0,    stat: 'throw', kb: 0},
  hurl:    {a: 0.30, b: 0.31, dur: 0.58, dmg: 0,  reach: 0,    stat: 'throw', kb: 0},
  spin:    {a: 0.10, b: 0.72, dur: 0.86, dmg: 17, reach: 1.7,  stat: 'punch', kb: 6,   down: true, both: true},
  cling:   {a: 0.12, b: 0.48, dur: 0.68, dmg: 24, reach: 1.5,  stat: 'punch', kb: 8,   down: true, dash: 9},
  slam:    {a: 0.42, b: 0.54, dur: 0.95, dmg: 32, reach: 2.7,  stat: 'strength', kb: 7, down: true, both: true, wide: true},
  breaker: {a: 0.60, b: 0.74, dur: 1.15, dmg: 17, reach: 1.5,  stat: 'strength', kb: 6, down: true, unblock: true},   // the GUARD BREAKER (Ledger and the tower): announced, cannot be blocked; a step back or a jump avoids it
  charge:  {a: 0.55, b: 1.20, dur: 1.55, dmg: 18, reach: 1.6,  stat: 'strength', kb: 8, down: true, dash: 7},
};
export const SPECIALS = {spin: 'Whirlwind', cling: 'Blitz', slam: 'Ground Breaker'};

// arms and legs have health of their own. A blow wears down the kind of limb it lands on; at nothing the limb comes off.
export const LIMBS = ['armR', 'armL', 'legR', 'legL'];
// the belt brawler plays with whole bodies: no lost limbs. Its crates and barrels have food in them
let belt = false;
export function setBelt(on) { belt = on; }
const RANK = {jab: 1, cross: 1, front: 1, body: 2, hook: 2, kick: 2, upper: 3, heavykick: 3};   // light, medium, heavy: a landed blow may be cancelled into a stronger one
const LEG_MOVES = ['kick', 'heavykick', 'slam', 'charge'];
export function freshLimbs(f) {
  const hp = Math.round(maxHp(f) * (KINDS[f.kind].team ? (KINDS[f.kind].boss ? 0.3 : 0.38) : 0.6));
  return {armR: hp, armL: hp, legR: hp, legL: hp};
}
export const broken = (f, limb) => f.limbs[limb] <= 0;
const arms = (f) => (broken(f, 'armR') ? 0 : 1) + (broken(f, 'armL') ? 0 : 1);
const legs = (f) => (broken(f, 'legR') ? 0 : 1) + (broken(f, 'legL') ? 0 : 1);
export function walkFactor(f) { return [0.34, 0.58, 1][legs(f)]; }
// what a fighter does with what is left, when they mean to do `move`
export function usable(f, move) {
  switch (move) {
    case 'jab': return !broken(f, 'armL') ? 'jab' : !broken(f, 'armR') ? 'cross' : 'headbutt';
    case 'cross': case 'upper': case 'swing': case 'cling': return !broken(f, 'armR') ? move : !broken(f, 'armL') ? 'jab' : 'headbutt';
    case 'spin': return arms(f) ? move : 'headbutt';
    case 'kick': case 'heavykick': case 'front': case 'turnkick': return legs(f) ? move : 'headbutt';
    case 'jumpkick': return legs(f) === 2 ? move : usable(f, 'kick');
    case 'charge': return legs(f) === 2 ? move : usable(f, 'cross');
    default: return move;
  }
}
function canLift(f, kind) { return OBJECT_KINDS[kind].swing ? !broken(f, 'armR') : arms(f) === 2; }
// where on the body each kind of blow lands, taken in turn
const ZONES = {
  jab: ['head', 'foreL', 'head', 'upperR', 'torso', 'foreR'], cross: ['head', 'torso', 'foreR', 'upperL', 'head', 'foreL'], upper: ['head', 'torso', 'head', 'upperR'],
  kick: ['thighR', 'shinL', 'torso', 'thighL', 'shinR', 'upperR', 'hips', 'upperL'], turnkick: ['head', 'torso', 'upperL', 'thighR', 'shinL', 'hips', 'upperR', 'thighL'], heavykick: ['head', 'torso', 'upperL', 'thighR', 'shinL', 'hips', 'upperR', 'thighL'], jumpkick: ['head', 'torso', 'upperL', 'head', 'upperR'],
  swing: ['head', 'upperR', 'foreL', 'torso', 'foreR', 'upperL'], spin: ['upperL', 'torso', 'head', 'upperR'], cling: ['torso', 'hips', 'head'],
  slam: ['hips', 'thighR', 'thighL', 'torso'], charge: ['torso', 'hips', 'thighR', 'shinL'], headbutt: ['head'],
  other: ['torso', 'thighL', 'upperR', 'head', 'shinR', 'foreL'],
};
const LIMB_OF = {upperR: 'armR', foreR: 'armR', upperL: 'armL', foreL: 'armL', thighR: 'legR', shinR: 'legR', thighL: 'legL', shinL: 'legL'};
function zoneFor(f, move) {
  const list = ZONES[move] || ZONES.other;
  for (let k = 0; k < list.length; k++) {
    const z = list[(f.struck + k) % list.length];
    if (!LIMB_OF[z] || !broken(f, LIMB_OF[z])) { f.struck += k + 1; return z; }
  }
  return 'torso';
}
function wearLimb(g, f, amount, move, dir) {
  if (belt) return;
  const pair = LEG_MOVES.includes(move) ? ['legR', 'legL'] : ['armR', 'armL'];
  const whole = pair.filter((l) => !broken(f, l));
  if (!whole.length) return;
  const limb = whole[f.wear++ % whole.length];
  f.limbs[limb] -= amount;
  if (f.limbs[limb] > 0) return;
  f.limbs[limb] = 0;
  g.events.push({type: 'limb', limb, id: f.id, kind: f.kind, dir, x: f.x, z: f.z, player: f.player});
  const kind = limb.startsWith('arm') ? 'arm' : 'leg';
  g.objects.push({id: g.nextId++, kind, of: f.kind, dir, x: clamp(f.x + dir * 0.7, 0.6, AREAS[g.area].length - 0.6), z: clamp(f.z + 0.35, 0.2, DEPTH), hp: OBJECT_KINDS[kind].hp});
  const loose = g.objects.filter((o) => o.kind === 'arm' || o.kind === 'leg');
  if (loose.length > 12) g.objects.splice(g.objects.indexOf(loose[0]), 1);
  if (f.hold && !KINDS[f.kind].weapon && !canLift(f, f.hold.kind)) dropHeldObject(g, f);
  if (f.hold && KINDS[f.kind].weapon && broken(f, 'armR')) f.hold = null;
  if (!arms(f)) release(g, f);
}

export const OBJECT_KINDS = {
  crate:    {hp: 2, dmg: 14, swing: false, fly: 9, smash: true},
  barrel:   {hp: 3, dmg: 17, swing: false, fly: 9, smash: true},
  planter:  {hp: 2, dmg: 13, swing: false, fly: 10, smash: true},
  can:      {hp: 6, dmg: 16, swing: false, fly: 13},
  pipe:     {hp: 8, dmg: 12, swing: true,  fly: 12},
  baguette: {hp: 5, dmg: 10, swing: true,  fly: 13},
  bottle:   {hp: 3, dmg: 9,  swing: true,  fly: 14},   // glass: three blows and it shatters
  binlid:   {hp: 7, dmg: 11, swing: true,  fly: 12},   // a bin lid: a clang, and it holds up
  sign:     {hp: 6, dmg: 16, swing: true,  fly: 11},   // a street sign: heavy, snaps at the end
  arm:      {hp: 4, dmg: 11, swing: true,  fly: 12},   // somebody's
  leg:      {hp: 4, dmg: 14, swing: true,  fly: 11},
};

// what a swung weapon adds to the blow (the swing move's own damage times this), its wear (3 stages from what is left of it: fresh, worn, nearly broken) and the sound it makes
export const WEAPON_MUL = {pipe: 1, baguette: 0.8, bottle: 0.7, binlid: 0.85, sign: 1.25};
export const wearStage = (kind, hp) => { const max = OBJECT_KINDS[kind]?.hp || 1, k = hp / max; return k > 0.7 ? 0 : k > 0.34 ? 1 : 2; };

// RJ's rule: no unavoidable hits. A foe's blow takes at least FOE_WIND s to land (a person answers in about 0.3 s and a guard takes a moment to come up); the hit window and the whole move shift by the same amount. Players' moves are untouched.
const SPIN_PURSE = 30;   // the cheapest gear
export const JK_WIND = 0.45;   // a foe's jump kick: a crouch on the ground this long, then take-off; its hit window opens at 0.55 s (FOE_WIND.jumpkick - 0.10 base = this). Lobby 12-28: a clearer warning, not less damage
export const FOE_WIND = {default: 0.45, slam: 0.65, jumpkick: 0.55};
const foeMoves = {}, shifted = {};
// the move of THIS fighter: a foe that starts a blow behind the player's back gets BEHIND_WIND s more wind-up (and a cue), so a hit from behind is never a surprise
export const BEHIND_WIND = 0.15, LOST_WIND = 0.15;
export function moveFor(f, move = f.move) {
  const m = moveOf(f.kind, move), x = f.windExtra || 0; if (!x || !m) return m;
  const key = f.kind + ':' + move + ':' + x; return shifted[key] ||= {...m, a: m.a + x, b: m.b + x, dur: m.dur + x};
}
export function moveOf(kind, move) {
  const m = MOVES[move]; if (!m || !KINDS[kind]?.team || !m.dmg || m.dash && move !== 'cling') return m;
  const key = kind + ':' + move; if (foeMoves[key]) return foeMoves[key];
  const min = (FOE_WIND[move] ?? FOE_WIND.default) + (KINDS[kind].boss ? move === 'slam' ? 0.15 : 0.1 : 0), d = Math.max(0, min - m.a);
  return foeMoves[key] = d ? {...m, a: m.a + d, b: m.b + d, dur: m.dur + d} : m;
}
export const KINDS = {
  mags:    {name: 'Suds', hp: 120, speed: 4.3, size: 1, team: 0},
  dez:     {name: 'Thunder', hp: 130, speed: 4.1, size: 1.03, team: 0},
  pigeon:  {name: 'Dock Rat', hp: 34, speed: 3.3, size: 0.95, team: 1, dmg: 0.45, coins: [2, 4], wait: [0.7, 1.5], block: 0.08, moves: ['jab', 'jab', 'kick']},
  baker:   {name: 'Butcher', hp: 60, speed: 2.5, size: 1.08, team: 1, dmg: 0.55, coins: [4, 7], wait: [1.0, 2.0], block: 0.18, moves: ['jab', 'upper', 'kick', 'breaker', 'breaker', 'breaker']},
  karate:  {name: 'Suit', hp: 54, speed: 4.0, size: 1.0, team: 1, dmg: 0.5, coins: [5, 9], wait: [0.8, 1.6], block: 0.12, moves: ['kick', 'kick', 'cross', 'jumpkick']},
  presser: {name: 'Enforcer', hp: 72, speed: 3.6, size: 1.06, team: 1, dmg: 0.58, coins: [7, 11], wait: [0.8, 1.5], block: 0.16, moves: ['cross', 'kick', 'upper', 'jumpkick', 'breaker', 'breaker', 'breaker']},
  bigcoo:  {name: 'Big Cole', hp: 420, speed: 2.8, size: 1.55, team: 1, dmg: 0.7, coins: [45, 45], wait: [0.9, 1.7], block: 0.08, boss: true, moves: ['cross', 'charge', 'kick', 'charge']},
  crumb:   {name: 'Mother Iron', hp: 400, speed: 3.0, size: 1.42, team: 1, dmg: 0.58, coins: [70, 70], wait: [0.5, 1.0], block: 0.16, boss: true, weapon: 'baguette', moves: ['swing', 'swing', 'kick', 'slam']},
  auditor: {name: 'The Auditor', hp: 480, speed: 4.3, size: 1.3, team: 1, dmg: 0.6, coins: [100, 100], wait: [0.7, 1.4], block: 0.2, boss: true, moves: ['kick', 'cross', 'spin', 'jumpkick', 'breaker', 'breaker', 'breaker']},
  starch:  {name: 'Silas Starch', hp: 640, speed: 3.9, size: 1.5, team: 1, dmg: 0.62, coins: [250, 250], wait: [0.7, 1.3], block: 0.2, boss: true, moves: ['cling', 'cross', 'spin', 'slam', 'charge', 'breaker', 'breaker', 'breaker']},
};

// how each kind fights, beyond the moves it knows: where it waits, how fast it circles, how much it guards, and whether it backs off after a blow
const AI = {
  pigeon:  {circle: 3.8, wobble: 1.8, speed: 0.85, guard: 0, retreat: 0},   // swarms and circles wide, from every side
  baker:   {circle: 1.7, wobble: 0.3, speed: 0.5, guard: 0, retreat: 0},    // slow, crowds you and stays on top of you
  karate:  {circle: 5.2, wobble: 0.6, speed: 0.75, guard: 0, retreat: 1.1}, // keeps its distance, jumps in, backs off after a blow
  presser: {circle: 2.6, wobble: 0.5, speed: 0.55, guard: 0.28, retreat: 0},// holds a guard and counters
};
// The first street asks three different answers, one foe at a time: whoever the street itself sends there fights in the way of his kind, only there (AREAS.spin.order; f.way).
//   Dock Rat = BLOCK: a flurry, three blows with hardly a pause; a raised block turns it away.  Enforcer = GRAB: he answers a hero's blow with his guard; a grab goes through it.
//   Butcher = DODGE: only the guard breaker; a step aside or back, or a jump, makes it miss and leaves him open.   All pay what the Rat always paid, and the first two leave something to eat, so the next lesson starts fresh.
//   thick: until his own blow has gone past you a hit takes only this part of its health and does not stop him (a special or a weapon does); after it he is open.
export const WAYS = {
  pigeon:  {answer: 'block', coins: [2, 4], flurry: 3, track: 2.6, riposte: true, thick: 0.45, dmg: 1.3, wait: [0.7, 1.2]},
  presser: {answer: 'grab',  coins: [2, 4], guard: true, chip: 0.45, track: 2.2, thick: 0.5, dmg: 0.5, hp: 0.5, moves: ['cross', 'kick'], wait: [2.4, 3.6]},
  baker:   {answer: 'dodge', coins: [2, 4], riposte: true, thick: 0.45, dmg: 0.8, hp: 0.75, moves: ['breaker'], wait: [0.7, 1.2]},
  karate:  {answer: 'block', track: 1.6, wait: [0.8, 1.6]},   // the Suit (Ledger Row, the tower): his own kicks; a block in time leaves him reeling
};
const wayOf = (f) => f.way ? WAYS[f.kind] : null;
// After its three men the first street sends five at once, twice (from the Unreal version's round 6): from both sides, two or three strike at a time, and a hero who only stands there is attacked faster and harder.
// Once a leader has fallen the street is only the way through, and sends its three men as before.
const GROUPS = ['pigeon', 'presser', 'baker', 'pigeon', 'presser', 'baker', 'pigeon', 'presser', 'baker', 'pigeon'], LESSONS = 3, GROUP_DMG = 0.65, OPEN_MUL = 3, BIG_MUL = 3.6, LEAD_T = 1.4, LEAD_PLAIN = 0.7, PLAIN = 0.53, IDLE = 1.2, OPEN_T = 1.7;
// The leaders' streets send their men in groups too, each with its own mix (the Unreal version's round 7): how many have come at the end of each group, and who. As many men and as much money as before.
const MIX = {
  yards:  {end: [4, 7, 9],  who: ['pigeon', 'pigeon', 'pigeon', 'presser', 'pigeon', 'pigeon', 'presser', 'pigeon', 'presser']},
  market: {end: [6, 10], join: 3, who: ['baker', 'pigeon', 'baker', 'baker', 'pigeon', 'presser', 'baker', 'pigeon', 'baker', 'pigeon']},
  ledger: {end: [4, 8, 12], who: ['karate', 'baker', 'karate', 'karate', 'presser', 'karate', 'baker', 'karate', 'karate', 'baker', 'karate', 'presser']},
  tower:  {end: [6, 10], join: 3, who: ['presser', 'karate', 'presser', 'presser', 'karate', 'baker', 'presser', 'karate', 'presser', 'karate']},
}, HELP = {yards: ['pigeon', 'pigeon'], market: ['pigeon', 'baker'], ledger: ['karate', 'presser'], tower: ['presser', 'karate']};
export const QUIPS = {
  pigeon: ['This is not over.', 'They will come for you.', 'You should have stayed home.', 'Walk away while you can.', 'Docks belong to us.'],
  baker: ['She will hear about this.', 'You hit hard.', 'Meat Row never forgets.', 'Stay off this street.', 'Next time, bring more.'],
  karate: ['You have made a mistake.', 'Mr Starch pays for worse.', 'Noted.', 'There are more of us.', 'You cannot reach the top.'],
  presser: ['He is waiting for you.', 'Turn around.', 'You will not leave the tower.', 'I did my job.', 'It only gets worse.'],
  bigcoo: ['Take the docks. You cannot keep them.'],
  crumb: ['Nana raised you well.'],
  auditor: ['Then the debt is yours.'],
  starch: ['This city will make another me.'],
};

export const AREAS = {
  spin:   {name: 'Spin Street', length: 46, right: 'market', left: 'yards', rest: 8, gang: ['pigeon', 'presser', 'baker'], order: ['pigeon', 'presser', 'baker'], max: 1, total: 13, groups: 5, coinMul: 4, doors: [['laundry', 25.4, 2], ['oddshop', 14.2, 2]],
           objects: [['pipe', 11, 1.5], ['planter', 12, 0.6], ['can', 17, 0.7], ['crate', 27, 0.9], ['planter', 31, 0.6], ['can', 35, 0.6]]},
  yards:  {name: 'The Docks', length: 56, pace: 0.3, attackers: 2, plain: 0.58, groupDmg: 0.35, dmgMul: 1.5, bossMul: 0.9, leadHeal: 10, leadPlain: 0.4, right: 'spin', gang: ['pigeon'], max: 3, total: 9, boss: 'bigcoo',
           objects: [['crate', 14, 0.8], ['barrel', 19, 0.6], ['pipe', 23, 1.4], ['crate', 31, 0.7], ['barrel', 36, 0.6], ['can', 40, 0.9], ['crate', 46, 1.2]]},
  market: {name: 'Meat Row', length: 60, pace: 0.2, attackers: 3, plain: 0.54, groupDmg: 0.45, dmgMul: 1.8, bossMul: 2.25, leadHeal: 5, leadPlain: 0.4, leadOpen: 1, left: 'spin', right: 'ledger', gang: ['baker', 'baker', 'pigeon'], max: 3, total: 10, boss: 'crumb',
           shops: [['dumpling', 14], ['gym', 27], ['books', 40]],
           objects: [['planter', 10, 0.6], ['baguette', 20, 1.6], ['barrel', 23, 0.6], ['crate', 33, 0.8], ['planter', 45, 0.6], ['can', 48, 0.7]]},
  ledger: {name: 'Ledger Row', length: 58, groupDmg: 0.65, breakers: true, pace: 0.08, attackers: 3, plain: 0.55, hpMul: 1.8, dmgMul: 2.2, bossMul: 2.8, left: 'market', right: 'tower', gang: ['karate', 'karate', 'baker'], max: 3, total: 12, boss: 'auditor', rest: 9,
           objects: [['planter', 14, 0.6], ['can', 18, 0.7], ['pipe', 30, 1.5], ['can', 42, 0.8], ['planter', 45, 0.6], ['crate', 49, 1]]},
  tower:  {name: 'Starch Tower', length: 44, breakers: true, pace: 0.1, attackers: 3, plain: 0.45, hpMul: 2.0, dmgMul: 2.0, bossMul: 2.0, left: 'ledger', gang: ['presser', 'presser', 'karate'], max: 3, total: 10, boss: 'starch', locked: ['bigcoo', 'crumb', 'auditor'],
           objects: [['barrel', 11, 0.6], ['pipe', 16, 1.5], ['planter', 21, 0.6], ['can', 26, 0.8], ['barrel', 36, 0.6]]},
  oddshop: {name: "Mick's Odd Goods", length: 15, inside: true, gang: [], max: 0, total: 0, doors: [['spin', 1.6, 14.2]], objects: [], keeper: 8.2, goods: [['knuckles', 3.6], ['boots', 5.0], ['jacket', 6.4], ['bandage', 10.0], ['soup', 11.4], ['chicken', 12.6], ['foam', 13.8]]},
  laundry: {name: "Nana Bea's Back Room", length: 15, inside: true, rest: 9, gang: [], max: 0, total: 0, doors: [['spin', 1.6, 25.4]], objects: [['crate', 6, 0.8], ['barrel', 12, 0.6]]},
  pit:    {name: 'The Pit', length: 20, gang: [], max: 0, total: 0,
           objects: [['barrel', 3, 0.6], ['pipe', 10, 0.8], ['barrel', 17, 0.6], ['crate', 10, 3.6]]},
};

// Mick's Odd Goods (RJ 12-24, "like River City"): goods on the counter you can SEE; walk up to one and grab it. Gear shows on the body at once.
export const GOODS = {
  knuckles: {name: 'Brass knuckles', price: 30, does: 'Hits harder', stats: {punch: 4}, gear: 'knuckles', line: 'Gold. Hurts. Mostly them.'},
  boots: {name: 'Steel-toe boots', price: 30, does: 'Kicks harder', stats: {kick: 4}, gear: 'boots', line: 'Kick the door. The door loses.'},
  jacket: {name: 'Lucky jacket', price: 45, does: 'Takes less damage', stats: {defence: 4}, gear: 'jacket', line: 'It was lucky for the last owner. Mostly.'},
  bandage: {name: 'Bandage', price: 12, does: 'Heals a little', heal: 30, line: 'Wrap it. Walk it off.'},
  soup: {name: 'Hot soup', price: 25, does: 'Heals everything', heal: 9999, line: 'Mick\'s mother made it. Mick is scared of her.'},
  chicken: {name: 'Rubber duck', price: 20, does: 'Stuns them for a moment', gear: 'chicken', line: 'Squeaks. They always laugh. Always.'},
  foam: {name: 'Giant foam finger', price: 22, does: 'Reaches far, hits soft', gear: 'foam', line: 'Number one. Huge reach, tiny hurt.'},
};
export const SHOPS = {
  odd: {name: "Mick's Odd Goods", hello: 'Look around. Touch nothing you cannot afford.', items: Object.entries(GOODS).map(([id, v]) => ({id, ...v}))},
  dumpling: {name: 'Lucky Noodle', hello: 'Sit. Eat. Nobody followed you in.', items: [
    {id: 'bun', name: 'Pork bun', price: 6, heal: 25, stats: {punch: 1}},
    {id: 'noodles', name: 'Chili noodles', price: 12, heal: 40, stats: {kick: 2, agility: 1}},
    {id: 'pot', name: 'Family pot', price: 30, heal: 9999, stats: {stamina: 3, willpower: 2}},
  ]},
  gym: {name: 'Iron Lung Gym', hello: 'Cash up front.', items: [
    {id: 'grip', name: 'Grip tonic', price: 16, stats: {weapon: 3, throw: 1}},
    {id: 'brick', name: 'Brick shake', price: 22, stats: {strength: 3, defence: 2}},
    {id: 'syrup', name: 'Wind syrup', price: 18, stats: {agility: 3, throw: 2}},
  ]},
  books: {name: 'Back Room Dojo', hello: 'I teach it once.', items: [
    {id: 'spin', name: 'Whirlwind', price: 40, move: 'spin'},
    {id: 'cling', name: 'Blitz', price: 60, move: 'cling'},
    {id: 'slam', name: 'Ground Breaker', price: 90, move: 'slam'},
  ]},
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export function rand(g) {   // mulberry32 on the game's own seed, so a test replays the same fight
  let t = g.seed = (g.seed + 0x6D2B79F5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function freshStats() { return Object.fromEntries(STAT_NAMES.map((k) => [k, 10])); }
export function maxHp(f) { return Math.round(KINDS[f.kind].hp * (f.stats ? 1 + (f.stats.stamina - 10) * 0.04 : 1)); }

function makeFighter(g, kind, x, z) {
  const k = KINDS[kind];
  const f = {id: g.nextId++, kind, team: k.team, x, z, y: 0, vx: 0, vz: 0, vy: 0, face: k.team ? -1 : 1,
    state: 'idle', t: 0, move: null, hits: null, combo: 0, comboT: 0, inv: 0, flash: 0, hold: null, held: null, by: null,
    stats: k.team ? null : freshStats(), moves: [], special: null, prev: {}, think: 0, goal: null, buffer: null, player: -1, kills: 0};
  f.hp = maxHp(f); f.limbs = freshLimbs(f); f.wear = 0; f.struck = 0;
  if (k.team && !k.boss && AREAS[g.area]?.hpMul) { f.hp = Math.round(f.hp * AREAS[g.area].hpMul); f.max = f.hp; }   // tougher foes on later streets: a longer fight, more blows to answer
  if (k.boss && AREAS[g.area]?.bossHp) { f.hp = Math.round(f.hp * AREAS[g.area].bossHp); f.max = f.hp; }   // a longer leader fight: more of her blows to answer, none harder
  if (k.team && !k.boss) f.name = nameFor(g, kind);
  if (k.weapon) f.hold = {kind: k.weapon, hp: 9999};
  return f;
}

export function spawnForTest(g, kind, x, z) { const f = makeFighter(g, kind, x, z); g.fighters.push(f); return f; }

export function newGame(opts = {}) {
  const g = {feel: opts.feel !== false, ...(opts.ring !== false && opts.feel !== false && {ring: true}), ...(opts.four && {four: true}), short: !!opts.short, seed: opts.seed ?? 12345, nextId: 1, t: 0, area: null, fighters: [], objects: [], coins: [], flying: [], events: [],
    money: 0, score: 0, beaten: [], progress: {}, wounds: {}, downs: 0, lock: null, rest: 0, spawned: 0, spawnT: 0, bossOut: false, hitstop: 0, over: false, won: false, players: []};
  addPlayer(g, 'mags');
  if (opts.versus) {
    addPlayer(g, 'dez').team = 2;
    g.versus = {wins: [0, 0], ending: null, t: 0, over: false};
    enterArea(g, 'pit'); newRound(g);
  } else enterArea(g, opts.area ?? 'spin', opts.x);
  return g;
}

function newRound(g) {
  const A = AREAS.pit;
  g.players.forEach((p, i) => {
    Object.assign(p, {x: i ? 11.7 : 8.3, z: 2.3, y: 0, vx: 0, vz: 0, vy: 0, face: i ? -1 : 1, hold: null, held: null, by: null, thrownBy: null, inv: 1, hp: maxHp(p), limbs: freshLimbs(p)});
    set(p, 'idle');
  });
  g.objects = A.objects.map(([kind, x, z]) => ({id: g.nextId++, kind, x, z, hp: OBJECT_KINDS[kind].hp}));
  g.coins = []; g.flying = [];
  g.versus.ending = null; g.versus.t = 0; g.versus.rt = 0;
}
// a knockout ends the round; first to two rounds has the match
function versusStep(g, dt) {
  const v = g.versus;
  if (v.over) return;
  if (v.ending == null) {
    let out = g.players.filter((p) => p.state === 'ko');
    if (g.short && !out.length && (v.rt = (v.rt || 0) + dt) > 30) {   // ?short=1: a round is 30 s at most; the one with more health left takes it
      const h = g.players.map((p) => p.hp / maxHp(p)); if (h[0] === h[1]) out = [g.players[(v.wins[0] + v.wins[1]) % 2]]; else out = [g.players[h[0] < h[1] ? 0 : 1]];
    }
    if (!out.length) return;
    v.ending = out.length === 2 ? -1 : 1 - out[0].player; v.t = 0;
    if (v.ending >= 0) v.wins[v.ending]++;
    g.events.push({type: 'round', winner: v.ending});
    return;
  }
  v.t += dt;
  if (v.t < 3.5) return;
  if (v.ending >= 0 && v.wins[v.ending] >= (g.short ? 1 : 2)) { v.over = true; g.events.push({type: 'match', winner: v.ending}); }
  else newRound(g);
}

// ---- THREE AND FOUR PLAYERS (newGame({four: true})). crew() is 0 with one or two on the street, and then every rule and number is the older one, to the last bit (tests/same12.mjs).
//   men: so many foes for one; strike: how many may strike at once in the whole street, never more than two at one hero; lead: a leader's health, shake: so many blows in a row he takes, pause: how long he waits between his own; help: the men he calls at half health; cap: foes at once; pay: what the street pays in all
export const CREW = {3: {men: 1.5, strike: 3, lead: 2.6, shake: 2, pause: 0.7, help: 3, cap: 7, pay: 1.25}, 4: {men: 1.9, strike: 4, lead: 3.9, shake: 2, pause: 0.6, help: 4, cap: 7, pay: 1.5}};
export const SPAN = 9, HELP_T = 1.5, HELP_HP = 0.3, HELPS = 2;   // nobody is more than SPAN m from the farthest friend; a friend holds GRAB for HELP_T s beside who was knocked out, HELPS times in a street
export const crew = (g) => { if (!g.four || g.versus) return 0; let n = 0; for (const p of g.players) if (!p.away) n++; return n > 2 ? Math.min(n, 4) : 0; };
const owed = (g) => !!crew(g) && g.owed > 0.999;   // men of a group who have not come yet
const foeAt = (g, f) => { const p = prey(g, f); return p ? p.atkAt ?? -9 : g.foeAtkAt ?? -9; };   // when the last blow at THIS hero began: each has a fight of his own, as if he were alone
const onFeet = (g) => g.players.filter((p) => p.state !== 'ko' && !p.away);
export function viewSpan(g) { const up = onFeet(g).filter((p) => !p.walkIn), xs = (up.length ? up : g.players).map((p) => p.x), lo = Math.min(...xs), hi = Math.max(...xs); return {x: (lo + hi) / 2, width: hi - lo}; }   // what a camera has to keep in the picture
// EACH FOE HAS A HERO OF HIS OWN (f.prey, his id). He keeps him until that one is down for good; every half second at most one man changes over, to whoever has two fewer; two who would have to pass each other change heroes.
const prey = (g, f) => crew(g) && f.prey != null ? g.players.find((p) => p.id === f.prey && p.state !== 'ko' && !p.away) || null : null;
const preyNear = (g, f, d) => { const p = prey(g, f); return p && Math.abs(p.x - f.x) < d ? p : null; };
function huntStep(g, dt) {
  const up = onFeet(g).filter((p) => !p.walkIn); if (!up.length) return;
  const men = g.fighters.filter((f) => f.team === 1 && f.state !== 'ko' && !f.away), load = new Map(up.map((p) => [p.id, 0])), w = (f) => KINDS[f.kind].boss ? 2 : 1, d = (f, p) => Math.abs(p.x - f.x) + Math.abs(p.z - f.z), by = (id) => up.find((p) => p.id === id);
  const give = (f, p) => { if (f.prey != null) { f.flank = f.x < p.x ? -1 : 1; f.goal = null; f.lane = f.roundT = 0; } f.prey = p.id; };
  for (const f of men) if (load.has(f.prey)) load.set(f.prey, load.get(f.prey) + w(f));
  for (const f of men) if (!load.has(f.prey)) { const p = up.reduce((a, b) => d(f, b) + 4 * load.get(b.id) < d(f, a) + 4 * load.get(a.id) ? b : a); give(f, p); load.set(p.id, load.get(p.id) + w(f)); }
  g.huntT = (g.huntT || 0) - dt; if (g.huntT > 0) return; g.huntT = 0.5;
  const most = up.reduce((a, b) => load.get(b.id) > load.get(a.id) ? b : a), least = up.reduce((a, b) => load.get(b.id) < load.get(a.id) ? b : a), can = (f) => free(f) && !KINDS[f.kind].boss;
  if (load.get(most.id) - load.get(least.id) >= 2) { const f = men.filter((q) => q.prey === most.id && can(q)).sort((a, b) => d(a, least) - d(b, least))[0]; if (f) { give(f, least); return; } }
  for (const f of men) if (KINDS[f.kind].boss && free(f) && !f.goal) { const p = up.reduce((a, b) => d(f, b) < d(f, a) ? b : a); if (d(f, by(f.prey)) > d(f, p) + 2) { give(f, p); return; } }   // a leader turns to whoever is nearest, between two blows
  for (const a of men) for (const b of men) if (a.id < b.id && a.prey !== b.prey && can(a) && can(b) && d(a, by(a.prey)) + d(b, by(b.prey)) > d(a, by(b.prey)) + d(b, by(a.prey)) + 2.5) { const p = by(a.prey); give(a, by(b.prey)); give(b, p); return; }
}
// whoever was knocked out: the friend beside him, both hands free. (A friend who only lies there is pulled up by a short press.)
export function canHelp(g, f) { if (!crew(g) || f.hold || f.held != null) return null; return g.players.find((o) => o !== f && o.team === f.team && o.state === 'ko' && !o.away && o.y <= 0 && (o.helped || 0) < HELPS && Math.abs(o.x - f.x) <= 1.2 && Math.abs(o.z - f.z) <= 0.9) || null; }
function helpUp(g, f, o) { o.helped = (o.helped || 0) + 1; o.hp = Math.round(maxHp(o) * HELP_HP); o.limbs = freshLimbs(o); o.grey = 0; o.hold = o.held = o.by = o.buffer = null; o.y = o.vx = o.vy = o.vz = 0; o.fell = true; o.air = SAFE_TWICE; o.fellAt = g.t; o.mash = o.tech = 0; o.rise = RISE_SLOW; set(o, 'getup'); g.events.push({type: 'help', phase: 'up', x: o.x, z: o.z, id: o.id, by: f.id}); }
// nobody runs away from the others: the first one stops SPAN m from the last; who only stands there is walked along by the game until he is with them; and so is everybody who joins, from outside the picture
function towInputs(g, inputs, dt) {
  const up = onFeet(g), in_ = up.filter((p) => !p.walkIn), out = [...inputs];
  for (const p of up) {
    const i = p.player, q = inputs[i] || NO_INPUT, idle = !(Math.hypot(q.x || 0, q.z || 0) > 0.15 || q.move || q.punch || q.kick || q.jump || q.grab || q.special || q.block), others = in_.filter((o) => o !== p); p.idleFor = idle ? (p.idleFor || 0) + dt : 0;
    if (!others.length) { p.walkIn = p.tow = 0; continue; }
    const near = others.reduce((a, b) => Math.abs(b.x - p.x) < Math.abs(a.x - p.x) ? b : a), mid = others.reduce((a, o) => a + o.x, 0) / others.length, L = g.lock;
    if (p.walkIn) { p.walkIn -= dt; p.inv = Math.max(p.inv, 0.5); if (p.walkIn <= 0 || Math.abs(near.x - p.x) < 3 && p.x > 0.7 && p.x < AREAS[g.area].length - 0.7 && (!L || p.x > L.lo + 0.3 && p.x < L.hi - 0.3)) p.walkIn = 0; else { out[i] = {x: Math.sign(near.x - p.x), z: clamp(near.z - p.z, -0.5, 0.5)}; continue; } }
    if (!crew(g)) continue;
    if (!idle) p.tow = 0; else if (p.idleFor > 1 && Math.max(...others.map((o) => Math.abs(o.x - p.x))) > SPAN - 0.5) p.tow = 1; if (p.tow && Math.abs(mid - p.x) < 2.5) p.tow = 0;
    if (p.tow) out[i] = {x: Math.sign(mid - p.x), z: 0};
  }
  return out;
}
function spanStep(g, from) {
  const up = onFeet(g).filter((p) => !p.walkIn); if (up.length < 2) return; const x0 = (p) => from.find((q) => q[0] === p)?.[1] ?? p.x;
  const lo = Math.min(...up.map((p) => p.x)), hi = Math.max(...up.map((p) => p.x)); if (hi - lo <= SPAN) return;
  for (const p of up) { if (p.x - lo > SPAN && p.x > x0(p)) p.x = Math.max(x0(p), lo + SPAN); else if (hi - p.x > SPAN && p.x < x0(p)) p.x = Math.min(x0(p), hi - SPAN); }
}
function walkOn(g, p) { const o = onFeet(g).filter((q) => q !== p); if (!o.length) return; const L = AREAS[g.area].length, lo = Math.min(...o.map((q) => q.x)), hi = Math.max(...o.map((q) => q.x)), left = lo + 1.4 >= 6.6, x = left ? Math.max(-1.4, lo - 8) : Math.min(L + 1.4, hi + 8); p.x = x; p.z = clamp(o[0].z + 0.6, 0.6, DEPTH - 0.4); p.y = p.vx = p.vy = p.vz = 0; p.face = left ? 1 : -1; set(p, 'walk'); p.walkIn = 6; p.inv = 0.5; }   // from the side the street begins on, if that is outside the picture
export function joinStreet(g, kind) {   // somebody joins in the middle: on average as strong as the others, with what they have learned, and on his own feet
  const was = g.players.filter((p) => !p.away), p = addPlayer(g, kind), first = was[0]; if (!first) return p;
  for (const s in p.stats) p.stats[s] = Math.round(was.reduce((a, q) => a + q.stats[s], 0) / was.length); p.moves = [...first.moves]; p.special = first.special; p.hp = maxHp(p); walkOn(g, p); g.events.push({type: 'join', id: p.id, x: p.x, z: p.z}); return p;
}
export function leaveStreet(g, i) { const p = g.players[i]; if (!p || p.away) return; release(g, p); dropHeldObject(g, p); p.away = true; p.walkIn = p.tow = 0; for (const f of g.fighters) if (f.prey === p.id) { f.prey = null; f.goal = null; } g.events.push({type: 'leave', id: p.id, x: p.x, z: p.z}); }
export function returnPlayer(g, i) { const p = g.players[i]; if (!p || !p.away) return; p.away = false; if (p.state === 'ko') return; walkOn(g, p); g.events.push({type: 'join', id: p.id, x: p.x, z: p.z}); }   // his own health, his own things; who was knocked out lies there as before

export function addPlayer(g, kind) {
  const lead = g.players[0];
  const f = makeFighter(g, kind, lead ? lead.x : 3, lead ? clamp(lead.z + 0.9, 0.2, DEPTH) : 2.4);
  f.player = g.players.length;
  g.players.push(f); g.fighters.push(f);
  return f;
}

export function enterArea(g, id, x) {
  g.area = id; g.entryMoney = g.money;   // the purse at the street's beginning: what a mid-street save keeps (no farming one street by reloading it)
  const A = AREAS[id];
  g.fighters = [...g.players];
  g.lock = null; g.rest = 0;
  // a partner who was knocked out is helped up on the way to the next street
  if (g.players.some((p) => p.state !== 'ko')) for (const p of g.players) if (p.state === 'ko') { set(p, 'idle'); p.hp = Math.round(maxHp(p) / 2); p.limbs = freshLimbs(p); p.hold = null; }
  g.players.forEach((p, i) => {
    p.x = (x ?? 3) + i * 1.3 * ((x ?? 3) < A.length / 2 ? 1 : -1); p.z = 2.2 + i * 0.9; p.y = 0; p.vx = p.vz = p.vy = 0; p.held = null; p.landT = 0; if (p.state === 'jump') set(p, 'idle');   // side by side, the second one further into the street; a jump through the edge of the street ends on the ground p.by = null; p.inv = 1;
    if (p.state !== 'ko') { p.state = 'idle'; p.t = 0; p.move = null; }
    if (g.four) { p.helped = p.walkIn = p.tow = 0; if (crew(g)) { p.x = (x ?? 3) + (i >> 1) * 1.3 * ((x ?? 3) < A.length / 2 ? 1 : -1); p.z = i % 2 ? 3.1 : 1.6; } }   // two and two
  });
  if (g.four) g.owed = g.change = g.moreT = g.moreN = 0;
  g.objects = A.objects.map(([kind, ox, oz]) => ({id: g.nextId++, kind, x: ox, z: oz, hp: OBJECT_KINDS[kind].hp}));
  // whoever you have beaten here stays beaten
  g.coins = []; g.flying = []; g.spawned = A.boss && !g.beaten.includes(A.boss) ? Math.min(A.total, g.progress[id] || 0) : 0; if (mustClear(g)) { const k = g.progress[id] || 0; g.spawned = g.progress[id] = k < LESSONS || g.short ? Math.min(k, LESSONS - 1) : k < LESSONS + A.groups ? LESSONS : LESSONS + A.groups; }   /* not won yet: a man taught is taught, and the group he fell to comes again whole */ g.spawnT = A.boss && !g.beaten.includes(A.boss) ? 3 : 1.6; g.bossOut = false;
  g.events.push({type: 'area', id});
}

// DOORS (RJ 12-24: "not like a pop, make a door"): each way to another street is a door you see in the wall, 1.4 m in from the end. Walking into it: he turns to it, goes in (0.8 s), a short dark, and he comes
// out of the matching door of the next street. The shutter is down while a wave is being fought or a boss stands (it rattles up when the street is won), and while the next street is still locked.
export const DOOR_IN = 0.8, DOOR_DARK = 0.3, DOOR_OUT = 0.55, DOOR_INSET = 1.4;
export const doorX = (id, side) => side > 0 ? AREAS[id].length - DOOR_INSET : DOOR_INSET;
export function doorsOf(id) { const A = AREAS[id], out = []; if (A.left) out.push({side: -1, to: A.left, x: doorX(id, -1)}); if (A.right) out.push({side: 1, to: A.right, x: doorX(id, 1)}); return out; }
// A new game's first street is won before it is left: both shutters stay down until it has been cleared once (all thirteen men), and after that for good, also after a knock-out. Saves that were already past it are not held back.
export const mustClear = (g) => !g.versus && !!AREAS[g.area]?.groups && !(g.beaten.length || g.progress.cleared || g.progress.spin >= AREAS.spin.total || g.progress.yards || g.progress.market);
export function doorShut(g, d) { return !areaOpen(g, d.to) || !!g.shutBy || mustClear(g) || !!g.lock || (!!g.bossOut && g.fighters.some((f) => KINDS[f.kind].boss && f.state !== 'ko')); }
function startDoor(g, id, d) { for (const f of g.fighters) if (f.team === 1 && free(f)) { f.vx = f.vz = 0; face(f, d.x < f.x ? -1 : 1, 'door-look'); set(f, 'idle'); }   // who is left behind looks after him
  g.door = {to: d.to, side: d.side, t: 0, switched: false, fromX: d.x}; g.events.push({type: 'door', phase: 'open', x: d.x, side: d.side, id}); }
function doorStep(g, dt, inputs) {
  const D = g.door; D.t += dt; const A = AREAS[g.area];
  const inFade = DOOR_IN, total = DOOR_IN + DOOR_DARK + DOOR_OUT;
  if (!D.switched) {
    g.players.forEach((p, i) => {   // each walks to the door and in: x to the door, z to the wall
      if (p.state === 'ko') return;
      const dx = D.fromX - p.x, v = Math.max(-2.6, Math.min(2.6, dx * 4)); face(p, D.side, 'door-in'); p.vx = Math.abs(dx) > 0.05 ? v : 0; p.vz = (0.35 - p.z) * 2.2; if (p.state !== 'walk') set(p, 'walk');
      p.x += p.vx * dt; p.z += p.vz * dt; p.inv = Math.max(p.inv, 0.5);
    });
    if (D.t >= DOOR_IN + DOOR_DARK * 0.5) {   // in the dark: the next street
      D.switched = true; const dir = D.side;
      enterArea(g, D.to, dir > 0 ? doorX(D.to, -1) : doorX(D.to, 1));
      if (crew(g)) g.players.forEach((p, i) => { p.x = doorX(D.to, dir > 0 ? -1 : 1) - dir * 0.2 * i; });
      g.players.forEach((p, i) => { p.z = 0.35; face(p, dir, 'door-out'); if (p.state !== 'ko') { set(p, 'walk'); } p.x += dir * i * 0.8; });
      g.events.push({type: 'door', phase: 'out', x: doorX(D.to, dir > 0 ? -1 : 1), side: -D.side});
    }
  } else {
    g.players.forEach((p) => { if (p.state === 'ko') return; p.vx = D.side * 1.8; p.vz = ((crew(g) ? [2.2, 3.1, 1.3, 2.6][p.player] ?? 2.2 : 2.2) - p.z) * 2.5; p.x += p.vx * dt; p.z += p.vz * dt; face(p, D.side, 'door-through'); p.inv = Math.max(p.inv, 0.5); if (p.state !== 'walk') set(p, 'walk'); });
  }
  if (D.t >= total) { g.players.forEach((p) => { if (p.state !== 'ko') { p.vx = p.vz = 0; set(p, 'idle'); } }); g.door = null; g.events.push({type: 'doorEnd'}); }
}
// Mick's Odd Goods is shut until its art is finished (RJ: no grey boxes): ?shop=1 opens it
export const doorList = (A) => (A.doors || []).filter(([to]) => to !== 'oddshop' || globalThis.__SHOP);
export function areaOpen(g, id) { return !(AREAS[id].locked || []).some((b) => !g.beaten.includes(b)); }

// a street counts as cleared when its last foe is down; until then a save keeps the purse the street began with and the street's start (reloading never farms its coins, never drops the player among foes)
export const streetCleared = (g) => { const A = AREAS[g.area]; if (!A || !(A.gang || []).length) return true; return g.spawned >= tot(g, A) && !owed(g) && !g.fighters.some((f) => f.team === 1 && f.state !== 'ko') && !(A.boss && !g.beaten.includes(A.boss)); };
// a boss street keeps its beaten foes beaten (enterArea starts at the saved progress), so what they paid cannot be earned twice: those quarters are saved. Other streets start over, so they keep the purse the street began with
export const bossStreetOpen = (g) => { const A = AREAS[g.area]; return !!A?.boss && !g.beaten.includes(A.boss); };
export function saveData(g) {
  const cl = streetCleared(g);
  return {v: 1, area: g.area, x: cl ? Math.round((g.players[0]?.x ?? 3) * 10) / 10 : null, money: cl || bossStreetOpen(g) ? g.money : Math.min(g.money, g.entryMoney ?? g.money), score: g.score, beaten: [...g.beaten], progress: {...g.progress}, players: g.players.map((p) => ({kind: p.kind, look: p.look, stats: {...p.stats}, moves: [...p.moves], special: p.special, gear: [...(p.gear || [])]}))};
}
const fin = (n, d = 0) => Number.isFinite(n) ? n : d;
// can this be played at all? (v1, at least one player of a known hero kind)
export function checkSave(d) { return !!d && typeof d === 'object' && d.v === 1 && Array.isArray(d.players) && d.players.length > 0 && d.players.length <= 4 && d.players.every((s) => s && KINDS[s.kind] && KINDS[s.kind].team === 0); }
export function loadData(g, d) {
  if (!checkSave(d)) throw new Error('not a Suds & Thunder save');
  const gear = new Set(Object.values(GOODS).map((q) => q.gear).filter(Boolean)), bosses = new Set(Object.values(AREAS).map((a) => a.boss).filter(Boolean));
  g.money = Math.max(0, Math.floor(fin(d.money))); g.score = Math.max(0, fin(d.score)); g.beaten = (Array.isArray(d.beaten) ? d.beaten : []).filter((b) => typeof b === 'string' && (bosses.has(b) || KINDS[b])); g.progress = {};
  for (const [k, v] of Object.entries(d.progress && typeof d.progress === 'object' ? d.progress : {})) if (Number.isFinite(v)) g.progress[k] = v;
  g.players = []; g.fighters = [];
  for (const s of d.players) {
    const p = addPlayer(g, s.kind);
    if (typeof s.look === 'string') p.look = s.look;
    for (const [k, v] of Object.entries(s.stats && typeof s.stats === 'object' ? s.stats : {})) if (k in p.stats && Number.isFinite(v)) p.stats[k] = v;
    const mv = (Array.isArray(s.moves) ? s.moves : []).filter((m) => typeof m === 'string' && MOVES[m]); if (mv.length) p.moves = mv;
    p.special = typeof s.special === 'string' && MOVES[s.special] ? s.special : p.special; p.gear = (Array.isArray(s.gear) ? s.gear : []).filter((q) => gear.has(q)); p.hp = maxHp(p); p.limbs = freshLimbs(p);
  }
  g.won = g.beaten.includes('starch');
  // back to the street they left; anything that cannot be stood in (an old save, a locked door) means home; a street left in the middle starts over (x null)
  const at = AREAS[d.area] && d.area !== 'pit' && areaOpen(g, d.area) ? d.area : 'spin';
  enterArea(g, at, at === d.area && Number.isFinite(d.x) ? clamp(d.x, 2, AREAS[at].length - 3) : undefined);
  for (const p of g.players) p.inv = 1.5;   // never stand in the middle of foes at once
}

export function buy(g, p, shopId, itemId) {
  const it = SHOPS[shopId].items.find((i) => i.id === itemId);
  if (!it) throw new Error('no such item ' + itemId);
  if (g.money < it.price) return 'poor';
  if (it.move && p.moves.includes(it.move)) return 'known';
  if (it.gear && (p.gear || []).includes(it.gear)) return 'known';
  g.money -= it.price; if (g.entryMoney != null) g.entryMoney = Math.max(0, g.entryMoney - it.price);   // what is paid for is paid in the street's starting purse too: no free goods by reloading
  if (it.gear) (p.gear ||= []).push(it.gear);
  if (it.move) { for (const q of g.players) { if (!q.moves.includes(it.move)) q.moves.push(it.move); q.special = it.move; } }
  for (const [k, v] of Object.entries(it.stats || {})) p.stats[k] += v;
  if (it.heal) { p.hp = Math.min(maxHp(p), p.hp + it.heal); p.limbs = freshLimbs(p); }
  if (it.heal && p.state === 'ko') { p.state = 'idle'; p.t = 0; p.y = 0; p.vx = p.vy = p.vz = 0; p.hold = null; p.held = null; p.move = null; p.takeoff = 0; p.landT = 0; p.inv = 1.2; p.away = false; }   // a partner who is down and is paid for gets up at once with what was bought (the meal has to show)
  g.events.push({type: 'buy', item: it.id, x: p.x, z: p.z});
  return 'ok';
}

export function rest(g) {
  for (const p of g.players) { p.hp = maxHp(p); p.limbs = freshLimbs(p); if (p.state === 'ko') { p.state = 'idle'; p.t = 0; } }
  g.events.push({type: 'rest'});
}

// what the player standing here can use: a shop door or the rest spot
// is anybody of the other side near enough to this hero that a door or a pickup must not ask for his eyes? (a foe on the ground gets up again: he counts too)
export const FOE_NEAR = 3;
export const foeNear = (g, p, r = FOE_NEAR) => g.fighters.some((f) => f.team !== p.team && f.state !== 'ko' && !f.away && Math.abs(f.x - p.x) < r);
export function placeAt(g, p) {
  const A = AREAS[g.area];
  if (A.rest != null && Math.abs(p.x - A.rest) < 1.3 && p.z < 1.3) return {type: 'rest'};
  for (const [id, x] of A.goods || []) if (Math.abs(p.x + 0.8 - x) < 0.7) return {type: 'good', id, x};   // the good stands 0.8 m to the hero's right, so he does not cover it
  for (const [to, x, at] of doorList(A)) if (Math.abs(p.x - x) < 1.4 && p.z < 1.6) return {type: 'door', to, at, back: !!A.inside};
  for (const [id, x] of A.shops || []) if (Math.abs(p.x - x) < 1.5 && p.z < 1.3) return {type: 'shop', id};
  return null;
}

const free = (f) => f.state === 'idle' || f.state === 'walk' || f.state === 'block';
function set(f, state, move = null) { if (state !== 'down') f.bounced = false; if (f.open > 0 && state !== 'hurt') f.open = f.stagger = 0; f.takeoff = 0; if (state === 'idle' || state === 'walk' || state === 'block') f.chainN = 0; f.state = state; f.t = 0; f.move = move; f.hits = move ? [] : null; }

function bark(g, f, moment, odds) {   // a line now and then, never from the same mouth twice in 3.5 s
  if (!f.team || g.t - (f.barkAt ?? -9) < 3.5 || rand(g) > odds) return;
  const text = pick(g, f.kind, moment, () => rand(g)); if (!text) return;
  f.barkAt = g.t; g.events.push({type: 'quip', text, x: f.x, z: f.z, id: f.id, kind: f.kind});
}
const LAYER_WALK = 0.3;   // a guard-walk or a punch-and-step moves at this share of walking speed
// THE ZONE is a catch: the first blow catches the nearest foe, held 0.8 m in front of Suds; each blow plays its reaction and moves him a hand's width; a named combo's finishing blow lets him go
// (slowly), Suds slides to the next living foe and catches that one. Foes cannot die in the zone (they stay at 1 hp); the end throws them.
const HOLD = 0.8;
function zoneFoes(g, except) { return g.fighters.filter((o) => o.team === 1 && o.state !== 'ko' && o.state !== 'held' && o.id !== except); }
function zoneRelease(g, dirOut, slow = 2.2) {
  const z = g.zone, o = g.fighters.find((q) => q.id === z.held); z.held = null;
  if (!o) return null;
  o.zh = false; set(o, 'down'); o.vx = dirOut * slow; o.vy = 2.8; o.vz = 0; o.y = Math.max(o.y, 0.3); z.last = o.id; z.lastT = 0; return o;
}
function zoneCatch(g, h, o) {
  const z = g.zone; if (!o) return false;
  const d = Math.sign(o.x - h.x) || h.face || 1, from = h.x;
  face(h, d, 'hold-victim'); h.x = clamp(o.x - d * HOLD, 0.6, AREAS[g.area].length - 0.6); h.z = clamp(o.z, 0.2, DEPTH);
  if (Math.abs(h.x - from) > 0.4) g.events.push({type: 'dash', x: from, to: h.x, z: h.z, id: h.id});
  set(o, 'hurt'); o.zh = true; o.stun = 9; o.vx = o.vz = 0; o.y = 0; o.inv = 0; o.goal = null; z.held = o.id; z.jolt = 0; z.releaseOnHit = false; return true;
}
function zoneKeep(g, h) {   // every step: the caught foe is on his point, a hand's width further after a blow, then back
  const z = g.zone, o = g.fighters.find((q) => q.id === z.held);
  if (!o || o.state === 'ko') { z.held = null; return; }
  z.jolt = Math.max(0, (z.jolt || 0) - 0.02 * 3);
  o.x = h.x + h.face * (HOLD + 0.16 * z.jolt); o.z = h.z; o.y = 0; o.vx = o.vz = 0; o.stun = 9; if (o.state !== 'hurt') { set(o, 'hurt'); o.stun = 9; }
}
function zoneExtra(g, f, k) {   // jump = a knee; grab = a throw into the next foe
  if (k === 'jump') { startMove(g, f, 'body'); return; }
  const z = g.zone, held = g.fighters.find((o) => o.id === z.held), next = zoneFoes(g, z.held).sort((a, b) => Math.abs(a.x - f.x) - Math.abs(b.x - f.x))[0];
  z.chain.push('grab'); z.left = Math.min(z.left + 0.5, 9);
  face(f, f.face || 1, 'toss'); set(f, 'attack', 'toss'); f.vx = f.vz = 0; f.t = MOVES.toss.a;
  if (held) { held.inv = 0; damage(g, held, 6, f.face, 0.3, false, f); }
  if (next) { const d = Math.sign(next.x - f.x) || f.face; zoneRelease(g, -d, 3.2); g.events.push({type: 'throw', x: f.x, z: f.z}); zoneCatch(g, f, next); next.inv = 0; damage(g, next, 8, d, 0.3, false, f); }
}
const ZONE_COMBOS = [{name: 'ONE TWO FINISH', seq: ['jab', 'jab', 'hook', 'upper']}, {name: 'LOW HIGH SWEEP', seq: ['front', 'kick', 'heavykick']}, {name: 'THE ROUND', seq: ['jab', 'hook', 'front', 'heavykick']}];
function zoneStart(g, f, move) {
  const z = g.zone;
  if (Math.abs(f.stickX || 0) > 0.5) {   // the stick sends him to the next foe in that direction, also behind
    const d = Math.sign(f.stickX), cand = zoneFoes(g, z.held).filter((o) => (o.x - f.x) * d > 0.2 && Math.abs(o.x - f.x) < 8).sort((a, b) => Math.abs(a.x - f.x) - Math.abs(b.x - f.x))[0];
    if (cand) { zoneRelease(g, d, 2.2); zoneCatch(g, f, cand); }
  }
  if (!z.held) zoneCatch(g, f, zoneFoes(g, null).sort((a, b) => Math.abs(a.x - f.x) - Math.abs(b.x - f.x))[0]);
  const prev = z.chain[z.chain.length - 1];
  z.chain.push(move); if (z.chain.length > 8) z.chain.shift();
  if (move !== prev) z.left = Math.min(z.left + 0.5, 9);   // a new strike, not a repeat: half a second more
  for (const c of ZONE_COMBOS) if (z.chain.length >= c.seq.length && c.seq.every((m, i) => z.chain[z.chain.length - c.seq.length + i] === m)) {
    z.chain = []; z.combos++; z.releaseOnHit = true; g.events.push({type: 'combo', name: c.name, x: f.x, z: f.z});   // the finishing blow lets him go
  }
}
function startZone(g, f) {
  g.zone = {id: f.id, left: 6, chain: [], hits: 0, combos: 0, total: 6, held: null, jolt: 0};
  f.meter = 0; f.inv = Math.max(f.inv, 0.5); g.hitstop = Math.max(g.hitstop, 0.25);
  zoneCatch(g, f, zoneFoes(g, null).sort((a, b) => Math.abs(a.x - f.x) - Math.abs(b.x - f.x))[0]);
  g.events.push({type: 'zone', on: true, x: f.x, z: f.z, id: f.id});
}
function endZone(g) {
  const z = g.zone, h = g.fighters.find((o) => o.id === z.id), keep = h ? (h.meter || 0) : 0;
  for (const o of g.fighters) if (o.team === 1) { o.frozen = false; o.zh = false; }
  g.zone = null; g.hitstop = Math.max(g.hitstop, 0.3);   // the last blow: a still picture, then time snaps back and everyone hit flies
  if (h) { h.inv = Math.max(h.inv, 0.6); for (const o of g.fighters) if (o.team === 1 && o.state !== 'ko' && Math.abs(o.x - h.x) < 7) { o.inv = 0; o.stun = 0; if (o.state === 'down' || o.state === 'hurt') { set(o, 'idle'); o.y = 0; o.vy = 0; } damage(g, o, 9, Math.sign(o.x - h.x) || h.face, 11, true, h); o.vy = Math.max(o.vy || 0, 5.5); } }
  if (h) h.meter = keep;   // the end throw fills nothing: a new zone has to be earned again
  g.events.push({type: 'zone', on: false, hits: z.hits, combos: z.combos});
}
const NEXT_BLOW = 0.4;   // and after it the foes still wait this long before a new blow, unless he strikes first (f.calm)
function strikes(f) { if (f.calm) f.calm = -1; if (f.safe > 0) f.safe = f.inv = Math.min(f.safe, SAFE_BLOW); }   // his own blow ends the protection: only that blow still goes out untouched
function startMove(g, f, move) {
  strikes(f);
  f.lastMove = move;
  if (g.zone && f.player >= 0) zoneStart(g, f, move);
  bark(g, f, 'taunt', 0.16);
  const was = f.vx, hitBefore = !!f.hits?.length && !(f.freeT > 0); set(f, 'attack', move);
  f.vx = f.vz = 0; if (sharp(g, f) && !g.zone && MOVES[move]) ownBlow(g, f, move, was, hitBefore);
  f.windExtra = KINDS[f.kind].boss && f.team === 1 && (g.progress['lost_' + f.kind] || 0) >= 2 ? LOST_WIND : 0;   // after two lost fights a leader shows each blow longer
  if (KINDS[f.kind].team && f.player < 0) {
    const tg = preyNear(g, f, 4) || g.players.filter((q) => q.state !== 'ko' && !q.away).sort((a, b) => Math.abs(a.x - f.x) - Math.abs(b.x - f.x))[0];
    if (tg && (f.x - tg.x) * tg.face < -0.3 && Math.abs(f.x - tg.x) < 4) { f.windExtra += BEHIND_WIND; g.events.push({type: 'behind', x: f.x, z: f.z, id: f.id, side: Math.sign(f.x - tg.x), to: tg.id}); }
  }
  g.events.push({type: 'swing', move, x: f.x, z: f.z, id: f.id, boss: !!KINDS[f.kind].boss, wind: moveFor(f, move).a});
}

function release(g, f) {
  if (f.held != null) {
    const v = g.fighters.find((o) => o.id === f.held);
    if (v && v.state === 'held') { set(v, 'idle'); v.by = null; v.y = 0; }
    f.held = null;
  }
}

function dropHeldObject(g, f) {
  if (f.hold && !KINDS[f.kind].weapon) {
    g.objects.push({id: g.nextId++, ...f.hold, x: f.x, z: f.z});
    f.hold = null;
  }
}

// how fast the last blow throws a body sideways (m/s): a third less than before, never under 3, never over 4.2; the big ones less again
export function koSpeed(f, kb) { const k = KINDS[f.kind] || {}; return Math.min(4.2, Math.max(3, kb * 0.6)) * (k.boss ? 0.6 : (k.hp || 0) >= 54 ? 0.85 : 1); }
// The right answer pays (men with a way only): he reels bent over, his guard gone, and every blow lands double until it is over; the others hold back a moment.
function openUp(g, f, secs) {
  set(f, 'hurt'); f.stagger = f.open = secs; f.goal = null; f.flurry = 0; f.vz = 0; f.think = Math.max(f.think, 0.5); f.chainN = 0;
  g.foeAtkAt = Math.max(g.foeAtkAt ?? -9, g.t + 0.35); g.hitstop = Math.max(g.hitstop, 0.12); { const p = prey(g, f); if (p) p.atkAt = Math.max(p.atkAt ?? -9, g.t + 0.35); }
  g.events.push({type: 'open', x: f.x, z: f.z, y: 1.4, id: f.id, way: f.way});
}
export function damage(g, f, amount, dir, kb, down, from) {
  if (g.zone && f.team === 0 && f.player >= 0) return false;   // THE ZONE: nothing can stop him
  if (f.state === 'ko' || f.inv > 0 || f.safe > 0 || f.away) return false;
  if (g.zone && from && from.player >= 0 && f.team === 1) {   // only the caught foe can be hit; every blow double damage; he cannot die in the zone
    if (f.id !== g.zone.held) return false;
    amount = Math.max(0, Math.min(amount * 2, f.hp - 1)); down = false; kb = 0.3; g.zone.hits++; g.zone.jolt = 1;
    if (g.zone.releaseOnHit) { g.zone.releaseOnHit = false; const nx = zoneFoes(g, f.id).sort((a, b) => Math.abs(a.x - from.x) - Math.abs(b.x - from.x))[0]; zoneRelease(g, from.face, 2.2); g.zone.catchT = 0.18; }
  }
  else if (globalThis.__ZONE && !g.zone && !g.versus) {   // hits given and taken fill the Zone meter (about 12 hits)
    if (from && from.player >= 0 && f.team === 1) from.meter = Math.min(1, (from.meter || 0) + 1 / 12);
    if (f.player >= 0 && from) f.meter = Math.min(1, (f.meter || 0) + 1 / 12);
  }
  if (f.state === 'down') {   // in the air they can be juggled, three times; on the ground they are safe
    if (f.y <= 0.4 || (f.juggle || 0) >= 3 || !from) return false;
    f.juggle = (f.juggle || 0) + 1; down = true; amount *= 0.7; kb = Math.min(kb, 2.5);
  } else f.juggle = 0;
  const blocking = f.state === 'block' && f.face === -dir && from?.move !== 'breaker';
  // a block raised just as the blow arrives turns it away and leaves the attacker reeling
  if (blocking && f.team !== 1 && f.t < (!from?.way ? 0.3 : g.easy ? 0.7 : from.way === 'block' ? 0.45 : 0.3) && from?.kind && from.state === 'attack' && !['charge', 'slam'].includes(from.move)) {
    set(from, 'hurt'); from.stagger = KINDS[from.kind].boss ? 0.75 : 1.15; from.vx = -dir * 1.5; face(from, -dir, 'block-stagger');
    f.inv = Math.max(f.inv, 0.25);
    if (g.fight) g.fight.parries++;
    g.hitstop = Math.max(g.hitstop, 0.1);
    if (from.way === 'block') openUp(g, from, OPEN_T); else if (KINDS[from.kind].boss && !g.versus) openUp(g, from, g.easy ? 1.8 : AREAS[g.area].leadOpen || LEAD_T);
    g.events.push({type: 'parry', x: f.x, z: f.z, y: 1.4, id: from.id}, {type: 'block', x: f.x, z: f.z, y: 1.2, id: f.id, dir});
    return true;
  }
  const counter = f.state === 'attack' && MOVES[f.move] && f.t < moveFor(f).a && !!from && f.team !== from.team;   // caught in the startup of his own blow
  const through = !!wayOf(f)?.thick && f.state === 'attack' && !!moveFor(f) && f.t < moveFor(f).b && !SPECIALS[from?.move] && !(from?.hold); if (through) amount *= wayOf(f).thick;   // he goes through your blow with his own: it hurts him little until his has gone past you
  if (counter) amount *= 1.3;
  if (g.feel && !g.versus && f.player >= 0 && from && from.player < 0) amount *= g.hard || FOE_HARD[STREETS.indexOf(g.area)] || 1;
  if (sharp(g, f) && down && f.hp > amount && f.state !== 'down' && f.downWas != null && g.t - f.downWas < 5) down = false;   // twice in five seconds is enough: the third blow only shakes him
  if (f.open > 0 && from?.player >= 0) {   // the opening lasts, blow after blow; the Butcher who missed takes one big one and flies into the rest
    if (f.way === 'dodge') { amount *= BIG_MUL; f.open = f.stagger = 0; down = true; kb = 9; f.thrownBy = from.id; f.thrownHits = [f.id]; g.hitstop = Math.max(g.hitstop, 0.12); g.events.push({type: 'big', x: f.x, z: f.z, id: f.id}); }
    else { amount *= OPEN_MUL; f.chainN = 0; if (f.way && amount >= f.hp) { kb = 9; f.thrownBy = from.id; f.thrownHits = [f.id]; } }   // the blow that ends him sends him into the others
  } else if (f.stagger > 0) { amount *= 1.8; f.stagger = 0; }   // the free heavy hit
  else if ((f.group || KINDS[f.kind].boss && !g.versus) && !g.easy && from?.player >= 0 && from.state === 'attack' && f.thrownBy == null && !SPECIALS[from.move] && from.move !== 'hurl' && !from.hold) amount *= KINDS[f.kind].boss ? AREAS[g.area].leadPlain || LEAD_PLAIN : AREAS[g.area].plain || PLAIN;   // no answer given: a man of a group is ready for it
  if (!blocking) { const n = f.chainN || 0; amount *= Math.max(0.5, 1 - 0.1 * n); f.chainN = n + 1; }   // combo scaling: every blow in a string hurts a tenth less, down to half, so a long chain is not the only plan
  if (f.stats) amount *= 10 / f.stats.defence;
  if (f.player >= 0) f.grey = 0;   // health spent on a special is lost for good if you are hit before winning it back
  if (from?.player >= 0 && from.grey > 0 && f.team !== from.team && !SPECIALS[from.move]) {
    const back = Math.min(from.grey, amount * 0.6);
    from.grey -= back; from.hp = Math.min(maxHp(from), from.hp + back);
  }
  if (g.fight && f.player >= 0) g.fight.hurt += amount * (blocking && !down ? 0.12 : 1);
  if (blocking && !down) {
    f.hp -= amount * (wayOf(f)?.chip || 0.12); { const r = RANK[from?.state === 'attack' ? from.move : ''] || 2; f.vx = dir * [0, 1.5, 2.4, 3.4][r]; f.bstun = [0, 0.12, 0.18, 0.26][r]; }   // block-stun and push-back grow with the blow: light 7 frames, medium 11, heavy 16
    if (from?.team === 1 && f.player >= 0 && from.player < 0 && !KINDS[from.kind].boss) { from.chain = 1; from.thinkCap = 0.12; }   // a blocked foe follows up at once with a DIFFERENT blow (variety, not damage)
    g.events.push({type: 'block', x: f.x, z: f.z, y: 1.2, id: f.id, dir, amount: Math.round(amount * 0.5), zone: broken(f, 'armR') ? 'foreL' : broken(f, 'armL') || f.struck++ % 2 ? 'foreR' : 'foreL'});
    if (f.hp > 0) return true;
  } else f.hp -= amount * (blocking ? 0.5 : 1);
  f.flash = 0.12; const cold = !down && free(f) && !!wayOf(f)?.riposte;   // hit while he was ready: he shakes it off and answers. Hit while he reels or after his own miss: a full stun
  release(g, f);
  const boss = KINDS[f.kind].boss;
  const mvA = f.state === 'attack' && f.player < 0 && KINDS[f.kind].team ? moveFor(f) : null;
  const armoured = through || !!mvA && !down && (boss || (KINDS[f.kind].hp >= 70 ? f.t > 0.12 : f.t >= mvA.a * 0.6));   // bosses always; any other foe once its blow is under way (the long wind-ups would otherwise be free to punish with a jab)
  g.events.push({type: 'hit', x: f.x, z: f.z, y: f.y + 1.3 * KINDS[f.kind].size, amount: Math.round(amount), heavy: !!down, id: f.id, dir, move: from?.state === 'attack' ? from.move : null, zone: zoneFor(f, from?.state === 'attack' ? from.move : null), counter: !!counter});
  g.hitstop = Math.max(g.hitstop, f.hp <= 0 ? 0.09 : down ? 0.06 : (from?.move === 'hook' || from?.move === 'upper' || from?.move === 'kick') ? 0.045 : 0.03);   // 30 ms on a jab, 45 on a hook, 60 on a knockdown, 90 on the finisher
  if (g.feel && from?.player >= 0 && from.state === 'attack') { const left = g.fighters.filter((o) => o.team === 1 && o.state !== 'ko').length, rk = RANK[from.move]; g.hitstop = Math.max(g.hitstop, f.hp <= 0 ? left <= 1 ? 0.15 : 0.117 : rk === 1 ? 0.05 : rk === 2 ? 0.083 : rk === 3 ? 0.117 : 0.06); }   // light 50, middle 83, heavy 117, the last man of a wave 150 ms
  if (counter) g.hitstop = Math.max(g.hitstop, 0.085);   // a counter hit freezes a beat longer: felt more than read
  if (f.hp <= 0) {
    f.hp = 0; dropHeldObject(g, f);
    set(f, 'ko'); f.koHop = false; f.vx = dir * (g.feel ? Math.min(4.1, Math.min(4.2, Math.max(3, kb * 0.6)) * massOf(f) / liftOf(f)) : koSpeed(f, kb)); f.vy = g.feel ? 6 * Math.min(1, liftOf(f)) : 6; f.by = null;   // the last blow: the body is thrown a body-length or two, not out of the picture (heavier kinds fly less)
    const k = KINDS[f.kind];
    if (k.team) {
      const row = f.group && !!AREAS[g.area].groups, pay = row ? [1, 1] : AREAS[g.area].order && wayOf(f)?.coins || KINDS[f.payAs]?.coins || k.coins, paid = Math.round((pay[0] + Math.floor(rand(g) * (pay[1] - pay[0] + 1))) * (row ? 1 : AREAS[g.area].coinMul || 1)), n = crew(g) ? crewPay(g, f, paid) : paid;   // Spin Street pays 4x: about one buy ($30) before the Docks
      const parts = Math.min(n, 8);
      for (let i = 0; i < parts; i++) g.coins.push({id: g.nextId++, x: f.x, z: f.z, y: 1, vx: (rand(g) - 0.5) * 6, vz: (rand(g) - 0.5) * 3, vy: 4 + rand(g) * 3, value: Math.floor(n / parts) + (i < n % parts ? 1 : 0), t: 0});
      g.events.push({type: 'quip', text: pick(g, f.kind, 'ko', () => rand(g)) || 'Ugh.', x: f.x, z: f.z, id: f.id, kind: f.kind});
      if (g.area === 'spin' && !k.boss && g.spawned >= tot(g, AREAS.spin) && !owed(g) && !g.fighters.some((o) => o !== f && o.team === 1 && o.state !== 'ko')) {   // whoever clears Spin Street has at least $30 for the first buy: the last foe drops what is missing as ONE big coin bag (nothing for richer players)
        const have = g.money + g.coins.reduce((a, c) => a + (c.value || 0), 0), missing = (crew(g) ? Math.round(SPIN_PURSE * CREW[crew(g)].pay) : SPIN_PURSE) - have;
        if (missing > 0) g.coins.push({id: g.nextId++, x: f.x, z: f.z, y: 1, vx: (rand(g) - 0.5) * 2, vz: 0.4, vy: 5, value: missing, bag: true, t: 0});
      }
      if (!k.boss) {
        if (!f.extra) g.progress[g.area] = (g.progress[g.area] || 0) + 1;
        if (++g.downs % 3 === 0 || (f.way && !f.group && AREAS[g.area].order)) g.coins.push({id: g.nextId++, x: f.x, z: f.z, y: 1.2, vx: 0, vz: 0.6, vy: 5, value: 0, heal: 30, t: 0});
      }
      if (from) from.kills++;
      if (k.boss && !g.beaten.includes(f.kind)) {
        for (const p of g.players) for (const s of ['punch', 'kick', 'strength', 'defence', 'stamina']) p.stats[s] += 4;   // you come out of it tougher
        g.beaten.push(f.kind); g.events.push({type: 'boss-down', kind: f.kind}); if (f.kind === 'starch') { g.won = true; g.events.push({type: 'won'}); } }
    }
    g.events.push({type: 'ko', x: f.x, z: f.z, id: f.id, kind: f.kind});
    return true;
  }
  if (KINDS[f.kind].boss) {   // every fifth of a leader knocked off shakes a dumpling loose
    const full = f.max || maxHp(f), mark = Math.ceil(f.hp / full * 5);
    if (f.mark == null) f.mark = Math.ceil((f.hp + amount) / full * 5);
    if (mark < f.mark) g.coins.push({id: g.nextId++, x: f.x, z: f.z, y: 1.6, vx: -dir * 3, vz: 0.6, vy: 5, value: 0, heal: g.easy ? 40 : AREAS[g.area].leadHeal || 40, t: 0});
    f.mark = Math.min(f.mark, mark);
  }
  learns(g, f, from);
  if (KINDS[f.kind].boss && !f.enraged && !g.versus && f.hp <= (f.max || maxHp(f)) / 2) enrage(g, f);
  if (f.enraged && f.inv >= 0.9) return true;
  if (!blocking) wearLimb(g, f, amount, from?.state === 'attack' ? from.move : null, dir);
  if (armoured) return true;
  if (down) {
    if (sharp(g, f)) { f.mash = f.rise = f.presses = f.tech = 0; if (g.ring) f.rung = 0; f.landAt = null; const twice = f.downAt != null && g.t - f.downAt < 5; f.downWas = twice ? f.downAt : null; f.downAt = g.t; }
    dropHeldObject(g, f); set(f, 'down'); f.vx = dir * kb; f.vy = g.zone && from && from.player >= 0 ? 2.8 : 5.2; if (g.feel && !g.zone) { f.vx *= massOf(f) / liftOf(f); f.vy *= liftOf(f); } f.by = null; }
  else { const left = f.open > 0 ? Math.max(0.2, f.stagger - f.t) : 0; set(f, 'hurt'); if (left) f.stagger = f.open = left; f.stun = ({1: 0.2, 2: 0.3}[RANK[from?.state === 'attack' ? from.move : ''] || 0] ?? 0.4) * (counter ? 1.5 : 1); if (cold) f.stun = 0.1; if (KINDS[f.kind].boss && g.feel && !g.easy && !g.versus && !(f.open > 0) && (g.progress['lost_' + f.kind] || 0) < 2 && (f.string = g.t - (f.stringAt ?? -9) < 1.2 ? (f.string || 0) + 1 : 1) >= (crew(g) ? CREW[crew(g)].shake : SHAKE)) { f.string = 0; f.stun = 0.08; f.think = f.thinkCap = 0; } if (KINDS[f.kind].boss) f.stringAt = g.t;   // a leader takes a few blows in a row, then shakes them off and strikes back (with her full warning)
    f.vx = dir * kb * (g.feel ? Math.max(0.7, massOf(f)) : 1); if (f.player < 0) face(f, -dir, 'hurt-away'); bark(g, f, 'pain', 0.14); }   // hit-stun by strength: light 12 frames, medium 18, heavy 24; a counter hit stuns half as long again
  return true;
}

// at half health a leader turns: throws back whoever is close, calls two of the gang, and from then on comes faster
const comesFrom = (g, x, side) => { const L = AREAS[g.area].length, near = g.players.reduce((a, p) => Math.abs(p.x - x) < Math.abs(a.x - x) ? p : a).x, at = (s) => clamp(x + s * 8, -1, L + 1), far = (s) => Math.abs(at(s) - near) > 6.5; return far(side) || !far(-side) ? at(side) : at(-side) - side; };   // never out of thin air inside the picture: where the street ends both come from the other side
function enrage(g, f) {
  f.enraged = true; f.inv = 1; set(f, 'idle'); f.goal = null; f.think = 1; f.vx = 0;
  for (const p of g.players) {
    if (p.state === 'ko' || Math.abs(p.x - f.x) > 3 || p.state === 'down' || p.state === 'getup' || p.safe > 0) continue;
    set(p, 'hurt'); p.vx = (p.x < f.x ? -1 : 1) * 7;
  }
  const A = AREAS[g.area];
  for (const [side, more] of [[-1, 0], [1, 0], [-1, 1], [1, 1]].slice(0, crew(g) ? CREW[crew(g)].help : 2)) {
    const h = makeFighter(g, HELP[g.area]?.[side > 0 ? 1 : 0] || A.gang[0], comesFrom(g, f.x, side) + more * side * 0.9, side < 0 === !more ? 0.8 : DEPTH - 0.6);
    h.think = 1.2; h.payAs = A.gang[0]; giveWay(h); h.group = true; h.flank = side; h.slot = 9; g.fighters.push(h);
  }
  g.events.push({type: 'phase', kind: f.kind, id: f.id});
}

// How far a blow really goes. The numbers in MOVES are what a player's blow gets (a friendly margin); an enemy's has to look right:
// these are measured from the clips, how far the fist or foot gets (metres, at the enemy's own size). The body being hit adds a little.
const SEEN = {
  presser: {cross: 1.07, kick: 1.11, upper: 0.72}, bigcoo: {cross: 1.5, kick: 1.27}, crumb: {swing: 1.55, kick: 1.47}, auditor: {kick: 1.34, cross: 1.21}, starch: {cross: 1.36},
  baker: {jab: 0.95, upper: 0.65, kick: 1.07}, karate: {kick: 1.05, cross: 1.0}, pigeon: {jab: 0.88, kick: 1.05},
};
export const RING = 2.6, RING_FULL = 1.9, RING_DEEP = 0.5;   // a leader's ground blow: a ring that runs out 2.6 m (half as far in depth), full strength to 1.9 m, half beyond; a jump goes over it
const AROUND = {charge: 0.6, cling: 0.87, spin: 0.76};
const BODY = 0.4;      // how far in front of its middle the body being hit starts
const APART = 1.25;    // fighters are held a body apart (spaceStep, 1.1 m), and a blow has to be able to land from there
export function reachOf(f, move) {
  const m = moveFor(f, move), full = m.reach * KINDS[f.kind].size * (f.gear?.includes('foam') ? 1.6 : 1);
  if (f.team !== 1 || move === 'jumpkick') return full;
  if (move === 'slam') return RING;   // the ring on the ground, drawn as wide as it counts
  if (AROUND[move]) return Math.max(APART, AROUND[move] * KINDS[f.kind].size + BODY);   // a charge, a rush and a whirl: the fist as it is drawn (tests/drawnreach.mjs); the body is carried in by the dash itself
  const seen = SEEN[f.kind]?.[move];
  return Math.min(full, Math.max(APART, seen != null ? seen + BODY : full * 0.75));
}

// two foes' blows may not land within STAGGER s of each other: the second waits (so two or three attackers still come one answer at a time)
const STAGGER = 0.35;
function contactClash(g, f, move) {
  const mine = moveOf(f.kind, move).a;
  const own = prey(g, f);
  for (const o of g.fighters) {
    if (o === f || o.team !== f.team || o.state !== 'attack' || !MOVES[o.move]?.dmg || own && o.prey !== f.prey) continue;
    const left = moveFor(o).a - o.t; if (left < -0.1) continue;   // its contact has passed
    if (Math.abs(mine - left) < STAGGER) return true;
  }
  return false;
}
function power(f, m, g) {
  if (!f.stats) return KINDS[f.kind].dmg * (wayOf(f)?.dmg || 1) * (f.way && (f.group || g.idleT > IDLE) ? AREAS[g.area].groups ? GROUP_DMG : AREAS[g.area].groupDmg || 1 : 1) * (g.easy && !f.way ? 0.65 : 1) * (KINDS[f.kind].boss ? (AREAS[g.area]?.bossMul || 1) : (AREAS[g.area]?.dmgMul || 1));   // dmgMul: how hard a street's foes hit, rising along the story
  return f.stats[m.stat] / 10;
}

const LANE = 0.3, LANE_STEP = 0.35;   // a blow meets a man at most this far in front of or behind the one who strikes (it was 0.75, which was seen as a hit past the body); a hero closes the rest himself while he winds up (toLane)
function toLane(g, f, m, dt) {   // a hero's blow steps into the lane of the man he can reach, so a stricter count does not make aiming harder
  let best = null, bd = 9; for (const o of g.fighters) { if (o.team === f.team || o.away || ['ko', 'held'].includes(o.state) || o.state === 'down') continue; const ahead = (o.x - f.x) * f.face, dz = Math.abs(o.z - f.z); if (ahead < -0.12 || ahead > m.reach * KINDS[f.kind].size + 0.15 || dz > LANE_STEP + LANE) continue; if (ahead + dz < bd) { bd = ahead + dz; best = o; } }
  if (f.t <= dt * 1.5) f.laneLeft = LANE_STEP;   // a step of 0.35 m at most, one for each blow, and never faster than a run
  if (best) { const dz = best.z - f.z, q = Math.min(Math.abs(dz) - 0.08, Math.min(3.9, LANE_STEP / Math.max(0.05, m.a - dt)) * dt, f.laneLeft || 0); if (q > 0) { f.laneLeft -= q; f.z = clamp(f.z + Math.sign(dz) * q, 0.15, DEPTH); } }
}
function doHits(g, f) {
  const m = moveFor(f);
  if (f.t < m.a || f.t > m.b) return;
  const size = KINDS[f.kind].size;
  // a player's kick with two or more in front is a sweep: a little longer and wider, and everybody it touches goes down (leaders stand)
  if (f.move === 'kick' && f.team !== 1 && !f.hits.length) {
    f.sweep = g.fighters.filter((o) => o.team !== f.team && o.state !== 'ko' && o.state !== 'down' && !o.away
      && (o.x - f.x) * f.face > -0.3 && (o.x - f.x) * f.face < m.reach * size + 0.4 && Math.abs(o.z - f.z) < 1.25).length >= 2;
  }
  const sweep = f.move === 'kick' && f.team !== 1 && f.sweep;
  const reach = reachOf(f, f.move) + (sweep ? 0.4 : 0);
  const str = f.stats ? f.stats.strength / 10 : 1;
  for (const o of g.fighters) {
    if (o === f || o.team === f.team || f.hits.includes(o.id)) continue;
    const dx = o.x - f.x, ahead = dx * f.face;
    if (m.both ? Math.abs(dx) > reach : (ahead < -0.12 || ahead > reach)) continue;
    if (Math.abs(o.z - f.z) > (m.wide ? 1.6 : sweep ? 1.0 : m.both ? 0.6 : m.dash ? 0.45 : LANE) * Math.max(1, size * 0.9)) continue;
    if (f.move === 'slam' && f.team === 1 && (o.y > 0.3 || Math.hypot(dx / RING, (o.z - f.z) / (RING * RING_DEEP)) > 1)) continue;   // over the ring, or outside it
    if (o.y > 1.7 && f.move !== 'upper') continue;
    if (f.move === 'breaker' && o.y > 0.35) continue;   // the guard breaker is a low heave: airborne at contact, it misses (a jump answers it, as a step back does)
    const dir = m.both ? (dx < 0 ? -1 : 1) : f.face;
    const floor = sweep && !KINDS[o.kind].boss;
    const wm = f.move === 'swing' && f.hold && !KINDS[f.kind].weapon ? (WEAPON_MUL[f.hold.kind] || 1) * (wearStage(f.hold.kind, f.hold.hp) === 2 ? 0.9 : 1) * (f.hold.hp === 1 ? 1.35 : 1) : 1;   // the last blow of a weapon is its strongest
    const landed = damage(g, o, m.dmg * (f.move === 'slam' && f.team === 1 && Math.hypot(dx, (o.z - f.z) / RING_DEEP) > RING_FULL ? 0.5 : 1) * power(f, m, g) * wm * (f.gear?.includes('foam') ? 0.45 : 1), dir, (floor ? 5.5 : m.kb) * str, m.down || floor, f);
    if (f.state !== 'attack') return;   // the blow was turned away and they are reeling
    if (landed) {
      f.hits.push(o.id);
      if (f.gear?.includes('chicken')) { g.events.push({type: 'squeak', x: o.x, z: o.z}); if (o.state === 'hurt') o.stun = (o.stun || 0) + 0.6; }   // the rubber chicken: they laugh, for a second
      if (f.move === 'swing' && f.hold && !KINDS[f.kind].weapon) g.events.push({type: 'weaponhit', kind: f.hold.kind, stage: wearStage(f.hold.kind, f.hold.hp), x: o.x, z: o.z});
      if (f.move === 'swing' && f.hold && !KINDS[f.kind].weapon && --f.hold.hp <= 0) { g.events.push({type: 'break', kind: f.hold.kind, x: f.x, z: f.z}); f.hold = null; }
    }
  }
  if (f.team !== 1) for (const ob of g.objects) {
    if (f.hits.includes(ob.id) || !OBJECT_KINDS[ob.kind].smash) continue;
    const ahead = (ob.x - f.x) * f.face;
    if (ahead < -0.3 || ahead > reach || Math.abs(ob.z - f.z) > 0.75) continue;
    f.hits.push(ob.id);
    breakHit(g, ob);
  }
  g.objects = g.objects.filter((ob) => ob.hp > 0);
}

function breakHit(g, ob) {
  ob.hp--;
  g.events.push({type: ob.hp > 0 ? 'thunk' : 'break', kind: ob.kind, x: ob.x, z: ob.z});
  if (ob.hp <= 0 && OBJECT_KINDS[ob.kind].smash) {
    for (let i = 0; i < 3; i++) g.coins.push({id: g.nextId++, x: ob.x, z: ob.z, y: 0.6, vx: (rand(g) - 0.5) * 5, vz: (rand(g) - 0.5) * 2, vy: 4 + rand(g) * 2, value: 1, t: 0});
    if (belt && (ob.kind === 'crate' || ob.kind === 'barrel')) g.coins.push({id: g.nextId++, x: ob.x, z: ob.z, y: 0.8, vx: 0, vz: 0.6, vy: 5, value: 0, heal: 25, t: 0});
  }
}

function nearestObject(g, f) {
  let best = null, bd = 1.15;
  for (const o of g.objects) { const d = Math.hypot(o.x - f.x, (o.z - f.z) * 1.2); if (d < bd) { bd = d; best = o; } }
  return best;
}
function nearestGrab(g, f) {
  let best = null, bd = 1.25;   // past the distance two fighters come to rest at (spaceStep)
  for (const o of g.fighters) {
    if (o.team === f.team || KINDS[o.kind].boss || o.inv > 0 || !(free(o) || o.state === 'hurt')) continue;
    const ahead = (o.x - f.x) * f.face;
    if (ahead < -0.2 || Math.abs(o.z - f.z) > 0.6) continue;
    if (ahead < bd) { bd = ahead; best = o; }
  }
  return best;
}

// which way a player turns: the way they are pushing, and if they are not pushing, to whoever is close behind them
// (never away from somebody who is close in front)
// THE one place an attack's direction is decided (12-21): the stick now, else the stick as it was when the button went down, else the nearest enemy in front/behind.
// After startMove() the facing is locked for the swing, and doHits, the lunge and the puppet all read f.face, so what you see is what hits.
const sideOf = (x) => (Math.abs(x || 0) > 0.15 ? (x < 0 ? -1 : 1) : 0);
// ONE rule for which way a player faces (12-24, "stuck the wrong way"; it replaces aim()+turn()+nearFoe()+foeSide(), which each wrote f.face in their own way):
//  a) the stick is pushed (|x| > 0.15, analog, any strength): face = the stick, at once, always.
//  b) the stick is at rest: face the nearest living foe on the street (any distance up to 12 m), with a 0.15 s delay so two foes at the same distance do not flicker it.
//     A blow or a block with the stick at rest goes at once to the nearest foe (or the way the stick was when the button went down).
//     (12-31: a blow goes to the nearest foe it can reach, up to 0.65 m deeper or nearer in the street, before one who is closer but in another lane.)
//  c) nobody there: keep the last direction.
// While a blow, a grab or a hit is playing nothing here runs (act() only calls aim() for a free fighter or at the start of a blow), so the next frame after it decides.
const targetable = (o) => !['ko', 'held'].includes(o.state) && !(o.state === 'down' && o.y <= 0.4) && !o.away;
function nearestFoeSide(g, f, range = 12, lane = 9, least = 0.25) {
  let best = 0, bd = 1e9;
  for (const o of g.fighters) {
    if (o.team === f.team || !targetable(o)) continue;
    const dx = o.x - f.x, ad = Math.abs(dx);
    if (ad > range || ad < least || Math.abs(o.z - f.z) > lane) continue;   // a body inside yours says nothing about the side
    if (ad < bd) { bd = ad; best = dx < 0 ? -1 : 1; }
  }
  return best;
}
function aim(g, f, inp, how, pressDx = 0) {
  const sx = Math.abs(inp.x || 0) > 0.15 ? inp.x : 0;
  if (sx) { face(f, sx < 0 ? -1 : 1, 'stick'); f.turnT = 0; return f.face; }
  if (how === 'attack' || how === 'block') {   // the stick as it was when the button went down, else the nearest foe, at once
    if (Math.abs(pressDx) > 0.15) { face(f, pressDx < 0 ? -1 : 1, 'press'); f.turnT = 0; return f.face; }
    const want = how === 'attack' && nearestFoeSide(g, f, 1.8, LANE_STEP + LANE, 0.06) || nearestFoeSide(g, f); if (want) { face(f, want, 'nearest');   /* with men on both sides the one he can hit, not one who is nearer but deeper in the street */ f.turnT = 0; }
    return f.face;
  }
  if (f.held != null) return f.face;
  const want = nearestFoeSide(g, f);
  if (want && want !== f.face) { f.turnT = (f.turnT || 0) + (g.dtLast || 1 / 60); if (f.turnT >= 0.15) { face(f, want, 'turn-delay'); f.turnT = 0; } } else f.turnT = 0;
  return f.face;
}
function faceForAttack(g, f, inp, pressDir, pressDx = 0) { return aim(g, f, inp, 'attack', pressDx || pressDir * 0.4); }
export const attackDir = (f) => f.face;

// controls option A, the combo builder: what one PUNCH chains. Classic is jab, straight, uppercut.
export const CLASSIC_CHAIN = ['jab', 'cross', 'upper'];
export const CHAIN_BLOWS = [['jab', 'Jab'], ['cross', 'Straight'], ['hook', 'Hook'], ['upper', 'Uppercut'], ['front', 'Front kick']];
export function setChain(f, names) { const ok = CHAIN_BLOWS.map((b) => b[0]).filter((n) => names.includes(n)); f.chainSet = ok.length ? ok : null; f.combo = 0; }
// ---- g.feel (12-31): the sharp controls. Off = the controls of round 8, to the last bit
const MASH = 0.28, MASH_AIR = 0.56, LIE_MIN = 0.12, RISE_SLOW = 0.5, RISE_QUICK = 0.3, TECH_T = 0.12, ROLL_V = 5, ROLL_T = 0.36, KICKUP_T = 0.4, KICKUP_R = 1.7;
export const FOE_HARD = [1.1, 1.25, 1.21, 1.23, 1.21];   // how much harder foes hit a hero with sharp hands: Spin Street, Docks, Meat Row, Ledger Row, Tower. Set with the round 8 numbers of the C++ rules so that each street is won as often as before
const STREETS = ['spin', 'yards', 'market', 'ledger', 'tower'], wet = (g) => STREETS.includes(g.area);
const massOf = (f) => f.player >= 0 ? 1 : KINDS[f.kind].boss ? 0.5 : f.kind === 'karate' ? 1 : (KINDS[f.kind].hp || 0) >= 54 ? 0.75 : f.kind === 'pigeon' ? 1.25 : 1;   // light 1.25, middle 1, heavy 0.75, leader 0.5 of the way
const liftOf = (f) => massOf(f) > 1 ? 1.08 : 1;   // the heavy ones fly less far, not lower: a lower flight is over before the fall is drawn (react.test)
const sharp = (g, f) => g.feel && f.player >= 0;
function techUp(g, f, side) {   // one well timed press as he touches the ground: a roll to the side of the stick, else a kick upward that clears the space
  f.tech = side || 2; f.rise = side ? ROLL_T : KICKUP_T; f.mash = 0; f.y = f.vy = f.vz = 0; set(f, 'getup'); f.vx = side * ROLL_V; if (side) face(f, side, 'roll');
  if (!side) for (const o of g.fighters) {
    if (o.team === f.team || o.away || Math.abs(o.x - f.x) > KICKUP_R || Math.abs(o.z - f.z) > 1.2 || o.y > 0.3 || !(free(o) || o.state === 'attack' || o.state === 'hurt')) continue;
    const d = o.x < f.x ? -1 : 1; o.goal = null; if (KINDS[o.kind].boss) { o.vx = d * 2; if (o.state === 'attack' && o.t < moveFor(o).a) set(o, 'idle'); continue; }
    set(o, 'hurt'); o.stun = 0.3; o.vx = d * 7;
  }
  g.events.push({type: 'burst', x: f.x, z: f.z, id: f.id, ...(g.ring && !side && {r: KICKUP_R})});
}
export const techForTest = techUp;
// GET UP IN TIME (g.ring): from the moment he is thrown a ring closes round him, RING_T s long. His FIRST press decides, any button, the same on keys, pad and phone:
//   as it closes (RING_PERFECT): a kick upward that throws everybody back, or a roll to the side of the stick.  Nearly (RING_GOOD): he is up at once.  Else the ring is gone, and every further press brings him up a bit, as before.
export const RING_T = 0.6, RING_PERFECT = [0.1, 0.14], RING_GOOD = [0.22, 0.28];   // s before and after the ring has closed; more after, because a phone and a television answer late
const ringAt = (t) => { const d = t - RING_T, on = (w) => d >= -w[0] - 1e-9 && d <= w[1] + 1e-9; return on(RING_PERFECT) ? 3 : on(RING_GOOD) ? 2 : 1; };   // 3 perfect, 2 good, 1 missed
export function ringOf(g, f) { if (!g.ring || !(f.player >= 0) || f.state !== 'down' || f.hp <= 0 || f.rung || f.t > RING_T + RING_GOOD[1]) return null; return {k: Math.max(0, 1 - f.t / RING_T), near: ringAt(f.t) > 1, now: ringAt(f.t) === 3}; }   // for the picture: k 1 wide open, 0 closed; near: a press counts already (the word PRESS comes now: whoever obeys it at once is in time); now: this is the moment
function ringUp(g, f, side) { if (f.rung === 3) { techUp(g, f, side); return; } f.rise = RISE_QUICK; f.mash = 0; set(f, 'getup'); f.vx = 0; }
function rising(g, f, inp) {   // every press while he is down brings him up a bit. The same presses never become a blow
  let hit = !!inp.move && inp.move !== f.prev.move || !!g.ring && !!inp.block && !f.prev.block; for (const k of ['punch', 'kick', 'jump', 'grab', 'special']) hit = hit || !!inp[k] && !f.prev[k];
  const s = sideOf(inp.x), was = sideOf(f.prev.x); if (s && s !== was && f.presses) hit = true;   // left and right in turn count too, but not as the first press: whoever holds the stick wants to roll
  f.buffer = null; if (!hit || f.state !== 'down') return;
  f.presses = (f.presses || 0) + 1; f.pressAt = g.t; const lies = f.landAt != null;
  if (g.ring && f.presses === 1) { f.rung = ringAt(f.t); g.events.push({type: 'ringpress', x: f.x, z: f.z, id: f.id, q: f.rung}); if (f.rung > 1) { if (lies && f.y <= 0) ringUp(g, f, s); return; } }
  if (!g.ring && f.presses === 1 && lies && g.t - f.landAt <= TECH_T) { techUp(g, f, s); return; }
  f.mash = lies ? (f.mash || 0) + MASH : Math.min(MASH_AIR, (f.mash || 0) + MASH);
}
const HOLDS = {front: 0.35, body: 0.35, hook: 0.42, kick: 0.44, upper: 0.48, heavykick: 0.58, turnkick: 0.56};
function holdT(v, hit) { if (v === 'spin') return hit ? 0.8 : 0.95; const t = HOLDS[v] || MOVES[v].dur; return hit ? t : Math.min(t * WHIFF, 0.65); }   // how long his own blow holds him. A miss costs 1.3 times as much, 0.65 s at most (the whirl 0.95)
const lightBlow = (v) => RANK[v] === 1;
function breaksOff(f, inp) {   // what a blow may be broken off for, and from when. true: he is free again in this very step
  const m = MOVES[f.move]; if (!m || f.move === 'jumpkick' || f.move === 'hurl' || f.held != null) return false;
  const early = f.t < m.a * 0.34, late = f.t > Math.min(m.b, m.a + 0.06), hit = !!f.hits?.length, k = f.buffer?.k;
  if ((f.move === 'spin' || f.move === 'burst') && f.t <= m.b) return false;                                 // a special is paid for: it runs to the end of its blow
  if ((early || late) && f.tapT > 0 && !f.hold) return true;                                   // guard, sidestep and jump: at once, but not in the moment of the blow itself
  if ((early || late) && (f.stepT > 0 || k === 'jump')) return true;
  if (f.hold) return late && f.t > m.b + 0.08 && !!k;
  if (k === 'special') return hit ? f.t >= m.a + 0.02 : f.t > m.b;
  if (k === 'grab') return lightBlow(f.move) && late;
  if (k === 'move' || k === 'punch' || k === 'kick') {
    if (hit) return lightBlow(f.move) && (k === 'move' ? lightBlow(f.buffer.move) : k === 'punch') && (f.lights || 0) < 3 && f.t > m.b + 0.03;   // light into light, three times; light into heavy is the older rule
    return (f.misses || 0) < 2 && f.t > m.b + 0.06;                                                            // a miss: one more blow, then he has to stand it out
  }
  return Math.hypot(inp.x || 0, inp.z || 0) > 0.3 && f.t > m.b + (hit ? 0.06 : 0.12);                          // and walking away once it is over
}
function ownBlow(g, f, move, vx, hitBefore) {   // the step into the blow: to the nearest man in front, or on with half of his own speed. Never a dead stop
  f.lights = lightBlow(move) ? (hitBefore ? (f.lights || 0) + 1 : 1) : 0; f.misses = hitBefore ? 1 : (f.misses || 0) + 1; f.tapT = 0;
  const m = MOVES[move]; let gap = 9; for (const o of g.fighters) { if (o.team === f.team || o.away || o.state === 'ko' || o.state === 'down' || Math.abs(o.z - f.z) > 0.75) continue; const d = (o.x - f.x) * f.face; if (d > 0 && d < gap) gap = d; }
  const want = gap - 0.95, go = gap < m.reach + 0.45 && want > 0 ? Math.min(0.45, want) / Math.max(0.06, m.a) : 0;
  f.vx = go > 0 ? f.face * Math.min(4.3, go) : gap < 1 || m.both ? 0 : vx * 0.5;   // a blow to both sides stays where it was begun
}
function act(g, f, inp) {
  if (sharp(g, f)) {
    if (f.state === 'down' || (f.state === 'getup' && f.t < (f.rise || RISE_SLOW) - 0.05)) { rising(g, f, inp); return; }
    if (!inp.block && f.prev.block) f.blockOff = g.t;
    if (inp.block && !f.prev.block && g.t - (f.blockOff ?? -9) > 0.15) f.tapT = 0.25;   // a NEW guard breaks a blow off; whoever holds the guard and presses a blow wants the blow (also when the button flickers)
    if (Math.abs(inp.z || 0) > 0.5 && Math.abs(f.prev.z || 0) <= 0.5) f.stepT = 0.15;
  }
  const pressed = (k) => inp[k] && !f.prev[k];
  { const sx0 = sideOf(inp.x); if (sx0) { if (f.lastStick && sx0 !== f.lastStick) f.flipAt = g.t; f.lastStick = sx0; } }   // the stick reversed: the turn kick listens for TURN_KICK_T
  for (const k of ['punch', 'kick', 'jump', 'grab', 'special']) if (pressed(k)) f.buffer = {k, t: g.feel ? 0.25 : 0.18, dir: sideOf(inp.x), dx: inp.x || 0, at: g.t};
  if (inp.move && inp.move !== f.prev.move && MOVES[inp.move]) f.buffer = {k: 'move', move: inp.move, t: 0.25, dir: sideOf(inp.x), dx: inp.x || 0, at: g.t};
  if (f.state === 'jump' && sideOf(inp.x)) face(f, sideOf(inp.x), 'jump-steer');   // steering in the air turns you, so the jump kick goes where the stick points
  if (f.state === 'jump' && f.buffer && (f.buffer.k === 'kick' || f.buffer.k === 'punch')) {
    if (!sideOf(inp.x) && f.buffer.dir) face(f, f.buffer.dir, 'buffer');
    f.buffer = null; set(f, 'attack', 'jumpkick'); f.vx = f.face * 5.5;
    g.events.push({type: 'swing', move: 'jumpkick', x: f.x, z: f.z, id: f.id});
    return;
  }
  if (f.state === 'attack' && f.move === 'jumpkick' && f.t < 0.1 && sideOf(inp.x) && sideOf(inp.x) !== f.face) { face(f, sideOf(inp.x), 'jumpkick-late'); f.vx = f.face * 5.5; }   // a stick that arrives a few frames after the button still aims the kick
  if (inp.cancel && f.state === 'attack' && f.player >= 0 && MOVES[f.move] && f.t < MOVES[f.move].a + 0.12) { set(f, 'idle'); f.vx = f.vz = 0; }   // a chord (light punch + light kick = grab, heavy + heavy = special) takes back the blow its first finger started
  f.steer = Math.hypot(inp.x || 0, inp.z || 0); f.stickX = inp.x || 0;
  if (f.state === 'attack' && ['jab', 'cross', 'hook', 'upper', 'body'].includes(f.move) && !f.hold && f.held == null) {   // hands only: the feet keep walking under a punch (upper/lower layers)
    const len = Math.hypot(inp.x || 0, inp.z || 0) || 1, k = Math.min(1, len) / len, sp = KINDS[f.kind].speed * walkFactor(f) * (sharp(g, f) ? lightBlow(f.move) ? 0.5 : 0.3 : LAYER_WALK), was = f.vx;
    if (!sharp(g, f) || f.t >= MOVES[f.move].a || Math.abs(f.vx) < 0.5) { f.vx = (inp.x || 0) * k * sp; f.vz = (inp.z || 0) * k * sp * 0.75; if (sharp(g, f) && f.vx === 0) f.vx = was * 0.8; }
  } else if (sharp(g, f) && f.state === 'attack' && MOVES[f.move] && f.t >= MOVES[f.move].a) f.vx *= 0.8;
  if (g.zone && f.state === 'attack' && f.player >= 0 && f.buffer && ['move', 'jump', 'grab'].includes(f.buffer.k) && MOVES[f.move] && f.t >= MOVES[f.move].a * 0.7 && !f.hold && f.held == null) {   // THE ZONE: any button cancels any strike, in any order, without a wait
    const b = f.buffer; f.buffer = null; faceForAttack(g, f, inp, b.dir, b.dx);
    if (b.k === 'move') startMove(g, f, usable(f, b.move)); else zoneExtra(g, f, b.k);
    f.cancelled = (f.cancelled || 0) + 1; return;
  }
  if (f.state === 'attack' && f.player >= 0 && f.buffer?.k === 'move' && f.hits?.length && RANK[f.buffer.move] > (RANK[f.move] || 99) && f.t >= MOVES[f.move].a && f.t <= MOVES[f.move].dur * 0.85 && !f.hold && f.held == null) {
    const b = f.buffer; f.buffer = null; faceForAttack(g, f, inp, b.dir, b.dx); startMove(g, f, usable(f, b.move)); f.cancelled = (f.cancelled || 0) + 1; return;   // chain cancel: light into medium into heavy, only after the blow has landed
  }
  if (sharp(g, f) && f.state === 'attack' && !g.zone && breaksOff(f, inp)) { const kept = f.hits; set(f, 'idle'); f.hits = kept; if (f.stepT > 0) f.stepT = 0.15; }
  if (sharp(g, f) && f.state === 'jump' && Math.abs(inp.x || 0) > 0.15) { const want = clamp(inp.x, -1, 1) * KINDS[f.kind].speed * 1.05; f.vx += clamp(want - f.vx, -22 / 60, 22 / 60); }   // the stick steers in the air
  if (f.state === 'help') {   // he kneels beside him as long as GRAB is held; a blow or letting go ends it, and the next try begins anew
    const o = canHelp(g, f); f.vx = f.vz = 0; f.buffer = null;
    if (!inp.grab || !o || o.id !== f.helps) set(f, 'idle'); else if (f.t >= HELP_T) { helpUp(g, f, o); set(f, 'idle'); }
    return;
  }
  if (!free(f)) return;
  if (f.bstun > 0 && f.state === 'block') { f.vx *= 0.85; return; }   // still absorbing the blow
  if (f.landT > 0 && !(sharp(g, f) && (f.buffer || inp.block || f.landT < JUMP.land - 0.034))) { f.vx *= 0.55; f.vz *= 0.55; return; }   // knees bent after a landing: a beat before the next move (the buffered press still fires after it)
  const b = f.buffer; f.buffer = null;
  if (b) {
    if (b.k !== 'grab') faceForAttack(g, f, inp, b.dir, b.dx);
    if (g.zone && f.player >= 0 && (b.k === 'jump' || b.k === 'grab')) { zoneExtra(g, f, b.k); return; }
    if (b.k === 'jump' && legs(f)) { set(f, 'jump'); f.vy = 0; f.takeoff = sharp(g, f) ? 0.034 : JUMP.crouch; f.jumpV = (legs(f) === 2 ? JUMP.vy : JUMP.vy1) * (sharp(g, f) ? 6.4 / JUMP.vy : 1); return; }   // crouch first, the legs push off when it ends
    if (f.player >= 0 && !f.hold && f.held == null && (b.k === 'kick' || (b.k === 'move' && MOVES[b.move]?.stat === 'kick' && b.move !== 'jumpkick')) && legs(f) && b.at !== undefined && f.flipAt !== undefined && b.at - f.flipAt >= -0.02 && b.at - f.flipAt <= TURN_KICK_T) {
      f.flipAt = undefined; startMove(g, f, usable(f, 'turnkick')); return;   // reverse + kick: the spinning back kick (the view turns the whole body once through it; the direction after it is the stick's)
    }
    if (f.held != null) {   // holding a person: any attack throws them
      startMove(g, f, 'hurl'); return;
    }
    if (b.k === 'punch') {
      if (f.hold) { startMove(g, f, OBJECT_KINDS[f.hold.kind].swing ? 'swing' : 'toss'); return; }
      const seq = f.chainSet || CLASSIC_CHAIN, chain = f.comboT > 0 ? f.combo % seq.length : 0;
      startMove(g, f, usable(f, seq[chain]));
      f.combo = (chain + 1) % seq.length; f.comboT = Math.max(0.75, (MOVES[f.move]?.dur || 0) * WHIFF + 0.1); return;   // the string is remembered until a tenth of a second after the blow, a missed one too (a missed uppercut lasts 0.754 s: the front kick after it never came)
    }
    if (b.k === 'move') {
      if (f.hold && MOVES[b.move]) { startMove(g, f, MOVES[b.move].stat === 'kick' || !OBJECT_KINDS[f.hold.kind].swing ? 'toss' : 'swing'); return; }   // the six buttons (touch and arcade): a punch swings what is in the hand, a kick throws it
      startMove(g, f, usable(f, b.move)); return;
    }
    if (b.k === 'kick') { startMove(g, f, f.hold ? 'toss' : usable(f, 'kick')); return; }
    if (b.k === 'grab') {
      if (f.hold) { startMove(g, f, 'toss'); return; }
      if (sharp(g, f)) for (const o of g.players) { if (o === f || o.team !== f.team || o.state !== 'down' || o.landAt == null || o.y > 0 || Math.abs(o.x - f.x) > 1.2 || Math.abs(o.z - f.z) > 0.9) continue; o.rise = RISE_QUICK; set(o, 'getup'); o.vx = 0; g.events.push({type: 'grab', x: f.x, z: f.z}); return; }   // a friend on the ground comes first
      const lies = canHelp(g, f); if (lies && !(arms(f) && nearestGrab(g, f))) { set(f, 'help'); f.helps = lies.id; f.vx = f.vz = 0; face(f, lies.x < f.x ? -1 : 1, 'help'); g.events.push({type: 'help', phase: 'start', x: lies.x, z: lies.z, id: lies.id, by: f.id}); return; }
      const ob = nearestObject(g, f);
      if (ob && canLift(f, ob.kind)) {
        f.hold = {kind: ob.kind, hp: ob.hp, ...(ob.of && {of: ob.of})}; g.objects.splice(g.objects.indexOf(ob), 1);
        g.events.push({type: 'pickup', kind: ob.kind, x: f.x, z: f.z}); return;
      }
      const v = arms(f) ? nearestGrab(g, f) : null;
      if (v) { strikes(f); dropHeldObject(g, v); set(v, 'held'); v.by = f.id; v.vx = v.vz = 0; f.held = v.id; f.holdT = 1.8; if (v.way === 'grab') f.inv = Math.max(f.inv, 0.6); g.events.push({type: 'grab', x: f.x, z: f.z}); return; }
      if (sharp(g, f)) { const left = 0.15 - (g.t - b.at); if (g.t - b.at < 0.001) g.events.push({type: 'reach', x: f.x, z: f.z, id: f.id}); if (left > 0) f.buffer = {...b, t: left}; }   // nobody there: his arms go out all the same, and for 0.15 s he takes whoever comes into reach
    }
    if (b.k === 'special' && !f.hold && f.held == null) {   // everybody has one; a book teaches a better one
      if (globalThis.__ZONE && (f.meter || 0) >= 1 && f.player >= 0 && !g.zone && !g.versus && g.fighters.some((o) => o.team === 1 && o.state !== 'ko' && Math.abs(o.x - f.x) < 3.2)) { startZone(g, f); return; }   // a full meter and a foe within about 3 m: THE ZONE
      const cost = 14;
      if (f.hp > cost && inp.block && f.player >= 0) { f.hp -= cost; f.grey = (f.grey || 0) + cost; startMove(g, f, 'burst'); f.inv = Math.max(f.inv, 0.42); g.events.push({type: 'burst', x: f.x, z: f.z, id: f.id}); return; }   // special while blocking: a defensive burst
      if (f.hp > cost) { f.hp -= cost; f.grey = (f.grey || 0) + cost; startMove(g, f, usable(f, f.special || 'spin')); return; }
      g.events.push({type: 'tired', x: f.x, z: f.z}); if (sharp(g, f)) { set(f, 'hurt'); f.stun = 0.16; return; }   // no strength left: he feels it, and it is short
    }
  }
  if ((inp.block || (sharp(g, f) && f.tapT > 0.1)) && !f.hold && f.held == null) { aim(g, f, inp, 'block'); if (f.state !== 'block') set(f, 'block'); { const l = Math.hypot(inp.x || 0, inp.z || 0) || 1, k = Math.min(1, l) / l, sp = KINDS[f.kind].speed * walkFactor(f) * LAYER_WALK; f.vx = (inp.x || 0) * k * sp; f.vz = (inp.z || 0) * k * sp * 0.75; } return; }
  let x = inp.x || 0, z = inp.z || 0;
  const len = Math.hypot(x, z);
  if (len > 1) { x /= len; z /= len; }
  const sp = KINDS[f.kind].speed * walkFactor(f) * (1 + (f.stats.agility - 10) * 0.025) * (f.held != null ? 0.55 : f.hold ? 0.85 : 1);
  if (sharp(g, f)) {   // full speed in three pictures, still in two: as fast as the legs can follow
    const go = (v, w) => { const lim = w !== 0 && w * v >= 0 && Math.abs(w) >= Math.abs(v) ? 1.6 : 130 / 60; return v + clamp(w - v, -lim, lim); };
    f.vx = go(f.vx, x * sp); f.vz = go(f.vz, z * sp * (f.stepT > 0 ? 1.15 : 0.75));
  } else { f.vx = x * sp; f.vz = z * sp * 0.75; }
  if (f.held == null) aim(g, f, inp, len > 0.15 ? 'walk' : 'idle');
  const want = len > 0.15 ? 'walk' : 'idle';
  if (f.state !== want) set(f, want);
}

// the first street, inside a blow: the Rat and the Enforcer follow a hero who steps out of the lane (only the Butcher can be side-stepped), and the Enforcer's guard is back up before a miss can be punished
// A LEADER THINKS: on the later tries of her patience she does not stand open after every miss, and she learns the blow that keeps coming. Both can be seen: the second blow has its full warning, the guard is up.
const AGAIN = 0.7, SAME = 3, PRESS = 0.5, SHAKE = 3;   // PRESS: a leader's pauses against a hero with sharp hands
function again(g, f, m) {   // after a blow that met nobody: in about one case in three the next one follows at once, in place of the opening. Never twice running
  if (!KINDS[f.kind].boss || g.easy || (g.progress['lost_' + f.kind] || 0) >= 2) return false;
  f.missAt ??= rand(g) < AGAIN && !f.twice; if (!f.missAt) { f.missAt = null; f.twice = false; return false; }
  if (f.t < m.b + 0.12) return true;
  f.missAt = null; f.twice = true; const q = KINDS[f.kind].moves.filter((v) => v !== f.move && !['charge', 'slam', 'cling', 'jumpkick'].includes(v)), p = preyNear(g, f, 2.2) || g.players.filter((o) => o.state !== 'ko' && !o.away).sort((a, b) => Math.abs(a.x - f.x) - Math.abs(b.x - f.x))[0];
  if (p && q.length && Math.abs(p.x - f.x) < 2.2) { face(f, p.x < f.x ? -1 : 1, 'foe-attack'); startMove(g, f, usable(f, q[Math.floor(rand(g) * q.length)])); }
  return true;
}
function learns(g, f, from) {   // three equal blows in a row: the next of that kind meets a guard
  if (!KINDS[f.kind].boss || g.versus || g.easy || from?.player < 0 || from?.state !== 'attack' || f.open > 0) return;
  f.sameN = from.move === f.sameMove ? (f.sameN || 0) + 1 : 1; f.sameMove = from.move;
  if (f.sameN >= SAME && free(f)) { f.sameN = 0; f.goal = {block: 0.7}; }
}
function wayStrike(g, f) {
  const w = wayOf(f), m = moveFor(f); if (!w || !m) return;
  const p = preyNear(g, f, 2.4) || g.players.filter((q) => q.state !== 'ko' && !q.away).sort((a, b) => Math.abs(a.x - f.x) + Math.abs(a.z - f.z) - Math.abs(b.x - f.x) - Math.abs(b.z - f.z))[0]; if (!p) return;
  if (w.track) { const dz = p.z - f.z; f.vz = f.t < m.a && Math.abs(dz) > 0.25 && Math.abs(p.x - f.x) < 2.2 ? Math.sign(dz) * w.track : 0; }
  if (w.guard && f.t > m.b + 0.08 && p.state === 'attack' && MOVES[p.move]?.dmg && Math.abs(p.x - f.x) < 2.4) { set(f, 'idle'); f.goal = {block: 0.45}; }
}
function think(g, f, dt) {
  if (f.way && !f.frozen && f.state === 'attack') wayStrike(g, f);
  if (!free(f) || f.frozen) return;
  let target = null, bd = 1e9;
  for (const p of g.players) {
    if (p.state === 'ko' || p.away) continue;
    const d = Math.abs(p.x - f.x) + Math.abs(p.z - f.z);
    if (d < bd) { bd = d; target = p; }
  }
  const own = prey(g, f); if (own) target = own;
  if (!target) { f.vx = f.vz = 0; if (f.state !== 'idle') set(f, 'idle'); return; }
  const k = KINDS[f.kind], w = wayOf(f), wait = w?.wait || k.wait, moves = w?.moves || k.moves;
  if (f.thinkCap != null) { f.think = Math.min(f.think, f.thinkCap); f.thinkCap = null; }
  const rest = target.state === 'down' || target.state === 'getup' || target.safe > 0 || (g.feel && target.calm > 0); if (rest) { f.goal = null; if (Math.abs(target.x - f.x) < 1.9) f.retreatT = Math.max(f.retreatT || 0, 0.25); f.think = Math.max(f.think, 0.15 + 0.2 * (f.id % 3)); }   // he gets up: everybody takes a step back and waits
  f.think -= dt;
  const dx = target.x - f.x, dz = target.z - f.z;
  let mates = 0; const eager = !!f.way && g.idleT > IDLE;   // nobody waits long for a hero who only stands there
  if (f.way) for (const o of g.fighters) { if (o.team === 1 && o.state !== 'ko' && !o.away && (!own || o.prey === f.prey)) mates++; }
  if (eager) f.think -= dt * 3;
  if (f.think <= 0) {
    f.think = (wait[0] + rand(g) * (wait[1] - wait[0])) * (f.enraged ? 0.65 : 1) * (k.boss && g.feel && !g.easy ? (g.progress['lost_' + f.kind] || 0) >= 2 ? 0.8 : PRESS : 1) * (k.boss && own ? CREW[crew(g)].pause : 1) * (AREAS[g.area].pace || 1);   // pace: shorter pauses between a street's blows make up for the long, readable wind-ups
    let move = usable(f, moves[Math.floor(rand(g) * moves.length)]);
    if (f.chain && f.lastMove && move === f.lastMove && new Set(moves).size > 1) { const alt = [...new Set(moves)].filter((q) => q !== f.lastMove); move = usable(f, alt[Math.floor(rand(g) * alt.length)]); }
    if (move === 'breaker' && !AREAS[g.area].breakers && !w) move = usable(f, k.moves[0]);
    f.chain = 0;
    f.goal = {move, patience: 3.5};
    // until the first leader falls only two come in at once; the rest circle and wait their turn
    if (!g.beaten.length && !k.boss && g.fighters.filter((o) => o !== f && o.team === 1 && (!own || o.prey === f.prey) && (o.state === 'attack' || (o.goal && o.goal.move))).length >= (mates > 3 ? 3 : 2)) f.goal = null;
    if (target.state === 'attack' && Math.abs(dx) < 2.2 && rand(g) < k.block + (AI[f.kind]?.guard || 0)) { f.goal = {block: 0.7}; }
    else if (rand(g) < (AI[f.kind]?.guard || 0) * 0.35) { f.goal = {block: 0.5}; }
  }
  const across = f.group && (dx < 0 ? 1 : -1) !== f.flank; if (across && f.goal?.block) f.goal = null;   // on his way round the hero: he goes, he does not stop to guard
  if (across && f.goal?.move) f.goal = null; if (across) ; else if (w?.guard && target.state === 'attack' && MOVES[target.move]?.dmg && !f.goal?.block && Math.abs(dx) < 2.4 && Math.abs(dz) < 1.2) f.goal = {block: 0.45};
  else if (w?.guard && Math.abs(dx) < 2.1 && f.think > 0.3 && (!f.goal || f.goal.block < 0.1)) f.goal = {block: 0.3};   // near a hero he stands behind his guard until it is time for his own blow: you can see what he is   // the first street's Enforcer sees a blow coming and has his guard up in time: only a grab (or a blow that floors) opens him
  if (w?.riposte && !across && !f.goal && target.state === 'attack' && MOVES[target.move]?.dmg && Math.abs(dx) < 1.9 && Math.abs(dz) < 0.8) f.goal = {move: usable(f, moves[0]), patience: 1};   // and the Rat and the Butcher answer a blow with their own at once: only hitting costs health
  if (f.group && f.goal?.move && (f.slot > 0 || (dx < 0 ? 1 : -1) !== f.flank)) f.goal = null;   // only the first man of each side strikes
  const goal = f.goal;
  if (goal && goal.block) {
    goal.block -= dt; face(f, dx < 0 ? -1 : 1, 'guard-turn'); f.vx = f.vz = 0;
    if (f.state !== 'block') set(f, 'block');
    if (goal.block <= 0) { f.goal = null; set(f, 'idle'); }
    return;
  }
  let tx, tz;
  const end = AREAS[g.area].length - 0.6; let side = dx < 0 ? 1 : -1; if (target.x + side * 1 < 0.6) side = 1; else if (target.x + side * 1 > end) side = -1;   // never the side where the street has ended: he would walk against the wall for ever
  if (goal) {
    const m = moveOf(f.kind, goal.move);
    const long = goal.move === 'charge' || goal.move === 'cling';
    const want = (long ? 4.2 : reachOf(f, goal.move) * 0.78);
    tx = target.x + side * want; tz = target.z;
    goal.patience -= dt;
    const inRange = Math.abs(dz) < 0.45 && Math.abs(dx) < (long ? 6 : reachOf(f, goal.move) * 0.95);
    const blows = g.fighters.filter((o) => o.team === f.team && o !== f && o.state === 'attack'), crowd = blows.length, full = own && (crowd >= CREW[crew(g)].strike || blows.filter((o) => o.prey === f.prey).length >= 2);
    if (inRange && !full && (!g.lock || f.inFence) && !contactClash(g, f, goal.move) && target.state !== 'down' && target.inv <= 0 && (KINDS[f.kind].boss ? crowd < 2 : crowd < Math.max((AREAS[g.area].attackers || 1) + (mates > 1) + (mates > 3 || eager), g.players.filter((q) => !q.away && q.state !== 'ko').length) && g.t - foeAt(g, f) > (eager ? 0.2 : mates > 3 ? 0.25 : mates > 1 ? 0.55 : 1) * (AREAS[g.area].pace || 1) * Math.max(0.3, 0.7 - 0.12 * g.beaten.length) / Math.max(1, own ? 1 : g.players.filter((q) => !q.away && q.state !== 'ko').length * 0.7))) {   // the gang takes turns: one attacker per hero, and the gap between starts (0.7 s) shortens by 0.12 s for every boss beaten and with more heroes
      face(f, dx < 0 ? -1 : 1, 'foe-attack'); f.goal = null;
      if (goal.move === 'jumpkick') { set(f, 'attack', 'jumpkick'); f.vx = 0; f.vz = 0; f.jkWind = f.jkLand = JK_WIND + (f.windExtra || 0); }   // a crouch on the ground first (the window was always timed for it); take-off is in the attack step
      else { startMove(g, f, goal.move); f.retreatT = AI[f.kind]?.retreat || 0; g.foeAtkAt = g.t; if (own) own.atkAt = g.t; }
      if (w?.flurry) { f.flurry = (f.flurry || 0) + 1; if (f.flurry < w.flurry) f.thinkCap = 0.04; else f.flurry = 0; }   // the next blow of the flurry follows as soon as this one is over
      return;
    }
    if (goal.patience <= 0) f.goal = null;
  } else {   // circling while waiting for the next go
    const ai = AI[f.kind] || {circle: 2.6, wobble: 1.2, speed: 0.6, retreat: 0};
    tx = target.x + side * (ai.circle + (f.id % 3) * 0.4) * (f.retreatT > 0 ? 1.5 : 1); tz = clamp(target.z + Math.sin(g.t * 0.9 + f.id) * ai.wobble * 1.3, 0.3, DEPTH);
    if (f.retreatT > 0) f.retreatT -= dt;
    if (f.group) {   // his own place in the row on his side; a man who changes sides walks round the hero, never through him
      tx = target.x + f.flank * ((f.retreatT > 0 && !f.slot ? 2.2 : 1.9) + 1.1 * f.slot); if (g.lock) tx = clamp(tx, g.lock.lo + 0.6, g.lock.hi - 0.6); tz = clamp(target.z + (f.slot % 2 ? (target.z > DEPTH / 2 ? -0.6 : 0.6) : 0.12 * Math.sin(g.t * 0.9 + f.id)), 0.3, DEPTH);
      if (!across) f.lane = f.roundT = 0; else if (Math.abs(dx) < 3.4) { f.roundT = (f.roundT || 0) + dt;   /* a hero who keeps stepping in his way cannot hold him up for ever: after a second he shoulders past */
        if (f.lane && Math.abs(clamp(target.z + f.lane * 1.3, 0.2, DEPTH) - target.z) < 0.9) f.lane = -f.lane; f.lane ||= target.z > DEPTH / 2 ? -1 : 1; tz = clamp(target.z + f.lane * 1.3, 0.2, DEPTH); if (Math.abs(dx) < 1.6 && Math.abs(dz) < 0.8 && f.roundT < 1) tx = f.x; }
    }
  }
  let mx = tx - f.x; const mz = tz - f.z, off = !goal && mx * dx < 0 && Math.abs(dx) > BACKOFF_FACE;   // off: far enough away to turn his back while he makes room
  if (off && Math.abs(mx) <= 0.35 && Math.sign(mx) !== f.face) mx = 0;   // a small step back is not worth turning round for: he stands until it is a real one (he used to glide backward in front of a hero who walks at him)
  const d = Math.hypot(mx, mz);
  // nobody walks backward (RJ 12-25): a foe that is only repositioning AWAY from its target turns and walks forward; it turns back to face the target when it stops, comes in, or starts a blow
  face(f, off && mx && d >= 0.12 ? (mx < 0 ? -1 : 1) : (dx < 0 ? -1 : 1), 'foe-move');   // within BACKOFF_FACE m of the target a foe who backs off keeps facing him (the recorded backward step, guard up); only farther away he turns and walks forward
  if (d < 0.12) { f.vx = f.vz = 0; if (f.state !== 'idle') set(f, 'idle'); return; }
  let sp = k.speed * walkFactor(f) * (goal ? 1 : (AI[f.kind]?.speed ?? 0.6)) * (f.enraged ? 1.2 : 1); if (f.group && (Math.abs(dx) > 4.5 || across)) sp = Math.max(sp, 3.4);   // a group comes running
  // a foe stops running when he is near, squares up and comes in at a boxing step: run until about 2.2 m, brake over 0.3 s, then BOX_V m/s; the time this adds comes off his wait before the first blow
  f.guardUp = Math.abs(dx) < (f.guardUp ? 4.3 : 3.7) && !f.enraged;   // within 4 m the arms are up whether he is coming in, circling or backing off   // the arms: the recorded boxing upper body blends in while the legs still run
  let spd = sp;
  if (goal && BOX_ON && Math.abs(dx) < (f.boxing ? (BOX_IN[f.kind] || BOX_RANGE.in) + 0.6 : (BOX_IN[f.kind] || BOX_RANGE.in)) && !f.enraged) {
    if (!f.boxing) { f.boxing = true; f.boxK = 0; f.think = Math.max(0.05, f.think - BOX_SAVE); }
    f.boxK = Math.min(1, f.boxK + dt / 0.3); spd = sp * (1 - f.boxK) + Math.min(sp, BOX_V[f.kind] || 1.2) * f.boxK;
  } else if (f.boxing && Math.abs(dx) >= (BOX_IN[f.kind] || BOX_RANGE.in) + 0.6) { f.boxing = false; f.boxK = 0; }
  if (f.face * mx < -0.2 && Math.abs(dx) <= BACKOFF_FACE && spd > BACK_V) { if (!goal) { const lost = dt * (1 - BACK_V / spd); f.think += lost; if (f.retreatT > 0) f.retreatT += lost; } spd = BACK_V; }   // his wait runs slower by as much as the slower step costs him, so the Suit and the rat still get as far away as they mean to between two blows   // backing off facing the hero (recorded backward step, played up to ~2.4x: a quick shuffle)
  f.vx = mx / d * spd; f.vz = mz / d * spd * 0.8;
  if (f.state !== 'walk') set(f, 'walk');
}

export const WHIFF = 1.3;
export const BACKOFF_FACE = 3.0, BACK_V = 2.0;
export const BOX_RANGE = {in: 1.9, out: 2.5};   // run until about 1.9 m: at 2.2 m the extra arrival time tipped the blocker-against-masher guard (11 against 12 finished)
export const BOX_IN = {};   // (legs brake and change to the boxing step at 1.9 m for everyone; the ARMS go up earlier, f.guardUp from 2.8 m, so the arrival time is unchanged)
export const BOX_V = {pigeon: 1.25, baker: 1.0, karate: 1.25, presser: 1.1};
const BOX_ON = !globalThis.__NOBOX, BOX_SAVE = 0.6;
// two bodies never stay inside each other after a landing: the lander and whoever was under them part about half a metre
function separate(g, f) {   // only when two are exactly in one place; the rest is bodyStep's, at a walking pace
  for (const o of g.fighters) {
    if (o === f || o.away || o.state === 'ko' || o.state === 'held' || o.y > 0.3 || Math.abs(o.x - f.x) >= 0.05 || Math.abs(o.z - f.z) >= 0.05) continue;
    f.x -= (f.face || 1) * 0.05;
  }
}
function fighterStep(g, f, dt) {
  f.t += dt;
  if (sharp(g, f)) { if (f.safe > 0) { if (f.calm !== -1 || f.state === 'down') f.calm = NEXT_BLOW; } else f.calm = Math.max(0, (f.calm || 0) - dt); }
  f.inv = Math.max(0, f.inv - dt); if (f.safe > 0) f.safe = Math.max(0, f.safe - dt); f.flash = Math.max(0, f.flash - dt); f.comboT = Math.max(0, f.comboT - dt);
  if (f.buffer) { f.buffer.t -= dt; if (f.buffer.t <= 0) f.buffer = null; }
  if (f.landT > 0) f.landT -= dt;
  if (sharp(g, f)) { if (f.tapT > 0) f.tapT -= dt; if (f.stepT > 0) f.stepT -= dt; if (f.state === 'idle' || f.state === 'walk') { f.freeT = (f.freeT || 0) + dt; if (f.freeT > 0.15) f.lights = f.misses = 0; } else f.freeT = 0; }
  if (f.bstun > 0) f.bstun -= dt;
  const A = AREAS[g.area];
  switch (f.state) {
    case 'attack': {
      const m = moveFor(f);
      if (f.move === 'toss' && f.t >= m.a && f.hold) {
        const str = f.stats ? f.stats.strength / 10 : 1;
        g.flying.push({id: g.nextId++, ...f.hold, x: f.x + f.face * 0.6, z: f.z, y: 1.7, vx: f.face * OBJECT_KINDS[f.hold.kind].fly * str, vy: g.feel ? 4.6 : 2.6, team: f.team, by: f.id,
          dmg: OBJECT_KINDS[f.hold.kind].dmg * (f.stats ? f.stats.throw / 10 : 1), hits: []});
        f.hold = null; g.events.push({type: 'throw', x: f.x, z: f.z});
      }
      if (f.move === 'hurl' && f.t >= m.a && f.held != null) {
        const v = g.fighters.find((o) => o.id === f.held);
        f.held = null;
        if (v && v.state === 'held') {
          v.state = 'idle'; v.by = null; v.inv = 0;
          const th = f.stats ? f.stats.throw / 10 : 1;
          damage(g, v, (v.way === 'grab' ? 34 : v.way ? 24 : 18) * th, f.face, 9, true, f);
          v.vy = g.feel ? 6.5 * liftOf(v) : 6.5; v.thrownBy = f.id; v.thrownHits = [v.id];
          g.events.push({type: 'throw', x: f.x, z: f.z});
        }
      }
      // until the blow lands they keep turning to whoever is nearest, so stepping round them in the wind-up does not make them swing at nothing
      if (f.team === 1 && f.t < m.a - (KINDS[f.kind].boss ? 0.2 : 0) && f.move !== 'jumpkick' && !m.both) {   // a leader's last 0.2 s are fixed: whoever steps round her then stands behind her blow

        let near = null, nd = 1e9;
        for (const p of g.players) { if (p.state === 'ko' || p.away) continue; const d = Math.abs(p.x - f.x); if (d < nd) { nd = d; near = p; } }
        near = preyNear(g, f, 2.6) || near; if (near && Math.abs(near.x - f.x) > 0.05) face(f, near.x < f.x ? -1 : 1, 'wind-track');
      }
      if (m.dash && f.t >= m.a && f.t <= m.b) f.x += f.face * m.dash * dt;
      if (f.move === 'slam') f.y = f.t < m.a ? Math.sin(f.t / m.a * Math.PI) * 2.1 : 0;
      if (f.player >= 0 && f.t < m.a && m.dmg && !m.dash && !m.both && f.held == null) toLane(g, f, m, dt);
      doHits(g, f);
      if (f.move === 'slam' && f.t >= m.a && !f.hits.includes('boom')) { f.hits.push('boom'); g.events.push({type: 'slam', x: f.x, z: f.z, r: reachOf(f, 'slam')}); }
      if (f.move === 'jumpkick' && f.jkWind && f.t >= f.jkWind) { f.jkWind = 0; f.vy = JUMP.foeKick; f.vx = f.face * 5.5; g.events.push({type: 'swing', move: 'jumpkick', x: f.x, z: f.z, id: f.id}); }
      if (f.move === 'jumpkick') { if (!f.jkWind && f.t > (f.team === 1 ? f.jkLand || 0 : 0) + 0.1 && f.y <= 0) { set(f, 'idle'); f.vx = 0; f.landT = JUMP.land; separate(g, f); g.events.push({type: 'land', x: f.x, z: f.z}); } }
      else if ((f.way === 'dodge' && f.move === 'breaker' || KINDS[f.kind].boss && !g.versus && ['breaker', 'charge', 'slam', 'cling', 'spin'].includes(f.move)) && !f.hits?.some((h) => h !== 'boom') && f.t > m.b + 0.02 && !again(g, f, m)) {   // the cleaver hits nothing and he stumbles after it: open, if somebody stands near enough to use it
        if (g.players.some((p) => p.state !== 'ko' && !p.away && Math.abs(p.x - f.x) < 2.6 && (f.way || Math.abs(p.z - f.z) > 0.6 || p.y > 0.3))) openUp(g, f, f.way ? OPEN_T : g.easy ? 1.8 : AREAS[g.area].leadOpen || LEAD_T); else if (f.t >= m.dur * WHIFF) set(f, 'idle');
      }
      else if (f.state === 'attack' && f.t >= (sharp(g, f) && !g.zone ? holdT(f.move, !!f.hits?.length) : m.dur * (f.hits && f.hits.length ? 1 : WHIFF))) set(f, 'idle');   // a blow that hits nothing leaves its owner open 30% longer: the whiff punish
      break;
    }
    case 'hurt': f.vx *= Math.exp(-8 * dt); if (f.t > (f.stagger || f.stun || 0.34)) { f.stagger = 0; f.stun = 0; f.open = 0; set(f, 'idle'); } break;
    case 'down': {
      if (f.player >= 0 && !g.versus) { if (!f.fell) { f.fell = true; f.air = g.t - (f.fellAt ?? -99) < 5 ? SAFE_TWICE : SAFE; f.fellAt = g.t; } f.safe = f.air; f.inv = Math.max(f.inv, f.safe); }   // DOWN, RISING, SAFE: from the moment he is thrown until 0.6 s after he stands (1.2 s when it is the second time in 5 s) nothing hits him
      if (f.y <= 0 && f.t > 0.25) { f.vx *= Math.exp((g.feel ? wet(g) ? -4.5 : -8 : -7) * dt); f.thrownBy = null; }
      if ((f.team === 1 || sharp(g, f)) && !f.bounced && Math.abs(f.vx) > 3.5) {   // the edge of the screen is a wall
        const edge = f.vx > 0 ? (g.lock ? g.lock.hi : A.length - 0.6) : (g.lock ? g.lock.lo : 0.6);
        if ((f.vx > 0 && f.x + f.vx * dt >= edge) || (f.vx < 0 && f.x + f.vx * dt <= edge)) {
          if ((edge - f.x) * f.vx >= 0) f.x = edge; f.vx = -f.vx * 0.5; f.vy = Math.max(f.vy, 3.6); f.bounced = true;
          if (f.player < 0 || !g.feel) f.hp = Math.max(1, f.hp - 6);
          g.events.push({type: 'thud', x: f.x, z: f.z});
        }
      }
      if (sharp(g, f)) {
        if (f.landAt == null && f.y <= 0 && f.t > 0.1) { f.landAt = g.t; if (!g.ring && f.presses === 1 && g.t - f.pressAt <= TECH_T) { techUp(g, f, sideOf(f.stick?.x)); break; } }
        if (f.rung > 1 && f.y <= 0) { ringUp(g, f, sideOf(f.stick?.x)); break; }   // pressed in time while he was still in the air
        if (f.landAt != null && f.y <= 0 && f.t > lieTime(f) - (f.mash || 0) && g.t - f.landAt >= LIE_MIN) { f.rise = RISE_SLOW - (RISE_SLOW - RISE_QUICK) * Math.min(1, (f.mash || 0) / 0.84); set(f, 'getup'); f.vx = 0; }
        break;
      }
      if (f.y <= 0 && f.t > lieTime(f) - (f.mash || 0)) { set(f, 'getup'); f.vx = 0; }
      break;
    }
    case 'getup': if (f.way) f.inv = Math.max(f.inv, 0.05);   // the first street's men cannot be hit while they get up: no waiting over them
      if (f.player >= 0 && !g.versus) { f.safe = f.air || SAFE; f.inv = Math.max(f.inv, f.safe); }
      if (sharp(g, f) && Math.abs(f.tech) === 1) f.vx = f.tech * ROLL_V * Math.max(0, 1 - f.t / f.rise * 0.6);
      if (f.t > (f.rise || 0.5)) { if (sharp(g, f)) { f.vx = 0; f.tech = 0; } set(f, 'idle'); f.inv = f.safe || (f.stats ? 1 : 0.35); f.fell = false; f.mash = f.rise = 0; } break;
    case 'ko': if (f.y <= 0 && f.t > 0.25) { f.vx *= Math.exp((g.feel ? wet(g) ? -6 : -10 : -9) * dt); f.thrownBy = null; } break;   // a foe killed by a throw stops bowling over his friends once he lies on the ground
    case 'held': {
      const h = g.fighters.find((o) => o.id === f.by);
      if (!h || h.held !== f.id) { set(f, 'idle'); f.by = null; break; }
      f.x = h.x + h.face * 0.75; f.z = h.z; face(f, -h.face, 'held');
      h.holdT -= dt;
      if (h.holdT <= 0) release(g, h);
      break;
    }
  }
  if (f.thrownBy != null && f.state !== 'held') {   // a thrown person bowls over anyone they fly into
    for (const o of g.fighters) {
      if (o.team !== f.team || o === f || f.thrownHits.includes(o.id) || Math.abs(o.x - f.x) > 1 || Math.abs(o.z - f.z) > 0.7) continue;
      if (damage(g, o, f.way ? 24 : 12, Math.sign(f.vx) || 1, 6, true, g.fighters.find((p) => p.id === f.thrownBy))) f.thrownHits.push(o.id);
    }
  }
  if (f.state === 'held') return;
  if (f.state === 'jump' && f.takeoff > 0) {   // the crouch: knees bend, then the push-off
    f.takeoff -= dt;
    if (f.takeoff <= 0) { f.takeoff = 0; f.vy = f.jumpV; g.events.push({type: 'jump', x: f.x, z: f.z}); }
  } else if (f.state === 'jump' || f.y > 0 || f.vy > 0) {
    if (!(f.state === 'attack' && f.move === 'slam')) {
      const air = f.state === 'jump' || (f.state === 'attack' && f.move === 'jumpkick');
      f.vy -= (air && !sharp(g, f) ? (f.vy > 0 ? JUMP.up : JUMP.down) : GRAV * (g.zone && f.team === 1 ? 0.18 : 1)) * dt; f.y += f.vy * dt;   // in the zone they hang
      if (f.y <= 0) {
        f.y = 0;
        if ((f.state === 'down' && f.vy < -7) || (f.state === 'ko' && f.vy < -4 && !f.koHop)) { if (f.state === 'ko') { f.koHop = true; f.vx *= 0.8; }   /* a knocked-out body bounces once */  f.vy = -f.vy * (f.state === 'ko' ? 0.4 : 0.28); g.events.push({type: 'thud', x: f.x, z: f.z}); }
        else { f.vy = 0; if (f.state === 'jump') { set(f, 'idle'); f.landT = JUMP.land; separate(g, f); g.events.push({type: 'land', x: f.x, z: f.z}); } }
      }
    }
  }
  f.x += f.vx * dt; f.z += f.vz * dt;
  const lo = 0.6, hi = A.length - 0.6;
  const wide = f.team && f.player < 0 || f.walkIn > 0;   // story enemies walk in from past the street ends; a second player in versus (team 2) has the same fence as the first
  f.x = clamp(f.x, wide ? lo - 2 : lo, wide ? hi + 2 : hi);
  if (g.lock && f.player >= 0 && !(f.walkIn > 0)) f.x = clamp(f.x, Math.max(lo, g.lock.lo), Math.min(hi, g.lock.hi));
  // a foe that has walked in past the wave's lines is held inside the same lines (0.5 m in, so it cannot be pinned at the edge); foes still walking in are untouched, and none may strike from outside (see the attack start)
  if (f.team === 1 && f.player < 0) {
    if (!g.lock) f.inFence = f.fenced = false;
    else { if (!f.inFence && f.x >= g.lock.lo && f.x <= g.lock.hi) f.inFence = true; if (f.inFence) { const want = clamp(f.x, g.lock.lo + 0.5, g.lock.hi - 0.5); if (want === f.x) f.fenced = true; const v = Math.max(0, 1.2 - Math.max(0, f.vx * Math.sign(want - f.x))) * dt; f.x += clamp(want - f.x, -v, v); } }   // and he cannot be pushed out again. Coming in he simply walks; only one who stands on the line is eased over it at 1.2 m/s (7 on top of his walk was a jump of half a metre in three pictures)
  }
  f.z = clamp(f.z, 0.15, DEPTH);
}

// people facing each other off keep a body's width between them, or their faces and gloves merge into one shape
function solid(f) {
  if (f.y > 0.3) return false;
  if (f.state === 'attack') return !moveFor(f).dash;
  return free(f) || f.state === 'hurt' || f.state === 'help';
}
// A group stands in two rows, one on each side of the hero, everybody a man's width from the next (so nobody stands inside another and it is plain who is first).
// The first of each row strikes, the others wait behind him; when one side has two more than the other its last man walks round.
const inRow = (f) => f.group && !['ko', 'down', 'getup', 'held'].includes(f.state) && !f.away;
const friendSide = (up, h) => { const at = (s) => up.some((q) => q !== h && (q.x - h.x) * s > 0.3 && (q.x - h.x) * s < (h.fside === s ? 3 : 2.3) && Math.abs(q.z - h.z) < 0.75), l = at(-1), r = at(1); return h.fside = l === r ? 0 : l ? -1 : 1; };   // where a friend stands beside him there is no room for a row
function groupStep(g) {
  const men = g.fighters.filter((f) => f.group && f.state !== 'ko' && !f.away); if (!men.length) return;
  const up = g.players.filter((p) => p.state !== 'ko' && !p.away); if (!up.length) return;
  const own = !!crew(g), heroOf = (f) => own && up.find((p) => p.id === f.prey) || up.reduce((a, b) => Math.abs(b.x - f.x) < Math.abs(a.x - f.x) ? b : a);
  for (const h of up) {
    const mine = men.filter((f) => heroOf(f) === h), sideOfMan = (f) => f.x < h.x ? -1 : 1, count = (s) => mine.filter((f) => f.flank === s).length + (s === bigSide);
    for (const f of mine) f.flank ??= sideOfMan(f);
    const lo = g.lock ? Math.max(0.6, g.lock.lo + 0.5) : 0.6, hi = g.lock ? Math.min(AREAS[g.area].length - 0.6, g.lock.hi - 0.5) : AREAS[g.area].length - 0.6, end = h.x < lo + 2.2 ? -1 : h.x > hi - 2.2 ? 1 : 0, big = g.fighters.find((f) => KINDS[f.kind].boss && f.state !== 'ko' && !f.away && (!own || f.prey === h.id)), bigSide = big ? big.x < h.x ? -1 : 1 : 0, wall = end || (own ? friendSide(up, h) : 0); if (wall) { for (const f of mine) if (f.flank === wall && (sideOfMan(f) !== wall || (g.lock ? !f.inFence : own && end && (f.x < 0.6 || f.x > AREAS[g.area].length - 0.6)))) f.flank = -wall; }   // no room behind a hero at the end of the street; and a man outside the fence, where he can neither strike nor be reached, walks past him and in
    const over = count(1) - count(-1), walking = mine.some((f) => f.flank !== sideOfMan(f) && f.state !== 'down');
    if (Math.abs(over) > 1 && !walking && !wall) { const s = Math.sign(over), last = mine.filter((f) => f.flank === s && inRow(f) && f.state !== 'attack' && f.state !== 'hurt').sort((a, b) => b.slot - a.slot)[0]; if (last) { last.flank = -s; last.goal = null; } }
    for (const s of [-1, 1]) mine.filter((f) => f.flank === s).sort((a, b) => !inRow(a) - !inRow(b) || (sideOfMan(a) !== s) - (sideOfMan(b) !== s) || Math.abs(a.x - h.x) - Math.abs(b.x - h.x)).forEach((f, i) => { f.slot = i + (s === bigSide); });
  }
}
// what a man of the first street asks for (a guest's copy of the game has only his kind and the street)
export const wayNow = (g, f) => f.way || (f.team === 1 && AREAS[g.area].order && WAYS[f.kind]?.answer) || null;
// who strikes next: the man whose blow is on its way, else the first of a row who is nearest to his turn. Only he shows what he asks for.
export function nextMan(g, me) {
  const now = g.fighters.find((f) => f.id === me.held && wayNow(g, f)) || g.fighters.filter((f) => f.open > 0 && (!crew(g) || f.prey === me.id) && f.state === 'hurt' && Math.abs(f.x - me.x) < 3).sort((a, b) => Math.abs(a.x - me.x) - Math.abs(b.x - me.x))[0]; if (now) return now;   // the answer was right: now it pays
  const own = crew(g), men = g.fighters.filter((f) => f.team === 1 && (!own || f.prey == null || f.prey === me.id) && wayNow(g, f) && f.state !== 'ko' && !['down', 'getup', 'hurt'].includes(f.state) && Math.abs(f.x - me.x) < 4.5), blow = men.filter((f) => f.state === 'attack' && f.t < moveFor(f).b).sort((a, b) => (moveFor(a).a - a.t) - (moveFor(b).a - b.t))[0];
  return blow || men.sort((a, b) => Math.abs(a.x - me.x) - Math.abs(b.x - me.x))[0] || null;
}
// NOBODY STANDS IN SOMEBODY ELSE: each body is an oval on the ground, 0.35 m to each side and 0.30 m deep times his size. Two that touch are eased apart at a walking pace, along the shorter way out.
// Who gives way: never the hero (only spaceStep moves him, against a man in front of him), never one who lies, never one in the middle of a blow, and a man before his leader. A man who gets up is moved off the hero, and those who stand on him make room.
// The last word on where everybody is after a step: nobody runs or flies through a standing man (a charge and a jump kick end at the body), a man inside the wave's lines is not pushed out of them, and all the pushing together never moves anyone more than 9 cm in one step.
const CALM = 0.09;
function calmStep(g, from, dt) {
  const A = AREAS[g.area];
  for (const [f, x0, z0] of from) {
    if (['ko', 'held'].includes(f.state) || f.away || g.zone) continue;
    const m = f.state === 'attack' ? moveFor(f) : null, rush = m && (m.dash || f.move === 'jumpkick');
    if (rush && (!m.dash || f.t >= m.a)) for (const o of g.fighters) {
      if (o.team === f.team || o.away || ['ko', 'held', 'down', 'getup'].includes(o.state) || o.y > 0.9 || f.y > 1.5) continue;
      const s = KINDS[f.kind].size + KINDS[o.kind].size, dir = Math.sign(f.x - x0) || f.face; if (Math.abs(o.z - f.z) > OVAL_Z * s || (o.x - x0) * dir <= 0) continue;
      const stop = o.x - dir * OVAL_X * s * 1.1; if ((f.x - stop) * dir > 0) f.x = (x0 - stop) * dir > 0 ? x0 : stop;
    }
    if (g.lock && f.fenced && f.team === 1 && f.y <= 0.3) { const lo = g.lock.lo + 0.5, hi = g.lock.hi - 0.5; f.x = clamp(f.x, Math.min(x0, lo), Math.max(x0, hi)); }
    if (f.y > 0.3 || rush) continue;
    const dx = f.x - x0, dz = f.z - z0, d = Math.hypot(dx, dz), top = Math.max(CALM, Math.hypot(f.vx, f.vz) * dt);
    if (d > top && d < 1.5) { f.x = x0 + dx * top / d; f.z = z0 + dz * top / d; }
  }
}
const OVAL_X = 0.35, OVAL_Z = 0.3, HARD = {crate: 0.34, barrel: 0.28, planter: 0.34, can: 0.26};   // half the width of the drawn thing, in metres
function bodyStep(g, dt) {
  const lo = 0.6, hi = AREAS[g.area].length - 0.6, U = g.fighters.filter((f) => !f.away && f.y <= 0.3 && !['ko', 'held'].includes(f.state) && f.held == null);
  const yields = (f) => f.player >= 0 || f.state === 'down' || f.state === 'attack' ? 0 : KINDS[f.kind].boss ? 0.15 : f.state === 'hurt' ? 0.5 : 1;
  for (let i = 0; i < U.length; i++) for (let k = i + 1; k < U.length; k++) {
    const a = U[i], b = U[k]; if (a.player >= 0 && b.player >= 0) continue;
    const s = KINDS[a.kind].size + KINDS[b.kind].size, rx = OVAL_X * s, rz = OVAL_Z * s, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx / rx, dz / rz); if (d >= 1) continue;
    const ya = yields(a), yb = yields(b); if (ya + yb === 0) continue;
    let nx = dx / rx, nz = dz / rz; const past = a.roundT > 1 || b.roundT > 1; if (past) nx *= 0.2; if (Math.hypot(nx, nz) < 0.05) nz = (a.id < b.id ? 1 : -1) * 0.05;
    const mid = (a.z + b.z) / 2; if (Math.abs(nz) > Math.abs(nx) && (mid < 0.5 && nz * (yb >= ya ? 1 : -1) < 0 || mid > DEPTH - 0.35 && nz * (yb >= ya ? 1 : -1) > 0)) { nx = (Math.sign(dx) || 1) * 0.5; nz = 0; }   // no room there: sideways
    const n = Math.hypot(nx, nz), v = Math.min(2.4, 0.4 + 6 * (1 - d)) * dt, push = (f, q) => { if (!q) return; f.x = clamp(f.x + nx / n * v * q, Math.min(f.x, lo), Math.max(f.x, hi)); f.z = clamp(f.z + nz / n * v * q, 0.15, DEPTH); };
    push(a, -ya / (ya + yb)); push(b, yb / (ya + yb));
  }
  // a crate, a barrel, a planter and a bin stand where they are drawn: nobody walks through them, one slides round (a jump goes over, a blow or a throw is not held up)
  for (const o of g.objects) if (HARD[o.kind]) for (const f of U) {
    if (f.state === 'down' || f.state === 'attack' || f.state === 'hurt' || f.hold) continue;
    const rx = HARD[o.kind] + 0.26 * KINDS[f.kind].size, rz = 0.24 + 0.2 * KINDS[f.kind].size, dx = f.x - o.x, dz = f.z - o.z, d = Math.hypot(dx / rx, dz / rz); if (d >= 1) continue;
    let nx = dx / rx, nz = dz / rz; if (Math.abs(nz) < 0.35) nz = (o.z < DEPTH / 2 ? 1 : -1) * (nz * (o.z < DEPTH / 2 ? 1 : -1) < -0.15 ? -0.35 : 0.35); if (f.z < 0.3 && nz < 0 || f.z > DEPTH - 0.15 && nz > 0) nz = -nz;
    const n = Math.hypot(nx, nz), v = Math.min(5, 14 * (1 - d) * rx) * dt; f.x = clamp(f.x + nx / n * v, Math.min(f.x, lo), Math.max(f.x, hi)); f.z = clamp(f.z + nz / n * v, 0.15, DEPTH);
  }
}
function spaceStep(g, dt) {
  const lo = 0.6, hi = AREAS[g.area].length - 0.6;
  const row = g.fighters.filter((f) => inRow(f) && f.y <= 0.3);
  for (const f of g.fighters) if (KINDS[f.kind].boss && f.team === 1 && f.state !== 'ko' && (f.x < lo || f.x > hi)) f.x += Math.sign(lo - f.x) * Math.min(3 * dt, Math.abs(f.x - clamp(f.x, lo, hi)));   // nor past the end of the street, where nobody reaches him
  if (row.length) for (const a of g.fighters) if (KINDS[a.kind].boss && !['ko', 'down', 'held'].includes(a.state) && !a.away) for (const b of row) {   // nobody stands inside his leader either
    const dx = b.x - a.x, lap = 0.46 * (KINDS[a.kind].size + KINDS[b.kind].size) - Math.abs(dx); if (lap > 0 && b.state !== 'attack' && Math.sign(dx || 1) === b.flank) b.x = clamp(b.x + b.flank * Math.min(lap, 2.6 * dt), lo, hi);
  }
  for (const a of row) for (const b of row) {   // two men of a group: the one farther back makes room, whatever lane he stands in, because in the picture one would hide the other
    if (a === b || a.slot > b.slot || a.slot === b.slot && a.id > b.id || b.state === 'attack') continue;
    const dx = b.x - a.x, need = 0.46 * (KINDS[a.kind].size + KINDS[b.kind].size), lap = need - Math.abs(dx); if (lap <= 0 || a.flank !== b.flank || a.prey !== b.prey && Math.abs(a.z - b.z) > 0.6) continue;
    b.x = clamp(b.x + b.flank * Math.min(lap, 2.6 * dt), lo, hi);
  }
  for (const a of g.players) {
    if (!solid(a)) continue;
    for (const b of g.fighters) {
      if (b.team === a.team || !solid(b) || Math.abs(a.z - b.z) > 0.6 || b.group && b.roundT > 1 && Math.abs(a.z - b.z) > 0.12) continue;   // he shoulders past in the next lane (bodyStep moves him aside)
      const need = Math.min(1.1, 0.53 * (KINDS[a.kind].size + KINDS[b.kind].size))   /* capped under a jab's reach */, dx = b.x - a.x, lap = need - Math.abs(dx);
      if (lap <= 0) continue;
      const side = dx < 0 ? -1 : 1, push = Math.min(lap + 1e-6, Math.max(lap * 14 * dt, 0.004));
      const ax = clamp(a.x - side * push / 2, lo, hi);
      b.x += side * (push - Math.abs(ax - a.x));   // whatever the wall stops, the other one takes
      a.x = ax;
    }
  }
}

function flyingStep(g, dt) {
  for (const o of g.flying) {
    o.vy -= GRAV * (g.feel ? 1 : 0.55) * dt; o.x += o.vx * dt; o.y += o.vy * dt;
    for (const f of g.fighters) {
      if (g.feel && (o.hops > 0 || o.y <= 0)) continue;   // what rolls along the ground hurts nobody
      if (f.team === o.team || o.hits.includes(f.id) || Math.abs(f.x - o.x) > 0.75 * KINDS[f.kind].size || Math.abs(f.z - o.z) > 0.85 || o.y > 2.6) continue;
      if (damage(g, f, o.dmg, Math.sign(o.vx), 6, true, g.fighters.find((p) => p.id === o.by))) {
        o.hits.push(f.id);
        if (OBJECT_KINDS[o.kind].smash) { o.hp = 0; o.done = true; breakHit(g, {...o, hp: 1}); break; }
      }
    }
    if (g.feel && !o.done) {   // bounces, rolls, lies; turns back at a wave's end
      const len = AREAS[g.area].length, lo = Math.max(0.6, g.lock ? g.lock.lo : 0.6), hi = Math.min(len - 0.6, g.lock ? g.lock.hi : len), thunk = () => g.events.push({type: 'thunk', kind: o.kind, x: o.x, z: o.z});
      if ((o.x < lo && o.vx < 0) || (o.x > hi && o.vx > 0)) { o.x = clamp(o.x, lo, hi); o.vx *= -0.45; thunk(); }
      if (o.y <= 0) {
        o.y = 0; if (o.vy < -2.2 && (o.hops || 0) < 2) { o.vy *= -0.32; o.vx *= 0.62; o.hops = (o.hops || 0) + 1; thunk(); } else o.vy = 0;
        if (o.vy === 0) {
          const stop = (o.kind === 'barrel' || o.kind === 'can' ? 5 : 9) * (wet(g) ? 0.7 : 1) * dt; o.vx = Math.abs(o.vx) <= stop ? 0 : o.vx - Math.sign(o.vx) * stop;
          if (o.vx === 0) { o.done = true; o.hp -= 1; if (o.hp > 0) g.objects.push({id: g.nextId++, kind: o.kind, ...(o.of && {of: o.of}), x: o.x, z: o.z, hp: o.hp}); else breakHit(g, {...o, hp: 1}); }
        }
      }
      continue;
    }
    if (!o.done && (o.y <= 0 || o.x < 0 || o.x > AREAS[g.area].length)) {
      o.done = true;
      o.hp -= OBJECT_KINDS[o.kind].smash ? 9 : 1;
      if (o.hp > 0) g.objects.push({id: g.nextId++, kind: o.kind, ...(o.of && {of: o.of}), x: clamp(o.x, 0.6, AREAS[g.area].length - 0.6), z: o.z, hp: o.hp});
      else breakHit(g, {...o, hp: 1});
      g.events.push({type: 'thunk', kind: o.kind, x: o.x, z: o.z});
    }
  }
  g.flying = g.flying.filter((o) => !o.done);
}

function coinStep(g, dt) {
  for (const c of g.coins) {
    c.t += dt;
    c.vy -= GRAV * dt; c.y += c.vy * dt; c.x += c.vx * dt; c.z = clamp(c.z + c.vz * dt, 0.2, DEPTH);
    c.x = clamp(c.x, 0.6, AREAS[g.area].length - 0.6);
    if (c.y <= 0.15) { c.y = 0.15; c.vy = Math.abs(c.vy) > 3 ? -c.vy * 0.4 : 0; c.vx *= 0.75; c.vz *= 0.75; }
    if (c.t < 0.55) continue;
    for (const p of g.players) {
      if (p.state === 'ko') continue;
      const d = Math.hypot(p.x - c.x, p.z - c.z);
      if (d < 0.75) {
        c.got = true; g.money += c.value;
        if (c.heal) { p.hp = Math.min(maxHp(p), p.hp + c.heal); g.events.push({type: 'eat', x: c.x, z: c.z}); }
        else g.events.push({type: 'coin', x: c.x, z: c.z});
        break;
      }
      if (d < 2.3) { c.x += (p.x - c.x) / d * 6 * dt; c.z += (p.z - c.z) / d * 6 * dt; }
    }
  }
  g.coins = g.coins.filter((c) => !c.got);
}

// how a fight went: points for speed and counters, points off for being hit
export function grade({secs, hurt, parries}) {
  const score = Math.max(100, Math.round(1000 + Math.max(0, 60 - secs) * 15 + parries * 250 - hurt * 4));
  return {score, rank: score >= 1700 ? 'S' : score >= 1250 ? 'A' : score >= 700 ? 'B' : 'C'};
}
// a gang comes in waves of three, three, then the rest. While a wave is up the screen is locked.
export const foesOf = (id) => [...new Set([...(MIX[id]?.who || AREAS[id].order || AREAS[id].gang || []), ...(AREAS[id].boss ? [AREAS[id].boss] : [])])];   // who may come on this street
const waveEnd = (g, n, total) => Math.min(total, (MIX[g.area]?.end || [3, 6]).find((e) => n < e) ?? total);
export const tot = (g, A = AREAS[g.area]) => g.short || A.groups && g.beaten.length ? Math.min(LESSONS, A.total) : A.total;   // ?short=1: a street is three of them, for a round that ends in under a minute
function giveWay(f) { const w = WAYS[f.kind]; if (!w) return; f.way = w.answer; if (w.hp) { f.hp = Math.round(f.hp * w.hp); f.max = f.hp; } }
function sendWay(g, kind, x) {
  const f = makeFighter(g, kind, x, 0.4 + rand(g) * (DEPTH - 0.6)); f.think = 0.8; g.fighters.push(f); g.spawned++;
  giveWay(f);
  const n = crew(g); if (n && !(AREAS[g.area].boss && g.beaten.includes(AREAS[g.area].boss))) { const first = AREAS[g.area].groups && g.spawned <= LESSONS; g.owed += first ? 1 : CREW[n].men - 1; g.moreKind = first ? kind : null; g.moreT = first ? 0.8 : 0.15; }   // on the first street each of the three comes with one of his own kind, later half as many more or nearly twice as many
  return f;
}
function moreStep(g, dt, alive) {   // THE MEN A CREW GETS ON TOP: they come with the group, from both sides, up to seven at once; the rest as soon as somebody falls. They count neither for the street's progress nor for who is next
  g.moreT = Math.max(0, (g.moreT || 0) - dt); const n = crew(g); if (!owed(g) || g.moreT > 0 || alive >= CREW[n].cap) return false;
  const A = AREAS[g.area], xs = g.players.map((p) => p.x), at = (s) => (s < 0 ? Math.min(...xs) : Math.max(...xs)) + s * 10, ok = (s) => at(s) >= -0.5 && at(s) <= A.length + 1.5, of = (k) => g.fighters.filter((f) => f.kind === k && f.team === 1 && f.state !== 'ko').length;
  const who = g.moreKind ? [g.moreKind] : [...new Set(MIX[g.area]?.who || A.order)], kind = who.map((_, i) => who[(i + g.moreN) % who.length]).reduce((a, b) => of(b) < of(a) ? b : a); let side = -(g.groupSide || (g.moreN % 2 ? 1 : -1)); if (!ok(side)) side = -side;
  const f = makeFighter(g, kind, clamp(at(side), -1, A.length + 1), 0.4 + rand(g) * (DEPTH - 0.6)); f.think = 0.8; f.extra = true; g.fighters.push(f); giveWay(f); g.owed--; g.moreN++; g.moreT = 0.15; if (!g.moreKind) { f.group = true; f.flank = side; f.slot = 9; f.payAs = A.gang[g.moreN % A.gang.length]; } g.groupSide = side; return true;
}
function crewPay(g, f, paid) { const c = CREW[crew(g)]; g.change = (g.change || 0) + paid * (f.extra ? f.group ? 0.5 : c.pay - 1 : KINDS[f.kind].boss ? c.pay : 1); const n = Math.floor(g.change + 1e-9); g.change -= n; return n; }   // a man on top carries half (one who comes with the first three a quarter or half); what is less than a coin is paid with the next one
function spawnStep(g, dt) {
  const A = AREAS[g.area];
  const alive = g.fighters.filter((f) => f.team === 1 && f.state !== 'ko').length;
  g.idleT = g.players.some((p) => !['idle', 'hurt', 'down', 'getup', 'ko'].includes(p.state)) ? 0 : (g.idleT || 0) + dt;   // how long the heroes have only stood there
  if (g.short && !g.versus && !g.won && g.spawned >= tot(g, A) && !alive) { g.won = true; g.events.push({type: 'won'}); }   // ?short=1: the first street cleared is the end
  const inGang = A.boss && !g.beaten.includes(A.boss) && !g.bossOut;
  if (inGang) {
    if (crew(g) && moreStep(g, dt, alive)) return;
    if (alive && !g.lock) {
      const up = g.players.filter((p) => p.state !== 'ko');
      if (up.length) { const xs = up.map((p) => p.x), w = crew(g) ? 6.5 - Math.min(2, (Math.max(...xs) - Math.min(...xs)) / 4) : 6.5; g.lock = {lo: Math.min(...xs) - w, hi: Math.max(...xs) + w, to: waveEnd(g, g.spawned - 1, tot(g, A))}; g.fight = {t0: g.t, hurt: 0, parries: 0}; }
    }
    if (g.lock && !alive && g.spawned >= g.lock.to && !owed(g)) {
      g.lock = null; g.rest = MIX[g.area] ? 1.5 : 6;
      if (g.fight) {
        const r = grade({secs: g.t - g.fight.t0, hurt: g.fight.hurt, parries: g.fight.parries});
        g.score += r.score; g.fight = null;
        g.events.push({type: 'rank', ...r});
      }
      if (g.spawned < tot(g, A)) g.events.push({type: 'go'});
    }
    if (g.lock && g.spawned >= g.lock.to) {   // the second group comes running in while the last two of the first still stand; the third waits further up the street
      if (!MIX[g.area] || g.spawned !== MIX[g.area].end[0] || alive > (MIX[g.area].join || 2) + !!crew(g)) return;
      g.lock.to = waveEnd(g, g.spawned, tot(g, A)); g.spawnT = 0;
    }
    if (!g.lock && g.rest > 0) {   // the next wave waits until you have walked on a little, or hung about
      g.rest -= dt;
      if (g.rest > 0) { g.spawnT = Math.max(g.spawnT, 0.4); return; }
    }
  } else g.lock = null;
  g.spawnT -= dt;
  const n4 = crew(g), far = Math.max(...g.players.map((p) => p.x)), back = n4 ? Math.min(...g.players.map((p) => p.x)) : far, at = (s) => (s < 0 ? back : far) + s * 10;
  if (A.boss && !g.beaten.includes(A.boss) && !g.bossOut && g.spawned >= tot(g, A) && !alive && !owed(g)) {
    g.bossOut = true;
    const b = makeFighter(g, A.boss, far + 7 > A.length + 1 ? back - 7 : Math.max(4, far + 7), 2.2);   // at the far end of the street he comes from behind: there is no ground for him past the wall
    b.think = 1.2; g.fighters.push(b);
    if (g.players.length > 1) { b.hp = Math.round(b.hp * (n4 ? CREW[n4].lead : 1.5)); b.max = b.hp; }
    b.max = b.hp;
    if (g.wounds[A.boss] != null) b.hp = Math.min(b.max, Math.round(b.max * (g.wounds[A.boss] + 0.08)));   // a rematch: they have only caught a little of their breath
    for (const p of g.players) if (p.state !== 'ko') p.hp = Math.min(maxHp(p), p.hp + Math.round(maxHp(p) * 0.4));
    g.events.push({type: 'boss', kind: A.boss});
    return;
  }
  if (g.bossOut && alive) return;
  // a gang whose leader is down only sends stragglers
  const cleared = !A.boss || g.beaten.includes(A.boss);
  if (n4 && A.groups && (moreStep(g, dt, alive) || alive >= CREW[n4].cap || owed(g) && !alive)) return;
  if (A.groups && g.spawned >= LESSONS && g.spawned < tot(g, A)) {
    const n = g.spawned - LESSONS;
    if (n % A.groups === 0 && alive) { g.spawnT = 2.2; return; }   // a breath between two groups
    if (g.spawnT > 0) return;
    let side = n % A.groups ? -g.groupSide : rand(g) < 0.7 ? 1 : -1;
    if (side < 0 && far < 3) side = 1; if (side > 0 && far > A.length - 3) side = -1;
    const f = sendWay(g, GROUPS[n % GROUPS.length], clamp(at(side), -1, A.length + 1)); f.group = true; f.flank = side; f.slot = 9; g.groupSide = side; g.spawnT = g.spawned === tot(g, A) ? 8 : 0.3;
    return;
  }
  const mix = !cleared && MIX[g.area];
  if (mix) {   // a group from both sides, then a breath
    const n = g.spawned, end = waveEnd(g, g.lock ? n - 1 : n, tot(g, A)); if (g.spawnT > 0 || n >= tot(g, A) || alive >= (n4 ? CREW[n4].cap : 6) || alive && n >= end) return;
    let side = alive ? -(g.groupSide || 1) : rand(g) < 0.65 ? 1 : -1; if (at(side) < 0) side = 1; if (at(side) > A.length + 2) side = -1;
    if (at(side) < 0 || at(side) > A.length + 2) side = far < A.length / 2 ? 1 : -1;
    const payAs = A.gang[Math.floor(rand(g) * A.gang.length)], f = sendWay(g, mix.who[n % mix.who.length], at(side)); f.group = true; f.flank = side; f.slot = 9; f.payAs = payAs; g.groupSide = side; g.spawnT = g.spawned < end ? 0.15 : 1.5;
    return;
  }
  if (A.groups && !g.versus && !g.beaten.length && g.spawned >= tot(g, A)) return;   // the first street is won: quiet for the shops and the doors
  const cap = cleared && A.boss ? 1 : Math.min(A.max, 1 + Math.floor(g.spawned / 3));   // one at a time, then pairs, then the crowd
  if (alive >= cap || g.spawnT > 0 || (!cleared && g.spawned >= tot(g, A))) return;
  const draw = A.gang[Math.floor(rand(g) * A.gang.length)], kind = A.order?.[g.spawned] || draw;   // the first street brings one of each before it mixes them
  let side = rand(g) < 0.65 ? 1 : -1;
  if (at(side) < 0) side = 1;
  if (at(side) > A.length + 2) side = -1;
  sendWay(g, kind, at(side));
  g.spawnT = cleared ? 9 : A.boss ? 1.5 : g.spawned >= tot(g, A) ? 8 : 3;
}

const NO_INPUT = {};
export function step(g, dt, inputs) {
  g.events = [];
  if (g.over) return g;
  if (g.four && !g.versus && !g.door && g.players.length > 1) inputs = towInputs(g, inputs, g.hitstop > 0 ? 0 : dt);
  if (g.feel) g.players.forEach((p, i) => { p.stick = {...inputs[i]}; });
  if (g.hitstop > 0 && g.feel) {   // every press counts, with its direction
    g.hitstop -= dt;
    g.players.forEach((p, i) => {
      const q = inputs[i] || NO_INPUT; if (p.state === 'down' || p.state === 'getup') { rising(g, p, q); p.prev = {...q}; return; }
      for (const k of ['punch', 'kick', 'jump', 'grab', 'special']) if (q[k] && !p.prev[k]) p.buffer = {k, t: 0.25, dir: sideOf(q.x), dx: q.x || 0, at: g.t};
      if (q.move && q.move !== p.prev.move && MOVES[q.move]) p.buffer = {k: 'move', move: q.move, t: 0.25, dir: sideOf(q.x), dx: q.x || 0, at: g.t};
      if (!q.block && p.prev.block) p.blockOff = g.t; if (q.block && !p.prev.block && g.t - (p.blockOff ?? -9) > 0.15) p.tapT = 0.25; if (Math.abs(q.z || 0) > 0.5 && Math.abs(p.prev.z || 0) <= 0.5) p.stepT = 0.15; p.prev = {...q};
    });
    return g;
  }
  if (g.hitstop > 0) {
    g.hitstop -= dt;
    g.players.forEach((p, i) => {   // presses during the freeze are kept
      const inp = inputs[i] || NO_INPUT;
      for (const k of ['punch', 'kick', 'jump', 'grab', 'special']) if (inp[k] && !p.prev[k]) p.buffer = {k, t: 0.18};
      if (inp.move && inp.move !== p.prev.move && MOVES[inp.move]) p.buffer = {k: 'move', move: inp.move, t: 0.25, dir: sideOf(inp.x), dx: inp.x || 0};   // the six default buttons are 'move' presses: kept through the freeze too (SUDS-6)
      p.prev = {...inp};
    });
    return g;
  }
  const real = dt; let hdt = dt, wdt = dt;
  if (g.zone) { wdt = dt * 0.25; hdt = dt * 0.7; g.zone.left -= real; g.zone.age = (g.zone.age || 0) + real; if (g.zone.age >= 9) g.zone.left = 0; }   // at most 9 s real time, however many new strikes   // THE ZONE: the world at a quarter speed, Suds at 0.7: faster than all of them
  if (g.door) { g.dtLast = dt; g.t += dt; doorStep(g, dt, inputs); for (const f of g.fighters) if (f.team === 1) { f.vx = f.vz = 0; } return g; }
  g.dtLast = dt; g.t += dt;
  g.players.forEach((p, i) => {
    const inp = inputs[i] || NO_INPUT;
    if (p.state !== 'ko') act(g, p, inp);
    p.prev = {...inp};
  });
  if (g.zone) {
    const h = g.fighters.find((o) => o.id === g.zone.id), z = g.zone;
    if (h) {
      if (z.held) zoneKeep(g, h);
      else if (z.catchT != null) { z.catchT -= real; if (z.catchT <= 0) { z.catchT = null; const nx = zoneFoes(g, z.last).sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0] || zoneFoes(g, null)[0]; if (nx) { zoneCatch(g, h, nx); } } }
      else if (z.last != null) { z.lastT += real; if (z.lastT > 0.35) { const nx = zoneFoes(g, z.last)[0] || zoneFoes(g, null)[0]; if (nx) zoneCatch(g, h, nx); } }
      for (const o of g.fighters) if (o.team === 1 && o.state !== 'ko' && o.id !== z.held && o.state === 'down' && o.y > 0.05) o.vx *= Math.exp(-3 * real);
      // the next foe is drawn in: 1.5 m behind Suds (so the other side of the held one), never out by the buttons
      const nxt = zoneFoes(g, z.held).filter((o) => o.state !== 'down' || o.y <= 0.05).sort((a2, b2) => Math.abs(a2.x - h.x) - Math.abs(b2.x - h.x))[0];
      if (nxt && z.held) { const tx = h.x - h.face * 1.5, k = 1 - Math.exp(-3 * real); nxt.x += (tx - nxt.x) * k; nxt.z += (h.z - nxt.z) * k; nxt.vx = nxt.vz = 0; nxt.goal = null; nxt.frozen = true; if (nxt.state !== 'idle' && nxt.state !== 'hurt') { set(nxt, 'idle'); } }
      // nothing pressed for 1.2 s: time comes back at once and the rest of the meter is kept
      const inp0 = inputs[Math.max(0, g.players.findIndex((q) => q.id === z.id))] || NO_INPUT; z.idleP = (inp0.move || inp0.punch || inp0.kick || inp0.jump || inp0.grab || inp0.special || inp0.block) ? 0 : (z.idleP || 0) + real;
      if (z.idleP >= 1.2) { h.meter = Math.min(1, Math.max(0, z.left / 6)); z.keepMeter = true; z.left = 0; }
    }
  }
  if (crew(g)) huntStep(g, dt);
  groupStep(g);
  for (const f of g.fighters) if (f.team === 1) think(g, f, wdt);
  // damage() and spawns add events while we walk the list, never fighters
  const from = g.fighters.map((f) => [f, f.x, f.z]);
  for (const f of g.fighters) fighterStep(g, f, f.player >= 0 ? hdt : wdt);
  spaceStep(g, wdt); bodyStep(g, wdt); calmStep(g, from, dt); if (crew(g)) spanStep(g, from);
  flyingStep(g, wdt);
  coinStep(g, wdt);
  if (g.zone && (g.zone.left <= 0 || !g.fighters.some((o) => o.team === 1 && o.state !== 'ko') || g.players.every((p) => p.state === 'ko'))) endZone(g);
  g.fighters = g.fighters.filter((f) => !(f.team === 1 && f.state === 'ko' && f.t > 4.5));
  if (g.versus) { versusStep(g, dt); return g; }
  if (!g.zone) spawnStep(g, dt);
  if (g.players.every((p) => p.state === 'ko' || p.away) && g.players.some((p) => p.state === 'ko')) {
    if (Math.min(...g.players.filter((p) => !p.away).map((p) => p.t)) > 2) { g.over = true; g.events.push({type: 'over'}); }
  }
  // walking into a door takes everyone to the next street
  if (g.area === 'spin' && !g.versus && !g.progress.cleared && g.spawned && streetCleared(g)) g.progress.cleared = 1;
  if (mustClear(g) && [1, 2, LESSONS, LESSONS + AREAS.spin.groups].includes(g.progress.spin) && !g.fighters.some((f) => f.team === 1 && f.state !== 'ko')) g.entryMoney = g.money;   // the street goes on from here after a knock-out or a loaded save, so what he has picked up so far is his
  const A = AREAS[g.area];
  const up = g.players.filter((p) => p.state !== 'ko');
  if (up.length && !g.door) {
    for (const d of doorsOf(g.area)) {
      const key = g.area + ':' + d.side, shut = doorShut(g, d) || !areaOpen(g, d.to), od = (g.doorOpenT ||= {});
      if (shut) od[key] = 0; else { const was = od[key] === undefined ? 99 : od[key]; od[key] = was + dt; if (was < 0.001) g.events.push({type: 'shutterUp', x: d.x, side: d.side}); }   // the shutter has been rising: nobody passes before it is up (1.0 s)
      const lead = up.find((p) => (d.side > 0 ? p.x >= d.x - 0.7 : p.x <= d.x + 0.7) && (inputs[p.player]?.x || 0) * d.side > 0.3);
      if (!lead || foeNear(g, lead, 4)) continue;   // a step back in a fight does not take him out of the street
      if (!shut && od[key] < 1.0) continue;
      if (!areaOpen(g, d.to)) { if (!g.lockedSaid || g.t - g.lockedSaid > 3) { g.lockedSaid = g.t; g.events.push({type: 'locked', id: d.to}); } }
      else if (doorShut(g, d)) { if (!g.shutSaid || g.t - g.shutSaid > 1.5) { g.shutSaid = g.t; g.events.push({type: 'shutter', x: d.x, side: d.side, rattle: true, why: g.fighters.some((f) => f.team === 1 && f.state !== 'ko') ? 'Fight first' : 'More coming'}); } }
      else startDoor(g, g.area, d);
    }
  }
  return g;
}

// after a knock-out: back on your feet at Nana's, a third of the quarters gone
// the "You went down" panel is held back only while the ending is on its way or on screen; g.won stays true after the ending, and a later knock-out must still end the run (g.over freezes step())
export function overPanelAllowed(mode, wonPending) { return !(mode === 'won' || wonPending); }
// "Keep brawling" after the ending (or "Keep playing" on the leave card): if the run is over, get back up first, or step() stays frozen
export function keepGoing(g) { if (g.over) { revive(g); return true; } return false; }
// the health bar fraction: a foe in Ledger Row or Starch Tower is spawned with 1.8x / 2x hp and keeps that as f.max, so divide by f.max (maxHp() alone starts the bar at 1.8)
export const hpFrac = (f) => Math.max(0, f.hp / (f.max || maxHp(f)));
// the "!" over a winding-up foe: it stays until the blow can land (moveFor's wind-up, not the shorter base move), red for what cannot be blocked
export const warnLive = (f) => f.team === 1 && f.state === 'attack' && !!MOVES[f.move] && f.t < moveFor(f).a + 0.04;
export const warnHard = (f) => f.move === 'charge' || f.move === 'slam' || f.move === 'breaker';
export function revive(g) {
  g.over = false;
  for (const f of g.fighters) if (KINDS[f.kind].boss && f.state !== 'ko') { g.wounds[f.kind] = f.hp / (f.max || maxHp(f)); if (!g.versus) g.progress['lost_' + f.kind] = (g.progress['lost_' + f.kind] || 0) + 1; }
  g.money -= Math.floor(g.money / 3);
  for (const p of g.players) { p.hp = maxHp(p); p.limbs = freshLimbs(p); p.state = 'idle'; p.t = 0; p.hold = null; p.held = null; p.move = null; p.y = 0; p.vx = p.vy = p.vz = 0; p.takeoff = 0; p.landT = 0; p.buffer = null; p.comboT = 0; p.inv = 1; p.grey = 0; p.aimSide = 0; }   // nothing from the last fight (a jump, a buffered press) carries into the next
  enterArea(g, 'spin', AREAS.spin.rest);
  if (!mustClear(g) && !g.beaten.length) g.spawned = tot(g);   // the street is won: he walks straight back to where he fell
}
