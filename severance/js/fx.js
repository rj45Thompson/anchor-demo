// Blood and gibs in the scene, and everything painted on the lens: cracks, splatter, damage, film grain.
import * as THREE from 'three';

const N = 700;

export class Gore {
  constructor(scene) {
    this.blood = true;
    this.pos = new Float32Array(N * 3); this.vel = new Float32Array(N * 3); this.life = new Float32Array(N);
    this.pos.fill(-999);
    this.next = 0; this.live = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.mat = new THREE.PointsMaterial({ color: 0x8e0006, size: 0.055, transparent: true, opacity: 0.95, depthWrite: false });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.gibMat = new THREE.MeshStandardMaterial({ color: 0x3d0204, roughness: 0.85 });
    this.gibs = [];
    const gg = new THREE.IcosahedronGeometry(1, 1);
    for (let i = 0; i < 48; i++) {
      const m = new THREE.Mesh(gg, this.gibMat);
      m.visible = false; scene.add(m);
      this.gibs.push({ m, v: new THREE.Vector3(), t: 0 });
    }
    this.gi = 0;
  }

  setBlood(on) {
    this.blood = on;
    this.mat.color.setHex(on ? 0x8e0006 : 0xe9e4d2);
    this.gibMat.color.setHex(on ? 0x6e0408 : 0xd8d2bd);
  }

  spray(p, dir, n, power = 1) {
    for (let i = 0; i < n; i++) {
      const k = this.next; this.next = (this.next + 1) % N;
      this.pos[k * 3] = p.x; this.pos[k * 3 + 1] = p.y; this.pos[k * 3 + 2] = p.z;
      this.vel[k * 3] = (dir.x + (Math.random() - 0.5) * 1.4) * 2.6 * power * Math.random();
      this.vel[k * 3 + 1] = (dir.y + (Math.random() - 0.2) * 1.4) * 2.6 * power * Math.random();
      this.vel[k * 3 + 2] = (dir.z + (Math.random() - 0.5) * 1.4) * 2.6 * power * Math.random();
      this.life[k] = 0.5 + Math.random() * 1.1;
    }
    this.live = 2;
  }

  chunk(p, size, n) {
    for (let i = 0; i < n; i++) {
      const g = this.gibs[this.gi]; this.gi = (this.gi + 1) % this.gibs.length;
      g.m.visible = true; g.m.position.copy(p);
      const s = size * (i ? 0.14 + Math.random() * 0.22 : 0.55);
      g.m.scale.set(s, s * (0.7 + Math.random() * 0.6), s);
      g.v.set((Math.random() - 0.5) * 3.2, 1.2 + Math.random() * 2.8, (Math.random() - 0.5) * 3.2);
      g.t = 2.6;
    }
  }

  clear() {
    this.pos.fill(-999); this.life.fill(0);
    this.points.geometry.attributes.position.needsUpdate = true;
    for (const g of this.gibs) { g.t = 0; g.m.visible = false; }
  }

  update(dt) {
    if (this.live > 0) {
      let any = false;
      for (let k = 0; k < N; k++) {
        if (this.life[k] <= 0) continue;
        any = true;
        this.life[k] -= dt;
        const i = k * 3;
        this.vel[i + 1] -= 9.8 * dt;
        this.pos[i] += this.vel[i] * dt; this.pos[i + 1] += this.vel[i + 1] * dt; this.pos[i + 2] += this.vel[i + 2] * dt;
        if (this.pos[i + 1] < 0.02) { this.pos[i + 1] = 0.02; this.vel[i] = this.vel[i + 1] = this.vel[i + 2] = 0; }
        if (this.life[k] <= 0) this.pos[i + 1] = -999;
      }
      this.points.geometry.attributes.position.needsUpdate = true;
      if (!any) this.live = 0;
    }
    for (const g of this.gibs) {
      if (g.t <= 0) continue;
      g.t -= dt;
      g.v.y -= 9.8 * dt;
      g.m.position.addScaledVector(g.v, dt);
      const floor = g.m.scale.y;
      if (g.m.position.y < floor) { g.m.position.y = floor; g.v.set(g.v.x * 0.4, Math.abs(g.v.y) * 0.25, g.v.z * 0.4); }
      g.m.rotation.x += dt * 5; g.m.rotation.z += dt * 4;
      if (g.t <= 0) g.m.visible = false;
    }
  }
}

// ---- the lens ----

// A break in glass: a crushed spot where it was hit, tapering fractures out of it, and facets between them that
// catch the light differently. Painted once into its own canvas, then faded as a picture.
function paintCrack(w, h, scale) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w * scale)); c.height = Math.max(2, Math.round(h * scale));
  const g = c.getContext('2d');
  g.scale(scale, scale);
  const x = w * (0.22 + Math.random() * 0.56), y = h * (0.18 + Math.random() * 0.5), size = Math.min(w, h) * 0.85;
  const n = 9 + (Math.random() * 5 | 0), rays = [];
  for (let i = 0; i < n; i++) {
    let a = i / n * Math.PI * 2 + (Math.random() - 0.5) * 0.45, px = x, py = y;
    const pts = [[px, py]], len = size * (0.3 + Math.pow(Math.random(), 1.6) * 0.95), steps = 7;
    for (let k = 1; k <= steps; k++) {
      a += (Math.random() - 0.5) * 0.34;
      const d = len / steps * (0.55 + k * 0.13);
      px += Math.cos(a) * d; py += Math.sin(a) * d;
      pts.push([px, py]);
    }
    rays.push(pts);
  }
  // facets
  for (let i = 0; i < n; i++) {
    const p = rays[i], q = rays[(i + 1) % n];
    for (const [k0, k1] of [[0, 2], [2, 4]]) {
      if (Math.random() < 0.3) continue;
      const gr = g.createLinearGradient(p[k0][0], p[k0][1], q[k1][0], q[k1][1]);
      const lit = Math.random();
      gr.addColorStop(0, lit < 0.6 ? `rgba(205,225,235,${0.05 + Math.random() * 0.13})` : `rgba(0,0,0,${0.1 + Math.random() * 0.2})`);
      gr.addColorStop(1, 'rgba(205,225,235,0.01)');
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(p[k0][0], p[k0][1]); g.lineTo(p[k1][0], p[k1][1]); g.lineTo(q[k1][0], q[k1][1]); g.lineTo(q[k0][0], q[k0][1]); g.closePath(); g.fill();
    }
  }
  // fractures: wide where they start, hair-thin where they end, a dark side and a bright edge
  const fracture = (pts, w0) => {
    for (let k = 1; k < pts.length; k++) {
      const t = 1 - (k - 1) / pts.length, lw = w0 * t * t + 0.5;
      const [x0, y0] = pts[k - 1], [x1, y1] = pts[k];
      g.lineCap = 'round';
      g.strokeStyle = `rgba(0,0,0,${0.55 * t + 0.1})`; g.lineWidth = lw * 1.5;
      g.beginPath(); g.moveTo(x0 + lw * 0.7, y0 + lw * 0.8); g.lineTo(x1 + lw * 0.6, y1 + lw * 0.7); g.stroke();
      g.strokeStyle = `rgba(235,245,250,${0.35 + 0.6 * t})`; g.lineWidth = lw;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    }
  };
  for (const pts of rays) {
    fracture(pts, size * 0.009);
    if (Math.random() < 0.55) {
      const k = 2 + (Math.random() * 3 | 0), [bx, by] = pts[k], a = Math.atan2(pts[k][1] - y, pts[k][0] - x) + (Math.random() < 0.5 ? -0.7 : 0.7);
      const l = size * (0.08 + Math.random() * 0.2);
      fracture([[bx, by], [bx + Math.cos(a) * l * 0.5, by + Math.sin(a) * l * 0.5], [bx + Math.cos(a + 0.2) * l, by + Math.sin(a + 0.2) * l]], size * 0.004);
    }
  }
  // the crushed middle
  const r = size * 0.075, gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, 'rgba(240,248,252,.85)'); gr.addColorStop(0.35, 'rgba(210,225,235,.4)'); gr.addColorStop(1, 'rgba(210,225,235,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  for (let i = 0; i < 60; i++) {
    const a = Math.random() * 6.28, d = Math.pow(Math.random(), 1.8) * r * 1.3, s = 1 + Math.random() * size * 0.012;
    g.fillStyle = Math.random() < 0.7 ? `rgba(240,248,252,${0.3 + Math.random() * 0.6})` : 'rgba(0,0,0,.45)';
    g.beginPath(); g.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d); g.lineTo(x + Math.cos(a) * d + s, y + Math.sin(a) * d + s * 0.3); g.lineTo(x + Math.cos(a) * d + s * 0.2, y + Math.sin(a) * d + s); g.fill();
  }
  return c;
}

const CRACK_HOLD = 1.3, CRACK_GONE = 3.0;

export class Lens {
  constructor() {
    this.cracks = []; this.drops = []; this.papers = []; this.hurt = 0; this.white = 0;
    this.grain = document.createElement('canvas');
    this.grain.width = this.grain.height = 160;
    const g = this.grain.getContext('2d'), d = g.createImageData(160, 160);
    for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255 | 0; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0);
    this.pattern = null;
    this.reduce = false;
  }

  crack(w, h) {
    this.cracks.push({ img: paintCrack(w, h, 1), t: 0 });
    if (this.cracks.length > 3) this.cracks.shift();
    this.hurt = 1;
  }

  splash(w, h, n, blood) {
    if (!blood) return;
    for (let i = 0; i < n && this.drops.length < 40; i++) {
      this.drops.push({ x: Math.random() * w, y: Math.random() * h * 0.85, r: Math.min(w, h) * (0.012 + Math.random() * 0.05), run: 0, v: Math.min(w, h) * (0.02 + Math.random() * 0.08), t: 0, life: 2.5 + Math.random() * 2.5 });
    }
  }

  clear() { this.cracks = []; this.drops = []; this.papers = []; this.hurt = 0; this.white = 0; }

  // the wind: whatever was lying on the floor comes past your face
  gust(w, h, n) {
    for (let i = 0; i < n && this.papers.length < 60; i++) {
      const a = Math.random() * Math.PI * 2;
      this.papers.push({ x: w / 2 + Math.cos(a) * w * 0.08, y: h / 2 + Math.sin(a) * h * 0.08, a, v: Math.max(w, h) * (0.5 + Math.random() * 0.9), s: 3 + Math.random() * 6, r: Math.random() * 6, t: -Math.random() * 0.18 });
    }
  }

  draw(g, w, h, dt, t, hp) {
    for (let i = this.papers.length - 1; i >= 0; i--) {
      const p = this.papers[i];
      p.t += dt;
      if (p.t < 0) continue;
      if (p.t > 0.85) { this.papers.splice(i, 1); continue; }
      const d = p.v * p.t * (0.6 + p.t), size = p.s * (1 + p.t * 9);
      g.save();
      g.translate(p.x + Math.cos(p.a) * d, p.y + Math.sin(p.a) * d);
      g.rotate(p.r + p.t * 8); g.scale(1, 0.25 + Math.abs(Math.sin(p.r + p.t * 14)));
      g.globalAlpha = Math.min(1, p.t * 8) * (1 - p.t / 0.85) * 0.8;
      g.fillStyle = '#cfc8b4'; g.fillRect(-size, -size * 1.3, size * 2, size * 2.6);
      g.restore();
    }
    g.globalAlpha = 1;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.t += dt; d.run += d.v * dt; d.v *= 1 - dt * 0.6;
      if (d.t > d.life) { this.drops.splice(i, 1); continue; }
      g.globalAlpha = Math.min(1, (d.life - d.t)) * 0.7;
      g.fillStyle = '#7c0005';
      g.beginPath();
      for (let k = 0; k < 4; k++) {
        const ox = Math.sin(d.r * (k + 2)) * d.r * 0.8, oy = Math.cos(d.r * (k + 5)) * d.r * 0.55, rr = d.r * (k ? 0.45 : 0.85);
        g.moveTo(d.x + ox + rr, d.y + oy); g.ellipse(d.x + ox, d.y + oy, rr, rr * 0.72, k, 0, 7);
      }
      g.moveTo(d.x - d.r * 0.16, d.y); g.lineTo(d.x + d.r * 0.16, d.y); g.lineTo(d.x + d.r * 0.07, d.y + d.run); g.lineTo(d.x - d.r * 0.07, d.y + d.run); g.closePath();
      g.fill();
    }
    g.globalAlpha = 1;
    for (let i = this.cracks.length - 1; i >= 0; i--) {
      const c = this.cracks[i];
      c.t += dt;
      if (c.t > CRACK_GONE) { this.cracks.splice(i, 1); continue; }
      g.globalAlpha = c.t < CRACK_HOLD ? 1 : 1 - (c.t - CRACK_HOLD) / (CRACK_GONE - CRACK_HOLD);
      g.drawImage(c.img, 0, 0, w, h);
    }
    g.globalAlpha = 1;
    const beat = hp <= 2 ? 0.22 + 0.16 * Math.pow(Math.max(0, Math.sin(t * 4.2)), 6) : 0;
    const red = Math.max(this.hurt * (this.reduce ? 0.45 : 0.8), beat);
    const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.28, w / 2, h / 2, Math.max(w, h) * 0.72);
    v.addColorStop(0, `rgba(${90 * red | 0},0,0,${red * 0.18})`);
    v.addColorStop(1, `rgba(${120 * red | 0},0,0,${0.72 + red * 0.25})`);
    g.fillStyle = v; g.fillRect(0, 0, w, h);
    this.hurt = Math.max(0, this.hurt - dt * 1.4);
    if (this.white > 0.01) { g.fillStyle = `rgba(255,240,210,${this.white * (this.reduce ? 0.04 : 0.13)})`; g.fillRect(0, 0, w, h); }
    this.white *= Math.exp(-dt * 16);
    this.pattern ||= g.createPattern(this.grain, 'repeat');
    g.save();
    g.globalAlpha = 0.055;
    const ox = Math.random() * 160 | 0, oy = Math.random() * 160 | 0;
    g.translate(-ox, -oy);
    g.fillStyle = this.pattern; g.fillRect(0, 0, w + 160, h + 160);
    g.restore();
  }
}
