// The place, in three.js: one level at a time, built from the level's `path`, lit by a flashlight and very little else.
import * as THREE from 'three';
import { Interior } from './interior.js';
import { Water } from './wet.js';
import { Zones, THEMES, themeOf } from './zones.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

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
    g.fillStyle = '#5d5e57'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = 40 + Math.random() * 70 | 0; g.fillStyle = `rgba(${v},${v},${v - 8},.35)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    grime(g, w, h, 300, 'rgba(12,10,4,A)', 0.22);
    for (let i = 0; i < 14; i++) {
      const x = Math.random() * w, l = 120 + Math.random() * 380;
      const gr = g.createLinearGradient(0, 0, 0, l);
      const blood = Math.random() < 0.3;
      gr.addColorStop(0, blood ? 'rgba(58,2,3,.7)' : 'rgba(20,14,4,.6)'); gr.addColorStop(1, 'rgba(20,14,4,0)');
      g.fillStyle = gr; g.fillRect(x, 0, 5 + Math.random() * 34, l);
    }
    g.strokeStyle = 'rgba(8,8,6,.7)';
    for (let i = 0; i < 7; i++) {
      g.lineWidth = 0.8 + Math.random() * 2; g.beginPath();
      let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += (Math.random() - 0.5) * 120; y += Math.random() * 90; g.lineTo(x, y); }
      g.stroke();
    }
    g.fillStyle = '#14130f'; g.fillRect(0, h - 34, w, 34);
  });
  const floor = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#3b3c38'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#0e0e0c'; g.lineWidth = 4;
    for (let k = 0; k <= 512; k += 128) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, h); g.moveTo(0, k); g.lineTo(w, k); g.stroke(); }
    grime(g, w, h, 240, 'rgba(4,3,2,A)', 0.42);
    grime(g, w, h, 30, 'rgba(70,2,3,A)', 0.5);
  });
  const ceiling = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#33342f'; g.fillRect(0, 0, w, h);
    grime(g, w, h, 160, 'rgba(0,0,0,A)', 0.45);
    grime(g, w, h, 20, 'rgba(70,45,8,A)', 0.4);
  });
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, ...o });
  return {
    wall: std({ map: wall }), carpet: std({ map: floor, roughness: 0.5, metalness: 0.08 }), ceiling: std({ map: ceiling }),
    door: std({ color: 0x2b2620, roughness: 0.6, metalness: 0.45 }), frame: std({ color: 0x121110 }),
    void: new THREE.MeshBasicMaterial({ color: 0x000000 }),
    metal: std({ color: 0x555a5e, roughness: 0.55, metalness: 0.6 }),
  };
}

function writingTexture(text) {
  return canvasTexture(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(105,3,6,.92)';
    g.font = '700 96px "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive'; g.textAlign = 'center';
    g.save(); g.translate(w / 2, h / 2); g.rotate((Math.random() - 0.5) * 0.2);
    const lines = text.split('\n');
    lines.forEach((l, i) => g.fillText(l, 0, (i - (lines.length - 1) / 2) * 116, w - 20));
    g.restore();
    for (let i = 0; i < 18; i++) g.fillRect(50 + Math.random() * 410, 240 + Math.random() * 110, 3 + Math.random() * 6, 50 + Math.random() * 190);
  });
}

const WRITINGS = ["DON'T\nMOVE", 'IT HEARS\nYOU', 'STAY\nQUIET', 'DO NOT\nWAKE IT', 'HELP ME', "IT'S STILL\nHERE", 'DO NOT\nSCREAM'];

// Turn a path string into cells and the set of cell keys that are corridor. rooms: cells of the walk that open out sideways; what they add
// (`more`) is floor, wall and ceiling like any other cell, but the walk never goes there.
function layout(path, rooms = []) {
  const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];   // north, east, south, west as x,z
  let d = 0, x = 0, z = 0;
  const cells = [[0, 0]];
  for (const c of path) {
    if (c === 'L') d = (d + 3) % 4;
    if (c === 'R') d = (d + 1) % 4;
    x += dirs[d][0]; z += dirs[d][1];
    cells.push([x, z]);
  }
  const keys = new Set(cells.map(([a, b]) => a + ',' + b)), more = [], inRoom = new Map();
  rooms.forEach((r, n) => {
    for (const i of r.cells) {
      const [ax, az] = cells[i], [bx, bz] = cells[i + 1] || cells[i - 1], k = cells[i + 1] ? 1 : -1, fx = (bx - ax) * k, fz = (bz - az) * k;
      inRoom.set(ax + ',' + az, n);
      for (const s of r.side === 'both' ? [-1, 1] : r.side === 'left' ? [-1] : [1]) {
        const cx = ax - fz * s, cz = az + fx * s, key = cx + ',' + cz;
        inRoom.set(key, n);
        if (!keys.has(key)) { keys.add(key); more.push([cx, cz, i]); }
      }
    }
  });
  return { cells, keys, more, inRoom };
}

export class World {
  constructor(scene, camera, max, touch) {
    this.scene = scene; this.camera = camera; this.max = max;
    this.interior = new Interior(scene, max);
    this.mat = materials();
    this.water = new Water(scene, max, this.interior.time);
    this.zones = new Zones(scene, max, this.interior.time);
    this.hemi = scene.children.find((o) => o.isHemisphereLight);
    this.theme = THEMES.flesh; this.cellTheme = new Map();
    this.group = null;
    this.doors = [];
    this.fixtures = []; this.solids = [];
    this.curve = null; this.length = 1;

    scene.background = new THREE.Color(0x000000);
    scene.fog = new THREE.FogExp2(0x000000, 0.105);
    scene.add(new THREE.HemisphereLight(0x39424f, 0x0a0806, 0.22));
    this.flash = new THREE.SpotLight(0xfff0cf, 90, 24, 0.6, 1, 1.25);
    this.flash.position.set(0.18, -0.16, 0.1);
    this.flash.target.position.set(0, -0.05, -4);
    if (max) {
      // held low and out to the side, not at the eye: from the eye every shadow hides behind the thing that throws it.
      // from here a creature's shadow climbs the wall and the ceiling beside it, bigger than it is
      this.flash.position.set(0.52, -0.86, 0.05);
      this.flash.castShadow = true;
      this.flash.shadow.mapSize.setScalar(touch ? 1024 : 2048);
      this.flash.shadow.camera.near = 0.2; this.flash.shadow.camera.far = 16;
      this.flash.shadow.bias = -0.0004; this.flash.shadow.normalBias = 0.03;
      // never fully black: a hard shadow of a rib on the far wall reads as a shape cut out of paper
      this.flash.shadow.intensity = 0.82;
    } else {
      this.flash.position.set(0.52, -0.86, 0.05); this.flash.castShadow = true; this.flash.shadow.mapSize.setScalar(512);
      this.flash.shadow.camera.near = 0.2; this.flash.shadow.camera.far = 12; this.flash.shadow.bias = -0.0008; this.flash.shadow.normalBias = 0.05; this.flash.shadow.intensity = 0.82;
    }
    camera.add(this.flash, this.flash.target);
    // what a real torch throws outside its beam, so the light dies into the dark instead of ending at a disc
    this.spill = new THREE.SpotLight(0xe9d9b8, 4.5, 13, 1.25, 1, 2);
    this.spill.position.copy(this.flash.position);
    this.spill.target = this.flash.target;
    camera.add(this.spill);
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
    this.tint = new THREE.Color();
  }

  build(plan) {
    if (this.group) {
      this.scene.remove(this.group);
      this.group.traverse((o) => { if (o.isMesh && o.userData.own) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } else if (o.isMesh && o.userData.ownGeo) o.geometry.dispose(); });
    }
    const g = (this.group = new THREE.Group());
    this.doors = []; this.fixtures = []; this.solids = []; this.obstacles = [];
    const { cells, keys, more, inRoom } = layout(plan.path, plan.rooms);
    this.keys = keys;
    this.cellTheme = new Map();
    cells.forEach((c, i) => { const k = c[0] + ',' + c[1]; if (!this.cellTheme.has(k)) this.cellTheme.set(k, themeOf(plan, i)); c[2] = this.cellTheme.get(k); });
    for (const c of more) { c[2] = cells[c[2]][2]; this.cellTheme.set(c[0] + ',' + c[1], c[2]); }
    const all = cells.concat(more), sameRoom = (a, b) => inRoom.has(a[0] + ',' + a[1]) && inRoom.get(a[0] + ',' + a[1]) === inRoom.get(b[0] + ',' + b[1]);
    this.arches = [];
    for (let i = 1; i < cells.length; i++) {
      const [ax, az, at] = cells[i - 1], [bx, bz, bt] = cells[i];
      if ((!THEMES[at].kit && !THEMES[bt].kit && at === bt) || sameRoom(cells[i - 1], cells[i])) continue;
      this.arches.push({ x: (ax + bx) / 2 * CELL, z: (az + bz) / 2 * CELL, along: ax === bx ? 'z' : 'x' });
    }
    const M = this.mat;
    const plane = (w, h, mat, x, y, z, rx, ry) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      m.position.set(x, y, z); m.rotation.set(rx, ry, 0, 'YXZ'); m.userData.ownGeo = true;
      g.add(m); m.updateMatrixWorld(true); this.solids.push(m); return m;
    };
    let seed = plan.number * 97 + 13;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const done = new Set();
    const kit = !!this.interior.kit || Object.keys(this.zones.surf).length > 0, walls = [];
    for (const [cx, cz] of all) {
      const key = cx + ',' + cz;
      if (done.has(key)) continue;
      done.add(key);
      const x = cx * CELL, z = cz * CELL;
      // with the kit, these planes are unseen: they are what thrown blood lands on
      const f = plane(CELL, CELL, M.carpet, x, kit ? 0.02 : 0, z, -Math.PI / 2, 0);
      const c = plane(CELL, CELL, M.ceiling, x, WALL_H - (kit ? 0.14 : 0), z, Math.PI / 2, 0);
      f.visible = c.visible = !kit;
      const sides = [[0, -1, 0], [1, 0, -Math.PI / 2], [0, 1, Math.PI], [-1, 0, Math.PI / 2]];
      for (const [dx, dz, ry] of sides) {
        if (keys.has((cx + dx) + ',' + (cz + dz))) continue;
        const wx = x + dx * CELL / 2, wz = z + dz * CELL / 2;
        const inset = kit ? 0.43 : 0;
        plane(CELL, WALL_H, M.wall, wx - dx * inset, WALL_H / 2, wz - dz * inset, 0, ry).visible = !kit;
        // walls stand 0.43 m in front of their cell's edge: where one ends at an outward corner it runs that much further, to meet the next (it was a black slit)
        const lx = Math.cos(ry), lz = -Math.sin(ry), open = (s) => { const tx = Math.round(lx * s), tz = Math.round(lz * s); return keys.has((cx + tx) + ',' + (cz + tz)) && keys.has((cx + tx + dx) + ',' + (cz + tz + dz)) ? 0.44 : 0; };
        walls.push({ x: wx, z: wz, ry, theme: this.cellTheme.get(key), left: open(-1), right: open(1) });
        const r = rand();
        const off = kit ? 0.46 : 0.03, inx = -dx * off, inz = -dz * off;
        if (r < 0.42) { if (!kit) this.addDoor(g, wx + inx, wz + inz, ry); }
        else if (r < 0.62) {
          const tex = writingTexture(WRITINGS[rand() * WRITINGS.length | 0]);
          // with the kit there is no flat wall to write on, and writing hung in the air in front of ribs is a cutout
          if (kit) { tex.dispose(); continue; }
          const d = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.25, depthWrite: false }));
          d.position.set(wx + inx, 1.65, wz + inz); d.rotation.y = ry; d.userData.own = true;
          g.add(d);
        }
      }
      if (rand() < 0.4 && !kit) {
        const tube = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.04, 0.16), new THREE.MeshBasicMaterial({ color: 0x0b0e0b }));
        tube.position.set(x, WALL_H - 0.03, z); tube.userData.own = true;
        g.add(tube);
        this.fixtures.push({ mesh: tube, phase: rand() * 100 });
      }
    }
    this.interior.build(walls, all, (t) => !!THEMES[t].kit, kit ? this.zones.surfaces(walls, all) : [], cells.length, sameRoom);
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
    if (kit && this.doorModel) this.boneDoors(g, walls, plan);
    this.rooms = [];
    this.cells = cells; this.zones.props = [];
    if (kit) this.zones.stories(g, plan, this);
    if (kit) this.zones.furnish(g, plan, walls.filter((w) => !inRoom.has(Math.round((w.x + Math.sin(w.ry) * 2) / CELL) + ',' + Math.round((w.z + Math.cos(w.ry) * 2) / CELL))), cells.filter((c) => !inRoom.has(c[0] + ',' + c[1])), this, rand);
    this.scene.add(g);
    this.interior.bake?.fresh?.(g);
  }

  // the Tripo bone door, in the wall wherever something is going to come out of one
  boneDoors(g, walls, plan) {
    const wanted = [];
    for (const b of plan.beats) {
      if (b.scare === 'door' || b.scare === 'fakeout') wanted.push([b.at + 3.4, b.at % 2 ? -1 : 1]);
      for (const m of b.fight || []) if (m.from === 'door-l' || m.from === 'door-r') wanted.push([b.at + 3.1, m.from === 'door-l' ? -1 : 1]);
    }
    for (const [s, side] of wanted) {
      const f = this.frameAt(s), p = f.pos.clone().addScaledVector(f.right, side * 2);
      let best = null, bd = 2.3, at = null;
      for (const w of walls) {
        const nx = Math.sin(w.ry), nz = Math.cos(w.ry);
        if ((f.pos.x - w.x) * nx + (f.pos.z - w.z) * nz <= 0) continue;
        const along = Math.max(-1.05, Math.min(1.05, (p.x - w.x) * nz - (p.z - w.z) * nx));
        const q = new THREE.Vector3(w.x + nz * along, 0, w.z - nx * along), d = q.distanceTo(p);
        if (d < bd) { bd = d; best = w; at = q; }
      }
      if (!best || this.doors.some((d) => d.pos.distanceTo(at) < 2)) continue;
      const door = new THREE.Group();
      door.position.set(at.x + Math.sin(best.ry) * 0.52, 0, at.z + Math.cos(best.ry) * 0.52);
      door.rotation.y = best.ry;
      const body = this.doorModel.clone();
      const hole = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.15), this.mat.void);
      hole.position.set(0, 1.08, -0.1); hole.userData.ownGeo = true;
      door.add(hole, body);
      g.add(door);
      this.doors.push({ pos: door.position.clone(), pivot: body, bone: true, open: 0, target: 0, speed: 3 });
      // the frame stands proud of the wall: keep bodies off it
      for (const k of [-0.6, 0, 0.6]) this.obstacles.push({ x: door.position.x + Math.cos(best.ry) * k, z: door.position.z - Math.sin(best.ry) * k, r: 0.3 });
    }
  }

  async loadDoor() {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    try {
      const gltf = await loader.loadAsync('models/bone-door.glb');
      const inner = gltf.scene, box = new THREE.Box3().setFromObject(inner, true), s = 2.5 / (box.max.y - box.min.y);
      inner.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = o.receiveShadow = this.max;
        o.material.roughness = 0.38; o.material.roughnessMap = null; o.material.metalness = 0.06; o.material.metalnessMap = null;
      });
      // the file faces +X; in the wall it faces +Z
      inner.scale.setScalar(s); inner.rotation.y = -Math.PI / 2;
      await this.interior.bake?.(inner);
      this.doorModel = new THREE.Group();
      this.doorModel.add(inner);
    } catch (e) { console.warn('no bone door', e); }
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

  // How far (dx, dz) a ball of radius r at (x, z) has to move to be inside the corridor: clear of the walls, the rib
  // archways and anything standing on the floor. Bodies, ragdolls and loose limbs are all held in with this.
  push(x, z, r, out) {
    let nx = x, nz = z;
    const inset = 0.46 + r, has = (i, j) => this.keys.has(i + ',' + j);
    let cx = Math.round(x / CELL), cz = Math.round(z / CELL);
    if (!has(cx, cz)) {
      let bd = 1e9, bx = x, bz = z;
      for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) {
        if (!has(i, j)) continue;
        const qx = Math.max(i * CELL - 2 + inset, Math.min(i * CELL + 2 - inset, x)), qz = Math.max(j * CELL - 2 + inset, Math.min(j * CELL + 2 - inset, z));
        const d = (qx - x) ** 2 + (qz - z) ** 2;
        if (d < bd) { bd = d; bx = qx; bz = qz; }
      }
      nx = bx; nz = bz;
      cx = Math.round(nx / CELL); cz = Math.round(nz / CELL);
    }
    const x0 = cx * CELL, z0 = cz * CELL;
    if (!has(cx - 1, cz)) nx = Math.max(nx, x0 - 2 + inset);
    if (!has(cx + 1, cz)) nx = Math.min(nx, x0 + 2 - inset);
    if (!has(cx, cz - 1)) nz = Math.max(nz, z0 - 2 + inset);
    if (!has(cx, cz + 1)) nz = Math.min(nz, z0 + 2 - inset);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      if (has(cx + sx, cz + sz) || !has(cx + sx, cz) || !has(cx, cz + sz)) continue;
      const ix = 2 - sx * (nx - x0), iz = 2 - sz * (nz - z0);
      if (ix < inset && iz < inset) { if (inset - ix < inset - iz) nx = x0 + sx * (2 - inset); else nz = z0 + sz * (2 - inset); }
    }
    if (this.interior.kit) for (const a of this.arches) {
      const al = a.along === 'z' ? nz - a.z : nx - a.x, lat = a.along === 'z' ? nx - a.x : nz - a.z;
      if (Math.abs(al) > 0.42 + r || Math.abs(lat) > 2.2) continue;
      const lim = Math.max(0.05, 1.3 - r), c = Math.max(-lim, Math.min(lim, lat));
      if (a.along === 'z') nx = a.x + c; else nz = a.z + c;
    }
    for (const o of this.obstacles) {
      const dx = nx - o.x, dz = nz - o.z, d = Math.hypot(dx, dz), m = o.r + r;
      if (d < m) { const k = m / (d || 1e-6); nx = o.x + (d ? dx * k : m); nz = o.z + dz * k; }
    }
    out.x = nx - x; out.z = nz - z;
    return out;
  }

  // where the walk is at `s` metres: position on the floor, forward and right unit vectors
  frameAt(s) {
    const u = Math.max(0, Math.min(1, s / this.length));
    const pos = this.curve.getPointAt(u);
    const fwd = this.curve.getTangentAt(u).setY(0).normalize();
    return { pos, fwd, right: new THREE.Vector3(-fwd.z, 0, fwd.x) };
  }

  // the middle of a room's stretch of the walk, and which way the walk goes through it
  roomMiddle(r) {
    const a = this.cells[r.cells[0]], b = this.cells[r.cells[r.cells.length - 1]], n = this.cells[r.cells[0] + 1];
    const fwd = new THREE.Vector3(n[0] - a[0], 0, n[1] - a[1]);
    return { x: (a[0] + b[0]) / 2 * CELL, z: (a[1] + b[1]) / 2 * CELL, fwd, right: new THREE.Vector3(-fwd.z, 0, fwd.x) };
  }

  // swing the closest door to a point open (or slam it shut)
  door(point, open = true) {
    let best = null, bd = 1e9;
    for (const d of this.doors) { const k = d.pos.distanceTo(point); if (k < bd) { bd = k; best = d; } }
    if (best && bd < 9) { best.target = open ? 1 : 0; best.speed = open ? 7 : 1.2; return best; }
    return null;
  }

  update(dt, t) {
    this.interior.update(t, this.camera);
    this.zones.update(this.camera);
    // the air and the light belong to the place you are standing in
    const here = THEMES[this.cellTheme.get(Math.round(this.camera.position.x / CELL) + ',' + Math.round(this.camera.position.z / CELL))] || this.theme;
    this.theme = here;
    const mix = Math.min(1, dt * 2.5);
    this.scene.fog.color.lerp(this.tint.setHex(this.dark ? 0x000000 : here.fog), mix);
    this.scene.background.copy(this.scene.fog.color);
    this.scene.fog.density += (here.density * 1.55 - this.scene.fog.density) * mix;   // heavy fog: the far end of the corridor is gone from about 7 m
    this.flash.color.lerp(this.tint.setHex(here.light), mix);
    this.spill.color.copy(this.flash.color);
    if (this.hemi) { this.hemi.color.lerp(this.tint.setHex(here.air), mix); this.hemi.intensity += ((this.dark ? 0.012 : 0.22) - this.hemi.intensity) * mix; }
    for (const d of this.doors) {
      d.open += (d.target - d.open) * Math.min(1, dt * d.speed);
      // a bone door is already ajar: when something is behind it, it shudders
      if (d.bone) d.pivot.rotation.z = Math.sin(t * 37) * 0.035 * d.open * Math.max(0, 1 - d.open);
      else d.pivot.rotation.y = -d.open * 1.75;
    }
    if (this.blackout > 0) this.blackout -= dt;
    const calm = this.reduce;
    let target = this.blackout > 0 ? (this.blackout < 0.35 && !calm ? (Math.sin(t * 40) > 0 ? 0.5 : 0) : 0) : this.flashTarget;
    if (this.blackout <= 0 && !calm && Math.sin(t * 1.7) * Math.sin(t * 6.3) > 0.82) target *= 0.55;
    this.flashLevel += (target - this.flashLevel) * Math.min(1, dt * 18);
    // a face at arm's length would burn out to white: the beam backs off as they close in, and they are lit from below
    const want = Math.min(1, Math.max(0.045, Math.pow(this.near / 4.6, 1.75)));
    this.clamp += (want - this.clamp) * Math.min(1, dt * 10);
    this.flash.intensity = (this.interior.kit ? 92 : 74) * this.flashLevel * this.clamp;
    this.water.update(dt, t, this.camera, !!this.interior.kit, this.flashLevel * Math.max(0.25, this.clamp));
    this.spill.intensity = (this.dark ? 0.15 : 4.5) * this.flashLevel * Math.max(0.2, this.clamp);
    if (this.dark) { this.flash.intensity = 68 * (this.torchRest ?? 1) * this.flashLevel * Math.max(0.35, this.clamp); this.under.intensity *= 0.1; this.scene.fog.density += (0.19 - this.scene.fog.density) * mix * 2; }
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
    // a room has a light of its own: the lamp over its story, buzzing
    let room = null, rd = 14;
    for (const r of this.rooms || []) { const k = r.at.distanceTo(this.camera.position); if (k < rd) { rd = k; room = r; } }
    this.lamp.distance = room ? 13 : 9;
    if (room) {
      const n = Math.sin(t * 7 + room.at.x) + Math.sin(t * 13.7) + Math.sin(t * 2.3), on = this.blackout > 0 || this.dark ? 0 : calm || n < 1.9 ? 1 : 0.35;
      this.lamp.color.setHex(room.color); this.lamp.position.copy(room.at); this.lamp.intensity = room.power * on * Math.min(1, (14 - rd) / 4);
    } else if (lit) { this.lamp.position.copy(lit.mesh.position).y -= 0.3; this.lamp.intensity = calm ? 3 : 7; }
    else this.lamp.intensity = 0;
  }
}

export { EYE, WALL_H };
