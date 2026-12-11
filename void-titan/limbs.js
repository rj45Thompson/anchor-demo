// UC-SBF25: a hero falls apart as their health drops. The pure rules (no three.js, so node tests them): which limbs come off at which
// health, in which order, and when. gore.js does the cutting. Everything here is a function of the snapshot's hp, maxHp, down and id,
// which every client has, so a guest sees the same limbs as the host without a new message (UC-SBF25 1d).
import {DEFAULT_GORE} from './gorelevel.js';

// UC-SBF25 1, 2: below 50 % the first limb, below 25 % the second
export const LIMB_STEPS = [.5, .25];

// how many thresholds a health fraction is under (0, 1 or 2)
export function limbStage(frac) {
  if (!Number.isFinite(frac)) throw new Error('limbStage: health fraction is not a number: ' + frac);
  let n = 0; for (const t of LIMB_STEPS) if (frac < t) n++; return n;
}

// a stable mix of the hero id (an integer in the snapshot): the same on every client, never Math.random
export function idMix(id) {
  if (!Number.isInteger(id)) throw new Error('idMix: hero id is not an integer: ' + id);
  let x = Math.imul(id + 0x9e37, 0x85ebca6b) >>> 0; x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35) >>> 0; x ^= x >>> 16; return x >>> 0;
}

// the order this hero loses limbs in, from the parts its rig can lose ('arm.L'/'arm.R'/'leg.L'/'leg.R' on a model, 'arm.1'/'arm.2'/
// 'leg.1'/'leg.2' on a stickman; the head never comes off by threshold, only going down). UC-SBF25 1: an arm first (a leg when the
// rig cannot lose an arm: a weapon skinned to both hands). UC-SBF25 2: then the other arm or a leg, picked by the id.
export function limbPlan(parts, id) {
  const h = idMix(id), arms = parts.filter((p) => p.startsWith('arm.')).sort(), legs = parts.filter((p) => p.startsWith('leg.')).sort();
  const plan = [];
  if (arms.length) plan.push(arms[h % arms.length]); else if (legs.length) plan.push(legs[h % legs.length]);
  const restArms = arms.filter((p) => !plan.includes(p)), restLegs = legs.filter((p) => !plan.includes(p));
  const leg = restLegs.length ? restLegs[(h >>> 2) % restLegs.length] : null, arm = restArms.length ? restArms[0] : null;
  const second = arm && leg ? ((h >>> 1) & 1 ? arm : leg) : (arm || leg);
  if (second) plan.push(second);
  return plan;
}

// UC-SBF25 1, 2, 4: the limbs to cut this frame. st.stage is the deepest threshold already paid for; it never goes back down on a heal,
// so healing to 60 % and dropping to 40 % again cuts nothing new. Returns how many new cuts (0, 1 or 2: a big hit can cross both).
// UC-SBF25 1a: gore 0 cuts nothing. Going down is not a threshold cut (UC-SBF25 3: the body comes apart its own way).
export function limbCuts(st, frac, gore, down) {
  if (!(gore > 0) || down) return 0;
  const target = limbStage(frac);
  if (target <= st.stage) return 0;
  const n = target - st.stage; st.stage = target; return n;
}

// UC-SBF25 4: a revive or a new fight regrows everything. A threshold the hero is already under when it comes back is paid for:
// a hero revived at 40 % does not lose an arm the moment it stands up, only when it crosses 25 %.
export function limbReset(st, frac) { st.stage = limbStage(frac); }

// UC-SBF25 1a: below the default gore level the limbs still come off, without the screen blood
export const limbLens = (gore) => gore >= DEFAULT_GORE;
