// Whomp Hollow rules, no DOM: so node can test them. One Lane per player, same seed so every lane sees a fair game.
export function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
export const ROUND = 60, HOLES = 6;
export const KINDS = { mole: { pts: 10, color: '#7a5a3a' }, gold: { pts: 40, color: '#d9a82b' }, helmet: { pts: 25, color: '#8a8a96' }, decoy: { pts: -25, color: '#4a6a3a' } };
// three waves of 20 s: each starts a little calmer than the last one ended and ends faster, with a breath of 2 s before the next
export const WAVE = 20, WAVES = 3, REST = 2;
const DOWN = 0.6, OUT = 0.22;   // a hit mole keeps its hole until it has gone down, so nothing comes up under the hammer; it stops counting as one that is up sooner
export const waveOf = (t) => Math.min(WAVES - 1, Math.max(0, Math.floor(t / WAVE)));
export const resting = (t) => t < WAVE * (WAVES - 1) && WAVE - (t % WAVE) < REST;
const PACE = [[0, 20], [13, 38], [27, 50]], pace = (t) => { const w = waveOf(t), [a, b] = PACE[w]; return a + (b - a) * Math.min(1, Math.max(0, t / WAVE - w)); };
/** How hard it is at second t: how long things stay up, how often they come, how many at once, how many are decoys. */
export function level(sec) {
  const t = pace(sec);
  return { up: Math.max(0.42, 1.45 - t * 0.017), gap: Math.max(0.2, 0.85 - t * 0.011), many: Math.min(4, 1 + Math.floor(t / 14)), decoy: Math.min(0.38, 0.12 + t * 0.005), gold: 0.09, helmet: t < 12 ? 0 : Math.min(0.22, 0.08 + t * 0.003) };
}
export class Lane {
  constructor(seed) { this.r = rng(seed); this.holes = Array.from({ length: HOLES }, () => null); this.score = 0; this.combo = 0; this.best = 0; this.hits = 0; this.wrong = 0; this.missed = 0; this.next = 1.0; this.last = -9; this.events = []; }
  get mult() { return Math.min(5, 1 + Math.floor(this.combo / 3)); }
  update(dt, t) {
    const L = level(t); if (resting(t) || (t > WAVE && t % WAVE < 1.2)) this.last += dt;   // the breath between waves does not cost you your row of hits
    for (let i = 0; i < HOLES; i++) {
      const h = this.holes[i]; if (!h) continue;
      h.age += dt;
      if (h.age > h.life) { if (!h.hit && h.kind !== 'decoy') { this.combo = 0; this.missed++; this.events.push({ ev: 'miss', i }); } this.holes[i] = null; }
    }
    this.next -= dt;
    const up = this.holes.filter((h) => h && !(h.hit && h.age > OUT)).length;
    const free = this.holes.map((h, i) => (h ? -1 : i)).filter((i) => i >= 0);
    if (this.next <= 0 && up < L.many && free.length && !resting(t)) {
      const i = free[Math.floor(this.r() * free.length)], q = this.r();
      const kind = q < L.decoy ? 'decoy' : q < L.decoy + L.gold ? 'gold' : q < L.decoy + L.gold + L.helmet ? 'helmet' : 'mole';
      this.holes[i] = { kind, age: 0, life: kind === 'gold' ? L.up * 0.7 : kind === 'helmet' ? L.up * 1.25 : L.up, hit: false, hp: kind === 'helmet' ? 2 : 1 };
      this.next = L.gap * (0.7 + this.r() * 0.6);
    }
  }
  /** a hand struck hole i at game time t. Returns what happened. */
  strike(i, t) {
    const h = this.holes[i];
    if (!h || h.hit || h.age < 0.12) return null;
    if (h.hp > 1) { h.hp--; h.dink = (h.dink || 0) + 1; this.events.push({ ev: 'dink', i }); return 'dink'; }   // a helmet takes two
    h.hit = true; h.age = 0; h.life = DOWN;
    if (h.kind === 'decoy') { this.score = Math.max(0, this.score + KINDS.decoy.pts); this.combo = 0; this.wrong++; this.events.push({ ev: 'wrong', i }); return 'wrong'; }
    this.combo = t - this.last < 1.4 || this.combo === 0 ? this.combo + 1 : 1; this.last = t;
    this.best = Math.max(this.best, this.combo);
    this.lastGain = KINDS[h.kind].pts * this.mult; this.score += this.lastGain; this.hits++; this.events.push({ ev: 'hit', i, kind: h.kind });
    return h.kind;
  }
}
