// Saltwater Slam in 3D: squat big-headed cartoon athletes, toon shaded with ink outlines, on a toy beach.
// three.js r128 from ../three.min.js (global THREE). Draws the match core.js is playing; it changes nothing in it.
import {L, D, NET, BALL_R, whenAt} from './core.js';

const T = window.THREE, INK = 0x26160e;
let renderer, scene, camera, grad, W = 1, H = 1, portrait = false;
let ball, ballGlow, ballShadow, marker, rigs = [], rigKey = null, crowd = [], sea, seaGeo, clouds = [], gulls = [], palms = [];

const mats = new Map();
function toon(col) {
  const k = String(col);
  if (!mats.has(k)) mats.set(k, new T.MeshToonMaterial({color: new T.Color(col), gradientMap: grad}));
  return mats.get(k);
}
const inkMats = new Map();
function inkMat(w) {
  if (!inkMats.has(w)) {
    const m = new T.MeshBasicMaterial({color: INK, side: T.BackSide});
    m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${w.toFixed(4)};`); };
    m.customProgramCacheKey = () => 'ink' + w;
    inkMats.set(w, m);
  }
  return inkMats.get(w);
}
function part(geo, col, parent, x = 0, y = 0, z = 0, ink = 0.035) {
  const m = new T.Mesh(geo, toon(col));
  m.position.set(x, y, z);
  if (ink) m.add(new T.Mesh(geo, inkMat(ink)));
  parent.add(m);
  return m;
}
const sph = (r, a = 20, b = 14) => new T.SphereGeometry(r, a, b);
// a smooth pill from y=0 down to y=-len, r0 wide at the top and r1 at the bottom
function pill(len, r0, r1 = r0) {
  const pts = [], n = 6;
  for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI / 2; pts.push(new T.Vector2(Math.cos(a) * r1 + 1e-4, -len + Math.sin(a) * r1)); }
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; pts.push(new T.Vector2(Math.cos(a) * r0 + 1e-4, Math.sin(a) * r0)); }
  const g = new T.LatheGeometry(pts, 14); g.computeVertexNormals(); return g;
}
function canvasTex(w, h, fn) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  fn(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.anisotropy = 4; return t;
}

// ---------- faces: drawn once per expression, worn on the front of the head ----------
const faces = {};
function faceTex(kind) {
  if (faces[kind]) return faces[kind];
  return faces[kind] = canvasTex(256, 256, (g) => {
    g.strokeStyle = g.fillStyle = '#1b0f09'; g.lineCap = 'round'; g.lineJoin = 'round';
    const eye = (x) => {
      if (kind === 'dizzy') { g.lineWidth = 11; g.beginPath(); g.moveTo(x - 20, 82); g.lineTo(x + 20, 122); g.moveTo(x + 20, 82); g.lineTo(x - 20, 122); g.stroke(); return; }
      if (kind === 'happy') { g.lineWidth = 13; g.beginPath(); g.arc(x, 112, 25, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); return; }
      g.beginPath(); g.ellipse(x, 104, 21, 34, 0, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 7, 88, 9, 0, 7); g.fill(); g.fillStyle = '#1b0f09';
    };
    eye(84); eye(172);
    g.lineWidth = 17;   // the eyebrows do most of the acting
    const tilt = {calm: 8, effort: 26, shout: 30, sad: -22, dizzy: -14, happy: -4}[kind];
    g.beginPath(); g.moveTo(48, 50 - tilt); g.lineTo(112, 50 + tilt); g.moveTo(208, 50 - tilt); g.lineTo(144, 50 + tilt); g.stroke();
    g.lineWidth = 11; g.beginPath();
    if (kind === 'shout' || kind === 'happy') {
      g.moveTo(84, 178); g.quadraticCurveTo(128, 162, 172, 178); g.quadraticCurveTo(128, 262, 84, 178); g.closePath(); g.fillStyle = '#7a1420'; g.fill(); g.stroke();
    } else if (kind === 'effort') {
      g.rect(88, 184, 80, 36); g.fillStyle = '#fff'; g.fill(); g.stroke(); g.beginPath(); g.moveTo(88, 202); g.lineTo(168, 202); g.moveTo(128, 184); g.lineTo(128, 220); g.lineWidth = 6; g.stroke();
    } else if (kind === 'sad' || kind === 'dizzy') { g.arc(128, 230, 40, Math.PI * 1.2, Math.PI * 1.8); g.stroke(); }
    else { g.arc(128, 160, 50, Math.PI * 0.25, Math.PI * 0.75); g.stroke(); }
    g.fillStyle = 'rgba(235,90,80,.35)';
    for (const x of [38, 218]) { g.beginPath(); g.ellipse(x, 160, 27, 17, 0, 0, 7); g.fill(); }
  });
}

// ---------- one athlete ----------
function buildRig(look, team) {
  const root = new T.Group(), tilt = new T.Group();
  root.add(tilt);
  const hips = new T.Group(); hips.position.y = 0.72; tilt.add(hips);
  const skin = look.skin;
  part(pill(0.2, 0.33, 0.35), team.trim, hips, 0, 0.12, 0);                 // shorts
  const torso = new T.Group(); torso.position.y = 0.1; hips.add(torso);
  part(pill(0.34, 0.37, 0.33), team.top, torso, 0, 0.42, 0);                 // jersey
  const head = new T.Group(); head.position.y = 0.72; torso.add(head);
  const R = 0.56, hc = new T.Group(); hc.position.y = R * 0.78; head.add(hc);
  part(sph(R, 28, 20), skin, hc, 0, 0, 0, 0.042);
  for (const s of [-1, 1]) part(sph(0.13), skin, hc, -0.04, -0.06, s * R, 0.03);
  part(sph(0.085), skin, hc, R + 0.02, -0.13, 0, 0.028);                     // nose
  const face = new T.Mesh(new T.SphereGeometry(R * 1.012, 24, 18, Math.PI - 0.92, 1.84, 0.78, 1.5),
    new T.MeshBasicMaterial({map: faceTex('calm'), transparent: true, depthWrite: false}));
  hc.add(face);
  const hair = look.hair, cut = look.cut;
  const cap = (col, open = 1.12) => {   // a shell of hair over the crown, tipped back off the face
    const m = part(new T.SphereGeometry(R * 1.07, 24, 14, 0, Math.PI * 2, 0, open), col, hc, -0.03, 0.02, 0, 0.03);
    m.rotation.z = 0.5; m.material = m.material.clone(); m.material.side = T.DoubleSide; return m;
  };
  if (cut === 'spike') {
    cap(hair);
    for (let i = 0; i < 7; i++) {
      const a = -0.55 + i * 0.36, z = (i % 2 ? 0.2 : -0.2);
      const c = part(new T.ConeGeometry(0.17, 0.5, 9), hair, hc, -Math.sin(a) * R * 1.1, Math.cos(a) * R * 1.1, z, 0.028);
      c.rotation.z = a;
    }
  } else if (cut === 'bun') {
    cap(hair, 1.3);
    part(sph(0.27), hair, hc, -R * 0.72, R * 0.95, 0, 0.03);
  } else if (cut === 'bob') {
    cap(hair, 1.5);
    for (const s of [-1, 1]) part(pill(0.42, 0.22, 0.25), hair, hc, -0.12, 0.05, s * R * 0.98, 0.03);
    part(pill(0.42, 0.3, 0.34), hair, hc, -R * 0.85, 0.05, 0, 0.03);
  } else if (cut === 'flat') {
    cap(hair);
    part(new T.CylinderGeometry(R * 0.9, R * 0.8, 0.5, 18), hair, hc, -0.08, R * 0.95, 0, 0.03).rotation.z = 0.12;
  } else if (cut === 'cap') {
    cap(team.trim, 1.18);
    const brim = part(new T.CylinderGeometry(0.42, 0.42, 0.07, 20), team.trim, hc, R * 0.98, R * 0.42, 0, 0.028);
    brim.rotation.z = -0.18; brim.scale.z = 1.15;
  } else {   // bald, with a headband
    const b = part(new T.TorusGeometry(R * 0.93, 0.085, 10, 28), team.top, hc, 0, R * 0.48, 0, 0);
    b.rotation.x = Math.PI / 2;
  }
  const limb = (parent, x, y, z, upper, lower, r, colU, colL) => {
    const a = new T.Group(); a.position.set(x, y, z); parent.add(a);
    part(pill(upper, r, r * 0.92), colU, a);
    const b = new T.Group(); b.position.y = -upper; a.add(b);
    part(pill(lower, r * 0.92, r), colL, b);
    return [a, b];
  };
  const arms = [], legs = [];
  for (const s of [1, -1]) {   // index 0 is the side nearest the camera when facing right
    const [a, b] = limb(torso, 0, 0.5, s * 0.45, 0.3, 0.28, 0.125, skin, skin);
    part(sph(0.2), skin, b, 0, -0.42, 0, 0.032);                              // big mitts
    part(sph(0.19), team.top, a, 0, -0.02, 0, 0.03);                          // sleeve
    arms.push([a, b]);
    const [c, d] = limb(hips, 0, 0, s * 0.2, 0.3, 0.3, 0.15, team.trim, skin);
    const foot = part(sph(0.22), 0xfff6e0, d, 0.12, -0.36, 0, 0.032);
    foot.scale.set(1.45, 0.75, 0.95);
    legs.push([c, d]);
  }
  const tag = new T.Mesh(new T.ConeGeometry(0.22, 0.36, 4), new T.MeshBasicMaterial({color: 0xffcc33}));
  tag.add(new T.Mesh(tag.geometry, inkMat(0.04)));
  tag.rotation.x = Math.PI; root.add(tag);
  const shadow = new T.Mesh(new T.CircleGeometry(0.62, 24), new T.MeshBasicMaterial({color: 0x46280a, transparent: true, opacity: 0.3, depthWrite: false}));
  shadow.rotation.x = -Math.PI / 2;
  scene.add(root, shadow);
  return {root, tilt, hips, torso, head, face, arms, legs, tag, shadow, kind: 'calm', yaw: null};
}

function poseRig(r, p, m, t) {
  const dir = p.team ? -1 : 1, sp = Math.hypot(p.vx, p.vz), tt = t + p.i * 1.7;
  let lean = -0.08, hipY = 0.72, tiltZ = 0, lift = 0, nod = 0, face = 'calm';
  let a0 = 0.45, a1 = 0.3, e0 = 0.7, e1 = 0.7, l0 = 0.18, l1 = -0.18, k0 = -0.3, k1 = -0.3, snap = 16;
  const act = p.poseT < 0.42 ? p.pose : null;
  if (p.state === 'dive') {
    const q = Math.min(1, p.st * 6); tiltZ = -1.3 * q; lift = 0.35 * q; a0 = a1 = 3.0; e0 = e1 = 0.05; l0 = -0.3; l1 = -0.6; nod = 0.5; face = 'effort';
  } else if (p.state === 'getup') {
    tiltZ = -1.3 * (1 - p.st / 0.38); lift = 0.3 * (1 - p.st / 0.38); face = 'effort';
  } else if (p.state === 'down') {
    tiltZ = 1.45; lift = 0.42; a0 = 2.2; a1 = 2.5; l0 = 0.7; l1 = 0.35; k0 = -0.5; face = 'dizzy';
  } else if (act === 'bump' || act === 'dig' || act === 'free' || act === 'shank' || act === 'crush') {
    const k = Math.sin(Math.min(1, p.poseT / 0.3) * Math.PI * 0.5);
    lean = -0.35 + 0.2 * k; hipY = 0.56 + 0.14 * k; a0 = a1 = 0.9 + 1.0 * k; e0 = e1 = 0.05;
    l0 = 0.75; l1 = 0.25; k0 = -1.0; k1 = -0.9; face = 'effort'; snap = 28;
  } else if (act === 'set') {
    a0 = a1 = 2.75; e0 = e1 = 0.5; nod = 0.3; face = 'effort'; snap = 28;
  } else if (act === 'spike' || act === 'super' || act === 'serve') {
    const k = Math.min(1, p.poseT / 0.16);
    a0 = 3.4 - k * 2.6; e0 = 0.1; a1 = 0.6; e1 = 0.9; lean = 0.15 - 0.55 * k; l0 = -0.2; l1 = -0.55; k0 = -1.2; k1 = -1.3; face = 'shout'; snap = 40;
  } else if (act === 'block') {
    a0 = a1 = 2.95; e0 = e1 = 0.08; face = 'shout'; snap = 30;
  } else if (p.state === 'jump') {
    if (Math.abs(p.x) < 1.7 && m.poss !== p.team) { a0 = a1 = 2.95; e0 = e1 = 0.1; }
    else { a0 = 3.5; e0 = 0.7; a1 = 1.9; e1 = 0.2; lean = 0.22; }
    l0 = 0.35; l1 = -0.3; k0 = -1.2; k1 = -1.3; face = 'effort';
  } else if (p.state === 'run') {
    const ph = tt * (7 + sp), c = Math.sin(ph);
    hipY = 0.72 + Math.abs(Math.cos(ph)) * 0.1; lean = -0.22;
    l0 = c * 1.0; l1 = -c * 1.0; k0 = -0.9 + c * 0.5; k1 = -0.9 - c * 0.5; a0 = -c * 1.1; a1 = c * 1.1; e0 = e1 = 1.1;
  } else {
    const b = Math.sin(tt * 2.6);
    hipY = 0.72 + b * 0.025; a0 += b * 0.06; a1 += b * 0.06;
    if (m.phase === 'point' || m.phase === 'over') {
      if (m.wonBy === p.team) { a0 = 2.6 + Math.sin(tt * 9) * 0.3; a1 = 2.6 - Math.sin(tt * 9) * 0.3; e0 = e1 = 0.3; hipY += Math.abs(Math.sin(tt * 7)) * 0.22; face = 'happy'; }
      else { a0 = a1 = 0.1; e0 = e1 = 0.1; lean = -0.35; nod = -0.35; face = 'sad'; }
    }
  }
  if (r.kind !== face) { r.kind = face; r.face.material.map = faceTex(face); }
  const s = r.smooth || (r.smooth = {}), k = 1 - Math.exp(-snap * r.dt);
  const to = (key, v) => (s[key] = s[key] === undefined ? v : s[key] + (v - s[key]) * k);
  r.tilt.rotation.z = to('tilt', tiltZ); r.tilt.position.y = to('lift', lift);
  r.hips.position.y = to('hipY', hipY); r.torso.rotation.z = to('lean', lean); r.head.rotation.z = to('nod', nod);
  r.arms[0][0].rotation.z = to('a0', a0); r.arms[0][1].rotation.z = to('e0', e0);
  r.arms[1][0].rotation.z = to('a1', a1); r.arms[1][1].rotation.z = to('e1', e1);
  r.arms[0][0].rotation.x = -0.18; r.arms[1][0].rotation.x = 0.18;
  r.legs[0][0].rotation.z = to('l0', l0); r.legs[0][1].rotation.z = to('k0', k0);
  r.legs[1][0].rotation.z = to('l1', l1); r.legs[1][1].rotation.z = to('k1', k1);
  r.root.position.set(p.x, p.y, p.z);
  // a three-quarter turn toward the camera, so the face is always worth looking at
  r.root.rotation.y = dir > 0 ? -0.62 : Math.PI + 0.62;
  r.tag.visible = p.human !== null;
  if (p.human !== null) r.tag.material.color.set(p.human ? 0x48dedc : 0xffcc33);
  r.tag.position.set(0, 2.95 + Math.abs(Math.sin(t * 4)) * 0.18, 0); r.tag.rotation.y = t * 2;
  r.shadow.position.set(p.x, 0.02, p.z);
  const big = p.state === 'dive' || p.state === 'down' ? 1.5 : 1;
  r.shadow.scale.set(big * (1 + p.y * 0.08), big * (1 + p.y * 0.08), 1);
  r.shadow.material.opacity = Math.max(0.08, 0.32 - p.y * 0.07);
}

// ---------- the beach ----------
function buildBeach() {
  scene.background = canvasTex(4, 256, (g) => {
    const s = g.createLinearGradient(0, 0, 0, 256);
    s.addColorStop(0, '#2fa9dc'); s.addColorStop(0.6, '#a8e4ea'); s.addColorStop(1, '#ffe9b3');
    g.fillStyle = s; g.fillRect(0, 0, 4, 256);
  });
  const sandTex = canvasTex(512, 512, (g) => {
    g.fillStyle = '#f0cf88'; g.fillRect(0, 0, 512, 512);
    let a = 7; const rnd = () => (a = a * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 1400; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(160,110,40,.22)' : 'rgba(255,248,215,.5)'; g.fillRect(rnd() * 512, rnd() * 512, 3 + rnd() * 4, 2 + rnd() * 2); }
  });
  sandTex.wrapS = sandTex.wrapT = T.RepeatWrapping; sandTex.repeat.set(9, 4);
  const sand = new T.Mesh(new T.PlaneGeometry(140, 50), new T.MeshToonMaterial({map: sandTex, gradientMap: grad}));
  sand.rotation.x = -Math.PI / 2; sand.position.z = -D - 4.5 + 25; scene.add(sand);
  seaGeo = new T.PlaneGeometry(260, 130, 60, 30);
  seaGeo.rotateX(-Math.PI / 2);
  sea = new T.Mesh(seaGeo, new T.MeshToonMaterial({color: 0x1b9fc0, gradientMap: grad}));
  sea.position.set(0, -0.15, -D - 4.5 - 65); scene.add(sea);
  const foam = new T.Mesh(new T.PlaneGeometry(140, 0.7), new T.MeshBasicMaterial({color: 0xfffae8}));
  foam.rotation.x = -Math.PI / 2; foam.position.set(0, 0.015, -D - 4.5); scene.add(foam); sea.userData.foam = foam;

  // court: a paler rake of sand and a blue tape
  const floor = new T.Mesh(new T.PlaneGeometry(L * 2, D * 2), new T.MeshBasicMaterial({color: 0xfff1bd, transparent: true, opacity: 0.3, depthWrite: false}));
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.008; scene.add(floor);
  const tape = (w, d, x, z) => { const m = new T.Mesh(new T.BoxGeometry(w, 0.05, d), toon(0x1e78c2)); m.position.set(x, 0.02, z); scene.add(m); };
  tape(L * 2, 0.12, 0, -D); tape(L * 2, 0.12, 0, D); tape(0.12, D * 2, -L, 0); tape(0.12, D * 2, L, 0); tape(0.08, D * 2, 0, 0);

  // net
  for (const s of [-1, 1]) {
    const post = part(new T.CylinderGeometry(0.11, 0.13, NET + 0.3, 12), 0x9b6a36, scene, 0, (NET + 0.3) / 2, s * (D + 0.45), 0.035);
    part(sph(0.2), 0xe63946, post, 0, (NET + 0.3) / 2, 0, 0.03);
  }
  const mesh = canvasTex(512, 64, (g) => {
    g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(0, 0, 512, 64);
    g.strokeStyle = 'rgba(38,22,14,.85)'; g.lineWidth = 2.5; g.beginPath();
    for (let x = 0; x <= 512; x += 16) { g.moveTo(x, 0); g.lineTo(x, 64); }
    for (let y = 0; y <= 64; y += 16) { g.moveTo(0, y); g.lineTo(512, y); }
    g.stroke();
  });
  const net = new T.Mesh(new T.PlaneGeometry(D * 2 + 0.9, 1.05), new T.MeshBasicMaterial({map: mesh, transparent: true, side: T.DoubleSide, depthWrite: false}));
  net.rotation.y = Math.PI / 2; net.position.set(0, NET - 0.525, 0); scene.add(net);
  part(new T.BoxGeometry(0.1, 0.13, D * 2 + 0.9), 0xfffae8, scene, 0, NET, 0, 0);

  // palms
  const palm = (x, z, h, lean) => {
    const g = new T.Group(); g.position.set(x, 0, z);
    let px = 0;
    for (let i = 0; i < 6; i++) {
      const seg = part(new T.CylinderGeometry(0.2 - i * 0.015, 0.24 - i * 0.015, h / 6 + 0.1, 10), i % 2 ? 0x8a5a2b : 0xa56f38, g, px, h / 6 * (i + 0.5), 0, 0.035);
      seg.rotation.z = -lean * (i + 1) / 6;
      px += Math.sin(lean * (i + 1) / 6) * h / 6;
    }
    const top = new T.Group(); top.position.set(px, h, 0); g.add(top);
    for (let i = 0; i < 7; i++) {
      const leaf = new T.Group(); leaf.rotation.y = i * Math.PI * 2 / 7;
      const b = part(sph(1, 14, 8), i % 2 ? 0x2f9e44 : 0x46c04f, leaf, 1.25, -0.15, 0, 0.04);
      b.scale.set(1.5, 0.09, 0.42); b.rotation.z = -0.38;
      top.add(leaf);
    }
    for (const s of [-1, 1]) part(sph(0.25), 0x7a4a1e, top, s * 0.25, -0.3, 0.3, 0.03);
    scene.add(g); palms.push(top);
  };
  palm(-L - 3.6, -D - 1.5, 6.2, 0.35); palm(L + 3.4, -D - 2.2, 6.8, -0.4); palm(-L - 6.5, -D + 1.5, 5.2, -0.25); palm(L + 6.8, -D + 0.5, 5.6, 0.3);

  const umbrella = (x, z, a, b) => {
    const g = new T.Group(); g.position.set(x, 0, z);
    part(new T.CylinderGeometry(0.06, 0.06, 2.6, 8), 0xfffae8, g, 0, 1.3, 0, 0.025);
    for (let i = 0; i < 8; i++) {
      const w = new T.Mesh(new T.ConeGeometry(1.7, 0.75, 3, 1, false, i * Math.PI / 4, Math.PI / 4), toon(i % 2 ? b : a));
      w.position.y = 2.75; g.add(w);
    }
    part(sph(0.13), a, g, 0, 3.2, 0, 0.025);
    g.rotation.z = x < 0 ? 0.14 : -0.14; scene.add(g);
  };
  umbrella(-L - 1.2, -D - 2.6, 0xe63946, 0xfffae8); umbrella(L + 1.2, -D - 2.8, 0x1e88be, 0xffcc33); umbrella(0, -D - 3.6, 0xff8a1f, 0xfffae8);

  // island and sun
  const isle = part(sph(9, 24, 12), 0x3f8f5b, scene, -30, -3.5, -75, 0.18); isle.scale.set(1.7, 0.8, 1);
  part(sph(6, 24, 12), 0x54a86c, scene, -16, -3, -80, 0.18);
  const sun = new T.Mesh(sph(6, 24, 16), new T.MeshBasicMaterial({color: 0xffd23c, fog: false}));
  sun.position.set(27, 17, -90); scene.add(sun);
  for (let i = 0; i < 4; i++) {
    const c = new T.Group();
    for (let j = 0; j < 3; j++) { const b = new T.Mesh(sph(2 + (j === 1 ? 1 : 0), 14, 10), new T.MeshBasicMaterial({color: 0xfffae8})); b.position.set((j - 1) * 2.6, j === 1 ? 0.8 : 0, 0); b.scale.y = 0.6; c.add(b); }
    c.position.set(-50 + i * 32, 12 + (i % 2) * 6, -70); scene.add(c); clouds.push(c);
  }
  for (let i = 0; i < 3; i++) {
    const gu = new T.Group();
    for (const s of [-1, 1]) { const w = new T.Mesh(new T.BoxGeometry(0.9, 0.07, 0.3), new T.MeshBasicMaterial({color: 0xffffff})); w.position.x = s * 0.42; gu.add(w); }
    scene.add(gu); gulls.push(gu);
  }

  // the crowd
  const shirts = [0xe63946, 0xffcc33, 0x1e88be, 0x37b24d, 0xff8a1f, 0xfffae8, 0xd6336c];
  const skins = [0xf1c27d, 0xc98455, 0x8d5524, 0xffdbac, 0x6b3e26, 0xe0ac69];
  const body = pill(0.45, 0.32, 0.38), hd = sph(0.4, 16, 12), eye = sph(0.055, 8, 6), inkFlat = new T.MeshBasicMaterial({color: INK});
  for (let row = 0; row < 2; row++) for (let n = 0; n < 15; n++) {
    const x = -L + 0.3 + n * 1.27 + row * 0.6, g = new T.Group();
    if (Math.abs(x) < 0.55) continue;
    part(body, shirts[(n * 3 + row) % 7], g, 0, 0.75, 0, 0.03);
    part(hd, skins[(n * 5 + row * 2) % 6], g, 0, 1.3, 0, 0.032);
    for (const s of [-1, 1]) { const e = new T.Mesh(eye, inkFlat); e.position.set(s * 0.14, 1.37, 0.38); g.add(e); }
    g.position.set(x, row * 0.55, -D - 1.55 - row * 0.95);
    scene.add(g); crowd.push({g, y: row * 0.55, k: n * 1.9 + row});
  }
  const bench = part(new T.BoxGeometry(L * 2, 0.55, 0.9), 0x9b6a36, scene, 0, 0.27, -D - 2.5, 0);
  bench.scale.y = 1;
}

function buildBall() {
  const tex = canvasTex(256, 128, (g) => {
    g.fillStyle = '#fffae8'; g.fillRect(0, 0, 256, 128);
    ['#e63946', '#1e88be', '#ffcc33'].forEach((c, i) => { g.fillStyle = c; g.fillRect(i * 85, 0, 42, 128); });
  });
  const geo = sph(BALL_R * 1.2, 24, 16);
  ball = new T.Mesh(geo, new T.MeshToonMaterial({map: tex, gradientMap: grad}));
  ball.add(new T.Mesh(geo, inkMat(0.035)));
  ballGlow = new T.Mesh(sph(BALL_R * 2, 20, 14), new T.MeshBasicMaterial({color: 0xffcc33, transparent: true, opacity: 0.35, depthWrite: false}));
  ball.add(ballGlow);
  ballShadow = new T.Mesh(new T.CircleGeometry(0.34, 20), new T.MeshBasicMaterial({color: 0x46280a, transparent: true, opacity: 0.4, depthWrite: false}));
  ballShadow.rotation.x = -Math.PI / 2;
  marker = new T.Mesh(new T.RingGeometry(0.62, 0.8, 40), new T.MeshBasicMaterial({color: 0xe63946, transparent: true, depthWrite: false}));
  marker.rotation.x = -Math.PI / 2;
  scene.add(ball, ballShadow, marker);
}

export function init(canvas) {
  if (!T) throw new Error('three.min.js');
  renderer = new T.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(34, 1, 0.5, 400);
  const steps = new Uint8Array([120, 190, 255]);
  grad = new T.DataTexture(steps, 3, 1, T.LuminanceFormat);
  grad.minFilter = grad.magFilter = T.NearestFilter; grad.generateMipmaps = false;
  scene.add(new T.HemisphereLight(0xfff6de, 0xd9a860, 0.42));
  const sun = new T.DirectionalLight(0xfff4d0, 0.78); sun.position.set(6, 12, 9); scene.add(sun);
  buildBeach(); buildBall();
}

export function resize(w, h, dpr, up) {
  W = w; H = h; portrait = up;
  renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // fit the court (or, upright, a window that follows the play) across the screen
  const half = portrait ? 7 : 12.6, dist = 24;
  let tan = half / dist / camera.aspect;
  if (!portrait) tan = Math.max(tan, 6.1 / dist);
  camera.fov = 2 * Math.atan(tan) * 180 / Math.PI;
  camera.updateProjectionMatrix();
}

const v3 = T ? new T.Vector3() : null;
export function project(x, y, z) {
  v3.set(x, y, z).project(camera);
  return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H];
}

export function render(m, t, dt, cheer, shake, camX) {
  const up = portrait ? 1 : 0;
  const jx = shake ? (Math.random() - 0.5) * shake * 0.35 : 0, jy = shake ? (Math.random() - 0.5) * shake * 0.35 : 0;
  camera.position.set(camX - 5.2 + up * 2.4 + jx, 8.4 + up * 2.6 + jy, 22.6);
  camera.lookAt(camX + 0.25 + jx, 2.55 - up * 1.0 + jy, 0);
  camera.updateMatrixWorld();

  const p = seaGeo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(p.getX(i) * 0.25 + t * 1.1) * 0.12 + Math.sin(p.getZ(i) * 0.35 + t * 1.6) * 0.14);
  p.needsUpdate = true;
  sea.userData.foam.position.z = -D - 4.5 + Math.sin(t * 1.2) * 0.3;
  for (const c of crowd) c.g.position.y = c.y + Math.abs(Math.sin(t * (cheer > 0 ? 8 : 2) + c.k)) * (cheer > 0 ? 0.55 : 0.07);
  clouds.forEach((c, i) => { c.position.x = ((t * (0.8 + i * 0.3) + i * 32) % 130) - 65; });
  gulls.forEach((g, i) => {
    g.position.set(((t * (2.5 + i) + i * 22) % 60) - 30, 7.5 + i * 1.2 + Math.sin(t * 1.7 + i) * 0.4, -16 - i * 5);
    g.children[0].rotation.z = -Math.sin(t * 7 + i * 2) * 0.5; g.children[1].rotation.z = Math.sin(t * 7 + i * 2) * 0.5;
  });
  palms.forEach((q, i) => { q.rotation.z = Math.sin(t * 1.1 + i) * 0.04; });

  if (m && rigKey !== m) {
    for (const r of rigs) scene.remove(r.root, r.shadow);
    rigs = m.players.map((q) => buildRig(q.look, m.teams[q.team]));
    rigKey = m;
  }
  for (const r of rigs) r.root.visible = r.shadow.visible = !!m;
  ball.visible = ballShadow.visible = !!m;
  marker.visible = false;
  if (m) {
    m.players.forEach((q, i) => { rigs[i].dt = dt; poseRig(rigs[i], q, m, t); });
    const b = m.ball;
    ball.position.set(b.x, b.y, b.z);
    if (!b.held) { ball.rotation.z += b.spin * dt * 0.5; ball.rotation.x += dt * 2; }
    ballGlow.visible = b.perfect || b.sup;
    ballGlow.material.color.set(b.sup ? 0xff6a10 : 0xffcc33);
    ballGlow.material.opacity = 0.28 + 0.2 * Math.sin(t * 12);
    ballShadow.position.set(b.x, 0.025, b.z);
    const k = 1 + b.y * 0.05; ballShadow.scale.set(k, k, 1);
    ballShadow.material.opacity = Math.max(0.15, 0.45 - b.y * 0.03);
    const w = !b.held && !b.tossed && m.phase === 'rally' && whenAt(b, BALL_R);
    if (w) {
      marker.visible = true;
      marker.position.set(w.x, 0.04, w.z);
      const s = 1 + 0.14 * Math.sin(t * 9); marker.scale.set(s, s, 1);
      const inside = Math.abs(w.x) <= L + BALL_R && Math.abs(w.z) <= D + BALL_R;
      marker.material.color.set(!inside ? 0xfffae8 : w.x < 0 ? 0xe63946 : 0x1e78c2);
      marker.material.opacity = inside ? 0.95 : 0.5;
    }
  }
  renderer.render(scene, camera);
}
