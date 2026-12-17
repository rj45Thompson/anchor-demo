// The drummer at the kit: two sticks and a kick pedal, driven by the song's drum hits (drumplan.js).
// The body keeps the model's own loop; the arms and the right leg are then placed by two-bone IK, so the stick tip
// is on the drum head at the moment of each hit.
import * as THREE from "three/webgpu";
import { REST, STRIKES, beatPattern, handAt, kickAt, limbPlan } from "./drumplan.js";

const STICK = 0.62;   // highway units
const LIFT = 0.34;

const bone = (model, name) => {
  const re = new RegExp(`^(mixamorig:?)?${name}(_\\d+)?$`);
  let found = null;
  model.traverse((o) => { if (!found && re.test(o.name)) found = o; });
  if (!found) throw new Error(`the drummer has no ${name} bone`);
  return found;
};
const at = (o) => o.getWorldPosition(new THREE.Vector3());

// Turns `joint` so that `end` (somewhere below it) points at `target`.
function aim(joint, end, target) {
  const from = at(end).sub(at(joint)).normalize();
  const to = target.clone().sub(at(joint)).normalize();
  const turn = new THREE.Quaternion().setFromUnitVectors(from, to);
  const world = joint.getWorldQuaternion(new THREE.Quaternion()).premultiply(turn);
  const parent = joint.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
  joint.quaternion.copy(parent.multiply(world));
  joint.updateWorldMatrix(false, true);
}

// Two-bone reach: upper and lower bone bend toward `pole` so that `end` lands on `target` (or as near as it can).
export function reach(upper, lower, end, target, pole) {
  const s = at(upper), a = s.distanceTo(at(lower)), b = at(lower).distanceTo(at(end));
  const line = target.clone().sub(s);
  const d = Math.max(Math.abs(a - b) + 1e-4, Math.min(a + b - 1e-4, line.length()));
  line.normalize();
  const side = pole.clone().addScaledVector(line, -pole.dot(line)).normalize();
  const x = (a * a - b * b + d * d) / (2 * d);
  const elbow = s.clone().addScaledVector(line, x).addScaledVector(side, Math.sqrt(Math.max(0, a * a - x * x)));
  aim(upper, lower, elbow);
  aim(lower, end, s.clone().addScaledVector(line, d));
}

// `member` is the loaded drummer (model, holder), `kit` the placed drum kit model (its local units are STRIKES').
export function createDrummer(member, kit) {
  const arms = ["Left", "Right"].map((side) => ({
    upper: bone(member.model, `${side}Arm`), lower: bone(member.model, `${side}ForeArm`), hand: bone(member.model, `${side}Hand`),
  }));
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
      ["left", "right"].forEach((side, i) => {
        const h = handAt(plan[side], now, REST[side]);
        const goal = point(h.from).lerp(point(h.to), h.k);
        goal.y += LIFT * h.lift;
        const arm = arms[i];
        // the stick comes at the head from the shoulder's side and a little above it
        const back = at(arm.upper).sub(goal).setY(0).normalize();
        const wrist = goal.clone().addScaledVector(back, STICK * 0.9).addScaledVector(up, STICK * (0.3 + 0.35 * h.lift));
        const pole = new THREE.Vector3(0, -0.7, 0).addScaledVector(right, i ? 0.8 : -0.8).addScaledVector(forward, -0.4);
        reach(arm.upper, arm.lower, arm.hand, wrist, pole);
        const from = at(arm.hand);
        const dir = goal.clone().sub(from).normalize();
        sticks[i].position.copy(from).addScaledVector(dir, -0.06);
        sticks[i].quaternion.setFromUnitVectors(up, dir);
        // the stick is as long as the reach to the drum, within a short and a long stick
        sticks[i].scale.set(1, Math.max(0.75, Math.min(1.5, (from.distanceTo(goal) + 0.06) / STICK)), 1);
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
    // How far each stick tip is from where it is aimed, in highway units, and how raised it is (for the test).
    check() { return state.tips.map((tip, i) => ({ miss: tip.distanceTo(state.goals[i]), lift: state.lift[i] })); },
    get state() { return state; },
  };
}
