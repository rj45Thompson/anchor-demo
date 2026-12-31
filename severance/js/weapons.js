// What is in your hand. Three Tripo weapons: the blade comes through with a swipe, the spike drives in where you tap,
// and drawing a circle throws the ring.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const SIZE = { blade: 0.55, spike: 0.5, ring: 0.5 };
const ease = (k) => k * k * (3 - 2 * k);

export class Weapons {
  constructor(api) {
    this.api = api; this.model = {}; this.icon = {}; this.act = null;
    this.glow = new THREE.PointLight(0xff5533, 0, 7, 1.6);
    this.glow.position.set(0, 0, -1.2);
    api.camera.add(this.glow);
  }

  async load() {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    await Promise.all(Object.keys(SIZE).map(async (n) => {
      try {
        const inner = (await loader.loadAsync(`models/weapon-${n}.glb`)).scene;
        const box = new THREE.Box3().setFromObject(inner, true), s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
        inner.position.sub(c);
        const fit = new THREE.Group();
        fit.add(inner); fit.scale.setScalar(SIZE[n] / Math.max(s.x, s.y, s.z));
        const m = new THREE.Group();
        m.add(fit);
        m.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.material.transparent = true; } });
        await this.api.bake?.(m);
        this.icon[n] = await this.portrait(m, n);
        m.visible = false;
        this.api.camera.add(m);
        this.model[n] = m;
      } catch (e) { console.warn('no weapon', n, e); }
    }));
  }

  // a little picture of it, for the corner of the screen
  async portrait(m, n) {
    const r = this.api.renderer, size = 128, rt = new THREE.WebGLRenderTarget(size, size);
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    const sc = new THREE.Scene();
    sc.add(new THREE.AmbientLight(0xffffff, 1.3));
    const l = new THREE.DirectionalLight(0xfff0d0, 2.6); l.position.set(1, 2, 2); sc.add(l);
    const keep = m.parent, g = new THREE.Group();
    g.add(m); sc.add(g);
    if (n !== 'ring') g.rotation.set(0.25, -1.25, 0.75, 'ZYX');
    const h = SIZE[n] * 0.58, cam = new THREE.OrthographicCamera(-h, h, h, -h, 0.01, 10);
    cam.position.set(0, 0, 3);
    const old = r.getRenderTarget(), alpha = r.getClearAlpha();
    r.setRenderTarget(rt);
    const ready = r.compileAsync(sc, cam);   // its two lights are a program of their own: compiled before it is drawn
    r.setRenderTarget(old); await ready;
    r.setRenderTarget(rt); r.setClearAlpha(0); r.clear(); r.render(sc, cam);
    const px = new Uint8Array(size * size * 4);
    r.setRenderTarget(old); r.setClearAlpha(alpha);
    g.remove(m); keep?.add(m);
    await r.readRenderTargetPixelsAsync(rt, 0, 0, size, size, px);
    rt.dispose();
    const c = document.createElement('canvas'); c.width = c.height = size;
    const cx = c.getContext('2d'), img = cx.createImageData(size, size);
    for (let y = 0; y < size; y++) img.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
    cx.putImageData(img, 0, 0);
    return c;
  }

  // a, b: screen points of the stroke, or the tap
  use(name, a, b) {
    const m = this.model[name];
    if (!m) return;
    if (this.act && this.act.m !== m) this.act.m.visible = false;
    if (name === 'blade' && this.act?.name === 'blade' && this.act.t < 0.12) return;
    this.act = { name, m, t: 0, a, b, len: { blade: 0.34, spike: 0.42, ring: 0.95 }[name] };
    m.visible = true;
    if (name !== 'blade') this.glow.intensity = name === 'ring' ? 60 : 16;
  }

  update(dt) {
    this.glow.intensity *= Math.exp(-dt * 5);
    const s = this.act;
    if (!s) return;
    s.t += dt;
    const k = Math.min(1, s.t / s.len), e = ease(k), m = s.m, cam = this.api.camera;
    if (k >= 1) { m.visible = false; this.act = null; return; }
    const t = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
    const at = (p, d) => new THREE.Vector3(((p[0] / innerWidth) * 2 - 1) * t * cam.aspect * d, -((p[1] / innerHeight) * 2 - 1) * t * d, -d);
    if (s.name === 'blade') {
      const p = [s.a[0] + (s.b[0] - s.a[0]) * e, s.a[1] + (s.b[1] - s.a[1]) * e];
      m.position.copy(at(p, 0.85));
      m.rotation.set(-0.3, -1.15, Math.atan2(s.a[1] - s.b[1], s.b[0] - s.a[0]) + (e - 0.5) * 1.4, 'ZYX');
    } else if (s.name === 'spike') {
      const target = at(s.a, 1.55), from = new THREE.Vector3(0.45, -0.5, -0.45), push = k < 0.35 ? ease(k / 0.35) : 1 - ease((k - 0.35) / 0.65);
      m.position.lerpVectors(from, target, push * 0.85);
      m.lookAt(cam.localToWorld(target.clone()));
    } else {
      m.position.set(0, -0.02, -0.85 - e * 0.9);
      m.rotation.set(0, 0, e * 5);
      m.scale.setScalar(0.45 + e * 3.6);
    }
    const fade = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    m.traverse((o) => { if (o.isMesh) o.material.opacity = fade; });
  }

  // the two corner plates: what you can do besides slice, and whether it is ready
  hud(g, W, H, u, game, mode) {
    const items = mode === 'camera' ? [['ring', 'circle', 7]] : [['ring', 'draw a circle', 7], ['spike', 'tap', 3.5]];
    const size = u * 21, x0 = 14;   // 1.4x
    let y = H - size - (mode === 'camera' ? 14 : 12);
    for (const [n, label, full] of items.reverse()) {
      const left = game.cd[n === 'spike' ? 'stab' : 'ring'], ready = left <= 0;
      g.save();
      g.globalAlpha = ready ? 1 : 0.6;
      g.fillStyle = 'rgba(8,4,4,.78)'; g.fillRect(x0, y, size, size);
      g.strokeStyle = ready ? '#e3161e' : '#5a564c'; g.lineWidth = 3; g.strokeRect(x0, y, size, size);
      if (this.icon[n]) g.drawImage(this.icon[n], x0 + size * 0.06, y, size * 0.88, size * 0.88);
      g.font = `400 ${u * (label.length > 8 ? 2.5 : 3)}px Chakra Petch,sans-serif`;
      g.textAlign = 'center'; g.fillStyle = '#f2ead6';
      g.fillText(label.toUpperCase(), x0 + size / 2, y + size - u * 0.9, size - 4);
      if (!ready) { g.globalAlpha = 0.6; g.fillStyle = '#000'; g.fillRect(x0, y, size, size * Math.min(1, left / full)); }
      g.restore();
      y -= size + 8;
    }
  }
}
