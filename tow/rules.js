// TOW (working name): the rules, no page in them. A boat pulls you, a friend on it does every move with you; whoever copies him is right.
//   const R = new Round({ seed, people }); R.move(who, 'jump' | 'duck' | 'up' | 'arms', ago, height), R.stand(who, x) as they come; for (const e of R.update(dt)) ...; R.things, R.friend(), R.kid(who)
//   A thing: { id, kind: 'log' | 'beam' | 'rock' | 'gate' | 'ramp' | 'coin' | 'wave' | 'flags', T (s, when it is at the board), side, res: [per person] }
// Times in s, places and heights in the person's own shoulder widths (u) from where he stood at the start.
export const EARLY = [0.9, 0.35], KINDLY = 20, GRACE = 0.25, SURE = 0.12, AGAIN = 1.05, FALL = 1.5, STREAK = 5, SIDE = 0.4, LONG = 60, RAMP = 55, MOST = { log: 8, beam: 6 }, GAP = 1.4;
/** The friend: gets ready this long before, does it himself this long before (a duck and a step take longer than a jump until they count, so he begins them sooner). */
export const READY = 2.2, DOES = { log: 0.65, wave: 0.65, ramp: 0.65, beam: 0.9, flags: 0.9, rock: 1 }, SHORT = 0.15;
export const NEEDS = { log: 'jump', wave: 'jump', ramp: 'jump', beam: 'duck', flags: 'duck', rock: 'side', gate: 'side' }, BAR = { jump: [0.14, 0.24], duck: [0.22, 0.42] };
const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export class Round {
  constructor({ seed = 1, people = 1, practice = true, bar = null, quiet = [] } = {}) {
    this.n = people; this.r = rng(seed); this.t = practice ? -9 : 0; this.things = []; this.ev = []; this.count = { log: 0, beam: 0, rock: 0 }; this.row = []; this.id = 0; this.tries = 0; this.patient = false; this.over = false; this.two = people > 1;
    const each = (f) => Array.from({ length: people }, (_, i) => f(i)); this.P = each((i) => ({ x: 0, home: null, jumps: [], ducks: [], score: 0, coins: 0, streak: 0, best: 0, falls: 0, down: -9, metres: 0, misses: 0, quiet: !!quiet[i], wild: false, air: null, top: { jump: 0, duck: 0 } }));
    // the least that counts: low until the practice moves are known
    this.bar = bar || { jump: each(() => BAR.jump[0]), duck: each(() => BAR.duck[0]) }; if (practice) { this.add('wave', -5); this.add('flags', -1.5); } this.lay();
  }
  add(kind, T, more = {}) { const q = { id: ++this.id, kind, T, res: new Array(this.n).fill(null), ...more }; this.things.push(q); this.things.sort((a, b) => a.T - b.T); return q; }
  /** One of the three, never more jumps and ducks than MOST, never three alike; the first is a log. */
  thing(T) { const k = this.id && this.row.length ? ['log', 'beam', ...(this.two ? [] : ['rock'])].filter((k) => this.count[k] < (MOST[k] ?? 99) && !(this.row.at(-1) === k && this.row.at(-2) === k)) : ['log']; if (!k.length) return null; const w = k.map((q) => (MOST[q] ? MOST[q] - this.count[q] : 5)); let z = this.r() * w.reduce((a, b) => a + b, 0), i = 0; while (i < k.length - 1 && (z -= w[i]) > 0) i++; this.count[k[i]]++; this.row.push(k[i]); return this.add(k[i], T, k[i] === 'rock' ? { side: this.r() < 0.5 ? -1 : 1 } : {}); }   // side: the FREE one
  some(from, times) { for (const t of times) this.thing(from + t + (this.r() - 0.5) * 0.4); }
  coins(from, times, worth) { if (!this.two) for (const t of times) this.add('coin', from + t, { side: this.r() < 0.5 ? -1 : 1, worth }); }
  lay() {
    if (this.two) { this.thing(3.5); this.some(7.2, Array.from({ length: 13 }, (_, i) => i * 3.7)); } else { this.thing(3); this.some(0, [6.5, 9.2, 11.8, 14.4]); this.add('gate', 17.2, { side: this.r() < 0.5 ? -1 : 1 }); this.coins(0, [7.8, 13.1], 1); }   // side of a gate: where the WILD way is
    this.add('ramp', RAMP);
  }
  way(q, wild) { const a = q.T, first = a < 30; this.some(a, wild ? [2.9, 4.7, 6.5, 8.3] : [4, 8]); this.coins(a, wild ? [3.8, 5.6, 7.4] : [6], wild ? 2 : 1); this.some(a, first ? [10.9, 13.4, 15.9] : [10.7, 13.1, 15.4]); if (first) this.add('gate', a + 18.6, { side: this.r() < 0.5 ? -1 : 1 }); }
  /** What a body did, `ago` seconds before now. up = the duck is over; arms = both arms up, a jump for QUIET FEET. */
  move(who, kind, ago = 0, height = 0) {
    const P = this.P[who], t = this.t - ago; if (kind === 'top') { P.top[height.kind] = Math.max(P.top[height.kind], height.v); return; } if (kind === 'arms') { if (!P.quiet) return; kind = 'jump'; }
    if (kind === 'jump') { const last = P.jumps.at(-1); P.jumps.push({ t, dull: !!last && t - last.t < AGAIN }); if (P.jumps.length > 8) P.jumps.shift(); const d = P.ducks.at(-1); if (d && t - d.t < 0.6) P.ducks.pop(); }   // hopping without end lifts nobody; the knees bent before a jump are no duck
    if (kind === 'duck') { const j = P.jumps.at(-1); if (!j || t - j.t > 0.8 || t < j.t) { P.ducks.push({ t, end: null }); if (P.ducks.length > 8) P.ducks.shift(); } } if (kind === 'up') { const d = P.ducks.at(-1); if (d) d.end ??= t; }
  }
  /** Where a body stands, any scale that is in u; the start place is where it stood until the practice was over. */
  stand(who, x) { const P = this.P[who]; P.home ??= x; if (this.t < 0) P.home += (x - P.home) * 0.05; P.x = x - P.home; }
  window(q) { return q.kind === 'ramp' ? [EARLY[0], 0.5] : [q.T < KINDLY ? EARLY[0] : EARLY[1], GRACE]; }
  /** Did he do it in time? 'pass', or what was wrong: 'early', 'late', 'missed'. */
  judge(q, who) {
    const P = this.P[who], [a, b] = this.window(q), need = NEEDS[q.kind];
    if (need === 'side') return P.ok === q.id ? 'pass' : 'missed';
    if (need === 'jump') { if (P.jumps.some((j) => !j.dull && j.t >= q.T - a && j.t <= q.T + b)) return 'pass'; return P.jumps.some((j) => j.t > q.T - 2.6 && j.t <= q.T + b) ? 'early' : 'missed'; }
    if (P.ducks.some((d) => d.t <= q.T + b && (d.end ?? 1e9) >= q.T - a && d.t > q.T - 3)) return 'pass'; return P.ducks.some((d) => d.end != null && d.end > q.T - 2.6 && d.t < q.T) ? 'early' : 'missed';
  }
  fallen(who) { return this.t - this.P[who].down < FALL; }
  gold(who) { return this.P[who].streak >= STREAK; }
  update(dt) {
    const out = [], say = (type, more) => out.push({ type, ...more }); if (this.over) return out; this.t += dt; const t = this.t;
    this.P.forEach((P, i) => { if (t > 0 && !this.fallen(i)) P.metres += dt * 9 * (this.gold(i) ? 1.3 : 1); });
    for (const q of [...this.things]) {
      if (q.done) { for (let i = 0; i < this.n; i++) if (q.res[i] === 'missed' && t < q.T + 1.1) { const P = this.P[i], need = NEEDS[q.kind], late = need === 'jump' ? P.jumps.some((j) => j.t > q.T + GRACE) : need === 'duck' ? P.ducks.some((d) => d.t > q.T + GRACE) : P.x * q.side > SIDE; if (late) { q.res[i] = 'late'; say('late', { who: i, q }); } } continue; }
      if (NEEDS[q.kind] === 'side' && t > q.T - 0.15 && t <= q.T + GRACE) this.P.forEach((P) => { if (P.x * q.side > SIDE) P.ok = q.id; });
      if (q.kind === 'coin') { if (t >= q.T) { q.done = true; const P = this.P[0]; if (P.x * q.side > SIDE && !this.fallen(0)) { q.res[0] = 'pass'; P.coins++; P.score += q.worth; say('coin', { who: 0, q, p: q.worth }); } } continue; }
      if (t < q.T + (q.kind === 'wave' || q.kind === 'flags' ? 1.2 : this.window(q)[1] + SURE)) continue; q.done = true;
      if (q.kind === 'gate') { const wild = this.judge(q, 0) === 'pass'; this.P[0].wild = wild; q.wild = wild; this.way(q, wild); say('way', { wild, q }); continue; }
      if (q.kind === 'wave' || q.kind === 'flags') { this.learn(q, say); continue; }
      for (let i = 0; i < this.n; i++) { const P = this.P[i];
        if (q.kind === 'ramp') { const j = this.judge(q, i) === 'pass', h = (j ? 1 : 0.4) * (1 + Math.min(10, P.best) * 0.15); q.res[i] = j ? 'pass' : 'missed'; P.air = { t, h }; P.metres += 40 * h; say('fly', { who: i, h, jumped: j }); continue; }
        if (t - SURE - GRACE - P.down < FALL) { q.res[i] = 'swim'; continue; }   // still being dragged: it goes over him, neither good nor bad
        const res = q.res[i] = this.judge(q, i);
        if (res === 'pass') { const p = this.gold(i) ? 2 : 1; P.score += p; P.streak++; P.best = Math.max(P.best, P.streak); if (NEEDS[q.kind] === 'jump') P.misses = 0; say('pass', { who: i, q, p, gold: P.streak === STREAK }); }
        else { P.streak = 0; P.falls++; P.down = t; if (res === 'early') this.patient = true; say('fall', { who: i, q, why: res }); if (NEEDS[q.kind] === 'jump' && ++P.misses >= 3 && !P.quiet) { P.quiet = true; say('quiet', { who: i }); } } }
    }
    this.things = this.things.filter((q) => t < q.T + 2); if (t >= LONG) { this.over = true; say('over', { score: this.P.map((P) => P.score), metres: this.P.map((P) => Math.round(P.metres)) }); } return out;
  }
  /** After a practice thing: this person's own bar, half of what he showed. Who did nothing gets it shown once more, then the lowest bar. */
  learn(q, say) {
    const k = NEEDS[q.kind], none = this.P.some((P, i) => (q.res[i] = this.judge(q, i)) !== 'pass' && !P.top[k]); if (none && !q.again) { this.t -= 4; for (const P of this.P) { for (const j of P.jumps) j.t -= 4; for (const d of P.ducks) { d.t -= 4; if (d.end != null) d.end -= 4; } } q.done = false; q.again = true; say('again', { q }); return; }
    this.P.forEach((P, i) => { this.bar[k][i] = P.top[k] ? clamp(P.top[k] * 0.5, ...BAR[k]) : BAR[k][0]; }); say('learnt', { q, bar: this.bar[k] });
  }
  /** What the friend on the boat does now: { do: 'sit' | 'ready' | 'does', need: 'jump' | 'duck' | 'side', side, k 0..1 }. After somebody jumped at his bent knees he bends them only just before he jumps. */
  friend() {
    const q = this.things.find((q) => NEEDS[q.kind] && q.kind !== 'gate' && this.t < q.T + GRACE); if (!q) return { do: 'sit' }; const D = DOES[q.kind], need = NEEDS[q.kind], left = q.T - this.t, ready = this.patient && need === 'jump' ? D + SHORT : READY, base = { need, side: q.side || 0, q };
    if (left <= D) return need === 'jump' && left < D - 0.5 ? { do: 'sit' } : { ...base, do: 'does', k: clamp((D - left) / 0.5, 0, 1) }; return left <= ready ? { ...base, do: 'ready', k: clamp((ready - left) / 0.3, 0, 1) } : { do: 'sit' };
  }
}
/** core/motion to the rules, once a picture: m = new Motion({ kinds: KINDS, bow: true, min }), min is set here to each person's own bar. */
export const KINDS = ['jump', 'squat', 'armsup'];
export function listen(R, m, events, now) {
  m.min.jump = R.bar.jump; m.min.squat = R.bar.duck; for (const e of events) { if (e.who >= R.n) continue; const ago = (now - e.t) / 1000, k = { jump: 'jump', squat: 'duck', armsup: 'arms' }[e.kind]; if (!k) continue; if (e.phase === 'peak') R.move(e.who, k, ago); if (e.phase === 'end') { if (k === 'duck') R.move(e.who, 'up', ago); if (k !== 'arms') R.move(e.who, 'top', 0, { kind: k, v: e.value }); } }
  for (let i = 0; i < R.n; i++) { const v = m.view(i); if (v) R.stand(i, v.c[0] / v.u); }
}
