// a wet street: puddles that mirror the scene, long smeared lights on the rough parts, rings where drops land. One flat floor (y = level). WebGPU and WebGL 2.
// From billpwchan/neon-zenith src/city/ground.js at bf7c31a8076e24d482352d4e21cb0066d864324c, MIT, Copyright (c) 2026 Bill Chan; its rings come from the TSL ripples of threejs-punk, MIT, Copyright (c) 2026 Anderson Mancini and Sunag, as named there (THIRD_PARTY_GFX.md).
// Changed: three and TSL are passed in, no city, light map or texture set; our own noise; the ring normal is set in world space; the mirror pass hides what you list and can run every n-th frame.
import { hashes, noiseTexture } from './noise.js';

// the size of the mirror picture for a screen of w x h
export const mirrorSize = (w, h, scale) => [Math.max(2, Math.round(w * scale)), Math.max(2, Math.round(h * scale))];

// map: ground picture (optional), scale: metres it covers. puddles 0 .. 1. mirror: part of the screen size, 0 = no mirror pass at all (weak phones).
export function makeWet(K, { map = null, scale = 6, color = 0x33363c, dark = 0.5, puddles = 0.8, mirror = 0.5, every = 1, level = 0, shine = 1 } = {}) {
  const { THREE, TSL } = K, { hash12, hash22 } = hashes(K), noise = noiseTexture(THREE);
  const { Fn, Loop, int, positionWorld, cameraPosition, cameraViewMatrix, screenUV, texture, uniform, vec2, vec3, float, mix, smoothstep, normalize, length, sin, fract, floor, pow, exp, max } = TSL;
  const time = uniform(0), rain = uniform(1), wet = uniform(1), pud = uniform(puddles), on = uniform(0), texel = uniform(new THREE.Vector2(1 / 960, 1 / 540));
  const rt = new THREE.RenderTarget(16, 16, { type: THREE.HalfFloatType, depthBuffer: true }), cam = new THREE.PerspectiveCamera();
  rt.texture.minFilter = THREE.LinearMipmapLinearFilter; rt.texture.generateMipmaps = true; rt.texture.anisotropy = 8;   // each tap of a streak reads a tall footprint, so the taps run together

  // rings that grow from random drops, as a slope in x and z
  const rings = Fn(([p, t]) => {
    const p0 = floor(p), acc = vec2(0).toVar();
    Loop({ start: int(-1), end: int(1), condition: '<=' }, ({ i }) => { Loop({ start: int(-1), end: int(1), condition: '<=', name: 'j' }, ({ j }) => {
      const c = p0.add(vec2(float(i), float(j))), v = c.add(hash22(c)).sub(p), ph = fract(t.mul(0.9).add(hash12(c.mul(1.7)))), d = length(v).sub(ph.mul(1.6));
      const w = sin(d.mul(31)).mul(smoothstep(-0.6, -0.3, d)).mul(float(1).sub(smoothstep(-0.3, 0, d)));
      acc.addAssign(normalize(v.add(1e-4)).mul(w).mul(ph.oneMinus().pow(2)));
    }); });
    return acc.div(9);
  });

  const m = new THREE.MeshStandardNodeMaterial(), P = positionWorld, n = noise.texture;
  const big = texture(n, P.xz.div(31)).r, mid = texture(n, P.xz.div(8.7)).r, fine = texture(n, P.xz.div(1.9));
  const albedo = (map ? texture(map, P.xz.div(scale)).rgb : vec3(uniform(new THREE.Color(color))).mul(fine.r.mul(0.7).add(0.65))).mul(mix(float(1), float(dark), wet));
  const edge = mix(float(0.78), float(0.32), pud), puddle = smoothstep(edge, edge.add(0.07), big.mul(0.62).add(mid.mul(0.38)).sub(fine.r.mul(0.08).sub(0.04))).mul(wet).toVar();
  const ring = rings(P.xz.mul(1.6), time).mul(rain).mul(puddle.mul(0.85).add(0.15)).toVar();
  const slope = fine.gb.sub(0.5).mul(mix(float(0.22), float(0.01), puddle)).add(ring.mul(0.7));
  const view = normalize(cameraPosition.sub(P)), rough = puddle.oneMinus();
  m.normalNode = cameraViewMatrix.transformDirection(normalize(vec3(slope.x, 1, slope.y)));
  m.colorNode = mix(albedo, albedo.mul(0.25), puddle);
  m.roughnessNode = mix(mix(float(0.95), float(0.6), wet), float(0.05), puddle);
  m.metalnessNode = float(0);
  if (mirror > 0) {
    // the mirror camera's picture is left-right swapped, so x is turned round
    const at = vec2(screenUV.x.oneMinus(), screenUV.y).add(ring.mul(0.05)).add(fine.gb.sub(0.5).mul(0.02).mul(rough));
    const spread = rough.mul(1.3).add(0.05).mul(mid.mul(0.8).add(0.6)).mul(0.018), gx = vec2(texel.x, 0), gy = vec2(0, max(spread, texel.y));
    const streak = Fn(() => {
      const acc = vec3(0).toVar();
      Loop({ start: int(0), end: int(7) }, ({ i }) => { const k = float(i).sub(3); acc.addAssign(texture(rt.texture, at.add(vec2(0, k.mul(spread)))).grad(gx, gy).rgb.mul(exp(k.mul(k).mul(-0.28)))); });
      return acc.div(3.325);
    })();
    const fres = float(0.16).add(float(0.84).mul(pow(max(view.y, 0).oneMinus(), 4)));
    m.emissiveNode = streak.mul(fres).mul(mix(float(0.5), float(1.5), puddle)).mul(on).mul(wet).mul(shine);
  }

  const dir = new THREE.Vector3(), look = new THREE.Vector3(), pos = new THREE.Vector3(), size = new THREE.Vector2(); let turn = 0;
  return {
    material: m, rain, wet, puddles: pud, time, mirrorTexture: rt.texture,
    // once a frame before the picture is drawn. hide: the floor itself (always), rain, anything a puddle need not show.
    update(dt, renderer, scene, camera, hide = []) {
      time.value += dt; if (mirror <= 0 || camera.getWorldPosition(pos).y <= level) { on.value = 0; return; }
      on.value = 1; if (turn++ % every) return;
      renderer.getDrawingBufferSize(size); const [w, h] = mirrorSize(size.x, size.y, mirror);
      if (rt.width !== w || rt.height !== h) { rt.setSize(w, h); texel.value.set(1 / w, 1 / h); }
      cam.copy(camera, false); cam.position.set(pos.x, 2 * level - pos.y, pos.z); camera.getWorldDirection(dir); dir.y = -dir.y;
      cam.up.set(0, -1, 0); cam.lookAt(look.copy(cam.position).add(dir)); cam.updateMatrixWorld();
      const was = hide.map((o) => o.visible), prev = renderer.getRenderTarget(); for (const o of hide) o.visible = false;
      try { renderer.setRenderTarget(rt); renderer.render(scene, cam); } finally { renderer.setRenderTarget(prev); hide.forEach((o, i) => { o.visible = was[i]; }); }
    },
    dispose() { rt.dispose(); m.dispose(); noise.free(); },
  };
}
