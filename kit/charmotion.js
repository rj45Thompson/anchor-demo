// charmotion: cheap "alive" motion on top of anim/anim.js Actor, for any game that has humanoid fighters.
//   1. SOFT COAT   a coat/apron/cape hem that trails, swings past and settles, with real mass. Two springs in a chain per fighter (CPU,
//                  ~20 flops/frame) push a per-vertex mask in the vertex shader. No bones added, no re-skinning, no cloth mesh: it works on a
//                  Tripo body as it is (the coat is found from the texture colour and the height of each vertex in the bind pose).
//   2. TURN        the facing no longer snaps 180 degrees in one frame: a critically damped yaw spring turns the body on its feet in ~0.2 s.
//   3. HIT KICK    a hit throws the hem forward past the body, and a turn throws it outward.
// Use:   const cm = new CharMotion(THREE);   cm.attach(puppet, {coat: {luma: [0.38, 0.55]}});   // once per puppet, after its materials are cloned
//        every frame, after the Actor has been updated and the root position/rotation set, before render:  cm.step(puppet, dt, {face, hurt, attack})
// Nothing here edits the Actor or the rules. MIT, written for this repo. kit/demo/charmotion.html shows it alone; brawler/tests/motion_proof.py drives it in the street.

export class CharMotion {
  constructor(THREE, opts = {}) {
    this.T = THREE;
    this.o = Object.assign({turn: true, turnHz: 16, attackTurnHz: 30, lag: 0.042, maxHem: 0.34, hemHz: [6.5, 9.5], hemDamp: [0.26, 0.34]}, opts);
    this._v = new THREE.Vector3(); this._m3 = new THREE.Matrix3();
    this.on = true;
  }

  // find the coat: per-vertex weight 0..1 from (a) the texture colour being coat-coloured and (b) the vertex being below the waist, in the bind pose.
  // opts.coat: {luma: [lo, hi] smoothstep on texture luminance (white coat: [0.38,0.55]; dark coat: use invert:true with [0.1,0.25]),
  //             waist: 0.54 (fraction of body height where the coat starts to hang), hem: 0.22 (fraction below the waist where the weight is 1)}
  attach(p, {coat} = {}) {
    const T = this.T, st = {coat: !!coat, sim: null, yaw: null, yawV: 0, last: null, vel: new T.Vector3(), flare: 0, hurtWas: false};
    p.motion = st;
    st.u = {uCoatOff: {value: new T.Vector3()}, uFlare: {value: 0}};
    p.root.traverse((o) => { if (o.isSkinnedMesh) (st.meshes ||= []).push(o); });
    if (coat && st.meshes) for (const m of st.meshes) this._maskFor(m, coat);
    if (coat && st.meshes) for (const m of st.meshes) {
      const mat = m.material;
      if (!mat.map || !m.geometry.attributes.aCoat) continue;
      const prior = mat.onBeforeCompile;   // the reflection copy of the body already has its own
      mat.onBeforeCompile = (sh, rd) => {
        if (prior && prior !== mat.constructor.prototype.onBeforeCompile) prior.call(mat, sh, rd);
        sh.uniforms.uCoatOff = st.u.uCoatOff; sh.uniforms.uFlare = st.u.uFlare;
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nattribute float aCoat;\nuniform vec3 uCoatOff;\nuniform float uFlare;')
          .replace('#include <skinning_vertex>', '#include <skinning_vertex>\n{ float cm = aCoat; transformed += cm * uCoatOff' + (mat.isMeshBasicMaterial ? '' : ' + cm * cm * uFlare * normalize(objectNormal)') + '; }');
      };
      const key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : ''; mat.customProgramCacheKey = () => key + 'charmotion-coat';
      mat.needsUpdate = true;
    }
    st.sim = {a: new T.Vector3(), av: new T.Vector3(), b: new T.Vector3(), bv: new T.Vector3()};
    return st;
  }

  _maskFor(mesh, {luma = [0.38, 0.55], waist = 0.54, hem = 0.22, invert = false} = {}) {
    const g = mesh.geometry;
    if (g.attributes.aCoat || !mesh.material.map) return;
    const img = mesh.material.map.image, pos = g.attributes.position, uv = g.attributes.uv;
    // quantised (meshopt) attributes can come back as raw integers: bring them to 0..1 / -1..1 so the arithmetic below holds
    const MAX = (a) => a.array instanceof Uint16Array ? 65535 : a.array instanceof Int16Array ? 32767 : a.array instanceof Uint8Array ? 255 : a.array instanceof Int8Array ? 127 : 1;
    const gy = (a, i) => { const v = a.getY(i); return a.normalized && Math.abs(v) > 1.0001 ? v / MAX(a) : v; }, gx = (a, i) => { const v = a.getX(i); return a.normalized && Math.abs(v) > 1.0001 ? v / MAX(a) : v; };
    const cv = document.createElement('canvas'), W = cv.width = 256, H = cv.height = 256, cx = cv.getContext('2d', {willReadFrequently: true});
    cx.drawImage(img, 0, 0, W, H);
    const px = cx.getImageData(0, 0, W, H).data;
    let lo = 1e9, hi = -1e9;
    for (let i = 0; i < pos.count; i++) { const y = gy(pos, i); if (y < lo) lo = y; if (y > hi) hi = y; }
    const h = hi - lo, wy = lo + h * waist, hy = wy - h * hem, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const out = new Float32Array(pos.count);
    let n = 0;
    for (let i = 0; i < pos.count; i++) {
      const u = gx(uv, i), v = gy(uv, i);
      const xx = Math.min(W - 1, Math.max(0, Math.floor(u * W))), yy = Math.min(H - 1, Math.max(0, Math.floor((mesh.material.map.flipY ? 1 - v : v) * H)));
      const k = (yy * W + xx) * 4, L = (0.2126 * px[k] + 0.7152 * px[k + 1] + 0.0722 * px[k + 2]) / 255;
      const colour = invert ? 1 - ss(luma[0], luma[1], L) : ss(luma[0], luma[1], L);
      const down = ss(wy, hy, gy(pos, i));   // 0 at the waist, 1 by the hem
      out[i] = colour * down; if (out[i] > 0.05) n++;
    }
    g.setAttribute('aCoat', new this.T.BufferAttribute(out, 1));
    g.userData.coatVerts = n;
  }

  // one fighter, one frame. p = {root, actor, ...}; info = {face: +1/-1, hurt: bool, attack: bool, yawTarget?: number}
  step(p, dt, info = {}) {
    const st = p.motion; if (!st || !this.on) return;
    const T = this.T, o = this.o, root = p.root;
    // ---- turn: the view sets the facing in one go; ease the body round on its feet
    const target = info.yawTarget ?? root.rotation.y;
    if (st.yaw === null) st.yaw = target;
    if (!o.turn) { st.yaw = target; st._v = 0; st.turnRate = 0; }
    if (o.turn) { this._turn(st, target, dt, info.attack ? o.attackTurnHz : o.turnHz); root.rotation.y = st.yaw; }
    // ---- the coat
    if (!st.coat || dt <= 0) { st.last = (st.last || new T.Vector3()).copy(root.position); return; }
    const vel = this._v.copy(root.position).sub(st.last || root.position).divideScalar(dt); vel.y = 0; st.last = (st.last || new T.Vector3()).copy(root.position);
    st.vel.lerp(vel, 1 - Math.exp(-dt * 14));
    const s = st.sim;
    // hit: the body is thrown back, the hem carries on forward
    if (info.hurt && !st.hurtWas) s.bv.x += (info.face || 1) * 1.8;
    st.hurtWas = !!info.hurt;
    // turn: the hem swings out on the side the body turned from
    const wz = st.turnRate;   // rad/s about +y
    const tx = -st.vel.x * o.lag, tz = -st.vel.z * o.lag;
    for (let rem = dt; rem > 0;) {
      const h = Math.min(rem, 1 / 120); rem -= h;
      // stage a follows the body's motion; stage b (the hem) follows a
      this._spring(s.a, s.av, tx, 0, tz, o.hemHz[0], o.hemDamp[0], h);
      this._spring(s.b, s.bv, s.a.x, s.a.y, s.a.z, o.hemHz[1], o.hemDamp[1], h, wz * 0.012, 0.0);
    }
    const len = Math.hypot(s.b.x, s.b.z); if (len > o.maxHem) { s.b.x *= o.maxHem / len; s.b.z *= o.maxHem / len; }
    const speed = Math.hypot(st.vel.x, st.vel.z);
    const D = this._v.set(s.b.x, Math.min(0.06, speed * 0.012) , s.b.z);
    const sm = st.meshes[0]; sm.updateWorldMatrix(true, false);
    this._m3.setFromMatrix4(sm.matrixWorld).invert();
    st.u.uCoatOff.value.copy(D).applyMatrix3(this._m3);
    st.u.uFlare.value = Math.min(0.1, speed * 0.016 + Math.hypot(s.b.x, s.b.z) * 0.22);
  }

  _turn(st, target, dt, w) {
    if (dt <= 0) { st.turnRate = 0; return; }
    let err = target - st.yaw; err = Math.atan2(Math.sin(err), Math.cos(err));
    // critically damped: yaw'' = w^2 * err - 2 w yaw'
    st._v = st._v || 0;
    const prev = st.yaw;
    for (let rem = dt; rem > 0;) {
      const h = Math.min(rem, 1 / 120); rem -= h;
      const e = Math.atan2(Math.sin(target - st.yaw), Math.cos(target - st.yaw));
      st._v += (w * w * e - 2 * w * st._v) * h; st.yaw += st._v * h;
    }
    st.turnRate = st._v;
  }

  // x'' = -k(x - target) - c x'   (+ an extra sideways push in z for the turn)
  _spring(x, v, tx, ty, tz, hz, zeta, h, pushZ = 0) {
    const w = hz * 2 * Math.PI, k = w * w, c = 2 * zeta * w;
    v.x += (-k * (x.x - tx) - c * v.x) * h; v.y += (-k * (x.y - ty) - c * v.y) * h; v.z += (-k * (x.z - tz) - c * v.z + pushZ * k) * h;
    x.x += v.x * h; x.y += v.y * h; x.z += v.z * h;
  }
}
