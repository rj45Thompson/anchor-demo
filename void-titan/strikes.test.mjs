// strikes: an attack plays the moment of one strike, not the whole clip; a jump plays the airborne part
import {readFileSync} from 'node:fs';
import {upright, findStrikes, strikeTime, airU, AIR, WIND, FOLLOW, BACK} from './strikes.js';
let bad = 0;
const ok = (c, what) => { if (!c) { bad++; console.log('FAIL ' + what); } };
// a 2.4 s clip sampled 60 times with three swings at .6, 1.0 and 1.3 s
const dur = 2.4, sp = Array.from({length: 61}, (_, i) => { const t = i * dur / 60; return [.6, 1, 1.3].reduce((s, p) => s + Math.exp(-(((t - p) / .05) ** 2)), .02); });
const S = findStrikes(sp, dur);
ok(S.length === 3, 'three swings found, got ' + S.length);
[.6, 1, 1.3].forEach((p, i) => ok(Math.abs(S[i] - (p + FOLLOW)) < .06, 'strike ' + i + ' near ' + p + ': ' + S[i]));
ok(findStrikes(sp.map(() => 0), dur).length === 0, 'a still clip has no strike');
// a light hit: .26 s long, hits from .07 to .16
const at = t => strikeTime(S[0], t, .26, .07, .16);
ok(Math.abs(at(0) - (S[0] - WIND)) < 1e-9, 'starts WIND before the strike');
ok(Math.abs(at(.07) - S[0]) < 1e-9, 'the strike lands when the hit window opens');
ok(at(.07 / 4) - at(0) > WIND * .35, 'the arm is already moving in the first quarter of the wind-up, so a press is seen at once');
ok(Math.abs(at(.26) - (S[0] + FOLLOW + BACK)) < 1e-9, 'ends shortly after');
ok(at(.26) - at(0) < .6, 'a move shows under .6 s of clip, never the whole clip');
for (let t = 0, last = -1; t <= .26; t += .01) { ok(at(t) >= last - 1e-9, 'never runs backwards at ' + t.toFixed(2)); last = at(t); }
// a strike with the body on the floor is passed over when another is struck standing
{ const hips = Array.from({length: 61}, (_, i) => (i * dur / 60 > .85 && i * dur / 60 < 1.15 ? .4 : 1));
  const U = upright(S, hips, dur); ok(U.length === 2 && !U.includes(S[1]), 'the floor strike is dropped: ' + U);
  ok(upright(S, hips.map(() => .1), dur).length === 3, 'a clip that is never upright keeps its strikes'); }
// the jump: in the air only the airborne part
const [off, tuck, reach] = AIR.Regular_Jump;
ok(airU('Regular_Jump', 12, 12, 15) === off && airU('Regular_Jump', 0, 12, 15) === tuck && airU('Regular_Jump', -30, 12, 15) === reach, 'leaving, apex, falling');
ok(airU('Jump', 0, 12, 15) === 12 / 27, 'a clip with no airborne table is posed across its whole length, as before');
// the view poses the jump from the snapshot's vy; the snapshot left it out until 12-13, so every jump was posed from undefined
import('./sim.js').then(({newState, addHero, snapshot}) => { const S = newState(); const h = addHero(S, {owner: 'x', ch: 0}); h.vy = 7; ok(snapshot(S).h[0].vy === 7, 'the snapshot carries the hero vertical speed'); done(); });
const view = readFileSync(new URL('view.js', import.meta.url), 'utf8');
ok(/strikeTime\(/.test(view) && /findStrikes\(/.test(view) && /airU\(/.test(view), 'view.js uses all three');
function done() { console.log(bad ? 'FAIL strikes' : 'PASS strikes: one strike per move, timed to the hit; the jump plays its airborne part'); process.exit(bad ? 1 : 0); }
