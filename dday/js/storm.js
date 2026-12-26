// The storm on screen: rain in the slipstream, water on the turret glass, the murk that takes the other aircraft away, and lightning.
// The numbers (when, how hard, how far you can see, how often it flashes) are in weather.js.
import * as THREE from 'three';
import {Fn, If, vec2, vec3, vec4, float, uniform, attribute, screenUV, positionLocal, cameraPosition, normalize, mix, smoothstep, pow, max, dot, cross, length, abs, exp, sin, acos, atan, floor, fract, step, mx_fractal_noise_float} from 'three/tsl';
import {weather, fogDensity, markRange, newLightning, stepLightning, strikeLight} from './weather.js';
const DARK = new URLSearchParams(location.search).has('darksky');   // the old sky (js/world.js)

const AIR = [0, -9, 71];   // how rain moves past the ship, m/s: falling, and 160 mph of slipstream
const DROPS = 9000, BOX = [44, 34, 64];

export function makeStorm(scene, camera) {
  const uT = uniform(0), uRain = uniform(0), uVeil = uniform(0), uFlash = uniform(0), uWet = uniform(0), uBolt = uniform(0);
  const uStrike = uniform(new THREE.Vector3(0, 0.3, -1));
  const uInvProj = uniform(new THREE.Matrix4()), uCam = uniform(new THREE.Matrix4()), uView = uniform(new THREE.Matrix4());
  const calm = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  // ---- the murk: cloud and falling water between us and everything beyond a few hundred metres
  const veilMat = new THREE.MeshBasicNodeMaterial({transparent: true, depthWrite: false, side: THREE.BackSide, fog: false});
  {
    const d = normalize(positionLocal);
    const n = mx_fractal_noise_float(vec3(d.x, d.y.mul(1.9), d.z).mul(2.3).add(vec3(0, uT.mul(0.02), uT.mul(-0.42))), 4, 2.2, 0.55, 1).mul(0.5).add(0.5);
    const toward = max(dot(d, uStrike), 0);
    const lit = vec3(0.5, 0.57, 0.84).mul(uFlash).mul(float(0.07).add(pow(toward, 3).mul(0.55)).add(pow(toward, 24).mul(0.8))).mul(pow(n, 1.5).mul(2.4).add(0.15));
    veilMat.colorNode = vec3(...(DARK ? [0.008, 0.011, 0.018] : [0.026, 0.034, 0.052])).add(vec3(0.02, 0.026, 0.04).mul(DARK ? n : n.mul(1.6))).add(lit);
    veilMat.opacityNode = smoothstep(0.0, 0.85, uVeil).mul(n.mul(0.4).add(0.72)).min(0.99);
  }
  const veil = new THREE.Mesh(new THREE.SphereGeometry(820, 40, 24), veilMat);
  veil.frustumCulled = false; veil.renderOrder = 2; veil.visible = false;
  scene.add(veil);

  // ---- rain in the air: one mesh of streaks, moved and wrapped round the eye in the vertex shader
  const geo = new THREE.BufferGeometry();
  {
    const seed = new Float32Array(DROPS * 4 * 4), corner = new Float32Array(DROPS * 4 * 2), pos = new Float32Array(DROPS * 4 * 3), idx = new Uint32Array(DROPS * 6);
    let r = 1944;
    const rnd = () => (r = (r * 1664525 + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < DROPS; i++) {
      const s = [rnd(), rnd(), rnd(), rnd()];
      [[-1, 0], [1, 0], [-1, 1], [1, 1]].forEach((c, j) => { seed.set(s, (i * 4 + j) * 4); corner.set(c, (i * 4 + j) * 2); });
      idx.set([0, 1, 2, 2, 1, 3].map((k) => k + i * 4), i * 6);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(DROPS * 4 * 3), 3));
    geo.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
    geo.setAttribute('corner', new THREE.BufferAttribute(corner, 2));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
  }
  const rainMat = new THREE.MeshBasicNodeMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false});
  {
    const s = attribute('seed', 'vec4'), c = attribute('corner', 'vec2'), box = vec3(...BOX);
    const speed = s.w.mul(0.35).add(0.82);
    const gust = vec3(sin(uT.mul(0.7)).mul(9), sin(uT.mul(1.1).add(2)).mul(5), 0);
    const vel = vec3(...AIR).mul(speed);
    const wander = vec3(sin(uT.mul(0.7)).mul(-12.8), sin(uT.mul(1.1).add(2)).mul(-4.5), 0);
    const p = fract(s.xyz.add(vel.mul(uT).add(wander).sub(cameraPosition).div(box))).sub(0.5).mul(box);   // relative to the eye
    const along = vel.add(gust);
    const dist = length(p);
    const side = normalize(cross(along, p)).mul(max(dist.mul(0.00085), 0.0035));
    const long = along.mul(0.0135);
    rainMat.positionNode = p.add(cameraPosition).add(side.mul(c.x)).sub(long.mul(c.y));
    const view = normalize(p);
    const ahead = pow(max(view.z.negate(), 0), 2);
    const edge = smoothstep(2.2, 5, dist).mul(float(1).sub(smoothstep(17, 30, dist)));
    const on = smoothstep(0, 0.08, uRain.mul(ahead.mul(0.5).add(0.62)).sub(s.w.mul(0.92)));
    const v = c.y.toVarying();
    const a = edge.mul(on).mul(ahead.mul(1.5).add(0.75)).toVarying();
    const toward = max(dot(view, uStrike), 0).toVarying();
    rainMat.colorNode = vec3(0.085, 0.1, 0.135).add(vec3(0.55, 0.62, 0.85).mul(uFlash).mul(toward.mul(1.2).add(0.45)));
    rainMat.opacityNode = a.mul(float(1).sub(v)).mul(smoothstep(0, 0.12, v)).mul(0.9);
  }
  const rain = new THREE.Mesh(geo, rainMat);
  rain.frustumCulled = false; rain.renderOrder = 4; rain.visible = false;
  scene.add(rain);

  // ---- forked lightning: a branching channel built afresh for each strike
  const MAX = 700;
  const bGeo = new THREE.BufferGeometry();
  bGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 12), 3).setUsage(THREE.DynamicDrawUsage));
  bGeo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(MAX * 12), 3));
  bGeo.setAttribute('across', new THREE.BufferAttribute(new Float32Array(MAX * 8), 2).setUsage(THREE.DynamicDrawUsage));
  {
    const idx = new Uint32Array(MAX * 6);
    for (let i = 0; i < MAX; i++) idx.set([0, 1, 2, 2, 1, 3].map((k) => k + i * 4), i * 6);
    bGeo.setIndex(new THREE.BufferAttribute(idx, 1));
  }
  const boltMat = new THREE.MeshBasicNodeMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false});
  {
    const a = attribute('across', 'vec2'), x = abs(a.x);
    const core = exp(x.mul(x).mul(-220)), glow = exp(x.mul(-5.5)).mul(0.14);
    boltMat.colorNode = vec3(0.72, 0.78, 1.0).mul(core.mul(9).add(glow.mul(2.2))).mul(a.y);
    boltMat.opacityNode = uBolt.min(1).mul(float(1).sub(smoothstep(0.82, 1, x))).mul(float(1).sub(uVeil.mul(0.55)));
  }
  const bolt = new THREE.Mesh(bGeo, boltMat);
  bolt.frustumCulled = false; bolt.renderOrder = 3; bolt.visible = false;
  scene.add(bolt);

  function buildBolt(s) {
    const P = bGeo.attributes.position.array, A = bGeo.attributes.across.array, r = Math.random;
    let n = 0;
    const eye = camera.position, d = new THREE.Vector3(), side = new THREE.Vector3(), mid = new THREE.Vector3();
    const channel = (from, to, levels, rough) => {
      let pts = [from, to], amp = from.distanceTo(to) * rough;
      for (let l = 0; l < levels; l++) {
        const next = [pts[0]];
        for (let i = 1; i < pts.length; i++) {
          next.push(pts[i - 1].clone().add(pts[i]).multiplyScalar(0.5).add(new THREE.Vector3(r() - 0.5, (r() - 0.5) * 0.5, r() - 0.5).multiplyScalar(amp * 2)), pts[i]);
        }
        pts = next; amp *= 0.53;
      }
      return pts;
    };
    const ribbon = (pts, w0, w1, bright) => {
      for (let i = 1; i < pts.length && n < MAX; i++, n++) {
        const a = pts[i - 1], b = pts[i], k0 = (i - 1) / (pts.length - 1), k1 = i / (pts.length - 1);
        d.subVectors(b, a); mid.addVectors(a, b).multiplyScalar(0.5).sub(eye);
        side.crossVectors(d, mid).normalize();
        const wa = w0 + (w1 - w0) * k0, wb = w0 + (w1 - w0) * k1;
        d.normalize().multiplyScalar(wa * 0.04);
        [[a, -wa, -1], [a, wa, 1], [b, -wb, -1], [b, wb, 1]].forEach(([p, w, x], j) => {
          P.set([p.x + side.x * w, p.y + side.y * w, p.z + side.z * w], n * 12 + j * 3);
          A.set([x, bright], n * 8 + j * 2);
        });
      }
    };
    const top = new THREE.Vector3(Math.sin(s.az) * s.dist, s.dist * (0.32 + r() * 0.25) + 250, -Math.cos(s.az) * s.dist);
    const end = top.clone().add(new THREE.Vector3((r() - 0.5) * s.dist * 0.7, -s.dist * (0.85 + r() * 0.5) - 700, (r() - 0.5) * s.dist * 0.7));
    const w = s.dist * 0.014, main = channel(top, end, 7, 0.11);
    ribbon(main, w * 1.15, w * 0.6, 1);
    const forks = 4 + Math.floor(r() * 5);
    for (let f = 0; f < forks; f++) {
      const from = main[Math.floor((0.08 + r() * 0.7) * main.length)], len = from.distanceTo(end) * (0.2 + r() * 0.5);
      const to = from.clone().add(new THREE.Vector3((r() - 0.5) * 1.7, -0.25 - r(), (r() - 0.5) * 1.7).normalize().multiplyScalar(len));
      const br = channel(from, to, 5, 0.13);
      ribbon(br, w * 0.6, w * 0.15, 0.42);
      if (r() < 0.6) { const q = br[Math.floor((0.3 + r() * 0.4) * br.length)]; ribbon(channel(q, q.clone().add(new THREE.Vector3((r() - 0.5) * 1.6, -0.3 - r(), (r() - 0.5) * 1.6).normalize().multiplyScalar(len * 0.4)), 4, 0.15), w * 0.3, w * 0.08, 0.2); }
    }
    P.fill(0, n * 12);
    bGeo.attributes.position.needsUpdate = bGeo.attributes.across.needsUpdate = true;
    bGeo.setDrawRange(0, n * 6);
    uStrike.value.copy(top).add(end).multiplyScalar(0.5).normalize();
  }

  // the flash from behind: what puts a rim of light round the formation
  const back = new THREE.DirectionalLight(0xc9d6ff, 0);
  scene.add(back);

  const L = newLightning();
  const fogDark = DARK ? new THREE.Color(0.010, 0.013, 0.022) : new THREE.Color(0.034, 0.044, 0.066), fogLit = new THREE.Color(0.07, 0.085, 0.14);
  let clock = 0, shock = 0, gunner = false;
  const api = {
    flash: 0, range: Infinity, rain: 0, veil: 0, density: 0, lightning: L,
    // for the play script and for reading frames: hold a strike lit ({fork, az, dist, power}), or null for the real sky
    hold: null,
    strike(o = {}) {
      const s = {strokes: [{at: 0, a: 1, decay: 5}], fork: true, dist: 2200, az: 0, el: 0.2, power: 1, thunderIn: 2, ...o};
      L.strike = s; L.age = 0; L.next = Math.max(L.next, 3); L.thunder.push({in: s.thunderIn, dist: s.dist, power: s.power, az: s.az});
      begin(s);
    },
    // every frame, after the world has drawn its own sky for this clock
    update(dt, S, battle, night, sound, combat) {
      const run = battle && S.mode !== 'title' && S.mode !== 'room';
      const W = run ? weather(night.clock) : {rain: 0, veil: 0, storm: 0};
      if (run && battle.sky) W.rain = battle.sky.white * 0.8;   // the wet of the cloud tears past while we drop through it
      const step = S.mode === 'pause' ? 0 : dt, playing = S.mode === 'play';
      clock += step;
      const inAir = !(battle && (battle.phase === 'drop' || battle.phase === 'won'));
      const s = stepLightning(L, playing || S.mode === 'look' ? step : 0, W.storm, calm);
      if (s) begin(s);
      let flash = L.strike ? strikeLight(L.strike, L.age) : 0;
      if (this.hold !== null) flash = this.hold;
      if (!run) flash = 0;
      this.flash = flash; this.rain = W.rain; this.veil = inAir ? W.veil : W.veil * 0.3;
      uT.value = clock; uRain.value = W.rain; uVeil.value = this.veil; uFlash.value = flash;
      uBolt.value = L.strike?.fork && run ? flash * 1.6 : 0;
      bolt.visible = uBolt.value > 0.01;
      veil.visible = this.veil > 0.01; rain.visible = W.rain > 0.01;
      veil.position.copy(camera.position);
      this.density = fogDensity(this.veil, clock);
      // a flash reaches further through the murk, so what is out there stands against it
      const d = this.density * (1 - 0.72 * Math.min(1, flash));
      if (d > scene.fog.density) scene.fog.density = d;
      scene.fog.color.lerp(fogDark, Math.min(1, this.veil * 1.5)).lerp(fogLit, Math.min(1, flash) * 0.45);
      this.range = markRange(this.density, flash);
      back.position.copy(uStrike.value).multiplyScalar(1000);
      back.intensity = flash * 7;
      combat.veil((1 - 0.75 * this.veil) * (1 - Math.min(1, flash * 1.6)), 1 - 0.85 * this.veil);
      shock *= Math.exp(-2.6 * step);
      for (const q of L.heard) {
        if (!playing) continue;
        if (q.dist < 1600) shock = Math.max(shock, 2.6 * q.power * (1 - q.dist / 2000));
        sound.thunder(q.dist, q.power);
      }
      const rough = this.veil * (0.5 + 1.4 * Math.max(0, Math.sin(clock * 0.83) * Math.sin(clock * 0.29 + 1)));
      night.buffet = Math.max(night.buffet, rough + shock);
      sound.rain(playing ? W.rain : 0);
      gunner = run && battle.phase === 'run' && S.mode !== 'cine';
    },
    // before the frame is drawn: what the glass needs to know about where the gunner is looking
    frame(dt) {
      const want = gunner ? this.rain : 0;
      // water stays on the glass a while after the rain has stopped
      const k = 1 - Math.exp(-(want > uWet.value ? 0.7 : 0.12) * dt);
      uWet.value = gunner ? uWet.value + (want - uWet.value) * k : 0;
      uInvProj.value.copy(camera.projectionMatrixInverse);
      uCam.value.copy(camera.matrixWorld);
      uView.value.copy(camera.matrixWorldInverse);
    },
    // water on the turret glass, laid over the rendered scene. Drops are fixed to the glass in the ship's frame
    // and run from the nose to the tail, so they stay put as the turret turns and stream the way the air does.
    glass: (color) => Fn(() => {
      const at = screenUV;
      const out = color.sample(at).toVar();
      If(uWet.greaterThan(0.01), () => {
        const far = uInvProj.mul(vec4(at.x.mul(2).sub(1), float(1).sub(at.y.mul(2)), 0.5, 1));
        const dw = normalize(uCam.mul(vec4(normalize(far.xyz.div(far.w)), 0)).xyz).toVar();
        const hash3 = (p) => fract(sin(vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)))).mul(43758.5453));
        // beads that sit and shiver, two sizes
        const beads = (scale, seed, share) => {
          const p = dw.mul(scale), id = floor(p), h = hash3(id.add(seed));
          const off = p.sub(id.add(h.mul(0.5).add(0.25))).toVar();
          const tan = off.sub(dw.mul(dot(off, dw)));
          const rad = h.y.mul(0.17).add(0.12);
          const life = sin(fract(h.x.add(uT.mul(h.y.mul(0.06).add(0.025)))).mul(Math.PI));
          const m = smoothstep(rad, rad.mul(0.55), length(off)).mul(step(h.z, uWet.mul(share))).mul(smoothstep(0, 0.35, life));
          return {m, n: tan.div(rad).mul(m)};
        };
        const b1 = beads(48, 0, 0.36), b2 = beads(96, 19.7, 0.6);
        // runnels: in angle from the nose and angle round it, moving aft
        const theta = acos(dw.z.negate().clamp(-1, 1)), phi = atan(dw.y, dw.x);
        const COLS = 150;
        const cf = phi.div(2 * Math.PI).add(0.5).mul(COLS), ci = floor(cf);
        const hc = hash3(vec3(ci, 3.1, 7.7));
        const u = fract(cf).sub(0.5).add(sin(theta.mul(11).add(hc.x.mul(6.28))).mul(0.13));
        const run = theta.mul(2.6).sub(uT.mul(hc.y.mul(1.1).add(0.55))).add(hc.z.mul(7));
        const kk = fract(run), hk = hash3(vec3(ci, floor(run), 1.3));
        const live = step(hk.x, uWet.mul(0.34)).mul(smoothstep(0.12, 0.4, theta)).mul(float(1).sub(smoothstep(2.75, 3.05, theta)));
        const wide = sin(theta).mul(2 * Math.PI / COLS);
        const dx = u.mul(wide).div(hk.y.mul(0.002).add(0.0032)), dy = kk.sub(0.86).div(2.6).div(hk.z.mul(0.005).add(0.0075));
        const head = smoothstep(1, 0.5, length(vec2(dx, dy))).mul(live);
        const trail = smoothstep(1, 0.15, abs(dx.mul(1.35))).mul(smoothstep(0.05, 0.82, kk)).mul(float(1).sub(smoothstep(0.84, 0.88, kk))).mul(live);
        const ePhi = vec3(sin(phi).negate(), phi.cos(), 0), eTheta = vec3(theta.cos().mul(phi.cos()), theta.cos().mul(phi.sin()), sin(theta));
        const nW = b1.n.add(b2.n).add(ePhi.mul(dx).add(eTheta.mul(dy)).mul(head)).add(ePhi.mul(dx.mul(1.35).mul(trail).mul(0.8)));
        const nV = uView.mul(vec4(nW, 0)).xy;
        const mask = b1.m.add(b2.m).add(head).add(trail.mul(0.5)).min(1);
        const bent = color.sample(at.add(vec2(nV.x.negate(), nV.y).mul(0.022)));
        const glint = pow(max(dot(nV, vec2(-0.55, 0.83)), 0), 2).mul(mask);
        const rim = smoothstep(0.25, 0.9, length(nV)).mul(mask);
        const light = vec3(0.022, 0.028, 0.042).add(vec3(0.5, 0.57, 0.8).mul(uFlash.min(1.3).mul(0.3)));
        out.assign(vec4(mix(out.rgb, bent.rgb.mul(1.08), mask).mul(float(1).sub(rim.mul(0.35))).add(light.mul(glint.mul(2.6).add(mask.mul(0.22)))), out.a));
      });
      return out;
    })(),
  };
  function begin(s) {
    if (s.fork) buildBolt(s);
    else uStrike.value.set(Math.sin(s.az) * Math.cos(s.el), Math.sin(s.el), -Math.cos(s.az) * Math.cos(s.el));
  }
  return api;
}
