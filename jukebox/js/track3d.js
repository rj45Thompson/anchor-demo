// The note highway, built in 3D inside the stage's scene: a lacquered fretboard with chrome rails, strings and
// fret wires, domed gems with chrome collars, the five receptors, sustain bars and sparks. The numbers (lane width,
// speed, how far ahead) are scene.js's, so touch, scoring and the flat fallback renderer agree with what is drawn.
// Also Song Road's mountains, as lit low-poly ground that rises with the song's bass.
import * as THREE from "three/webgpu";
import { LANE_COLORS } from "./input.js";
import { beatSeconds, gemsInView } from "./chart.js";
import { FAR_Z, LANE_WIDTH, NEAR_Z, SPEED, VIEW_AHEAD, VIEW_BEHIND, laneX, zFor } from "./scene.js";

const LANES = 5;
const HALF = (LANES * LANE_WIDTH) / 2;
const Z0 = NEAR_Z + 1.5, Z1 = FAR_Z - 3;
const MAX_GEMS = 160, MAX_SPARKS = 240, FRETS = 28;
const GOLD = [1.0, 0.82, 0.3];

const rand = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// The fretboard's face: dark lacquered wood with a long grain and a faint wash of each lane's colour.
function boardTexture() {
  const c = document.createElement("canvas");
  c.width = 640; c.height = 1024;
  const g = c.getContext("2d");
  g.fillStyle = "#1a1210";
  g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 900; i++) {
    const x = rand(i) * c.width, w = 0.6 + rand(i + 1) * 2.4, light = rand(i + 2);
    g.strokeStyle = light > 0.5 ? `rgba(150,105,75,${0.05 + 0.1 * rand(i + 3)})` : `rgba(0,0,0,${0.15 + 0.25 * rand(i + 3)})`;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, 0);
    for (let y = 0; y <= 1024; y += 128) g.lineTo(x + Math.sin((y / 1024) * Math.PI * 2 + i) * 5 * rand(i + 4), y);
    g.stroke();
  }
  const lane = c.width / LANES;
  for (let l = 0; l < LANES; l++) {
    const [r, gr, b] = LANE_COLORS[l];
    const wash = g.createLinearGradient(l * lane, 0, (l + 1) * lane, 0);
    const col = (a) => `rgba(${r * 255 | 0},${gr * 255 | 0},${b * 255 | 0},${a})`;
    wash.addColorStop(0, col(0)); wash.addColorStop(0.5, col(0.09)); wash.addColorStop(1, col(0));
    g.fillStyle = wash;
    g.fillRect(l * lane, 0, lane, 1024);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

// The catcher model's cap is red in its texture: a copy of that texture with the red pixels in a lane's colour (the
// chrome left alone), and a second one that is black except the cap, so only the cap lights up when the fret is held.
function laneTextures(map, rgb) {
  const src = map.image, size = 512;
  const make = () => Object.assign(document.createElement("canvas"), { width: size, height: size });
  const a = make(), b = make(), ga = a.getContext("2d", { willReadFrequently: true }), gb = b.getContext("2d");
  ga.drawImage(src, 0, 0, size, size);
  const img = ga.getImageData(0, 0, size, size), lit = gb.createImageData(size, size), d = img.data, e = lit.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], bl = d[i + 2], max = Math.max(r, g, bl), min = Math.min(r, g, bl);
    const k = r === max && max > 0 ? Math.min(1, Math.max(0, ((max - min) / max - 0.18) / 0.22)) : 0;
    const tone = max / 255 * 1.12, shine = min / 255 * 0.55;
    for (let c = 0; c < 3; c++) {
      const v = Math.min(255, (rgb[c] * tone + shine * (1 - rgb[c])) * 255);
      d[i + c] = d[i + c] * (1 - k) + v * k;
      e[i + c] = rgb[c] * 255 * k;
    }
    e[i + 3] = 255;
  }
  ga.putImageData(img, 0, 0); gb.putImageData(lit, 0, 0);
  return [a, b].map((canvas) => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace; t.flipY = map.flipY; t.wrapS = map.wrapS; t.wrapT = map.wrapT; t.channel = map.channel;
    map.updateMatrix(); t.offset.copy(map.offset); t.repeat.copy(map.repeat); t.rotation = map.rotation;
    return t;
  });
}

// A long thing along the road that can follow Song Road's hills: a box cut into pieces down z.
function ribbon(width, height, x, y, material, pieces = 56) {
  const geo = new THREE.BoxGeometry(width, height, Z0 - Z1, 1, 1, pieces).translate(x, y, (Z0 + Z1) / 2);
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.userData.base = geo.getAttribute("position").array.slice();
  return mesh;
}
function bendMesh(mesh, bend) {
  const pos = mesh.geometry.getAttribute("position"), base = mesh.userData.base, a = pos.array;
  for (let i = 0; i < a.length; i += 3) {
    const [dx, dy] = bend ? bend(base[i + 2]) : [0, 0];
    a[i] = base[i] + dx; a[i + 1] = base[i + 1] + dy;
  }
  pos.needsUpdate = true;
}

function instanced(geo, material, count, colored = false) {
  const mesh = new THREE.InstancedMesh(geo, material, count);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  if (colored) mesh.setColorAt(0, new THREE.Color(1, 1, 1));
  // the instance count stays at its most (three sizes the shader for it); what is not in use has no size
  const none = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < count; i++) mesh.setMatrixAt(i, none);
  mesh.userData = { none, used: 0 };
  return mesh;
}

export function createTrack() {
  const group = new THREE.Group();
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const chrome = std({ color: 0xd8dde8, metalness: 0.95, roughness: 0.22 });
  const brass = std({ color: 0xc9b37a, metalness: 0.9, roughness: 0.32 });
  const edgeGlow = new THREE.MeshBasicMaterial({ color: 0x4fb8ff });

  const board = boardTexture();
  board.repeat.set(1, (Z0 - Z1) / 12);
  const face = std({ map: board, roughness: 0.7, metalness: 0.05 });
  const side = std({ color: 0x14151c, roughness: 0.5, metalness: 0.6 });
  const road = ribbon(HALF * 2, 0.22, 0, -0.12, [side, side, face, side, side, side]);
  const rails = [-1, 1].map((s) => ribbon(0.13, 0.13, s * (HALF + 0.065), 0.0, chrome));
  const lips = [-1, 1].map((s) => ribbon(0.035, 0.03, s * (HALF + 0.15), -0.06, edgeGlow));
  const strings = Array.from({ length: LANES }, (_, l) => ribbon(0.022, 0.012, laneX(l, LANES), 0.002, chrome));
  group.add(road, ...rails, ...lips, ...strings);

  const frets = instanced(new THREE.BoxGeometry(HALF * 2, 0.022, 1), brass, FRETS);
  group.add(frets);

  // the hit line: a chrome bar across the board
  const bar = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2 + 0.3, 0.05, 0.14), chrome);
  bar.position.set(0, 0.015, 0);
  group.add(bar);

  // receptors: a chrome collar and a button that drops and lights when its lane is held
  const collarGeo = new THREE.TorusGeometry(0.36, 0.055, 14, 40).rotateX(Math.PI / 2);
  const buttonGeo = new THREE.CylinderGeometry(0.29, 0.31, 0.1, 32);
  const receptors = Array.from({ length: LANES }, (_, l) => {
    const c = new THREE.Color().setRGB(...LANE_COLORS[l], THREE.SRGBColorSpace);
    const collar = new THREE.Mesh(collarGeo, std({ color: c, metalness: 0.75, roughness: 0.25, emissive: c, emissiveIntensity: 0.35 }));
    const button = new THREE.Mesh(buttonGeo, std({ color: c.clone().multiplyScalar(0.35), metalness: 0.4, roughness: 0.3, emissive: c, emissiveIntensity: 0.08 }));
    collar.position.set(laneX(l, LANES), 0.09, 0);
    button.position.set(laneX(l, LANES), 0.08, 0);
    group.add(collar, button);
    return { collar, button };
  });

  // gems: a domed lacquer puck in the lane's colour, a chrome collar, a white stud
  const dome = new THREE.LatheGeometry([[0, 0.25], [0.13, 0.235], [0.24, 0.18], [0.31, 0.1], [0.33, 0.03], [0.33, 0]].reverse().map(([x, y]) => new THREE.Vector2(x, y)), 36);
  const gemBody = instanced(dome, std({ roughness: 0.3, metalness: 0.15 }), MAX_GEMS, true);
  const gemRim = instanced(new THREE.TorusGeometry(0.36, 0.05, 12, 36).rotateX(Math.PI / 2).translate(0, 0.045, 0), chrome, MAX_GEMS);
  const gemStud = instanced(new THREE.SphereGeometry(0.075, 16, 8).scale(1, 0.45, 1).translate(0, 0.25, 0),
    std({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.3 }), MAX_GEMS);
  const tails = instanced(new THREE.CylinderGeometry(0.09, 0.09, 1, 12).rotateX(Math.PI / 2),
    std({ roughness: 0.3, metalness: 0.2, emissive: 0x333333 }), MAX_GEMS, true);
  group.add(tails, gemBody, gemRim, gemStud);

  const glowing = () => new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const sparks = instanced(new THREE.OctahedronGeometry(1, 0), glowing(), MAX_SPARKS, true);
  const rings = instanced(new THREE.TorusGeometry(1, 0.045, 8, 40).rotateX(Math.PI / 2), glowing(), 24, true);
  group.add(sparks, rings);

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
  const x_ = new THREE.Vector3(1, 0, 0);
  const put = (mesh, i, x, y, z, sx = 1, sy = 1, sz = 1, color = null, pitch = 0) => {
    mesh.setMatrixAt(i, m.compose(p.set(x, y, z), q.setFromAxisAngle(x_, pitch), s.set(sx, sy, sz)));
    if (color) mesh.setColorAt(i, color);
  };
  const flush = (mesh, n) => {
    for (let i = n; i < mesh.userData.used; i++) mesh.setMatrixAt(i, mesh.userData.none);
    mesh.userData.used = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };
  const laneColor = (lane, star, k = 1) => {
    const c = LANE_COLORS[lane % LANE_COLORS.length];
    const w = star ? 0.65 : 0;
    return col.setRGB(c[0] * (1 - w) + GOLD[0] * w, c[1] * (1 - w) + GOLD[1] * w, c[2] * (1 - w) + GOLD[2] * w, THREE.SRGBColorSpace).multiplyScalar(k);
  };
  let drawn = { gems: 0, sparks: 0 };
  let catchers = null;   // the modelled fret catchers, once useCatcher has them; until then the built ones above

  return {
    group,
    // Puts the catcher model (models/fret_catcher.glb, a loaded glTF scene) on the five frets, in the lane colours.
    useCatcher(model) {
      let source = null;
      model.updateMatrixWorld(true);
      model.traverse((o) => { if (!source && o.isMesh) source = o; });
      if (!source || !source.material.map) throw new Error("the catcher model has no textured mesh");
      catchers = receptors.map(({ collar, button }, l) => {
        const [map, glow] = laneTextures(source.material.map, LANE_COLORS[l]);
        const material = source.material.clone();
        material.map = map;
        material.emissive = new THREE.Color(1, 1, 1);
        material.emissiveMap = glow;
        material.emissiveIntensity = 0.25;
        const mesh = source.clone();
        mesh.material = material;
        mesh.receiveShadow = true;
        const holder = new THREE.Group();
        const fit = new THREE.Group();
        fit.add(mesh);
        source.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale);
        holder.add(fit);
        holder.position.set(laneX(l, LANES), 0.005, 0);
        group.add(holder);
        group.remove(collar, button);
        return { holder, material };
      });
    },
    get catchers() { return catchers ? "model" : "built"; },
    // state: { song, gems, now, held, settled, effects, starLit, bend, lanes (false while only a singer plays) }
    update({ song, gems = [], now = 0, held = new Set(), settled = null, effects = [], starLit = false, bend = null, lanes = true }) {
      const at = (z) => (bend ? bend(z) : [0, 0]);
      for (const mesh of [road, ...rails, ...lips, ...strings]) {
        if (bend || mesh.userData.bent) { bendMesh(mesh, bend); mesh.userData.bent = !!bend; }
      }
      edgeGlow.color.setRGB(...(starLit ? GOLD : [0.31, 0.72, 1.0]));
      board.offset.y = ((now * SPEED) / 12) % 1;

      const beat = beatSeconds(song);
      let n = 0;
      for (let b = Math.ceil((now - VIEW_BEHIND) / beat); b <= (now + VIEW_AHEAD + 0.2) / beat && n < FRETS; b++) {
        const z = zFor(b * beat, now), [dx, dy] = at(z), isBar = b % 4 === 0;
        put(frets, n++, dx, dy + 0.004, z, 1, isBar ? 1.6 : 1, isBar ? 0.1 : 0.05);
      }
      flush(frets, n);

      bar.visible = lanes;
      if (catchers) catchers.forEach(({ holder, material }, l) => {
        const down = held.has(l);
        holder.visible = lanes;
        material.emissiveIntensity = down ? 1.5 : 0.25;
        holder.scale.set(0.84, down ? 0.4 : 0.52, 0.84);
      });
      receptors.forEach(({ collar, button }, l) => {
        const down = held.has(l);
        collar.visible = button.visible = lanes;
        collar.material.emissiveIntensity = down ? 1.7 : 0.35;
        button.material.emissiveIntensity = down ? 1.6 : 0.08;
        button.position.y = down ? 0.05 : 0.09;
      });

      let g = 0, t = 0;
      if (lanes) {
        for (const gem of gemsInView(gems, now, VIEW_AHEAD, VIEW_BEHIND)) {
          if ((settled && settled.has(gem.id)) || g >= MAX_GEMS) continue;
          const x = laneX(gem.lane, song.lanes), z = zFor(gem.t, now);
          if (gem.len > 0) {
            const a = Math.min(NEAR_Z, z), b = Math.max(FAR_Z, zFor(gem.t + gem.len, now));
            const pieces = bend ? Math.max(1, Math.ceil((a - b) / 2)) : 1;
            for (let i = 0; i < pieces && a - b > 1e-3 && t < MAX_GEMS; i++) {
              const za = a - ((a - b) * i) / pieces, zb = a - ((a - b) * (i + 1)) / pieces;
              const [ax, ay] = at(za), [bx, by] = at(zb);
              put(tails, t++, x + (ax + bx) / 2, (ay + by) / 2 + 0.08, (za + zb) / 2, 1, 0.7, za - zb, laneColor(gem.lane, starLit, held.has(gem.lane) ? 1.5 : 0.9), Math.atan2(by - ay, za - zb));
            }
          }
          if (z > NEAR_Z - 2) continue;
          const [dx, dy] = at(z), wide = gem.chordSize > 1 ? 1.12 : 1;
          put(gemBody, g, x + dx, dy + 0.03, z, wide * 1.1, 1.25, 1.1, laneColor(gem.lane, starLit, 1.2));
          put(gemRim, g, x + dx, dy + 0.03, z, wide * 1.1, 1.1, 1.1);
          put(gemStud, g, x + dx, dy + 0.1, z);
          g++;
        }
      }
      for (const mesh of [gemBody, gemRim, gemStud]) flush(mesh, g);
      flush(tails, t);

      let k = 0, r = 0;
      for (const e of effects) {
        const age = now - e.at;
        if (age < 0 || age > 0.9 || !lanes) continue;
        const x = e.kind === "hit" || e.kind === "miss" ? laneX(e.lane, song.lanes) : 0;
        if (e.kind === "hit") {
          if (age < 0.3 && r < 24) {
            const f = 1 - age / 0.3;
            put(rings, r++, x, 0.12, 0, 0.4 + age * 3, 1, 0.4 + age * 3, laneColor(e.lane, starLit, 1.6 * f * f));
          }
          const f = 1 - age / 0.55;
          for (let i = 0; i < 16 && f > 0 && k < MAX_SPARKS; i++) {
            const seed = e.at * 97.13 + e.lane * 13.7 + i * 5.31;
            const ang = Math.PI * (0.15 + 0.7 * rand(seed)), speed = 2 + rand(seed + 1) * 3;
            const y = 0.15 + Math.sin(ang) * speed * age - 6 * age * age;
            if (y < 0) continue;
            const size = 0.022 + 0.06 * f;
            const hot = 0.5 + 0.5 * f;
            const c = LANE_COLORS[e.lane % LANE_COLORS.length];
            put(sparks, k++, x + Math.cos(ang) * speed * age, y, (rand(seed + 2) - 0.5) * 1.4 * age, size, size * 1.8, size,
              col.setRGB(c[0] * (1 - hot) + hot, c[1] * (1 - hot) + hot, c[2] * (1 - hot) + hot).multiplyScalar(f * 1.4));
          }
        } else if (e.kind === "miss" && age < 0.3 && r < 24) {
          put(rings, r++, x, 0.13, 0, 0.45, 1, 0.45, col.setRGB(1, 0.08, 0.1).multiplyScalar(1 - age / 0.3));
        } else if ((e.kind === "level" || e.kind === "star") && r < 24) {
          const f = 1 - age / (e.kind === "star" ? 0.9 : 0.6);
          if (f <= 0) continue;
          const z = e.kind === "star" ? -age * 36 : 0, [dx, dy] = at(z);
          for (let l = 0; l < LANES && k < MAX_SPARKS; l++) {
            for (let i = 0; i < 6 && k < MAX_SPARKS; i++) {
              put(sparks, k++, laneX(l, LANES) + dx + (i - 2.5) * 0.16, dy + 0.1 + 0.25 * age, z, 0.07, 0.04, 0.3,
                col.setRGB(...(e.kind === "star" ? GOLD : [0.55, 0.9, 1])).multiplyScalar(f));
            }
          }
        }
      }
      flush(sparks, k);
      flush(rings, r);
      drawn = { gems: g, sparks: k };
    },
    get drawn() { return drawn; },
  };
}

// Song Road: two banks of low-poly hills either side of the board, each row standing for a moment of the song
// (its distance down the road), as high as the bass is at that moment.
export function createMountains() {
  const rows = 30, cols = 10, spacing = 2.6, edge = HALF + 1.2;
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ color: 0x3a2a63, roughness: 0.85, metalness: 0.1, flatShading: true, side: THREE.DoubleSide });
  const banks = [-1, 1].map((side) => {
    const geo = new THREE.PlaneGeometry(1, 1, cols, rows - 1);
    const mesh = new THREE.Mesh(geo, material);
    mesh.frustumCulled = false;
    group.add(mesh);
    return { side, geo };
  });
  return {
    group,
    update(now, bassAt, bend, starLit) {
      material.color.setHex(starLit ? 0x8a6a2a : 0x3a2a63);
      const travel = now * SPEED, first = Math.floor(travel / spacing) + 3;
      for (const { side, geo } of banks) {
        const pos = geo.getAttribute("position");
        for (let i = 0; i < rows; i++) {
          const world = first - i, z = world * spacing - travel;
          const lift = 0.5 + 6 * Math.min(1.3, bassAt(now - z / SPEED)) ** 1.5;
          const [dx, dy] = bend ? bend(Math.max(FAR_Z, z)) : [0, 0];
          for (let c = 0; c <= cols; c++) {
            const away = c / cols, ramp = Math.min(1, away * 2.2) * (1 - 0.25 * away);
            const shape = 0.3 + 0.7 * rand(world * 13.1 + c * 3.7 + side * 50);
            const x = side * (edge + away * 30);
            // the triangles must face up on both banks
            pos.setXYZ(i * (cols + 1) + (side > 0 ? c : cols - c), x + dx, lift * shape * ramp * (0.6 + away) - 0.9 + dy, z);
          }
        }
        pos.needsUpdate = true;
        geo.computeVertexNormals();
      }
    },
  };
}
