// draw the scene with fewer pixels and bring it back to full size with sharp edges (AMD FSR 1: edge-following enlargement, then sharpening). For a weak phone or a heavy scene. WebGPU and WebGL 2.
// From three.js examples/jsm/tsl/display/FSR1Node.js at r188 (ef8cc6431ec0caea30aa9326dcf5d55d83f77391), MIT, Copyright (c) 2010-2026 three.js authors; the method is AMD FidelityFX FSR 1, MIT, Copyright (c) 2021 Advanced Micro Devices, Inc. (THIRD_PARTY_GFX.md).
// Changed: runs on r175 and newer, turns the picture into screen colours at the SMALL size first (the method wants 0 .. 1), taps stay inside the picture, 8-bit steps, the last step goes straight to the screen, sharpening can be off (sharp: false, one full-size pass less).

// names for the usual sizes; a number does as well
export const SCALES = { full: 1, quality: 0.77, balanced: 0.67, fast: 0.5 };
export const scaleOf = (s) => { const n = SCALES[s] ?? parseFloat(s); return Number.isFinite(n) ? Math.max(0.3, Math.min(1, n)) : 1; };   // '0.5' from a page address counts as 0.5

// draws a pass() of the scene at a part of the screen size (the name of the call changed between three versions)
export function setPassScale(pass, s) { const f = pass.setResolutionScale ?? pass.setResolution; if (!f) throw new Error('setPassScale: this three.js cannot draw a pass smaller'); f.call(pass, scaleOf(s)); }

// colour: what you would have given post.outputNode. The result is final screen colour: set post.outputColorTransform = false. Set the renderer's toneMapping before this call.
export function makeUpscale(K, colour, { renderer, scale = 'balanced', sharp = 0.3 } = {}) {
  if (!renderer) throw new Error('makeUpscale: pass the renderer');
  const toneMapping = renderer.toneMapping, colourSpace = renderer.outputColorSpace;   // asked now: while the picture is drawn three sets both to nothing
  const { THREE, TSL } = K, { Fn, float, vec2, vec3, vec4, ivec2, uv, floor, fract, abs, max, min, clamp, sqrt, select, exp2, textureSize, textureLoad, renderOutput, uniform } = TSL;
  const uSharp = uniform(sharp === false ? 0 : sharp), quad = new THREE.QuadMesh(), draw = new THREE.Vector2(), mk = (n) => { const t = new THREE.RenderTarget(1, 1, { depthBuffer: false, type: THREE.UnsignedByteType }); t.texture.name = n; return t; };
  const small = mk('gfx-small'), large = mk('gfx-large'), mats = [0, 1].map(() => new THREE.NodeMaterial()); let state, part = scaleOf(scale);
  const luma = (s) => s.r.mul(0.5).add(s.g).add(s.b.mul(0.5)), tiny = float(1 / 65536);

  const enlarge = (tex) => Fn(() => {
    const px = vec2(textureSize(textureLoad(tex))), pp = uv().mul(px).sub(0.5).toVar(), fp = floor(pp).toVar(), f = fract(pp).toVar(), lim = ivec2(px.sub(1));
    const tap = (x, y) => textureLoad(tex, clamp(ivec2(fp).add(ivec2(x, y)), ivec2(0, 0), lim)).toVar();
    //   b c        twelve taps in a cross
    // e f g h
    // i j k l
    //   n o
    const s = { b: tap(0, -1), c: tap(1, -1), e: tap(-1, 0), f: tap(0, 0), g: tap(1, 0), h: tap(2, 0), i: tap(-1, 1), j: tap(0, 1), k: tap(1, 1), l: tap(2, 1), n: tap(0, 2), o: tap(1, 2) };
    const l = Object.fromEntries(Object.entries(s).map(([k, v]) => [k, luma(v).toVar()])), dir = vec2(0).toVar(), len = float(0).toVar();
    // which way the edge runs, from the four pixels round the point
    const one = (lo, mid, hi) => { const d = hi.sub(lo).toVar(), k = clamp(abs(d).div(max(max(abs(hi.sub(mid)), abs(mid.sub(lo))), tiny)), 0, 1).toVar(); return [d, k.mul(k)]; };
    const quarter = (w0, up, left, mid, right, down) => { const w = w0.toVar(), [dx, kx] = one(left, mid, right), [dy, ky] = one(up, mid, down); dir.addAssign(vec2(dx, dy).mul(w)); len.addAssign(kx.add(ky).mul(w)); };
    const gx = f.x.oneMinus(), gy = f.y.oneMinus();
    quarter(gx.mul(gy), l.b, l.e, l.f, l.g, l.j); quarter(f.x.mul(gy), l.c, l.f, l.g, l.h, l.k); quarter(gx.mul(f.y), l.f, l.i, l.j, l.k, l.n); quarter(f.x.mul(f.y), l.g, l.j, l.k, l.l, l.o);
    const sq = dir.dot(dir).toVar(), flat = sq.lessThan(1 / 32768); dir.assign(select(flat, vec2(1, 0), dir.div(sqrt(max(sq, 1 / 32768)))));
    len.assign(len.mul(0.5)); len.mulAssign(len);
    const stretch = float(1).div(max(abs(dir.x), abs(dir.y))), l2 = vec2(stretch.sub(1).mul(len).add(1), len.mul(-0.5).add(1)).toVar(), lob = len.mul(0.21 - 0.5).add(0.5).toVar(), clp = float(1).div(lob).toVar();
    const sum = vec3(0).toVar(), n = float(0).toVar();
    const add = (x, y, c) => {
      const o = vec2(x, y).sub(f), v = vec2(o.x.mul(dir.x).add(o.y.mul(dir.y)), o.y.mul(dir.x).sub(o.x.mul(dir.y))).mul(l2), d2 = min(v.dot(v), clp).toVar();
      const wb = d2.mul(0.4).sub(1), wa = d2.mul(lob).sub(1), w = wb.mul(wb).mul(25 / 16).sub(9 / 16).mul(wa.mul(wa)).toVar(); sum.addAssign(c.rgb.mul(w)); n.addAssign(w);
    };
    add(0, -1, s.b); add(1, -1, s.c); add(-1, 0, s.e); add(0, 0, s.f); add(1, 0, s.g); add(2, 0, s.h); add(-1, 1, s.i); add(0, 1, s.j); add(1, 1, s.k); add(2, 1, s.l); add(0, 2, s.n); add(1, 2, s.o);
    // never brighter or darker than the four pixels round it
    return vec4(clamp(sum.div(n), min(min(s.f, s.g), min(s.j, s.k)).rgb, max(max(s.f, s.g), max(s.j, s.k)).rgb), 1);
  })();

  const sharpen = (tex) => Fn(() => {
    const px = vec2(textureSize(textureLoad(tex))), p = ivec2(floor(uv().mul(px))).toVar(), lim = ivec2(px.sub(1)), at = (x, y) => textureLoad(tex, clamp(p.add(ivec2(x, y)), ivec2(0, 0), lim)).rgb.toVar();
    const e = at(0, 0), b = at(0, -1), d = at(-1, 0), f = at(1, 0), h = at(0, 1), lo = min(min(b, d), min(f, h)).toVar(), hi = max(max(b, d), max(f, h)).toVar();
    const a1 = min(lo, e).div(max(hi, tiny).mul(4)), a2 = vec3(1).sub(max(hi, e)).div(min(lo.mul(4).sub(4), tiny.negate())), k = max(a1.negate(), a2);
    const lobe = max(float(-0.1875), min(max(k.x, max(k.y, k.z)), 0)).mul(exp2(uSharp.negate())).toVar();
    return vec4(b.add(d).add(f).add(h).mul(lobe).add(e).div(lobe.mul(4).add(1)), 1);
  })();

  class UpscaleNode extends THREE.TempNode {
    static get type() { return 'GfxUpscaleNode'; }
    constructor() { super('vec4'); this.updateBeforeType = THREE.NodeUpdateType.FRAME; }
    updateBefore({ renderer }) {
      renderer.getDrawingBufferSize(draw); const w = Math.max(1, Math.floor(draw.x * part)), h = Math.max(1, Math.floor(draw.y * part));
      if (small.width !== w || small.height !== h) small.setSize(w, h); if (sharp !== false && (large.width !== draw.x || large.height !== draw.y)) large.setSize(draw.x, draw.y);
      if (!mats[0].fragmentNode) { mats[0].fragmentNode = renderOutput(colour, toneMapping, colourSpace); mats[1].fragmentNode = enlarge(small.texture); }
      state = THREE.RendererUtils.resetRendererState(renderer, state);
      (sharp === false ? [small] : [small, large]).forEach((t, i) => { renderer.setRenderTarget(t); quad.material = mats[i]; quad.render(renderer); });
      THREE.RendererUtils.restoreRendererState(renderer, state);
    }
    setup() { return sharp === false ? enlarge(small.texture) : sharpen(large.texture); }   // the last step is drawn straight to the screen: one full-size pass less than in three.js
  }
  const node = new UpscaleNode();
  return { node, output: TSL.nodeObject(node), sharp: uSharp, setScale(s) { part = scaleOf(s); return part; }, dispose() { node.dispose(); small.dispose(); large.dispose(); mats.forEach((m) => m.dispose()); } };
}
