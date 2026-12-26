import {XPT, LV_MAX} from './moba.js';
// pit-bets (RJ 2026-12-10: "at the beginning of the match you have to place your bets. It's a fighting pit game as well.")
// The pure rules of the pit: the five bets, their odds, how a fight is settled, and the crowd's favour meter. No DOM, no sim writes:
// betsui.js draws it and main.js feeds it the same snapshots the HUD reads, so a bet can never change a fight (online stays in step).
// Every number here is authored for this game (nothing ported); bets.test.mjs proves the maths and calibrates the thresholds on real sim fights.

export const STAKE_STEP = 10;                       // one chip
export const TIMES = [30, 45, 60, 90];            // WIN UNDER: seconds
export const COMBOS = [15, 30, 50, 80];              // TOP COMBO: hits strung together
export const COMBO_GAP = 0.6;                       // s between two hits of one string
export const HIT_MIN = 0.0015;                      // a boss HP drop of at least this share of max HP counts as a hit (burn ticks do not)
export const PIT_STAKES = {                         // what each bet is, and the odds table of its parameter (a multiplier on the stake)
  win:      {name: 'WIN',          text: 'Put the boss down',                   base: 1.5},
  fast:     {name: 'WIN UNDER',    text: 'Put the boss down before the clock',  table: {30: 3.6, 45: 2.7, 60: 2.0, 90: 1.6}, unit: 's'},
  clean:    {name: 'NO DEATHS',    text: 'Win without anyone going down',       base: 2.2},
  combo:    {name: 'TOP COMBO',    text: 'String this many hits together',      table: {15: 1.4, 30: 1.9, 50: 2.7, 80: 4.2}, unit: ' hits'},
  finisher: {name: 'FINISHER KILL', text: 'Land the last blow with a heavy or a special', base: 2.1},
};
export const BET_ORDER = ['win', 'fast', 'clean', 'combo', 'finisher'];
export const THREAT = ['LIGHT', 'MODERATE', 'HEAVY', 'BRUTAL', 'DEADLY'];   // by the boss's stars (1..5)
export const threatOf = stars => THREAT[Math.max(0, Math.min(THREAT.length - 1, stars - 1))];

// the multiplier a winning bet pays on its stake: a harder boss pays more, a higher player level pays a little less (the house learns you)
export function multiplier(type, param, stars, level) {
 const def = PIT_STAKES[type]; if (!def) throw new Error('bets: unknown bet ' + type);
 if (!(stars >= 1) || !(level >= 1)) throw new Error('bets: multiplier needs stars>=1 and level>=1, got ' + stars + ',' + level);
 let base = def.base;
 if (def.table) { base = def.table[param]; if (base == null) throw new Error('bets: ' + type + ' has no odds for ' + param); }
 const diff = 0.8 + 0.1 * stars, house = Math.max(0.7, 1.12 - 0.006 * (level - 1));
 return Math.max(1.1, Math.round(base * diff * house * 20) / 20);
}
export const defaultParam = type => type === 'fast' ? 60 : type === 'combo' ? 30 : null;
export const paramList = type => type === 'fast' ? TIMES : type === 'combo' ? COMBOS : null;

// how many coins can still go on one bet: the wallet minus every other bet's stake
export function stakeCap(wallet, others) { return Math.max(0, Math.floor(wallet) - Math.max(0, Math.floor(others))); }
export function nudgeStake(cur, dir, cap) {          // a +/- chip: one step, kept inside 0..cap (a cap that is not a multiple of the step is reachable)
 const v = cur + dir * STAKE_STEP; return Math.max(0, Math.min(cap, dir > 0 && v > cap ? cap : v));
}
export const slipTotal = slip => slip.bets.reduce((a, b) => a + b.stake, 0);

// the slip: the bets a player placed. A bet with stake 0 is not on the slip.
export function makeSlip(rows, stars, level) {
 const bets = rows.filter(r => r.stake > 0).map(r => ({type: r.type, param: r.param ?? null, stake: r.stake, mult: multiplier(r.type, r.param ?? null, stars, level)}));
 return {bets};
}
export function holds(bet, res) {
 switch (bet.type) {
  case 'win': return !!res.win;
  case 'fast': return !!res.win && res.el < bet.param;
  case 'clean': return !!res.win && res.deaths === 0;
  case 'combo': return res.topCombo >= bet.param;
  case 'finisher': return !!res.win && !!res.finisher;
 }
 throw new Error('bets: unknown bet ' + bet.type);
}
// settle a finished fight: each bet pays floor(stake * mult) back on a win and nothing on a loss (the stake left the wallet when the slip was placed)
export function settle(slip, res) {
 const rows = slip.bets.map(b => {const won = holds(b, res); return {...b, won, payout: won ? Math.floor(b.stake * b.mult) : 0};});
 const payout = rows.reduce((a, r) => a + r.payout, 0), staked = slipTotal(slip);
 return {rows, payout, staked, net: payout - staked};
}

// ---- reading a fight from snapshots (local and online alike: nothing here touches the sim) ----
const isBig = a => !!a && !(a.k === 'atk' && (a.v || 0) < 2);   // a heavy swing or any special: the finisher kinds
export function createTracker(myIds) {
 const T = {myIds, topCombo: 0, combo: 0, comboT: 99, hits: 0, deaths: 0, downSeen: {}, hp: null, myHp: {}, finisher: false, dead: false, prevBig: false, prevAct: false, tm: 0, lastHit: -99,
  ev: []};   // ev: what the pit should react to this frame ('hit','string','team','down','hurt','kill')
 T.feed = (s, dt) => {
  T.ev.length = 0; const b = s.b, mine = s.h.filter(h => myIds.includes(h.id)), big = mine.some(h => isBig(h.act));
  const hpNow = b.hp;
  const lb = b.lb, mineActing = lb ? myIds.includes(lb[0]) : mine.some(h => h.act) || T.prevAct;   // review 49: the sim names who landed the last blow
  if (T.hp != null && hpNow < T.hp - b.max * HIT_MIN && mineActing) {
   T.comboT = 0; T.combo++; T.hits++; T.lastHit = s.el; T.ev.push('hit');
   if (T.combo > T.topCombo) T.topCombo = T.combo;
   if (T.combo % 5 === 0) T.ev.push('string');
   if (hpNow <= 0 && !T.dead) { T.dead = true; T.finisher = lb ? lb[1] === 1 && myIds.includes(lb[0]) : big || T.prevBig; T.ev.push('kill'); }
  }
  if (hpNow <= 0 && T.hp != null && T.hp > 0 && !T.dead && mineActing) { T.dead = true; T.finisher = lb ? lb[1] === 1 && myIds.includes(lb[0]) : big || T.prevBig; T.ev.push('kill'); }   // review 49: a last blow smaller than a hit's minimum (the end of a flurry) still kills
  T.comboT += dt; if (T.comboT > COMBO_GAP) T.combo = 0;
  for (const h of mine) {
   if (h.down && !T.downSeen[h.id]) { T.downSeen[h.id] = true; T.deaths++; T.ev.push('down'); }
   if (!h.down) T.downSeen[h.id] = false;
   if (T.myHp[h.id] != null && h.hp < T.myHp[h.id] - 0.5) { T.combo = 0; T.ev.push('hurt'); }
   T.myHp[h.id] = h.hp;
  }
  if ((s.tm || 0) > T.tm) { T.ev.push('team'); } T.tm = s.tm || 0;
  T.hp = hpNow; T.prevBig = big; T.prevAct = mine.some(h => h.act);
 };
 T.result = s => ({win: !!s.win, el: s.el, deaths: T.deaths, topCombo: T.topCombo, finisher: T.finisher});
 return T;
}

// ---- the crowd's favour: 0..100, rises with style, falls with passivity ----
export const FAVOUR = {hit: 1.0, string: 5, team: 14, counter: 12, juggle: 10, down: -18, passiveAfter: 2.0, drain: 5, deepAfter: 5.0, deepDrain: 11, throwAt: 85, afterThrow: 35, cooldown: 14};
export function createFavour() {
 const F = {v: 20, idle: 0, cd: 6, throws: 0, calls: []};   // calls: announcer lines the UI should show this frame
 F.add = (k) => {F.v = Math.max(0, Math.min(100, F.v + FAVOUR[k])); F.idle = 0;};
 F.event = (ev) => {for (const e of ev) if (typeof FAVOUR[e] === 'number') {F.v = Math.max(0, Math.min(100, F.v + FAVOUR[e])); if (FAVOUR[e] > 0) F.idle = 0;}};
 // returns 'pouch' | 'heal' | null: the crowd throws when it loves the fight and the last throw was a while ago. hurt: the weakest own hero's HP share
 F.tick = (dt, hurt) => {
  F.idle += dt; F.cd -= dt;
  if (F.idle > FAVOUR.passiveAfter) F.v = Math.max(0, F.v - (F.idle > FAVOUR.deepAfter ? FAVOUR.deepDrain : FAVOUR.drain) * dt);
  if (F.v >= FAVOUR.throwAt && F.cd <= 0) {F.v = FAVOUR.afterThrow; F.cd = FAVOUR.cooldown; F.throws++; return hurt < 0.6 ? 'heal' : 'pouch';}
  return null;
 };
 return F;
}
export const POUCH_COINS = 15, HEAL_SHARE = 0.3;

// ---- the pit announcer: authored lines per moment, picked by a counter so a moment never repeats back to back ----
export const CALLS = {
 open:   ['Place your bets, pit fans!', 'The pit is open. Gold on the table!', 'Step up, step up, the odds will not wait!'],
 first:  ['FIRST BLOOD!', 'First blood to the pit!'],
 string: ['WHAT A STRING!', 'They are not letting go!', 'Nobody lands it like that!'],
 team:   ['TOGETHER! The crowd loves a team!', 'That is how you fight as two!'],
 phase:  ['The boss is cracking!', 'Something just broke loose!'],
 near:   ['Down to a thread, hold on!', 'One more hit and it is over!'],
 comeback: ['WHAT A COMEBACK!', 'They were gone, they are BACK!'],
 throw:  ['The crowd is throwing in!', 'A gift from the stands!'],
};
export const callLine = (kind, n) => { const l = CALLS[kind]; if (!l) throw new Error('bets: no call ' + kind); return l[n % l.length]; };

// the lines a player reads on the results screen
export const rowLabel = r => PIT_STAKES[r.type].name + (r.param != null ? ' ' + r.param + PIT_STAKES[r.type].unit : '');

// ---- the results card's per-hero XP bars (pit-hall (d)): each of your heroes' in-fight level and XP, filled in segments so a level-up shows as a flash ----
// A hero's level spans XPT[lv-1] .. XPT[lv] (moba.js); the top level is a full bar.
export const heroFrac = (lv, xp) => lv >= LV_MAX ? 1 : Math.max(0, Math.min(1, (xp - XPT[lv - 1]) / (XPT[lv] - XPT[lv - 1])));
// from {lv,xp} to {lv,xp}: the fills in order. A segment that reaches 1 carries up: the level the flash announces. xp going backwards is an error.
export function xpSegments(from, to) {
 if (to.xp < from.xp || to.lv < from.lv) throw new Error('xpSegments: a hero cannot lose XP (' + JSON.stringify(from) + ' -> ' + JSON.stringify(to) + ')');
 const out = []; let lv = from.lv, a = heroFrac(from.lv, from.xp);
 while (lv < to.lv) { out.push({lv, a, b: 1, up: lv + 1}); lv++; a = 0; }
 out.push({lv, a, b: heroFrac(to.lv, to.xp), up: null}); return out;
}

// end-hero-bar-blank: what a hero's row on the result card says was earned in this fight; from and to are {lv, xp}
export const heroGain = (from, to) => Math.round(to.xp - from.xp);
export const heroGainText = n => `+${n} XP`;
// end-hero-level-gain: what levels gave, read from the hero's own max HP and mana at the step where the level rose (a shop or talent rise is not a level's)
export function noteLevel(rec, h) {
 if (rec.at && h.lv > rec.at.lv) { rec.hp = (rec.hp || 0) + Math.max(0, h.maxHp - rec.at.mh); rec.mana = (rec.mana || 0) + Math.max(0, h.mm - rec.at.mm); }
 rec.at = {lv: h.lv, mh: h.maxHp, mm: h.mm};
}
export const gainWords = (hp, mana) => [Math.round(hp) > 0 ? '+' + Math.round(hp) + ' HP' : '', Math.round(mana) > 0 ? '+' + Math.round(mana) + ' MANA' : ''].filter(Boolean).join(' ');
// end-hero-xp-numbers: progress inside the level, written like the PLAYER row; floored so it never reads full before the level is gained
export const heroProgressText = (lv, xp) => lv >= LV_MAX ? 'MAX' : `${Math.floor(xp - XPT[lv - 1])} / ${XPT[lv] - XPT[lv - 1]} XP`;

// ---- UC-SBF32 1: the slip for the NEXT fight, placed at the Pit in the lobby and kept in the save (save.data.next.slip) ----
// The stake leaves the wallet when the slip is placed (as it always did); re-placing first returns the old slip's stake in full; cancelling a
// slip that has not been fought returns its stake in full. Nothing else moves coins. `wallet` is wallet.js's adapter (get / add / spend).
// rows: [{type, param, stake}] as the card edits them; boss: the boss id; stars: its stars; level: the player's level when placing.
export function placeNext(next, wallet, {rows, boss, stars, level}) {
 if (typeof boss !== 'string' || !boss) throw new Error('bets: a slip needs a boss');
 const sl = makeSlip(rows, stars, level); if (!sl.bets.length) throw new Error('bets: an empty slip is not placed (cancel it instead)');
 const back = next.slip ? slipTotal(next.slip) : 0, want = slipTotal(sl);
 if (want > wallet.get() + back) throw new Error('bets: the slip stakes ' + want + ' and the purse holds ' + (wallet.get() + back));
 if (back) wallet.add(back, 'pit slip replaced');
 wallet.spend(want, 'pit bet stake');
 next.slip = {boss, bets: sl.bets}; return next.slip;
}
export function cancelNext(next, wallet) {
 if (!next.slip) return 0; const back = slipTotal(next.slip); next.slip = null;
 wallet.add(back, 'pit slip cancelled'); return back;
}
// the slip a fight against `bossId` takes: the saved one when it names that boss (and it is then spent from the save), else none
export function takeNext(next, bossId) {
 const sl = next.slip; if (!sl || sl.boss !== bossId) return null;
 next.slip = null; return {bets: sl.bets.map(b => ({...b}))};
}
// the rows the card opens on: the saved slip's own bets when it names this boss, else every bet at its default with no stake
export function rowsFor(next, bossId) {
 const sl = next.slip && next.slip.boss === bossId ? next.slip : null;
 return BET_ORDER.map(t => { const b = sl && sl.bets.find(x => x.type === t); return {type: t, param: b ? b.param : defaultParam(t), stake: b ? b.stake : 0}; });
}
// the chip text: '2 BETS · 40 ON KNIGHT' (bossName: id -> shown name)
export function slipChip(next, bossName) {
 const sl = next && next.slip; if (!sl) return '';
 return sl.bets.length + ' BET' + (sl.bets.length > 1 ? 'S' : '') + ' · ' + slipTotal(sl) + ' ON ' + String(bossName(sl.boss)).toUpperCase();
}
