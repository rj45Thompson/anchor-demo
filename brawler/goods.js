// Mick's goods, built as real shaped objects (bevels, lathes, rings) with painted textures: nothing is a plain box.
// Each item is about 0.5 m across and stands on y = 0. Uses the global THREE like view.js.
const T = globalThis.THREE;

function tex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.anisotropy = 4; return t;
}
const std = (o) => new T.MeshStandardMaterial(Object.assign({roughness: 0.6, metalness: 0}, o));
function add(g, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; }
function slab(shape, depth, bevel) { return new T.ExtrudeGeometry(shape, {depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 10}); }
function poly(pts) { const s = new T.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; }
function rough(c, w, h, n, a) { for (let i = 0; i < n; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * a})`; c.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3); } }

const brassTex = tex(128, 128, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#f6d56a'); g.addColorStop(0.5, '#b8861e'); g.addColorStop(1, '#e8c04a'); c.fillStyle = g; c.fillRect(0, 0, w, h); rough(c, w, h, 220, 0.25); });
const leatherTex = (base) => tex(128, 128, (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h); rough(c, w, h, 500, 0.12); c.strokeStyle = 'rgba(0,0,0,.18)'; for (let i = 0; i < 14; i++) { c.beginPath(); c.moveTo(Math.random() * w, Math.random() * h); c.lineTo(Math.random() * w, Math.random() * h); c.stroke(); } });

function knuckles() {
  const g = new T.Group(), brass = std({map: brassTex, color: 0xffffff, metalness: 0.85, roughness: 0.32});
  for (let i = 0; i < 4; i++) {   // four finger rings with a flattened top
    const r = add(g, new T.TorusGeometry(0.085, 0.032, 12, 24), brass, (i - 1.5) * 0.15, 0.2, 0, 0, Math.PI / 2 * 0.0, 0); r.scale.set(1, 1.15, 1.4);
    add(g, new T.SphereGeometry(0.03, 8, 6), brass, (i - 1.5) * 0.15, 0.31, 0.0);   // a stud on each
  }
  add(g, slab(poly([[-0.34, 0.1], [0.34, 0.1], [0.36, 0.2], [0.3, 0.3], [-0.3, 0.3], [-0.36, 0.2]]), 0.06, 0.02), brass, 0, 0, -0.03).scale.set(1, 0.6, 1);
  add(g, new T.CylinderGeometry(0.035, 0.035, 0.66, 12), brass, 0, 0.1, -0.16, 0, 0, Math.PI / 2);   // the grip bar behind
  add(g, new T.TorusGeometry(0.17, 0.03, 10, 20, Math.PI), brass, 0, 0.1, -0.12, 0, 0, 0).rotation.set(Math.PI / 2, 0, 0);
  g.userData.fit = 1; return g;
}
function boots() {
  const g = new T.Group(), lea = std({map: leatherTex('#6a3f22'), roughness: 0.55}), sole = std({color: 0x17120e, roughness: 0.9});
  const prof = poly([[-0.16, 0.0], [0.28, 0.0], [0.3, 0.07], [0.27, 0.14], [0.1, 0.17], [0.07, 0.42], [-0.12, 0.44], [-0.15, 0.1]]);
  for (const z of [-0.12, 0.12]) {
    const b = new T.Group(); b.position.z = z;
    add(b, slab(prof, 0.14, 0.02), lea, 0, 0.06, -0.07);
    add(b, slab(poly([[-0.17, 0], [0.3, 0], [0.31, 0.055], [-0.16, 0.055]]), 0.16, 0.012), sole, 0, 0, -0.08);   // the sole
    add(b, slab(poly([[-0.17, 0], [-0.04, 0], [-0.04, 0.09], [-0.17, 0.09]]), 0.16, 0.012), sole, 0, -0.04, -0.08);   // the heel
    for (let i = 0; i < 4; i++) add(b, new T.CylinderGeometry(0.012, 0.012, 0.18, 6), std({color: 0xe6dbc0}), 0.07 + (i % 2) * 0.01, 0.16 + i * 0.07, 0, Math.PI / 2, 0, 0);   // laces
    add(b, new T.TorusGeometry(0.095, 0.025, 8, 16), std({color: 0x3a2412}), -0.025, 0.43, 0, Math.PI / 2, 0, 0);   // the top cuff
    g.add(b);
  }
  return g;
}
function jacket() {
  const g = new T.Group(), lea = std({map: leatherTex('#2f7a45'), roughness: 0.45, side: T.DoubleSide});
  const body = poly([[-0.16, 0.0], [0.16, 0.0], [0.17, 0.3], [0.14, 0.42], [0.06, 0.48], [-0.06, 0.48], [-0.14, 0.42], [-0.17, 0.3]]);
  add(g, slab(body, 0.1, 0.02), lea, 0, 0.1, -0.05);
  for (const s of [-1, 1]) { const arm = poly([[0, 0], [0.09, 0.0], [0.11, 0.3], [0.0, 0.34]]); const m = add(g, slab(arm, 0.08, 0.018), lea, s * 0.2, 0.2, -0.04, 0, 0, s * 0.45); if (s < 0) { m.scale.x = -1; } }
  add(g, new T.TorusGeometry(0.075, 0.03, 8, 14, Math.PI), lea, 0, 0.58, 0, 0, 0, 0).rotation.z = 0;   // the collar
  add(g, new T.BoxGeometry(0.012, 0.36, 0.012), std({color: 0xd8d8d8, metalness: 0.8, roughness: 0.3}), 0, 0.3, 0.07);   // the zip
  add(g, new T.TorusGeometry(0.06, 0.008, 6, 14, Math.PI * 1.5), std({color: 0xb8b8c0, metalness: 0.9, roughness: 0.3}), 0, 0.68, 0);   // the hanger hook
  add(g, new T.CylinderGeometry(0.008, 0.008, 0.36, 6), std({color: 0xb8b8c0, metalness: 0.9, roughness: 0.3}), 0, 0.62, 0, 0, 0, Math.PI / 2);   // and its bar
  g.position.y = 0.0; return g;
}
function bandage() {
  const g = new T.Group(), cloth = tex(128, 64, (c, w, h) => { c.fillStyle = '#f4f1e6'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(160,150,130,.35)'; for (let x = 0; x < w; x += 3) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } });
  const mat = std({map: cloth, roughness: 0.9});
  add(g, new T.CylinderGeometry(0.15, 0.15, 0.2, 28), mat, 0, 0.15, 0, Math.PI / 2, 0, 0);
  add(g, new T.TorusGeometry(0.15, 0.012, 8, 28), std({color: 0xd9d4c4, roughness: 0.9}), 0, 0.15, 0.1, 0, 0, 0); add(g, new T.TorusGeometry(0.15, 0.012, 8, 28), std({color: 0xd9d4c4, roughness: 0.9}), 0, 0.15, -0.1, 0, 0, 0);
  add(g, new T.CylinderGeometry(0.05, 0.05, 0.215, 16), std({color: 0x6b5a46, roughness: 1}), 0, 0.15, 0, Math.PI / 2, 0, 0);   // the dark core
  const tail = add(g, new T.PlaneGeometry(0.34, 0.19, 8, 1), std({map: cloth, side: T.DoubleSide, roughness: 0.9}), 0.34, 0.015, 0, -Math.PI / 2, 0, 0);   // the loose end on the counter
  const pos = tail.geometry.attributes.position; for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.max(0, 0.12 - (pos.getX(i) + 0.17) * 0.5) * 0.4); tail.geometry.computeVertexNormals();
  add(g, new T.BoxGeometry(0.14, 0.14, 0.012), std({color: 0xd8262b}), 0, 0.15, 0.108);   // the first-aid cross
  add(g, new T.BoxGeometry(0.14, 0.14, 0.012), std({color: 0xd8262b}), 0, 0.15, -0.108);
  add(g, new T.BoxGeometry(0.1, 0.03, 0.014), std({color: 0xffffff}), 0, 0.15, 0.113); add(g, new T.BoxGeometry(0.03, 0.1, 0.014), std({color: 0xffffff}), 0, 0.15, 0.113);
  return g;
}
function soup() {
  const g = new T.Group(), china = std({color: 0xf2efe6, roughness: 0.25}), pts = [[0.001, 0], [0.09, 0], [0.12, 0.02], [0.2, 0.12], [0.215, 0.17], [0.2, 0.17], [0.19, 0.13], [0.105, 0.04], [0.001, 0.035]].map(([x, y]) => new T.Vector2(x, y));
  add(g, new T.LatheGeometry(pts, 28), china, 0, 0.0, 0);
  add(g, new T.TorusGeometry(0.208, 0.008, 8, 28), std({color: 0x2b5ea8}), 0, 0.165, 0, Math.PI / 2, 0, 0);   // the blue rim line
  add(g, new T.CircleGeometry(0.195, 28), std({color: 0xd9822b, roughness: 0.2}), 0, 0.148, 0, -Math.PI / 2, 0, 0);   // the broth
  for (let i = 0; i < 7; i++) { const a = i * 2.4, r = 0.03 + (i % 3) * 0.05; add(g, new T.SphereGeometry(0.022, 8, 6), std({color: [0x5aa33a, 0xe85a2b, 0xf1d27a][i % 3]}), Math.cos(a) * r, 0.152, Math.sin(a) * r).scale.y = 0.6; }
  add(g, new T.CylinderGeometry(0.008, 0.012, 0.3, 8), std({color: 0xcfcfd6, metalness: 0.9, roughness: 0.25}), 0.17, 0.2, 0.0, 0, 0, -0.9);   // the spoon handle
  add(g, new T.SphereGeometry(0.032, 10, 8), std({color: 0xcfcfd6, metalness: 0.9, roughness: 0.25}), 0.05, 0.16, 0.0).scale.set(1.3, 0.35, 1);
  const steam = tex(64, 64, (c, w, h) => { const r = c.createRadialGradient(32, 32, 2, 32, 32, 30); r.addColorStop(0, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, w, h); });
  g.userData.steam = []; for (let i = 0; i < 4; i++) { const s = new T.Sprite(new T.SpriteMaterial({map: steam, transparent: true, opacity: 0.5, depthWrite: false})); s.userData.k = i; s.position.set(0, 0.3 + i * 0.1, 0); s.scale.setScalar(0.14 + i * 0.03); g.add(s); g.userData.steam.push(s); }
  return g;
}
function duck() {
  const g = new T.Group(), yel = std({color: 0xffd21e, roughness: 0.25, emissive: 0x2a1f00}), org = std({color: 0xff8a1f, roughness: 0.4});
  add(g, new T.SphereGeometry(0.16, 20, 16), yel, 0, 0.17, 0).scale.set(1.3, 0.95, 1);
  add(g, new T.SphereGeometry(0.1, 18, 14), yel, 0.1, 0.34, 0);
  add(g, new T.SphereGeometry(0.075, 12, 10), yel, -0.19, 0.24, 0).scale.set(1, 0.6, 0.7);   // the tail flick
  add(g, new T.SphereGeometry(0.06, 12, 8), org, 0.21, 0.32, 0).scale.set(1.2, 0.45, 0.9);   // the beak
  for (const z of [-0.06, 0.06]) { add(g, new T.SphereGeometry(0.018, 8, 6), std({color: 0xffffff}), 0.15, 0.37, z); add(g, new T.SphereGeometry(0.01, 6, 5), std({color: 0x000000}), 0.165, 0.37, z * 1.1); }
  for (const z of [-0.14, 0.14]) add(g, new T.SphereGeometry(0.07, 12, 8), yel, -0.02, 0.2, z).scale.set(1.3, 0.7, 0.45);   // the wings
  return g;
}
function foam() {
  const g = new T.Group(), pink = std({color: 0xff4fa0, roughness: 0.95, emissive: 0x350a1d}), foamTex = tex(128, 128, (c, w, h) => { c.fillStyle = '#ff4fa0'; c.fillRect(0, 0, w, h); rough(c, w, h, 400, 0.1); c.fillStyle = '#fff'; c.font = 'bold 50px sans-serif'; c.textAlign = 'center'; c.fillText('#1', w / 2, 80); });
  const hand = poly([[-0.17, 0], [0.12, 0], [0.19, 0.12], [0.19, 0.22], [0.1, 0.27], [0.1, 0.6], [0.06, 0.66], [0.0, 0.66], [-0.04, 0.6], [-0.04, 0.27], [-0.17, 0.26]]);
  add(g, slab(hand, 0.07, 0.03), pink, 0, 0.0, -0.035);
  add(g, new T.PlaneGeometry(0.24, 0.16), std({map: foamTex, transparent: false, roughness: 0.95}), 0.0, 0.14, 0.073).scale.set(1, 1, 1);
  add(g, new T.CylinderGeometry(0.16, 0.2, 0.1, 22), std({color: 0xffffff, roughness: 0.9}), 0.0, 0.0, 0, 0, 0, 0).position.y = 0.0;   // the thick wrist cuff, also the stand
  g.rotation.z = -0.2; return g;
}
export const MAKE = {knuckles, boots, jacket, bandage, soup, chicken: duck, foam};
export function goodMesh(id) { return (MAKE[id] || (() => new T.Group()))(); }
