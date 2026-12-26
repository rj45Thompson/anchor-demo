// The drummer at the kit: two sticks and a kick pedal, driven by the song's drum hits (drumplan.js).
// The body keeps the model's own loop; the arms and the right leg are then placed by two-bone IK, so the stick tip
// is on the drum head at the moment of each hit.
import * as THREE from "three/webgpu";
import { leanIfShort, makeHand } from "./hands.js";
import { REST, STRIKES, beatPattern, handAt, kickAt, limbPlan } from "./drumplan.js";

const STICK = 0.62;   // highway units
const LIFT = 0.34;
const FIST = 0.09;   // from the wrist to the middle of the closed fist

const bone = (model, name) => {
  const re = new RegExp(`^(mixamorig:?)?${name}(_\\d+)?$`);
  let found = null;
  model.traverse((o) => { if (!found && re.test(o.name)) found = o; });
  if (!found) throw new Error(`the drummer has no ${name} bone`);
  return found;
};
const at = (o) => o.getWorldPosition(new THREE.Vector3());

// scratch objects: this runs for every arm every frame, so it allocates nothing
const S = Array.from({ length: 8 }, () => new THREE.Vector3()), Qa = new THREE.Quaternion(), Qb = new THREE.Quaternion(), Qc = new THREE.Quaternion(), Ps = new THREE.Vector3(), Sc = new THREE.Vector3();
const EL = new THREE.Vector3(), TIP = new THREE.Vector3();
const here = (o, out) => out.setFromMatrixPosition(o.matrixWorld);

// Turns `joint` so that `end` (somewhere below it) points at `target`. The matrices of both are current when this is called.
function aim(joint, end, target) {
  here(joint, S[0]);
  const from = here(end, S[1]).sub(S[0]).normalize();
  const to = S[2].copy(target).sub(S[0]).normalize();
  Qa.setFromUnitVectors(from, to);
  joint.matrixWorld.decompose(Ps, Qb, Sc);
  Qb.premultiply(Qa);
  joint.parent.matrixWorld.decompose(Ps, Qc, Sc);
  joint.quaternion.copy(Qc.invert().multiply(Qb));
  joint.updateWorldMatrix(false, true);
}

// Two-bone reach: upper and lower bone bend toward `pole` so that `end` lands on `target` (or as near as it can).
export function reach(upper, lower, end, target, pole) {
  upper.updateWorldMatrix(true, true);
  const s = here(upper, S[3]), a = s.distanceTo(here(lower, S[4])), b = S[4].distanceTo(here(end, S[5]));
  const line = S[6].copy(target).sub(s);
  const d = Math.max(Math.abs(a - b) + 1e-4, Math.min(a + b - 1e-4, line.length()));
  line.normalize();
  const side = S[7].copy(pole).addScaledVector(line, -pole.dot(line)).normalize();
  const x = (a * a - b * b + d * d) / (2 * d);
  const elbow = EL.copy(s).addScaledVector(line, x).addScaledVector(side, Math.sqrt(Math.max(0, a * a - x * x)));
  const tip = TIP.copy(s).addScaledVector(line, d);
  aim(upper, lower, elbow);
  aim(lower, end, tip);
}

// `member` is the loaded drummer (model, holder), `kit` the placed drum kit model (its local units are STRIKES').
export function createDrummer(member, kit) {
  const arms = ["Left", "Right"].map((side) => ({
    upper: bone(member.model, `${side}Arm`), lower: bone(member.model, `${side}ForeArm`), hand: bone(member.model, `${side}Hand`),
  }));
  const grips = ["Left", "Right"].map((side) => makeHand(member.model, side));
  const leg = { upper: bone(member.model, "RightUpLeg"), lower: bone(member.model, "RightLeg"), foot: bone(member.model, "RightFoot") };
  const wood = new THREE.MeshStandardMaterial({ color: 0xd9a86c, roughness: 0.55 });
  const sticks = arms.map(() => {
    const geo = new THREE.CylinderGeometry(0.014, 0.028, STICK, 10).translate(0, STICK / 2, 0);
    const stick = new THREE.Mesh(geo, wood);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), wood);
    tip.position.y = STICK;
    stick.add(tip);
    stick.frustumCulled = false;
    return stick;
  });

  let written = null, plan = null, window_ = null, bpm = 0;
  const up = new THREE.Vector3(0, 1, 0);
  const point = (name) => kit.localToWorld(new THREE.Vector3(...STRIKES[name]));
  const state = { tips: [new THREE.Vector3(), new THREE.Vector3()], goals: [new THREE.Vector3(), new THREE.Vector3()], lift: [1, 1], kick: 0, footBase: null };

  return {
    meshes: sticks,
    // The song's written drum hits, or null to keep a plain beat.
    setHits(events) {
      written = events && events.length ? events : null;
      plan = written ? limbPlan(written) : null;
      window_ = null;
    },
    get playsWritten() { return !!written; },
    update(now, tempo) {
      if (!written && (!window_ || now < window_[0] + 1 || now > window_[1] - 2 || tempo !== bpm)) {
        bpm = tempo;
        window_ = [now - 3, now + 8];
        plan = limbPlan(beatPattern(tempo, ...window_));
      }
      member.holder.updateMatrixWorld(true);
      kit.updateWorldMatrix(true, false);
      const quat = member.holder.getWorldQuaternion(new THREE.Quaternion());
      const right = new THREE.Vector3(-1, 0, 0).applyQuaternion(quat), forward = new THREE.Vector3(0, 0, 1).applyQuaternion(quat);
      // Two passes: first where each hand has to be, leaning the body toward it when the arm is short, then the arms, fists and sticks. (Leaning for the second
      // hand moves the shoulders, so a stick placed before it floated off the first hand.)
      const aims = ["left", "right"].map((side, i) => {
        const h = handAt(plan[side], now, REST[side]);
        const goal = point(h.from).lerp(point(h.to), h.k);
        goal.y += LIFT * h.lift;
        const arm = arms[i];
        // The grip: the stick lies between thumb and first finger a third up from its thick end, the fingers closed round it, the thick
        // end out behind the fist, the tip forward and down to the drum (up and back when the stroke is raised); palms down.
        const toward = goal.clone().sub(at(arm.upper)).setY(0).normalize();
        const pitch = -0.5 + 0.95 * h.lift;
        const dir = toward.multiplyScalar(Math.cos(pitch)).addScaledVector(up, Math.sin(pitch));
        // the hand is bent up at the wrist against the stick (knuckles higher than the stick's line), so the thick end comes out under the heel
        // of the hand instead of running along the forearm
        const handDir = dir.clone().addScaledVector(up, 0.6).normalize();
        const fistAt = goal.clone().addScaledVector(dir, -STICK * 2 / 3);
        const wrist = fistAt.clone().addScaledVector(handDir, -FIST);
        leanIfShort(member.model, i ? "Right" : "Left", arm, wrist, 0.5);
        return { h, goal, arm, dir, handDir, wrist };
      });
      aims.forEach(({ h, goal, arm, dir, handDir, wrist }, i) => {
        const pole = new THREE.Vector3(0, -0.7, 0).addScaledVector(right, i ? 0.8 : -0.8).addScaledVector(forward, -0.4);
        reach(arm.upper, arm.lower, arm.hand, wrist, pole);
        grips[i].orient(handDir, new THREE.Vector3(0, -1, 0));
        grips[i].curl(1.1, 0.6);
        const fist = grips[i].fist();
        sticks[i].position.copy(fist).addScaledVector(dir, -STICK / 3);
        sticks[i].quaternion.setFromUnitVectors(up, dir);
        sticks[i].scale.set(1, 1, 1);
        sticks[i].updateMatrixWorld(true);
        state.tips[i].set(0, STICK, 0).applyMatrix4(sticks[i].matrixWorld);
        state.goals[i].copy(goal);
        state.lift[i] = h.lift;
      });
      state.kick = kickAt(plan.kick, now);
      const foot = at(leg.foot);
      if (!state.footBase) state.footBase = member.holder.worldToLocal(foot.clone());
      const rest = member.holder.localToWorld(state.footBase.clone());
      rest.y += 0.09 * (1 - state.kick);
      reach(leg.upper, leg.lower, leg.foot, rest, forward.clone().add(up));
    },
    // How far the stick's grip point (a third up from its thick end) is from the middle of the closed fist, per hand, in highway units, measured NOW from the
    // bones as they stand (the test: under 2 cm = 0.024 units on every frame of a song).
    gripGaps() {
      member.model.updateMatrixWorld(true);
      return sticks.map((st, i) => { st.updateMatrixWorld(true); return new THREE.Vector3(0, STICK / 3, 0).applyMatrix4(st.matrixWorld).distanceTo(grips[i].fist()); });
    },
    // How far each stick tip is from where it is aimed, in highway units, and how raised it is (for the test).
    check() { return state.tips.map((tip, i) => ({ miss: tip.distanceTo(state.goals[i]), lift: state.lift[i] })); },
    get state() { return state; },
  };
}
