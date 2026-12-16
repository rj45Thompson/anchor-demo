// Two players, one match: each has their own lane, which is an ordinary sim game. Pure, like sim.js.
// The big screen (couch) or the room host (online) owns the match; phones and guests only send commands (ARC-02).
import * as S from './sim.js';
import { ELS } from './elements.js';

export function newMatch(opts = {}) {
  const o = { kind: 'race', mode: 'classic', diff: 'normal', express: false, seed: 1, ...opts };
  const lane = () => S.newGame({ mode: o.mode, diff: o.diff, express: o.express, seed: o.seed });
  return { v: 1, opts: o, t: 0, p: [lane(), lane()], over: null };
}

// MP-02: everyone gets the same waves; the first to clear the current wave starts the countdown for everybody.
function raceTick(m) {
  for (const a of m.p) {
    if (a.phase !== 'break') continue;
    for (const b of m.p) {
      if (b === a || b.phase !== 'wave' || b.wave !== a.wave) continue;
      b.phase = 'break'; b.timer = a.timer;
      b.events.push({ e: 'break', n: b.wave + 1 });
    }
  }
}

// END-06: it is over when nobody can change the winner. Most waves cleared, then enemies beaten, then lives.
function raceResult(m) {
  const [a, b] = m.p, out = (g) => g.phase === 'lost', fin = (g) => out(g) || g.won;
  const settled = (fin(a) && fin(b)) || (out(a) && b.completed > a.completed) || (out(b) && a.completed > b.completed);
  if (!settled) return null;
  for (const [key, why] of [['completed', 'waves'], ['kills', 'kills'], ['lives', 'lives']]) {
    if (a[key] !== b[key]) return { winner: a[key] > b[key] ? 0 : 1, why };
  }
  return { winner: -1, why: 'even' };
}

export function stepMatch(m) {
  if (m.over) return m;
  m.t += S.DT;
  for (const g of m.p) S.step(g);
  raceTick(m);
  m.over = raceResult(m);
  return m;
}

export function matchCommand(m, seat, c) {
  const g = m.p[seat];
  if (!g || m.over) return { ok: false, why: m.over ? 'over' : 'seat' };
  const r = S.command(g, c);
  if (r.ok && c.c === 'call') for (const b of m.p) if (b !== g && b.phase === 'break' && b.wave === g.wave) b.timer = 0;
  return r;
}

export { ELS };
