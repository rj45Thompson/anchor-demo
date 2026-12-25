// The valley round the board: a river and its fall, cliffs, the castle hill, groups of trees, cloud shadows. Picture only, never rules.
// scene.js calls dressValley(view) once per setBoard. ?bg=old keeps the flat lawn. Shape, light and shadows are baked offline
// (ogtd/tools/valley/), so a phone gets shadows here without a shadow pass.
//   assets/valley/valley.bin  ground mesh   extras.bin  water strip and grass tufts   valley.json  where the props stand
//   assets/valley/ground.webp colour and light of the ground from above, its alpha = trodden verge of the classic road   rock.webp cliff face
import * as THREE from 'three';

export const OLD = new URLSearchParams(location.search).get('bg') === 'old';
const touch = matchMedia('(pointer: coarse)').matches;
const SIZE = [34, 42];                                  // what ground.webp covers, centred on the board
const url = (f) => new URL('../assets/valley/' + f, import.meta.url).href;
const U = { uTime: { value: 0 }, uMap: { value: null }, uGrass: { value: null }, uRock: { value: null }, uNoise: { value: null }, uRoad: { value: 1 }, uShow: { value: 1 } };
let A = null, wait = null;

const tex = async (f, repeat, srgb = true) => {
  const t = await new THREE.TextureLoader().loadAsync(f);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4; return t;
};
const bin = (f) => fetch(url(f)).then((r) => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.arrayBuffer(); });

function noiseTexture() {                               // soft, tiling: R wide, G fine
  const n = 128, d = new Uint8Array(n * n * 4), r = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
  const v = (x, y, f, s) => { x *= f / n; y *= f / n; const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const g = (p, q) => r((i + p) % f, (j + q) % f, s); return (g(0, 0) * (1 - a) + g(1, 0) * a) * (1 - b) + (g(0, 1) * (1 - a) + g(1, 1) * a) * b; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const k = (y * n + x) * 4;
    d[k] = 255 * (0.55 * v(x, y, 4, 1) + 0.28 * v(x, y, 9, 2) + 0.17 * v(x, y, 18, 3)); d[k + 1] = 255 * (0.6 * v(x, y, 16, 4) + 0.4 * v(x, y, 32, 5)); d[k + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

const CLOUD = `
  uniform float uTime; uniform sampler2D uNoise;
  float cloudShade(vec2 p) { return smoothstep(0.47, 0.62, texture2D(uNoise, p * 0.034 + vec2(uTime * 0.0060, uTime * 0.0026)).r); }`;

// One material for the lawn squares and for the land outside, so there is no line where one ends.
function groundMaterial(land) {
  const m = new THREE.MeshLambertMaterial({ transparent: land });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vP; ${land ? 'attribute vec4 aRock; attribute vec3 aN; varying vec4 vRock; varying vec3 vNo;' : ''}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')      // the light on slopes is in the picture already
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 gp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          gp = instanceMatrix * gp;
        #endif
        vP = (modelMatrix * gp).xyz; ${land ? 'vRock = aRock; vNo = aN;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vP; uniform sampler2D uMap, uGrass, uRock; uniform float uRoad, uShow; ${CLOUD}
      ${land ? 'varying vec4 vRock; varying vec3 vNo;' : ''}`)
      .replace('#include <map_fragment>', `
        vec2 gp = vP.xz;
        vec4 lay = texture2D(uMap, vec2(gp.x / ${SIZE[0]}.0 + 0.5, 0.5 - gp.y / ${SIZE[1]}.0));
        float sw = smoothstep(0.38, 0.62, texture2D(uNoise, gp * 0.11).r);                          // two turned copies of the painted grass, mixed in patches: no repeat to see
        vec3 gr = mix(texture2D(uGrass, gp * 0.37).rgb, texture2D(uGrass, mat2(0.36, -0.93, 0.93, 0.36) * gp * 0.31 + 0.37).rgb, sw);
        gr = mix(gr, vec3(0.036, 0.085, 0.016), 0.58);
        vec3 col = gr * lay.rgb * 1.30;
        float verge = (1.0 - lay.a) * uRoad; col = mix(col, col * vec3(1.9, 1.16, 1.15) + vec3(0.012, 0.006, 0.0), verge * 0.8);
        float onBoard = 1.0 - smoothstep(-0.2, 1.4, max(abs(gp.x) - 5.0, abs(gp.y) - 8.5));
        ${land ? `if (vRock.x > 0.01) {
          vec3 w = abs(normalize(vNo)); w = w * w * w; w /= w.x + w.y + w.z; vec3 q = vP * vec3(0.24, 0.30, 0.24);
          vec3 rk = texture2D(uRock, q.zy).rgb * w.x + texture2D(uRock, q.xz * 1.15).rgb * w.y + texture2D(uRock, q.xy).rgb * w.z;
          rk *= vRock.yzw * vRock.yzw * vec3(0.86, 0.92, 1.0) * 1.25;
          col = mix(col, rk, smoothstep(0.32, 0.62, vRock.x + (rk.g - 0.12) * 0.5));
        }
        diffuseColor.a = uShow;` : ''}
        col *= 1.0 - cloudShade(gp) * mix(0.46, 0.20, onBoard);
        diffuseColor.rgb *= col;`);
  };
  m.customProgramCacheKey = () => 'valley-' + land;
  return m;
}

function waterMesh(q) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(q.wpos, 3)); g.setAttribute('aFlow', new THREE.BufferAttribute(q.wflow, 3)); g.setIndex(new THREE.BufferAttribute(q.widx, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 aFlow; varying vec3 vF; varying vec3 vP; void main() { vF = aFlow; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vF; varying vec3 vP; uniform float uShow; ${CLOUD}
      void main() {
        float d = -vF.y, fall = smoothstep(0.93, 1.0, vF.z), t = uTime;
        float along = vF.x * 2.0;
        float a = texture2D(uNoise, vec2(along * 0.085 - t * 0.075, d * 0.23 + 0.1)).g, b = texture2D(uNoise, vec2(along * 0.050 - t * 0.055, d * 0.17 + 0.6) + a * 0.05).g;
        float ripple = a * 0.55 + b * 0.45;
        vec3 col = mix(vec3(0.050, 0.150, 0.140), vec3(0.010, 0.060, 0.085), smoothstep(0.05, 0.75, d + (ripple - 0.5) * 0.5));
        col += vec3(0.10, 0.17, 0.18) * smoothstep(0.56, 0.72, ripple) * 0.55;                       // sky on the wave tops
        float lap = 0.10 + 0.05 * sin(t * 1.3 + along * 1.7);
        float foam = smoothstep(lap + 0.10, lap - 0.02, d + (a - 0.5) * 0.30) * smoothstep(0.40, 0.55, b) * 0.65;
        float boil = max(0.0, vF.z) * (1.0 - fall); foam = max(foam, smoothstep(1.05 - boil * 1.25, 1.35 - boil * 1.25, a + b * 0.3));
        float st = texture2D(uNoise, vec2(d * 1.15 + 0.2, along * 0.10 - t * 0.62)).g * 0.6 + texture2D(uNoise, vec2(d * 2.1, along * 0.05 - t * 0.40)).g * 0.4;
        vec3 fc = mix(vec3(0.10, 0.24, 0.27), vec3(0.62, 0.74, 0.76), smoothstep(0.34, 0.66, st));
        col = mix(mix(col, vec3(0.52, 0.64, 0.64), foam), fc, fall);
        col *= 1.0 - cloudShade(vP.xz) * 0.35;
        gl_FragColor = vec4(col * 1.25, smoothstep(-0.06, 0.05, d) * mix(0.93, 1.0, fall) * uShow);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const w = new THREE.Mesh(g, m); w.renderOrder = 1; w.name = 'valley-water'; return w;
}

function tuftMesh(q) {                                    // grass, reeds and flowers beside the water and round the board: one instanced draw
  const pos = [], tip = [], idx = [];
  for (let b = 0; b < 6; b++) {
    const a = b * 1.05 + 0.3, lean = 0.35 + (b % 3) * 0.22, h = 0.75 + (b % 2) * 0.35, x = Math.cos(a), z = Math.sin(a), n = pos.length / 3, w = 0.11;
    pos.push(-z * w, 0, x * w, z * w, 0, -x * w, x * lean * 0.55 - z * w * 0.7, h * 0.62, z * lean * 0.55 + x * w * 0.7, x * lean * 0.55 + z * w * 0.7, h * 0.62, z * lean * 0.55 - x * w * 0.7, x * lean, h, z * lean);
    tip.push(0, 0, 0.62, 0.62, 1); idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2, n + 2, n + 3, n + 4);
  }
  for (let f = 0; f < 3; f++) {                           // three flower heads, folded away on plain grass
    const a = f * 2.1, r = 0.32, n = pos.length / 3, cx = Math.cos(a) * r, cz = Math.sin(a) * r, y = 0.95 + f * 0.12, s = 0.12;
    pos.push(cx - s, y, cz - s, cx + s, y, cz - s, cx + s, y, cz + s, cx - s, y, cz + s); tip.push(2, 2, 2, 2); idx.push(n, n + 2, n + 1, n, n + 3, n + 2);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 1)); g.setIndex(idx);
  g.setAttribute('aAt', new THREE.InstancedBufferAttribute(q.tat, 4)); g.setAttribute('aKind', new THREE.InstancedBufferAttribute(q.tkind, 2)); g.instanceCount = q.tkind.length / 2;
  const m = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, transparent: false,
    vertexShader: `attribute float aTip; attribute vec4 aAt; attribute vec2 aKind; varying vec3 vC; uniform float uShow; ${CLOUD}
      void main() {
        float k = aKind.y, reed = step(0.5, k) * step(k, 1.5), fl = step(1.5, k), r = aAt.x * 37.0 + aAt.z * 91.0; vec3 p = position;
        float head = step(1.5, aTip); p *= mix(1.0, fl, head); p.y *= 1.0 + reed * 0.9; p.xz *= 1.0 - reed * 0.45; p.xz = mat2(cos(r), sin(r), -sin(r), cos(r)) * p.xz;
        p.x += sin(uTime * 1.7 + aAt.x * 1.3 + aAt.z) * 0.10 * p.y; p *= aAt.w * uShow;
        vec3 at = aAt.xyz + p;
        vec3 g = mix(vec3(0.016, 0.040, 0.010), vec3(0.120, 0.190, 0.035), min(aTip, 1.0)); g = mix(g, vec3(0.17, 0.17, 0.05) * (0.25 + 0.75 * aTip), reed * 0.7);
        vC = mix(g, k > 2.5 ? vec3(0.62, 0.30, 0.06) : vec3(0.55, 0.46, 0.60), head * fl) * (0.22 + 0.46 * aKind.x) * (1.0 - 0.35 * cloudShade(aAt.xz));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `varying vec3 vC; void main() { gl_FragColor = vec4(vC * 1.5, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.name = 'valley-tufts'; return o;
}

function houseMesh(b, map) {                               // three houses, one mesh, their light is in the picture
  const [, n, ni] = new Uint32Array(b, 0, 4), p = new Int16Array(b, 16, n * 6), pos = new Float32Array(n * 3), up = new Float32Array(n * 3), uv = new Float32Array(n * 2), g = new THREE.BufferGeometry();
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) pos[i * 3 + k] = p[i * 6 + k] / 1000; up[i * 3 + 1] = 1; uv[i * 2] = p[i * 6 + 3] / 32000; uv[i * 2 + 1] = p[i * 6 + 4] / 32000; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(up, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, 16 + n * 12, ni), 1));
  return [g, new THREE.MeshBasicMaterial({ map, color: new THREE.Color(1.75, 1.25, 0.86), side: THREE.DoubleSide, transparent: true })];
}

// Spray at the foot of the fall and smoke from the chimneys: soft puffs, one draw.
function mistMesh(chimneys) {
  const at = [], ph = [];
  for (let i = 0; i < 9; i++) { at.push(3.9 + Math.cos(i * 2.4) * 0.45, -0.5, -11.6 + Math.sin(i * 2.4) * 0.4, 0); ph.push(i / 9); }
  for (const c of chimneys) for (let i = 0; i < 5; i++) { at.push(c[0], c[1], c[2], 1); ph.push(i / 5); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); g.setAttribute('aPh', new THREE.InstancedBufferAttribute(new Float32Array(ph), 1)); g.instanceCount = ph.length;
  const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aAt; attribute float aPh; varying vec2 vQ; varying float vA; varying float vS; uniform float uTime, uShow;
      void main() { float s = aAt.w, k = fract(uTime * mix(0.32, 0.13, s) + aPh); vQ = position.xy; vS = s;
        vec3 c = aAt.xyz + mix(vec3(-0.35 * k, 0.75 * k, 0.25 * k), vec3(0.75 * k * k + 0.06 * sin(uTime + aPh * 20.0), 1.5 * k, -0.3 * k), s);
        vA = smoothstep(0.0, 0.2, k) * (1.0 - k) * mix(0.42, 0.34, s) * uShow;
        vec4 v = modelViewMatrix * vec4(c, 1.0); v.xy += position.xy * mix(0.26 + 0.42 * k, 0.09 + 0.36 * k, s); gl_Position = projectionMatrix * v; }`,
    fragmentShader: `varying vec2 vQ; varying float vA; varying float vS; void main() { float r = 1.0 - smoothstep(0.1, 1.0, length(vQ)); gl_FragColor = vec4(mix(vec3(0.62, 0.72, 0.74), vec3(0.36, 0.35, 0.34), vS), r * r * vA);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 3; o.name = 'valley-mist'; return o;
}

function birdMesh() {                                     // a small flock that circles over the edge of the valley, not over the field
  const pos = [], wing = [], id = [], N = 6;
  for (let i = 0; i < N; i++) for (const s of [-1, 1]) { pos.push(0, 0, 0.09, 0, 0, -0.10, s * 0.15, 0, -0.02, s * 0.15, 0, -0.02, 0, 0, -0.10, s * 0.30, 0, -0.12); wing.push(0, 0, 0.5, 0.5, 0, 1); for (let k = 0; k < 6; k++) id.push(i); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aWing', new THREE.Float32BufferAttribute(wing, 1)); g.setAttribute('aId', new THREE.Float32BufferAttribute(id, 1));
  const m = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
    vertexShader: `attribute float aWing, aId; varying float vW; uniform float uTime, uShow;
      void main() { float t = uTime * 0.11 - aId * 0.045 - step(3.5, aId) * 2.4, f = uTime * 9.0 + aId * 1.7, glide = smoothstep(-0.2, 0.5, sin(uTime * 0.7 + aId));
        vec2 c = vec2(cos(t) * 7.4, sin(t) * 11.2), v = normalize(vec2(-sin(t) * 7.4, cos(t) * 11.2)); c += vec2(v.y, -v.x) * (mod(aId, 2.0) - 0.5) * 0.7;
        vec3 p = position * 0.56; p.y += aWing * (0.05 + 0.16 * sin(f) * glide); vec2 q = p.x * vec2(v.y, -v.x) + p.z * v; vW = aWing;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(c.x + q.x, 3.3 + 0.35 * sin(uTime * 0.4 + aId) + p.y, c.y + q.y, 1.0) * vec4(uShow, uShow, uShow, 1.0); }`,
    fragmentShader: `varying float vW; void main() { gl_FragColor = vec4(mix(vec3(0.22, 0.24, 0.25), vec3(0.05, 0.06, 0.07), smoothstep(0.55, 1.0, vW)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.name = 'valley-birds'; return o;
}

async function load() {
  const [b, x, h, j, roof, map, grass, rock] = await Promise.all([bin('valley.bin'), bin('extras.bin'), bin('houses.bin'), fetch(url('valley.json')).then((r) => r.json()), tex(url('houses.webp')), tex(url('ground.webp')), tex(new URL('../assets/art/grass-ground.webp', import.meta.url).href, true), tex(url('rock.webp'), true)]);
  const [, nv, ni] = new Uint32Array(b, 0, 4); let o = 16;
  const p16 = new Int16Array(b, o, nv * 3); o += nv * 6; if (o % 4) o += 2;
  const c8 = new Uint8Array(b, o, nv * 4); o += nv * 4; const n8 = new Int8Array(b, o, nv * 4); o += nv * 4; const idx = new Uint16Array(b, o, ni);
  const rk = new Uint8Array(nv * 4), pos = new Float32Array(nv * 3), up = new Float32Array(nv * 3);
  for (let i = 0; i < nv; i++) { rk[i * 4] = c8[i * 4 + 3]; rk[i * 4 + 1] = c8[i * 4]; rk[i * 4 + 2] = c8[i * 4 + 1]; rk[i * 4 + 3] = c8[i * 4 + 2]; up[i * 3 + 1] = 1; }
  for (let i = 0; i < nv * 3; i++) pos[i] = p16[i] / 1000;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(up, 3));
  g.setAttribute('aRock', new THREE.BufferAttribute(rk, 4, true)); g.setAttribute('aN', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(n8, 4), 3, 0, true)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  const [, wn, wi, tn] = new Uint32Array(x, 0, 4), w16 = new Int16Array(x, 16, wn * 6), t16 = new Int16Array(x, 16 + wn * 12, tn * 6), widx = new Uint16Array(x, 16 + wn * 12 + tn * 12, wi);
  const q = { widx, wpos: new Float32Array(wn * 3), wflow: new Float32Array(wn * 3), tat: new Float32Array(tn * 4), tkind: new Float32Array(tn * 2) };
  for (let i = 0; i < wn; i++) for (let k = 0; k < 3; k++) { q.wpos[i * 3 + k] = w16[i * 6 + k] / 1000; q.wflow[i * 3 + k] = w16[i * 6 + 3 + k] / 1000; }
  for (let i = 0; i < tn; i++) { for (let k = 0; k < 4; k++) q.tat[i * 4 + k] = t16[i * 6 + k] / 1000; q.tkind[i * 2] = t16[i * 6 + 4] / 1000; q.tkind[i * 2 + 1] = t16[i * 6 + 5] / 1000; }
  U.uMap.value = map; U.uGrass.value = grass; U.uRock.value = rock; U.uNoise.value = noiseTexture();
  A = { geo: g, q, props: j.props, chimneys: j.chimneys, houses: houseMesh(h, roof), land: groundMaterial(true), lawn: groundMaterial(false) };
  A.mats = new Map();
}

// The scenery's own materials, calmer than the towers, moving in the wind and under the clouds.
const CALM = { pine: '#7f9488', broadleaf: '#84906c', bushes: '#7f8f70', rocks: '#8c9188', stump: '#a09584' };
const SWAY = { pine: 0.022, broadleaf: 0.03, bushes: 0.03 };
function propMaterial(src, k) {
  const id = src.uuid + k; if (A.mats.has(id)) return A.mats.get(id);
  const m = src.clone(), key = k.replace('_lo', ''); if (CALM[key]) m.color.multiply(new THREE.Color(CALM[key])); m.envMapIntensity = 0.6;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying float vCl; uniform float uShow; ${CLOUD}`).replace('#include <project_vertex>', `
        vec4 wp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          vec3 o0 = instanceMatrix[3].xyz; wp = instanceMatrix * wp; float hy = max(0.0, wp.y - o0.y);
          wp.y = mix(o0.y, wp.y, uShow); wp.x += sin(uTime * 1.25 + o0.x * 0.8 + o0.z * 0.6) * ${(SWAY[key] || 0).toFixed(3)} * hy; wp.z += cos(uTime * 0.9 + o0.x) * ${((SWAY[key] || 0) * 0.6).toFixed(3)} * hy;
          vCl = 1.0 - 0.38 * cloudShade(o0.xz);
        #endif
        vec4 mvPosition = modelViewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCl;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= vCl;');
  };
  m.customProgramCacheKey = () => 'valley-prop-' + (SWAY[key] || 0);
  A.mats.set(id, m); return m;
}

function place(view) {                                    // replaces View.decorate: same models, standing in groups on the real ground
  if (!A) return;
  const by = {}, LOW = { pine: 'pine_lo', bushes: 'bushes_lo', rocks: 'rocks_lo' }, v = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  view.cam.updateMatrixWorld(); view.cam.updateProjectionMatrix();
  for (const p of A.props) (by[(LOW[p[0]] && (touch || Math.abs(p[2]) > 8)) ? LOW[p[0]] : p[0]] ||= []).push(p);
  for (const [k, all] of Object.entries(by)) {
    if (view.valleyDone.has(k) || !view.lib[k]) continue;
    view.valleyDone.add(k);
    const src = view.lib[k], dim = src.box.getSize(new THREE.Vector3()), c = src.box.getCenter(new THREE.Vector3());
    const list = all.filter((p) => [0, p[1]].some((y) => { v.set(p[2], p[3] + y, p[4]).project(view.cam); return Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.25; }));
    if (!list.length) continue;
    src.scene.updateMatrixWorld(true);
    src.scene.traverse((o) => {
      if (!o.isMesh) return;
      const im = new THREE.InstancedMesh(o.geometry, propMaterial(o.material, k), list.length);
      im.castShadow = false; im.receiveShadow = !touch;
      list.forEach((p, n) => {
        const s = Math.min(p[1] / dim.y, p[6] / Math.max(dim.x, dim.z));
        im.setMatrixAt(n, m.compose(v.set(p[2], p[3], p[4]), q.setFromAxisAngle(up, p[5]), new THREE.Vector3(s, s, s)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -src.box.min.y, -c.z)).multiply(o.matrixWorld));
      });
      im.computeBoundingSphere(); im.name = 'valley-' + k; view.board.add(im); view.decor.push(im);
    });
  }
  view.scenery.clear(); if (Object.keys(by).some((k) => !view.valleyDone.has(k))) view.scenery.add('valley');   // draw() asks again when another model has arrived
}

export function dressValley(view) {
  if (OLD) return;
  wait ||= load().catch((e) => { console.warn('valley', e); A = null; });      // starts when the first board is up, so the game is playable as early as before; without it the old lawn stays
  const b = view.b, board = view.board, tiles = board.children.filter((o) => o.isInstancedMesh && o.material.name === 'grass');
  const houses = board.children.filter((o) => o !== view.castle && o.isGroup);
  view.decorate = () => { if (!view.decor.length) view.valleyDone = new Set(); place(view); };
  view.valleyDone = new Set();
  const go = (fade) => {
    if (view.b !== b || !tiles[0]?.parent) return;
    U.uRoad.value = b.kind === 'maze' ? 0 : 1;
    const land = new THREE.Mesh(A.geo, A.land), t0 = performance.now(); land.frustumCulled = false; land.receiveShadow = !touch; land.name = 'valley-land';
    const inside = b.cols * b.rows - (b.kind === 'maze' ? 0 : new Set([...b.path, b.castle.join()]).size), col = new THREE.Color();
    for (const im of tiles) {
      im.material = A.lawn;
      if (im.count > b.cols * b.rows) { let i = 0; for (let z = 0; z < b.rows && i < inside; z++) for (let x = 0; x < b.cols; x++) { if (b.kind !== 'maze' && (b.path.includes(x + ',' + z) || (x === b.castle[0] && z === b.castle[1]))) continue; im.setColorAt(i++, col.setScalar((x + z) & 1 ? 0.93 : 1.03)); } im.instanceColor.needsUpdate = true; if (!fade) im.count = inside; }
    }
    for (const h of houses) board.remove(h);
    board.remove(view.underlay);                          // the land runs on under the road
    view.valley ||= [waterMesh(A.q), tuftMesh(A.q), mistMesh(A.chimneys), birdMesh(), new THREE.Mesh(...A.houses)];
    board.add(land, ...view.valley);
    view.castle.traverse((o) => { o.castShadow = false; });
    view.scene.background = new THREE.Color('#16211d');
    U.uShow.value = A.houses[1].opacity = fade ? 0 : 1; A.land.transparent = A.houses[1].transparent = fade; A.houses[1].needsUpdate = true; A.land.needsUpdate = true;
    land.onBeforeRender = () => {
      const now = performance.now(); U.uTime.value = (now / 1000) % 3600;
      if (U.uShow.value < 1) { const k = Math.min(1, (now - t0) / 1100); U.uShow.value = A.houses[1].opacity = k * k * (3 - 2 * k); if (k === 1) { for (const im of tiles) if (im.count > b.cols * b.rows) im.count = inside; A.land.transparent = A.houses[1].transparent = false; A.land.needsUpdate = A.houses[1].needsUpdate = true; } }
    };
    view.drawnVer = -1; view.scenery = new Set(['valley']); view.decorate();
  };
  if (A) go(false); else { view.scenery = new Set(); wait.then(() => A && go(true)); }
}
