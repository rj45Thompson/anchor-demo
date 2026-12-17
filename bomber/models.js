// Everything you see. Each thing has a procedural kawaii stand-in; if models/<key>.glb exists (the Meshy models) it replaces it.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export const COLORS = [0xff6f91, 0x59e6ff, 0xffd166, 0x9be564];
export const CSS = ['#ff6f91', '#59e6ff', '#ffd166', '#9be564'];
export const KEYS = ['tanuki', 'kitsune', 'neko', 'usagi', 'bomb', 'crate', 'pillar', 'wall', 'i_bomb', 'i_fire', 'i_speed', 'i_kick', 'i_shield', 'i_megafire'];
// how tall each loaded model should stand, in tiles
const HEIGHT = { tanuki: 1.0, kitsune: 1.0, neko: 1.0, usagi: 1.05, bomb: 1.08, crate: 0.95, pillar: 1.15, wall: 0.78, i_bomb: 0.6, i_fire: 0.6, i_speed: 0.6, i_kick: 0.6, i_shield: 0.6, i_megafire: 0.6 };
const loaded = {};   // key -> {scene, clips}
const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0, ...o });
const mesh = (g, m, s = [1, 1, 1], p = [0, 0, 0]) => { const x = new THREE.Mesh(g, m); x.scale.set(...s); x.position.set(...p); x.castShadow = true; x.receiveShadow = true; return x; };
const SPH = new THREE.SphereGeometry(0.5, 20, 14), BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 18), CONE = new THREE.ConeGeometry(0.5, 1, 14);

export async function loadModels(onProgress) {
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  let done = 0, have = KEYS;
  try { have = await (await fetch(new URL('./models/manifest.json', import.meta.url))).json(); } catch { have = []; }   // which GLBs exist, so no 404 probes
  await Promise.all(KEYS.map(async (k) => {
    try {
      if (!have.includes(k)) throw 0;
      const gltf = await loader.loadAsync(new URL(`./models/${k}.glb`, import.meta.url).href);
      const box = new THREE.Box3().setFromObject(gltf.scene), size = box.getSize(new THREE.Vector3()), s = (HEIGHT[k] || 1) / (size.y || 1);
      // a wall block fills its tile; a lantern fills most of one, so it reads as solid; a charm fits by its longest side, however flat it is
      const foot = { wall: 1, pillar: 0.9 }[k], u = k.startsWith('i_') ? (HEIGHT[k] || 0.6) / Math.max(size.x, size.y, size.z) : s;
      const sx = foot ? foot / size.x : u, sz = foot ? foot / size.z : u;
      const wrap = new THREE.Group(); gltf.scene.scale.set(sx, u, sz); gltf.scene.position.set(-(box.min.x + box.max.x) / 2 * sx, -box.min.y * u, -(box.min.z + box.max.z) / 2 * sz);
      gltf.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true;
        // Meshy exports every surface as metal; with nothing to reflect, metal renders black
        const m = o.material; if (m && 'metalness' in m) { m.metalness = 0; m.metalnessMap = null;
        m.normalMap = null;   // these meshes have no tangents, and some GPUs turn a normal map without them into NaN: the whole model draws black
        m.roughnessMap = null; m.roughness = 0.8; m.side = THREE.FrontSide; if (m.map) { m.emissive.set(0xffffff); m.emissiveMap = m.map; m.emissiveIntensity = 0.42; } } } }); wrap.add(gltf.scene);
      loaded[k] = { scene: wrap, clips: gltf.animations };
    } catch { /* no model file: the stand-in is used */ }
    onProgress?.(++done / KEYS.length);
  }));
  return Object.keys(loaded);
}

function glyphTexture(ch, bg, fg = '#fff') {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#fff8'; g.lineWidth = 6; g.strokeRect(6, 6, 116, 116);
  g.fillStyle = fg; g.font = '900 86px "Yu Gothic","Hiragino Sans","Noto Sans JP",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const ITEM_GLYPH = { bomb: ['爆', '#2c2c3a'], fire: ['炎', '#e8512a'], speed: ['速', '#2a9de8'], kick: ['蹴', '#8a4ad8'], shield: ['守', '#e8b82a'], megafire: ['極', '#d8266a'] };

function procedural(key) {
  const g = new THREE.Group();
  if (['tanuki', 'kitsune', 'neko', 'usagi'].includes(key)) {
    const fur = { tanuki: 0x8a6a4a, kitsune: 0xf08a2a, neko: 0xe8e0d0, usagi: 0xf6f0f4 }[key], belly = key === 'kitsune' ? 0xfff2dd : 0xf3e6cc;
    const body = mesh(SPH, mat(fur), [0.62, 0.6, 0.55], [0, 0.32, 0]), tum = mesh(SPH, mat(belly), [0.42, 0.42, 0.2], [0, 0.3, 0.2]);
    const head = mesh(SPH, mat(fur), [0.86, 0.72, 0.76], [0, 0.82, 0]);
    g.add(body, tum, head); head.name = 'head';
    for (const s of [-1, 1]) {
      g.add(mesh(SPH, mat(0x111018), [0.13, 0.17, 0.08], [s * 0.2, 0.86, 0.34]));
      g.add(mesh(SPH, mat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.7 }), [0.05, 0.06, 0.04], [s * 0.19, 0.9, 0.4]));
      g.add(mesh(SPH, mat(0xff8aa0), [0.12, 0.07, 0.04], [s * 0.3, 0.74, 0.34]));
      g.add(mesh(SPH, mat(fur), [0.25, 0.2, 0.2], [s * 0.2, 0.08, 0.1]));   // feet
      g.add(mesh(SPH, mat(fur), [0.17, 0.2, 0.17], [s * 0.34, 0.36, 0.05]));   // arms
      if (key === 'tanuki') { g.add(mesh(SPH, mat(0x4a3424), [0.34, 0.3, 0.1], [s * 0.2, 0.86, 0.31])); g.children.at(-1).renderOrder = 0; }
      if (key === 'tanuki') g.add(mesh(SPH, mat(0x5a4030), [0.2, 0.2, 0.12], [s * 0.34, 1.12, 0]));
      if (key === 'kitsune') g.add(mesh(CONE, mat(fur), [0.28, 0.42, 0.14], [s * 0.26, 1.28, 0]));
      if (key === 'neko') g.add(mesh(CONE, mat(fur), [0.26, 0.32, 0.12], [s * 0.28, 1.2, 0]));
      if (key === 'usagi') { g.add(mesh(SPH, mat(fur), [0.17, 0.62, 0.1], [s * 0.18, 1.35, 0])); g.add(mesh(SPH, mat(0xffb6c8), [0.09, 0.46, 0.05], [s * 0.18, 1.35, 0.04])); }
    }
    g.add(mesh(SPH, mat(0x2a1a22), [0.1, 0.07, 0.06], [0, 0.78, 0.38]));
    if (key === 'kitsune' || key === 'tanuki') { const tail = mesh(SPH, mat(key === 'kitsune' ? 0xf08a2a : 0x6a4a2a), [0.28, 0.28, 0.6], [0, 0.3, -0.38]); tail.name = 'tail'; g.add(tail); if (key === 'kitsune') g.add(mesh(SPH, mat(0xffffff), [0.2, 0.2, 0.2], [0, 0.32, -0.66])); }
    if (key === 'neko') for (const s of [-1, 1]) for (const k of [-0.03, 0.05]) { const w = mesh(BOX, mat(0x222222), [0.34, 0.012, 0.012], [s * 0.5, 0.74 + k, 0.3]); w.rotation.z = s * (k - 0.01) * 3; g.add(w); }
    const band = mesh(new THREE.TorusGeometry(0.4, 0.045, 8, 28), mat(0xffffff), [1, 1, 1], [0, 1.0, 0]); band.rotation.x = Math.PI / 2 - 0.1; band.name = 'band'; g.add(band);
    const knot = mesh(SPH, mat(0xffffff), [0.12, 0.12, 0.12], [0.36, 1.0, -0.15]); knot.name = 'band'; g.add(knot);
    g.userData.char = true;
  } else if (key === 'bomb') {
    g.add(mesh(SPH, mat(0x14141c, { roughness: 0.25, metalness: 0.4 }), [0.82, 0.78, 0.82], [0, 0.42, 0]));
    g.add(mesh(CYL, mat(0x6a5a40), [0.14, 0.14, 0.14], [0, 0.86, 0]));
    const fuse = mesh(CYL, mat(0xc8a46a), [0.04, 0.3, 0.04], [0.06, 1.0, 0]); fuse.rotation.z = -0.4; g.add(fuse);
    const spark = mesh(SPH, new THREE.MeshBasicMaterial({ color: 0xffc040 }), [0.16, 0.16, 0.16], [0.14, 1.14, 0]); spark.name = 'spark'; spark.castShadow = false; g.add(spark);
    for (const s of [-1, 1]) { g.add(mesh(SPH, mat(0xffffff), [0.2, 0.24, 0.1], [s * 0.18, 0.5, 0.33])); g.add(mesh(SPH, mat(0x111111), [0.09, 0.12, 0.06], [s * 0.18, 0.5, 0.4])); }
    g.add(mesh(SPH, mat(0xff6f91), [0.12, 0.07, 0.05], [0, 0.32, 0.38]));
  } else if (key === 'crate') {
    g.add(mesh(BOX, mat(0xb8803c, { roughness: 0.8 }), [0.94, 0.9, 0.94], [0, 0.45, 0]));
    for (const y of [0.1, 0.8]) g.add(mesh(BOX, mat(0x6a4420), [0.98, 0.1, 0.98], [0, y, 0]));
    g.add(mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: glyphTexture('福', '#c0392b', '#ffe9b0') }), [0.4, 0.4, 1], [0, 0.46, 0.48]));
    g.add(mesh(CYL, mat(0xd8483c, { emissive: 0x401008 }), [0.2, 0.16, 0.2], [0, 1.0, 0]));   // little paper lantern on top
  } else if (key === 'pillar') {
    g.add(mesh(BOX, mat(0x6a6a78, { roughness: 0.9 }), [0.9, 0.2, 0.9], [0, 0.1, 0]));
    g.add(mesh(CYL, mat(0x8a8a98, { roughness: 0.9 }), [0.34, 0.5, 0.34], [0, 0.45, 0]));
    g.add(mesh(BOX, mat(0xffe29a, { emissive: 0xffa030, emissiveIntensity: 1.2 }), [0.4, 0.3, 0.4], [0, 0.85, 0]));
    const roof = mesh(CONE, mat(0xaeb4c8, { roughness: 0.9 }), [0.9, 0.3, 0.9], [0, 1.1, 0]); roof.rotation.y = Math.PI / 4; g.add(roof);
  } else if (key.startsWith('i_')) {
    const id = key.slice(2), [ch, bg] = ITEM_GLYPH[id];
    const tex = glyphTexture(ch, bg);
    g.add(mesh(new THREE.BoxGeometry(0.46, 0.62, 0.12), [mat(0xf0d8a0), mat(0xf0d8a0), mat(0xf0d8a0), mat(0xf0d8a0), new THREE.MeshStandardMaterial({ map: tex, emissive: 0x222222 }), new THREE.MeshStandardMaterial({ map: tex })], [1, 1, 1], [0, 0.45, 0]));
    g.add(mesh(CYL, mat(0xd8483c), [0.12, 0.1, 0.12], [0, 0.82, 0]));
  }
  return g;
}

// returns {obj, mixer?, actions?} - a fresh copy of the loaded model or the stand-in
export function make(key) {
  const L = loaded[key];
  if (!L) return { obj: procedural(key), custom: false };
  const obj = SkeletonUtils.clone(L.scene); const out = { obj, custom: true };
  if (L.clips.length) { out.mixer = new THREE.AnimationMixer(obj); const walk = L.clips.find((c) => /walk|run/i.test(c.name)) || L.clips[0]; out.walk = out.mixer.clipAction(walk); out.walk.play(); out.walk.paused = true; }
  return out;
}
export const hasModel = (k) => !!loaded[k];
