// lobby-town (RJ 12-14 "it looks bad. Make it super cool"): the night town round the shop street. Everything here is drawn in code (no
// downloads): paved street and plaza, lanterns with their light on the ground, strings of bulbs and flags, banners, street furniture, and
// the town, hills, moon and sky beyond. High gets sharper paving with relief, more houses, more props, moving banners and fireflies; Low
// gets the same town with less of each. Coordinates are the lobby's own (lobby.js root): +z towards the camera, shop fronts at LAND_Z.
import {STATIONS, LAND_Z, GAP} from './hubstations.js';

const EDGE_Z = -19.5, CURB_Z = -3.4, NEAR_Z = 13;   // the far edge of the terrace, the kerb between pavement and road, the near edge
const HALF_X = 66;

// a small seeded generator: the town is the same town every visit
const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

/* ---------------- geometry: many small things, few draw calls ---------------- */
// plain (unindexed) pieces end to end. No import of three here: lobby.js loads this file and node tests load lobby.js.
export function mergeParts(T, list) {
  const out = new T.BufferGeometry();
  for (const name of ['position', 'normal', 'uv', 'color']) {
    if (!list[0].attributes[name]) continue;
    const size = list[0].attributes[name].itemSize, data = new Float32Array(list.reduce((n, g) => n + g.attributes.position.count * size, 0));
    let at = 0;
    for (const g of list) { const a = g.attributes[name]; if (!a) throw new Error('town: a part has no ' + name); data.set(a.array, at); at += a.array.length; }
    out.setAttribute(name, new T.BufferAttribute(data, size));
  }
  return out;
}
// collect coloured parts and merge them into one mesh
export function createBatch(T) {
  const parts = [];
  const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), s = new T.Vector3(1, 1, 1), p = new T.Vector3(), c = new T.Color();
  return {
    add(geo, color, x, y, z, rx = 0, ry = 0, rz = 0) {
      let g = geo.index ? geo.toNonIndexed() : geo.clone();
      g.applyMatrix4(m.compose(p.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), s));
      c.set(color);
      const n = g.attributes.position.count, col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
      g.setAttribute('color', new T.BufferAttribute(col, 3));
      parts.push(g);
    },
    mesh(material) {
      if (!parts.length) throw new Error('town: an empty batch');
      const g = mergeParts(T, parts);
      parts.length = 0;
      return new T.Mesh(g, material);
    },
  };
}

/* ---------------- textures ---------------- */
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function texture(T, c, aniso, srgb = true) {
  const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = aniso; return t;
}
// relief from a height picture (white high): the slopes become the normal map
function normalFrom(T, height, aniso, depth) {
  const w = height.width, h = height.height, src = height.getContext('2d').getImageData(0, 0, w, h).data;
  const [c, g] = canvas(w, h), out = g.createImageData(w, h), at = (x, y) => src[(((y + h) % h) * w + (x + w) % w) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const nx = (at(x - 1, y) - at(x + 1, y)) * depth, ny = (at(x, y + 1) - at(x, y - 1)) * depth, l = Math.hypot(nx, ny, 1), i = (y * w + x) * 4;
    out.data[i] = (nx / l * 0.5 + 0.5) * 255; out.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; out.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; out.data[i + 3] = 255;
  }
  g.putImageData(out, 0, 0);
  return texture(T, c, aniso, false);
}
// paving: rows of uneven stones, each drawn with a lit upper edge and a shaded lower one, mortar between. Tiles without a seam.
function paving(T, {size, rows, cols, jitter, round, mortar, stone, aniso, relief, seed}) {
  const rnd = seeded(seed), [c, g] = canvas(size, size), [hc, hg] = canvas(size, size);
  g.fillStyle = mortar; g.fillRect(0, 0, size, size); hg.fillStyle = '#000'; hg.fillRect(0, 0, size, size);
  const rh = size / rows, gap = Math.max(2, size / 190);
  for (let r = 0; r < rows; r++) {
    // stone widths in this row, summing to the tile
    const w = []; let sum = 0; for (let i = 0; i < cols; i++) { const v = 1 + (rnd() - 0.5) * jitter; w.push(v); sum += v; }
    let x = rnd() * size;
    for (let i = 0; i < cols; i++) {
      const sw = w[i] / sum * size, sh = rh - gap, y = r * rh + gap / 2, [hue, sat, light] = stone(rnd);
      const rad = Math.min(sw, sh) * round, tilt = (rnd() - 0.5) * gap;
      for (const off of [-size, 0, size]) {
        const sx = x + off + gap / 2; if (sx > size || sx + sw < 0) continue;
        const grad = g.createLinearGradient(sx, y, sx + sw * 0.4, y + sh);
        grad.addColorStop(0, `hsl(${hue},${sat}%,${light + 4}%)`); grad.addColorStop(0.3, `hsl(${hue},${sat}%,${light}%)`); grad.addColorStop(1, `hsl(${hue},${sat}%,${light - 4}%)`);
        g.fillStyle = grad; g.beginPath(); g.roundRect(sx, y + tilt, sw - gap, sh, rad); g.fill();
        hg.save(); hg.filter = `blur(${size / 260}px)`; hg.fillStyle = `hsl(0,0%,${66 + (light % 9) * 3}%)`; hg.beginPath(); hg.roundRect(sx + gap, y + tilt + gap, sw - gap * 3, sh - gap * 2, rad); hg.fill(); hg.restore();
      }
      x = (x + sw) % size;
    }
  }
  // grain and wear: specks over everything, so no stone is one flat colour
  for (let i = 0; i < size * 9; i++) {
    const x = rnd() * size, y = rnd() * size, d = 1 + rnd() * size / 420, v = rnd() < 0.5 ? 0 : 255;
    g.fillStyle = `rgba(${v},${v},${v},${0.04 + rnd() * 0.07})`; g.fillRect(x, y, d, d);
    if (i % 3 === 0) { hg.fillStyle = `rgba(${v},${v},${v},0.14)`; hg.fillRect(x, y, d, d); }
  }
  return {map: texture(T, c, aniso), normal: relief ? normalFrom(T, hc, aniso, 2) : null};
}
// a soft round spot: white in the middle to nothing at the rim
function spot(T, stops) {
  const [c, g] = canvas(128, 128), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, col] of stops) r.addColorStop(at, col);
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
// flat pools on the ground, all in one mesh: [x, z, halfWidth, halfDepth]
function pools(T, list, material, y) {
  const b = [], uv = [], idx = [];
  list.forEach(([x, z, w, d], i) => {
    b.push(x - w, y, z - d, x + w, y, z - d, x + w, y, z + d, x - w, y, z + d); uv.push(0, 1, 1, 1, 1, 0, 0, 0);
    const k = i * 4; idx.push(k, k + 2, k + 1, k, k + 3, k + 2);
  });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(b, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new T.Mesh(g, material); m.renderOrder = 1; return m;
}
function points(T, pos, map, size, color, blending) {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  return new T.Points(g, new T.PointsMaterial({map, size, color, transparent: true, depthWrite: false, blending, sizeAttenuation: true}));
}

/* ---------------- the plaza's centrepiece: a compass inlaid in stone before the gate ---------------- */
export const PLAZA = {x: 0, z: -2.1, r: 3.9};
function mosaic(T, size, aniso) {
  const [c, g] = canvas(size, size), R = size / 2, rnd = seeded(77);
  g.translate(R, R);
  const ring = (r0, r1, n, l, hue, sat) => {   // a ring of cut stones
    for (let i = 0; i < n; i++) {
      const a0 = i / n * Math.PI * 2 + 0.006, a1 = (i + 1) / n * Math.PI * 2 - 0.006;
      g.fillStyle = `hsl(${hue},${sat}%,${l + rnd() * 9 - 4}%)`; g.beginPath(); g.arc(0, 0, R * r1, a0, a1); g.arc(0, 0, R * r0, a1, a0, true); g.closePath(); g.fill();
    }
  };
  g.fillStyle = '#15121c'; g.beginPath(); g.arc(0, 0, R * 0.99, 0, 7); g.fill();
  ring(0.88, 0.975, 56, 40, 34, 14); ring(0.80, 0.87, 64, 24, 250, 14); ring(0.62, 0.79, 36, 33, 28, 12); ring(0.56, 0.61, 48, 46, 40, 40);
  ring(0.34, 0.55, 24, 27, 232, 18); ring(0.12, 0.33, 12, 36, 30, 14);
  const star = (long, short, n, turn, light, dark) => {
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + turn, b = a + Math.PI / n, p = a - Math.PI / n;
      for (const [to, col] of [[b, light], [p, dark]]) {
        g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(to) * R * short, Math.sin(to) * R * short); g.lineTo(Math.cos(a) * R * long, Math.sin(a) * R * long); g.closePath(); g.fill();
      }
    }
  };
  star(0.6, 0.17, 4, Math.PI / 4, '#8a6b34', '#5c4522'); star(0.86, 0.19, 4, -Math.PI / 2, '#e0bd72', '#a98643');
  g.fillStyle = '#1d3a52'; g.beginPath(); g.arc(0, 0, R * 0.11, 0, 7); g.fill();
  g.strokeStyle = '#e0bd72'; g.lineWidth = size / 128; for (const r of [0.11, 0.555, 0.615, 0.875, 0.98]) { g.beginPath(); g.arc(0, 0, R * r, 0, 7); g.stroke(); }
  for (let i = 0; i < size * 5; i++) { const a = rnd() * 7, r = Math.sqrt(rnd()) * R * 0.98, v = rnd() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},0.07)`; g.fillRect(Math.cos(a) * r, Math.sin(a) * r, 1 + rnd() * size / 400, 2); }
  const map = texture(T, c, aniso);
  // the runes in the dark ring catch the gate's light
  const [rc, rg] = canvas(size, size); rg.translate(R, R); rg.strokeStyle = '#8fd8ff'; rg.lineWidth = size / 340; rg.lineCap = 'round';
  for (let i = 0; i < 32; i++) {
    rg.save(); rg.rotate(i / 32 * Math.PI * 2); rg.translate(0, -R * 0.835);
    const u = R * 0.022; rg.beginPath();
    for (let k = 0; k < 3; k++) { rg.moveTo((rnd() - 0.5) * u * 2, (rnd() - 0.5) * u * 2); rg.lineTo((rnd() - 0.5) * u * 2, (rnd() - 0.5) * u * 2); }
    rg.stroke(); rg.restore();
  }
  const runes = new T.CanvasTexture(rc); runes.colorSpace = T.SRGBColorSpace; runes.anisotropy = aniso;
  return {map, runes};
}

// a spray of leaves on nothing: the card a bough is built from
function leafPicture(T, aniso) {
  const rnd = seeded(61), [c, g] = canvas(256, 256);
  for (let i = 0; i < 230; i++) {
    const a = rnd() * 7, r = Math.sqrt(rnd()) * 104, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, up = 1 - (y / 256);
    g.save(); g.translate(x, y); g.rotate(rnd() * 7);
    g.fillStyle = `hsl(${128 + rnd() * 40},${30 + rnd() * 18}%,${14 + up * 22 + rnd() * 9}%)`;
    g.beginPath(); g.ellipse(0, 0, 15 + rnd() * 7, 7 + rnd() * 3, 0, 0, 7); g.fill();
    g.strokeStyle = '#00000030'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-14, 0); g.lineTo(14, 0); g.stroke(); g.restore();
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; return t;
}

/* ---------------- the town beyond the terrace ---------------- */
// a wall of small windows, some lit; one picture for every far house, shifted house by house
function windowWall(T, lit) {
  const rnd = seeded(lit ? 5 : 9), [c, g] = canvas(256, 256);
  g.fillStyle = '#8d86b0'; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#4c4668'; g.lineWidth = 5; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 256); g.moveTo(0, i * 64); g.lineTo(256, i * 64); g.stroke(); }
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    g.fillStyle = '#2a2546'; g.fillRect(x * 64 + 20, y * 64 + 16, 24, 32);
  }
  const t = texture(T, c, 2);
  const [e, eg] = canvas(256, 256); eg.fillStyle = '#000'; eg.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if (rnd() < 0.34) {
    eg.fillStyle = ['#ffc46a', '#ffd796', '#ff9d52'][Math.floor(rnd() * 3)]; eg.fillRect(x * 64 + 22, y * 64 + 18, 20, 28);
    eg.fillStyle = '#00000088'; eg.fillRect(x * 64 + 31, y * 64 + 18, 3, 28); eg.fillRect(x * 64 + 22, y * 64 + 31, 20, 3);
  }
  return {wall: t, light: texture(T, e, 2)};
}
function farTown(T, root, high) {
  const rnd = seeded(31), walls = createBatch(T), roofs = createBatch(T);
  const roofGeo = (w, h, d) => {   // a gable roof, ridge running front to back: two gable ends and two slopes
    const a = w / 2, b = d / 2, L = [-a, 0], R = [a, 0], P = [0, h];
    const v = (p, z) => [p[0], p[1], z];
    const tris = [v(L, b), v(R, b), v(P, b),  v(R, -b), v(L, -b), v(P, -b),
      v(L, -b), v(L, b), v(P, b),  v(L, -b), v(P, b), v(P, -b),
      v(R, b), v(R, -b), v(P, -b),  v(R, b), v(P, -b), v(P, b)];
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(tris.flat(), 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(tris.length * 2), 2)); g.computeVertexNormals(); return g;
  };
  const rows = high ? [[-27, -4.5, 3.1], [-35, -6, 3.4], [-45, -7.5, 3.8], [-58, -9, 4.4]] : [[-29, -4.5, 3.6], [-44, -7, 4.6]];
  rows.forEach(([z, base, pitch], row) => {
    for (let x = -84 + rnd() * 3; x < 84; x += pitch + rnd() * 1.6) {
      const w = 2.2 + rnd() * 1.9, h = 3.2 + rnd() * 3.6 + (rnd() < 0.12 ? 2.4 : 0), d = 2 + rnd() * 1.4, zz = z + (rnd() - 0.5) * 4, top = base + h;
      const body = new T.BoxGeometry(w, h + 8, d);
      const uv = body.attributes.uv, ou = Math.floor(rnd() * 4) / 4, ov = Math.floor(rnd() * 4) / 4, pos = body.attributes.position, nor = body.attributes.normal;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (Math.abs(nor.getX(i)) > 0.5 ? pos.getZ(i) : pos.getX(i)) / 4.4 + ou, pos.getY(i) / 4.4 + ov);
      walls.add(body, ['#776a8e', '#8a7482', '#6a6c92', '#8b8098'][Math.floor(rnd() * 4)], x, top - (h + 8) / 2, zz);
      const rh = 1.1 + rnd() * 1.5, turn = rnd() < 0.5 ? 0 : Math.PI / 2;
      roofs.add(roofGeo((turn ? d : w) + 0.35, rh, (turn ? w : d) + 0.3), ['#6e4870', '#7a4448', '#80524a', '#5c426a'][Math.floor(rnd() * 4)], x, top, zz, 0, turn, 0);
      if (rnd() < 0.3) roofs.add(new T.BoxGeometry(0.35, 1.2, 0.35), '#2a2438', x + w * 0.22, top + rh * 0.6, zz);
      // towers and spires in the middle rows
      if (row === 1 && rnd() < 0.09) {
        const th = 8 + rnd() * 3, tx = x + pitch * 0.5;
        walls.add(new T.CylinderGeometry(1, 1.15, th + 8, 10), '#6d6890', tx, base + th / 2 - 4, zz - 2);
        roofs.add(new T.ConeGeometry(1.35, 3.2, 10), '#2c2350', tx, base + th + 1.6, zz - 2);
      }
    }
  });
  const tex = windowWall(T, true);
  const wm = walls.mesh(new T.MeshLambertMaterial({map: tex.wall, vertexColors: true, emissive: 0xffffff, emissiveMap: tex.light, emissiveIntensity: 0.95}));
  const rm = roofs.mesh(new T.MeshLambertMaterial({vertexColors: true}));
  root.add(wm, rm);
  return [wm, rm];
}
function sky(T, root, high) {
  const dome = new T.Mesh(new T.SphereGeometry(190, 40, 24), new T.ShaderMaterial({
    side: T.BackSide, fog: false,
    uniforms: {deep: {value: new T.Color(0x070a22)}, mid: {value: new T.Color(0x1b1a55)}, glow: {value: new T.Color(0x74396a)}, low: {value: new T.Color(0x231a3c)}},
    vertexShader: 'varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 deep,mid,glow,low;varying vec3 vDir;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
      void main(){vec3 d=normalize(vDir);float e=d.y;
        vec3 c=e>-.07?mix(glow,mid,smoothstep(-.07,.05,e)):mix(low,glow,smoothstep(-.3,-.07,e));
        c=mix(c,deep,smoothstep(.04,.3,e));
        vec2 q=vec2(atan(d.x,-d.z)*3.2,e*22.);float n=noise(q)*.6+noise(q*2.7)*.3+noise(q*6.1)*.1;
        c+=vec3(.07,.05,.11)*smoothstep(.52,.86,n)*smoothstep(-.12,0.,e)*smoothstep(.3,.08,e);
        c+=(hash(gl_FragCoord.xy)-.5)/255.;
        gl_FragColor=vec4(c,1.);}`,
  }));
  root.add(dome);
  const rnd = seeded(123), pos = [];
  for (let i = 0; i < (high ? 700 : 260); i++) {
    const a = (rnd() - 0.5) * 3.6, e = -0.04 + Math.pow(rnd(), 1.6) * 0.7, r = 180;
    pos.push(Math.sin(a) * Math.cos(e) * r, Math.sin(e) * r + 6, -Math.cos(a) * Math.cos(e) * r);
  }
  const stars = points(T, pos, spot(T, [[0, '#ffffffff'], [0.35, '#cfd8ffaa'], [1, '#00000000']]), 1.1, 0xdfe6ff, T.AdditiveBlending);
  stars.material.fog = false; root.add(stars);
  // the moon, low over the hills, and its halo
  const [mc, mg] = canvas(256, 256), h = mg.createRadialGradient(128, 128, 20, 128, 128, 128);
  h.addColorStop(0, '#cfd8ff66'); h.addColorStop(0.35, '#8fa0ff22'); h.addColorStop(1, '#00000000'); mg.fillStyle = h; mg.fillRect(0, 0, 256, 256);
  mg.fillStyle = '#eef0ff'; mg.beginPath(); mg.arc(128, 128, 40, 0, 7); mg.fill();
  for (const [x, y, r, a] of [[114, 112, 12, 0.22], [142, 138, 16, 0.16], [118, 146, 7, 0.2], [146, 108, 6, 0.18]]) { mg.fillStyle = `rgba(120,130,190,${a})`; mg.beginPath(); mg.arc(x, y, r, 0, 7); mg.fill(); }
  const mt = new T.CanvasTexture(mc); mt.colorSpace = T.SRGBColorSpace;
  const moon = new T.Sprite(new T.SpriteMaterial({map: mt, fog: false, depthWrite: false, color: 0xffffff})); moon.scale.set(30, 30, 1); moon.position.set(-46, 8.5, -126); root.add(moon);
  // two ranges of hills
  for (const [z, base, peak, color, seed] of [[-132, -1, 7, 0x2a2262, 3], [-96, -6, 6, 0x1c1848, 11]]) {
    const r = seeded(seed), s = new T.Shape(); s.moveTo(-190, -60);
    const p1 = r() * 6, p2 = r() * 6, p3 = r() * 6;
    for (let x = -190; x <= 190; x += 3) s.lineTo(x, base + peak * (0.55 + 0.3 * Math.sin(x * 0.033 + p1) + 0.16 * Math.sin(x * 0.079 + p2) + 0.07 * Math.sin(x * 0.21 + p3)) + r() * 0.35);
    s.lineTo(190, -60); s.closePath();
    const m = new T.Mesh(new T.ShapeGeometry(s), new T.MeshBasicMaterial({color, fog: false})); m.position.z = z; root.add(m);
  }
}

/* ---------------- the street ---------------- */
export function buildTown(T, root, {high, aniso}) {
  const group = new T.Group(); group.name = 'town'; root.add(group);
  const solid = createBatch(T), iron = createBatch(T), glass = createBatch(T), foliage = createBatch(T);
  const rnd = seeded(2026), a = high ? aniso : Math.min(4, aniso), size = high ? 1024 : 512;

  // ground: cobbled road, flagstone pavement, a kerb between them; no two planes overlap
  const stones = paving(T, {size, rows: 20, cols: 15, jitter: 0.9, round: 0.2, mortar: '#211c24', stone: (r) => [r() < 0.12 ? 26 : 236 + r() * 20, 5 + r() * 5, 30 + r() * 9], aniso: a, relief: high, seed: 4});
  const flags = paving(T, {size, rows: 7, cols: 5, jitter: 0.7, round: 0.08, mortar: '#241c24', stone: (r) => [22 + r() * 18, 9 + r() * 8, 30 + r() * 12], aniso: a, relief: high, seed: 9});
  const plane = (z0, z1, tex, tile, rough) => {
    const w = HALF_X * 2, d = z1 - z0, g = new T.PlaneGeometry(w, d, high ? 96 : 40, Math.max(4, Math.round(d)));
    g.rotateX(-Math.PI / 2); g.translate(0, 0, (z0 + z1) / 2);
    const p = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      uv.setXY(i, x / tile, -z / tile);
      // broad patches of damp and wear break up the repeat
      const v = 0.86 + 0.14 * Math.sin(x * 0.37 + Math.sin(z * 0.51) * 2) * Math.sin(z * 0.43 + x * 0.11) + 0.08 * Math.sin(x * 1.13) * Math.sin(z * 0.97);
      col.set([v, v, v * 1.02], i * 3);
    }
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    const m = new T.MeshStandardMaterial({map: tex.map, normalMap: tex.normal, vertexColors: true, roughness: rough, metalness: 0.05});
    const mesh = new T.Mesh(g, m); mesh.receiveShadow = true; group.add(mesh);
  };
  plane(CURB_Z, NEAR_Z, stones, 6.2, 0.78);
  plane(EDGE_Z, CURB_Z, flags, 4.6, 0.86);
  for (let x = -HALF_X + 0.6; x < HALF_X; x += 1.2) solid.add(new T.BoxGeometry(1.14, 0.09, 0.3), rnd() < 0.5 ? '#665c6e' : '#5a5162', x, 0.02, CURB_Z);
  // the terrace's far edge: a wall down into the lower town, with a parapet
  solid.add(new T.BoxGeometry(HALF_X * 2, 12, 0.6), '#2b2536', 0, -6.02, EDGE_Z - 0.3);
  for (let x = -HALF_X; x <= HALF_X; x += 2.4) { solid.add(new T.BoxGeometry(0.42, 0.85, 0.42), '#6d6378', x, 0.42, EDGE_Z); solid.add(new T.ConeGeometry(0.32, 0.3, 4), '#857a90', x, 0.98, EDGE_Z, 0, Math.PI / 4); }
  solid.add(new T.BoxGeometry(HALF_X * 2, 0.16, 0.3), '#7a7086', 0, 0.66, EDGE_Z);

  // the centrepiece
  const mos = mosaic(T, high ? 2048 : 1024, a);
  const disc = new T.Mesh(new T.CircleGeometry(PLAZA.r, 72), new T.MeshStandardMaterial({map: mos.map, color: 0xa79fb2, roughness: 0.75, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}));
  disc.rotation.x = -Math.PI / 2; disc.position.set(PLAZA.x, 0.014, PLAZA.z); disc.receiveShadow = true; group.add(disc);
  const runes = new T.Mesh(new T.PlaneGeometry(PLAZA.r * 2, PLAZA.r * 2), new T.MeshBasicMaterial({map: mos.runes, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.7}));
  runes.rotation.x = -Math.PI / 2; runes.position.set(PLAZA.x, 0.03, PLAZA.z); runes.renderOrder = 2; group.add(runes);

  /* lanterns: a post between every two shop doors */
  const halos = [], warm = [], shade = [], posts = [], bulbs = [], wire = [], banners = [];
  const POST_Z = -4.1, LAMP_Y = 3.55;
  for (let i = -7; i <= 6; i++) posts.push((i + 0.5) * GAP);
  const cyl = (r0, r1, h, n = 8) => new T.CylinderGeometry(r0, r1, h, n);
  for (const x of posts) {
    iron.add(cyl(0.2, 0.3, 0.34), '#2c2733', x, 0.17, POST_Z);
    iron.add(cyl(0.065, 0.1, 3.15), '#27232e', x, 1.9, POST_Z);
    iron.add(new T.TorusGeometry(0.11, 0.035, 6, 12), '#8a7040', x, 0.52, POST_Z, Math.PI / 2);
    iron.add(cyl(0.2, 0.12, 0.1, 6), '#2c2733', x, LAMP_Y - 0.3, POST_Z);
    for (let k = 0; k < 4; k++) { const an = k * Math.PI / 2 + Math.PI / 4; iron.add(new T.BoxGeometry(0.035, 0.52, 0.035), '#2c2733', x + Math.cos(an) * 0.19, LAMP_Y, POST_Z + Math.sin(an) * 0.19); }
    iron.add(new T.ConeGeometry(0.34, 0.3, 4), '#322c3a', x, LAMP_Y + 0.4, POST_Z, 0, Math.PI / 4);
    iron.add(new T.SphereGeometry(0.07, 8, 6), '#8a7040', x, LAMP_Y + 0.62, POST_Z);
    glass.add(cyl(0.17, 0.13, 0.46, 6), '#ffb45a', x, LAMP_Y, POST_Z);
    halos.push(x, LAMP_Y, POST_Z + 0.2);
    warm.push([x, POST_Z + 0.3, 2.5, 2.3]);
    shade.push([x, POST_Z, 0.55, 0.55]);
  }
  // a string of bulbs from lamp to lamp
  for (let i = 0; i + 1 < posts.length; i++) {
    const x0 = posts[i], x1 = posts[i + 1], at = (u) => [x0 + (x1 - x0) * u, LAMP_Y - 0.25 - Math.sin(u * Math.PI) * 0.55, POST_Z + 0.12];
    for (let k = 0; k < 16; k++) wire.push(...at(k / 16), ...at((k + 1) / 16));
    for (let k = 1; k < 12; k++) { const [x, y, z] = at(k / 12); bulbs.push(x, y - 0.07, z); }
  }
  // banners on the posts: a crest on cloth with a swallow tail
  const crest = (bg, fg) => {
    const [c, g] = canvas(128, 320);
    g.fillStyle = bg; g.beginPath(); g.moveTo(4, 0); g.lineTo(124, 0); g.lineTo(124, 316); g.lineTo(64, 262); g.lineTo(4, 316); g.closePath(); g.fill();
    g.strokeStyle = fg; g.lineWidth = 7; g.stroke(); g.lineWidth = 3; g.strokeRect(16, 14, 96, 232);
    g.fillStyle = fg;   // a blade through a ring
    g.beginPath(); g.moveTo(64, 56); g.lineTo(74, 80); g.lineTo(68, 170); g.lineTo(60, 170); g.lineTo(54, 80); g.closePath(); g.fill();
    g.fillRect(40, 170, 48, 9); g.fillRect(59, 179, 10, 34); g.beginPath(); g.arc(64, 218, 8, 0, 7); g.fill();
    g.lineWidth = 6; g.beginPath(); g.arc(64, 128, 34, 0, 7); g.stroke();
    for (let y = 0; y < 320; y += 7) { g.fillStyle = y % 14 ? '#0000001c' : '#ffffff0d'; g.fillRect(0, y, 128, 3); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = a; return t;
  };
  const crests = [crest('#7a1f34', '#e8c477'), crest('#1f3d6e', '#d9e2ff')];
  posts.forEach((x, i) => {
    if (i % (high ? 2 : 4) !== 1) return;
    const g = new T.PlaneGeometry(0.56, 1.4); g.translate(0, -0.7, 0);
    const m = new T.Mesh(g, new T.MeshLambertMaterial({map: crests[(i >> 1) % 2], alphaTest: 0.5, side: T.DoubleSide, forceSinglePass: true}));
    m.position.set(x + 0.44, 2.95, POST_Z + 0.05); group.add(m); banners.push(m);
    iron.add(new T.BoxGeometry(0.82, 0.05, 0.05), '#2c2733', x + 0.34, 2.98, POST_Z + 0.04);
  });

  /* street furniture, kept behind the walk line so nobody walks through it */
  const WOOD = ['#8a5a34', '#76492a', '#96683c'];
  const barrel = (x, z, s = 1) => {
    const prof = [[0.27, 0], [0.34, 0.2], [0.37, 0.4], [0.34, 0.6], [0.28, 0.8]].map(([r, y]) => new T.Vector2(r * s, y * s));
    solid.add(new T.LatheGeometry(prof, 12), WOOD[Math.floor(rnd() * 3)], x, 0, z, 0, rnd() * 3);
    solid.add(cyl(0.28 * s, 0.28 * s, 0.02, 12), '#5c3b22', x, 0.79 * s, z);
    for (const y of [0.16, 0.64]) iron.add(new T.TorusGeometry(0.34 * s, 0.022, 5, 16), '#3b3644', x, y * s, z, Math.PI / 2);
    shade.push([x, z, 0.62 * s, 0.62 * s]);
  };
  const crate = (x, y, z, s, turn) => {
    solid.add(new T.BoxGeometry(s, s, s), WOOD[Math.floor(rnd() * 3)], x, y + s / 2, z, 0, turn);
    for (const [ox, oz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const c = Math.cos(turn), sn = Math.sin(turn), h = s / 2;
      solid.add(new T.BoxGeometry(s * 0.13, s * 1.02, s * 0.13), '#4f321c', x + (ox * c + oz * sn) * h, y + s / 2, z + (oz * c - ox * sn) * h, 0, turn);
    }
    if (!y) shade.push([x, z, s, s]);
  };
  const sack = (x, z) => { const prof = [[0.2, 0], [0.29, 0.08], [0.28, 0.26], [0.19, 0.44], [0.07, 0.52], [0.08, 0.56], [0.13, 0.66], [0, 0.63]].map(([r, y]) => new T.Vector2(r, y)); solid.add(new T.LatheGeometry(prof, 9), '#8d7450', x, 0, z, 0, rnd() * 3); solid.add(new T.TorusGeometry(0.075, 0.018, 5, 10), '#4a3824', x, 0.53, z, Math.PI / 2); shade.push([x, z, 0.42, 0.42]); };
  const leaves = (x, y, z, r, color) => {
    const n = Math.round((high ? 46 : 24) * Math.max(0.5, r)), card = r * (high ? 0.95 : 1.15);
    for (let i = 0; i < n; i++) {
      // spread evenly over the ball, a few inside it
      const v = 1 - 2 * (i + 0.5) / n, w = Math.sqrt(1 - v * v), an = i * 2.39996, d = r * (0.55 + rnd() * 0.45), ox = Math.cos(an) * w, oz = Math.sin(an) * w;
      const g = new T.PlaneGeometry(card, card), nor = g.attributes.normal;
      for (let k = 0; k < nor.count; k++) nor.setXYZ(k, ox * 0.8, v * 0.8 + 0.45, oz * 0.8);
      foliage.add(g, color, x + ox * d, y + v * d, z + oz * d, (rnd() - 0.5) * 0.9, (rnd() - 0.5) * 1.4, rnd() * 6.3);
    }
  };
  const planter = (x, z) => {
    solid.add(new T.BoxGeometry(1.1, 0.42, 0.55), '#7b7085', x, 0.21, z); solid.add(new T.BoxGeometry(1.2, 0.08, 0.65), '#8d8298', x, 0.44, z);
    for (let i = -1; i <= 1; i++) leaves(x + i * 0.32, 0.66, z, 0.27 + rnd() * 0.08, rnd() < 0.5 ? '#a9d3b8' : '#c0dcae');
    if (high) for (let i = 0; i < 12; i++) solid.add(new T.IcosahedronGeometry(0.055, 0), ['#e8617a', '#ffd166', '#b9a4ff'][i % 3], x - 0.5 + rnd(), 0.74 + rnd() * 0.22, z + 0.16 + rnd() * 0.14);
    shade.push([x, z, 0.85, 0.55]);
  };
  const tree = (x, z, s = 1) => {
    solid.add(cyl(0.13 * s, 0.24 * s, 2.2 * s, 7), '#4a3020', x, 1.1 * s, z);
    solid.add(cyl(0.05 * s, 0.1 * s, 1.1 * s, 6), '#4a3020', x - 0.34 * s, 2.1 * s, z, 0, 0, 0.7);
    solid.add(cyl(0.05 * s, 0.1 * s, 1.1 * s, 6), '#4a3020', x + 0.34 * s, 2.2 * s, z, 0, 0, -0.7);
    const GREEN = ['#8fc0b0', '#a9d3b8', '#c0dcae'];
    for (const [ox, oy, oz, r] of [[0, 3.1, 0, 1.05], [-0.75, 2.6, 0.15, 0.72], [0.8, 2.75, 0.1, 0.68], [0.25, 3.75, -0.1, 0.66], [-0.35, 3.45, 0.4, 0.6]])
      leaves(x + ox * s, oy * s, z + oz * s, r * s, GREEN[Math.floor(rnd() * 3)]);
    shade.push([x, z, 1.5 * s, 1.3 * s]);
  };
  const bench = (x, z) => {
    for (const oz of [-0.14, 0.06]) solid.add(new T.BoxGeometry(1.5, 0.07, 0.18), WOOD[0], x, 0.45, z + oz);
    solid.add(new T.BoxGeometry(1.5, 0.3, 0.07), WOOD[1], x, 0.78, z - 0.28, -0.15);
    for (const ox of [-0.62, 0.62]) { iron.add(new T.BoxGeometry(0.08, 0.45, 0.45), '#2c2733', x + ox, 0.22, z - 0.04); iron.add(new T.BoxGeometry(0.07, 0.55, 0.07), '#2c2733', x + ox, 0.68, z - 0.28); }
    shade.push([x, z, 0.95, 0.45]);
  };
  const stall = (x, z, c1) => {
    solid.add(new T.BoxGeometry(1.7, 0.75, 0.7), WOOD[1], x, 0.38, z); solid.add(new T.BoxGeometry(1.85, 0.08, 0.85), WOOD[2], x, 0.79, z);
    for (const ox of [-0.82, 0.82]) for (const oz of [-0.36, 0.36]) solid.add(cyl(0.035, 0.035, 1.55, 6), '#4f321c', x + ox, 1.55, z + oz);
    for (let i = 0; i < 7; i++) solid.add(new T.BoxGeometry(0.28, 0.05, 1.05), i % 2 ? '#e9dcc0' : c1, x - 0.84 + i * 0.28, 2.32, z + 0.06, 0.24);
    for (let i = 0; i < 7; i++) solid.add(new T.ConeGeometry(0.14, 0.2, 4), i % 2 ? '#e9dcc0' : c1, x - 0.84 + i * 0.28, 2.12, z + 0.57, Math.PI, Math.PI / 4);
    for (let i = 0; i < (high ? 16 : 7); i++) solid.add(new T.IcosahedronGeometry(0.1, 1), ['#d9534f', '#e8a33d', '#6fae4c'][i % 3], x - 0.7 + (i % 8) * 0.2, 0.92, z - 0.1 + Math.floor(i / 8) * 0.24);
    shade.push([x, z, 1.15, 0.7]);
  };
  // the gaps between the shop fronts (the armory is wide: its two gaps hold only small things)
  const landX = STATIONS.map((s) => s.land.x);
  for (let i = 0; i + 1 < landX.length; i++) {
    const x = (landX[i] + landX[i + 1]) / 2, wide = [STATIONS[i].id, STATIONS[i + 1].id].some((id) => id === 'armory' || id === 'gate' || id === 'training');
    if (wide) { barrel(x - 0.1, -6, 0.9); if (high) sack(x + 0.3, -5.8); }
    else if (i % 3 === 0) { barrel(x - 0.3, -6.6); barrel(x + 0.35, -6.3, 0.85); crate(x, 0, -7.3, 0.7, 0.3); if (high) crate(x + 0.05, 0.7, -7.3, 0.45, 0.8); }
    else if (i % 3 === 1) { planter(x, -6.2); if (high) tree(x, -10.4, 1.05); }
    else { crate(x - 0.25, 0, -6.5, 0.66, -0.4); sack(x + 0.4, -6.2); sack(x + 0.25, -6.75); }
  }
  // the street's two ends: a market corner, trees and lamps, so the paving does not just stop
  for (const side of [-1, 1]) {
    stall(side * 39.5, -6.6, side < 0 ? '#2f7f9e' : '#b9384f'); barrel(side * 37.8, -6.4); crate(side * 41.2, 0, -6.2, 0.7, side * 0.5);
    bench(side * 39.4, -2.6); planter(side * 37.9, 1.8); planter(side * 39.6, 7.6);
    for (const [x, z, s] of [[38.5, -11, 1.2], [42.5, -4, 1], [41.5, 4, 1.15], [45, -12, 1.4], [46, 0, 1.25], [44, 9, 1], [50, -7, 1.5], [52, 5, 1.3]]) tree(side * x, z, s);
  }
  // trees behind the houses and beside the plaza's view of the town
  for (let x = -34.8; x <= 34.8; x += high ? 5.8 : 11.6) tree(x + (rnd() - 0.5) * 2, -17.6 + rnd(), 0.8 + rnd() * 0.5);
  if (high) { bench(-20.3, -6.1); bench(20.3, -6.3); }
  // the near side: stone bollards and a chain
  for (let x = -36.25; x <= 36.3; x += GAP / 2) {
    solid.add(cyl(0.14, 0.19, 0.6, 8), '#7b7085', x, 0.3, 7.6); solid.add(new T.SphereGeometry(0.15, 10, 6), '#8d8298', x, 0.66, 7.6); shade.push([x, 7.6, 0.34, 0.34]);
  }
  for (let x = -36.25; x < 36; x += GAP / 2) for (let k = 0; k < 10; k++) {
    const u = (k + 0.5) / 10; iron.add(new T.TorusGeometry(0.075, 0.018, 4, 8), '#4a4454', x + u * GAP / 2, 0.55 - Math.sin(u * Math.PI) * 0.18, 7.6, k % 2 ? Math.PI / 2 : 0);
  }
  // two rift stones flanking the plaza
  const crystals = [];
  for (const side of [-1, 1]) {
    const x = side * 3.55, z = -6.3;
    solid.add(new T.CylinderGeometry(0.42, 0.55, 0.3, 8), '#6d6378', x, 0.15, z); solid.add(cyl(0.26, 0.34, 0.9), '#5d546a', x, 0.75, z); solid.add(cyl(0.4, 0.3, 0.18), '#7b7085', x, 1.29, z);
    const c = new T.Mesh(new T.OctahedronGeometry(0.3), new T.MeshStandardMaterial({color: 0x0a2233, emissive: 0x38bdf8, emissiveIntensity: 1.6, roughness: 0.3, flatShading: true}));
    c.scale.set(1, 1.7, 1); c.position.set(x, 1.8, z); group.add(c); crystals.push(c);
    halos.push(x, 1.8, z + 0.3); shade.push([x, z, 0.75, 0.75]);
  }

  /* what stands on the ground: a soft shadow under each thing, warm light in front of each shop and lamp */
  for (const s of STATIONS) {
    if (s.id !== 'gate') shade.push([s.land.x, s.land.z, s.id === 'armory' ? 4.4 : 3.1, s.id === 'armory' ? 3 : 2.6]);
    warm.push([s.land.x, s.door.z - 0.9, 2.3, 2]);
  }
  const glowMap = spot(T, [[0, '#ffffffff'], [0.3, '#ffffff77'], [1, '#00000000']]);
  const darkMap = spot(T, [[0, '#000000cc'], [0.55, '#00000088'], [1, '#00000000']]);
  group.add(pools(T, shade, new T.MeshBasicMaterial({map: darkMap, transparent: true, depthWrite: false}), 0.035));
  group.add(pools(T, warm, new T.MeshBasicMaterial({map: glowMap, color: 0xff9a3c, transparent: true, opacity: 0.3, blending: T.AdditiveBlending, depthWrite: false}), 0.045));
  group.add(pools(T, [[0, LAND_Z + 1.4, 3.6, 3], [PLAZA.x, PLAZA.z, 3.4, 3.4]], new T.MeshBasicMaterial({map: glowMap, color: 0x6d7dff, transparent: true, opacity: 0.2, blending: T.AdditiveBlending, depthWrite: false}), 0.055));

  const grain = (() => {   // wood grain and stone speckle for everything made here
    const [c, g] = canvas(256, 256), r = seeded(55); g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 260; i++) { g.fillStyle = r() < 0.5 ? '#00000022' : '#ffffff2a'; g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 8 + r() * 60); }
    for (let i = 0; i < 2600; i++) { g.fillStyle = r() < 0.5 ? '#00000026' : '#ffffff30'; g.fillRect(r() * 256, r() * 256, 2, 2); }
    return texture(T, c, 2);
  })();
  const propMesh = solid.mesh(new T.MeshStandardMaterial({map: grain, vertexColors: true, roughness: 0.86, metalness: 0}));
  propMesh.castShadow = high; propMesh.receiveShadow = true;
  const ironMesh = iron.mesh(new T.MeshStandardMaterial({vertexColors: true, roughness: 0.45, metalness: 0.65})); ironMesh.castShadow = high;
  const glassMesh = glass.mesh(new T.MeshBasicMaterial({vertexColors: true})); glassMesh.material.color.setScalar(2.4);
  const leafMesh = foliage.mesh(new T.MeshLambertMaterial({map: leafPicture(T, a), vertexColors: true, alphaTest: 0.45, side: T.DoubleSide, forceSinglePass: true, emissive: 0x06120e}));
  leafMesh.castShadow = false;
  group.add(propMesh, ironMesh, glassMesh, leafMesh);
  group.add(points(T, halos, glowMap, 1.9, 0x9a5a22, T.AdditiveBlending));
  group.add(points(T, bulbs, glowMap, 0.34, 0xffd58a, T.AdditiveBlending));
  const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(wire, 3)); group.add(new T.LineSegments(lg, new T.LineBasicMaterial({color: 0x17131f})));

  // fireflies over the trees and the plaza (High)
  let flies = null, home = [];
  if (high) {
    for (let i = 0; i < 90; i++) home.push((rnd() - 0.5) * 80, 0.6 + rnd() * 3.4, -16 + rnd() * 18);
    flies = points(T, home, glowMap, 0.16, 0xd8ff9a, T.AdditiveBlending); group.add(flies);
  }

  farTown(T, group, high);
  sky(T, group, high);

  function tick(dt, t) {
    banners.forEach((m, i) => { if (high) m.rotation.x = Math.sin(t * 1.3 + i * 1.7) * 0.09; });
    crystals.forEach((c) => { c.rotation.y += dt * 0.6; });
    runes.material.opacity = 0.55 + Math.sin(t * 1.2) * 0.2;
    if (flies) {
      const p = flies.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) p.setXYZ(i, home[i * 3] + Math.sin(t * 0.4 + i) * 0.8, home[i * 3 + 1] + Math.sin(t * 0.9 + i * 2.3) * 0.35, home[i * 3 + 2] + Math.cos(t * 0.5 + i * 1.3) * 0.7);
      p.needsUpdate = true;
    }
  }
  return {group, tick};
}

/* ---------------- the night's light, worn while the town is on screen and handed back after ---------------- */
export function createMood(V, ORG, high) {
  const {THREE: T, scene, hemi, key} = V;
  let fill = null; scene.traverse((o) => { if (!fill && o.isDirectionalLight && o !== key) fill = o; });
  if (!fill) throw new Error('town: the fill light is gone');
  const lamps = [hemi, key, fill];
  let saved = null;
  const snap = () => ({lamps: lamps.map((l) => ({color: l.color.clone(), ground: l.groundColor && l.groundColor.clone(), i: l.intensity, p: l.position.clone(), t: l.target && l.target.position.clone()})), fog: [scene.fog.color.clone(), scene.fog.near, scene.fog.far]});
  return {
    // x: where the player is, so the shadows are drawn round them
    wear(x) {
      if (!saved) saved = snap();
      hemi.color.set(0x9aa6e6); hemi.groundColor.set(0x4a2c1e); hemi.intensity = 1.15;
      key.color.set(0xcdd8ff); key.intensity = 1.5;
      fill.color.set(0xffd2a4); fill.intensity = 0.85;
      const sx = ORG[0] + Math.round(x / 2) * 2;
      key.position.set(sx - 9, ORG[1] + 20, ORG[2] + 13); key.target.position.set(sx, ORG[1], ORG[2] - 3); key.target.updateMatrixWorld();
      scene.fog.color.set(0x2a1c46); scene.fog.near = 34; scene.fog.far = 150;
    },
    off() {
      if (!saved) return;
      lamps.forEach((l, i) => { const s = saved.lamps[i]; l.color.copy(s.color); if (s.ground) l.groundColor.copy(s.ground); l.intensity = s.i; l.position.copy(s.p); if (s.t) { l.target.position.copy(s.t); l.target.updateMatrixWorld(); } });
      scene.fog.color.copy(saved.fog[0]); scene.fog.near = saved.fog[1]; scene.fog.far = saved.fog[2];
      saved = null;
    },
  };
}
