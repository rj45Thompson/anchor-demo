// core/ik/turn.js: turning on the spot with real steps. Pure mathematics, no three.js.
// A body that turns on the spot while its feet stay put twists its legs; one whose feet are carried round with it slides them. A person turns with steps:
// the head and shoulders lead, a foot is lifted, swung round and put down, then the other. This decides WHERE each foot is each frame; ik.js/three.js do the legs.
// Small turns (under `stepAngle`, 25 degrees) make no step at all: the body turns over feet that stay.
//
//   const st = new TurnStepper({stepAngle: 25 * Math.PI / 180});
//   // each frame while the character is not walking:
//   st.update(dt, yaw, [rootX, rootZ], [[ax, az], [bx, bz]]);   // yaw of the body, root position, where the animation has each ankle now
//   st.feet[i] -> {x, z, lift: metres above the floor, swinging: bool}
//   st.reset(feetXZ, yaw)  when it takes over from walking

const TAU = Math.PI * 2;
export const angleDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

export class TurnStepper {
  constructor({stepAngle = 25 * Math.PI / 180, minDur = 0.12, maxDur = 0.24, lift = 0.07, rateSmooth = 0.35} = {}) {
    Object.assign(this, {stepAngle, minDur, maxDur, lift, rateSmooth});
    this.feet = [{x: 0, z: 0, lift: 0, swinging: false, plantYaw: 0, t: 0, dur: 0, fx: 0, fz: 0, e: 0, landed: false, ahead: 0}, {x: 0, z: 0, lift: 0, swinging: false, plantYaw: 0, t: 0, dur: 0, fx: 0, fz: 0, e: 0, landed: false, ahead: 0}];
    this.yaw = 0; this.rate = 0; this.steps = 0; this.started = false;
  }
  reset(feetXZ, yaw) {
    for (let i = 0; i < 2; i++) { const f = this.feet[i]; f.x = feetXZ[i][0]; f.z = feetXZ[i][1]; f.lift = 0; f.swinging = false; f.plantYaw = yaw; }
    this.yaw = yaw; this.rate = 0; this.started = true;
  }
  update(dt, yaw, root, anim) {
    if (!this.started) this.reset(anim, yaw);
    if (dt > 0) { const r = angleDiff(yaw, this.yaw) / dt; this.rate += (r - this.rate) * Math.min(1, dt / this.rateSmooth * 4); }   // how fast the body is turning, smoothed
    this.yaw = yaw;
    const rot = (px, pz, a) => { const dx = px - root[0], dz = pz - root[1], c = Math.cos(a), s = Math.sin(a); return [root[0] + dx * c + dz * s, root[1] - dx * s + dz * c]; };   // about the root, y-axis turn by a (three.js yaw: x' = x cos + z sin)
    // start a step: the foot that is furthest behind the body, when no foot is in the air
    if (!this.feet[0].swinging && !this.feet[1].swinging) {
      const d = this.feet.map((f) => Math.abs(angleDiff(yaw, f.plantYaw))), k = d[0] >= d[1] ? 0 : 1;
      if (d[k] > this.stepAngle) {
        const f = this.feet[k], dur = Math.max(this.minDur, Math.min(this.maxDur, this.maxDur - (this.maxDur - this.minDur) * Math.min(1, (d[k] - this.stepAngle) / (Math.PI / 2))));
        f.swinging = true; f.t = 0; f.dur = dur; f.fx = f.x; f.fz = f.z;
      }
    }
    for (let i = 0; i < 2; i++) {
      const f = this.feet[i];
      f.landed = false;
      if (!f.swinging) { f.lift = 0; f.e = 0; continue; }
      f.t += dt; const s = Math.min(1, f.t / f.dur), e = s * s * (3 - 2 * s);
      const to = rot(anim[i][0], anim[i][1], this.rate * Math.max(0, f.dur - f.t) * 0.9);   // where the animated foot will be when this one lands
      f.x = f.fx + (to[0] - f.fx) * e; f.z = f.fz + (to[1] - f.fz) * e; f.lift = this.lift * Math.sin(Math.PI * s); f.e = e; f.ahead = this.rate * Math.max(0, f.dur - f.t) * 0.9;   // ahead: how far the body will still turn before this foot lands
      if (s >= 1) { f.swinging = false; f.lift = 0; f.x = to[0]; f.z = to[1]; f.plantYaw = yaw; f.landed = true; f.e = 1; this.steps++; }
    }
    return this;
  }
}
