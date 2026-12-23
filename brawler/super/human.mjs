// A model of a person: reaction time with spread, misreads, beat error, whether they wait for a fake to settle, whether they follow the coach's shout.
import * as R from './rules.js';
export const SKILL = {
  good: {react: 0.33, sd: 0.06, misread: 0.1, beatSd: 0.04, fakeFall: 0.1, coach: 0.9},
  average: {react: 0.37, sd: 0.08, misread: 0.18, beatSd: 0.06, fakeFall: 0.2, coach: 0.6},
  poor: {react: 0.45, sd: 0.12, misread: 0.45, beatSd: 0.1, fakeFall: 0.5, coach: 0.2},
};
const gauss = (r) => { let u = 0; for (let i = 0; i < 6; i++) u += r(); return (u - 3) / 0.7071; };
// mode policies: null | 'POWER' | 'RECOVER' | 'switch'
export function humanPunch(d, r, sk, policy = null) {
  const s = d.cur, S = typeof sk === 'string' ? SKILL[sk] : sk;
  const tl = s.tellLead || R.CFG.tellLead; const lastChange = s.fake ? s.fixAt : -tl;
  let seen = s.guard;
  if (s.fake && r() < S.fakeFall) seen = s.shows;        // acted on the first pose
  const decide = lastChange + S.react + gauss(r) * S.sd;   // seconds relative to the beat
  let guard = seen; if (r() < S.misread) guard = R.GUARDS[(r() * 3) | 0];
  const type = R.COUNTER_OF[guard];
  let hand = r() < 0.5 ? 'L' : 'R';
  if (r() < S.coach) { const want = R.nextNumbers(d.chain).find((n) => R.NUMBER[type].L === n || R.NUMBER[type].R === n); if (want) hand = want === R.NUMBER[type].R ? 'R' : 'L'; }
  const tap = decide <= 0 ? gauss(r) * S.beatSd : decide + gauss(r) * S.beatSd;
  let mode = null;
  if (policy === 'POWER' || policy === 'RECOVER') mode = policy;
  else if (policy === 'rr') { const last = d.slot === 2 && !R.nextNumbers(d.chain).length || d.slot === 5 || (d.slot === 2 && !d.cur.opening); mode = last ? 'POWER' : 'RECOVER'; }
  else if (policy === 'smart') mode = d.stamina < 50 ? 'RECOVER' : (d.cur.opening && d.stamina >= 56 ? 'POWER' : null);
  else if (policy === 'switch') mode = d.stamina < 52 ? 'RECOVER' : (d.slot >= 3 || d.foeHp < 120 ? null : 'POWER');
  return {type, hand, err: Math.abs(tap), mode};
}
