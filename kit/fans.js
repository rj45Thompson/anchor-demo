// The beach crowd of every toy-style game: little block people, no two alike, one draw call. Each one gets a body (grown-up or child, slim or wide), skin, hair, maybe a hat,
// a few sunglasses, clothes from a small palette, and one habit of their own (watch, hands on hips, clap, wave, film, drink, shade the eyes, chat). They follow the play with
// their heads, some sit until something happens, and a cheer runs through them person by person. All movement is in the vertex shader, nothing is uploaded per frame.
//   const fans = makeFans(T, spots, {shadow, palette, haze});  parent.add(fans.mesh)      spots: [{x, y, z, ry, s, sit, kid}] feet at y, looking along +z at ry = 0, s = height
//   every frame   fans.tick(t, dt, cheer 0..1, aim {x, z} or null)                         aim is in the space of the parent
//   a spot can also fix {mood, prop, en}: mood 9 = holds a sign up; prop 6 = a foam finger. fans.sad(0..1): they let their heads hang
//   extra: {key, patch(shader)} for a game that wants its own light on them. fans.push(fx) pushes some of them aside; fans.half(true) draws every second one, fans.thin() keeps every second one
export const PALETTE = { shirts: [0xe8503f, 0xf5bd3a, 0x3a9bdc, 0xf6ecd4, 0x2fa584, 0x33589c, 0xec82a4, 0xfaf6ea, 0xec8630], pants: [0x3f66a0, 0xc9a66e, 0x2f3d5e, 0xbf4a40, 0xe8e0cc, 0x4f7d66], hats: [0xd8483c, 0x2f6fae, 0xf2ead6, 0x3d8f7a, 0xe8a93a] };
const SKIN = [0xf6cfae, 0xeab68d, 0xd29a6c, 0xa96f48, 0x7d4e33, 0xf2c39f], HAIR = [0x2a1d18, 0x4a2f20, 0x7a4b28, 0xc98f3e, 0xe3bd68, 0x8a4426, 0xb9b4ac, 0x34231b, 0x5a3a26];
const HIP = 0.41, KNEE = 0.225, SHX = 0.165, SHY = 0.665, ELB = 0.525, NECK = 0.7;

function body(T) {
  const P = [], N = [], A = [];
  // a block with cut corners: w, h, d round cx, cy, cz; top: how much narrower it is at the top; slot = colour, limb = what carries it, grp/v = shown only for that variant
  const block = (w, h, d, cx, cy, cz, slot, limb = 0, grp = 0, v = 0, { cut = 0.18, top = 1, ao = 0.25 } = {}) => {
    if (Math.min(w, d) < 0.09 || (grp === 1 && cut < 0.2)) cut = 0; const c = Math.min(w, d) * cut, X = w / 2, Z = d / 2, ring = cut ? [[X - c, -Z], [-X + c, -Z], [-X, -Z + c], [-X, Z - c], [-X + c, Z], [X - c, Z], [X, Z - c], [X, -Z + c]] : [[X, -Z], [-X, -Z], [-X, Z], [X, Z]];
    const lo = ring.map(([x, z]) => [cx + x, cy - h / 2, cz + z]), hi = ring.map(([x, z]) => [cx + x * top, cy + h / 2, cz + z * top]), n = ring.length;
    const tri = (a, b, e, da, db, de) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w2 = [e[0] - a[0], e[1] - a[1], e[2] - a[2]]; let q = [u[1] * w2[2] - u[2] * w2[1], u[2] * w2[0] - u[0] * w2[2], u[0] * w2[1] - u[1] * w2[0]]; const l = Math.hypot(...q) || 1; q = q.map((k) => k / l); [[a, da], [b, db], [e, de]].forEach(([p, s]) => { P.push(...p); N.push(...q); A.push(slot + s, limb, grp, v); }); };
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(lo[i], lo[j], hi[j], ao, ao, 0); tri(lo[i], hi[j], hi[i], ao, 0, 0); }
    for (let i = 1; i < n - 1; i++) { tri(hi[0], hi[i], hi[i + 1], 0, 0, 0); tri(lo[0], lo[i + 1], lo[i], ao, ao, ao); }
  };
  const NC = { cut: 0, ao: 0 };
  // legs: thigh in trouser colour, shin in skin or trousers, shoe
  for (const s of [-1, 1]) { const x = s * 0.072, L = s < 0 ? 6 : 8; block(0.125, HIP - KNEE + 0.02, 0.14, x, (HIP + KNEE) / 2, 0, 2, L, 4, 0); block(0.1, HIP - KNEE + 0.02, 0.115, x, (HIP + KNEE) / 2, 0, 0, L, 4, 1);
    block(0.1, KNEE - 0.03, 0.11, x, KNEE / 2 + 0.02, 0, 0, L + 1, 5, 0); block(0.118, KNEE - 0.03, 0.13, x, KNEE / 2 + 0.02, 0, 2, L + 1, 5, 1); block(0.118, 0.05, 0.185, x, 0.025, 0.025, 7, L + 1, 0, 0, { ao: 0.4 }); }
  block(0.3, 0.3, 0.18, 0, 0.55, 0, 1, 0, 0, 0, { top: 0.94, ao: 0.3 }); block(0.285, 0.05, 0.175, 0, 0.405, 0, 2, 0, 4, 0);
  block(0.36, 0.17, 0.26, 0, 0.38, 0, 1, 0, 4, 1, { top: 0.74, ao: 0.35 });      // the skirt of a dress
  block(0.1, 0.05, 0.1, 0, 0.71, 0, 0, 0, 0, 0, { ao: 0.6 });
  for (const s of [-1, 1]) { const x = s * (SHX + 0.028), L = s < 0 ? 2 : 4; block(0.086, 0.1, 0.105, x, SHY - 0.03, 0, 1, L); block(0.066, 0.11, 0.076, x, 0.575, 0, 0, L, 0, 0, { ao: 0.1 }); block(0.064, 0.115, 0.072, x, 0.472, 0, 0, L + 1, 0, 0, { ao: 0 }); block(0.074, 0.062, 0.084, x, 0.392, 0, 0, L + 1); }
  // head and face
  block(0.25, 0.225, 0.225, 0, 0.835, 0, 0, 1, 0, 0, { cut: 0.12, ao: 0.18 });
  for (const s of [-1, 1]) { block(0.034, 0.046, 0.01, s * 0.056, 0.85, 0.113, 5, 1, 0, 0, NC); block(0.05, 0.012, 0.01, s * 0.057, 0.892, 0.113, 3, 1, 0, 0, NC); block(0.03, 0.055, 0.05, s * 0.133, 0.84, 0, 0, 1); }
  block(0.07, 0.045, 0.01, 0, 0.775, 0.112, 9, 1, 6, 0, NC); for (const s of [-1, 1]) block(0.018, 0.02, 0.01, s * 0.042, 0.786, 0.112, 9, 1, 0, 0, NC);   // the corners go up: a friendly face
  block(0.036, 0.03, 0.025, 0, 0.818, 0.12, 0, 1);
  // hair: 0 short, 1 bob, 2 pony tail, 3 long, 4 bun, 5 none, 6 curls
  const cap = (v) => { block(0.274, 0.06, 0.25, 0, 0.945, -0.004, 3, 1, 1, v, { top: 0.9, ao: 0 }); block(0.27, 0.13, 0.07, 0, 0.875, -0.098, 3, 1, 1, v); };
  cap(0); block(0.274, 0.035, 0.03, 0, 0.92, 0.112, 3, 1, 1, 0); block(0.02, 0.07, 0.12, -0.134, 0.895, -0.03, 3, 1, 1, 0); block(0.02, 0.07, 0.12, 0.134, 0.895, -0.03, 3, 1, 1, 0);
  cap(1); for (const s of [-1, 1]) block(0.045, 0.2, 0.2, s * 0.135, 0.845, -0.02, 3, 1, 1, 1); block(0.27, 0.2, 0.06, 0, 0.83, -0.11, 3, 1, 1, 1); block(0.15, 0.04, 0.03, -0.055, 0.922, 0.112, 3, 1, 1, 1);
  cap(2); block(0.09, 0.09, 0.09, 0, 0.9, -0.17, 3, 1, 1, 2); block(0.075, 0.2, 0.07, 0, 0.79, -0.195, 3, 1, 1, 2, { top: 1.3 }); block(0.27, 0.035, 0.03, 0, 0.922, 0.11, 3, 1, 1, 2);
  cap(3); for (const s of [-1, 1]) block(0.045, 0.3, 0.12, s * 0.137, 0.8, -0.045, 3, 1, 1, 3); block(0.28, 0.34, 0.06, 0, 0.77, -0.12, 3, 1, 1, 3); block(0.12, 0.04, 0.03, 0.07, 0.922, 0.112, 3, 1, 1, 3);
  cap(4); block(0.12, 0.1, 0.12, 0, 1.0, -0.05, 3, 1, 1, 4); block(0.27, 0.03, 0.03, 0, 0.925, 0.11, 3, 1, 1, 4);
  for (const [x, y, z, r] of [[0, 0.97, 0, 0.21], [-0.105, 0.94, 0.03, 0.12], [0.105, 0.94, 0.03, 0.12], [-0.115, 0.89, -0.06, 0.13], [0.115, 0.89, -0.06, 0.13], [0, 0.9, -0.11, 0.17], [0.03, 0.955, 0.085, 0.1], [-0.05, 0.955, 0.08, 0.1]]) block(r, r * 0.8, r, x, y, z, 3, 1, 1, 6, { cut: 0.28 });
  // hats: 1 cap, 2 straw hat, 3 bucket hat, 4 visor
  block(0.285, 0.075, 0.262, 0, 0.957, 0, 4, 1, 2, 1, { top: 0.8 }); block(0.2, 0.018, 0.12, 0, 0.927, 0.17, 4, 1, 2, 1);
  block(0.5, 0.02, 0.48, 0, 0.932, 0, 8, 1, 2, 2, { cut: 0.3 }); block(0.28, 0.1, 0.26, 0, 0.985, 0, 8, 1, 2, 2, { top: 0.85, cut: 0.28 }); block(0.288, 0.028, 0.268, 0, 0.955, 0, 4, 1, 2, 2, { cut: 0.28 });
  block(0.36, 0.05, 0.34, 0, 0.925, 0, 4, 1, 2, 3, { top: 0.8, cut: 0.28 }); block(0.28, 0.07, 0.26, 0, 0.975, 0, 4, 1, 2, 3, { top: 0.88, cut: 0.25 });
  block(0.28, 0.032, 0.255, 0, 0.922, 0, 4, 1, 2, 4); block(0.2, 0.014, 0.1, 0, 0.918, 0.165, 4, 1, 2, 4);
  // sunglasses
  for (const s of [-1, 1]) { block(0.086, 0.052, 0.014, s * 0.058, 0.852, 0.12, 5, 1, 3, 1, NC); block(0.01, 0.014, 0.12, s * 0.129, 0.86, 0.06, 5, 1, 3, 1, NC); } block(0.04, 0.014, 0.014, 0, 0.86, 0.12, 5, 1, 3, 1, NC);
  // in the hand: 4 a phone, 5 a cup, 3 a small flag, 6 a foam finger
  const hx = SHX + 0.028; block(0.055, 0.1, 0.014, hx, 0.35, 0.04, 5, 5, 7, 4, NC); block(0.06, 0.05, 0.09, hx, 0.385, 0.06, 6, 5, 7, 5, { top: 1 }); block(0.014, 0.34, 0.014, hx, 0.36, 0.05, 8, 5, 7, 3, NC); block(0.012, 0.11, 0.17, hx, 0.24, 0.14, 4, 5, 7, 3, NC); block(0.17, 0.16, 0.07, hx, 0.33, 0, 4, 5, 7, 6); block(0.062, 0.17, 0.062, hx, 0.175, 0, 4, 5, 7, 6); block(0.05, 0.09, 0.06, hx + 0.09, 0.3, 0, 4, 5, 7, 6);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('aP', new T.Float32BufferAttribute(A, 4)); return g;
}

const HEAD = `attribute vec4 aP, aI, aJ, aC1, aC2; uniform float uT, uF, uS, uSad; uniform vec3 uAim; varying vec3 vCol; varying vec3 vPat;
vec3 unp(float f) { vec3 c = vec3(floor(f / 65536.0), floor(mod(f, 65536.0) / 256.0), mod(f, 256.0)) / 255.0; return pow(c, vec3(2.2)); }
vec3 rx(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); }
vec3 ry(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s); }
vec3 rz(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z); }
float once(float t, float ph, float len) { return smoothstep(len, len + 0.12, sin(t + ph)); }
// one person; w = 1 for a point, 0 for a normal
vec3 pose(vec3 p, float w) {
  float limb = aP.y, ph = aJ.x * 6.2832, own = 0.75 + 0.5 * fract(aJ.x * 7.31), t = uT * own, m = aJ.y, en = aJ.z, kind = fract(aJ.x * 13.7);
  float c = smoothstep(0.02 + 0.3 * (1.0 - en), 0.75, mix(uF, uS, fract(aJ.x * 3.17))) * (0.55 + 0.45 * en), low = uSad * smoothstep(0.0, 0.5, uSad * 1.5 - fract(aJ.x * 4.3)), sit = aJ.w * (1.0 - smoothstep(0.15, 0.55, c));
  if (limb == 1.0) { p = (p - w * vec3(0.0, ${NECK}, 0.0)) * mix(1.0, aC2.w, w); vec2 f = normalize(instanceMatrix[2].xz), d = uAim.xy - instanceMatrix[3].xz; float turn = uAim.z * clamp(atan(d.x * f.y - d.y * f.x, dot(d, f)), -1.1, 1.1) * 0.8;
    float chat = m == 7.0 ? (fract(aJ.x * 5.3) < 0.5 ? 0.9 : -0.9) * once(uT * 0.31, ph, -0.2) * (1.0 - c) : 0.0; turn = mix(turn, 0.0, abs(chat) * 0.9) + chat + 0.4 * sin(t * 0.8 + ph) * sin(t * 0.47 + ph * 2.0);
    p = rx(p, 0.07 * sin(t * 0.9 + ph) + 0.05 - 0.22 * c + (m == 7.0 ? 0.09 * sin(t * 3.1) * abs(chat) : 0.0) + 0.5 * low); p = ry(rz(p, 0.06 * sin(t * 0.6 + ph * 3.0)), turn) + w * vec3(0.0, ${NECK}, 0.0); }
  else if (limb >= 2.0 && limb <= 5.0) {
    float sd = limb < 3.5 ? -1.0 : 1.0; bool R = sd > 0.0; vec4 a = vec4(0.06 * sin(t * 0.9 + ph + sd), 0.09, -0.15, 0.0), b;   // shoulder forward, shoulder out, elbow forward, elbow in
    if (sit > 0.5) a = vec4(-0.55, 0.06, -0.7, 0.25);
    if (m == 1.0 && sit < 0.5) a = vec4(0.25, 0.72, -0.2, 1.75);
    if (m == 2.0) { float k = once(uT * 1.1, ph, 0.0); a = mix(a, vec4(-0.95, -0.12 + 0.16 * sin(t * 13.0), -0.95, 0.25), k); }
    if (m == 3.0) { float k = once(uT * 0.9, ph, 0.1); if (R) a = mix(a, vec4(-0.1, 2.55, 0.0, 0.35 * sin(t * 8.0)), k); }
    if (m == 4.0) a = vec4(-1.32 + 0.03 * sin(t), -0.2, R ? -0.35 : -0.5, 0.15);
    if (m == 5.0 && R) { float k = once(uT * 0.7, ph, 0.6); a = mix(vec4(-0.35, 0.1, -1.25, 0.1), vec4(-1.15, 0.1, -1.75, 0.35), k); }
    if (m == 6.0 && R) a = vec4(-1.75 + 0.05 * sin(t * 0.7), 0.35, -1.75, 0.75);
    if (m == 7.0) { float k = once(uT * 0.31, ph, -0.2); a = mix(a, vec4(-0.45 + 0.2 * sin(t * 3.3 + sd), 0.22, -1.05 + 0.3 * sin(t * 4.1 + sd * 2.0), 0.0), k); }
    float beat = sin(t * 7.0 + ph); if (kind < 0.42) b = vec4(-0.15, 2.55 + 0.22 * beat, -0.1, 0.25 * beat); else if (kind < 0.68) b = R ? vec4(-2.6 + 0.35 * beat, 0.25, -0.35 - 0.5 * max(beat, 0.0), 0.0) : vec4(0.1, 0.3, -1.2, 0.3); else b = vec4(-1.7, -0.1 + 0.17 * sin(t * 15.0 + ph), -0.75, 0.2);
    if (m == 9.0) a = b = vec4(-0.12, 2.72, 0.0, 0.0);
    a = mix(a, b, smoothstep(0.1, 0.8, c)); if (m != 9.0) a = mix(a, kind < 0.4 ? vec4(-2.35, 0.42, -1.5, 0.95) : vec4(0.1, 0.03, -0.2, 0.0), low); vec3 sh = vec3(sd * ${(SHX + 0.028).toFixed(3)}, ${SHY}, 0.0), el = vec3(sh.x, ${ELB}, 0.0);
    if (limb == 3.0 || limb == 5.0) { p = rz(rx(p - w * el, a.z), -sd * a.w) + w * el; } p = rx(rz(p - w * sh, sd * a.y), a.x) + w * sh; }
  else if (limb >= 6.0) { float sd = limb < 7.5 ? -1.0 : 1.0, kick; vec3 hp = vec3(sd * 0.072, ${HIP}, 0.0), kn = vec3(hp.x, ${KNEE}, 0.0); kick = 0.16 * sin(t * 1.7 + ph + sd) * sit * (kind < 0.5 ? 1.0 : 0.15);
    if (limb == 7.0 || limb == 9.0) p = rx(p - w * kn, 1.42 * sit + kick) + w * kn; p = rx(p - w * hp, -1.48 * sit) + w * hp; }
  if (limb < 5.5) { float lean = (1.0 - c) * 0.075 * sin(t * 1.1 + ph) + c * 0.06 * sin(t * 3.5 + ph); if (m == 9.0) lean = 0.0; vec3 o = vec3(0.0, ${HIP}, 0.0); p = rx(rz(p - w * o, lean), sit * 0.1 + 0.3 * low + 0.02 * sin(t * 1.3 + ph)) + w * o; }
  if (w > 0.5) { p.x *= mix(1.0, aC2.z, step(p.y, 0.72)); p.z *= mix(1.0, aC2.z, step(p.y, 0.72)); p.y -= sit * ${(HIP - 0.07).toFixed(3)}; p.y += (en > 0.45 ? 0.17 * en : 0.02) * c * abs(sin(t * 5.2 + ph)); }
  return p;
}
bool gone() { float g = aP.z, v = aP.w; if (g == 1.0) return abs(aI.x - v) > 0.5 || (aI.y > 0.5 && aI.y < 3.5 && position.y > 0.935); if (g == 2.0) return abs(aI.y - v) > 0.5; if (g == 3.0) return mod(aI.z, 2.0) < 0.5; if (g == 4.0) return abs(mod(floor(aI.z / 2.0), 2.0) - v) > 0.5; if (g == 5.0) return abs(floor(aI.z / 4.0) - v) > 0.5; if (g == 7.0) return abs(aI.w - v) > 0.5; return false; }
`;
const BEGIN = `#include <begin_vertex>
  if (gone()) transformed = vec3(0.0, 0.4, 0.0); else { if (aP.z == 6.0) transformed.y = 0.775 + (transformed.y - 0.775) * (0.3 + 1.2 * uF); transformed = pose(transformed, 1.0); }`;
const COLOUR = `  { float sl = floor(aP.x), ao = 1.0 - 0.75 * fract(aP.x); vec3 k = sl == 0.0 ? unp(aC1.x) : sl == 1.0 ? unp(aC1.y) : sl == 2.0 ? unp(aC1.z) : sl == 3.0 ? unp(aC1.w) : sl == 4.0 ? unp(aC2.x) : sl == 5.0 ? vec3(0.012, 0.010, 0.014) : sl == 6.0 ? vec3(0.75, 0.72, 0.66) : sl == 7.0 ? mix(unp(aC1.w) * 0.6, vec3(0.6, 0.58, 0.52), step(0.5, fract(aJ.x * 9.1))) : sl == 8.0 ? vec3(0.62, 0.42, 0.17) : unp(aC1.x) * vec3(0.42, 0.16, 0.14); vCol = k * ao; vPat = vec3(position.xy, sl == 1.0 ? aC2.y : 0.0); }`;

// puts everyone on the plank under them; whoever would hang in a gap or behind a plank gives up the seat. Each spot has a row number
export function settle(T, stands, spots) {
  stands.updateMatrixWorld(true); const ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0), v = new T.Vector3(), inv = new T.Matrix4(), par = stands.parent; if (par) { par.updateMatrixWorld(true); inv.copy(par.matrixWorld).invert(); }
  const top = {}; for (const q of spots) { v.set(q.x, 9, q.z); if (par) v.applyMatrix4(par.matrixWorld); ray.set(v, down); const h = ray.intersectObject(stands, true)[0]; q.hit = h ? (par ? h.point.applyMatrix4(inv).y : h.point.y) : -99; (top[q.row] ||= []).push(q.hit); }
  for (const r in top) { top[r].sort((a, b) => a - b); top[r] = top[r][Math.floor(top[r].length * 0.6)]; }
  return spots.filter((q) => { q.y = q.hit; return Math.abs(q.hit - top[q.row]) < 0.14; });
}
export async function settleAsync(T, stands, spots, slice) {   // the same, with a yield (slice, arcade/slice.js) between the rays: one piece of the beach load never blocks a frame
  stands.updateMatrixWorld(true); const ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0), v = new T.Vector3(), inv = new T.Matrix4(), par = stands.parent; if (par) { par.updateMatrixWorld(true); inv.copy(par.matrixWorld).invert(); }
  const top = {}; for (const q of spots) { await slice(); v.set(q.x, 9, q.z); if (par) v.applyMatrix4(par.matrixWorld); ray.set(v, down); const h = ray.intersectObject(stands, true)[0]; q.hit = h ? (par ? h.point.applyMatrix4(inv).y : h.point.y) : -99; (top[q.row] ||= []).push(q.hit); }
  for (const r in top) { top[r].sort((a, b) => a - b); top[r] = top[r][Math.floor(top[r].length * 0.6)]; }
  return spots.filter((q) => { q.y = q.hit; return Math.abs(q.hit - top[q.row]) < 0.14; });
}

const S = 12.9898; const hash = (n) => { const v = Math.sin(n * S) * 43758.5453; return v - Math.floor(v); };
export function makeFans(T, spots, { shadow = false, palette = PALETTE, haze = null, lift = 0.1, seed = 3, kids = 0.2, extra = null, twinR = 0 } = {}) {
  let k = seed; const rnd = () => hash(k++), n = spots.length, g = body(T), PAL = { ...PALETTE, ...palette }, arr = (z) => new Float32Array(n * z), I = arr(4), J = arr(4), C1 = arr(4), C2 = arr(4);
  // a pick that never gives two people next to each other the same thing
  const last = {}, pick = (key, list) => { let i = Math.floor(rnd() * list.length); const l = last[key] || (last[key] = []); for (let q = 0; q < 6 && l.includes(i); q++) i = Math.floor(rnd() * list.length); l.push(i); if (l.length > Math.min(3, list.length - 2)) l.shift(); return list[i]; };
  const o = new T.Object3D(), list = spots.map((q) => ({ ...q }));
  const geo = g, u = { uT: { value: 0 }, uF: { value: 0 }, uS: { value: 0 }, uSad: { value: 0 }, uAim: { value: new T.Vector3(0, 0, 0) }, uHz: { value: new T.Vector4(0, 0, 0, 0) }, uLift: { value: lift } };
  if (haze) { const c = new T.Color(haze[0]); u.uHz.value.set(c.r, c.g, c.b, haze[1]); }
  const mat = new T.MeshLambertMaterial({ color: 0xffffff }), patch = (sh, colour) => { Object.assign(sh.uniforms, u); sh.vertexShader = HEAD + sh.vertexShader.replace('#include <begin_vertex>', BEGIN + (colour ? COLOUR : '')).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal = pose(objectNormal, 0.0);');
    if (colour) sh.fragmentShader = 'uniform vec4 uHz; uniform float uLift; varying vec3 vCol; varying vec3 vPat;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  vec3 fan = vCol; if (vPat.z > 2.5) fan = mix(fan, vec3(0.78, 0.74, 0.66), step(0.60, vPat.y)); else if (vPat.z > 1.5) fan = mix(fan, vec3(0.82, 0.79, 0.72), step(0.5, fract(vPat.y * 11.0)) * 0.85); else if (vPat.z > 0.5) fan = mix(fan, fan * 0.45 + 0.02, step(abs(vPat.y - 0.56), 0.035));
  diffuseColor.rgb *= mix(fan, uHz.rgb, uHz.a);`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * uLift;'); if (colour) extra?.patch(sh); };
  mat.onBeforeCompile = (sh) => patch(sh, true); mat.customProgramCacheKey = () => 'kit-fans-2' + (extra?.key || '');
  const mesh = new T.InstancedMesh(geo, mat, n); mesh.frustumCulled = false; mesh.receiveShadow = true;
  if (shadow) { mesh.castShadow = true; const d = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); d.onBeforeCompile = (sh) => patch(sh, false); d.customProgramCacheKey = () => 'kit-fans-d2'; mesh.customDepthMaterial = d; }
  const put = (i, dx = 0, dy = 0, dz = 0) => { const q = list[i]; o.position.set(q.x + dx, q.y + dy, q.z + dz); o.rotation.set(0, q.ry || 0, 0); o.scale.setScalar(q.h); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); };
  list.forEach((q, i) => { const kid = q.kid ?? rnd() < kids, she = rnd() < 0.5, dress = she && rnd() < 0.5, hair = pick('hair', she ? [1, 2, 3, 4, 6, 1, 3] : [0, 0, 0, 6, 5, 0, 0]), hat = pick('hat', [0, 0, 1, 0, 2, 0, 3, 0, 4, 0, 0]), mood0 = q.sit ? pick('mood', [0, 2, 5, 7, 6, 0, 4, 3]) : pick('mood', kid ? [0, 3, 2, 3, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7, 0]), mood = q.mood ?? mood0;
    q.h = q.s * (kid ? 0.66 + 0.1 * rnd() : 0.92 + 0.16 * rnd()); q.kid = kid;
    I.set([hair, hat, (rnd() < 0.17 && !kid ? 1 : 0) + (dress ? 2 : 0) + (!dress && rnd() < 0.35 ? 4 : 0), q.prop ?? (mood === 4 || mood === 5 ? mood : rnd() < 0.08 ? 3 : 0)], i * 4);
    J.set([rnd() * 0.998 + 0.001, mood, q.en ?? (kid ? 0.7 + 0.3 * rnd() : rnd()), q.sit ? 1 : 0], i * 4); q.ph = J[i * 4];
    C1.set([pick('skin', SKIN), pick('shirt', PAL.shirts), pick('pants', PAL.pants), pick('hairc', HAIR)], i * 4);
    C2.set([pick('hatc', PAL.hats), pick('pat', dress ? [0, 0, 1, 0] : [0, 0, 1, 2, 3, 0]), kid ? 0.95 : 0.9 + 0.32 * rnd() * rnd(), kid ? 1.28 : 1], i * 4); put(i); });
  // no twins side by side: the shirt (then the hair colour) of anyone who looks like a neighbour within twinR is picked again, from the hash, so the other picks (and the count, and the draws) stay as they were
  for (const [col, all] of [[1, PAL.shirts], [3, HAIR]]) { const u = [...new Set(all)]; if (u.length < 3) continue; noTwins(list, Array.from({ length: n }, (_, i) => Math.max(0, u.indexOf(C1[i * 4 + col]))), u.length, { r: twinR || 1.1 * (spots.reduce((a, q) => a + (q.s || 1.5), 0) / Math.max(1, n)), seed: seed + col }).ids.forEach((v, i) => { C1[i * 4 + col] = u[v]; }); }
  for (const [nm, a] of [['aI', I], ['aJ', J], ['aC1', C1], ['aC2', C2]]) geo.setAttribute(nm, new T.InstancedBufferAttribute(a, 4));
  let moved = new Set(), aimed = 0;
  return { mesh, list, uniforms: u,
    tick(t, dt = 1 / 60, cheer = 0, aim = null) { const d = Math.min(0.1, dt); u.uT.value = t % 3600; const e = Math.max(0, Math.min(1, cheer)); u.uF.value += (e - u.uF.value) * (1 - Math.exp(-d * (e > u.uF.value ? 9 : 2.2))); u.uS.value += (e - u.uS.value) * (1 - Math.exp(-d * (e > u.uS.value ? 2.6 : 1.1)));
      if (aim) { const a = u.uAim.value, q = 1 - Math.exp(-d * 5); if (!aimed) { a.x = aim.x; a.y = aim.z; } aimed = 1; a.x += (aim.x - a.x) * q; a.y += (aim.z - a.y) * q; a.z = 1; } else u.uAim.value.z *= 1 - Math.min(1, d * 2); },
    // fx(spot) -> {dx, dy, dz} or null; only those who really move are written
    push(fx) { let dirty = false; for (let i = 0; i < list.length; i++) { const r = fx(list[i]); if (r) { put(i, r.dx, r.dy, r.dz); moved.add(i); dirty = true; } else if (moved.has(i)) { put(i); moved.delete(i); dirty = true; } } if (dirty) mesh.instanceMatrix.needsUpdate = true; },
    sad(v) { u.uSad.value = v; },
    thin() { let w = 0; for (let i = 0; i < list.length; i += 2, w++) { list[w] = list[i]; for (const a of [I, J, C1, C2]) a.copyWithin(w * 4, i * 4, i * 4 + 4); mesh.instanceMatrix.array.copyWithin(w * 16, i * 16, i * 16 + 16); } list.length = w; mesh.count = w; mesh.instanceMatrix.needsUpdate = true; for (const nm of ['aI', 'aJ', 'aC1', 'aC2']) geo.attributes[nm].needsUpdate = true; return w; },
    half(on) { mesh.count = on ? Math.ceil(list.length / 2) : list.length; } };
}

// ---- crowd options that need no THREE (node-testable; no game uses them yet, 12-28 CROWD_DECISION_1228.md) ----
// kinds of crowd: block = makeFans above (far/mid rows, one draw); painted = flat cut-outs of baked people (jukebox/js/crowd.js, very far, cheapest); near = a few real 3D people in front (≤ 40)
export const KINDS = { block: { draws: 1, tris: 340, from: 6, to: 60 }, painted: { draws: 1, tris: 2, from: 25, to: 400 }, near: { draws: 4, tris: 3000, from: 0, to: 9 } };
// which kind to draw a person at distance d: the nearest kind whose range holds d (near before block before painted), null when out of every range
export const kindAt = (d) => ['near', 'block', 'painted'].find((k) => d >= KINDS[k].from && d < KINDS[k].to) || null;
// the same trait for the same (seed, index, slot) every time, whatever else was added or removed: a game can add a row without re-dressing the crowd
export const traitOf = (seed, i, slot, count) => Math.floor(hash(seed * 7919 + i * 131 + slot * 17 + 0.5) * count);
// no twins side by side: ids[i] is the look of spots[i] (a person index, a shirt colour...). Any person who shares a look with another within `r` metres (same plane x, z) is re-picked,
// deterministically, from the other `count` looks. Returns a new array and the number of twins that could not be avoided (crowded by r with fewer than `count` looks)
export function noTwins(spots, ids, count, { r = 1.2, seed = 5 } = {}) {
  const out = ids.slice(), r2 = r * r, cell = new Map(), key = (x, z) => Math.floor(x / r) + ',' + Math.floor(z / r); let left = 0;
  spots.forEach((q, i) => { const k = key(q.x, q.z); (cell.get(k) || cell.set(k, []).get(k)).push(i); });   // a grid of r-wide cells: only the 9 round a person are looked at (a crowd of thousands stays fast)
  const near = (i) => { const l = [], cx = Math.floor(spots[i].x / r), cz = Math.floor(spots[i].z / r); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const j of cell.get((cx + a) + ',' + (cz + b)) || []) if (j !== i && (spots[j].x - spots[i].x) ** 2 + (spots[j].z - spots[i].z) ** 2 < r2) l.push(out[j]); return l; };
  for (let i = 0; i < spots.length; i++) {
    const bad = near(i); if (!bad.includes(out[i])) continue;
    const free = []; for (let c = 0; c < count; c++) if (!bad.includes(c)) free.push(c);
    if (free.length) out[i] = free[traitOf(seed, i, 99, free.length)]; else left++;
  }
  return { ids: out, left };
}
// feet on the ground: a flat picture of a person has empty space under the feet (padFrac of the picture height, 0..1), so it is dropped by that share of its drawn height * scale.
// A 3D person built with feet at 0 needs no drop (padFrac 0). Sitting people are lowered by `seat` metres (the bench is in y already when you pass the bench top)
export const feetDrop = (padFrac, height, scale = 1, seat = 0) => (-(padFrac * height * scale) - seat) || 0;
// the ground under a person from a height function (ray-free twin of settle): returns spots standing on it, y set; those where the ground is missing (null/NaN) or further than `tol` from their row's typical height are left out
export function stand(spots, groundAt, tol = 0.14) {
  const rows = {}; const hit = spots.map((q) => { const y = groundAt(q.x, q.z); return Number.isFinite(y) ? y : null; });
  hit.forEach((y, i) => { if (y !== null) (rows[spots[i].row ?? 0] ||= []).push(y); });
  const top = {}; for (const r in rows) { const a = rows[r].slice().sort((p, q) => p - q); top[r] = a[Math.floor(a.length * 0.6)]; }
  return spots.map((q, i) => ({ ...q, y: hit[i] })).filter((q, i) => hit[i] !== null && Math.abs(hit[i] - top[spots[i].row ?? 0]) < tol);
}
