// toy-style water for a beach, a pool or a sea: waves you can ask for their height, clear in the shallows and dark in the deep, bent view of the floor, dancing light on it, foam where it meets things. WebGPU and WebGL 2.
// From norio/three-stylized-water src/water at 47cc9020e3926e648cef247687209f16736d078b, MIT, Copyright (c) 2025 MatrixRex, Copyright (c) 2026 norio (THIRD_PARTY_GFX.md).
// Changed: three and TSL are passed in, about 20 settings instead of 90, up to 4 waves, our own noise instead of its pictures, the light on the floor is placed on the floor itself (no guessed parallax), and heightAt() for boats and swimmers.
import { noiseTexture } from './noise.js';

export const LOOKS = {
  beach: { shallow: 0x3fd6cc, deep: 0x0b5f8c, foam: 0xffffff, clear: 1.6, caustic: 0.55, ripple: 0.35, shore: 0.55, crest: 0.25, waves: [{ dir: [0.2, 1], length: 9, height: 0.10, speed: 1 }, { dir: [-0.5, 1], length: 5, height: 0.05, speed: 1.1 }] },
  pool: { shallow: 0x7fe6f2, deep: 0x1f9fd0, foam: 0xf4ffff, clear: 4, caustic: 1.0, ripple: 0.22, shore: 0.05, crest: 0, waves: [{ dir: [1, 0.4], length: 3.1, height: 0.012, speed: 0.8 }, { dir: [-0.6, 1], length: 2.2, height: 0.009, speed: 0.9 }] },
  sea: { shallow: 0x2f8f9c, deep: 0x0a2b42, foam: 0xe8f2f4, clear: 3, caustic: 0, ripple: 0.6, shore: 0.45, crest: 1, mirror: 0.6, waves: [{ dir: [1, 0.2], length: 46, height: 0.9, speed: 1 }, { dir: [0.7, -0.6], length: 27, height: 0.45, speed: 1 }, { dir: [0.4, 1], length: 13, height: 0.2, speed: 1.1 }] },
};

// a wave as the numbers the sums need: turning per metre and per second (deep water: long waves run faster)
export const waveNumbers = ({ dir = [1, 0], length = 8, height = 0.1, speed = 1 }) => { const l = Math.hypot(dir[0], dir[1]) || 1, k = 2 * Math.PI / Math.max(0.1, length); return { x: dir[0] / l, z: dir[1] / l, k, w: Math.sqrt(9.8 * k) * speed, a: height }; };
export const heightOf = (waves, x, z, t) => { let y = 0; for (const n of waves) y += n.a * Math.cos(n.k * (n.x * x + n.z * z) - n.w * t); return y; };

// logDepth: true when the renderer uses logarithmicDepthBuffer.
// Put the material on a flat mesh that lies in x and z (subdivided if the waves are to be seen from the side). Draw it after the solid things (it is transparent, so three does).
export function makeWater(K, options = {}) {
  const { THREE, TSL } = K, o = { sky: 0xa9dcf5, horizon: 0xe6f4f8, sun: [0.4, 0.7, 0.3], sunColor: 0xfff2d0, glitter: 1, mirror: 0.9, bend: 0.05, ...LOOKS[options.look ?? 'beach'], ...options }, noise = noiseTexture(THREE);
  const { Fn, positionLocal, positionWorld, modelWorldMatrix, positionView, cameraPosition, cameraNear, cameraFar, perspectiveDepthToViewZ, logarithmicDepthToViewZ, viewportDepthTexture, viewportSharedTexture, screenUV, texture, uniform, varying, vec2, vec3, vec4, float, mix, max, min, pow, dot, reflect, normalize, smoothstep, step } = TSL;
  const time = uniform(0), col = (c) => uniform(new THREE.Color(c)), num = uniform, u = { shallow: col(o.shallow), deep: col(o.deep), foam: col(o.foam), sky: col(o.sky), horizon: col(o.horizon), sunColor: col(o.sunColor), sun: uniform(new THREE.Vector3(...o.sun).normalize()), clear: num(o.clear), caustic: num(o.caustic), ripple: num(o.ripple), shore: num(o.shore), crest: num(o.crest), glitter: num(o.glitter), mirror: num(o.mirror), bend: num(o.bend), swell: num(1) };
  const waves = o.waves.slice(0, 4).map(waveNumbers), n = noise.texture, top = waves.reduce((s, w) => s + w.a, 0) || 1;
  // a wave's height and slope at a place, once in the corners (to move them) and once per pixel (to light them)
  const swell = (xz) => { let y = float(0), sx = float(0), sz = float(0); for (const w of waves) { const ph = xz.x.mul(w.x * w.k).add(xz.y.mul(w.z * w.k)).sub(time.mul(w.w)); y = y.add(ph.cos().mul(w.a)); const s = ph.sin().mul(-w.a * w.k); sx = sx.add(s.mul(w.x)); sz = sz.add(s.mul(w.z)); } return vec3(sx, y, sz).mul(u.swell); };
  const floorAt = (at) => (o.logDepth ? logarithmicDepthToViewZ : perspectiveDepthToViewZ)(viewportDepthTexture(at).r, cameraNear, cameraFar).negate();

  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: options.fog ?? true });
  m.positionNode = Fn(() => positionLocal.add(vec3(0, swell(modelWorldMatrix.mul(vec4(positionLocal, 1)).xz).y, 0)))();   // the mesh must not be turned or scaled in y
  m.colorNode = Fn(() => {
    const P = positionWorld, s = swell(P.xz).toVar(), toEye = cameraPosition.sub(P), dist = toEye.length(), V = toEye.div(dist).toVar();
    const far = smoothstep(20, 220, dist), t = time;
    const r1 = texture(n, P.xz.div(5.3).add(vec2(t.mul(0.021), t.mul(0.013)))).gb, r2 = texture(n, P.xz.div(2.1).sub(vec2(t.mul(0.034), t.mul(-0.027)))).gb;
    const rip = r1.add(r2).sub(1).mul(u.ripple).mul(mix(float(1), float(0.35), far)).toVar(), N = normalize(vec3(s.x.add(rip.x).negate(), 1, s.z.add(rip.y).negate())).toVar();
    // look through the surface: bent, unless the bend would show something that stands in front of the water
    const mine = positionView.z.negate(), off = N.xz.mul(u.bend).mul(float(1).sub(far)), deepHere = floorAt(screenUV).sub(mine), at0 = screenUV.add(off.mul(deepHere.clamp(0, 1))), ok = step(mine, floorAt(at0)), at = mix(screenUV, at0, ok).toVar();
    const eyeD = floorAt(at).toVar(), ground = cameraPosition.sub(V.mul(dist).mul(eyeD.div(mine))).toVar(), depth = max(P.y.sub(ground.y), 0).toVar(), upright = max(P.y.sub(cameraPosition.sub(V.mul(dist).mul(floorAt(screenUV).div(mine))).y), 0).toVar();
    const clear = depth.div(u.clear).negate().exp().toVar();
    // the net of light, on the floor where it really lies
    const c1 = texture(n, ground.xz.div(4.2).add(r1.sub(0.5).mul(0.12)).add(t.mul(0.019))).a, c2 = texture(n, ground.xz.div(3.4).add(r2.sub(0.5).mul(0.12)).sub(t.mul(0.023))).a;
    const net = min(c1, c2).pow(1.5).mul(u.caustic).mul(clear).mul(smoothstep(0, 0.25, depth)).mul(float(1).sub(far));
    const under = viewportSharedTexture(at).rgb.mul(net.mul(1.6).add(1));
    const body = mix(u.deep, u.shallow, clear), c = mix(body, under.mul(mix(vec3(1), u.shallow, depth.mul(1.6).clamp(0, 0.85))), clear.mul(0.92)).toVar();
    // the sky in it, and the sun's glitter
    const fres = float(0.02).add(float(0.98).mul(pow(max(dot(N, V), 0).oneMinus(), 5))).mul(u.mirror), R = reflect(V.negate(), N);
    c.assign(mix(c, mix(u.horizon, u.sky, smoothstep(0, 0.5, R.y)), fres));
    c.addAssign(u.sunColor.mul(pow(max(dot(R, u.sun), 0), 420).mul(3).mul(u.glitter)));
    // foam: a band that comes and goes along the shore and round things, and on the crests
    const lace = texture(n, P.xz.div(2.6).add(rip.mul(0.25)).add(t.mul(0.012))).a.mul(0.75).add(texture(n, P.xz.div(1.1).sub(t.mul(0.02))).r.mul(0.45)).toVar();
    const width = u.shore.mul(t.mul(0.9).add(texture(n, P.xz.div(17)).r.mul(9)).sin().mul(0.25).add(0.75)).max(1e-3), band = upright.div(width).oneMinus().clamp(0, 1);
    const shore = max(smoothstep(0.55, 0.75, lace.add(band.mul(0.75)).sub(0.25)).mul(smoothstep(0, 0.35, band)), smoothstep(0.86, 0.93, band)).mul(step(0.002, u.shore));
    const crest = smoothstep(0.3, 0.8, s.y.div(top)).mul(smoothstep(0.5, 0.85, lace)).mul(u.crest);
    c.assign(mix(c, u.foam, max(shore, crest).clamp(0, 1).mul(0.92)));
    return vec4(c, 1);
  })();
  return {
    material: m, uniforms: u, time, waves,
    update(dt) { time.value += dt; },
    heightAt: (x, z, t = time.value) => heightOf(waves, x, z, t) * u.swell.value,   // above the flat mesh
    dispose() { m.dispose(); noise.free(); },
  };
}
