// The rock show around the stage: a night sky, lasers off the truss, fog along the front, fire jets and fireworks.
// Everything is drawn in code (no image or effect files). showcues.js decides what happens from the music; this only
// draws it. Nothing here comes near the fretboard: the lasers go up and out, the jets stand outside the decks' edge.
import * as THREE from "three/webgpu";
import { createCues, stepCues } from "./showcues.js";

const rand = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const canvas = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
const texture = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

function skyTexture() {
  const c = canvas(2048, 1024), g = c.getContext("2d");
  const sky = g.createLinearGradient(0, 0, 0, 1024);
  for (const [at, col] of [[0, "#010208"], [0.36, "#03040f"], [0.445, "#0a0820"], [0.482, "#1d0c38"], [0.497, "#3d1450"], [0.512, "#15091f"], [0.6, "#070a1c"], [1, "#070a1c"]]) sky.addColorStop(at, col);
  g.fillStyle = sky; g.fillRect(0, 0, 2048, 1024);
  for (let i = 0; i < 26; i++) {                       // soft nebula clouds
    const x = rand(i) * 2048, y = 190 + rand(i + 40) * 250, r = 120 + rand(i + 80) * 260;
    const n = g.createRadialGradient(x, y, 0, x, y, r), hue = 250 + rand(i + 120) * 80;
    n.addColorStop(0, `hsla(${hue},85%,40%,0.055)`); n.addColorStop(1, `hsla(${hue},85%,55%,0)`);
    g.fillStyle = n; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 1500; i++) {                     // stars, thinning toward the horizon
    const y = rand(i + 500) ** 1.5 * 470, s = 0.45 + rand(i + 900) ** 3 * 1.2;
    g.fillStyle = `rgba(${200 + rand(i + 3) * 55 | 0},${210 + rand(i + 4) * 45 | 0},255,${0.35 + rand(i + 5) * 0.65})`;
    g.beginPath(); g.arc(rand(i + 700) * 2048, y, s, 0, 7); g.fill();
  }
  const mx = 0.705 * 2048, my = 392;                   // a moon, up and left of the stage
  const halo = g.createRadialGradient(mx, my, 0, mx, my, 190);
  halo.addColorStop(0, "rgba(220,210,255,.22)"); halo.addColorStop(1, "rgba(220,210,255,0)");
  g.fillStyle = halo; g.fillRect(mx - 190, my - 190, 380, 380);
  g.fillStyle = "#f3efff"; g.beginPath(); g.arc(mx, my, 17, 0, 7); g.fill();
  g.fillStyle = "rgba(150,140,200,.35)";
  for (const [dx, dy, r] of [[-5, -3, 4.5], [6, 4, 3.5], [1, 8, 2.5]]) { g.beginPath(); g.arc(mx + dx, my + dy, r, 0, 7); g.fill(); }
  const t = texture(c);
  if (typeof Image === "function") {                   // the festival field round the horizon (art/SOURCES.txt), feathered into the night
    const img = new Image();
    img.onload = () => {
      const w = 1024, h = 512, band = canvas(w, h), b = band.getContext("2d");
      b.drawImage(img, 0, 0, w, h);
      b.globalCompositeOperation = "destination-in";
      const fade = b.createLinearGradient(0, 0, 0, h);
      for (const [at, a] of [[0, 0], [0.3, 1], [0.78, 1], [1, 0]]) fade.addColorStop(at, `rgba(0,0,0,${a})`);
      b.fillStyle = fade; b.fillRect(0, 0, w, h);
      g.globalCompositeOperation = "lighten";
      for (let x = 0; x < 2048; x += w) g.drawImage(band, x, 290);
      t.needsUpdate = true;
    };
    img.src = new URL("../art/venue-sky-and-ground.webp", import.meta.url).href;
  }
  return t;
}
function beamTexture() {      // bright at the root, gone at the tip, soft across
  const c = canvas(32, 256), g = c.getContext("2d");
  for (let x = 0; x < 32; x++) {
    const across = Math.sin((x + 0.5) / 32 * Math.PI) ** 3;
    const a = g.createLinearGradient(0, 256, 0, 0);
    a.addColorStop(0, `rgba(255,255,255,${across})`); a.addColorStop(0.55, `rgba(255,255,255,${0.45 * across})`); a.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = a; g.fillRect(x, 0, 1, 256);
  }
  return texture(c);
}
function puffTexture() {
  const c = canvas(256, 256), g = c.getContext("2d");
  for (let i = 0; i < 14; i++) {
    const x = 70 + rand(i) * 116, y = 90 + rand(i + 9) * 80, r = 40 + rand(i + 19) * 60;
    const n = g.createRadialGradient(x, y, 0, x, y, r);
    n.addColorStop(0, "rgba(255,255,255,.22)"); n.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = n; g.fillRect(0, 0, 256, 256);
  }
  return texture(c);
}
function flameTexture() {
  const c = canvas(128, 512), g = c.getContext("2d");
  for (let i = 0; i < 46; i++) {
    const up = i / 46, x = 64 + (rand(i) - 0.5) * 60 * (0.4 + up), y = 490 - up * 450, r = (46 - 30 * up) * (0.7 + rand(i + 5) * 0.5);
    const n = g.createRadialGradient(x, y, 0, x, y, r);
    n.addColorStop(0, `hsla(${52 - 42 * up},100%,${78 - 40 * up}%,${0.5 * (1 - up * 0.8)})`); n.addColorStop(1, "hsla(15,100%,45%,0)");
    g.fillStyle = n; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return texture(c);
}

const COLORS = [[1.0, 0.25, 0.85], [0.25, 0.8, 1.0], [0.35, 1.0, 0.45], [1.0, 0.8, 0.25]];
const LASERS = 16, PUFFS = 14, SPARKS = 420;
const JETS = [[-3.6, -19], [3.6, -19], [-7.6, -24], [7.6, -24], [-12.2, -30], [12.2, -30]];

export function createShow() {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(225, 48, 24),
    new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  const fx = new THREE.Group();
  const glow = (map, extra = {}) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide, ...extra });
  const inst = (geo, material, n) => {
    const mesh = new THREE.InstancedMesh(geo, material, n);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    const none = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < n; i++) { mesh.setMatrixAt(i, none); mesh.setColorAt(i, new THREE.Color(0, 0, 0)); }
    fx.add(mesh);
    return mesh;
  };
  const lasers = inst(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), glow(beamTexture()), LASERS);
  const fog = inst(new THREE.PlaneGeometry(1, 1), glow(puffTexture()), PUFFS);
  const fire = inst(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), glow(flameTexture()), JETS.length * 2);
  const sparks = inst(new THREE.OctahedronGeometry(1, 0), glow(null), SPARKS);

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
  const put = (mesh, i, x, y, z, sx, sy, sz, rx, ry, rz, r, g, b) => {
    mesh.setMatrixAt(i, m.compose(p.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), s.set(sx, sy, sz)));
    mesh.setColorAt(i, col.setRGB(r, g, b));
  };
  const cues = createCues();
  const calm = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let fireAt = -10, shells = [], seed = 1, last = { laser: 0, fog: 0, fires: 0, volleys: 0 };

  function launch(t, n) {
    for (let k = 0; k < n; k++) {
      seed++;
      shells.push({ at: t + k * 0.28, x: (rand(seed) < 0.5 ? -1 : 1) * (14 + rand(seed + 3) * 44), y: 25 + rand(seed + 1) * 15, z: -95 - rand(seed + 2) * 25, c: COLORS[seed % COLORS.length], seed });
    }
    shells = shells.slice(-6);
  }

  return {
    sky, fx,
    // One frame: t song (or page) time, sound {bass, high} or null, play state for hype and star power.
    update(t, { bpm, sound, hype, star, playing }) {
      const beat = 60 / (bpm || 120);
      const fake = 0.35 + 0.35 * Math.exp(-((((t % beat) + beat) % beat) / beat) * 5);
      const out = stepCues(cues, { t, bpm, hype, star, playing, bass: sound ? sound.bass : fake, high: sound ? sound.high : 0.3 });
      if (out.fire && !calm) { fireAt = t; last.fires++; }
      if (out.works && !calm) { launch(t, star ? 3 : 2); last.volleys++; }
      last.laser = out.laser; last.fog = out.fog;
      const bar = Math.floor(t / (beat * 4));
      for (let i = 0; i < LASERS; i++) {
        const side = i < LASERS / 2 ? -1 : 1, j = i % (LASERS / 2);
        const sweep = Math.sin(t * 0.55 + j * 0.38 + (side > 0 ? 1.7 : 0)) * 0.55;
        const fan = (j - 3.5) * (0.13 + 0.07 * Math.sin(t * 0.31));
        const c = COLORS[(((bar + (j >> 1) + (side > 0 ? 1 : 0)) % COLORS.length) + COLORS.length) % COLORS.length], a = out.laser * (0.55 + 0.45 * out.kick);
        put(lasers, i, side * 9.5, 12.5, -50, 0.55, 52, 1, -0.12, 0, side * -0.35 + fan + sweep, c[0] * a, c[1] * a, c[2] * a);
      }
      for (let i = 0; i < PUFFS; i++) {
        const drift = ((t * (0.35 + rand(i) * 0.5) + rand(i + 7) * 70) % 70) - 35;
        const c = COLORS[i % 2], a = out.fog * 0.17;   // half the strength, and low over the crowd only (it was a bright smear above it)
        put(fog, i, drift, 0.3 + rand(i + 3) * 1.1, -20 - rand(i + 5) * 26, 14 + rand(i + 9) * 10, 2.2 + rand(i + 11) * 1.6, 1, 0, 0, 0, (0.35 + c[0] * 0.65) * a, (0.35 + c[1] * 0.65) * a, (0.45 + c[2] * 0.55) * a);
      }
      const age = t - fireAt, burn = age >= 0 && age < 0.9 ? Math.sin(Math.min(1, age / 0.9) * Math.PI) ** 0.6 : 0;
      JETS.forEach(([x, z], k) => {
        const h = burn * (10 + rand(k + Math.floor(fireAt * 10)) * 4), f = 1 + 0.12 * Math.sin(t * 31 + k);
        for (let layer = 0; layer < 2; layer++) {
          put(fire, k * 2 + layer, x, -1, z, burn ? (2.4 - layer * 0.8) * f : 0, h * (1 - layer * 0.25), 1, 0, layer * 0.6, 0, burn * 2.2, burn * 1.7, burn * 1.2);
        }
      });
      shells = shells.filter((sh) => t - sh.at < 2.4 && t - sh.at > -6);
      let n = 0;
      for (const sh of shells) {
        const a = t - sh.at;
        if (a < 0) continue;
        if (a < 0.7) {                                  // the rocket going up
          const k = a / 0.7, y = sh.y * (1 - (1 - k) ** 2);
          if (n < SPARKS) put(sparks, n++, sh.x, y, sh.z, 0.35, 1.8, 0.35, 0, 0, 0, 1, 0.85, 0.5);
          continue;
        }
        const b = a - 0.7, fade = Math.max(0, 1 - b / 1.7) ** 1.6;
        for (let i = 0; i < 70 && n < SPARKS; i++) {    // the burst
          const u = rand(sh.seed * 91 + i) * 2 - 1, th = rand(sh.seed * 57 + i) * Math.PI * 2, rr = Math.sqrt(1 - u * u);
          const v = (15 + rand(sh.seed + i * 3) * 13) * (1 - Math.exp(-b * 2.6)) / 1.3, size = 0.55 + 0.75 * fade;
          put(sparks, n++, sh.x + Math.cos(th) * rr * v, sh.y + u * v - 2.6 * b * b, sh.z + Math.sin(th) * rr * v, size, size, size, 0, 0, 0, sh.c[0] * fade * 1.7, sh.c[1] * fade * 1.7, sh.c[2] * fade * 1.7);
        }
      }
      for (let i = n; i < (sparks.userData.used || 0); i++) put(sparks, i, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      sparks.userData.used = n;
      for (const mesh of [lasers, fog, fire, sparks]) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
    },
    stats() { return { ...last, shells: shells.length }; },
  };
}
