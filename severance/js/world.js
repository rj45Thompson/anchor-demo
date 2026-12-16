// The tower in three.js: one floor at a time, built from the floor's `path`, lit by a flashlight and very little else.
import * as THREE from 'three';

const CELL = 4, WALL_H = 3, EYE = 1.6;

function canvasTexture(w, h, draw, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = 4;
  return t;
}
function grime(g, w, h, n, color, max) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = color.replace('A', (Math.random() * max).toFixed(3));
    const r = 2 + Math.random() * w * 0.12;
    g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, r, r * (0.4 + Math.random()), Math.random() * 3, 0, 7); g.fill();
  }
}

function materials() {
  const wall = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#8d9180'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(60,66,50,.18)';
    for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 12, h);
    grime(g, w, h, 260, 'rgba(30,28,10,A)', 0.14);
    for (let i = 0; i < 9; i++) {
      const x = Math.random() * w, l = 120 + Math.random() * 330;
      const gr = g.createLinearGradient(0, 0, 0, l);
      gr.addColorStop(0, 'rgba(45,30,8,.55)'); gr.addColorStop(1, 'rgba(45,30,8,0)');
      g.fillStyle = gr; g.fillRect(x, 0, 6 + Math.random() * 30, l);
    }
    g.fillStyle = '#3b382e'; g.fillRect(0, h - 44, w, 44);
  });
  const carpet = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#3d4146'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      const v = 30 + Math.random() * 70 | 0;
      g.fillStyle = `rgb(${v},${v + 4},${v + 9})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    grime(g, w, h, 40, 'rgba(5,5,5,A)', 0.4);
  }, 2, 2);
  const ceiling = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#9a9a90'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(40,40,30,${Math.random() * 0.3})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 3); }
    grime(g, w, h, 16, 'rgba(90,60,10,A)', 0.4);
    g.strokeStyle = '#3c3c36'; g.lineWidth = 5; g.strokeRect(0, 0, w, h);
  }, 3, 3);
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, ...o });
  return {
    wall: std({ map: wall }), carpet: std({ map: carpet }), ceiling: std({ map: ceiling }),
    door: std({ color: 0x4a3526, roughness: 0.7 }), frame: std({ color: 0x23211d }),
    void: new THREE.MeshBasicMaterial({ color: 0x000000 }),
    metal: std({ color: 0x555a5e, roughness: 0.55, metalness: 0.6 }),
    desk: std({ color: 0x5b4a38 }), screen: std({ color: 0x0b0d0c, roughness: 0.25 }),
  };
}

function decalTexture(kind, text) {
  return canvasTexture(512, 512, (g, w, h) => {
    if (kind === 'poster') {
      g.fillStyle = '#c9c2a4'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1d211c'; g.fillRect(34, 34, w - 68, h - 150);
      grime(g, w, h, 90, 'rgba(40,20,0,A)', 0.2);
      g.fillStyle = '#1d211c'; g.textAlign = 'center';
      g.font = `700 ${Math.min(58, 700 / text.length * 1.5)}px Georgia, serif`; g.fillText(text, w / 2, h - 52);
      g.fillStyle = '#7a0509'; g.beginPath(); g.ellipse(330, 250, 70, 96, 0.3, 0, 7); g.fill();
      for (let i = 0; i < 6; i++) g.fillRect(280 + i * 22, 300, 9, 70 + Math.random() * 120);
    } else {
      g.clearRect(0, 0, w, h);
      g.fillStyle = 'rgba(122,4,8,.9)';
      if (text) {
        g.font = '700 92px "Comic Sans MS", "Marker Felt", cursive'; g.textAlign = 'center';
        g.save(); g.translate(w / 2, h / 2); g.rotate(-0.07);
        const lines = text.split('\n');
        lines.forEach((l, i) => g.fillText(l, 0, (i - (lines.length - 1) / 2) * 112));
        g.restore();
        for (let i = 0; i < 14; i++) g.fillRect(70 + Math.random() * 370, 250 + Math.random() * 90, 5 + Math.random() * 6, 50 + Math.random() * 160);
      } else {
        for (let k = 0; k < 2; k++) {
          const x = 130 + k * 230, y = 200 + k * 50;
          g.beginPath(); g.ellipse(x, y, 72, 88, 0, 0, 7); g.fill();
          for (let f = 0; f < 5; f++) { g.save(); g.translate(x, y); g.rotate(-1.1 + f * 0.5); g.fillRect(-15, -205, 30, 135); g.restore(); }
          g.fillRect(x - 40, y + 60, 80, 190);
        }
      }
    }
  });
}

const WRITINGS = ['WORK\nLATE', 'THEY NEVER\nLEFT', 'CC ME', 'DO NOT\nLOOK UP', 'YOU ARE\nON MUTE', 'MANDATORY\nFUN', 'CLOCK IN'];
const POSTERS = ['TEAMWORK', 'HANG IN THERE', 'WE ARE A FAMILY', 'SMILE', 'DO MORE WITH LESS'];

// Turn a path string into cells and the set of cell keys that are corridor.
function layout(path) {
  const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];   // north, east, south, west as x,z
  let d = 0, x = 0, z = 0;
  const cells = [[0, 0]];
  for (const c of path) {
    if (c === 'L') d = (d + 3) % 4;
    if (c === 'R') d = (d + 1) % 4;
    x += dirs[d][0]; z += dirs[d][1];
    cells.push([x, z]);
  }
  return { cells, keys: new Set(cells.map(([a, b]) => a + ',' + b)) };
}

export class World {
  constructor(scene, camera, lite) {
    this.scene = scene; this.camera = camera; this.lite = lite;
    this.mat = materials();
    this.group = null;
    this.doors = [];
    this.fixtures = [];
    this.curve = null; this.length = 1;
    this.props = null;      // Meshy props, when loaded: { name: Object3D }

    scene.background = new THREE.Color(0x000000);
    scene.fog = new THREE.FogExp2(0x000000, 0.105);
    scene.add(new THREE.HemisphereLight(0x39424f, 0x0a0806, 0.22));
    this.flash = new THREE.SpotLight(0xfff0cf, 90, 24, 0.5, 0.62, 1.55);
    this.flash.position.set(0.18, -0.16, 0.1);
    this.flash.target.position.set(0, -0.05, -4);
    camera.add(this.flash, this.flash.target);
    scene.add(camera);
    this.muzzle = new THREE.PointLight(0xffb060, 0, 9, 1.6);
    this.muzzle.position.set(0.15, -0.1, -0.7);
    camera.add(this.muzzle);
    this.lamp = new THREE.PointLight(0xbfe6c0, 0, 9, 1.8);
    scene.add(this.lamp);
    this.alarm = new THREE.PointLight(0xff1a10, 0, 14, 1.5);
    scene.add(this.alarm);
    this.under = new THREE.PointLight(0xa8c49a, 0, 3.6, 1.7);
    scene.add(this.under);
    this.flashLevel = 1; this.flashTarget = 1; this.blackout = 0; this.reduce = false;
    this.near = 99; this.nearPos = new THREE.Vector3(); this.clamp = 1;
  }

  build(plan) {
    if (this.group) {
      this.scene.remove(this.group);
      this.group.traverse((o) => { if (o.isMesh && o.userData.own) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } else if (o.isMesh && o.userData.ownGeo) o.geometry.dispose(); });
    }
    const g = (this.group = new THREE.Group());
    this.doors = []; this.fixtures = [];
    const { cells, keys } = layout(plan.path);
    const M = this.mat;
    const plane = (w, h, mat, x, y, z, rx, ry) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      m.position.set(x, y, z); m.rotation.set(rx, ry, 0, 'YXZ'); m.userData.ownGeo = true;
      g.add(m); return m;
    };
    let seed = plan.number * 97;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const done = new Set();
    for (const [cx, cz] of cells) {
      const key = cx + ',' + cz;
      if (done.has(key)) continue;
      done.add(key);
      const x = cx * CELL, z = cz * CELL;
      plane(CELL, CELL, M.carpet, x, 0, z, -Math.PI / 2, 0);
      plane(CELL, CELL, M.ceiling, x, WALL_H, z, Math.PI / 2, 0);
      const sides = [[0, -1, 0], [1, 0, -Math.PI / 2], [0, 1, Math.PI], [-1, 0, Math.PI / 2]];
      for (const [dx, dz, ry] of sides) {
        if (keys.has((cx + dx) + ',' + (cz + dz))) continue;
        const wx = x + dx * CELL / 2, wz = z + dz * CELL / 2;
        plane(CELL, WALL_H, M.wall, wx, WALL_H / 2, wz, 0, ry);
        const r = rand();
        const inx = -dx * 0.03, inz = -dz * 0.03;
        if (r < 0.42) this.addDoor(g, wx + inx, wz + inz, ry);
        else if (r < 0.62) {
          const write = rand() < 0.55;
          const tex = write ? decalTexture('blood', rand() < 0.75 ? WRITINGS[rand() * WRITINGS.length | 0] : '') : decalTexture('poster', POSTERS[rand() * POSTERS.length | 0]);
          const size = write ? 2 : 0.95;
          const d = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.9, depthWrite: false }));
          d.position.set(wx + inx, 1.65, wz + inz); d.rotation.y = ry; d.userData.own = true;
          g.add(d);
        } else if (r < 0.82) this.addFurniture(g, wx - dx * 0.55, wz - dz * 0.55, ry, rand);
      }
      if (rand() < 0.4) {
        const tube = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.04, 0.16), new THREE.MeshBasicMaterial({ color: 0x0b0e0b }));
        tube.position.set(x, WALL_H - 0.03, z); tube.userData.own = true;
        g.add(tube);
        this.fixtures.push({ mesh: tube, phase: rand() * 100 });
      }
    }
    const pts = cells.map(([a, b]) => new THREE.Vector3(a * CELL, 0, b * CELL));
    // soften the corners so the walk turns instead of snapping
    const path = new THREE.CurvePath();
    let prev = pts[0].clone();
    for (let i = 1; i < pts.length - 1; i++) {
      const a = pts[i - 1], b = pts[i], c = pts[i + 1];
      const turn = Math.abs((b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x)) > 1;
      if (!turn) continue;
      const inP = b.clone().lerp(a, 0.42), outP = b.clone().lerp(c, 0.42);
      path.add(new THREE.LineCurve3(prev, inP));
      path.add(new THREE.QuadraticBezierCurve3(inP, b.clone(), outP));
      prev = outP;
    }
    path.add(new THREE.LineCurve3(prev, pts[pts.length - 1].clone()));
    this.curve = path; this.length = path.getLength();
    this.scene.add(g);
  }

  addDoor(g, x, z, ry) {
    const M = this.mat, door = new THREE.Group();
    door.position.set(x, 0, z); door.rotation.y = ry;
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 2.2), M.void);
    hole.position.set(0, 1.1, 0.005);
    const frame = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 2.32), M.frame);
    frame.position.set(0, 1.16, 0.002);
    const pivot = new THREE.Group();
    pivot.position.set(-0.52, 0, 0.04);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.04, 2.18, 0.05), M.door);
    leaf.position.set(0.52, 1.09, 0);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), M.metal);
    knob.position.set(0.94, 1.02, 0.05);
    pivot.add(leaf, knob);
    door.add(frame, hole, pivot);
    door.traverse((o) => { if (o.isMesh) o.userData.ownGeo = true; });
    g.add(door);
    this.doors.push({ pos: new THREE.Vector3(x, 0, z), pivot, open: 0, target: 0, speed: 3 });
  }

  addFurniture(g, x, z, ry, rand) {
    const M = this.mat, f = new THREE.Group();
    f.position.set(x, 0, z); f.rotation.y = ry + (rand() - 0.5) * 0.5;
    const names = this.props ? Object.keys(this.props) : [];
    if (names.length) {
      f.add(this.props[names[rand() * names.length | 0]].clone(true));
    } else {
      const box = (w, h, d, mat, px, py, pz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(px, py, pz); m.userData.ownGeo = true; f.add(m); };
      if (rand() < 0.55) {
        box(1.5, 0.06, 0.75, M.desk, 0, 0.75, 0);
        box(0.06, 0.75, 0.7, M.desk, -0.7, 0.37, 0); box(0.06, 0.75, 0.7, M.desk, 0.7, 0.37, 0);
        box(0.55, 0.36, 0.04, M.screen, 0.1, 1.02, -0.15);
      } else {
        box(0.5, 1.35, 0.6, M.metal, 0, 0.675, 0);
        box(0.5, 0.9, 0.6, M.metal, 0.58, 0.45, 0);
      }
    }
    g.add(f);
  }

  // where the walk is at `s` metres: position on the floor, forward and right unit vectors
  frameAt(s) {
    const u = Math.max(0, Math.min(1, s / this.length));
    const pos = this.curve.getPointAt(u);
    const fwd = this.curve.getTangentAt(u).setY(0).normalize();
    return { pos, fwd, right: new THREE.Vector3(-fwd.z, 0, fwd.x) };
  }

  // swing the closest door to a point open (or slam it shut)
  door(point, open = true) {
    let best = null, bd = 1e9;
    for (const d of this.doors) { const k = d.pos.distanceTo(point); if (k < bd) { bd = k; best = d; } }
    if (best && bd < 9) { best.target = open ? 1 : 0; best.speed = open ? 7 : 1.2; return best; }
    return null;
  }

  update(dt, t) {
    for (const d of this.doors) {
      d.open += (d.target - d.open) * Math.min(1, dt * d.speed);
      d.pivot.rotation.y = -d.open * 1.75;
    }
    if (this.blackout > 0) this.blackout -= dt;
    const calm = this.reduce;
    let target = this.blackout > 0 ? (this.blackout < 0.35 && !calm ? (Math.sin(t * 40) > 0 ? 0.5 : 0) : 0) : this.flashTarget;
    if (this.blackout <= 0 && !calm && Math.sin(t * 1.7) * Math.sin(t * 6.3) > 0.82) target *= 0.55;
    this.flashLevel += (target - this.flashLevel) * Math.min(1, dt * 18);
    // a face at arm's length would burn out to white: the beam backs off as they close in, and they are lit from below
    const want = Math.min(1, Math.max(0.045, Math.pow(this.near / 4.6, 1.75)));
    this.clamp += (want - this.clamp) * Math.min(1, dt * 10);
    this.flash.intensity = 90 * this.flashLevel * this.clamp;
    if (this.near < 4 && this.blackout <= 0) {
      this.under.position.copy(this.nearPos).lerp(this.camera.position, 0.38);
      this.under.position.y = 0.45;
      this.under.intensity += (5.5 * Math.min(1, (4 - this.near) / 2) - this.under.intensity) * Math.min(1, dt * 8);
    } else this.under.intensity *= Math.exp(-dt * 8);
    this.muzzle.intensity *= Math.exp(-dt * 22);
    let lit = null, ld = 1e9;
    for (const f of this.fixtures) {
      const n = Math.sin(t * 7 + f.phase) + Math.sin(t * 13.7 + f.phase * 2) + Math.sin(t * 2.3 + f.phase * 3);
      const on = this.blackout <= 0 && (calm ? n > 0.6 : n > 1.15);
      f.mesh.material.color.setHex(on ? 0x9fc4a0 : 0x0b0e0b);
      const k = f.mesh.position.distanceTo(this.camera.position);
      if (on && k < ld) { ld = k; lit = f; }
    }
    if (lit) { this.lamp.position.copy(lit.mesh.position).y -= 0.3; this.lamp.intensity = calm ? 3 : 7; }
    else this.lamp.intensity = 0;
  }
}

export { EYE, WALL_H };
