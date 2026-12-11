// UC-SBF25: which limbs a hero loses at which health (limbs.js). No browser; the cut itself is shown by polish/tools/shot_limbs.py.
import {LIMB_STEPS, limbStage, limbPlan, limbCuts, limbReset, limbLens, idMix} from './limbs.js';
import {DEFAULT_GORE} from './gorelevel.js';
export let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL limbs:', m); } };
const MODEL = ['arm.L', 'arm.R', 'leg.L', 'leg.R', 'head'], STICK = ['arm.1', 'arm.2', 'leg.1', 'leg.2', 'head'];

// UC-SBF25 1, 2: the thresholds
ok(LIMB_STEPS[0] === .5 && LIMB_STEPS[1] === .25, 'the steps are 50 % and 25 %');
ok(limbStage(1) === 0 && limbStage(.6) === 0 && limbStage(.5) === 0, 'at 50 % and above no limb is owed');
ok(limbStage(.49) === 1 && limbStage(.4) === 1 && limbStage(.25) === 1, 'under 50 % one limb');
ok(limbStage(.24) === 2 && limbStage(.01) === 2 && limbStage(0) === 2, 'under 25 % two limbs');
let threw = false; try { limbStage(NaN); } catch (e) { threw = true; } ok(threw, 'a health fraction that is not a number is an error, not a guess');

// walk a hero down: one cut at 50 %, one at 25 %, none on the way back up, none again on a second drop
{
  const st = {stage: 0}, cuts = [];
  for (const f of [1, .8, .6, .51, .5, .49, .4, .3, .26, .25, .24, .1, .3, .6, .9, .45, .2, .05]) cuts.push(limbCuts(st, f, DEFAULT_GORE, false));
  ok(cuts.reduce((a, b) => a + b, 0) === 2, 'a hero walked down to 5 % and healed and dropped again loses exactly two limbs, got ' + cuts);
  ok(cuts[5] === 1 && cuts[10] === 1, 'the first cut is on the hit that crosses under 50 %, the second on the one that crosses under 25 %');
  ok(cuts.slice(12).every((c) => c === 0), 'UC-SBF25 4: healing above a threshold and dropping under it again cuts nothing new');
}
// a big hit from full to 20 % crosses both thresholds at once: both limbs come off on that hit
{ const st = {stage: 0}; ok(limbCuts(st, .2, 1, false) === 2 && st.stage === 2, 'a hit across both thresholds cuts two limbs on that hit'); }
// UC-SBF25 1a: gore off cuts nothing and does not use up a threshold
{ const st = {stage: 0}; ok(limbCuts(st, .2, 0, false) === 0 && st.stage === 0, 'gore 0: no limbs come off');
  ok(limbCuts(st, .2, .05, false) === 2, 'a low gore level keeps the thresholds'); }
// UC-SBF25 3: going down is not a threshold cut (the body comes apart its own way)
{ const st = {stage: 0}; ok(limbCuts(st, 0, 1, true) === 0, 'a hero that is down gets no threshold cut'); }
// UC-SBF25 4: a revive regrows and pays for the threshold it stands up under
{ const st = {stage: 2}; limbReset(st, .5); ok(st.stage === 0 && limbCuts(st, .5, 1, false) === 0, 'revived at 50 %: nothing is owed');
  limbReset(st, .4); ok(limbCuts(st, .4, 1, false) === 0 && limbCuts(st, .3, 1, false) === 0, 'revived at 40 %: no cut while it stays over 25 %');
  ok(limbCuts(st, .2, 1, false) === 1, 'revived at 40 %: crossing 25 % cuts one limb');
  limbReset(st, 1); ok(st.stage === 0, 'a new fight at full health owes nothing'); }
// UC-SBF25 1a: the screen blood only from the default level up
ok(limbLens(DEFAULT_GORE) && limbLens(1) && !limbLens(DEFAULT_GORE - .01) && !limbLens(0), 'below the default gore level the cut skips the screen blood');

// UC-SBF25 1, 2, 1b: the plan: an arm first, then the other arm or a leg, never the head, the same every time for the same id
let armFirst = true, noHead = true, twoDistinct = true, same = true, otherArm = 0, aLeg = 0;
for (let id = 0; id < 200; id++) for (const parts of [MODEL, STICK]) {
  const p = limbPlan(parts, id);
  if (!p[0].startsWith('arm.')) armFirst = false;
  if (p.includes('head')) noHead = false;
  if (p.length !== 2 || p[0] === p[1]) twoDistinct = false;
  if (JSON.stringify(limbPlan([...parts].reverse(), id)) !== JSON.stringify(p)) same = false;   // the order the rig lists its parts in does not matter
  if (p[1].startsWith('arm.')) otherArm++; else aLeg++;
}
ok(armFirst, 'the first limb is always an arm'); ok(noHead, 'the head never comes off by threshold'); ok(twoDistinct, 'two different limbs');
ok(same, 'UC-SBF25 1d: the plan depends only on the id and which parts exist (every client agrees)');
ok(otherArm > 40 && aLeg > 40, 'the second limb is sometimes the other arm and sometimes a leg: arm ' + otherArm + ', leg ' + aLeg);
ok(idMix(7) === idMix(7) && idMix(7) !== idMix(8), 'the id mix is stable and spreads');
threw = false; try { idMix('7'); } catch (e) { threw = true; } ok(threw, 'an id that is not an integer is an error');
// a rig whose weapon is skinned to both hands cannot lose an arm: it loses a leg, then the other leg
{ const p = limbPlan(['leg.L', 'leg.R', 'head'], 3); ok(p.length === 2 && p.every((x) => x.startsWith('leg.')), 'no arms on the rig: two legs'); }
ok(limbPlan(['head'], 1).length === 0, 'a rig with only a head loses nothing by threshold');
if (!fails) console.log('PASS limbs: the thresholds, the plan, gore off, heal and revive');
