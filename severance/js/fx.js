// Blood in the world (spray, splats on walls and floor, pools) and everything painted on the lens.
import * as THREE from 'three';

const N = 1400, DECALS = 140;

function splatTexture(seed) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  let s = seed;
  const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.translate(128, 128);
  g.fillStyle = '#fff';
  g.beginPath();
  const n = 26;
  for (let i = 0; i <= n; i++) {
    const a = i / n * Math.PI * 2, r = 46 + R() * (R() < 0.25 ? 70 : 24);
    const am = a - Math.PI / n, rm = 40 + R() * 30;
    if (!i) g.moveTo(Math.cos(a) * r, Math.sin(a) * r); else g.quadraticCurveTo(Math.cos(am) * rm, Math.sin(am) * rm, Math.cos(a) * r, Math.sin(a) * r);
  }
  g.fill();
  for (let i = 0; i < 46; i++) {
    const a = R() * 6.28, d = 60 + R() * 62, r = 1.5 + R() * R() * 13;
    g.beginPath(); g.ellipse(Math.cos(a) * d, Math.sin(a) * d, r * (1.4 + R()), r, a, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  return t;
}

export class Gore {
  constructor(scene, world) {
    this.scene = scene; this.world = world; this.blood = true; this.onLand = null;
    this.pos = new Float32Array(N * 3); this.vel = new Float32Array(N * 3); this.life = new Float32Array(N);
    this.pos.fill(-999);
    this.next = 0; this.live = false;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    const dot = document.createElement('canvas'); dot.width = dot.height = 32;
    const dg = dot.getContext('2d'), gr = dg.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.7, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    dg.fillStyle = gr; dg.fillRect(0, 0, 32, 32);
    this.mat = new THREE.PointsMaterial({ color: 0x6d0003, size: 0.05, map: new THREE.CanvasTexture(dot), transparent: true, depthWrite: false });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.texes = [splatTexture(7), splatTexture(1234), splatTexture(99881)];
    this.mats = this.texes.map((t) => new THREE.MeshStandardMaterial({ color: 0x4d0002, alphaMap: t, transparent: true, depthWrite: false, roughness: 0.12, metalness: 0.2, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.quad = new THREE.PlaneGeometry(1, 1);
    this.decals = []; this.di = 0; this.pools = [];
    this.ray = new THREE.Raycaster();
  }

  get floorY() { return this.world.interior?.kit ? 0.04 : 0; }

  setBlood(on) {
    this.blood = on;
    const c = on ? 0x6d0003 : 0x050505;
    this.mat.color.setHex(c);
    this.mats.forEach((m) => m.color.setHex(on ? 0x4d0002 : 0x040404));
  }

  decal(point, normal, size) {
    let d = this.decals[this.di];
    if (!d) { d = new THREE.Mesh(this.quad, this.mats[0]); this.decals[this.di] = d; this.scene.add(d); }
    this.di = (this.di + 1) % DECALS;
    d.material = this.mats[Math.random() * this.mats.length | 0];
    d.visible = true;
    d.position.copy(point).addScaledVector(normal, 0.012 + Math.random() * 0.006);
    d.lookAt(point.clone().add(normal));
    d.rotateZ(Math.random() * 6.28);
    d.scale.setScalar(size);
    return d;
  }

  // Arterial spray from a wound, in the direction of the cut. Droplets fly; a few rays find the walls and floor.
  spray(p, dir, n, power = 1) {
    for (let i = 0; i < n; i++) {
      const k = this.next; this.next = (this.next + 1) % N;
      this.pos[k * 3] = p.x; this.pos[k * 3 + 1] = p.y; this.pos[k * 3 + 2] = p.z;
      const sp = (1.2 + Math.random() * 4.2) * power;
      this.vel[k * 3] = (dir.x + (Math.random() - 0.5) * 0.75) * sp;
      this.vel[k * 3 + 1] = (dir.y + (Math.random() - 0.3) * 0.75) * sp;
      this.vel[k * 3 + 2] = (dir.z + (Math.random() - 0.5) * 0.75) * sp;
      this.life[k] = 0.6 + Math.random() * 1.2;
    }
    this.live = true;
    if (!this.world.group) return;
    const rays = Math.min(7, 2 + (n / 40 | 0));
    for (let i = 0; i < rays; i++) {
      const d = dir.clone().add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.75, Math.random() - 0.5).multiplyScalar(1.1)).normalize();
      this.ray.set(p, d); this.ray.far = 4.5;
      const hit = this.ray.intersectObjects(this.world.solids, false)[0];
      if (hit) this.decal(hit.point, hit.face.normal.clone().transformDirection(hit.object.matrixWorld), 0.5 + Math.random() * 1.1 * power);
    }
  }

  drip(p) {
    const k = this.next; this.next = (this.next + 1) % N;
    this.pos[k * 3] = p.x; this.pos[k * 3 + 1] = p.y; this.pos[k * 3 + 2] = p.z;
    this.vel[k * 3] = (Math.random() - 0.5) * 0.8; this.vel[k * 3 + 1] = Math.random() * 0.6; this.vel[k * 3 + 2] = (Math.random() - 0.5) * 0.8;
    this.life[k] = 0.9; this.live = true;
  }

  land(p, speed) {
    this.decal(new THREE.Vector3(p.x, this.floorY, p.z), new THREE.Vector3(0, 1, 0), 0.5 + Math.min(1, speed * 0.12));
    this.onLand?.();
  }

  pool(p, size) {
    const d = this.decal(new THREE.Vector3(p.x, this.floorY, p.z), new THREE.Vector3(0, 1, 0), 0.05);
    this.pools.push({ d, t: 0, size });
  }

  clear() {
    this.pos.fill(-999); this.life.fill(0);
    this.points.geometry.attributes.position.needsUpdate = true;
    this.decals.forEach((d) => { d.visible = false; });
    this.pools = [];
  }

  update(dt) {
    if (this.live) {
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
      this.live = any;
    }
    for (let i = this.pools.length - 1; i >= 0; i--) {
      const q = this.pools[i];
      q.t += dt;
      q.d.scale.setScalar(q.size * (1 - Math.exp(-q.t * 0.55)) * 1.6);
      if (q.t > 7) this.pools.splice(i, 1);
    }
  }
}

// ---- the lens ----

function paintCrack(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w)); c.height = Math.max(2, Math.round(h));
  const g = c.getContext('2d');
  const x = w * (0.22 + Math.random() * 0.56), y = h * (0.18 + Math.random() * 0.5), size = Math.min(w, h) * 0.85;
  const n = 9 + (Math.random() * 5 | 0), rays = [];
  for (let i = 0; i < n; i++) {
    let a = i / n * Math.PI * 2 + (Math.random() - 0.5) * 0.45, px = x, py = y;
    const pts = [[px, py]], len = size * (0.3 + Math.pow(Math.random(), 1.6) * 0.95);
    for (let k = 1; k <= 7; k++) {
      a += (Math.random() - 0.5) * 0.34;
      const d = len / 7 * (0.55 + k * 0.13);
      px += Math.cos(a) * d; py += Math.sin(a) * d;
      pts.push([px, py]);
    }
    rays.push(pts);
  }
  for (let i = 0; i < n; i++) {
    const p = rays[i], q = rays[(i + 1) % n];
    for (const [k0, k1] of [[0, 2], [2, 4]]) {
      if (Math.random() < 0.3) continue;
      const gr = g.createLinearGradient(p[k0][0], p[k0][1], q[k1][0], q[k1][1]);
      gr.addColorStop(0, Math.random() < 0.6 ? `rgba(205,225,235,${0.05 + Math.random() * 0.13})` : `rgba(0,0,0,${0.1 + Math.random() * 0.2})`);
      gr.addColorStop(1, 'rgba(205,225,235,0.01)');
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(p[k0][0], p[k0][1]); g.lineTo(p[k1][0], p[k1][1]); g.lineTo(q[k1][0], q[k1][1]); g.lineTo(q[k0][0], q[k0][1]); g.closePath(); g.fill();
    }
  }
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
  for (const pts of rays) fracture(pts, size * 0.009);
  const r = size * 0.075, gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, 'rgba(240,248,252,.85)'); gr.addColorStop(0.35, 'rgba(210,225,235,.4)'); gr.addColorStop(1, 'rgba(210,225,235,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  return c;
}

const CRACK_HOLD = 1.3, CRACK_GONE = 3.0;

export class Lens {
  constructor() {
    this.cracks = []; this.drops = []; this.hurt = 0; this.dark = 0; this.blades = [];
    this.grain = document.createElement('canvas');
    this.grain.width = this.grain.height = 160;
    const g = this.grain.getContext('2d'), d = g.createImageData(160, 160);
    for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255 | 0; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0);
    this.pattern = null;
    this.reduce = false;
  }

  crack(w, h) {
    this.cracks.push({ img: paintCrack(w, h), t: 0 });
    if (this.cracks.length > 3) this.cracks.shift();
    this.hurt = 1;
  }

  // blood on the glass, thrown along the cut
  splash(w, h, n, blood, at = null, dir = null) {
    if (!blood) return;
    for (let i = 0; i < n && this.drops.length < 70; i++) {
      let x = Math.random() * w, y = Math.random() * h * 0.85;
      if (at && dir) { const k = Math.random() * Math.min(w, h) * 0.75, s = (Math.random() - 0.5) * Math.min(w, h) * 0.18; x = at[0] + dir[0] * k - dir[1] * s; y = at[1] + dir[1] * k + dir[0] * s; }
      this.drops.push({ x, y, r: Math.min(w, h) * (0.006 + Math.random() * Math.random() * 0.05), run: 0, v: Math.min(w, h) * (0.02 + Math.random() * 0.09), t: 0, life: 2.5 + Math.random() * 3, seed: Math.random() * 9 });
    }
  }

  // the edge of the blade, for the length of a blink
  blade(a, b) { this.blades.push({ a: [...a], b: [...b], t: 0 }); }

  clear() { this.cracks = []; this.drops = []; this.blades = []; this.hurt = 0; this.dark = 0; }

  draw(g, w, h, dt, t, hp) {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.t += dt; d.run += d.v * dt; d.v *= 1 - dt * 0.6;
      if (d.t > d.life) { this.drops.splice(i, 1); continue; }
      g.globalAlpha = Math.min(1, (d.life - d.t)) * 0.78;
      g.fillStyle = '#5c0003';
      g.beginPath();
      for (let k = 0; k < 4; k++) {
        const ox = Math.sin(d.seed * (k + 2)) * d.r * 0.9, oy = Math.cos(d.seed * (k + 5)) * d.r * 0.6, rr = d.r * (k ? 0.42 : 0.85);
        g.moveTo(d.x + ox + rr, d.y + oy); g.ellipse(d.x + ox, d.y + oy, rr, rr * 0.72, k + d.seed, 0, 7);
      }
      g.moveTo(d.x - d.r * 0.16, d.y); g.lineTo(d.x + d.r * 0.16, d.y); g.lineTo(d.x + d.r * 0.06, d.y + d.run); g.lineTo(d.x - d.r * 0.06, d.y + d.run); g.closePath();
      g.fill();
    }
    g.globalAlpha = 1;
    for (let i = this.blades.length - 1; i >= 0; i--) {
      const s = this.blades[i];
      s.t += dt;
      if (s.t > 0.24) { this.blades.splice(i, 1); continue; }
      const k = 1 - s.t / 0.24, dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, wd = Math.min(w, h) * 0.014 * k;
      const gr = g.createLinearGradient(s.a[0], s.a[1], s.b[0], s.b[1]);
      gr.addColorStop(0, 'rgba(220,230,240,0)'); gr.addColorStop(0.75, `rgba(230,238,245,${0.75 * k})`); gr.addColorStop(1, `rgba(255,255,255,${0.95 * k})`);
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(s.a[0], s.a[1]); g.lineTo(s.a[0] + dx * 0.7 + nx * wd, s.a[1] + dy * 0.7 + ny * wd); g.lineTo(s.b[0], s.b[1]); g.lineTo(s.a[0] + dx * 0.7 - nx * wd, s.a[1] + dy * 0.7 - ny * wd); g.closePath(); g.fill();
    }
    for (let i = this.cracks.length - 1; i >= 0; i--) {
      const c = this.cracks[i];
      c.t += dt;
      if (c.t > CRACK_GONE) { this.cracks.splice(i, 1); continue; }
      g.globalAlpha = c.t < CRACK_HOLD ? 1 : 1 - (c.t - CRACK_HOLD) / (CRACK_GONE - CRACK_HOLD);
      g.drawImage(c.img, 0, 0, w, h);
    }
    g.globalAlpha = 1;
    const low = 5 - hp, beat = low >= 3 ? 0.22 + 0.16 * Math.pow(Math.max(0, Math.sin(t * 4.2)), 6) : low * 0.05;
    const red = Math.max(this.hurt * (this.reduce ? 0.45 : 0.8), beat);
    const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.28, w / 2, h / 2, Math.max(w, h) * 0.72);
    v.addColorStop(0, `rgba(${90 * red | 0},0,0,${red * 0.18})`);
    v.addColorStop(1, `rgba(${120 * red | 0},0,0,${0.72 + red * 0.25})`);
    g.fillStyle = v; g.fillRect(0, 0, w, h);
    this.hurt = Math.max(0, this.hurt - dt * 1.4);
    if (this.dark > 0.01) { g.fillStyle = `rgba(0,0,0,${Math.min(1, this.dark)})`; g.fillRect(0, 0, w, h); }
    this.dark *= Math.exp(-dt * 2.2);
    this.pattern ||= g.createPattern(this.grain, 'repeat');
    g.save();
    g.globalAlpha = 0.06;
    const ox = Math.random() * 160 | 0, oy = Math.random() * 160 | 0;
    g.translate(-ox, -oy);
    g.fillStyle = this.pattern; g.fillRect(0, 0, w + 160, h + 160);
    g.restore();
  }
}
