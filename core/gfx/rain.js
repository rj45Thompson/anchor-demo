// falling rain with splashes, drawn only by the graphics card: no work per drop in the game, drops stay where they are in the world when the camera moves, and lamps colour them. WebGPU and WebGL 2.
// From billpwchan/neon-zenith src/atmos/rain.js at bf7c31a8076e24d482352d4e21cb0066d864324c, MIT, Copyright (c) 2026 Bill Chan (THIRD_PARTY_GFX.md).
// Changed: three and TSL are passed in, lamps instead of a baked city light map, a roof function instead of a height map, one uniform per setting.
import { hashes } from './noise.js';

// For a fast camera (a race car). share: how much of the camera's speed leans the drops, shutter: seconds of its way a drop is drawn long, cut: a camera faster than this (m/s) has jumped. crown: size of a splash in metres.
// lens: true for a game that films with a long lens: it makes the drops right in front of it as wide as poles, so they fade out further away.

// how much nearer a lens draws things than a plain one of 60 degrees; never less than 1
export const lensPull = (fov) => Math.max(1, Math.tan(Math.PI / 6) / Math.tan(Math.max(1, fov) * Math.PI / 360));

// how many drops for a level of picture (0 .. 1)
export const dropCounts = (full, q) => { const k = Math.max(0, Math.min(1, q)); return { near: Math.round(full.near * k), far: Math.round(full.far * k), splash: Math.round(full.splash * k) }; };

// K = { THREE, TSL } (three/webgpu and three/tsl). lamps: up to 8 of { x, y, z, color, reach, power }. roof(xz) -> node with the height that keeps the rain off.
// over: for a camera that looks down on a board from outside the rain. { x, z, wide, deep, high, crown, bright, thick, long }: the rain stands round that place and not round the camera; crown = size of a splash in metres, bright = how strongly a drop is seen, thick and long = times its size (1). x, z, wide and deep may be uniforms.
export function makeRain(K, { near = 5000, far = 7000, splash = 900, wind = [1.6, 0.6], fall = 11.5, floor = 0, roof = null, lamps = [], sky = 0x6b7690, seed = 1, over = null, share = 0.85, shutter = 0.034, cut = 80, crown = 0.15, lens = false } = {}) {
  const { THREE, TSL } = K, { hash12 } = hashes(K), full = { near, far, splash };
  const { Fn, instanceIndex, positionGeometry, cameraPosition, varyingProperty, vec2, vec3, float, fract, mix, smoothstep, step, normalize, cross, length, max, abs, uniform } = TSL;
  const time = uniform(0), amount = uniform(1), camVel = uniform(new THREE.Vector3()), zoom = uniform(1), skyCol = uniform(new THREE.Color(sky));
  const L = lamps.slice(0, 8).map((l) => ({ at: uniform(new THREE.Vector3(l.x, l.y, l.z)), col: uniform(new THREE.Color(l.color).multiplyScalar(l.power ?? 1)), reach: l.reach ?? 8 }));
  const lit = (p) => { let c = vec3(skyCol).mul(0.3); for (const l of L) { const k = float(1).sub(length(p.sub(l.at)).div(l.reach)).max(0); c = c.add(vec3(l.col).mul(k.mul(k))); } return c; };
  const cover = (xz) => roof ? max(roof(xz), float(floor)) : float(floor);
  const spot = over ? vec3(over.x ?? 0, floor + over.high / 2, over.z ?? 0) : cameraPosition, bright = over?.bright ?? 1;
  const inside = (p, a, b) => smoothstep(a, b, length(p.sub(spot).xz.div(vec2(over.wide, over.deep))));   // fades towards an oval edge, so the box is never seen
  const group = new THREE.Group(); group.name = 'rain';

  const quads = (count, material, order) => {
    const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('normal', q.attributes.normal); g.instanceCount = count;
    const m = new THREE.Mesh(g, material); m.frustumCulled = false; m.renderOrder = order; group.add(m); return m;
  };
  const glow = () => new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });

  const layer = (count, box, height, width, alpha, sd) => {
    const m = glow(), vA = varyingProperty('float', 'vDropA'), vC = varyingProperty('vec3', 'vDropC'), vX = varyingProperty('float', 'vDropX');
    m.positionNode = Fn(() => {
      const id = float(instanceIndex), s = float(sd), h = vec3(hash12(vec2(id, s)), hash12(vec2(id.add(17.1), s)), hash12(vec2(id.mul(1.37), s.add(3))));
      const vel = vec3(wind[0], -fall, wind[1]).mul(mix(float(0.85), float(1.15), hash12(vec2(id, 9.3)))), size = over ? vec3(over.wide, over.high, over.deep) : vec3(box, height, box);
      // a fixed place in the world that falls and drifts, folded into the box round the camera
      const rel = h.mul(size).add(vel.mul(time)).sub(spot), p = spot.add(fract(rel.div(size).add(0.5)).sub(0.5).mul(size)).toVar();
      const seenVel = vel.sub(camVel.mul(share)), axis = normalize(seenVel), len = length(seenVel).mul(shutter * (over?.long ?? 1)).clamp(0.2, 2.2);
      const to = p.sub(cameraPosition), dist = length(to).max(1e-3), side = normalize(cross(axis, to.div(dist)));
      const w = max(float(width), dist.mul(0.0011 * (over?.thick ?? 1)));   // never thinner than about a pixel; as it widens it dims
      vA.assign(float(alpha).mul(float(width).div(w)).mul(smoothstep(0.6, 2.5, lens ? dist.div(zoom) : dist)).mul(over ? inside(p, 0.5, 0.3).mul(bright) : smoothstep(box * 0.5, box * 0.28, length(to.xz))).mul(step(cover(p.xz), p.y)).mul(amount));
      vC.assign(lit(p)); vX.assign(positionGeometry.x);
      return p.add(axis.mul(positionGeometry.y.mul(len))).add(side.mul(positionGeometry.x.mul(w)));
    })();
    const across = float(1).sub(abs(vX).mul(2)).max(0);
    m.colorNode = vC; m.opacityNode = vA.mul(across.mul(across));
    return quads(count, m, 5);
  };

  const crowns = () => {
    const m = glow(), vA = varyingProperty('float', 'vCrownA'), vC = varyingProperty('vec3', 'vCrownC'), vP = varyingProperty('vec2', 'vCrownP'), box = 26;
    m.positionNode = Fn(() => {
      const id = float(instanceIndex), t = time.div(0.55).add(hash12(vec2(id, 5.3))), turn = t.floor(), life = fract(t);
      const xz = spot.xz.add(vec2(hash12(vec2(id, turn)), hash12(vec2(turn, id.add(3.3)))).sub(0.5).mul(over ? vec2(over.wide, over.deep) : box)), y = cover(xz).add(0.02), p = vec3(xz.x, y, xz.y);
      const s = smoothstep(0, 0.18, life).mul(over?.crown ?? crown).add(0.02), to = cameraPosition.sub(p), right = normalize(vec3(to.z, 0, to.x.negate()));
      vA.assign(step(life, 0.3).mul(float(1).sub(smoothstep(0.05, 0.3, life))).mul(over ? inside(p, 0.5, 0.35).mul(bright) : smoothstep(box * 0.5, box * 0.2, length(to))).mul(amount).mul(0.55));
      vC.assign(lit(p).mul(1.4)); vP.assign(positionGeometry.xy.add(0.5));
      return p.add(right.mul(positionGeometry.x.mul(s))).add(vec3(0, positionGeometry.y.add(0.5).mul(s).mul(0.7), 0));
    })();
    const q = vP.sub(vec2(0.5, 0)), ring = float(1).sub(smoothstep(0, 0.08, abs(length(q.mul(vec2(1, 1.6))).sub(0.42)))), dots = step(0.5, fract(q.x.mul(9).add(0.25)));
    m.colorNode = vC; m.opacityNode = vA.mul(ring).mul(dots.mul(0.6).add(0.4));
    return quads(splash, m, 4);
  };

  const parts = { near: layer(near, 22, 14, 0.008, 1, seed + 0.3), far: layer(far, 70, 34, 0.014, 0.65, seed + 6.9), splash: crowns() };
  const last = new THREE.Vector3(), now = new THREE.Vector3(); let seen = false;
  return {
    group, amount, lamps: L,
    // once a frame, after the camera has moved. A jump of the camera (a cut) does not smear the drops.
    update(dt, camera) {
      time.value += dt; camera.getWorldPosition(now);
      if (seen && dt > 0) { camVel.value.copy(now).sub(last).divideScalar(dt); if (camVel.value.length() > cut) camVel.value.set(0, 0, 0); }
      last.copy(now); seen = true; if (lens && camera.isPerspectiveCamera) zoom.value = Math.sqrt(lensPull(camera.getEffectiveFOV()));   // the root: all of it and a long shot has no rain left
    },
    setQuality(q) { const n = dropCounts(full, q); for (const k in n) { parts[k].geometry.instanceCount = n[k]; parts[k].visible = n[k] > 0; } },
    dispose() { group.removeFromParent(); for (const k in parts) { parts[k].geometry.dispose(); parts[k].material.dispose(); } },
  };
}
