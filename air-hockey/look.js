// Air Hockey: the LOOK (12-21 AAA pass). Environment, table dressing, planar reflection, glow (bloom), sparks, trail, scoreboards, camera fit, quality tiers.
// Rules (core.mjs) and inputs (main.js) are untouched; main.js feeds this module the match state each frame. Nothing here is a hand-made texture:
// the table, paddles, puck, room come from the Tripo glbs; the surface/backdrop pictures are local SDXL (art/, tools/arena.py); digits are the CC0 Pixel Operator font drawn on a plate.
import * as THREE from 'three';

const ROT = [Math.PI, -Math.PI / 2, 0, Math.PI / 2];           // seat group: local +z points INTO the table, local x runs along the goal line, the edge is at local z = -50
export const TB = { kx: 1.274, ky: 1.23, kz: 1.185, sy: 72.25, surf: 0.925, rim: 0.99 };   // table.glb v2 (12-21): per-axis scale so the baked playfield (0.785 x 0.844 of the model, measured by raycast, see NOTES) is 100 x 100; surf/rim = fraction of the model height (surface lowered to 0.925 so the baked centre ridge hides under the flat top)
export const FLOOR_Y = -TB.surf * TB.sy - 0.3, RIM_Y = (TB.rim - TB.surf) * TB.sy, RIM_W = 9;
export const lay = (o, n) => { o.traverse((c) => c.layers.enable(n)); return o; };           // layer 1 = reflected in the table top, layer 2 = glows
const BUDGET = 19;                                                // ms per frame: above this (median over 90 frames) the tier drops

const MIRROR_VS = 'uniform mat4 tMat; varying vec4 vP; varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vP = tMat * w; gl_Position = projectionMatrix * viewMatrix * w; }';
const MIRROR_FS = 'uniform sampler2D tMap; uniform float k; varying vec4 vP; varying vec3 vW; void main(){ vec4 c = texture2DProj(tMap, vP); vec3 v = normalize(cameraPosition - vW); float f = pow(1. - max(v.y, 0.), 3.); gl_FragColor = vec4(c.rgb, clamp(k * (0.30 + 0.70 * f), 0., 1.));\n#include <colorspace_fragment>\n }';
const BLUR_FS = 'uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main(){ vec4 s = texture2D(t, vUv) * 0.227; s += (texture2D(t, vUv + d * 1.38) + texture2D(t, vUv - d * 1.38)) * 0.316; s += (texture2D(t, vUv + d * 3.2) + texture2D(t, vUv - d * 3.2)) * 0.07; gl_FragColor = s; }';
const QUAD_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const POINT_VS = 'attribute vec3 col; attribute float sz; uniform float sc; varying vec3 vC; void main(){ vC = col; vec4 m = modelViewMatrix * vec4(position, 1.); gl_PointSize = max(1., sz * sc / -m.z); gl_Position = projectionMatrix * m; }';
// 12-22: a hit flash must never burn to white: the bloom composite is clamped per pixel (hue kept), flash rings and sparks have a ceiling
const GLOW_CAP = 0.2, FLASH_MAX = 0.5, SPARK_GAIN = 0.5;
const POINT_FS = 'varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; gl_FragColor = vec4(vC * (1. - r * r), 1.); }';

export class Look {
  constructor(o) {
    Object.assign(this, o);                                       // scene renderer camera models clone tex LOW TOUCH COLORS RULES t3 toWorld
    const { scene, renderer, tex, LOW } = this;
    const QP = new URLSearchParams(location.search); this.tier = Number(QP.get('tier') || QP.get('start') || (this.TOUCH ? 1 : 2)); this.tier = Math.max(0, Math.min(2, this.tier)); this.ft = []; this.frames = 0; this.stats = [];
    this.PROC = QP.get('table') !== 'old';                       // the table built in code (clean rails, white playfield, one scoreboard); ?table=old brings the scanned cabinet back
    this.led = [0, 0, 0, 0]; this.shake = 0; this.rooms = []; this.fit = {}; this.t = 0; this.board = [];
    scene.background = new THREE.Color(0x07090d);
    this.env = this.makeEnv();
    this.lights(); this.room(); this.cabinet(); this.surface(); this.seatsDressing(); this.scoreboards(); this.particles(); this.glowInit(); this.mirrorInit();
    this.setTier(this.tier, true);
  }
  makeEnv() {                                                     // the SDXL arena picture, blurred by PMREM, is the reflection environment of the chrome and the clear coat
    const pm = new THREE.PMREMGenerator(this.renderer), t = this.tex.arena.clone(); t.mapping = THREE.EquirectangularReflectionMapping; t.needsUpdate = true;
    const rt = pm.fromEquirectangular(t); pm.dispose(); return rt.texture;
  }
  lights() {
    const s = this.scene; s.add(new THREE.HemisphereLight(0xc8d6f0, 0x5a463c, 1.6));
    const key = new THREE.DirectionalLight(0xfff2e0, 3.2); key.position.set(-30, 130, 60); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); const c = key.shadow.camera; c.left = -64; c.right = 64; c.top = 64; c.bottom = -64; c.near = 40; c.far = 260; key.shadow.bias = -0.0006; key.shadow.radius = 4; s.add(key); this.key = key;
    this.seatLights = this.COLORS.map((col, i) => { const l = new THREE.PointLight(col, 70, 150, 1.6); const [x, z] = this.t3(...this.toWorld(i, 50, -6, 100)); l.position.set(x, 14, z); s.add(l); return l; });
    this.roomLight = new THREE.PointLight(0xffc880, 0, 400, 1.2); this.roomLight.position.set(0, 60, 60); s.add(this.roomLight);
  }
  room() {
    const { scene, tex } = this, T = this.TB || TB;
    // an arcade carpet: near-black blue with a scatter of small faded shapes, a brighter runner round the table. Dark enough that the puck stays the brightest thing
    const cc = document.createElement('canvas'); cc.width = cc.height = 512; { const x = cc.getContext('2d'); let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; x.fillStyle = '#11122b'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 5200; i++) { x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.028)' : 'rgba(0,0,0,.12)'; x.fillRect(r() * 512, r() * 512, 2, 2); }
      const COL = ['#2b6f78', '#7a3558', '#8a5a2a', '#4a3f8a']; for (let i = 0; i < 46; i++) { const px = r() * 512, py = r() * 512, a = r() * 6.28, k = i % 4, q = 9 + r() * 10; for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { x.save(); x.translate(px + ox, py + oy); x.rotate(a); x.strokeStyle = x.fillStyle = COL[(i * 7) % 4]; x.lineWidth = 4; x.beginPath(); if (k === 0) { x.moveTo(-q, 0); x.quadraticCurveTo(-q / 2, -q, 0, 0); x.quadraticCurveTo(q / 2, q, q, 0); x.stroke(); } else if (k === 1) { x.moveTo(0, -q * 0.7); x.lineTo(q * 0.7, q * 0.6); x.lineTo(-q * 0.7, q * 0.6); x.closePath(); x.stroke(); } else if (k === 2) { x.arc(0, 0, q * 0.45, 0, 7); x.stroke(); } else x.fillRect(-q, -2, q * 2, 4); x.restore(); } } }
    const carpet = new THREE.CanvasTexture(cc); carpet.wrapS = carpet.wrapT = THREE.RepeatWrapping; carpet.repeat.set(6, 6); carpet.colorSpace = THREE.SRGBColorSpace; carpet.anisotropy = 8;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ map: carpet, color: 0xb8b8c4, roughness: 1, metalness: 0 })); floor.rotation.x = -Math.PI / 2; floor.position.y = FLOOR_Y; floor.receiveShadow = true; scene.add(floor);
    // light that falls on the carpet: a soft blue glow under the table, pink and blue in front of the machines
    { const g = document.createElement('canvas'); g.width = g.height = 64; const x = g.getContext('2d'), gr = x.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); const gt = new THREE.CanvasTexture(g);
      for (const [px, pz, w, d, c, o] of [[0, 0, 230, 230, 0x2a5cff, 0.3], [-98, -60, 90, 210, 0xff3f8e, 0.2], [98, -60, 90, 210, 0x22c8e8, 0.18], [0, -150, 260, 70, 0xff8a3a, 0.16]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: gt, color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.rotation.x = -Math.PI / 2; m.position.set(px, FLOOR_Y + 0.4, pz); scene.add(m); } }
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(330, 165), new THREE.MeshBasicMaterial({ map: tex.arena, color: 0xc8c8c8, fog: false })); wall.position.set(0, FLOOR_Y + 22, -185); scene.add(wall); lay(wall, 1); this.wall = wall;
    for (const sx of [-1, 1]) { const w2 = wall.clone(); w2.material = wall.material.clone(); w2.material.side = THREE.DoubleSide; w2.scale.x = -1; w2.position.x = sx * 330; w2.userData.side = 1; scene.add(w2); lay(w2, 1); }   // the same room picture mirrored to both sides: the room runs to the screen edges when the view is wider than the stage
    this.blinkInit(wall, [[0.164,0.582,255,126,42],[0.858,0.517,236,94,32],[0.958,0.298,245,115,45],[0.223,0.355,14,170,222],[0.229,0.564,240,110,42],[0.089,0.432,16,191,221],[0.897,0.24,15,180,220],[0.127,0.263,52,222,244],[0.37,0.353,232,100,40],[0.423,0.344,231,98,43],[0.973,0.215,250,113,70],[0.537,0.418,228,82,40],[0.289,0.357,252,114,79],[0.867,0.31,69,209,244],[0.896,0.589,239,126,64],[0.175,0.257,72,218,244],[0.178,0.46,226,83,52],[0.678,0.353,228,137,63],[0.8,0.342,73,229,235],[0.555,0.341,224,61,68],[0.347,0.422,206,76,47],[0.465,0.454,209,83,55],[0.617,0.343,81,132,222],[0.751,0.353,59,93,206],[0.847,0.39,73,201,211]]);   // soft blinking lights on the machines of the room picture (the brightest marquee spots of arena.webp), one Points draw call
    scene.fog = new THREE.Fog(0x07090d, 230, 520);
    // two rows of arcade machines left and right, turned to the table, and a few stools: 4 draw calls. Dim screens, so they stay behind the game
    const spots = []; for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) spots.push([sx * (124 + (i % 2) * 3), -158 + i * 34, sx < 0 ? Math.PI / 2 : -Math.PI / 2]);
    const O = new THREE.Object3D(), inst = (geo, mat, list, y = 0) => { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach(([x, z, ry], i) => { O.position.set(x, FLOOR_Y + y, z); O.rotation.set(0, ry, 0); O.updateMatrix(); m.setMatrixAt(i, O.matrix); }); m.frustumCulled = false; scene.add(m); return m; };
    const side = new THREE.Shape([[-13, 0], [15, 0], [15, 30], [18, 35], [9, 42], [5, 62], [12, 66], [12, 78], [-13, 78]].map(([a, b]) => new THREE.Vector2(a, b))), bodyG = new THREE.ExtrudeGeometry(side, { depth: 26, bevelEnabled: false }).translate(0, 0, -13).rotateY(-Math.PI / 2);
    const body = inst(bodyG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0.1 }), spots), C3 = new THREE.Color(); spots.forEach((_, i) => body.setColorAt(i, C3.set([0x2a2350, 0x4a1c38, 0x14364a, 0x3a2a18, 0x1c3a30, 0x3c1a22][(i * 5 + (i > 5 ? 2 : 0)) % 6])));
    const sc = document.createElement('canvas'); sc.width = 64; sc.height = 64; { const x = sc.getContext('2d'); x.fillStyle = '#23232e'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#fff'; for (let a = 0; a < 6; a++) for (let b = 0; b < 3; b++) if ((a * 3 + b * 5) % 7) x.fillRect(8 + a * 8, 12 + b * 8, 5, 4); x.fillRect(28, 50, 9, 4); x.fillRect(31, 38, 2, 6); }
    const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace; const GL = [0x3fc8e8, 0xf0a83c, 0xe85a9a, 0x7ad87a, 0x9a80f0, 0xf07048];
    const scr = inst(new THREE.PlaneGeometry(20, 18).rotateX(-0.2).translate(0, 52, 7.6), new THREE.MeshBasicMaterial({ map: st, fog: false }), spots), top = inst(new THREE.PlaneGeometry(23, 8).translate(0, 72, 12.2), new THREE.MeshBasicMaterial({ fog: false }), spots);
    spots.forEach((_, i) => { scr.setColorAt(i, C3.set(GL[(i * 5) % 6]).multiplyScalar(0.62)); top.setColorAt(i, C3.set(GL[(i * 5 + 2) % 6]).multiplyScalar(0.72)); });
    const stool = new THREE.LatheGeometry([[0, 0], [7, 0], [7, 1.2], [1.4, 2.2], [1.4, 24], [7.5, 25], [8, 28], [0, 29]].map(([a, b]) => new THREE.Vector2(a, b)), 14); inst(stool, new THREE.MeshStandardMaterial({ color: 0x7a2438, roughness: 0.55, metalness: 0.2 }), [[-98, -141, 0], [-97, -73, 0], [99, -107, 0], [97, -5, 0]]);
  }
  blinkInit(wall, spots) {
    const pos = [], col = [], ph = [], WZ = wall.position.z + 0.6;
    for (const copy of [0, -1, 1]) for (const [u, v, r, g, b] of spots) { const x = copy === 0 ? (u - 0.5) * 330 : copy * 330 - copy * (u - 0.5) * 330; pos.push(x, wall.position.y + (0.5 - v) * 165, WZ); col.push(r / 255, g / 255, b / 255); ph.push(Math.random() * 6.28, 0.6 + Math.random() * 1.8); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const colA = new THREE.Float32BufferAttribute(col.slice(), 3); g.setAttribute('color', colA);
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    const m = new THREE.PointsMaterial({ size: 16, sizeAttenuation: true, map: new THREE.CanvasTexture(c), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 1 });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; this.scene.add(pts); this.blink = { pts, base: col, ph, colA };
  }
  blinkUpdate(t) {
    const B = this.blink; if (!B) return; const a = B.colA.array;
    for (let i = 0; i < B.ph.length / 2; i++) { const k = 0.08 + 0.92 * Math.max(0, Math.sin(t * B.ph[i * 2 + 1] * 2.2 + B.ph[i * 2])) ** 2; a[i * 3] = B.base[i * 3] * k; a[i * 3 + 1] = B.base[i * 3 + 1] * k; a[i * 3 + 2] = B.base[i * 3 + 2] * k; }
    B.colA.needsUpdate = true;
  }
  cabinet() {
    if (this.PROC) return this.tableProc();
    this.cabinetOld();
  }
  cabinetOld() {                                                   // the real table model: heavy dark cabinet, rim, legs; the playfield is drawn over its baked top
    const t = this.clone('table'); if (!t) return; t.scale.set(1, 1, 1);
    const wrap = new THREE.Group(); wrap.add(t); wrap.scale.set(TB.kx, TB.ky, TB.kz); wrap.position.y = -TB.surf * TB.sy - 0.25;
    t.traverse((c) => { if (c.isMesh) { c.material = c.material.clone(); c.material.envMap = this.env; c.material.envMapIntensity = this.CAB_ENV || 4.2; c.castShadow = true; c.receiveShadow = true; } });   // the model's own maps: only the environment is set, so the rails read chrome
    this.scene.add(wrap); this.cab = wrap;
  }
  tableProc() {                                                    // a clean air hockey table in code: a deck and a skirt, four legs, corner guards flush with the rails, rails that open at the goals (see seatsDressing), a printed playfield
    const { scene } = this, env = this.env, H = RIM_Y;
    this.matRail = new THREE.MeshPhysicalMaterial({ color: 0x1d2a52, roughness: 0.26, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.08, envMap: env, envMapIntensity: 1.1 });
    this.matChrome = new THREE.MeshStandardMaterial({ color: 0xe4e8ee, metalness: 1, roughness: 0.14, envMap: env, envMapIntensity: 1.4 });
    const body = new THREE.MeshStandardMaterial({ color: 0x141b36, roughness: 0.45, metalness: 0.3, envMap: env, envMapIntensity: 0.7 }), g = new THREE.Group(); scene.add(g); this.cabP = g;
    const add = (geo, mat, x, y, z, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = false; g.add(m); lay(m, 1); return m; };   // the cabinet body casts shadows on the floor but never receives its own (that was the black jagged acne on the front wall)
    const W2 = 50 + RIM_W;
    const rbox = (w, h, r) => { const sh = new THREE.Shape(), a = w / 2; sh.moveTo(-a + r, -a); sh.lineTo(a - r, -a); sh.absarc(a - r, -a + r, r, -Math.PI / 2, 0, false); sh.lineTo(a, a - r); sh.absarc(a - r, a - r, r, 0, Math.PI / 2, false); sh.lineTo(-a + r, a); sh.absarc(-a + r, a - r, r, Math.PI / 2, Math.PI, false); sh.lineTo(-a, -a + r); sh.absarc(-a + r, -a + r, r, Math.PI, Math.PI * 1.5, false);
      const geo = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: 10 }); geo.rotateX(-Math.PI / 2); geo.translate(0, -h / 2, 0); return geo; };   // a box with rounded plan corners (the rail corner guards are rounded; square boxes poked out as black corners)
    add(rbox(W2 * 2, 6, 5), body, 0, -3.1, 0);                                                           // the deck the playfield and rails sit on (its top is just under the playfield)
    add(rbox(W2 * 2 - 4, 44, 3.5), body, 0, -28, 0);                                                      // the skirt
    add(rbox(W2 * 2 - 2, 1.4, 4.4), this.matChrome, 0, -6.7, 0);                                          // a chrome trim under the deck
    add(rbox(W2 * 2 - 2, 1.0, 4.4), this.matChrome, 0, -48.6, 0);                                         // and one at the foot of the skirt
    const legH = -48 - FLOOR_Y; for (const sx of [-1, 1]) for (const sz of [-1, 1]) { add(new THREE.CylinderGeometry(3.6, 2.8, legH, 24), this.matChrome, sx * (W2 - 7), -48 + FLOOR_Y * 0 - legH / 2, sz * (W2 - 7)); add(new THREE.CylinderGeometry(3.9, 3.9, 1.2, 24), body, sx * (W2 - 7), FLOOR_Y + 0.6, sz * (W2 - 7)); }
  }
  playfieldLines() {                                               // the printed lines of the playfield: centre circle and dot, a crease in front of each goal in the seat's colour, a thin border
    const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const c = cv.getContext('2d'), u = 10.24, X = (v) => (v + 50) * u, Y = (v) => (50 - v) * u;
    c.lineCap = 'round'; c.strokeStyle = 'rgba(215,60,60,.9)'; c.lineWidth = 1.1 * u; c.beginPath(); c.arc(512, 512, 13 * u, 0, Math.PI * 2); c.stroke(); c.fillStyle = 'rgba(215,60,60,.9)'; c.beginPath(); c.arc(512, 512, 1.5 * u, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(70,110,200,.55)'; c.lineWidth = 0.7 * u; c.strokeRect(X(-47), Y(47), 94 * u, 94 * u);
    const cols = this.COLORS; for (let s = 0; s < 4; s++) { c.save(); c.translate(512, 512); c.rotate([0, -Math.PI / 2, Math.PI, Math.PI / 2][s]); c.strokeStyle = cols[s] + 'cc'; c.lineWidth = 1.0 * u; c.beginPath(); c.arc(0, 50 * u, 24 * u, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); c.restore(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, opacity: 0.85 })); m.rotation.x = -Math.PI / 2; m.position.y = 0.03; this.scene.add(m);
  }
  surface() {
    const { scene, tex } = this; tex.pin.wrapS = tex.pin.wrapT = THREE.RepeatWrapping; tex.pin.repeat.set(10, 10); tex.pin.anisotropy = 8;
    this.surfMat = new THREE.MeshPhysicalMaterial({ map: tex.pin, color: this.PROC ? 0xb0bcd0 : 0xa4b3cb, roughness: 0.6, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.04, envMap: this.env, envMapIntensity: 0.9 });
    const surf = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), this.surfMat); surf.rotation.x = -Math.PI / 2; surf.receiveShadow = true; scene.add(surf); this.surf = surf; if (this.PROC) this.playfieldLines();
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial({ map: tex.ring, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, color: 0x88ddff })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; scene.add(ring); lay(ring, 2); this.cring = ring;
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(80, 2.2), new THREE.MeshBasicMaterial({ color: 0xdcecff, side: THREE.DoubleSide })); bar.rotation.x = Math.PI / 2; bar.position.set(0, 46, -18); bar.layers.set(1); scene.add(bar); this.bar = bar;   // the overhead LED bar: seen only in the glossy top
  }
  seatsDressing() {
    const { scene, COLORS } = this; this.seat = [];
    const chrome = new THREE.MeshStandardMaterial({ color: 0xd8dde4, metalness: 1, roughness: 0.18, envMap: this.env, envMapIntensity: 1.3 }), dark = new THREE.MeshStandardMaterial({ color: 0x06080b, roughness: 0.3, metalness: 0.4, envMap: this.env });
    for (let s = 0; s < 4; s++) {
      const g = new THREE.Group(); g.rotation.y = ROT[s]; scene.add(g);
      const slot = new THREE.Mesh(new THREE.PlaneGeometry(1, RIM_W + 0.4), dark); slot.rotation.x = -Math.PI / 2; slot.position.set(0, 0.3, -50 - RIM_W / 2); g.add(slot);
      const gate = this.PROC ? null : this.clone('gate'); if (gate) { const k = (this.GATE_W || 21) / gate.userData.size.x; gate.scale.setScalar(k); gate.position.set(0, 0.2, -50 - RIM_W * 0.55); gate.traverse((c) => { if (c.isMesh) { c.material = c.material.clone(); c.material.envMap = this.env; c.material.envMapIntensity = 2.4; c.castShadow = true; } }); g.add(gate); }
      if (this.PROC) { const c0 = new THREE.Color(COLORS[s]); slot.material = new THREE.MeshStandardMaterial({ color: c0.clone().multiplyScalar(0.05), emissive: c0.clone().multiplyScalar(0.025), roughness: 0.6, metalness: 0.1 }); }   // the goal reads as a hole: a dark slot, the seat's colour only as a thin lit lip (the led strip)
      const tray = new THREE.Mesh(new THREE.PlaneGeometry(1, 5), dark); tray.rotation.x = -Math.PI / 2; tray.position.set(0, 0.04, -47.5); g.add(tray);
      const ledMat = new THREE.MeshBasicMaterial({ color: COLORS[s], transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
      const led = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.1), ledMat); led.rotation.x = -Math.PI / 2; led.position.set(0, 0.09, -49.4); g.add(led); lay(led, 2);
      const rim = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), ledMat.clone()); rim.rotation.x = -Math.PI / 2; rim.position.set(0, RIM_Y + 0.14, -51.5); rim.scale.set(100, 1.1, 1); g.add(rim); lay(rim, 2);
      const rails = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 2.2), chrome); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.07, -48.9); g.add(m); lay(m, 1); return m; });
      if (this.PROC) tray.material = new THREE.MeshBasicMaterial({ visible: false });   // no dark strip in front of the goal
      let blocks = null;
      if (this.PROC) {   // the rail on each side of the goal: a real block (scaled like the flat strips were), a chrome edge, the seat's colour as a lit line on its top
        rails.forEach((m) => { m.visible = false; });
        blocks = [0, 1].map(() => { const b = new THREE.Group(), body2 = new THREE.Mesh(new THREE.BoxGeometry(1, RIM_Y + 6, RIM_W), this.matRail); body2.position.set(0, (RIM_Y - 6) / 2, -50 - RIM_W / 2); body2.castShadow = body2.receiveShadow = true; b.add(body2);
          const edge = new THREE.Mesh(new THREE.BoxGeometry(1, 0.7, 1.4), this.matChrome); edge.position.set(0, RIM_Y + 0.05, -50.7); b.add(edge); const lit = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.0), rim.material); lit.rotation.x = -Math.PI / 2; lit.position.set(0, RIM_Y + 0.42, -54.5); b.add(lit); lay(lit, 2); lay(b, 1); g.add(b); return b; });
        rim.visible = false;
      }
      this.seat.push({ g, slot, tray, led, rim, rails, ledMat, gate, blocks });
    }
    for (const [cx, cy] of [[0, 0], [100, 0], [100, 100], [0, 100]]) { const [x, z] = this.t3(cx, cy), R = this.RULES.bumper;
      if (this.PROC) { const sx = Math.sign(x) || 1, sz = Math.sign(z) || 1, pt = [], P = (u, v) => pt.push([sx * (50 + u), -sz * (50 + v)]);   // in the table's plane; u, v run outward from the field corner
        P(-R, RIM_W); P(-R, 0); for (let i = 1; i <= 18; i++) { const a2 = Math.PI + i / 18 * Math.PI / 2; P(R * Math.cos(a2), R * Math.sin(a2)); } P(RIM_W, -R); P(RIM_W, RIM_W - 5); for (let i = 1; i <= 8; i++) { const a2 = i / 8 * Math.PI / 2; P(RIM_W - 5 + 5 * Math.cos(a2), RIM_W - 5 + 5 * Math.sin(a2)); }
        const sh = new THREE.Shape(pt.map(([px, py]) => new THREE.Vector2(px, py))), geo = new THREE.ExtrudeGeometry(sh, { depth: RIM_Y + 6, bevelEnabled: false }); geo.rotateX(-Math.PI / 2); geo.translate(0, -6, 0);
        const guard = new THREE.Mesh(geo, this.matRail); guard.castShadow = guard.receiveShadow = true; scene.add(guard); lay(guard, 1); continue; }
      const b = new THREE.Mesh(new THREE.CylinderGeometry(R, R + 0.6, 3.4, 48), new THREE.MeshStandardMaterial({ color: 0x3a4150, roughness: 0.35, metalness: 0.6, envMap: this.env, envMapIntensity: 0.8 })); b.position.set(x, 1.7, z); b.castShadow = b.receiveShadow = true; scene.add(b); lay(b, 1);
      const cap = new THREE.Mesh(new THREE.RingGeometry(R - 1.4, R, 48), chrome); cap.rotation.x = -Math.PI / 2; cap.position.set(x, 3.45, z); scene.add(cap); }
  }
  scoreboards() {                                                   // a lit plate per seat: the plate picture + digits drawn with the Pixel font as a texture
    const { scene, COLORS, tex } = this; this.board = [];
    let housing = null; if (this.PROC) {   // ONE scoreboard over the far side: a housing on two posts, four screens side by side
      housing = new THREE.Group(); housing.position.set(0, RIM_Y + 15, -63); housing.rotation.x = -0.18; scene.add(housing); this.scoreP = housing;
      const dark = new THREE.MeshStandardMaterial({ color: 0x0f1428, roughness: 0.4, metalness: 0.4, envMap: this.env, envMapIntensity: 0.6 }); const frame = new THREE.Mesh(new THREE.BoxGeometry(94, 13, 2.6), dark); frame.castShadow = true; housing.add(frame);
      for (const sx of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 20, 12), this.matChrome); post.position.set(sx * 44, -9, -0.5); post.rotation.x = 0.18; housing.add(post); }
    }
    for (let s = 0; s < 4; s++) {
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 13), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false })); const g = new THREE.Group();
      if (housing) { m.geometry = new THREE.PlaneGeometry(22, 11); m.position.set((s - 1.5) * 23, 0, 1.4); housing.add(m); lay(m, 2); this.board.push({ cv, tx, key: '', m }); continue; }
      const [x, z] = this.t3(...this.toWorld(s, 50, -17, 100)); g.position.set(x, RIM_Y + 5.8, z); g.rotation.y = ROT[s]; m.rotation.x = -0.62; g.add(m); scene.add(g); lay(m, 2); this.board.push({ cv, tx, key: '', m });
    }
  }
  drawBoard(s, name, pts, lives, alive, max) {
    const b = this.board[s], key = name + '|' + pts + '|' + lives + '|' + alive; if (b.key === key) return; b.key = key; const c = b.cv.getContext('2d'), col = this.COLORS[s];
    c.clearRect(0, 0, 256, 128); c.imageSmoothingEnabled = false; if (this.tex.plateImg) c.drawImage(this.tex.plateImg, 0, 0, 256, 128); else { c.fillStyle = '#1b130e'; c.fillRect(0, 0, 256, 128); }
    c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(14, 14, 228, 102);
    c.textAlign = 'center'; c.font = "bold 26px AHPixel, monospace"; c.fillStyle = alive ? col : '#6a6a6a'; c.fillText(String(name).slice(0, 12).toUpperCase(), 128, 40);
    c.font = "bold 54px AHPixel, monospace"; c.fillStyle = '#ffe9a8'; c.shadowColor = col; c.shadowBlur = 10; c.fillText(String(pts).padStart(2, '0'), 128, 88); c.shadowBlur = 0;
    for (let i = 0; i < max; i++) { const w = 192 / max - 8, x = 32 + i * (192 / max); c.fillStyle = '#000'; c.fillRect(x - 2, 95, w + 4, 18); c.fillStyle = i < lives ? col : '#3a3a3a'; c.fillRect(x, 97, w, 14); if (i < lives) { c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(x, 97, w, 3); } }
    b.tx.needsUpdate = true;
  }
  particles() {
    const { scene } = this; this.NS = 200; this.NT = 4 * 16;
    const mk = (n) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('col', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('sz', new THREE.BufferAttribute(new Float32Array(n).fill(2), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 400);
      const m = new THREE.ShaderMaterial({ vertexShader: POINT_VS, fragmentShader: POINT_FS, uniforms: { sc: { value: 400 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); const p = new THREE.Points(g, m); p.frustumCulled = false; scene.add(p); lay(p, 2); return p; };
    this.sparks = mk(this.NS); this.sp = Array.from({ length: this.NS }, () => ({ l: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, c: [1, 1, 1] })); this.spi = 0;
    this.trail = mk(this.NT); this.th = new Map();
    this.flash = Array.from({ length: 8 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.tex.ring, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); m.rotation.x = -Math.PI / 2; m.position.y = 0.2; m.visible = false; scene.add(m); lay(m, 2); return { m, l: 0, k: 1 }; }); this.fi = 0;
  }
  burst(x, y, z, n, col, spd = 22, up = 12) {
    const c = new THREE.Color(col); for (let i = 0; i < n; i++) { const p = this.sp[this.spi++ % this.NS], a = Math.random() * 6.283, v = spd * (0.3 + Math.random());
      p.l = 0.35 + Math.random() * 0.4; p.x = x; p.y = y; p.z = z; p.vx = Math.cos(a) * v; p.vz = Math.sin(a) * v; p.vy = Math.random() * up; p.c = [c.r * SPARK_GAIN, c.g * SPARK_GAIN, c.b * SPARK_GAIN]; }
  }
  hit(tx, ty, power, seat, wall) {
    this.hitT = 1;                                                   // the puck's white rim dims while a contact flash is up                                  // a puck contact: flash ring + sparks, in the toucher's colour
    const [x, z] = this.t3(tx, ty), col = seat >= 0 ? this.COLORS[seat] : '#cfe6ff', f = this.flash[this.fi++ % this.flash.length]; f.l = 1; f.k = 6 + power * 12; f.m.visible = true; f.m.position.set(x, 0.2, z); f.m.material.color.set(col);
    this.burst(x, 1.5, z, wall ? 6 : 8 + Math.round(power * 14), col, wall ? 14 : 24);
  }
  goal(seat, own) {                                                 // seat = who conceded
    if (seat < 0) return; const [gx, gz] = this.t3(...this.toWorld(seat, 50, 1, 100)); this.burst(gx, 3, gz, 70, this.COLORS[seat], 38, 22); this.led[seat] = 1; this.roomPulse = 1;
    for (const r of this.rooms) r.userData.hop = 1; this.onGoalTint && this.onGoalTint(seat);
  }
  glowInit() {
    const { renderer } = this; this.gq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); this.gs = new THREE.Scene(); this.gc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.gs.add(this.gq); this.gq.frustumCulled = false;
    this.blur = new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: BLUR_FS, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false });
    this.comp = new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: 'uniform sampler2D t; uniform float k; varying vec2 vUv; uniform float cap; void main(){ vec3 g = texture2D(t, vUv).rgb * k; g *= min(1., cap / max(max(max(g.r, g.g), g.b), 1e-4)); gl_FragColor = vec4(g, 1.);\n#include <colorspace_fragment>\n }', uniforms: { t: { value: null }, k: { value: 1.1 }, cap: { value: GLOW_CAP } }, blending: THREE.AdditiveBlending, transparent: true, depthTest: false, depthWrite: false });
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true }; this.ga = new THREE.WebGLRenderTarget(8, 8, o); this.gb = new THREE.WebGLRenderTarget(8, 8, { ...o, depthBuffer: false });
  }
  mirrorInit() {
    this.mrt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType }); this.mcam = new THREE.PerspectiveCamera(); this.tMat = new THREE.Matrix4();
    this.mmat = new THREE.ShaderMaterial({ vertexShader: MIRROR_VS, fragmentShader: MIRROR_FS, uniforms: { tMap: { value: this.mrt.texture }, tMat: { value: this.tMat }, k: { value: 0.55 } }, transparent: true, depthWrite: false });
    this.mir = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), this.mmat); this.mir.rotation.x = -Math.PI / 2; this.mir.position.y = 0.02; this.mir.renderOrder = 1; this.scene.add(this.mir);
  }
  setTier(n, init) {
    this.tier = n; const { renderer } = this, dpr = devicePixelRatio || 1; renderer.setPixelRatio(Math.min([1, 1.25, 2][n], dpr)); this.blurN = n >= 2 ? 2 : 1; renderer.shadowMap.enabled = n >= 2; renderer.shadowMap.type = THREE.PCFSoftShadowMap; this.key.castShadow = n >= 2;
    this.mir.visible = n >= 1; this.glowOn = n >= 1; this.seatLights.forEach((l) => { l.visible = n >= 1; }); this.surfMat.envMapIntensity = n >= 1 ? 0.9 : 1.4; this.surfMat.clearcoat = n >= 1 ? 1 : 0.4;
    this.scene.traverse((o) => { if (o.material && o.material.isMeshStandardMaterial) o.material.needsUpdate = true; });
    const X = new URLSearchParams(location.search).get('x') || ''; if (X.includes('s')) { renderer.shadowMap.enabled = false; this.key.castShadow = false; } if (X.includes('m')) this.mir.visible = false; if (X.includes('g')) this.glowOn = false;   // debug: measure what each effect costs
    if (n === 0 && !init) { try { localStorage.setItem('ah-low', '1'); } catch (e) {} }
    this.size && this.size(); document.body.dataset.tier = n;
  }
  size(w, h) {
    if (w) { this.W = w; this.H = h; } const { renderer } = this, pr = renderer.getPixelRatio(), cw = Math.max(8, Math.round(this.W * pr)), ch = Math.max(8, Math.round(this.H * pr));
    this.mrt.setSize(Math.round(cw * (this.tier >= 2 ? 0.6 : 0.35)), Math.round(ch * (this.tier >= 2 ? 0.6 : 0.35))); const q = this.tier >= 2 ? 0.3 : 0.15; this.ga.setSize(Math.round(cw * q), Math.round(ch * q)); this.gb.setSize(Math.round(cw * q), Math.round(ch * q));
    this.blur.uniforms.d.value.set(1 / this.ga.width, 1 / this.ga.height); this.ptsc = ch / 2 / Math.tan(0.5 * this.camera.fov * Math.PI / 180) * 0; this.sparks.material.uniforms.sc.value = this.trail.material.uniforms.sc.value = ch / (2 * Math.tan(this.camera.fov * Math.PI / 360));
  }
  camFit(aspect) {                                                  // distance at which the whole table (and the boards) fits the frame, at the chosen lower 3/4 angle
    const key = aspect.toFixed(3) + (this.H < 480 ? 's' : ''); if (this.fit[key]) return this.fit[key]; const por = aspect < 1.1, wide = aspect > 1.25, el = por ? 1.15 : wide ? (this.H < 480 ? 0.66 : 0.98) : 0.64, vf = por ? 50 : 34, c = new THREE.PerspectiveCamera(vf, aspect, 1, 900);
    const pts = []; for (const x of [-58, 58]) for (const z of [-58, 58]) for (const y of wide || por ? [-2, RIM_Y + 1] : [-4, RIM_Y + 1, 18]) pts.push(new THREE.Vector3(x, y, z)); if (!wide && !por) for (const x of [-14, 14]) pts.push(new THREE.Vector3(x, RIM_Y + 10, -66)); if (this.PROC && !por) for (const x of [-47, 47]) pts.push(new THREE.Vector3(x, RIM_Y + 22, -63));   // upright: only the table itself must fit; the scoreboard may leave the top of the picture
    const mx = por ? 0.985 : wide ? 0.99 : 0.9, my = por ? 0.95 : wide ? 0.99 : 0.88; let lo = 40, hi = 600, aim = new THREE.Vector3(0, 0, por ? -14 : wide ? 0 : 4);
    for (let i = 0; i < 22; i++) { const d = (lo + hi) / 2; c.position.set(0, aim.y + Math.sin(el) * d, aim.z + Math.cos(el) * d); c.lookAt(aim); c.updateMatrixWorld(); c.updateProjectionMatrix(); let ok = true; for (const p of pts) { const v = p.clone().project(c); if (Math.abs(v.x) > mx || Math.abs(v.y) > my) { ok = false; break; } } if (ok) hi = d; else lo = d; }
    return (this.fit[key] = { d: hi, el, vf, aim });
  }
  place(dt) {
    const f = this.camFit(this.camera.aspect), cam = this.camera, k = this.sk || [0, 0, 0];
    cam.fov = f.vf; cam.position.set(k[0], f.aim.y + Math.sin(f.el) * f.d + k[1], f.aim.z + Math.cos(f.el) * f.d + k[2]); cam.lookAt(f.aim); cam.updateProjectionMatrix();
  }
  update(t, dt, S) {
    this.t = t; const R = this.RULES; this.blinkUpdate(t);
    for (let s = 0; s < 4; s++) {
      const st = this.seat[s], alive = S ? S.alive[s] : true, gh = S && alive ? S.goalHalf(s) : 0; this.led[s] = Math.max(0, this.led[s] - dt * 1.6); const pulse = 0.55 + 0.25 * Math.sin(t * 2.2 + s * 1.7) + this.led[s] * 0.9;
      st.slot.scale.x = st.led.scale.x = st.tray.scale.x = Math.max(0.001, 2 * gh); st.slot.visible = st.tray.visible = st.led.visible = alive; if (st.gate) st.gate.visible = alive; st.ledMat.opacity = alive ? Math.min(1.4, pulse) : 0.1; st.rim.material.opacity = (alive ? 0.22 : 0.06) + this.led[s] * 0.8;
      const seg = [[-50, -gh], [gh, 50]]; if (st.blocks) st.blocks.forEach((m, k) => { const [a, b] = seg[k], len = Math.max(0.001, b - a); m.visible = len > 0.5; m.scale.x = len; m.position.x = (a + b) / 2; }); if (!st.blocks) st.rails.forEach((m, k) => { const [a, b] = seg[k], len = Math.max(0.001, b - a); m.visible = len > 0.5; m.scale.x = len; m.position.x = (a + b) / 2; });
      this.seatLights[s].intensity = (alive ? 26 : 4) + this.led[s] * 100;
    }
    this.cring.rotation.z = t * 0.2; this.roomPulse = Math.max(0, (this.roomPulse || 0) - dt * 1.8); this.roomLight.intensity = this.roomPulse * 700;
    for (const r of this.rooms) { const h = r.userData.hop = Math.max(0, (r.userData.hop || 0) - dt * 2.4); r.position.y = FLOOR_Y + Math.abs(Math.sin(h * 9)) * h * 3.5; }
    // sparks
    const P = this.sparks.geometry.attributes, pos = P.position.array, col = P.col.array;
    this.sp.forEach((p, i) => { if (p.l > 0) { p.l -= dt; p.x += p.vx * dt; p.z += p.vz * dt; p.vy -= 60 * dt; p.y = Math.max(0.3, p.y + p.vy * dt); if (p.y <= 0.3) p.vy *= -0.3; const k = Math.max(0, p.l * 2); pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; col[i * 3] = p.c[0] * k; col[i * 3 + 1] = p.c[1] * k; col[i * 3 + 2] = p.c[2] * k; } else { col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0; } });
    P.position.needsUpdate = P.col.needsUpdate = true;
    this.hitT = Math.max(0, (this.hitT || 0) - dt * 4);
    for (const f of this.flash) if (f.l > 0) { f.l -= dt * 4; f.m.visible = f.l > 0; f.m.scale.setScalar(f.k * (1.2 - f.l * 0.9)); f.m.material.opacity = Math.max(0, f.l) * FLASH_MAX; }
    // puck trail: the last 16 positions of each puck, in the colour of the last seat to touch it
    if (S) { const T = this.trail.geometry.attributes, tp = T.position.array, tc = T.col.array, ts = T.sz.array; S.pucks.forEach((q, i) => { if (i > 3) return; let h = this.th.get(q); if (!h) { h = []; this.th.set(q, h); } const [x, z] = this.t3(q.x, q.y); if (!h.length || Math.hypot(h[0][0] - x, h[0][1] - z) > 0.7) { h.unshift([x, z]); if (h.length > 16) h.pop(); }
        const c = new THREE.Color(q.last >= 0 ? this.COLORS[q.last] : '#cfe6ff').lerp(new THREE.Color(0xffffff), 0.15), sp = Math.min(1, Math.hypot(q.vx, q.vy) / 70);
        for (let j = 0; j < 16; j++) { const k = i * 16 + j, e = h[j]; if (e) { tp[k * 3] = e[0]; tp[k * 3 + 1] = 0.8; tp[k * 3 + 2] = e[1]; const a = (1 - j / 16) * sp * 0.3; tc[k * 3] = c.r * a; tc[k * 3 + 1] = c.g * a; tc[k * 3 + 2] = c.b * a; ts[k] = 1.15 * (1 - j / 22); } else { tc[k * 3] = tc[k * 3 + 1] = tc[k * 3 + 2] = 0; } } });
      for (let i = S.pucks.length; i < 4; i++) for (let j = 0; j < 16; j++) { const k = i * 16 + j; tc[k * 3] = tc[k * 3 + 1] = tc[k * 3 + 2] = 0; }
      for (const q of [...this.th.keys()]) if (!S.pucks.includes(q)) this.th.delete(q); T.position.needsUpdate = T.col.needsUpdate = T.sz.needsUpdate = true; }
  }
  mirrorPass() {
    const cam = this.camera, m = this.mcam, p = cam.position; m.position.set(p.x, -p.y, p.z); const look = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    m.up.set(up.x, -up.y, up.z); m.lookAt(m.position.x + look.x, m.position.y - look.y, m.position.z + look.z); m.aspect = cam.aspect; m.fov = cam.fov; m.near = cam.near; m.far = cam.far; m.updateProjectionMatrix(); m.updateMatrixWorld(); m.layers.set(1);
    this.tMat.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    const r = this.renderer, was = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; this.mir.visible = false; this.bar.layers.set(1); r.setRenderTarget(this.mrt); r.clear(); r.render(this.scene, m); r.setRenderTarget(null); this.mir.visible = true; r.shadowMap.autoUpdate = was;
  }
  glowPass() {
    const r = this.renderer, cam = this.camera, bg = this.scene.background, mask = cam.layers.mask; this.scene.background = null; cam.layers.set(2); this.mir.visible = false; const cc = new THREE.Color(); r.getClearColor(cc); const ca = r.getClearAlpha(); r.setClearColor(0x000000, 1);
    r.setRenderTarget(this.ga); r.clear(); r.render(this.scene, cam); r.setClearColor(cc, ca); cam.layers.mask = mask; this.scene.background = bg; this.mir.visible = true;
    const q = this.gq, ao = r.autoClear; r.autoClear = true;
    for (let i = 0; i < this.blurN; i++) { q.material = this.blur; this.blur.uniforms.t.value = this.ga.texture; this.blur.uniforms.d.value.set(1.2 * (i + 1) / this.ga.width, 0); r.setRenderTarget(this.gb); r.render(this.gs, this.gc); this.blur.uniforms.t.value = this.gb.texture; this.blur.uniforms.d.value.set(0, 1.2 * (i + 1) / this.ga.height); r.setRenderTarget(this.ga); r.render(this.gs, this.gc); }
    r.autoClear = ao; r.setRenderTarget(null);
  }
  render(dt) {
    const r = this.renderer, t0 = performance.now(); this.place(dt);
    const fc = this.fc = (this.fc || 0) + 1; if (this.tier >= 1 && this.mir.visible && (fc % 2 === 0 || !this.mirDone)) { this.mirrorPass(); this.mirDone = true; }   // reflection refreshed every 2nd frame (cost cut, 12-21)
    r.setRenderTarget(null); r.render(this.scene, this.camera);
    if (this.tier >= 1 && this.glowOn) { if (this.tier >= 2 || fc % 2 === 1 || !this.gDone) { this.glowPass(); this.gDone = true; } this.gq.material = this.comp; this.comp.uniforms.t.value = this.ga.texture; this.comp.uniforms.k.value = this.tier >= 2 ? 0.5 : 0.4; const ao = r.autoClear; r.autoClear = false; r.render(this.gs, this.gc); r.autoClear = ao; }
    this.cpu = performance.now() - t0;
  }
  tick(frameMs) {                                                  // adaptive quality: the median of 90 frame times above BUDGET drops one tier (never back up)
    if (frameMs > 250) return; this.ft.push(frameMs); this.frames++; if (this.ft.length < 90) return;
    const a = this.ft.slice().sort((x, y) => x - y), med = a[45], p95 = a[85]; this.stats.push({ tier: this.tier, med: +med.toFixed(2), p95: +p95.toFixed(2) }); this.ft = [];
    if (med > BUDGET && this.tier > 0 && !new URLSearchParams(location.search).get('tier')) this.setTier(this.tier - 1);
  }
}
