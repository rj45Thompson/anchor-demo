// A FOE READS AT 60 px ON EVERY STREET (tests/foeedge.py): a thin back light in his gang's colour round his whole outline, the street just behind it a little darker, and a pool of the same light on the ground. His own body keeps its colours.
// How: once a frame the foes alone are drawn as a flat mask into a small picture; a card just behind each foe looks round itself in that mask. No light and no second look at the street, so it is cheap on a phone.
const T = window.THREE, LAYER = 5;
export const COLOUR = {pigeon: [1, 0.66, 0.36], baker: [1, 0.76, 0.6], karate: [0.8, 0.68, 1], presser: [1, 0.82, 0.38], bigcoo: [1, 0.72, 0.4], crumb: [1, 0.78, 0.66], auditor: [0.72, 0.8, 1], starch: [1, 0.94, 0.82]};
const LINE = 0.033, DARK = 0.15, POOL = 0.34;   // metres; how much light on the ground
const VERT = 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const FRAG = `uniform sampler2D mask; uniform vec2 res; uniform vec3 colour; uniform float px, on;
float at(vec2 o) { return texture2D(mask, (gl_FragCoord.xy + o) / res).r; }
void main() {
  float l = 0.0, d = 0.0, r = px * ${LINE}, R = px * ${DARK};
  for (int i = 0; i < 12; i++) { float a = float(i) * 0.5236; vec2 v = vec2(cos(a), sin(a)); l = max(l, at(v * r) * (0.85 - 0.15 * v.y)); d += at(v * R) + at(v * R * 0.55); }
  l = smoothstep(0.1, 0.8, l);   // the lamp hangs above and behind him: bright on head and shoulders, fainter down to the shoes
  d = min(1.0, d / 24.0 * 2.6);
  float a = max(l * 0.94, d * 0.86) * on; if (a < 0.01) discard;
  gl_FragColor = vec4(colour * l, a);
}`;
export class FoeLight {
  constructor(renderer, scene, puffTex) { this.r = renderer; this.scene = scene; this.puff = puffTex; this.rt = new T.WebGLRenderTarget(4, 4, {depthBuffer: true, stencilBuffer: false}); this.flat = new T.MeshBasicMaterial({color: 0xffffff, skinning: true}); this.size = new T.Vector2(); this.res = new T.Vector2(); this.black = new T.Color(0); this.card = new T.PlaneGeometry(1, 1); this.any = false; this.lit = new Set(); }
  add(p, kind) {
    const c = COLOUR[kind] || [1, 0.85, 0.7]; p.root.traverse((o) => { if (o.isSkinnedMesh && !p.mirror.includes(o)) o.layers.enable(LAYER); });
    const line = new T.Mesh(this.card, new T.ShaderMaterial({vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, uniforms: {mask: {value: this.rt.texture}, res: {value: this.res}, colour: {value: new T.Vector3(...c)}, px: {value: 100}, on: {value: 0}}}));
    const pool = new T.Mesh(this.card, new T.MeshBasicMaterial({map: this.puff, color: new T.Color(c[0], c[1] * 0.75, c[2] * 0.7), transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending})); pool.rotation.x = -Math.PI / 2; pool.renderOrder = -1;
    this.scene.add(line, pool); p.foeLight = {line, pool, k: 0, size: 1}; this.lit.add(p.foeLight); return p.foeLight;
  }
  drop(p) { const q = p.foeLight; if (!q) return; this.lit.delete(q); this.scene.remove(q.line, q.pool); q.line.material.dispose(); q.pool.material.dispose(); p.foeLight = null; }
  /** Every frame for every foe. size: his size in the rules; stands: on his feet and to be seen. */
  set(p, kind, size, stands) {
    const q = p.foeLight || this.add(p, kind), P = p.root.position; q.k = Math.max(0, Math.min(1, q.k + (stands ? 0.1 : -0.1))); q.line.visible = q.pool.visible = q.k > 0.01 && p.root.visible; if (!q.line.visible) return; this.any = true;
    q.line.position.set(P.x, P.y + 0.95 * size, P.z - 0.4); q.line.scale.set(2.5 * size, 2.6 * size, 1); q.line.material.uniforms.on.value = q.k; q.size = Math.max(1, size);
    q.pool.position.set(P.x, 0.015, P.z); q.pool.scale.set(2.6 * size, 1.5 * size, 1); q.pool.material.opacity = POOL * q.k;
  }
  /** Just before the picture itself: the mask. */
  render(cam) {
    if (!this.any) return; this.any = false; const r = this.r, s = this.scene; r.getDrawingBufferSize(this.size); const k = this.size.y > 900 ? 0.5 : 1, w = Math.max(1, Math.round(this.size.x * k)), h = Math.max(1, Math.round(this.size.y * k)); if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    this.res.copy(this.size); const pm = this.size.y / (2 * Math.tan(cam.fov * Math.PI / 360));
    for (const q of this.lit) q.line.material.uniforms.px.value = pm * q.size / Math.max(1, cam.position.distanceTo(q.line.position));   // a big man has a thicker line: he reads as well as a small one when both are small
    const bg = s.background, fog = s.fog, sh = r.shadowMap.autoUpdate, was = cam.layers.mask, cc = r.getClearColor(new T.Color()), ca = r.getClearAlpha();
    s.background = null; s.fog = null; s.overrideMaterial = this.flat; r.shadowMap.autoUpdate = false; cam.layers.set(LAYER); r.setRenderTarget(this.rt); r.setClearColor(this.black, 0); r.clear(); r.render(s, cam);
    r.setRenderTarget(null); r.setClearColor(cc, ca); cam.layers.mask = was; r.shadowMap.autoUpdate = sh; s.overrideMaterial = null; s.background = bg; s.fog = fog;
  }
}
