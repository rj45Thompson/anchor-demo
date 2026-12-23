// Audience votes (?votes=1): the pure part - the four twists, a seeded dice, and the vote itself (cards, simulated viewers' meter, the player's nudge, the winner).
// The game (index.html) wires the effects; this file has no DOM so a node test can check it.
export const TWISTS = [
  {id: 'double', name: 'DOUBLE CASH', sub: 'AND A BIGGER CROWD', color: 0xffe14d},
  {id: 'boom', name: 'EVERYTHING EXPLODES', sub: 'FOES GO OFF WHEN THEY DROP', color: 0xff7a2f},
  {id: 'fast', name: 'EVERYONE FAST', sub: 'RUN LIKE THE RATINGS ARE DROPPING', color: 0x22e4ff},
  {id: 'shield', name: 'SHIELDS FOR ALL', sub: 'TWELVE SECONDS OF IRON', color: 0x3bff7a},
];
export const VOTE_SECONDS = 8, VIEWERS = 60, NUDGE = 14, FOLLOW = .22;   // simulated viewers per second; the player's pick is worth NUDGE votes and sways the crowd by FOLLOW

export function rng(seed) {   // mulberry32: small, seeded, the same everywhere
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function pickPair(seed, roomIx) {   // two distinct twists
  const r = rng(seed * 7919 + roomIx * 104729 + 17), a = Math.floor(r() * TWISTS.length);
  let b = Math.floor(r() * (TWISTS.length - 1)); if (b >= a) b++;
  return [a, b];
}

export class Vote {
  constructor(seed, roomIx, seconds = VOTE_SECONDS) {
    this.pair = pickPair(seed, roomIx); this.left = seconds; this.total = seconds; this.rand = rng(seed * 31 + roomIx * 977 + 5);
    this.count = [0, 0]; this.pick = null; this.done = false; this.winner = null;
    this.lean = .35 + this.rand() * .3;   // the crowd's own taste for card 0 (35% to 65%)
    this.carry = 0;
  }
  choose(i) {   // the player's own pick: a strong nudge, once per change
    if (this.done || (i !== 0 && i !== 1) || this.pick === i) return;
    if (this.pick !== null) this.count[this.pick] -= NUDGE;
    this.pick = i; this.count[i] += NUDGE;
  }
  tick(dt) {
    if (this.done) return;
    this.carry += VIEWERS * dt * Math.min(1, (this.total - this.left + 1) / 3);   // the crowd fills in over the first seconds
    while (this.carry >= 1) { this.carry--; this.count[this.rand() < this.p0() ? 0 : 1]++; }
    if ((this.left -= dt) <= 0) this.resolve();
  }
  p0() { return Math.min(.97, Math.max(.03, this.lean + (this.pick === 0 ? FOLLOW : this.pick === 1 ? -FOLLOW : 0))); }
  share(i) { const s = this.count[0] + this.count[1]; return s > 0 ? Math.max(0, this.count[i]) / s : .5; }
  resolve() {   // at zero, or when the player leaves through the door: more votes wins; a tie or no votes at all is the seeded coin
    if (this.done) return this.winner;
    this.done = true;
    this.winner = this.count[0] > this.count[1] ? 0 : this.count[1] > this.count[0] ? 1 : (this.rand() < .5 ? 0 : 1);
    return this.winner;
  }
  get twist() { return this.winner === null ? null : TWISTS[this.pair[this.winner]]; }
}
