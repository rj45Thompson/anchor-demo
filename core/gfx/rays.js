// beams of light in the air (sun through girders, a lamp through rain, a searchlight): marches through the light's own shadow map at half size, then blends it without bleeding over edges. WebGPU and WebGL 2.
// From three.js examples/jsm/tsl/display/GodraysNode.js and depthAwareBlend.js at r188 (ef8cc6431ec0caea30aa9326dcf5d55d83f77391), MIT, Copyright (c) 2010-2026 three.js authors (THIRD_PARTY_GFX.md).
// Changed: runs on r175 and newer, spot lights as well as sun lights (point lights not), one shorter clip of the ray against the six sides of the shadow box, waits by itself until the shadow map exists.

// the six outward planes [nx, ny, nz, d] of a clip matrix (column-major 16 numbers). z0 = -1 for WebGL clip space, 0 for WebGPU. Inside means n.p + d < 0.
export function outwardPlanes(m, z0 = 0, out = []) {
  const row = (r) => [m[r], m[4 + r], m[8 + r], m[12 + r]], [x, y, z, w] = [0, 1, 2, 3].map(row);
  const sides = [w.map((v, i) => v + x[i]), w.map((v, i) => v - x[i]), w.map((v, i) => v + y[i]), w.map((v, i) => v - y[i]), z.map((v, i) => v - z0 * w[i]), w.map((v, i) => v - z[i])];
  sides.forEach((s, i) => { const l = Math.hypot(s[0], s[1], s[2]) || 1; out[i] = s.map((v) => -v / l); });
  return out;
}

// the part [from, to] of a ray (o + t d, 0 .. far) inside the planes; from > to = never inside. The shader below does the same.
export function clipRay(o, d, far, planes) {
  let a = 0, b = far;
  for (const [x, y, z, h] of planes) {
    const den = x * d[0] + y * d[1] + z * d[2], s = x * o[0] + y * o[1] + z * o[2] + h;
    if (Math.abs(den) < 1e-6) { if (s > 0) return [1, 0]; } else if (den < 0) a = Math.max(a, -s / den); else b = Math.min(b, -s / den);
  }
  return [a, b];
}

// depth: the depth texture node of the scene pass. light: DirectionalLight or SpotLight with castShadow. logDepth: the renderer uses logarithmicDepthBuffer. Add `rays.over(sceneColour)` to the output.
export function makeRays(K, { depth, camera, light, density = 0.7, most = 0.6, steps = 24, fade = 1.5, size = 0.5, tint = null, logDepth = false } = {}) {
  const { THREE, TSL } = K;
  if (!light.isDirectionalLight && !light.isSpotLight) throw new Error('makeRays: a sun or a spot light, not ' + light.type);
  if (logDepth && light.isSpotLight) throw new Error('makeRays: with logarithmicDepthBuffer only a sun light');   // a spot light's shadow map is logarithmic then
  const { Fn, Loop, If, float, vec2, vec3, vec4, uv, uniform, uniformArray, texture, passTexture, screenCoordinate, getViewPosition, perspectiveDepthToViewZ, logarithmicDepthToViewZ, dot, max, min, abs, exp, fract, floor, mix, pow, length, select, smoothstep } = TSL;
  const uDen = uniform(density), uMost = uniform(most), uSteps = uniform(steps), uFade = uniform(fade), uTint = uniform(new THREE.Color(tint ?? light.color)), uShadow = uniform(new THREE.Matrix4());
  const uPos = uniform(new THREE.Vector3()), uLight = uniform(new THREE.Vector3()), uFar = uniform(1), uNear = uniform(0.1), uEnd = uniform(100), uView = uniform(new THREE.Matrix4()), uInv = uniform(new THREE.Matrix4()), uPx = uniform(new THREE.Vector2(1, 1));
  const planes = uniformArray(Array.from({ length: 6 }, () => new THREE.Vector4())), quad = new THREE.QuadMesh(), draw = new THREE.Vector2(), black = new THREE.Color(0);
  const rt = new THREE.RenderTarget(1, 1, { depthBuffer: false, type: THREE.HalfFloatType }); rt.texture.name = 'rays';
  const mat = new THREE.NodeMaterial(); mat.name = 'rays';
  let state, built = null;
  // metres in front of the camera, and the place in the camera's space
  const eye = (d) => (logDepth ? logarithmicDepthToViewZ : perspectiveDepthToViewZ)(d, uNear, uEnd).negate(), place = (at, d) => { const p = getViewPosition(at, float(0.5), uInv); return p.mul(eye(d).negate().div(p.z)); };

  const march = (map, webgpu) => Fn(() => {
    const at = uv(), d = depth.sample(at).r.toVar(), world = uView.mul(vec4(place(at, d), 1)).xyz, way = world.sub(uPos), far = length(way).max(1e-4), dir = way.div(far).toVar();
    const a = float(0).toVar(), b = min(far, 1e5).toVar();
    Loop(6, ({ i }) => {
      const p = planes.element(i), den = dot(p.xyz, dir), s = dot(p.xyz, uPos).add(p.w), t = s.negate().div(select(abs(den).lessThan(1e-6), float(1e-6), den));
      If(den.lessThan(0), () => { a.assign(max(a, t)); }).Else(() => { b.assign(min(b, t)); });
    });
    const sum = float(0).toVar(), c = screenCoordinate.xy, grain = fract(float(52.9829189).mul(fract(dot(floor(c), vec2(0.06711056, 0.00583715)))));
    If(b.greaterThan(a), () => {
      Loop({ start: float(0), end: uSteps, type: 'float', condition: '<' }, ({ i }) => {
        const p = uPos.add(dir.mul(mix(a, b, i.add(grain).div(uSteps)))), q = uShadow.mul(vec4(p, 1)), n = q.xyz.div(q.w), s = n.xy.mul(0.5).add(0.5);
        const lit = texture(map, vec2(s.x, s.y.oneMinus())).compare(webgpu ? n.z : n.z.mul(0.5).add(0.5)).r;
        const spot = light.isSpotLight ? float(1).sub(smoothstep(0.55, 1, length(n.xy))) : float(1);
        const away = light.isSpotLight ? length(p.sub(uLight)).div(uFar) : (webgpu ? n.z : n.z.mul(0.5).add(0.5));
        sum.addAssign(lit.mul(spot).mul(pow(away.oneMinus().clamp(0, 1), uFade)));
      });
      sum.assign(sum.div(uSteps).mul(b.sub(a)).mul(uDen.div(100)));
    });
    return vec4(exp(sum.negate()).oneMinus().clamp(0, uMost), eye(d), 0, 1);
  })();

  // names with _ are left out when three walks a node's children: without it node and picture would walk into each other for ever
  class RaysNode extends THREE.TempNode {
    static get type() { return 'GfxRaysNode'; }
    constructor() { super('vec4'); this.updateBeforeType = THREE.NodeUpdateType.FRAME; this._picture = passTexture(this, rt.texture); }
    updateBefore({ renderer }) {
      const sc = light.shadow.camera, map = light.shadow.map?.depthTexture ?? null, webgpu = renderer.coordinateSystem === THREE.WebGPUCoordinateSystem;
      renderer.getDrawingBufferSize(draw); const w = Math.max(1, Math.round(draw.x * size)), h = Math.max(1, Math.round(draw.y * size)); if (rt.width !== w || rt.height !== h) { rt.setSize(w, h); uPx.value.set(1 / w, 1 / h); }
      if (map && map !== built) { mat.fragmentNode = march(map, webgpu); mat.needsUpdate = true; built = map; }
      uView.value.copy(camera.matrixWorld); uInv.value.copy(camera.projectionMatrixInverse); uPos.value.setFromMatrixPosition(camera.matrixWorld); uLight.value.setFromMatrixPosition(light.matrixWorld); uFar.value = sc.far; uNear.value = camera.near; uEnd.value = camera.far;
      uShadow.value.multiplyMatrices(sc.projectionMatrix, sc.matrixWorldInverse);
      outwardPlanes(uShadow.value.elements, webgpu ? 0 : -1).forEach((p, i) => planes.array[i].set(...p));
      state = THREE.RendererUtils.resetRendererState(renderer, state); renderer.setClearColor(black, 1); renderer.setRenderTarget(rt);
      if (built) { quad.material = mat; quad.render(renderer); } else renderer.clear();
      THREE.RendererUtils.restoreRendererState(renderer, state);
    }
    setup() { return this._picture; }
  }
  const node = new RaysNode();

  // five taps, each counted by how near its depth is to this pixel's: hides the grain, keeps edges
  const soft = Fn(() => {
    const at = uv(), here = eye(depth.sample(at).r).toVar(), sum = float(0).toVar(), n = float(0).toVar();
    for (const [x, y, k] of [[0, 0, 1], [1, 0.4, 0.8], [-0.4, 1, 0.8], [-1, -0.4, 0.8], [0.4, -1, 0.8]]) {
      const s = node._picture.sample(at.add(vec2(x, y).mul(uPx).mul(1.6))), w = float(k).div(abs(s.g.sub(here)).div(here.mul(0.05).add(0.05)).add(1)); sum.addAssign(s.r.mul(w)); n.addAssign(w);
    }
    return sum.div(n);
  })();
  return {
    node, amount: soft, density: uDen, most: uMost, steps: uSteps, fade: uFade, tint: uTint,
    over: (colour) => vec4(mix(colour.rgb, vec3(uTint), soft), colour.a),
    dispose() { node.dispose(); rt.dispose(); mat.dispose(); },
  };
}
