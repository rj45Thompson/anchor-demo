// Being hit, seen and felt from the gunner's seat: a short white flash on the side the fire came from, sparks off the metal, a puff of dark smoke that hangs for two or three
// seconds, a small hole with cracks round it, a jolt of the sight as big as the hit, and a buzz in a phone.
import * as THREE from 'three';

const canvas = (n, draw) => {
  const c = document.createElement('canvas'); c.width = c.height = n;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};
const random = (seed) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
// a lump of smoke, soft all round: many faint round clouds on top of each other. White: the sprite gives it its colour
export function smokeTexture(seed = 5) {
  const r = random(seed), N = 128, sum = new Float32Array(N * N * 2);   // light (times cover), cover
  for (let i = 0; i < 26; i++) {
    const a = r() * 6.283, d = 26 * Math.sqrt(r()), R = 14 + r() * 20, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, w = 150 + r() * 105;
    for (let v = Math.max(0, Math.floor(y - R)); v < Math.min(N, y + R); v++) for (let u = Math.max(0, Math.floor(x - R)); u < Math.min(N, x + R); u++) {
      const k = Math.hypot(u + 0.5 - x, v + 0.5 - y) / R; if (k >= 1) continue;
      const c = k < 0.55 ? 0.34 - 0.19 * k / 0.55 : 0.15 * (1 - k) / 0.45, q = (v * N + u) * 2; sum[q] = sum[q] * (1 - c) + w * c; sum[q + 1] = sum[q + 1] * (1 - c) + c;
    }
  }
  return canvas(N, (g) => { const im = g.createImageData(N, N); for (let i = 0; i < N * N; i++) { const c = sum[i * 2 + 1], l = c > 0 ? sum[i * 2] / c : 200; im.data.set([l, l, l, c * 255 + Math.random() - 0.5], i * 4); } g.putImageData(im, 0, 0); });
}
export const coreTexture = () => canvas(64, (g) => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,252,240,1)'); gr.addColorStop(0.18, 'rgba(255,232,180,.85)'); gr.addColorStop(0.45, 'rgba(255,150,60,.28)'); gr.addColorStop(1, 'rgba(255,90,20,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
});
// what a round leaves: a small dark hole with a torn bright lip, and hair cracks running out of it that thin away to nothing
function holeTexture(seed) {
  const r = random(seed);
  return canvas(256, (g) => {
    g.translate(128, 128); g.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      let a = r() * 6.283, x = Math.cos(a) * 14, y = Math.sin(a) * 14; const n = 4 + Math.floor(r() * 4);
      for (let k = 0; k < n; k++) {
        const l = 8 + r() * 12; g.beginPath(); g.moveTo(x, y); a += (r() - 0.5) * 0.7; x += Math.cos(a) * l; y += Math.sin(a) * l; g.lineTo(x, y);
        g.lineWidth = 1.8 * (1 - k / n) + 0.4; g.strokeStyle = `rgba(214,226,240,${0.6 * (1 - k / n)})`; g.stroke();
      }
    }
    const edge = Array.from({length: 13}, (_, i) => [i / 13 * 6.283, 12 + r() * 7]), ring = (k) => { g.beginPath(); for (const [a, d] of edge) g.lineTo(Math.cos(a) * d * k, Math.sin(a) * d * k); g.closePath(); };
    ring(1.18); g.fillStyle = 'rgba(178,184,190,.8)'; g.fill();
    ring(1); g.fillStyle = 'rgba(6,7,10,.96)'; g.fill();
  });
}

export function makeHits(camera, fx) {
  const root = new THREE.Group();
  camera.add(root);
  const maps = [3, 17, 91].map(holeTexture), cloud = smokeTexture(), core = coreTexture();
  const sprite = (map, blending, order, color) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({map, color, transparent: true, depthWrite: false, depthTest: false, blending, fog: false, opacity: 0})); s.renderOrder = order; s.visible = false; root.add(s); return s; };
  const holes = Array.from({length: 16}, (_, i) => {
    const s = sprite(maps[i % 3], THREE.NormalBlending, 900, 0xffffff), puff = sprite(cloud, THREE.NormalBlending, 901, 0x77757c), flash = sprite(core, THREE.AdditiveBlending, 902, 0xffffff);
    const at = new THREE.Object3D(); root.add(at);
    return {s, puff, flash, at, t: 0, life: 0, size: 0};
  });
  let next = 0, acc = 0, need = 0.5, last = 0;
  const jolt = {t: 9, amp: 0, x: 0, y: 0, roll: 0};
  const v = new THREE.Vector3();
  const api = {
    count: 0, last: null,
    // p: where the fire came from, in the bomber's frame. strength 0..1
    hit(p, strength) {
      v.fromArray(p).applyMatrix4(camera.matrixWorldInverse);
      let a = Math.hypot(v.x, v.y) < 0.02 * Math.abs(v.z) ? Math.random() * Math.PI * 2 : Math.atan2(v.y, v.x);
      const z = 0.55, hh = Math.tan(camera.fov * Math.PI / 360) * z, hw = hh * camera.aspect;
      const n = strength > 0.75 ? 4 : strength > 0.45 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const b = a + (Math.random() - 0.5) * 0.9, cx = Math.cos(b), cy = Math.sin(b);
        // out along that bearing as far as the edge of the view, where the frame is
        const edge = Math.min(hw / Math.max(1e-3, Math.abs(cx)), hh / Math.max(1e-3, Math.abs(cy))) * (0.74 + Math.random() * 0.19);
        const h = holes[next++ % holes.length];
        h.s.position.set(cx * edge, cy * edge, -z); h.at.position.copy(h.s.position);
        h.s.material.rotation = Math.random() * 7;
        h.t = 0; h.life = 2.4 + Math.random() * 0.6; h.size = hh * (0.2 + 0.2 * strength) * (0.8 + Math.random() * 0.5);
        for (const o of [h.puff, h.flash]) { o.position.copy(h.s.position); o.material.rotation = Math.random() * 7; }
        h.drift = [(Math.random() - 0.5) * hh * 0.1, hh * (0.05 + Math.random() * 0.06)]; h.smoky = 2 + Math.random() * 0.4;
        h.s.visible = h.puff.visible = h.flash.visible = true;
        fx?.play('sparks', {follow: h.at, scale: hh * (0.2 + 0.2 * strength)});   // small: at full size its beams were straight white sticks across the view
      }
      const amp = 0.006 + 0.034 * strength;
      if (jolt.t > 0.25 || amp > jolt.amp) Object.assign(jolt, {t: 0, amp, x: -Math.cos(a), y: -Math.sin(a), roll: (Math.random() - 0.5) * 1.2});
      if (document.body.classList.contains('touch')) navigator.vibrate?.(Math.round(30 + 190 * strength));
      api.count++; api.last = {angle: a, strength, amp};
    },
    // turns the frame's damage into hits: a big step at once for flak, rounds one at a time for a fighter
    watch(damage, source) {
      const d = damage - last; last = damage;
      if (d <= 0 || !source) return;
      if (d > 2.5) return api.hit(source, Math.min(1, 0.55 + d / 16));
      if (d > 1.2) return;
      acc += d;
      if (acc < need) return;
      api.hit(source, Math.min(0.7, 0.15 + acc * 0.5));
      acc = 0; need = 0.2 + Math.random() * 0.55;
    },
    update(dt) {
      jolt.t += dt;
      for (const h of holes) {
        if (!h.s.visible) continue;
        h.t += dt;
        const k = h.t / h.life;
        if (k >= 1) { h.s.visible = h.puff.visible = h.flash.visible = false; continue; }
        h.s.material.opacity = 0.8 * Math.min(1, (1 - k) * 2.5);
        h.s.scale.setScalar(h.size * 1.15);
        // the flash is over in a fifth of a second, and biggest at once
        const f = h.t / 0.2; h.flash.visible = f < 1;
        if (f < 1) { h.flash.material.opacity = (1 - f) ** 1.5; h.flash.scale.setScalar(h.size * (2.6 - 0.9 * f)); }
        // the smoke swells quickly, then slowly, and thins out as it goes
        const p = h.t / h.smoky; h.puff.visible = p < 1;
        if (p < 1) { h.puff.material.opacity = 0.9 * Math.min(1, h.t * 9) * (1 - p) ** 0.9; h.puff.scale.setScalar(h.size * (0.9 + 2.3 * Math.sqrt(p))); h.puff.position.set(h.s.position.x + h.drift[0] * p, h.s.position.y + h.drift[1] * p, h.s.position.z); }
      }
    },
    // added to the camera's rotation: [pitch, yaw, roll]
    kick() {
      if (jolt.t > 0.7) return [0, 0, 0];
      const e = jolt.amp * Math.exp(-8 * jolt.t) * Math.cos(34 * jolt.t);
      return [jolt.y * e, -jolt.x * e, jolt.roll * e];
    },
    clear() { for (const h of holes) h.s.visible = h.puff.visible = h.flash.visible = false; jolt.t = 9; acc = 0; last = 0; },
  };
  return api;
}
