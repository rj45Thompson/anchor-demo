// player-levels (RJ 2026-12-10 "Levels ups"): a persistent player level across runs. Pure functions here (progress.test.mjs proves them);
// main.js saves the profile in localStorage now, and the accounts item will sync the same object to the server for signed-in players.
// The curve and the rewards are authored for this game (not taken from any source): each level costs a little more than the last.

export const LEVEL_CAP = 50;
// XP needed to go from level n to n+1
export const xpToNext = n => Math.round(120 + 40 * (n - 1) + 6 * (n - 1) ** 2);
// a title at every level; a ring style unlocked at some (the ring under your hero, own-hero-read)
const TITLES = ['Walkway Intern', 'Walkway Rookie', 'Union Member', 'Shift Supervisor', 'Boss Botherer', 'Hazard Pay', 'Floor Mopper', 'Void Tourist',
 'Overtime Hero', 'Raid Regular', 'Sequel Survivor', 'Merch Collector', 'Invoice Ignorer', 'Colossus Creditor', 'Union Steward', 'Ripper', 'Senior Ripper',
 'Boss Ripper', 'BossRipper Pro', 'Final Final Boss'];
export const titleFor = n => TITLES[Math.min(TITLES.length - 1, Math.floor((n - 1) / 2.5))];
export const RINGS = {1: 'plain', 5: 'double', 10: 'spiked', 15: 'flame', 20: 'void', 30: 'gold'};
export const ringFor = n => {let r = 'plain'; for (const k in RINGS) if (n >= +k) r = RINGS[k]; return r};

// pit-bets: the coin wallet lives in the profile. A new player starts with STARTER_COINS (authored for this game); a profile saved before coins existed
// is given the same purse once, on read (the one documented migration), a coins value that is present and broken is an error.
export const STARTER_COINS = 100;
export function newProfile() {return {v: 1, level: 1, xp: 0, total: 0, wins: 0, fights: 0, team: 0, beaten: [], coins: STARTER_COINS}}
// coins in or out of the wallet: never mutates, never below zero (a spend the wallet cannot cover is an error the caller shows)
export function addCoins(p, n) {
 if (!Number.isInteger(n)) throw new Error('addCoins: amount must be a whole number, got ' + n);
 if (p.coins + n < 0) throw new Error('addCoins: the wallet holds ' + p.coins + ', cannot take ' + (-n));
 return {...p, coins: p.coins + n}}

// the XP one fight is worth, from what the fight did (all read from the sim's snapshot by main.js)
export function fightXp({win, stars = 1, seconds = 0, team = 0}) {
 if (!(seconds >= 0) || !(stars >= 1) || !(team >= 0)) throw new Error('fightXp: bad fight record ' + JSON.stringify({win, stars, seconds, team}));
 return Math.round((win ? 150 : 40) + stars * 40 + Math.min(300, seconds) * 0.8 + team * 12)}

// add XP: returns the new profile and what was gained (levels and their rewards) - never mutates the one it was given
export function addXp(p, amount, rec = {}) {
 if (!(amount >= 0)) throw new Error('addXp: amount must be >= 0, got ' + amount);
 const q = {...p, beaten: [...(p.beaten || [])], total: p.total + amount, fights: p.fights + 1, wins: p.wins + (rec.win ? 1 : 0), team: p.team + (rec.team || 0)};
 if (rec.win && rec.boss && !q.beaten.includes(rec.boss)) q.beaten.push(rec.boss);
 let xp = p.xp + amount, level = p.level;const gained = [];
 while (level < LEVEL_CAP && xp >= xpToNext(level)) {xp -= xpToNext(level);level++;gained.push({level, title: titleFor(level), ring: RINGS[level] || null})}
 if (level >= LEVEL_CAP) xp = 0;
 q.xp = xp;q.level = level;return {profile: q, gained}}

// a stored profile is checked before use: a broken one is an error the caller shows, not a silent reset
export function readProfile(json) {
 if (json == null) return newProfile();
 const p = JSON.parse(json);
 for (const k of ['level', 'xp', 'total', 'wins', 'fights', 'team']) if (typeof p[k] !== 'number' || p[k] < 0) throw new Error('profile: bad ' + k);
 if (!Array.isArray(p.beaten)) throw new Error('profile: bad beaten');
 if (p.coins === undefined) p.coins = STARTER_COINS;
 else if (!Number.isInteger(p.coins) || p.coins < 0) throw new Error('profile: bad coins');
 return p}

// the next ring style still to unlock: {level, ring}, or null once all are owned
export function nextRing(n) {const k = Object.keys(RINGS).map(Number).find(l => l > n); return k === undefined ? null : {level: k, ring: RINGS[k]}}

// the profile card's rows: what the player has done, read from the saved profile. bossName maps a boss id to its display name (an unknown id is an error)
export function profileRows(p, bossName) {
 const names = p.beaten.map(id => {const n = bossName(id); if (!n) throw new Error('profile: unknown boss ' + id); return n});
 const nx = nextRing(p.level);
 return {level: p.level, title: titleFor(p.level), ring: ringFor(p.level), nextRing: nx, xp: p.xp, xpNeed: p.level >= LEVEL_CAP ? null : xpToNext(p.level), total: p.total,
  stats: [['Wins', p.wins], ['Fights', p.fights], ['Win rate', p.fights ? Math.round(p.wins / p.fights * 100) + '%' : 'none yet'], ['Team moves', p.team], ['Bosses beaten', names.length + ' of 6']],
  beaten: names}}
