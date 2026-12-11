// pit-hall (RJ 2026-12-10 follow-up): the GAME HALL in the lobby hub and the TRAINER. Quick coin games that wager the same wallet as the pit bets
// (coin flip, hi-lo, slots), and a trainer that sells a little early levelling. Pure rules, no DOM: hallui.js draws it, hall.test.mjs proves the
// coin maths (exact odds by enumeration, the wager clamp, the trainer's price table). Every number is authored for this game.
import {xpToNext, LEVEL_CAP, titleFor, ringFor} from './progress.js';

// ---- the wager clamp: a play is at least MIN, at most MAX, in steps, and never more than the wallet holds ----
export const WAGER = {min: 5, max: 200, step: 5};
export const clampWager = (want, wallet) => {
 if (!Number.isFinite(want) || !Number.isFinite(wallet)) throw new Error('clampWager: not numbers ' + want + ',' + wallet);
 if (wallet < WAGER.min) return 0;                                         // a purse under the minimum cannot play
 const w = Math.max(WAGER.min, Math.min(Math.floor(want), Math.floor(wallet), WAGER.max));
 return w - (w % WAGER.step) || WAGER.min;                                  // down to a whole step (never below the minimum)
};
export const nudgeWager = (cur, dir, wallet) => clampWager(cur + dir * WAGER.step, wallet);

// ---- COIN FLIP: even odds, the hall keeps a little: a win returns floor(1.9 x wager) ----
export const FLIP_PAYS = 1.9;
export function coinFlip(rng, guess, wager) {
 if (guess !== 'heads' && guess !== 'tails') throw new Error('coinFlip: guess heads or tails, got ' + guess);
 const face = rng() < 0.5 ? 'heads' : 'tails', won = face === guess;
 return {face, won, payout: won ? Math.floor(wager * FLIP_PAYS) : 0};
}

// ---- HI-LO: a card 1..13 is shown; guess whether the next is higher or lower (a tie loses). The fair price scaled by the hall's cut (95 %), in 0.05 steps ----
export const HILO_RTP = 0.95;
export function hiloOdds(card, guess) {
 if (!(card >= 1 && card <= 13)) throw new Error('hiloOdds: card 1..13, got ' + card);
 const n = guess === 'hi' ? 13 - card : guess === 'lo' ? card - 1 : NaN;
 if (Number.isNaN(n)) throw new Error('hiloOdds: guess hi or lo, got ' + guess);
 if (n === 0) return null;                                                  // nothing can beat a king / go under an ace: not offered
 return {ways: n, of: 13, mult: Math.floor(HILO_RTP * 13 / n * 20) / 20};
}
export function hiloPlay(rng, card, guess, wager) {
 const o = hiloOdds(card, guess); if (!o) throw new Error('hiloPlay: ' + guess + ' on ' + card + ' cannot win');
 const next = 1 + Math.floor(rng() * 13), won = guess === 'hi' ? next > card : next < card;
 return {next, won, mult: o.mult, payout: won ? Math.floor(wager * o.mult) : 0};
}
export const hiloDeal = rng => 1 + Math.floor(rng() * 13);
export const RANK = c => c === 1 ? 'A' : c === 11 ? 'J' : c === 12 ? 'Q' : c === 13 ? 'K' : String(c);

// ---- SLOTS: three reels of the same ten stops. Pays by what lines up; the table's return is computed by enumerating all 1000 stops (hall.test.mjs) ----
export const STRIP = ['cherry', 'cherry', 'cherry', 'cherry', 'bell', 'bell', 'bar', 'bar', 'gem', 'seven'];
export const SYM = {cherry: '\u{1F352}', bell: '\u{1F514}', bar: '\u25A4', gem: '\u{1F48E}', seven: '7'};
export const PAYTABLE = {seven: 40, gem: 18, bar: 9, bell: 6, cherry: 4};   // three of a kind, x the wager
export const TWO_CHERRIES = 1, ONE_CHERRY = 0.5;
export function slotsPay(r) {   // r: three symbols -> the multiplier of the wager
 if (r.length !== 3) throw new Error('slotsPay: three reels');
 if (r[0] === r[1] && r[1] === r[2]) { const m = PAYTABLE[r[0]]; if (m == null) throw new Error('slotsPay: unknown symbol ' + r[0]); return m; }
 const c = r.filter(x => x === 'cherry').length; return c === 2 ? TWO_CHERRIES : c === 1 ? ONE_CHERRY : 0;
}
export function slotsSpin(rng, wager) {
 const reels = [0, 1, 2].map(() => STRIP[Math.floor(rng() * STRIP.length)]), mult = slotsPay(reels);
 return {reels, mult, won: mult > 0, payout: Math.floor(wager * mult)};
}
export function slotsReturn() {   // the exact expected return per coin staked
 let t = 0; for (const a of STRIP) for (const b of STRIP) for (const c of STRIP) t += slotsPay([a, b, c]); return t / STRIP.length ** 3;
}

// ---- TRAINER: coins buy one level at a time, but only up to TRAIN_CAP, so the long road (levels 13..50) is still earned in fights ----
// One level costs TRAIN_RATE coins per XP it would take to earn it (xpToNext(level)). A fight pays ~225 XP at the start, so a level is ~1.1 fights of XP;
// at 1.5 coins per XP the trainer asks 180 coins for 1 -> 2, and 7x that near the cap, where a coin is a fight's worth of winnings and more.
export const TRAIN_CAP = 12, TRAIN_RATE = 1.5;
export const trainCost = level => {
 if (!Number.isInteger(level) || level < 1) throw new Error('trainCost: level >= 1, got ' + level);
 return Math.round(xpToNext(level) * TRAIN_RATE);
};
// what the trainer offers a profile: {cost, from, to} or {why} when it is closed to this player (the reason is shown, never silent)
export function trainOffer(p) {
 if (p.level >= TRAIN_CAP) return {why: p.level >= LEVEL_CAP ? 'You are at the top level.' : `The trainer only takes you to level ${TRAIN_CAP}. Past that, fights make you.`};
 const cost = trainCost(p.level);
 return p.coins >= cost ? {cost, from: p.level, to: p.level + 1} : {cost, from: p.level, to: p.level + 1, why: `You need ${cost - p.coins} more coins.`};
}
export const trainTotalToCap = () => { let t = 0; for (let l = 1; l < TRAIN_CAP; l++) t += trainCost(l); return t; };

// buy the level: the coins leave, the level rises by exactly one with its XP bar empty, and the fights counter does not move (training is not a fight)
export function trainOnce(p) {
 const o = trainOffer(p); if (o.why) throw new Error('trainOnce: ' + o.why);
 const q = {...p, coins: p.coins - o.cost, level: o.to, xp: 0, total: p.total + (xpToNext(p.level) - p.xp)};
 return {profile: q, cost: o.cost, level: o.to, title: titleFor(o.to), ring: ringFor(o.to)};
}
