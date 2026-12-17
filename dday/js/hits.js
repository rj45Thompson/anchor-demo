// Being hit, seen and felt from the gunner's seat: a hole of light punched in the turret frame on the side the fire came
// from, sparks off the metal, a jolt of the sight as big as the hit, and a buzz in a phone.
import * as THREE from 'three';

function holeTexture(seed) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  let s = seed;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const glow = g.createRadialGradient(64, 64, 0, 64, 64, 62);
  glow.addColorStop(0, 'rgba(255,226,170,.75)'); glow.addColorStop(0.3, 'rgba(255,160,70,.22)'); glow.addColorStop(1, 'rgba(255,120,30,0)');
  g.fillStyle = glow; g.fillRect(0, 0, 128, 128);
  // shafts of light through the tear
  g.translate(64, 64);
  for (let i = 0; i < 6; i++) {
    const a = r() * Math.PI * 2, l = 30 + r() * 32, w = 0.03 + r() * 0.06;
    g.fillStyle = `rgba(255,214,150,${0.2 + r() * 0.3})`;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - w) * l, Math.sin(a - w) * l); g.lineTo(Math.cos(a + w) * l, Math.sin(a + w) * l); g.fill();
  }
  // the puncture itself, torn at the edges
  g.fillStyle = '#fffbe8';
  g.beginPath();
  for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2, d = 9 + r() * 12; g.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
  g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function makeHits(camera, fx) {
  const root = new THREE.Group();
  camera.add(root);
  const maps = [3, 17, 91].map(holeTexture);
  const holes = Array.from({length: 16}, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({map: maps[i % 3], transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0}));
    s.renderOrder = 900; s.visible = false; root.add(s);
    const at = new THREE.Object3D(); root.add(at);
    return {s, at, t: 0, life: 0, size: 0};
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
        h.t = 0; h.life = 3.5 + Math.random() * 3; h.size = hh * (0.2 + 0.2 * strength) * (0.8 + Math.random() * 0.5);
        h.s.visible = true;
        fx?.play('sparks', {follow: h.at, scale: hh * (0.5 + 0.7 * strength)});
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
        if (k >= 1) { h.s.visible = false; continue; }
        const pop = Math.exp(-7 * h.t);
        h.s.material.opacity = Math.min(1, (0.55 + 0.45 * pop) * Math.min(1, (1 - k) * 2.5));
        h.s.scale.setScalar(h.size * (1 + 1.1 * pop));
      }
    },
    // added to the camera's rotation: [pitch, yaw, roll]
    kick() {
      if (jolt.t > 0.7) return [0, 0, 0];
      const e = jolt.amp * Math.exp(-8 * jolt.t) * Math.cos(34 * jolt.t);
      return [jolt.y * e, -jolt.x * e, jolt.roll * e];
    },
    clear() { for (const h of holes) h.s.visible = false; jolt.t = 9; acc = 0; last = 0; },
  };
  return api;
}
