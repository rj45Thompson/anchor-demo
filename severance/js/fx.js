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

function crackLines(x, y, size) {
  const lines = [], arms = 7 + (Math.random() * 5 | 0);
  for (let i = 0; i < arms; i++) {
    let a = i / arms * Math.PI * 2 + Math.random() * 0.5, px = x, py = y;
    const pts = [[px, py]];
    const len = size * (0.45 + Math.random() * 0.8), steps = 4 + (Math.random() * 4 | 0);
    for (let s = 0; s < steps; s++) {
      a += (Math.random() - 0.5) * 0.7;
      px += Math.cos(a) * len / steps; py += Math.sin(a) * len / steps;
      pts.push([px, py]);
    }
    lines.push(pts);
  }
  for (const r of [0.16, 0.34]) {
    const ring = [];
    for (let i = 0; i <= arms; i++) {
      const a = i / arms * Math.PI * 2, d = size * r * (0.8 + Math.random() * 0.4);
      ring.push([x + Math.cos(a) * d, y + Math.sin(a) * d]);
    }
    lines.push(ring);
  }
  return lines;
}

export class Lens {
  constructor() {
    this.cracks = []; this.drops = []; this.hurt = 0; this.white = 0;
    this.grain = document.createElement('canvas');
    this.grain.width = this.grain.height = 160;
    const g = this.grain.getContext('2d'), d = g.createImageData(160, 160);
    for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255 | 0; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0);
    this.pattern = null;
    this.reduce = false;
  }

  crack(w, h) {
    const size = Math.min(w, h) * 0.75;
    this.cracks.push({ lines: crackLines(w * (0.2 + Math.random() * 0.6), h * (0.18 + Math.random() * 0.5), size), t: 0 });
    if (this.cracks.length > 5) this.cracks.shift();
    this.hurt = 1;
  }

  splash(w, h, n, blood) {
    if (!blood) return;
    for (let i = 0; i < n && this.drops.length < 40; i++) {
      this.drops.push({ x: Math.random() * w, y: Math.random() * h * 0.85, r: Math.min(w, h) * (0.012 + Math.random() * 0.05), run: 0, v: Math.min(w, h) * (0.02 + Math.random() * 0.08), t: 0, life: 2.5 + Math.random() * 2.5 });
    }
  }

  clear() { this.cracks = []; this.drops = []; this.hurt = 0; this.white = 0; }

  draw(g, w, h, dt, t, hp) {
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
    for (const c of this.cracks) {
      c.t += dt;
      g.lineJoin = 'bevel';
      for (const [width, style] of [[3.2, 'rgba(0,0,0,.55)'], [1.3, 'rgba(225,235,240,.75)']]) {
        g.strokeStyle = style; g.lineWidth = width;
        g.beginPath();
        for (const pts of c.lines) pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.stroke();
      }
    }
    if (this.cracks.length && this.cracks[0].t > 14) this.cracks.shift();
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
