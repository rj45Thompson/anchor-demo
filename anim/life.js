// anim/life.js: the small things that make a body read as alive, on top of whatever clip is playing (AAA_STANDARD M03, M07, M08, M09).
// One Life per Actor (the Actor makes it: actor.life). Everything is a few bone rotations a frame; no allocation.
//   M03 weight in speed   the spine leans into a start, a run, and back into a stop (from how fast the root really moves)
//   M07 eyes front        actor.life.lookAt(point | object | null): head and neck turn to it first, within a believable range
//   M08 idle is alive     breathing, weight shift, a glance or shoulder roll every 6 to 12 s, never in step with the next actor (own seed)
// The Actor calls life.apply(pose, dt) once a frame after the clips, the inertial offset and the turn.
const BONES = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];
const J = Object.fromEntries(BONES.map((b, i) => [b, i]));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
// P[3 + 4 j ..]: parent-relative rotation in the canonical frame (x left, y up, z forward). exp(angle about axis) * q
function rot(P, j, ax, a) {
  if (!a) return; const i = 3 + j * 4, h = a / 2, sn = Math.sin(h), cs = Math.cos(h), x = P[i], y = P[i + 1], z = P[i + 2], w = P[i + 3];
  if (ax === 0) { P[i] = cs * x + sn * w; P[i + 1] = cs * y - sn * z; P[i + 2] = cs * z + sn * y; P[i + 3] = cs * w - sn * x; }
  else if (ax === 1) { P[i] = cs * x + sn * z; P[i + 1] = cs * y + sn * w; P[i + 2] = cs * z - sn * x; P[i + 3] = cs * w - sn * y; }
  else { P[i] = cs * x - sn * y; P[i + 1] = cs * y + sn * x; P[i + 2] = cs * z + sn * w; P[i + 3] = cs * w - sn * z; }
}

export class Life {
  constructor(actor, opts = {}) {
    const T = actor.T; this.a = actor; this.T = T;
    const seed = actor.seed ?? 1, h = (n) => { const x = Math.sin((seed + n) * 12.9898) * 43758.5453; return x - Math.floor(x); };
    this.h = h; this.on = true;
    this.lean = opts.lean ?? 1; this.breath = opts.breath ?? 1; this.fidgets = opts.fidgets ?? 1;
    this.prev = new T.Vector3(); this.have = false; this.v = new T.Vector3(); this.speed = 0; this.acc = 0; this.leanA = 0; this.leanV = 0; this.vf = 0;
    this.t = h(3) * 20; this.breathHz = 0.24 + 0.06 * h(4); this.sway = h(5) * 6.28;
    this.fid = { at: this.t + 6 + 6 * h(6), kind: 0, t: 99, side: 1, until: 0, n: 0 };
    this.look = null; this.lookW = 0; this.ly = 0; this.lyV = 0; this.lp = 0; this.lpV = 0; this.maxYaw = 1.25; this.maxPitch = 0.5;
    this.q = new T.Quaternion(); this.p = new T.Vector3(); this.d = new T.Vector3(); this.f = new T.Vector3();
    this.shift = 0; this.shiftTo = 1; this.shiftV = 0;
  }

  /** Look at a world point ({x,y,z}) or an Object3D. null lets go. */
  lookAt(target, weight = 1) { this.look = target || null; this.lookTarget = weight; }

  _targetPoint(out) { const t = this.look; if (!t) return null; if (t.isObject3D) return t.getWorldPosition(out); return out.set(t.x, t.y, t.z); }

  apply(P, dt) {
    if (!this.on) return;
    const a = this.a, root = a.root;
    // ---- how the root really moves, in the way the body faces
    root.getWorldPosition(this.p); root.getWorldQuaternion(this.q);
    if (dt > 0) {
      if (this.have) {
        this.v.copy(this.p).sub(this.prev).divideScalar(dt); this.v.y = 0;
        this.f.copy(a.ax.fwd).applyQuaternion(this.q); this.f.y = 0; this.f.normalize();
        const vf = this.v.dot(this.f), sp = Math.hypot(this.v.x, this.v.z), k = 1 - Math.exp(-dt * 12);
        // the root of a game can jump (teleport, knockback reset): ignore absurd speeds
        if (sp < 40) { this.acc += ((vf - this.vf) / dt - this.acc) * (1 - Math.exp(-dt * 10)); this.vf = vf; this.speed += (sp - this.speed) * k; }
      }
      this.prev.copy(this.p); this.have = true; this.t += dt;
    }
    const sc = root.matrixWorld.getMaxScaleOnAxis() || 1, u = a.leg * sc;   // body size in world units: lean in leg-lengths per second so a tall and a short fighter lean alike
    // ---- M03: lean into speed and acceleration; back into a stop. spring, then spread over the spine
    const want = clamp(0.075 * (this.vf / u) + 0.012 * (this.acc / u), -0.28, 0.32) * this.lean;
    if (dt > 0) { const w = 14, x0 = this.leanA - want, j1 = this.leanV + w * x0, e = Math.exp(-w * dt); this.leanA = want + e * (x0 + j1 * dt); this.leanV = e * (this.leanV - w * j1 * dt); }
    rot(P, J.Spine, 0, this.leanA * 0.4); rot(P, J.Spine1, 0, this.leanA * 0.35); rot(P, J.Spine2, 0, this.leanA * 0.25);
    // ---- M08: alive at rest. fades out as soon as the body moves or a blow is thrown
    const still = (1 - smooth(this.speed / u / 0.5)) * (a.layered ? 0 : 1), tt = this.t;
    const br = Math.sin(tt * 6.283 * this.breathHz + this.sway) * this.breath;
    rot(P, J.Spine1, 0, -0.012 * br); rot(P, J.Spine2, 0, -0.016 * br); rot(P, J.Neck, 0, 0.008 * br);
    rot(P, J.LeftShoulder, 2, 0.01 * br * still); rot(P, J.RightShoulder, 2, -0.01 * br * still);
    // weight shifts from one foot to the other every little while: hips roll one way, chest the other
    if (dt > 0) {
      const F = this.fid;
      if (still > 0.9 && tt > F.at && F.t > 2.6) { F.kind = (F.n++ + (this.h(9) > 0.5 ? 1 : 0)) % 3; F.t = 0; F.side = this.h(20 + F.n) > 0.5 ? 1 : -1; F.at = tt + 6 + 6 * this.h(30 + F.n); if (F.kind === 0) this.shiftTo = -this.shiftTo; }
      F.t += dt;
      const w = 5, x0 = this.shift - this.shiftTo, j1 = this.shiftV + w * x0, e = Math.exp(-w * dt); this.shift = this.shiftTo + e * (x0 + j1 * dt); this.shiftV = e * (this.shiftV - w * j1 * dt);
    }
    rot(P, J.Hips, 2, 0.03 * this.shift * still * this.fidgets); rot(P, J.Spine1, 2, -0.02 * this.shift * still * this.fidgets);
    const F = this.fid, ph = F.t / 1.3, bump = F.t < 1.3 ? Math.sin(Math.PI * smooth(ph)) : 0;   // a glance or a shrug, 1.3 s long
    if (F.kind === 1) rot(P, J.Head, 1, 0.42 * F.side * bump * still * this.fidgets);                                   // look aside
    else if (F.kind === 2) { rot(P, J.LeftShoulder, 2, 0.12 * bump * still * this.fidgets); rot(P, J.RightShoulder, 2, -0.12 * bump * still * this.fidgets); rot(P, J.Neck, 0, -0.06 * bump * still * this.fidgets); }   // shrug
    // ---- M07: head and neck turn to the target, within range; yaw first, pitch with it
    const tgt = this.look ? this._targetPoint(this.d) : null;
    let ty = 0, tp = 0, tw = 0;
    if (tgt && a.bones.Head) {
      a.bones.Head.getWorldPosition(this.p);
      const dx = tgt.x - this.p.x, dy = tgt.y - this.p.y, dz = tgt.z - this.p.z, flat = Math.hypot(dx, dz);
      this.f.copy(a.ax.fwd).applyQuaternion(this.q);
      ty = wrap(Math.atan2(dx, dz) - Math.atan2(this.f.x, this.f.z)); tp = Math.atan2(dy, flat) - 0.0;
      // looking too far behind: let go slowly instead of snapping to the other shoulder
      tw = (this.lookTarget ?? 1) * (1 - smooth((Math.abs(ty) - 1.45) / 0.5));
      ty = clamp(ty, -this.maxYaw, this.maxYaw); tp = clamp(-tp, -this.maxPitch, this.maxPitch);   // positive pitch about left tips the head forward = look down
    }
    if (dt > 0) {
      const k = 1 - Math.exp(-dt * 9); this.lookW += (tw - this.lookW) * (1 - Math.exp(-dt * 6));
      const w = 22, x0 = this.ly - ty, j1 = this.lyV + w * x0, e = Math.exp(-w * dt); this.ly = ty + e * (x0 + j1 * dt); this.lyV = e * (this.lyV - w * j1 * dt);
      this.lp += (tp - this.lp) * k;
    }
    const lw = this.lookW;
    if (lw > 0.001) {
      rot(P, J.Spine2, 1, this.ly * 0.12 * lw); rot(P, J.Neck, 1, this.ly * 0.38 * lw); rot(P, J.Head, 1, this.ly * 0.5 * lw);
      rot(P, J.Neck, 0, this.lp * 0.4 * lw); rot(P, J.Head, 0, this.lp * 0.6 * lw);
    }
  }
}
