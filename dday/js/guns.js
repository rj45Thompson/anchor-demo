// What the gunner sees of the mount (frame, barrels, belt, muzzle flash) and the rounds in the air.
import * as THREE from 'three';
import {streak, STREAK, oursPx, GUN} from './rules.js';
import {mergeGroup} from './merge.js';

const steel = new THREE.MeshStandardMaterial({color: 0x2b2d2c, roughness: 0.42, metalness: 0.85});
const frameMat = new THREE.MeshStandardMaterial({color: 0x454a2e, roughness: 0.7, metalness: 0.35});
const brass = new THREE.MeshStandardMaterial({color: 0xb58a3a, roughness: 0.35, metalness: 0.9});
// unlit: a shiny one mirrors the cabin lamp as a white glow just above the sight, which reads as a fighter and hides the real ones
const glass = new THREE.MeshBasicMaterial({color: 0xa9c4c0, transparent: true, opacity: 0.03, depthWrite: false, side: THREE.DoubleSide});

function flashTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 60);
  gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.25, 'rgba(255,185,80,.8)'); gr.addColorStop(1, 'rgba(255,110,20,0)');
  g.fillStyle = gr;
  g.beginPath();
  for (let i = 0; i < 14; i++) { const a = i * Math.PI / 7, r = i % 2 ? 22 : 62; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); }
  g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// the cooling jacket of an AN/M2: a steel sleeve drilled with rows of holes
function jacketTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 512);
  g.fillStyle = '#000';
  for (let row = 0; row < 13; row++) for (let i = 0; i < 6; i++) {
    g.beginPath(); g.ellipse((i + (row % 2) * 0.5) * 128 / 6 + 10, 46 + row * 35, 6.5, 12, 0, 0, 7); g.fill();
    if (i === 0) { g.beginPath(); g.ellipse((6 + (row % 2) * 0.5) * 128 / 6 + 10 - 128, 46 + row * 35, 6.5, 12, 0, 0, 7); g.fill(); }
  }
  return new THREE.CanvasTexture(c);
}
// only these two take the heat of a long burst
const barrelMat = new THREE.MeshStandardMaterial({color: 0x2b2d2c, roughness: 0.38, metalness: 0.9});

// the fixed iron of a gun (receiver, collars, belt) is baked into one mesh with one material, tinted per part
const ironMat = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.5, metalness: 0.78});
const parker = new THREE.MeshStandardMaterial({color: 0x4a4e4b, roughness: 0.58, metalness: 0.7});
const worn = new THREE.MeshStandardMaterial({color: 0x9a9b93, roughness: 0.3, metalness: 0.95});
const chuteMat = new THREE.MeshStandardMaterial({color: 0x5b6036, roughness: 0.55, metalness: 0.6});
// the receiver of one Browning: body, feed cover with worn edges, rivets, charging handle and the chute that brings the belt up
function receiver(s) {
  const g = new THREE.Group();
  const part = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  part(new THREE.BoxGeometry(0.072, 0.105, 0.42), parker, 0, -0.006, 0.02);
  part(new THREE.BoxGeometry(0.066, 0.022, 0.25), steel, 0, 0.057, -0.045);
  part(new THREE.BoxGeometry(0.05, 0.014, 0.14), parker, 0, 0.053, 0.155);
  for (const x of [-0.0365, 0.0365]) {
    part(new THREE.BoxGeometry(0.004, 0.004, 0.42), worn, x, 0.047, 0.02);
    for (let i = 0; i < 6; i++) { const r = part(new THREE.SphereGeometry(0.0055, 8, 6), worn, x, 0.012, -0.15 + i * 0.066); r.scale.x = 0.5; }
  }
  part(new THREE.BoxGeometry(0.058, 0.005, 0.005), worn, 0, 0.07, -0.168);
  part(new THREE.BoxGeometry(0.058, 0.005, 0.005), worn, 0, 0.07, 0.078);
  part(new THREE.CylinderGeometry(0.009, 0.009, 0.014, 12), worn, 0, 0.075, -0.01);
  const h = part(new THREE.CylinderGeometry(0.008, 0.008, 0.055, 10), worn, -s * 0.062, 0.02, -0.02); h.rotation.z = Math.PI / 2;
  // the chute, in hinged links, curving out and down
  for (let i = 0; i < 9; i++) {
    const a = i * 0.155, l = part(new THREE.BoxGeometry(0.044, 0.026, 0.125), chuteMat, s * (0.052 + Math.sin(a) * 0.23), 0.018 - (1 - Math.cos(a)) * 0.23, 0.035);
    l.rotation.z = -s * a;
  }
  return g;
}

function bar(a, b, r, mat) {
  const d = new THREE.Vector3().subVectors(b, a), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 8), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// one tongue of flame, muzzle at the bottom of the picture
function tongueTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  for (let i = 0; i < 3; i++) {
    const w = [58, 36, 17][i], h = [250, 205, 140][i];
    const gr = g.createLinearGradient(0, 256, 0, 256 - h);
    gr.addColorStop(0, ['rgba(255,150,40,.75)', 'rgba(255,215,130,.9)', 'rgba(255,255,240,1)'][i]); gr.addColorStop(0.55, ['rgba(255,100,20,.45)', 'rgba(255,170,70,.55)', 'rgba(255,235,180,.7)'][i]); gr.addColorStop(1, 'rgba(255,70,0,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(64, 256);
    g.bezierCurveTo(64 - w * 1.2, 256 - h * 0.35, 64 - w * 0.55, 256 - h * 0.7, 64, 256 - h);
    g.bezierCurveTo(64 + w * 0.55, 256 - h * 0.7, 64 + w * 1.2, 256 - h * 0.35, 64, 256);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// the mount, in the camera's own frame (looking down -z), so it turns with the turret
export function makeMount(camera, opts = {}) {
  const flashMap = flashTexture(), root = new THREE.Group();
  camera.add(root);
  // The mount's lights live in a holder that is never hidden, so the scene has the same lights in the title, in play and in a cutscene: a pipeline is built
  // for a material AND a set of lights, and a light set that changed with the mode meant every material was built again on the first frame of play.
  const holder = new THREE.Group(); holder.userData.keepVisible = true;
  if (!opts.noLights) camera.add(holder);
  const guns = [], flashes = [], tongues = [], lights = [], tongueMap = tongueTexture();
  const sleeveMat = new THREE.MeshStandardMaterial({color: 0x3a3d3b, roughness: 0.4, metalness: 0.88, alphaMap: jacketTexture(), alphaTest: 0.5, side: THREE.DoubleSide});
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(s * 0.335, -0.235, -0.5);
    const fixed = new THREE.Group();   // receiver, collars and belt: one draw item
    fixed.add(receiver(s));
    const barrel = new THREE.Group();   // fixed parts of the barrel and its jacket: baked to one mesh per material
    const jacket = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.62, 28, 1, true), sleeveMat); jacket.rotation.x = Math.PI / 2; jacket.position.z = -0.5; barrel.add(jacket);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.64, 12), barrelMat); core.rotation.x = Math.PI / 2; core.position.z = -0.5; barrel.add(core);
    for (const z of [-0.19, -0.81]) { const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.035, 20), steel); collar.rotation.x = Math.PI / 2; collar.position.z = z; fixed.add(collar); }
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.45, 10), barrelMat); tube.rotation.x = Math.PI / 2; tube.position.z = -1.02; barrel.add(tube);
    g.add(mergeGroup(barrel));
    const f = new THREE.Sprite(new THREE.SpriteMaterial({map: flashMap, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0}));
    f.position.set(0, 0, -1.33); f.scale.setScalar(0.55); g.add(f); flashes.push(f);
    // three crossed tongues of flame out of the muzzle, and the light they throw back on the guns
    const fire = new THREE.Group(); fire.position.set(0, 0, -1.25);
    const tm = new THREE.MeshBasicMaterial({map: tongueMap, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0, fog: false});
    const tg = new THREE.PlaneGeometry(0.3, 0.75); tg.translate(0, 0.36, 0); tg.rotateX(-Math.PI / 2);
    for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(tg, tm); m.rotation.z = i * Math.PI / 3; fire.add(m); }
    g.add(fire); tongues.push(fire);
    if (!opts.noLights) { const lt = new THREE.PointLight(0xffa445, 0, 3.2, 1.6); lt.position.set(s * 0.235, -0.135, -1.5); holder.add(lt); lights.push(lt); }   // where the muzzle is, in the camera's frame
    // the belt climbing into the feed
    const belt = new THREE.Group();
    for (let i = 0; i < 11; i++) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.1, 8), brass);
      c.rotation.x = Math.PI / 2; c.position.set(s * (0.055 + i * 0.019), 0.035 - i * i * 0.0028, 0.04); belt.add(c);
    }
    fixed.add(belt);
    g.add(mergeGroup(fixed, () => false, {mat: ironMat, from: new Set([parker, steel, worn, chuteMat, brass])}));
    root.add(g); guns.push(g);
  }
  // one frame per station: what the windows of that position look like
  const frames = {};
  {
    const f = new THREE.Group();   // ball: a round armour-glass port in a steel ball
    for (const [r, t, z] of [[0.66, 0.03, -0.78], [0.8, 0.07, -0.62]]) { const m = new THREE.Mesh(new THREE.TorusGeometry(r, t, 10, 64), frameMat); m.position.z = z; f.add(m); }
    const shell = new THREE.Mesh(new THREE.RingGeometry(0.82, 4, 64), frameMat); shell.position.z = -0.61; f.add(shell);
    for (const a of [0.5, Math.PI - 0.5, Math.PI + 0.75, -0.75]) f.add(bar(V(Math.cos(a) * 0.66, Math.sin(a) * 0.66, -0.78), V(Math.cos(a) * 0.84, Math.sin(a) * 0.84, -0.6), 0.02, frameMat));
    const gl = new THREE.Mesh(new THREE.CircleGeometry(0.66, 64), glass); gl.position.z = -0.79; f.add(gl);
    frames.ball = f;
  }
  {
    const f = new THREE.Group();   // top: a plexiglass dome with ribs
    for (const x of [-0.5, 0.5]) f.add(bar(V(x * 1.35, -0.5, -0.72), V(x, 0.62, -0.62), 0.013, frameMat));
    f.add(bar(V(-0.52, 0.42, -0.66), V(0.52, 0.42, -0.66), 0.012, frameMat));
    f.add(bar(V(-0.95, -0.42, -0.75), V(0.95, -0.42, -0.75), 0.028, frameMat));
    const sill = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 0.2), frameMat); sill.position.set(0, -0.69, -0.75); f.add(sill);
    frames.top = f;
  }
  {
    const f = new THREE.Group();   // tail: a narrow greenhouse
    for (const x of [-1, 1]) {
      f.add(bar(V(x * 0.56, -0.42, -0.72), V(x * 0.4, 0.46, -0.72), 0.02, frameMat));
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2, 0.06), frameMat); side.position.set(x * 1.12, 0, -0.66); side.rotation.z = x * 0.18; f.add(side);
    }
    f.add(bar(V(-0.42, 0.43, -0.72), V(0.42, 0.43, -0.72), 0.022, frameMat));
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 0.06), frameMat); roof.position.set(0, 0.72, -0.72); f.add(roof);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 0.2), frameMat); sill.position.set(0, -0.7, -0.72); f.add(sill);
    frames.tail = f;
  }
  for (const [k, f] of Object.entries(frames)) { frames[k] = mergeGroup(f); root.add(frames[k]); }
  // a little light inside, or the frames are black against the dawn
  let lamp = null;
  if (!opts.noLights) { lamp = new THREE.PointLight(0xffc890, 0.55, 3, 1.6); lamp.position.set(0, 0.15, -0.25); holder.add(lamp); }
  let kick = [0, 0], flip = 0;
  return {
    // how far out from the sight the guns sit: a half-width view brings them in
    spread(x) { guns.forEach((g, i) => { g.position.x = (i ? 1 : -1) * x; }); },
    // the cockpit lamp is part of the mount: it lights nothing while the mount is hidden (the light itself stays in the scene, so the light set never changes)
    lit(on) { if (lamp) lamp.intensity = on ? 0.55 : 0; },
    setStation(id) { for (const [k, f] of Object.entries(frames)) f.visible = k === id; },
    fired() { kick = [1, 1]; flip++; },
    update(dt, heat) {
      for (let i = 0; i < 2; i++) {
        kick[i] *= Math.exp(-26 * dt);
        guns[i].position.z = -0.5 + kick[i] * 0.045;
        const lit = kick[i] > 0.42 ? kick[i] : 0, odd = Math.sin((flip + 1) * (12.9898 + i * 4.1)) * 43758.5453, r = odd - Math.floor(odd);
        flashes[i].material.opacity = lit;
        flashes[i].material.rotation = flip * 1.7 + i;
        flashes[i].scale.setScalar(0.34 + r * 0.42);
        // no two shots alike: length, width and roll
        tongues[i].children[0].material.opacity = lit;
        tongues[i].scale.set(0.75 + r * 0.6, 0.75 + r * 0.6, 0.7 + r * 0.9);
        tongues[i].rotation.z = r * 6.28;
        if (lights[i]) lights[i].intensity = lit * (2.2 + r * 2.5);
      }
      barrelMat.emissive.setRGB(heat * heat * 2.2, heat * heat * 0.32, heat ** 4 * 0.05);
    },
  };
}

export const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
const AIR_DRIFT = typeof location !== 'undefined' && location.search.includes('curvedtracers') ? 42 : 0;   // ?curvedtracers: the rounds curve back with the bomber's speed (off until RJ has judged the look)

// rounds in the air, in the bomber's frame. A tracer is drawn the way the eye sees one: a white-hot core inside a gold
// burn (gold is ours, red is theirs), stretched along its flight, with a bright head. It widens a little with distance so it can be followed all the way out.
// more than 1000 instances on purpose: at or under that, three r175 puts instance matrices in a uniform buffer and they stop updating
export function makeRounds(scene, max = 1024) {
  const layer = (radius, length, color, opacity, blending) => {
    const geo = new THREE.CylinderGeometry(radius, radius * 0.15, length, 7, 1);
    geo.rotateX(-Math.PI / 2); geo.translate(0, 0, length / 2);
    const mesh = new THREE.InstancedMesh(Object.assign(new THREE.InstancedBufferGeometry().copy(geo), {instanceCount: 1}), new THREE.MeshBasicMaterial({color, opacity, transparent: true, blending, depthWrite: false, fog: false}), max);
    mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(mesh);
    // every instance is drawn always, the idle ones at zero size
    for (let i = 0; i < max; i++) mesh.setMatrixAt(i, HIDDEN);
    return mesh;
  };
  const layers = [
    layer(0.2, 46, new THREE.Color(2.4, 1.25, 0.12), 0.3, THREE.AdditiveBlending),
    layer(0.085, 40, new THREE.Color(5, 2.9, 0.35), 0.95, THREE.AdditiveBlending),
    layer(0.035, 24, new THREE.Color(9, 7.4, 3.6), 1, THREE.AdditiveBlending),
  ];
  const LONG = 46;   // the longest of the three
  const live = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), tail = new THREE.Vector3(), fwd = new THREE.Vector3(0, 0, -1);
  return {
    live,
    view: null,   // {eye, look, f}: who is looking, and how many pixels a radian is
    spawn(origin, dir, tracer, owner = 0) {
      if (live.length >= max) live.shift();
      live.push({p: origin.clone(), prev: origin.clone(), d: dir.clone(), v: dir.clone().multiplyScalar(GUN.speed), life: 1.6, age: 0, tracer, owner, burn: 520 + Math.random() * 330});
    },
    update(dt, hit) {
      let n = 0;
      const before = this.drawn || 0;
      for (let i = live.length - 1; i >= 0; i--) {
        const b = live[i];
        // drag takes the speed off and gravity bends it down: a long burst droops
        b.prev.copy(b.p);
        // the rounds fly through air that the bomber is moving through: in the bomber's frame the air streams back at AIR_DRIFT, and drag pulls each round toward
        // that stream, so a burst curves back toward the tail as well as drooping, as real tracer film from a moving aircraft does (the true figure is 70 m/s; 42 keeps it fair)
        b.v.z = AIR_DRIFT + (b.v.z - AIR_DRIFT) * Math.exp(-0.42 * dt); b.v.x *= Math.exp(-0.42 * dt); b.v.y *= Math.exp(-0.42 * dt); b.v.y -= 9.81 * dt;
        b.p.addScaledVector(b.v, dt); b.d.copy(b.v).normalize(); b.life -= dt; b.age += dt;
        if (b.life <= 0 || (hit && hit(b))) { live.splice(i, 1); continue; }
      }
      for (const b of live) {
        if (!b.tracer) continue;
        // thin lines that burn out with range, so a long burst does not pile up into a ball in the middle of the sight
        // the compound lights a little way out of the barrel, burns, gutters and goes out, each round at its own range
        const flown = b.age * GUN.speed, left = (b.burn - flown) / 140;
        if (flown < 22 || left <= 0) continue;
        const gutter = left < 1 ? left * (0.65 + 0.35 * Math.sin(flown * 0.23 + b.burn)) : 1;
        const full = 1 + Math.min(0.8, flown / 300), wide = full * gutter;
        q.setFromUnitVectors(fwd, b.d);
        // the streak (46 m long at full size) trails behind the bullet and ends twelve metres in front of the gun: when it reached back past the gunner's eye it was a red wedge over half the glass
        s.set(wide, wide, Math.min(1, (flown - 12) / LONG));
        if (this.view) { const k = streak(b.p, b.d, LONG * s.z, 0, 0.4 * full, this.view, oursPx(flown)); if (!k) continue; s.x *= k; s.y *= k; }
        m.compose(tail.copy(b.p), q, s);
        for (const l of layers) l.setMatrixAt(n, m);
        n++;
        // a fresh one still reaches back to the barrel it came from: a second piece over the last twelve metres (from half a metre behind the point it left: that is where the barrel is seen to end), tapered the way the eye sees it, so it is a line of the same few pixels there and never a wedge
        if (this.view?.look && !b.owner && flown < 12 + LONG && n < max) {
          const {eye, f} = this.view, real = flown * 0.985, end = tail.copy(b.p).addScaledVector(b.d, -0.5 - real).distanceTo(eye), far = tail.addScaledVector(b.d, 12.5).distanceTo(eye);
          const w = Math.min(STREAK.ours * far, STREAK.px * end / 0.15) / f / 0.4;
          m.compose(tail, q, s.set(w, w, 12.5 / LONG)); for (const l of layers) l.setMatrixAt(n, m); n++;
        }
      }
      for (const l of layers) {
        for (let i = n; i < before; i++) l.setMatrixAt(i, HIDDEN);
        l.geometry.instanceCount = Math.min(max, n + 1);   // draw only what is in the air. Never by mesh.count: three sizes the batch by it when it is first built, and with one round in it then, only the newest round was ever seen (tests/rounds.mjs)
        l.instanceMatrix.needsUpdate = true;
      }
      this.drawn = n;
    },
  };
}
