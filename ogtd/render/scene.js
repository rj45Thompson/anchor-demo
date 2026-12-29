// Draws a game state with three.js. Reads the state, never changes it.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { TOWER, rangeOf, canPlace } from '../rules/sim.js';
import { pointAt } from '../rules/board.js';
import { EL_COLOR, EL_MARK } from '../app/text.js';
import { loadClips, clipUrl, Actor } from '../../anim/anim.js';
import { Monsters, isSprite, LOOK } from './monsters.js';
import { BOSSES, TYPES, kindNames } from '../rules/threat.js';
import { fitCamera } from './fit.js';
import { addLeakLabel } from './leaklabel.js';
import { createPlateGate } from '../app/platgate.js';
import { levelFont } from './levelmark.js';
import * as snd from '../app/sound.js';
import { dressValley } from './valley.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const U = 1 / 160; // world units -> scene units (one tower tile = 1)
const touch = matchMedia('(pointer: coarse)').matches;

// Loaded before the game starts: the board, the two basic towers and the enemies of the first waves.
const MODELS = {
  castle: 'castle_bare', cannon: 'cannon', tower: 'tower', goblin: 'goblin', knight: 'knight', kite: 'kite', bomb: 'bomb',
  rockS: 'rock_small', rockL: 'rock_large', houseA: 'house_a', houseB: 'house_b',
  grass: 'ground_grass', straight: 'ground_pathStraight', bend: 'ground_pathBend', stone: 'stone_smallA', log: 'log',
};
// Loaded when first needed, so a phone downloads only the towers and enemies it actually sees. Until a model has
// arrived something from MODELS stands in for it.
const LAZY = {
  'icon:arrow': 'arrow-projectile', 'icon:grunt': 'goblin', 'icon:barrel': 'barrel', 'icon:heart': 'icons/heart', 'icon:coins': 'icons/coins', 'icon:magnet': 'icons/magnet', 'icon:boots': 'icons/boots', 'icon:fist': 'icons/fist',   // the pictures on the upgrade cards
  hollow: 'hollow', bloated: 'bloated', flayed: 'flayed',
  troll: 'regen-troll', healer: 'healer', tinman: 'mechanical', imp: 'time-lapse-imp', giant: 'boss-crowned-giant',
  portal: 'spawn-portal', shrine: 'guardian-shrine', arrow: 'arrow-projectile', scaffold: 'building-scaffold', plinth2: 'tier-2-plinth', plinth3: 'tier-3-plinth',
  broadleaf: 'broadleaf-trees', pine: 'pine-trees', bushes: 'bushes-and-mushrooms', rocks: 'maze-rocks',
  pine_lo: 'low/pine-trees', bushes_lo: 'low/bushes-and-mushrooms', rocks_lo: 'low/maze-rocks', stump: 'stump-and-log', campfire: 'campfire-and-pot', obelisk: 'old-statues',
};
// The Tripo monsters (assets/models/monsters/, made on the owner's account, static, +Z front): type -> file, height in tiles, and whether it is dark metal (gets an env map).
// Phones load the low copies (about 2k triangles) and draw at most MAX3D of them at once; everything else, and the two bosses with no model yet, is the painted sprite.
const M3D = {
  runner: ['zippit', 1.05], brute: ['bumble', 1.2, true], flyer: ['puff', 0.95], medic: ['mender', 1.25], splitter: ['blobbo', 1.05], mini: ['miniblob', 0.75],
  burrower: ['digger', 0.95], warden: ['shellback', 1.1], bossBrute: ['boss-gorgon-bruiser', 2.4, true], bossQueen: ['boss-brood-queen', 2.4], bossWyrm: ['boss-storm-wyrm', 2.3],
};
const MAX3D = touch ? 12 : 90;
for (const [t, [f]] of Object.entries(M3D)) LAZY['m3:' + t] = (touch ? 'monsters/low/' : 'monsters/') + f;
// Tripo exports face +X; everything here expects a model to face +Z. (The retextured watchtowers and cannons keep the old models' axes.)
const FACES_X = new Set(['troll', 'healer', 'tinman', 'imp', 'giant', 'portal', 'shrine']);

const ELS = ['fire', 'water', 'nature', 'earth', 'light', 'dark'];
// Tower family -> [model key, height] per stage. The six elements have a model for each of their four stages.
const OWN = {};
const HEIGHT = { fire: 1.45, water: 1.45, nature: 1.5, earth: 1.4, light: 1.65, dark: 1.35 };
for (const e of ELS) {
  OWN[e.toUpperCase()] = ['1', '2', '3', 'pure'].map((st) => {
    const key = `tower:${e}:${st}`; LAZY[key] = `${e}-tower-${st}`;
    if (key !== 'tower:nature:2') FACES_X.add(key);
    return [key, HEIGHT[e]];
  });
  LAZY[`watch:${e}`] = `watchtower-${e}-texture`; LAZY[`drum:${e}`] = `drum-cannon-${e}-texture`;
  LAZY[`guardian:${e}`] = `${e}-guardian`; FACES_X.add(`guardian:${e}`);
}
// Every pair and trio of elements has one model; tiers 2 and 3 stand on a plinth.
for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) {
  const sets = [[ELS[a], ELS[b]]];
  for (let c = b + 1; c < 6; c++) sets.push([ELS[a], ELS[b], ELS[c]]);
  for (const set of sets) {
    const fam = set.join('+').toUpperCase(), key = 'tower:' + fam;
    LAZY[key] = set.join('-') + '-tower'; FACES_X.add(key); OWN[fam] = [[key, 1.5]];
  }
}
LAZY['tower:PRISM'] = 'prism-tower'; FACES_X.add('tower:PRISM'); OWN.PRISM = [['tower:PRISM', 1.9]];
// Models with a barrel, horn or nozzle turn to their target. The number is the way it points in the model, as an angle from +X towards +Z.
const AIM = { cannon: Math.PI, 'tower:EARTH+LIGHT+DARK': Math.PI / 2, 'tower:WATER+NATURE+LIGHT': -2.56, 'tower:NATURE+LIGHT+DARK': -Math.PI / 2, 'tower:FIRE+EARTH+DARK': 0.29 };
for (const e of ELS) AIM['drum:' + e] = Math.PI;
const SCENERY = ['broadleaf', 'pine', 'bushes', 'rocks', 'stump', 'campfire', 'obelisk', 'shrine', 'portal', 'pine_lo', 'bushes_lo', 'rocks_lo'];
// the far ring of props uses simplified copies (gltf-transform simplify, assets/models/low/): about 40% of the triangles, same look from there
const LOW = { pine: 'pine_lo', bushes: 'bushes_lo', rocks: 'rocks_lo' };
let lastBossWarn = { n: 0, t: 0 };
export const WIDE_HEIGHT = 0.82;   // sideways the camera is low and a level-3 tower would stand over the road and the plate: towers are 18% lower there, upright is unchanged
const TOWER_SCALE = 1.75;   // towers read bigger on the lawn (1.35 before the 12-25 pass, +30%); the tiles, ranges and rings stay as they were
const FALLEN = touch ? 4 : 6; // ordinary enemies lying as ragdolls at once; bosses and guardians always fall

export class View {
  constructor(canvas, overlay) {
    this.canvas = canvas; this.overlay = overlay; this.ctx = overlay.getContext('2d');
    this.r = new THREE.WebGLRenderer({ canvas, antialias: !touch, powerPreference: 'high-performance', stencil: true });      // stencil: the boss silhouette is drawn only where the boss itself was not
    this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.05;
    this.r.shadowMap.enabled = !touch; this.r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#8fc6e8');
    this.cam = new THREE.PerspectiveCamera(32, 1, 0.5, 200);
    this.scene.add(new THREE.HemisphereLight('#fff6e0', '#5d7a46', 1.55));
    const sun = new THREE.DirectionalLight('#fff1cf', 2.4);
    sun.position.set(-9, 18, 7); sun.castShadow = !touch;
    Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, far: 60 });
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004;
    this.scene.add(sun);
    this.plates = createPlateGate(); this.sheetOpen = false;
    this.lib = {}; this.towers = new Map(); this.creeps = new Map(); this.shots = new Map(); this.areas = new Map();
    this.fx = []; this.fallen = []; this.board = new THREE.Group(); this.scene.add(this.board);
    this.ray = new THREE.Raycaster(); this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.v = new THREE.Vector3(); this.inset = { top: 0, bottom: 0, left: 0, right: 0 };
    this.cols = 10; this.rows = 17; this.sel = null; this.ghost = null; this.flash = new Map();
    this.portraits = new Map(); this.provisional = new Map(); this.stamp = 0;
    this.decor = []; this.decorStale = false; this.stroller = null;
    this.mon = new Monsters(touch); this.pops = []; this.shakeAmp = 0; this.shakeT = 0; this.right = new THREE.Vector3(1, 0, 0);
  }

  async load(onProgress) {
    this.lib.ver = 0; this.lib.pending = new Map();
    const keys = Object.keys(MODELS); let done = 0;
    await Promise.all(keys.map(async (k) => {
      await this.loadOne(k, MODELS[k]);
      onProgress(++done / keys.length);
    }));
    await this.loadGround();                                 // the board is not shown until the painted ground and road are here (or have failed twice)
    await this.mon.load();                                   // the painted monsters; without the sheet they stand in as goblins
    // motion capture for walking and for the ragdolls; without it the game still plays
    this.lib.mocap = await loadClips(clipUrl('move')).catch((e) => { console.warn(e); return null; });
  }

  async loadOne(k, file) {
    if (!this.loader) { this.loader = new GLTFLoader(); this.loader.setMeshoptDecoder(MeshoptDecoder); }
    const g = await this.loader.loadAsync(new URL(`../assets/models/${file}.glb`, import.meta.url).href);
    let skinned = false;
    g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = !touch; if (o.isSkinnedMesh) { o.frustumCulled = false; skinned = true; } } });
    let scene = g.scene;
    if (FACES_X.has(k)) { scene.rotation.y = -Math.PI / 2; scene = new THREE.Group().add(g.scene); }
    if (k === 'arrow') { scene.rotation.y = Math.PI; scene = new THREE.Group().add(g.scene); } // its tip points -X; shots fly along +X
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(scene, true);
    this.lib[k] = { scene, clips: g.animations, box, skinned };
    this.lib.ver++;
  }

  // True if the model is here; otherwise starts fetching it (once) and returns false.
  want(k) {
    if (this.lib[k]) return true;
    if (!this.lib.pending.has(k)) this.lib.pending.set(k, this.loadOne(k, LAZY[k]).catch((e) => console.warn('model', k, e)));
    return false;
  }

  // A copy of a model, standing on y=0, centred, scaled to a height (or to a width with {width}).
  make(key, size, opts = {}) {
    const src = this.lib[key];
    const inner = src.clips.length || src.skinned ? cloneSkinned(src.scene) : src.scene.clone(true);
    const b = src.box, dim = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
    const s = opts.width ? size / Math.max(dim.x, dim.z) : Math.min(size / dim.y, (opts.max || 1.15) / Math.max(dim.x, dim.z));
    inner.position.set(-c.x * s, -b.min.y * s, -c.z * s); inner.scale.multiplyScalar(s);
    const g = new THREE.Group(); g.add(inner);
    g.userData.height = dim.y * s;
    if (opts.tint) this.tint(g, opts.tint, opts.amount ?? 0.4);
    return g;
  }
  tint(obj, hex, amount) {
    const col = new THREE.Color(hex);
    obj.traverse((o) => {
      if (!o.isMesh) return;
      const one = (m) => { const n = m.clone(); n.color.lerp(col, amount); if (n.emissive) { n.emissive.copy(col); n.emissiveIntensity = amount * 0.16; } return n; };
      o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
    });
  }

  /** The painted ground (assets/art/SOURCES.txt): laid by world position, so it runs across the tiles; the kit's flat colour stands until it loads. */
  // Both ground textures, loaded before the first frame. One retry, then the flat colours below stand (dark green lawn, brown road); never the kit's own colour.
  async loadGround() {
    this.groundTex ||= {};
    await Promise.all(['grass-ground.webp', 'road.webp'].map(async (file) => {
      const e = this.groundTex[file] ||= { u: { value: null }, on: { value: 0 } };
      for (let attempt = 0; attempt < 2 && !e.on.value; attempt++) {
        try {
          const t = await new THREE.TextureLoader().loadAsync(new URL('../assets/art/' + file, import.meta.url).href + (attempt ? '?retry=1' : ''));
          Object.assign(t, { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 });
          e.u.value = t; e.on.value = 1;
        } catch (err) { console.warn('ground texture', file, attempt ? 'failed twice, flat colour' : 'failed, retrying', err && err.message); }
      }
      e.failed = !e.on.value;
    }));
  }

  paintGround(mat) {
    const file = { grass: 'grass-ground.webp', dirt: 'road.webp' }[mat.name];
    if (!file) return;
    mat.color.set(mat.name === 'grass' ? '#2d5420' : '#6a4026');   // the colour shown if the picture is missing: dark green lawn, brown road (the kit's own colour is teal)
    this.groundTex ||= {};
    const e = this.groundTex[file] ||= { u: { value: null }, on: { value: 0 } };
    if (!e.u.value && !e.failed) {
      e.u.value = new THREE.TextureLoader().load(new URL('../assets/art/' + file, import.meta.url).href, () => { e.on.value = 1; });
      Object.assign(e.u.value, { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 });
    }
    mat.onBeforeCompile = (s) => {
      s.uniforms.uGround = e.u; s.uniforms.uGroundOn = e.on;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGround;').replace('#include <project_vertex>', `#include <project_vertex>
        vec4 gp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          gp = instanceMatrix * gp;
        #endif
        vGround = (modelMatrix * gp).xz * 0.45;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vGround; uniform sampler2D uGround; uniform float uGroundOn;').replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uGround, vGround).rgb, uGroundOn);`);
    };
    mat.customProgramCacheKey = () => file;
  }

  setBoard(b) {
    for (const im of this.tiles || []) { im.geometry.dispose(); im.dispose(); }      // our own copies; the materials' pictures are shared and stay
    for (const im of this.decor) im.dispose();
    this.tiles = []; this.b = b; this.drawnVer = -1; this.decor = [];
    this.board.clear();
    this.cols = b.cols; this.rows = b.rows;
    const path = new Set(b.path || []);
    const tileMesh = (key, cells, tint, y = 0) => {
      const src = this.lib[key], box = src.box, dim = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
      src.scene.updateMatrixWorld(true);
      src.scene.traverse((o) => {
        if (!o.isMesh) return;
        const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
        geo.translate(-c.x, -box.max.y, -c.z); geo.scale(1 / dim.x, 1, 1 / dim.z);
        const mat = o.material.clone();
        if (tint) mat.color.multiply(new THREE.Color(tint(mat)));
        this.paintGround(mat);
        const im = new THREE.InstancedMesh(geo, mat, cells.length);
        im.receiveShadow = !touch;
        const m = new THREE.Matrix4(), col = new THREE.Color();
        cells.forEach(([x, z, shade, ry], i) => {
          m.makeRotationY(ry || 0).setPosition(x + 0.5 - this.cols / 2, y, z + 0.5 - this.rows / 2); im.setMatrixAt(i, m);
          col.setScalar(shade ?? 1); im.setColorAt(i, col);
        });
        this.board.add(im); this.tiles.push(im);
      });
    };
    const grass = [], straight = [], bend = [], out = [];
    const laneTile = (x, z) => {
      const has = (dx, dz) => path.has((x + dx) + ',' + (z + dz)) || (x + dx === b.portal[0] && z + dz === -1) || (x + dx === b.castle[0] && z + dz === b.castle[1]);
      const px = has(1, 0), nx = has(-1, 0), pz = has(0, 1), nz = has(0, -1) || (x === b.portal[0] && z === 0);
      if (px && pz && !nx && !nz) return bend.push([x, z, 1, 0]);
      if (px && nz && !nx && !pz) return bend.push([x, z, 1, Math.PI / 2]);
      if (nx && nz && !px && !pz) return bend.push([x, z, 1, Math.PI]);
      if (nx && pz && !px && !nz) return bend.push([x, z, 1, -Math.PI / 2]);
      straight.push([x, z, 1, px || nx ? Math.PI / 2 : 0]);
    };
    const M = 12;
    for (let z = -M; z < b.rows + M; z++) for (let x = -M; x < b.cols + M; x++) {
      const inside = x >= 0 && z >= 0 && x < b.cols && z < b.rows;
      if (!inside) { out.push([x, z, (x + z) & 1 ? 0.68 : 0.72]); continue; }
      const gate = b.kind !== 'maze' && x === b.castle[0] && z === b.castle[1]; // the road runs on up to the castle door
      if (path.has(x + ',' + z) || gate) laneTile(x, z); else grass.push([x, z, (x + z) & 1 ? 0.9 : 1]);
    }
    tileMesh('grass', grass.concat(out));
    // the road tiles are sunk a little below the grass and have no end walls: without ground under them the sky shows through
    this.underlay ||= new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#5a3f28', roughness: 1 }));
    this.underlay.scale.set(b.cols + 2 * M, 1, b.rows + 2 * M); this.underlay.position.y = -0.12;
    this.board.add(this.underlay);
    if (straight.length) tileMesh('straight', straight);
    if (bend.length) tileMesh('bend', bend);

    const put = (key, size, x, z, ry = 0, opts = {}) => {
      const o = this.make(key, size, opts); o.position.set(x + 0.5 - b.cols / 2, 0, z + 0.5 - b.rows / 2); o.rotation.y = ry; this.board.add(o); return o;
    };
    // No lawn of its own (that clipped the road and the board). Set back so its walls stay off the squares you can build on,
    // and a little into the ground so the foot of the walls is buried.
    const castle = put('castle', 1.83, b.castle[0], b.castle[1] + 1.12, Math.PI, { max: 1.95 });
    castle.position.y = -0.17;
    this.castle = castle;
    put('houseA', 1.5, -2.6, b.rows * 0.3, 0.7, { max: 2.2 });
    put('houseB', 1.5, b.cols + 1.7, b.rows * 0.66, -0.9, { max: 2.2 });
    put('houseA', 1.4, b.cols + 1.9, b.rows * 0.18, -1.9, { max: 2.2 });
    this.scenery = new Set([...SCENERY, 'rockS']); // what still has to be placed
    for (const k of [...SCENERY, 'scaffold', 'arrow', 'troll', 'healer', 'tinman', 'imp', 'giant']) this.want(k); // in the background: the game does not wait for these
    dressValley(this);   // the valley round the board (render/valley.js); ?bg=old keeps the flat lawn
    this.decorate();
  }

  // Trees, rocks and the spawn portal go in as their models arrive. One instanced mesh per model: there are a lot of trees.
  decorate() {
    const b = this.b, spots = {};
    const add = (k, size, x, z, ry, max = 2.6) => (spots[k] ||= []).push({ size, x, z, ry, max });
    add('portal', 1.5, b.portal[0], b.portal[1] - 0.92, 0, 1.6); // clear of the first row, where towers go
    add('shrine', 0.9, -2.2, b.rows * 0.72, 0.5, 2);
    add('campfire', 0.55, -1.6, b.rows * 0.42, 0.3, 1);
    add('obelisk', 1.7, b.cols + 1.3, b.rows * 0.42, -0.5, 1);
    add('obelisk', 1.5, -1.5, b.rows * 0.06, 0.8, 1);
    add('stump', 0.7, b.cols + 1.2, b.rows * 0.9, 2.2, 1.3);
    add('stump', 0.65, -1.4, b.rows * 0.93, -0.7, 1.2);
    const deco = [['pine', 1.8], ['broadleaf', 1.7], ['pine', 2], ['rocks', 0.75], ['broadleaf', 2.1], ['bushes', 0.6], ['broadleaf', 1.8], ['rockS', 0.45], ['bushes', 0.55], ['pine', 1.9]];
    const taken = Object.values(spots).flat();
    let i = 0;
    for (let z = -5; z < b.rows + 5; z++) for (let x = -5; x < b.cols + 5; x++) {
      const dx = x < 0 ? -x : x >= b.cols ? x - b.cols + 1 : 0, dz = z < 0 ? -z : z >= b.rows ? z - b.rows + 1 : 0;
      const d = Math.max(dx, dz); if (!d) continue;
      const h = Math.abs(Math.sin(x * 127.1 + z * 311.7) * 43758.5453) % 1;
      if (h > (d === 1 ? 0.3 : touch ? 0.3 : 0.46)) continue;
      if (z < 0 && Math.abs(x - b.portal[0]) < 2 && z > -3) continue;
      if (z >= b.rows && Math.abs(x - b.castle[0]) < 3 && z < b.rows + 3) continue;
      let [k, s] = deco[(i++ * 7) % deco.length];
      if (d >= 3 && k === 'broadleaf') k = 'pine';           // the 4k-triangle tree groups stay in the near ring only
      if ((touch || d >= 2) && LOW[k]) k = LOW[k];
      if (touch && d >= 3 && (k === 'pine' || k === 'broadleaf')) continue;   // phones: the far ring keeps the small things, not the 2-4k-triangle tree groups
      const px = x + (h - 0.2), pz = z + h * 0.6;
      if (taken.some((t) => (t.x - px) ** 2 + (t.z - pz) ** 2 < 1)) continue;
      add(k, d === 1 ? s * 0.7 : s, px, pz, h * 20);
    }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    this.cam.updateMatrixWorld(); this.cam.updateProjectionMatrix();
    const pv = new THREE.Vector3(), seen = (p, sc, dimY) => {       // is any part of this prop on screen (with a margin for its shadow)?
      for (const y of [0, dimY * sc]) { pv.set(p.x + 0.5 - b.cols / 2, y, p.z + 0.5 - b.rows / 2).project(this.cam); if (pv.x > -1.25 && pv.x < 1.25 && pv.y > -1.3 && pv.y < 1.3) return true; }
      return false;
    };
    for (const [k, all] of Object.entries(spots)) {
      if (!this.lib[k] || !this.scenery.delete(k)) continue;
      const list = all.filter((p) => { const sd = this.lib[k].box.getSize(new THREE.Vector3()); return seen(p, Math.min(p.size / sd.y, p.max / Math.max(sd.x, sd.z)), sd.y); });
      if (!list.length) continue;
      const src = this.lib[k], dim = src.box.getSize(new THREE.Vector3()), c = src.box.getCenter(new THREE.Vector3());
      src.scene.updateMatrixWorld(true);
      src.scene.traverse((o) => {
        if (!o.isMesh) return;
        const im = new THREE.InstancedMesh(o.geometry, o.material, list.length);
        im.castShadow = im.receiveShadow = !touch;
        list.forEach((p, n) => {
          const sc = Math.min(p.size / dim.y, p.max / Math.max(dim.x, dim.z));
          m.compose(new THREE.Vector3(p.x + 0.5 - b.cols / 2, 0, p.z + 0.5 - b.rows / 2), q.setFromAxisAngle(up, p.ry), new THREE.Vector3(sc, sc, sc));
          m.multiply(new THREE.Matrix4().makeTranslation(-c.x, -src.box.min.y, -c.z)).multiply(o.matrixWorld);
          im.setMatrixAt(n, m);
        });
        im.computeBoundingSphere();
        this.board.add(im); this.decor.push(im);
      });
    }
  }

  resize(w, h, inset) {
    this.w = w; this.h = h; this.inset = inset;
    const dpr = Math.min(devicePixelRatio || 1, touch ? 1.75 : 2);
    this.r.setPixelRatio(dpr); this.r.setSize(w, h, false);
    this.overlay.width = w * dpr; this.overlay.height = h * dpr; this.dpr = dpr;
    this.fit();
  }
  // Fit the board into the free part of the screen. Wide screens look at it sideways.
  fit() {
    const { w, h } = this;
    const full = this.inset, wide0 = (w - full.left - full.right) > (h - full.top - full.bottom) * 1.1;
    // a wide, short screen lets the lawn run a little under the HUD bars (they are drawn over it): half of the top and bottom inset counts
    const k = wide0 ? 0.5 : 1, inset = { left: full.left, right: full.right, top: full.top * k, bottom: full.bottom * k };
    this.wide = fitCamera(THREE, this.cam, { w, h, inset, cols: this.cols, rows: this.rows }); this.pullOff = [0, 0];
    this.decorStale = true;
  }

  toScene(wx, wy) { return [wx * U - this.cols / 2, wy * U - this.rows / 2]; }
  screen(wx, wy, y = 0) {
    const [x, z] = this.toScene(wx, wy);
    this.v.set(x, y, z).project(this.cam);
    return [(this.v.x + 1) / 2 * this.w, (1 - this.v.y) / 2 * this.h];
  }
  // Screen point -> world units on the ground, or null.
  pick(px, py) {
    this.ray.setFromCamera(new THREE.Vector2(px / this.w * 2 - 1, 1 - py / this.h * 2), this.cam);
    const p = this.ray.ray.intersectPlane(this.plane, new THREE.Vector3());
    return p ? [(p.x + this.cols / 2) / U, (p.z + this.rows / 2) / U] : null;
  }

  towerModel(type) {
    const def = TOWER[type], g = new THREE.Group();
    const plain = def.el === 'composite', basic = def.fam === 'ARCHER' || def.fam === 'CANNON';
    const grow = basic ? (def.tier > 1 ? 1.08 : 1) : [1, 1.1, 1.3, 1.5][def.tier - 1];      // level 3 and up are clearly taller than level 2
    let [body, h] = def.fam === 'ARCHER' ? ['tower', 1.45] : def.fam === 'CANNON' ? ['cannon', 0.82] : def.splash ? ['cannon', 0.82] : ['tower', 1.45];
    let want = null, base = null;
    if (basic) { if (!plain) { want = [(def.fam === 'ARCHER' ? 'watch:' : 'drum:') + def.el, h]; base = 'plinth' + Math.min(3, def.tier); } }   // the level shows in the shape: a plain tower stands on the grass, an upgraded one on a stone plinth
    else if (OWN[def.fam]) {
      want = OWN[def.fam][Math.min(def.tier, OWN[def.fam].length) - 1];
      if (def.tier > 1) base = 'plinth' + Math.min(3, def.tier);                 // every level above the first stands on a bigger stone base
    }
    let own = false;
    if (want) {
      if (this.want(want[0])) { [body, h] = want; own = true; }
      else g.userData.partial = true;
    }
    let lift = 0;
    if (base) {
      if (this.want(base)) {
        const p = this.make(base, 1.05, { width: true });
        p.scale.y = Math.min(1, (def.tier > 2 ? 0.5 : 0.38) / p.userData.height);
        g.add(p);
        p.updateMatrixWorld(true);
        const hit = new THREE.Raycaster(new THREE.Vector3(0.03, 5, 0.03), new THREE.Vector3(0, -1, 0)).intersectObject(p, true)[0];
        lift = (hit ? hit.point.y : p.userData.height * p.scale.y * 0.75) - 0.02;
      } else g.userData.partial = true;
    }
    const size = base ? h * (1 + (grow - 1) * (def.tier >= 3 ? 0.85 : 0.4)) : h * grow;
    const main = this.make(body, size, { max: base ? (def.tier >= 3 ? 0.98 : 0.86) : 1.0 * grow, tint: plain || own ? null : EL_COLOR[def.el], amount: 0.42 });
    if (def.tier >= 3 && !plain) {            // and brighter: level 3 and pure glow a little in their own colour (own copies of the materials, the models are shared)
      const glow = new THREE.Color(EL_COLOR[def.el]).multiplyScalar(0.55), k = def.tier >= 4 ? 0.3 : 0.18;       // only a little over the whole model: the stones and the wood keep their detail
      main.traverse((o) => { if (o.isMesh && o.material) { const ms = (Array.isArray(o.material) ? o.material : [o.material]).map((m) => { const c = m.clone(); if ('emissive' in c) { c.emissive = glow.clone(); c.emissiveIntensity = k; } return c; }); o.material = Array.isArray(o.material) ? ms : ms[0]; } });
    }
    main.position.y = lift;
    main.name = 'body'; g.add(main);
    g.userData.aim = AIM[body]; g.userData.front = own && !basic && !(body in AIM); g.userData.height = lift + main.userData.height;
    this.crest(def, g, g.userData.height);
    return g;
  }

  // What each level adds to the outline, on top of the taller model and the bigger stone base: level 2 a pole with a pennant, level 3 a crown of spikes as well,
  // pure (level 4) the crown, a glowing gem and a second pennant. Plain primitives in the tower's colour.
  crest(def, g, top) {
    const tier = def.tier || 1; if (tier < 2) return;
    const geo = this.crestGeo = this.crestGeo || { pole: new THREE.CylinderGeometry(0.017, 0.02, 0.5, 6), flag: new THREE.ConeGeometry(0.16, 0.38, 3), spike: new THREE.ConeGeometry(0.06, 0.2, 5), gem: new THREE.SphereGeometry(0.1, 12, 8) };
    const col = new THREE.Color(def.el === 'composite' ? '#e0b860' : EL_COLOR[def.el]);
    const mat = (c, glow) => new THREE.MeshLambertMaterial({ color: c, emissive: glow ? c : 0x000000, emissiveIntensity: glow ? 0.9 : 0 });
    const add = (mesh, x, y, z) => { mesh.position.set(x, top + y, z); mesh.name = 'crest'; g.add(mesh); return mesh; };
    const flag = (side) => { const m = add(new THREE.Mesh(geo.flag, mat(col, true)), side * 0.2, 0.42, 0); m.rotation.z = -side * Math.PI / 2; m.scale.z = 0.25; };
    add(new THREE.Mesh(geo.pole, mat('#d8c8a0')), 0, 0.25, 0); flag(1);
    if (tier >= 3) {          // the light sits in the crown: a soft halo round it (a small lamp, not a tint on the model)
      const tex = this.haloTex = this.haloTex || (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
      const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: col.clone().lerp(new THREE.Color('#fff2c0'), 0.5), transparent: true, opacity: tier >= 4 ? 0.95 : 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
      h.scale.set(tier >= 4 ? 1.0 : 0.8, tier >= 4 ? 1.0 : 0.8, 1); add(h, 0, 0.1, 0);
    }
    if (tier >= 3) for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; add(new THREE.Mesh(geo.spike, mat('#ffe27a', true)), Math.cos(a) * 0.23, 0.05, Math.sin(a) * 0.23); }
    if (tier >= 4) { add(new THREE.Mesh(geo.gem, mat('#ffffff', true)), 0, 0.6, 0); flag(-1); }
  }

  // The moment a tower is finished or upgraded: a column of light and a ring on the ground in its colour for 0.7 s (the sound is the bank's, see sound.js 'built').
  buildFlash(obj, def) {
    const col = new THREE.Color(def.el === 'composite' ? '#ffe9a8' : EL_COLOR[def.el]), grp = new THREE.Group();
    const add = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.46, 2.4, 20, 1, true), add), ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.55, 28), add.clone());
    beam.position.y = 1.2; ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; grp.add(beam, ring); grp.position.copy(obj.position);
    this.scene.add(grp); (this.flashes = this.flashes || []).push({ grp, beam, ring, t0: performance.now(), tier: def.tier || 1 });
  }
  flashTick(now) {
    if (!this.flashes) return;
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i], a = (now - f.t0) / 700;
      if (a >= 1) { this.scene.remove(f.grp); f.beam.geometry.dispose(); f.ring.geometry.dispose(); this.flashes.splice(i, 1); continue; }
      f.beam.material.opacity = 0.6 * (1 - a); f.beam.scale.set(1 - a * 0.5, 0.5 + a * 0.9, 1 - a * 0.5);
      f.ring.material.opacity = 0.8 * (1 - a); f.ring.scale.setScalar(1 + a * (1.6 + f.tier * 0.3));
    }
  }

  // A flat decal under a tower so it stands out on the grass: a soft contact shadow, a plate in the tower's element colour (a ring, a faint fill and a glow ring).
  baseDecal(obj, type) {
    const def = TOWER[type], col = new THREE.Color(def.el === 'composite' ? '#e0b860' : EL_COLOR[def.el]), up = 0.03;
    const flat = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = 2; m.name = 'decal'; return m; };
    const basic = (o) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, ...o });
    obj.add(flat(new THREE.PlaneGeometry(1.6, 1.6), basic({ map: this.mon.shadowTex, opacity: 0.95 }), 0.012));
    obj.add(flat(new THREE.CircleGeometry(0.43, 36), basic({ color: col, opacity: 0.3 }), up));
    obj.add(flat(new THREE.RingGeometry(0.37, 0.45, 36), basic({ color: col, opacity: 0.95 }), up + 0.004));
    obj.add(flat(new THREE.RingGeometry(0.45, 0.62, 36), basic({ color: col, opacity: 0.2, blending: THREE.AdditiveBlending }), up + 0.006));
    if ((def.tier || 1) >= 3) obj.add(flat(new THREE.RingGeometry(0.52, 0.72, 40), basic({ color: col, opacity: 1, blending: THREE.AdditiveBlending }), up + 0.008));      // level 3 and up: the ground ring at full strength
    const tier = Math.max(1, Math.min(4, def.tier || 1));               // level pips on the plate: one dot per level, in a row in front of the tower
    for (let k = 0; k < tier; k++) {
      const x = (k - (tier - 1) / 2) * 0.2, dot = flat(new THREE.CircleGeometry(0.075, 14), basic({ color: '#fff3c4', opacity: 1 }), up + 0.012), ring = flat(new THREE.CircleGeometry(0.105, 14), basic({ color: '#2a1a08', opacity: 0.85 }), up + 0.009);
      dot.position.x = ring.position.x = x; dot.position.z = ring.position.z = 0.62; obj.add(ring, dot);
    }
  }

  // A Tripo monster, if its model has arrived and the on-screen budget allows; otherwise null (the sprite stands in and swaps when the model lands).
  model3d(c) {
    const spec = M3D[c.type]; if (!spec || (touch && c.type === 'flyer')) return null;   // the Puff's fur does not simplify below ~7.6k triangles: phones keep its sprite
    const key = 'm3:' + c.type;
    if (!this.want(key)) return null;
    let n = 0; for (const q of this.creeps.values()) if (q.m3d) n++;
    if (n >= MAX3D) return null;
    const size = spec[1] * (c.rank === 'elite' ? 1.25 : 1);
    const g = this.make(key, size, { max: 2.2, tint: '#ffffff', amount: 0 });   // tint at 0 only clones the materials, so each monster can flash on its own
    const mats = [];
    if (spec[2] && !this.env) { const pm = new THREE.PMREMGenerator(this.r); this.env = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); }
    g.traverse((o) => { if (o.isMesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) { mats.push(m); if (spec[2]) { m.envMap = this.env; m.envMapIntensity = 1.25; m.needsUpdate = true; } } });
    return { obj: g, mixer: null, actor: null, later: null, key, size, opts: null, fly: !!c.fly, big: c.rank !== 'wave', m3d: true, mats, dive: 0, phase: (c.id * 0.37) % 6.28, height: g.userData.height, x: null, z: null, ry: 0, off: ((c.id * 0.618) % 1 - 0.5) * 0.3 };
  }

  // THE BOSS SILHOUETTE: a boss (and the gold thief) is drawn a second time after the towers in one flat warm red at 55%, only where something nearer hides her (depth test GREATER) and
  // only where she herself was not drawn (stencil), so her outline shows through a tower. One extra draw call per mesh; the geometry and skeleton are shared, nothing is cloned.
  silhouette(e) {
    const SC = THREE;
    const stencilOff = { stencilWrite: true, stencilRef: 1, stencilFunc: SC.NotEqualStencilFunc, stencilFail: SC.KeepStencilOp, stencilZFail: SC.KeepStencilOp, stencilZPass: SC.KeepStencilOp };
    const mark = (m) => { m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = SC.AlwaysStencilFunc; m.stencilZPass = SC.ReplaceStencilOp; m.needsUpdate = true; };
    if (e.sprite) {
      const u = e.obj.userData, sp = u.sprite; if (u.sil) return;
      this.silSprites = this.silSprites || new Map(); let sm = this.silSprites.get(sp.material.map);
      if (!sm) {
        sm = new SC.SpriteMaterial({ map: sp.material.map, transparent: true, alphaTest: 0.3, opacity: 0.7, depthFunc: SC.GreaterDepth, depthWrite: false, ...stencilOff });
        sm.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = vec3(0.96, 0.93, 0.84);'); };
        this.silSprites.set(sp.material.map, sm);
      }
      mark(sp.material);
      const ss = new SC.Sprite(sm); ss.center.copy(sp.center); ss.scale.copy(sp.scale); ss.renderOrder = 7; e.obj.add(ss); u.sil = ss; return;
    }
    if (!this.silMat) this.silMat = new SC.MeshBasicMaterial({ color: 0xf5eedb, transparent: true, opacity: 0.7, depthFunc: SC.GreaterDepth, depthWrite: false, ...stencilOff });
    const meshes = []; e.obj.traverse((o) => { if (o.isMesh && !o.userData.sil) meshes.push(o); });
    for (const o of meshes) {
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) mark(m);
      const s = o.isSkinnedMesh ? new SC.SkinnedMesh(o.geometry, this.silMat) : new SC.Mesh(o.geometry, this.silMat);
      if (o.isSkinnedMesh) s.bind(o.skeleton, o.bindMatrix);
      s.position.copy(o.position); s.quaternion.copy(o.quaternion); s.scale.copy(o.scale); s.renderOrder = 7; s.frustumCulled = false; s.userData.sil = true; o.parent.add(s);
    }
  }
  creepModel(c) {
    const e = this.creepModel0(c);
    if (e && (c.rank === 'boss' || c.type === 'thief')) this.silhouette(e);
    return e;
  }
  creepModel0(c) {
    const m3 = this.model3d(c);
    if (m3) return m3;
    if (isSprite(c) && this.mon.ready) {
      const obj = this.mon.make(c);
      if (obj) {
        obj.userData.flash.material = obj.userData.flash.material.clone();
        return { obj, mixer: null, actor: null, later: M3D[c.type] ? 'm3:' + c.type : null, key: 'sprite', size: obj.userData.size, opts: null, fly: !!c.fly, big: c.rank !== 'wave', sprite: true, face: 1, dive: 0, height: obj.userData.size, x: null, z: null, ry: 0, off: ((c.id * 0.618) % 1 - 0.5) * 0.3 };
      }
    }
    let key = 'goblin', h = 0.62, tint = EL_COLOR[c.armor], amount = c.armor === 'composite' ? 0 : 0.3, later = null;
    const a = c.ability;
    if (c.fly) { key = 'kite'; h = 0.7; }
    else if (c.kind === 'guardian') { key = c.element === 'dark' || c.element === 'earth' ? 'bloated' : 'knight'; h = 1.35; amount = 0.55; }
    else if (c.kind === 'boss') { key = 'giant'; h = 1.2; amount = 0.08; }
    else if (a === 'undead') { key = 'hollow'; h = 0.8; }
    else if (a === 'bulky') { key = 'bloated'; h = 1.15; }
    else if (a === 'vengeance') { key = 'flayed'; h = 0.8; }
    else if (a === 'timelapse') { key = 'imp'; h = 0.82; amount = 0.08; }
    else if (a === 'healer') { key = 'healer'; h = 0.82; amount = 0.08; }
    else if (a === 'mechanical') { key = 'tinman'; h = 0.8; amount = 0.08; }
    else if (a === 'fast') { key = 'goblin'; h = 0.55; }
    else if (a === 'regen') { key = 'troll'; h = 0.82; amount = 0.08; }
    else if (c.armor === 'earth' || c.armor === 'light' || c.armor === 'dark') { key = 'knight'; h = 0.72; }
    if (c.kind === 'guardian' && !c.fly && ELS.includes(c.element)) {
      if (this.want(`guardian:${c.element}`)) { key = `guardian:${c.element}`; amount = 0; } else { later = `guardian:${c.element}`; key = 'knight'; }
    } else if (!this.lib[key] && !this.want(key)) { // still on its way: something already loaded walks in its place
      later = key; key = key === 'hollow' || key === 'imp' || key === 'troll' ? 'goblin' : 'knight'; amount = 0.45;
    }
    h *= 1.18;
    const size = c.fly ? 0.95 : h, opts = { max: 1.5, width: c.fly, tint: amount ? tint : null, amount };
    const g = this.make(key, size, opts);
    if (c.fly) g.userData.height = Math.min(g.userData.height, 0.9);
    // models that come with a skeleton and no clips of their own walk on motion capture
    let actor = null;
    if (this.lib[key].skinned && !this.lib[key].clips.length && this.lib.mocap) {
      actor = this.actor(g);
      if (actor) { const clip = a === 'fast' ? 'run' : 'walk'; actor.play(clip, { from: (c.id * 0.37) % 1 }); actor.clip = clip; actor.update(1 / 60); }
    }
    if (c.kind === 'image') g.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.45; } });
    const clips = this.lib[key].clips;
    let mixer = null;
    if (clips.length) {
      mixer = new THREE.AnimationMixer(g.children[0]);
      const clip = clips.find((k) => (a === 'fast' ? /run/i : /walk/i).test(k.name)) || clips[0];
      const act = mixer.clipAction(clip); act.play(); act.time = (c.id * 0.37) % clip.duration;
    }
    return { obj: g, mixer, actor, later, key, size, opts, fly: !!c.fly, big: c.kind === 'boss' || c.kind === 'guardian', height: g.userData.height, x: null, z: null, ry: 0, off: ((c.id * 0.618) % 1 - 0.5) * 0.42 };
  }

  actor(root) {
    try {
      const a = new Actor(THREE, root, this.lib.mocap, { fists: 0.4 });
      a.gravity = 9.81 * Math.sqrt(a.size / 0.85);
      return a;
    } catch (e) { console.warn(e.message); return null; }
  }

  // An enemy goes down: its body is handed to physics, thrown away from the nearest tower. revivable = it may stand up again.
  fall(id, g, revivable) {
    const e = this.creeps.get(id);
    if (e && (e.sprite || e.m3d)) { if (revivable) return; this.pops.push({ obj: e.obj, t: 0, big: e.big, mats: e.mats });
      if (e.mats) for (const m of e.mats) m.emissive.set('#ffffff'); this.creeps.delete(id); this.flash.delete(id); return; }
    const lying = this.fallen.find((f) => f.id === id);
    if (lying) { if (!revivable) { lying.owned = false; this.scene.remove(e?.obj); this.creeps.delete(id); this.flash.delete(id); } return; }
    if (!e || e.x === null || !this.lib.mocap) return;
    if (!e.big && this.fallen.reduce((n, f) => n + !f.big, 0) >= FALLEN) return;
    const p = e.obj.position;
    let dx = -Math.sin(e.ry), dz = -Math.cos(e.ry), best = 1e9;
    for (const t of g.towers) {
      const [tx, tz] = this.toScene(t.x, t.y), d = (p.x - tx) ** 2 + (p.z - tz) ** 2;
      if (d < best && d > 1e-4) { best = d; dx = (p.x - tx) / Math.sqrt(d); dz = (p.z - tz) / Math.sqrt(d); }
    }
    let obj = e.obj, actor = e.actor;
    if (e.fly) { if (revivable) return; this.fallen.push({ id, obj, actor: null, big: false, t: 0, vx: dx * 1.2, vy: 1.2, vz: dz * 1.2 }); this.creeps.delete(id); this.flash.delete(id); return; }
    if (!actor) {
      if (!this.lib[e.key].skinned) return;
      obj = this.make(e.key, e.size, e.opts);
      actor = this.actor(obj);
      if (!actor) return;
      obj.position.copy(p); obj.rotation.y = e.obj.rotation.y;
      actor.play('walk', { from: (id * 0.37) % 1 }); actor.update(1 / 60);
      this.scene.add(obj);
    }
    obj.scale.setScalar(1);
    actor.knockout({ part: e.big ? 'body' : 'jaw', dir: { x: dx, y: 0.25, z: dz }, power: e.big ? 0.7 : 0.95 });
    this.fallen.push({ id, obj, actor, big: e.big, owned: revivable, t: 0, src: e });
    if (revivable) { if (obj !== e.obj) e.obj.visible = false; }
    else { if (obj !== e.obj) this.scene.remove(e.obj); this.creeps.delete(id); this.flash.delete(id); }
  }

  rise(id) {
    const i = this.fallen.findIndex((f) => f.id === id);
    if (i < 0) return;
    const [f] = this.fallen.splice(i, 1), e = this.creeps.get(id);
    if (!e || f.obj !== e.obj) this.scene.remove(f.obj);
    else { f.actor.reset(); f.actor.play(f.actor.clip || 'walk'); f.actor.update(1 / 60); }
    if (e) e.obj.visible = true;
  }

  stepFallen(dt) {
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const p = this.pops[i]; p.t += dt;
      const k = Math.min(1, p.t / (p.big ? 0.5 : 0.26));
      p.obj.scale.set(1 + k * 0.7, Math.max(0.02, 1 - k * k), 1 + k * 0.7); if (p.obj.userData.flash) p.obj.userData.flash.material.opacity = (1 - k) * 0.9; else if (p.mats) for (const m of p.mats) m.emissiveIntensity = (1 - k) * 0.8;
      if (k >= 1) { this.scene.remove(p.obj); this.pops.splice(i, 1); }
    }
    for (let i = this.fallen.length - 1; i >= 0; i--) {
      const f = this.fallen[i];
      f.t += dt;
      if (!f.actor) { // a kite: it drops and tumbles
        f.vy -= 7 * dt; f.obj.position.x += f.vx * dt; f.obj.position.z += f.vz * dt;
        f.obj.position.y = Math.max(0, f.obj.position.y + f.vy * dt);
        if (f.obj.position.y > 0) { f.obj.rotation.x += 6 * dt; f.obj.rotation.z += 4 * dt; }
        if (f.t > 2) { this.scene.remove(f.obj); this.fallen.splice(i, 1); }
        continue;
      }
      if (f.owned) { if (this.creeps.has(f.id)) { if (dt > 0) f.actor.update(dt); continue; } f.owned = false; }
      if (f.t < 2.4 || f.t - dt <= 0) { if (dt > 0) f.actor.update(dt); }
      else f.obj.position.y -= dt * 0.55; // settled: it sinks into the ground
      if (f.t > 3.7) { this.scene.remove(f.obj); this.fallen.splice(i, 1); }
    }
  }

  shotModel(s) {
    const def = TOWER[s.type];
    if (def.fam === 'ARCHER') {
      const g = new THREE.Group();
      if (this.want('arrow')) g.add(this.make('arrow', 0.5, { width: 0.5, tint: s.el === 'composite' ? null : EL_COLOR[s.el], amount: 0.3 }));
      else { const m = this.make('log', 0.42, { width: 0.42, tint: EL_COLOR[s.el], amount: 0.5 }); m.scale.set(1, 0.3, 0.3); g.add(m); }
      g.userData.arrow = true; return g;
    }
    if (def.splash) return this.make('bomb', 0.28, { tint: s.el === 'composite' ? null : EL_COLOR[s.el], amount: 0.5 });
    return this.make('stone', 0.22, { width: 0.26, tint: EL_COLOR[s.el], amount: 0.75 });
  }

  // A picture for a card (the upgrade choice): one of the icon models drawn once on a clear background. null until the model has arrived; ask again.
  icon(id) {
    this.icons = this.icons || new Map();
    if (this.icons.has(id)) return this.icons.get(id);
    const key = 'icon:' + id; if (this.iconBad && this.iconBad.has(id) || !this.want(key)) return null;
    try { return this.drawIcon(id, key); } catch (e) { (this.iconBad = this.iconBad || new Set()).add(id); console.warn('icon', id, e); return null; }   // a picture that cannot be drawn is given up on, not retried every frame
  }
  drawIcon(id, key) {
    const size = 192, rt = new THREE.WebGLRenderTarget(size, size, { colorSpace: THREE.SRGBColorSpace });
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight('#fff6e0', '#6a5a4a', 2.4));
    const l = new THREE.DirectionalLight('#fff1cf', 2.8); l.position.set(-3, 5, 4); sc.add(l);
    const m = this.make(key, 1, { max: 1.2 }); m.rotation.y = -0.5; sc.add(m);
    const b = new THREE.Box3().setFromObject(m, true), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() * 0.55;
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50), d = r / Math.tan(cam.fov * Math.PI / 360);
    cam.position.set(c.x + d * 0.2, c.y + d * 0.45, c.z + d * 0.87); cam.lookAt(c);
    const old = this.r.getRenderTarget(), bg = new THREE.Color(); this.r.getClearColor(bg); const ba = this.r.getClearAlpha();
    const px = new Uint8Array(size * size * 4);
    try {      // whatever happens, the game's own render target and clear colour come back
      this.r.setRenderTarget(rt); this.r.setClearColor(0x000000, 0); this.r.clear(); this.r.render(sc, cam);
      this.r.readRenderTargetPixels(rt, 0, 0, size, size, px);
    } finally { this.r.setRenderTarget(old); this.r.setClearColor(bg, ba); rt.dispose(); }
    const cv = document.createElement('canvas'); cv.width = cv.height = size;
    const img = new ImageData(size, size);
    for (let y = 0; y < size; y++) img.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
    cv.getContext('2d').putImageData(img, 0, 0);
    const url = cv.toDataURL(); this.icons.set(id, url); return url;
  }

  // A small picture of a tower for the menus, rendered from its own model.
  portrait(type) {
    if (this.portraits.has(type)) return this.portraits.get(type);
    const waiting = this.provisional.get(type);
    if (waiting && waiting.ver === this.lib.ver) return waiting.url;
    const size = 160, rt = new THREE.WebGLRenderTarget(size, size, { colorSpace: THREE.SRGBColorSpace });
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight('#fff6e0', '#4a5a3a', 2));
    const l = new THREE.DirectionalLight('#fff1cf', 2.6); l.position.set(-3, 6, 4); sc.add(l);
    const m = this.towerModel(type); m.rotation.y = -0.6; sc.add(m);
    const b = new THREE.Box3().setFromObject(m, true), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() * 0.56;
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    const d = r / Math.tan(cam.fov * Math.PI / 360);
    cam.position.set(c.x + d * 0.25, c.y + d * 0.5, c.z + d * 0.85); cam.lookAt(c);
    const old = this.r.getRenderTarget(), bg = new THREE.Color(); this.r.getClearColor(bg); const ba = this.r.getClearAlpha();
    this.r.setRenderTarget(rt); this.r.setClearColor(0x000000, 0); this.r.clear(); this.r.render(sc, cam);
    const px = new Uint8Array(size * size * 4); this.r.readRenderTargetPixels(rt, 0, 0, size, size, px);
    this.r.setRenderTarget(old); this.r.setClearColor(bg, ba); rt.dispose();
    const cv = document.createElement('canvas'); cv.width = cv.height = size;
    const img = new ImageData(size, size);
    for (let y = 0; y < size; y++) img.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
    if (m.userData.partial) { const n = ++this.stamp; img.data.set([n & 255, n >> 8 & 255, 7, 6], 0); } // a mark, so this exact picture can be found and replaced
    cv.getContext('2d').putImageData(img, 0, 0);
    const url = cv.toDataURL();
    if (m.userData.partial) this.provisional.set(type, { url, ver: this.lib.ver, shown: (waiting ? waiting.shown : []).concat(url) });
    else {
      this.portraits.set(type, url);
      if (waiting) { this.provisional.delete(type); for (const im of document.querySelectorAll('img')) if (waiting.shown.includes(im.getAttribute('src'))) im.src = url; }
    }
    return url;
  }

  setGhost(type, x, y) {
    if (this.ghost) { this.scene.remove(this.ghost); this.ghost = null; }
    if (!type) return;
    const g = this.towerModel(type);
    g.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.6; o.castShadow = false; } });
    const [sx, sz] = this.toScene(x, y); g.position.set(sx, 0, sz);
    this.ghost = g; this.scene.add(g);
  }

  // A boss fell and paid her bounty (guided game): coins burst from her, and "+100" in the game's gold type flies from her to the GOLD counter in about a second.
  bounty(ev, now) {
    for (let i = 0; i < 14; i++) this.fx.push({ k: 'coin', x: ev.x, y: ev.y, dx: (i - 7) * 14, t: now + i * 40, life: 900 });
    this.sparkles(ev.x, ev.y, 16, 110, now);
    const goal = document.getElementById('gold'), cv = this.canvas.getBoundingClientRect(); if (!goal) return;
    const [px, py] = this.screen(ev.x, ev.y, 1.2), gr = goal.getBoundingClientRect();
    const el = document.createElement('div'); el.className = 'bountyfly'; el.textContent = '+' + ev.gold;
    el.style.left = (cv.left + px) + 'px'; el.style.top = (cv.top + py) + 'px';
    el.style.setProperty('--dx', (gr.left + gr.width / 2 - (cv.left + px)) + 'px'); el.style.setProperty('--dy', (gr.top + gr.height / 2 - (cv.top + py)) + 'px');
    document.body.append(el); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('go'))); setTimeout(() => el.remove(), 1250);
  }

  event(ev, g) {
    const now = performance.now();
    snd.react(ev);
    if (ev.e === 'die' || ev.e === 'down') this.fall(ev.id, g, ev.e === 'down');
    else if (ev.e === 'rise') this.rise(ev.id);
    if (ev.e === 'die') {
      const big = ev.rank === 'boss' || ev.rank === 'elite';
      this.fx.push({ k: 'puff', x: ev.x, y: ev.y, big, t: now, life: big ? 620 : 380 });
      // gold: one running total per area (kills within ~2 tiles and 0.9 s of each other add into one number), one coin per area, four for a big kill
      if (ev.gold > 0) {
        if (!big) this.sparkles(ev.x, ev.y, 3, 30, now);
        const near = this.fx.find((f) => f.k === 'gain' && now - f.t < 900 && (f.x - ev.x) ** 2 + (f.y - ev.y) ** 2 < 320 * 320);
        if (near) { near.sum += ev.gold; near.s = '+' + near.sum; near.t = now; near.life = 900; near.bump = now; }
        else {
          this.fx.push({ k: 'gain', x: ev.x, y: ev.y, sum: ev.gold, s: '+' + ev.gold, t: now, born: now, bump: now, life: 900 });
          for (let i = 0; i < (big ? 4 : 1); i++) this.fx.push({ k: 'coin', x: ev.x, y: ev.y, dx: (i - 1.5) * 14 * (big ? 1 : 0), t: now + i * 60, life: 700 });
        }
      }
      if (ev.type === 'thief') { for (let i = 0; i < 9; i++) this.fx.push({ k: 'coin', x: ev.x, y: ev.y, dx: (i - 4) * 16, t: now + i * 45, life: 800 }); this.sparkles(ev.x, ev.y, 12, 90, now); }   // caught: a burst of coins
      if (ev.rank === 'boss') this.shake(16, 650); else if (ev.rank === 'elite') this.shake(6, 300);
    }
    if (ev.e === 'bossBounty') this.bounty(ev, now);
    if (ev.e === 'fxhit') this.fx.push({ k: 'tag', x: ev.x, y: ev.y, state: ev.state, t: now, life: 1200 });
    if (ev.e === 'bigspawn' && ev.rank === 'boss') { this.shake(10, 700); if (!this.touching) this.pull = { t0: now, off: [0, 0] }; }          // the camera drifts toward the boss for 1.2 s, never while a finger is down
    if (ev.e === 'cleared' && this.b) this.sparkles((this.b.castle[0] + 0.5) * 160, (this.b.castle[1] - 0.2) * 160, 10, 150, now);
    if (ev.e === 'wave') this.banner(ev);
    if (ev.e === 'hint') this.leakHint(ev);
    if (ev.e === 'thiefSpawn') this.thiefAlert();
    if (ev.e === 'bossWarn') { this.bossWarn(ev); if (snd.bossWarn && (lastBossWarn.n !== ev.n || now - lastBossWarn.t > 2000)) { lastBossWarn = { n: ev.n, t: now }; snd.bossWarn(ev); } }     // one sound even when two lanes draw it
    else if (ev.e === 'splash') this.fx.push({ k: 'ring', x: ev.x, y: ev.y, r: ev.r, c: EL_COLOR[ev.el], t: now, life: 380 });
    else if (ev.e === 'zap') this.fx.push({ k: 'bolt', x0: ev.x0, y0: ev.y0, x: ev.x, y: ev.y, c: EL_COLOR[ev.el], t: now, life: 220 });
    else if (ev.e === 'pulse') this.fx.push({ k: 'ring', x: ev.x, y: ev.y, r: ev.r, c: EL_COLOR[ev.el], t: now, life: 520 });
    else if (ev.e === 'hit') this.flash.set(ev.id, now);
    else if (ev.e === 'interest' && ev.gold > 0) this.fx.push({ k: 'text', x: this.b ? (this.b.castle[0] + 0.5) * 160 : 0, y: this.b ? this.b.castle[1] * 160 : 0, s: '+' + ev.gold + ' interest', c: '#b6ff7a', t: now, life: 1500 });
    else if (ev.e === 'leak') { this.leakFlash(ev); this.shake(ev.cost > 1 ? 14 : 8, 420); this.fx.push({ k: 'text', x: (this.b.castle[0] + 0.5) * 160, y: (this.b.castle[1] - 0.5) * 160, s: '-' + ev.cost, c: '#ff5b4a', t: now, life: 1100 }); }
    if (this.fx.length > 220) this.fx.splice(0, this.fx.length - 220);
  }

  // The empty first seconds: a friendly Mender strolls from the portal to the castle and back to the start, over and over, until wave 1 begins.
  // It lives only here in the view: it is not in g.creeps, so towers ignore it, it takes no lives, and it is never part of a wave.
  stroll(g, dt) {
    const on = g.wave === 0 && g.phase === 'break' && g.board.kind === 'classic' && this.lib.ver > 0;
    if (!on) { if (this.stroller) { this.scene.remove(this.stroller.e.obj); this.stroller = null; } return; }
    if (!this.stroller) {
      const fake = { id: 1e9, type: 'medic', rank: 'wave', speed: 200, spd: 1, hidden: false, down: 0, fly: false, x: 0, y: 0, hp: 1, max: 1 };
      const e = this.creepModel(fake); if (!e) return;
      e.x = null; e.px = undefined; this.scene.add(e.obj); this.stroller = { e, c: fake, d: -300 };
    }
    const st = this.stroller, L = g.board.length;
    st.d += 150 * dt; if (st.d > L + 200) st.d = -400;                    // out of the castle, a pause, then in again from the portal
    const d = Math.max(0, Math.min(L, st.d)), [wx, wy] = pointAt(g.board, d), [x, z] = this.toScene(wx, wy), e = st.e;
    st.c.x = wx; st.c.y = wy;
    const dx = e.x === null ? 0 : x - e.x, dz = e.x === null ? 0 : z - e.z; if (dx * dx + dz * dz > 1e-8) e.ry = Math.atan2(dx, dz);
    e.x = x; e.z = z; e.obj.visible = st.d >= 0 && st.d <= L;
    e.obj.position.set(x, 0, z); e.obj.rotation.y += Math.atan2(Math.sin(e.ry - e.obj.rotation.y), Math.cos(e.ry - e.obj.rotation.y)) * Math.min(1, dt * 10);
    if (e.m3d) { this.animate3d(e, st.c, g.t); e.obj.position.y = Math.abs(Math.sin(performance.now() / 160)) * 0.05; }
    else if (e.sprite) { const dot = dx * this.right.x + dz * this.right.z; if (Math.abs(dot) > 1e-4) e.face = dot > 0 ? -1 : 1; e.obj.position.y = 0; this.mon.animate(e, st.c, g.t, 0, 1, e.face, 0); }
  }

  // The first tower: one good tile near the road glows until a tower stands (drawn on the overlay as a pulsing ring).
  firstSpot(g) {
    if (this.spotFor === g.board) return this.spot;
    this.spotFor = g.board; this.spot = null;
    if (g.board.kind !== 'classic') return null;
    const b = g.board, pts = []; for (const l of b.legs) for (let d = 0; d < l.len; d += 40) { const k = d / l.len; pts.push([l.ax + (l.bx - l.ax) * k, l.ay + (l.by - l.ay) * k]); }
    let best = -1;
    for (let cx = 0; cx < b.cols; cx++) for (let cy = 0; cy < b.rows; cy++) {
      if (canPlace(g, cx, cy)) continue;
      const x = (cx + 0.5) * b.tile, y = (cy + 0.5) * b.tile; let n = 0; for (const [px, py] of pts) if ((px - x) ** 2 + (py - y) ** 2 < 560 * 560) n++;
      if (n > best) { best = n; this.spot = [x, y]; }
    }
    return this.spot;
  }

  // code-driven life for a static model: hop, squash and stretch, a white hit flash, sinking when a Digger dives
  animate3d(e, c, t) {
    const L = LOOK[c.type], now = performance.now();
    e.dive += ((c.hidden ? 1 : 0) - e.dive) * 0.25;
    const ph = e.phase + t / Math.max(0.08, L.hop) * Math.max(0.3, Math.min(3, c.speed / 300 / Math.max(0.3, c.spd || 1))) * Math.PI, s = Math.sin(ph), hop = Math.abs(s);
    const fl = this.flash.get(c.id), fk = fl ? Math.max(0, 1 - (now - fl) / 170) : 0; if (fl && !fk) this.flash.delete(c.id);
    const rk = c.rank === 'elite' ? 1.0 : 1;
    let sx = 1 + L.sq * s * 0.5, sy = 1 - L.sq * s * 0.5 + L.sq * 0.4 * hop;
    if (fk > 0) { sx *= 1 + 0.16 * fk; sy *= 1 - 0.12 * fk; }
    if (e.dive > 0.01) { sy *= 1 - 0.45 * e.dive; sx *= 1 + 0.1 * e.dive; }
    e.obj.scale.set(sx * rk, sy * rk, sx * rk);
    e.obj.position.y += hop * L.bob * e.size * (c.down > 0 ? 0 : 1) - e.dive * e.height * 0.55;
    for (const m of e.mats) { m.emissive.set('#ffffff'); m.emissiveIntensity = fk * (c.rank === 'boss' ? 0.22 : 0.55); }
  }

  // little gold stars: a positive pop for coins, finished builds and a cleared wave (drawn on the overlay, fading as they rise)
  sparkles(x, y, n, spread, now = performance.now()) {
    if (this.noSparkles || (this.sparkCount || 0) > (touch ? 24 : 70)) return;          // capped (and half as many on a phone) so a big wave never costs frame time
    if (touch) n = Math.max(1, Math.ceil(n / 2));
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + (x + y) * 0.01; this.fx.push({ k: 'spark', x: x + Math.cos(a) * spread * 0.5, y: y + Math.sin(a) * spread * 0.5, dx: Math.cos(a) * 16, dy: -10 - (i % 3) * 5, sz: 7 + (i % 3) * 3, t: now + (i % 4) * 40, life: 650 }); }
    if (this.fx.length > 260) this.fx.splice(0, this.fx.length - 260);
  }

  shake(amp, ms) { if (amp >= this.shakeAmp * (1 - (performance.now() - this.shakeT0) / (this.shakeMs || 1))) { this.shakeAmp = amp; this.shakeMs = ms; this.shakeT0 = performance.now(); } }

  // The wave banner: the game's own banner plate, the wave number and what is coming. Boss waves show the boss's portrait.
  // Where the banner strip goes: inside the free part of the screen (clear of the side panels and the bars), as high as it can be without touching the road.
  // Sideways every message sits at the EDGE: one line right under the LIVES plate, never over the road (the field there is too crowded for a free spot). Upright keeps the scan below.
  edgeSlot() { const lv = document.getElementById('lives'), st = lv && (lv.closest('.stat') || lv); if (!st) return null; const r = st.getBoundingClientRect(); return { left: r.left, top: r.bottom + 3 }; }
  // the screen rectangle of every road square (viewport pixels): the same quads the edge-message test uses
  pathRects() {
    const b = this.b, cv = this.canvas.getBoundingClientRect(); if (!b || !b.path) return [];
    return b.path.map((s) => { const [c, r] = s.split(',').map(Number), xs = [], ys = []; for (const [dx, dy] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const [px, py] = this.screen((c + dx) * b.tile, (r + dy) * b.tile, 0); xs.push(cv.left + px); ys.push(cv.top + py); } return { l: Math.min(...xs) - 9, r: Math.max(...xs) + 9, t: Math.min(...ys) - 9, b: Math.max(...ys) + 9 }; });      // 9 px of air round every road square (the camera shakes by up to 10 px when a boss comes in)
  }
  // the x for a w x h message in the strip under the top plates: the spot nearest the LIVES plate that touches no road square (then anywhere along the strip)
  // keeps a message off the road for as long as it is up: the camera drifts and shakes when a boss comes in, so every frame it checks its spot and steps aside if a road square comes under it
  edgeFollow(el, apply, ms) {
    const t0 = performance.now(); let pos = null;
    const tick = () => {
      if (!el.isConnected && !(el.id === 'toast')) return; if (performance.now() - t0 > ms) return;
      const w = el.offsetWidth, h = el.offsetHeight, r = el.getBoundingClientRect();
      if (w && (!pos || this.edgeHits(r.left, r.top, w, h, el) > 0)) { const s = this.edgeLeft(w, h, el); if (s) { pos = s; apply(s); } }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  // the boxes a message must also keep clear of: the road squares and any OTHER message that is up (a toast and a banner never share a spot)
  edgeObstacles(except) {
    const out = this.pathRects();
    for (const e of document.querySelectorAll('.wbanner, #toast.show')) { if (e === except) continue; const r = e.getBoundingClientRect(); if (r.width) out.push({ l: r.left, r: r.right, t: r.top, b: r.bottom }); }
    return out;
  }
  edgeHits(x, top, w, h, except) { let n = 0; for (const c of this.edgeObstacles(except)) if (x < c.r && x + w > c.l && top < c.b && top + h > c.t) n++; return n; }
  edgeLeft(w, h, except) {
    const slot = this.edgeSlot(); if (!slot) return null; const cells = this.edgeObstacles(except), lo = 6, hi = Math.max(lo, window.innerWidth - w - 6);
    const hits = (x, top) => { let n = 0; for (const c of cells) if (x < c.r && x + w > c.l && top < c.b && top + h > c.t) n++; return n; };
    let best = null;                                                        // the strip under the plates first; if the road reaches it everywhere, a little lower, still the nearest free spot
    for (let dy = 0; dy <= 90; dy += 6) for (let d = 0; d <= hi - lo; d += 6) for (const x of [slot.left - d, slot.left + d]) {
      if (x < lo || x > hi) continue; const n = hits(x, slot.top + dy); if (!best || n < best.n) best = { n, x, y: slot.top + dy }; if (n === 0) return { left: x, top: slot.top + dy };
    }
    return best ? { left: best.x, top: best.y } : { left: slot.left, top: slot.top };
  }
  lifeHit() { const lv = document.getElementById('lives'), st = lv && (lv.closest('.stat') || lv); if (!st) return; st.classList.remove('lifehit'); void st.offsetWidth; st.classList.add('lifehit'); setTimeout(() => st.classList.remove('lifehit'), 950); }
  placeBanner(el) {
    if (this.wide) {
      const host = el.parentElement, hr = host && host !== document.body ? host.getBoundingClientRect() : { left: 0, top: 0 };
      el.classList.add('edge'); el.style.maxWidth = '330px'; el.style.left = '0px';
      const slot = this.edgeLeft(el.offsetWidth, el.offsetHeight, el);
      if (slot) { const ap = (s) => { el.style.left = (s.left - hr.left) + 'px'; el.style.top = (s.top - hr.top) + 'px'; }; ap(slot); this.edgeFollow(el, ap, 9000); return; }
    }
    const inset = this.inset || { top: 0, bottom: 0, left: 0, right: 0 }, W = this.w, H = this.h, m = 6;
    const x0 = inset.left + m, x1 = W - inset.right - m;
    el.style.maxWidth = Math.min(640, x1 - x0) + 'px';
    const w = el.offsetWidth, h = el.offsetHeight;
    const pts = [];
    if (this.b && this.b.legs) for (const l of this.b.legs) for (let d = 0; d <= l.len; d += 16) { const k = d / l.len; pts.push(this.screen(l.ax + (l.bx - l.ax) * k, l.ay + (l.by - l.ay) * k)); }
    for (const [tx, ty] of this.towerPts || []) for (const y of [0, 0.7, 1.4]) pts.push(this.screen(tx, ty, y));      // a plate never sits on a tower either
    const hits = (x, y) => { let n = 0; for (const [px, py] of pts) if (px > x - 26 && px < x + w + 26 && py > y - 26 && py < y + h + 26) n++; return n; };   // 26 px: the road is drawn about 40 px wide around its centre line
    const xs = [x0 + (x1 - x0 - w) / 2, x0, x1 - w];
    let best = null;
    scan: for (let y = inset.top + m; y <= H - inset.bottom - h - m; y += 4) for (const x of xs) {      // from the top bar down: the first spot clear of the road wins
      const n = hits(x, y); if (!best || n < best.n) best = { n, x, y };
      if (n === 0) break scan;
    }
    if (best) { el.style.left = Math.max(x0, best.x) + 'px'; el.style.top = best.y + 'px'; }
  }

  // "BOSS INCOMING": the same thin strip as the wave banner (placed clear of the bars, the side panels and the road), the boss's small portrait, about 3 s, and a pulse on the HUD.
  bossWarn(ev) {
    { const tt = document.getElementById('toast'); if (tt) tt.classList.remove('show'); }      // an older small message never stays under a new plate
    const host = this.canvas.parentElement, boss = BOSSES.find((b) => b.id === ev.boss); if (!host || !boss) return;
    const el = document.createElement('div'); el.className = 'wbanner boss bosswarn' + (host === document.body ? '' : ' inpane');
    el.innerHTML = `<div class="plate"><div class="tx"><b class="wn">Boss incoming</b><span class="wt">${boss.name}</span></div></div>`;
    const cell = this.mon.cell(boss.id);
    if (cell) { const p = document.createElement('i'); p.className = 'port'; const k = this.mon.meta.cols; p.style.backgroundImage = `url(${this.mon.url('monsters.webp')})`; p.style.backgroundSize = `${k * 100}% ${k * 100}%`; p.style.backgroundPosition = `${this.mon.meta.cells[boss.id][0] / (k - 1) * 100}% ${this.mon.meta.cells[boss.id][1] / (k - 1) * 100}%`; el.querySelector('.plate').prepend(p); }
    host.querySelectorAll('.wbanner').forEach((x) => x.remove());
    host.append(el); this.placeBanner(el); setTimeout(() => el.remove(), 3000);
    document.body.classList.add('bosspulse'); setTimeout(() => document.body.classList.remove('bosspulse'), 1600);
  }

  // A creep got through: a red frame round the screen, its name and the lives it cost over the castle (the sound is played by the app: snd.leak).
  leakFlash(ev) {
    const host = this.canvas.parentElement; if (!host) return;
    host.querySelectorAll('.leakflash').forEach((x) => x.remove());
    const f = document.createElement('div'); f.className = 'leakflash' + (ev.cost > 1 ? ' big' : '') + (host === document.body ? '' : ' inpane');
    host.append(f); setTimeout(() => f.remove(), 900); this.lifeHit();
    const name = ev.type && TYPES[ev.type] ? TYPES[ev.type].name : (BOSSES.find((b) => b.id === ev.type) || {}).name || 'An enemy';
    if (this.b && ev.stolen) this.fx.push({ k: 'text', x: (this.b.castle[0] + 0.5) * 160, y: (this.b.castle[1] - 0.2) * 160, s: '-' + ev.stolen + ' gold', c: '#ffd34d', t: performance.now(), life: 1400 });
    if (this.b) addLeakLabel(this.fx, name, performance.now(), { x: (this.b.cols || 10) * 80, y: (this.b.castle[1] - 1.1) * 160, c: '#ffd0c0' });
  }

  // The thief enters: his own short sign (one word and his golden picture, 1.6 s); the sound is the bank's (sound.js 'thiefSpawn').
  thiefAlert() { this.plates.offer(() => this.thiefAlertNow(), performance.now(), this.sheetOpen); }
  thiefAlertNow() {
    { const tt = document.getElementById('toast'); if (tt) tt.classList.remove('show'); }      // an older small message never stays under a new plate
    const host = this.canvas.parentElement; if (!host) return;
    const el = document.createElement('div'); el.className = 'wbanner twist thiefalert' + (host === document.body ? '' : ' inpane');
    el.style.top = ((this.inset ? this.inset.top : 0) + 6) + 'px';
    el.innerHTML = '<div class="plate"><b class="wn">Thief!</b></div>';
    this.addPort(el, 'thief');
    host.querySelectorAll('.wbanner').forEach((x) => x.remove());
    host.append(el); this.placeBanner(el); setTimeout(() => el.remove(), 1600);
  }

  // After the first leak of a game (guided game only): one hint, a strip of words and a pulsing ring with an arrow on a free square that covers the road's last stretch.
  // Neither takes a tap: the strip is pointer-events none and the ring is drawn on the overlay. The ring goes when a tower stands there or after 25 s.
  leakHint(ev) {
    const b = this.b, host = this.canvas.parentElement; if (!b || !host) return;
    this.hintSpot = { cx: ev.cx, cy: ev.cy, x: (ev.cx + 0.5) * b.tile, y: (ev.cy + 0.5) * b.tile, until: performance.now() + 25000 };
    const el = document.createElement('div'); el.className = 'wbanner hintbar' + (host === document.body ? '' : ' inpane');
    el.style.top = ((this.inset ? this.inset.top : 0) + 6) + 'px';
    el.innerHTML = '<div class="plate"><div class="tx"><b class="wn">It got through</b><span class="wt">Build on the ring</span></div></div>';
    host.querySelectorAll('.wbanner').forEach((x) => x.remove());
    host.append(el); this.placeBanner(el); setTimeout(() => el.remove(), 8000);
  }

  // The picture of the foe on the wave sign: a sprite cell of the monster sheet (the thief is the golden Zippit), or a drawn picture of a model (grunt: the goblin).
  styleFoe(el, id) {
    if (!el) return; const m = this.mon, k = m && m.meta && m.meta.cols, gold = id === 'thief', cid = gold ? 'runner' : id, cell = m && m.meta && m.meta.cells && m.meta.cells[cid];
    el.classList.toggle('gold', gold);
    if (cell && m.img) { el.style.backgroundImage = `url(${m.url('monsters.webp')})`; el.style.backgroundSize = `${k * 100}% ${k * 100}%`; el.style.backgroundPosition = `${cell[0] / (k - 1) * 100}% ${cell[1] / (k - 1) * 100}%`; return; }
    el.style.backgroundImage = ''; let tries = 0;
    const fill = () => { const u = this.icon(id); if (u) el.style.backgroundImage = `url(${u})`; else if (tries++ < 40 && el.isConnected) setTimeout(fill, 150); };
    try { fill(); } catch { /* the sign works without the picture */ }
  }

  // The coin picture (the monster sheet's own coin cell) on every <i class="coin"> inside el: a small coin for buttons and plates.
  styleCoins(el) {
    const m = this.mon, cell = m && m.meta && m.meta.cells && m.meta.cells.coin; if (!cell || !m.img) return;
    const k = m.meta.cols;
    for (const i of el.querySelectorAll('i.coin')) {
      i.style.backgroundImage = `url(${m.url('monsters.webp')})`; i.style.backgroundSize = `${k * 100}% ${k * 100}%`;
      i.style.backgroundPosition = `${cell[0] / (k - 1) * 100}% ${cell[1] / (k - 1) * 100}%`;
    }
  }

  // A little monster picture at the left of a wave plate (a boss, or the monster that is the wave's twist), from the monster sheet.
  addPort(el, id) {
    const gold = id === 'thief'; if (gold) id = 'runner';
    const cell = id && this.mon.cell(id); if (!cell) return;
    const p = document.createElement('i'), k = this.mon.meta.cols; p.className = 'port' + (gold ? ' gold' : '');
    p.style.backgroundImage = `url(${this.mon.url('monsters.webp')})`; p.style.backgroundSize = `${k * 100}% ${k * 100}%`;
    p.style.backgroundPosition = `${this.mon.meta.cells[id][0] / (k - 1) * 100}% ${this.mon.meta.cells[id][1] / (k - 1) * 100}%`;
    el.querySelector('.plate').prepend(p);
  }

  // What is coming, shown in the break before the wave (the same thin strip as the wave banner): "Wave 7 next: Zippit x30, Bumble x6 - Drum Cannon".
  // the countdown plate (#nextInfo with the sign) already says what the wave brings: the wave banner and the "Next" strip stay off while it is open (guided game)
  signOpen() { const e = document.getElementById('nextInfo'); return !!(e && e.offsetParent && e.querySelector('.sign')); }
  incoming(ev) { if (this.signOpen()) return; this.plates.offer(() => this.incomingNow(ev), performance.now(), this.sheetOpen); }
  incomingNow(ev) {
    { const tt = document.getElementById('toast'); if (tt) tt.classList.remove('show'); }      // an older small message never stays under a new plate
    const host = this.canvas.parentElement; if (!host || ev.n === undefined) return;
    const rank = ev.rank || 'wave', el = document.createElement('div');
    el.className = 'wbanner incoming ' + rank + (host === document.body ? '' : ' inpane');
    el.style.top = ((this.inset ? this.inset.top : 0) + 6) + 'px';
    el.innerHTML = `<div class="plate"><div class="tx"><b class="wn">Next: wave ${ev.n}</b><span class="wt">${ev.text}</span></div></div>`;
    const tp = ev.twist || ev.thief; if (tp) { el.classList.add('twist'); this.addPort(el, tp.pic); }
    host.querySelectorAll('.wbanner').forEach((x) => x.remove());
    host.append(el); this.placeBanner(el); setTimeout(() => el.remove(), 2400);
  }

  banner(ev) { if (this.signOpen()) return; this.plates.offer(() => this.bannerNow(ev), performance.now(), this.sheetOpen); }
  bannerNow(ev) {
    { const tt = document.getElementById('toast'); if (tt) tt.classList.remove('show'); }      // an older small message never stays under a new plate
    const host = this.canvas.parentElement; if (!host || ev.n === undefined) return;
    const rank = ev.rank || 'wave', kinds = ev.kinds || [];
    const names = ev.kinds ? kindNames(ev.n, ev.kinds) : ev.rank === 'boss' ? ['Endless boss'] : [], tw = ev.twist || (ev.thief ? { name: ev.thief.name, text: ev.thief.text, pic: ev.thief.pic } : null);
    const boss = BOSSES.find((b) => kinds.includes(b.id));
    const el = document.createElement('div'); el.className = 'wbanner ' + rank + (tw ? ' twist' : '') + (host === document.body ? '' : ' inpane');
    el.style.top = ((this.inset ? this.inset.top : 0) + 6) + 'px';     // a thin strip BELOW the top bar: never over lives, gold, the lane or the build sheet
    const what = tw ? tw.text : (boss ? boss.name + ' leads ' : '') + names.filter((n) => !boss || n !== boss.name).slice(0, 3).join(', ');
    el.innerHTML = `<div class="plate"><div class="tx"><b class="wn">${tw ? `Wave ${ev.n}: ${tw.name}` : `${rank === 'boss' ? 'Boss wave' : rank === 'elite' ? 'Elite wave' : 'Wave'} ${ev.n}`}</b><span class="wt">${what}</span></div></div>`;
    this.addPort(el, boss ? boss.id : tw ? tw.pic : null);
    host.querySelectorAll('.wbanner').forEach((x) => x.remove());
    host.append(el); this.placeBanner(el); setTimeout(() => el.remove(), 2250);
    if (rank !== 'wave') snd.react({ e: 'bigspawn', rank });
  }

  // The boss pull: for 1.2 s the view slides a third of the way toward the boss and back (at most 70 px). A finger going down ends it at once.
  pullTick(g) {
    const cam = this.cam, base = cam.userData.baseOff; if (!base) return;
    const cur = this.pullOff || [0, 0]; let next = null;
    const p = this.pull;
    if (p) {
      const t = (performance.now() - p.t0) / 1200, boss = g.creeps.find((c) => (c.rank === 'boss' || c.kind === 'boss') && c.hp > 0 && !c.dead);
      if (this.touching || t >= 1 || !boss) this.pull = null;
      else {
        const [sx, sy] = this.screen(boss.x, boss.y), bx = sx + cur[0], by = sy + cur[1], k = Math.sin(Math.PI * t) * 0.33;   // the boss without the pull, then a third of the way to the middle at the peak
        const lim = (v) => Math.max(-70, Math.min(70, v));
        next = [lim((bx - this.w / 2) * k), lim((by - this.h / 2) * k)];
      }
    }
    if (!next) { next = [cur[0] * 0.5, cur[1] * 0.5]; if (Math.abs(next[0]) < 0.3 && Math.abs(next[1]) < 0.3) next = [0, 0]; }    // released: settles back in a few frames
    if (next[0] === cur[0] && next[1] === cur[1]) return;
    this.pullOff = next;
    cam.setViewOffset(this.w, this.h, base[0] + next[0], base[1] + next[1], this.w, this.h); cam.updateProjectionMatrix();
  }

  sync(g, dt, speed) {
    this.pullTick(g);
    this.towerPts = g.towers.map((t) => [t.x, t.y]); this.flashTick(performance.now()); this.plates.tick(performance.now(), this.sheetOpen);
    const fresh = this.seenVer !== this.lib.ver; // a model arrived since the last frame
    if (fresh) {
      this.seenVer = this.lib.ver;
      for (const type of [...this.provisional.keys()]) this.portrait(type);
    }
    // towers
    const seen = new Set();
    for (const t of g.towers) {
      seen.add(t.id);
      let e = this.towers.get(t.id);
      if (!e || e.type !== t.type || (fresh && e.obj.userData.partial)) {
        if (e) { this.scene.remove(e.obj); if (e.scaffold) this.scene.remove(e.scaffold); }
        const obj = this.towerModel(t.type);
        this.baseDecal(obj, t.type);
        if (t.clone) obj.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.6; } });
        const [x, z] = this.toScene(t.x, t.y); obj.position.set(x, 0, z);
        this.scene.add(obj);
        e = { obj, type: t.type, body: obj.getObjectByName('body'), yaw: 0 };
        this.towers.set(t.id, e);
      }
      if (t.busy > 0 && !e.scaffold && this.want('scaffold')) {
        e.scaffold = this.make('scaffold', e.obj.userData.height * 0.85 + 0.2, { max: 1.08 });
        e.scaffold.position.copy(e.obj.position); this.scene.add(e.scaffold);
      } else if (t.busy <= 0 && e.scaffold) { this.scene.remove(e.scaffold); e.scaffold = null; }
      const grow = t.busy > 0 ? 0.55 + 0.45 * (1 - t.busy) : 1;
      const kick = Math.max(0, 1 - (g.t - t.shotAt) * 6), def0 = TOWER[t.type];
      // cute: a tower finishing its build pops (squash and bounce, a ring of sparkles); a standing one breathes a little, each on its own beat
      const nowMs = performance.now();
      if (e.wasBusy && t.busy <= 0) { e.pop = nowMs; this.sparkles(t.x, t.y, 8 + def0.tier * 3, 100, nowMs); this.buildFlash(e.obj, def0); snd.react({ e: 'built', tier: def0.tier }); }
      e.wasBusy = t.busy > 0;
      const pk = e.pop ? Math.max(0, 1 - (nowMs - e.pop) / 520) : 0, bounce = pk * Math.sin(pk * Math.PI * 3.2) * 0.2;
      const breath = t.busy > 0 ? 0 : Math.sin(g.t * 2.3 + t.id * 1.7) * 0.014;
      e.obj.scale.set(TOWER_SCALE * grow * (1 + kick * 0.05 + bounce * 0.6 - breath * 0.5), TOWER_SCALE * grow * (this.wide ? WIDE_HEIGHT : 1) * (1 - kick * 0.08 - bounce + breath), TOWER_SCALE * grow * (1 + kick * 0.05 + bounce * 0.6 - breath * 0.5));
      if (e.obj.userData.aim !== undefined) {
        const want = e.obj.userData.aim - t.face;
        let d = want - e.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
        e.yaw += d * Math.min(1, dt * 12); e.body.rotation.y = e.yaw;
      } else if (e.obj.userData.front) e.body.rotation.y = this.wide ? -Math.PI / 2 : 0;
    }
    for (const [id, e] of this.towers) if (!seen.has(id)) { this.scene.remove(e.obj); if (e.scaffold) this.scene.remove(e.scaffold); this.towers.delete(id); }
    // creeps
    seen.clear();
    this.cam.updateMatrixWorld(); this.right.setFromMatrixColumn(this.cam.matrixWorld, 0);
    const many = g.creeps.length > 70;
    this.frame = (this.frame || 0) + 1;
    for (const c of g.creeps) {
      if (c.dead) continue; // killed between two steps: its body (if any) is already with the ragdolls
      seen.add(c.id);
      let e = this.creeps.get(c.id);
      const lying = this.fallen.length && this.fallen.find((f) => f.id === c.id);
      if (e && e.later && fresh && !lying && this.lib[e.later]) { // its own model has arrived
        const was = e; this.scene.remove(was.obj);
        e = this.creepModel(c); Object.assign(e, { x: was.x, z: was.z, ry: was.ry }); e.obj.rotation.y = was.obj.rotation.y;
        this.scene.add(e.obj); this.creeps.set(c.id, e);
      }
      if (!e) { e = this.creepModel(c); this.scene.add(e.obj); this.creeps.set(c.id, e); }
      if (lying) { if (c.down <= 0) this.rise(c.id); else continue; }
      let [x, z] = this.toScene(c.x, c.y);
      if (e.x !== null) {
        const dx = x - e.x, dz = z - e.z;
        if (dx * dx + dz * dz > 1e-7 && dx * dx + dz * dz < 1) e.ry = Math.atan2(dx, dz);
      } else e.ry = 0;
      const pdx = e.px === undefined ? 0 : x - e.px, pdz = e.px === undefined ? 0 : z - e.pz; e.px = x; e.pz = z;
      e.x = x; e.z = z;
      const ox = Math.cos(e.ry) * e.off, oz = -Math.sin(e.ry) * e.off;
      if (e.sprite) {
        const dot = pdx * this.right.x + pdz * this.right.z; if (Math.abs(dot) > 1e-4) e.face = dot > 0 ? -1 : 1;
        e.obj.position.set(x + ox, c.fly ? 0.78 + Math.sin(g.t * 3 + c.id) * 0.06 : 0, z + oz);
        e.obj.scale.set(1, 1, 1); e.obj.userData.shadow.position.y = 0.012 - e.obj.position.y;
        e.dive += ((c.hidden ? 1 : 0) - e.dive) * Math.min(1, dt * 14);
        const fl0 = this.flash.get(c.id), fk = fl0 ? Math.max(0, 1 - (performance.now() - fl0) / 170) : 0; if (fl0 && !fk) this.flash.delete(c.id);
        this.mon.animate(e, c, g.t, fk, Math.min(3, c.speed / 300 / Math.max(0.3, c.spd || 1)), e.face, e.dive);
        continue;
      }
      e.obj.position.set(x + ox, c.fly ? 0.9 + Math.sin(g.t * 3 + c.id) * 0.1 : 0, z + oz);
      e.obj.rotation.y += Math.atan2(Math.sin(e.ry - e.obj.rotation.y), Math.cos(e.ry - e.obj.rotation.y)) * Math.min(1, dt * 14);
      e.obj.rotation.x = c.down > 0 ? -1.35 : 0;
      if (e.mixer && c.down <= 0 && (!many || (c.id + this.frame) % 2 === 0)) e.mixer.update(dt * speed * (many ? 2 : 1) * Math.max(0.15, c.speed / 300));
      if (e.actor && c.down <= 0 && (!many || (c.id + this.frame) % 2 === 0)) {
        const natural = (this.lib.mocap[e.actor.clip].speed || 1) * e.actor.size;
        e.actor.update(dt * speed * (many ? 2 : 1) * Math.min(2.2, Math.max(0.35, c.speed * U / natural)));
      }
      if (e.m3d) { this.animate3d(e, c, g.t, dt); continue; }
      const fl = this.flash.get(c.id);
      if (fl) { const k = 1 - (performance.now() - fl) / 140; e.obj.scale.setScalar(k > 0 ? 1 + k * 0.12 : 1); if (k <= 0) this.flash.delete(c.id); }
    }
    for (const [id, e] of this.creeps) if (!seen.has(id)) { this.scene.remove(e.obj); this.creeps.delete(id); this.flash.delete(id); }
    this.stroll(g, dt);
    this.stepFallen(dt * speed);
    // shots
    seen.clear();
    for (const s of g.shots) {
      seen.add(s.id);
      let obj = this.shots.get(s.id);
      if (!obj) { obj = this.shotModel(s); this.scene.add(obj); this.shots.set(s.id, obj); }
      const [x, z] = this.toScene(s.x, s.y);
      const total = Math.hypot(s.tx - s.x0, s.ty - s.y0) || 1, done = Math.min(1, Math.hypot(s.x - s.x0, s.y - s.y0) / total);
      const lob = TOWER[s.type].splash ? Math.sin(done * Math.PI) * 0.9 : 0;
      obj.position.set(x, 0.85 * (1 - done) + 0.3 * done + lob, z);
      if (obj.userData.arrow) obj.rotation.y = Math.atan2(-(s.ty - s.y), s.tx - s.x);
    }
    for (const [id, o] of this.shots) if (!seen.has(id)) { this.scene.remove(o); this.shots.delete(id); }
  }

  draw(g, ui) {
    { const o = 0.675 + 0.125 * Math.sin(performance.now() / 1000 * Math.PI * 2);      // the boss silhouette (pale ivory: no tower is that colour) pulses between 0.8 and 0.55 once a second
      if (this.silMat) this.silMat.opacity = o; if (this.silSprites) for (const m of this.silSprites.values()) m.opacity = o; }
    if (this.decorStale && this.b) {      // the camera moved (resize, rotation): place the props again, only those that can be seen
      this.decorStale = false;
      for (const im of this.decor) { this.board.remove(im); im.dispose(); }
      this.decor = []; this.scenery = new Set([...SCENERY, 'rockS']); this.drawnVer = -1;
    }
    if (this.scenery?.size && this.drawnVer !== this.lib.ver) { this.drawnVer = this.lib.ver; this.decorate(); }
    this.r.render(this.scene, this.cam);
    const lifeK = this.shakeAmp ? 1 - (performance.now() - this.shakeT0) / this.shakeMs : 0;
    if (lifeK > 0) { const a = this.shakeAmp * lifeK, tx = `translate(${((Math.random() - 0.5) * 2 * a).toFixed(1)}px,${((Math.random() - 0.5) * 2 * a).toFixed(1)}px)`; this.canvas.style.transform = this.overlay.style.transform = tx; this.shaking = true; }
    else if (this.shaking) { this.canvas.style.transform = this.overlay.style.transform = ''; this.shaking = false; this.shakeAmp = 0; }
    const x = this.ctx;
    x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    x.clearRect(0, 0, this.w, this.h);
    if (!g) return;
    const ring = (wx, wy, r, stroke, fill, width = 2, dash = null) => {
      x.beginPath();
      for (let i = 0; i <= 56; i++) { const a = i / 56 * Math.PI * 2; const [px, py] = this.screen(wx + Math.cos(a) * r, wy + Math.sin(a) * r); if (i) x.lineTo(px, py); else x.moveTo(px, py); }
      if (fill) { x.fillStyle = fill; x.fill(); }
      x.strokeStyle = stroke; x.lineWidth = width; x.setLineDash(dash || []); x.stroke(); x.setLineDash([]);
    };
    const quad = (wx, wy, half, stroke, fill, width = 2) => {
      x.beginPath();
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], i) => { const [px, py] = this.screen(wx + a * half, wy + b * half); if (i) x.lineTo(px, py); else x.moveTo(px, py); });
      x.closePath();
      if (fill) { x.fillStyle = fill; x.fill(); }
      x.strokeStyle = stroke; x.lineWidth = width; x.stroke();
    };
    if (ui.overlay) ui.overlay(x, { ring, quad });
    this.glowOn = !g.towers.length && g.phase !== 'lost' && g.wave <= 1 && !this.hintSpot && !!this.firstSpot(g);
    if (!g.towers.length && g.phase !== 'lost' && g.wave <= 1 && !this.hintSpot) { const sp = this.firstSpot(g); if (sp) { const p = 0.5 + 0.5 * Math.sin(performance.now() / 320); x.globalAlpha = 0.45 + 0.4 * p; ring(sp[0], sp[1], 62 + p * 16, '#ffe9a0', '#ffe9a022', 3); ring(sp[0], sp[1], 40, '#ffd34d', '#ffd34d44', 2); x.globalAlpha = 1; } }
    // the gold thief: a gold ring on the ground under him and a glinting trail behind him, so he is seen at once
    this.trails = this.trails || new Map(); const nowT = performance.now(), liveIds = new Set();
    for (const c of g.creeps) {
      if (c.type !== 'thief' || c.dead || c.gone) continue;
      liveIds.add(c.id); let tr = this.trails.get(c.id); if (!tr) this.trails.set(c.id, tr = []);
      const last = tr[tr.length - 1]; if (!last || (last.x - c.x) ** 2 + (last.y - c.y) ** 2 > 40 * 40) tr.push({ x: c.x, y: c.y, t: nowT }); if (tr.length > 12) tr.shift();
      const pulse = 0.5 + 0.5 * Math.sin(nowT / 140);
      x.globalAlpha = 0.9; ring(c.x, c.y, 40 + pulse * 6, '#ffd34d', '#ffd34d44', 3);
      for (const p of tr) {                            // glints: little four-point stars that fade over 0.9 s
        const age = (nowT - p.t) / 900; if (age >= 1) continue;
        const [sx, sy] = this.screen(p.x, p.y, 0.35), r = 7 * (1 - age * 0.6);
        x.globalAlpha = 1 - age; x.fillStyle = '#ffe27a'; x.beginPath(); x.moveTo(sx, sy - r); x.lineTo(sx + r * 0.3, sy - r * 0.3); x.lineTo(sx + r, sy); x.lineTo(sx + r * 0.3, sy + r * 0.3); x.lineTo(sx, sy + r); x.lineTo(sx - r * 0.3, sy + r * 0.3); x.lineTo(sx - r, sy); x.lineTo(sx - r * 0.3, sy - r * 0.3); x.closePath(); x.fill();
      }
      x.globalAlpha = 1;
    }
    for (const id of [...this.trails.keys()]) if (!liveIds.has(id)) this.trails.delete(id);
    const hs = this.hintSpot;
    if (hs) {
      if (performance.now() > hs.until || g.towers.some((t) => Math.abs(t.x - hs.x) < 80 && Math.abs(t.y - hs.y) < 80)) this.hintSpot = null;
      if (this.hintSpot) {
        const p = 0.5 + 0.5 * Math.sin(performance.now() / 280); x.globalAlpha = 0.5 + 0.4 * p;
        ring(hs.x, hs.y, 60 + p * 16, '#ffe9a0', '#ffe9a022', 3); ring(hs.x, hs.y, 38, '#ffd34d', '#ffd34d55', 2);
        const [sx, sy] = this.screen(hs.x, hs.y), bob = Math.sin(performance.now() / 220) * 4, ay = sy - 46 + bob;     // an arrow above the ring, pointing down at it
        x.beginPath(); x.moveTo(sx, ay + 14); x.lineTo(sx - 11, ay - 6); x.lineTo(sx + 11, ay - 6); x.closePath(); x.fillStyle = '#ffd34d'; x.fill(); x.strokeStyle = '#3a2508'; x.lineWidth = 2; x.stroke();
        x.globalAlpha = 1;
      }
    }
    for (const a of g.areas) if (a.kind === 'pool' || a.kind === 'tornado' || a.kind === 'burn') ring(a.x, a.y, a.r, EL_COLOR[a.el] + 'aa', EL_COLOR[a.el] + '33', 1.5);
    // tier pips and support marks
    x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const t of g.towers) {
      const def = TOWER[t.type], e = this.towers.get(t.id);
      const [px, py] = this.screen(t.x, t.y + 62);
      const n = def.tier;
      x.font = levelFont(touch); x.lineWidth = 4; x.lineJoin = 'round'; x.strokeStyle = '#1c140a';       // the level as a number, 17 px: readable at a glance on a phone
      x.strokeText(String(n), px, py + 1); x.fillStyle = n >= 3 ? '#ffe27a' : '#fff3d0'; x.fillText(String(n), px, py + 1);
      if (t.busy > 0) { x.fillStyle = 'rgba(20,14,6,.75)'; x.fillRect(px - 16, py + 7, 32, 5); x.fillStyle = '#ffd34d'; x.fillRect(px - 15, py + 8, 30 * (1 - t.busy), 3); }
      if ((t.buffDmg && t.buffDmg.until > g.t) || (t.buffSpeed && t.buffSpeed.until > g.t)) ring(t.x, t.y, 85, '#b6ff7a', null, 1.5);
      if (t.weakUntil > g.t) ring(t.x, t.y, 78, '#ff5b4a', null, 1.5, [4, 4]);
    }
    // health bars with the armour element's shape
    for (const c of g.creeps) {
      const e = this.creeps.get(c.id); if (!e || c.down > 0) continue;
      const [px, py] = this.screen(c.x, c.y, (c.fly ? 0.9 : 0) + e.height + 0.16);
      const big = c.kind !== 'wave' && c.kind !== 'sent', isBoss = c.rank === 'boss', bw = isBoss ? 105 : big ? 38 : 22, k = Math.max(0, Math.min(1, c.hp / c.max));
      if (isBoss) {                                                    // a name tag and a short gold-framed bar right on her (the big bar at the top stays; this one has no number)
        const nm = (BOSSES.find((b) => b.id === c.type) || {}).name || 'Boss';
        x.font = '900 12px Cinzel, Georgia, serif'; x.textAlign = 'center'; x.lineWidth = 3; x.strokeStyle = '#1c140a'; x.strokeText(nm, px, py - 8); x.fillStyle = '#ffd9a0'; x.fillText(nm, px, py - 8); x.textAlign = 'center';
        x.fillStyle = '#c9a24a'; x.fillRect(px - bw / 2 - 2, py - 2, bw + 4, 9);
      }
      x.fillStyle = 'rgba(20,14,6,.78)'; x.fillRect(px - bw / 2 - 1, py - 1, bw + 2, big ? 7 : 5);
      x.fillStyle = isBoss ? '#d8362a' : k > 0.5 ? '#76d43a' : k > 0.25 ? '#ffb020' : '#ff4a35'; x.fillRect(px - bw / 2, py, bw * k, big ? 5 : 3);
      x.font = `700 ${big ? 13 : 10}px system-ui`;
      x.fillStyle = '#1c140a'; x.fillText(EL_MARK[c.armor], px - bw / 2 - 7, py + 3);
      x.fillStyle = EL_COLOR[c.armor]; x.fillText(EL_MARK[c.armor], px - bw / 2 - 7, py + 2);
      if (g.t < c.immuneUntil) { x.strokeStyle = '#aee9ff'; x.lineWidth = 1.5; x.strokeRect(px - bw / 2 - 2, py - 2, bw + 4, big ? 9 : 7); }
      for (const s in c.slows) if (c.slows[s].until > g.t) { x.fillStyle = '#7fd4ff'; x.fillRect(px - bw / 2, py + (big ? 6 : 4), bw, 2); break; }
      if (c.shieldMax) { x.fillStyle = 'rgba(20,14,6,.78)'; x.fillRect(px - bw / 2 - 1, py - 6, bw + 2, 4); x.fillStyle = '#5ec8ff'; x.fillRect(px - bw / 2, py - 5, bw * Math.max(0, c.shield / c.shieldMax), 2); }
      if (c.aura && !c.hidden) { x.save(); x.globalAlpha = 0.5 + 0.2 * Math.sin(g.t * 4); ring(c.x, c.y, 380, '#8be36a99', '#8be36a14', 1.5, [6, 5]); x.restore(); }
      if (c.rank === 'elite' || c.rank === 'boss') { x.globalAlpha = 0.9; ring(c.x, c.y, c.rank === 'boss' ? 70 : 46, c.rank === 'boss' ? '#ff7a3a' : '#ffd34d', null, 2); x.globalAlpha = 1; }
      if (c.hidden) { const [mx, my] = this.screen(c.x, c.y); x.fillStyle = '#6b4a2b'; x.beginPath(); x.ellipse(mx, my + 2, 16, 7, 0, 0, 7); x.fill(); x.fillStyle = '#8d6a42'; x.beginPath(); x.ellipse(mx, my, 12, 5, 0, 0, 7); x.fill(); }
    }
    const now = performance.now();
    this.fx = this.fx.filter((f) => now - f.t < f.life);
    let sc = 0; for (const f of this.fx) if (f.k === 'spark') sc++; this.sparkCount = sc;
    let ringsDrawn = 0;                                                       // many splash rings on one boss add up to an orange wall: only the first few get a fill, and the older they are the fainter
    for (const f of this.fx) {
      const k = (now - f.t) / f.life;
      x.globalAlpha = 1 - k;
      if (f.k === 'gain') {
        const [px, py] = this.screen(f.x, f.y, 0.8), rise = Math.min(1, (now - f.born) / 500) * 22, pop = Math.max(0, 1 - (now - f.bump) / 160);
        x.globalAlpha = Math.max(0, Math.min(1, 1 - (now - f.t) / f.life * 1.1));
        x.font = `700 ${Math.round(14 + Math.min(10, Math.log2(1 + f.sum / 5)) + pop * 4)}px Cinzel, serif`; x.lineWidth = 3; x.strokeStyle = '#1c140a';
        const tx = Math.max(50, Math.min(this.w - 50, px));
        x.strokeText(f.s, tx, py - rise); x.fillStyle = '#ffd34d'; x.fillText(f.s, tx, py - rise);
      } else if (f.k === 'tag') {                                           // x3 STRONG! (green, up triangle) / WEAK (amber, bar) / VERY WEAK (red, down triangle): rises from the foe in 1.2 s
        const T = { good: ['\u25B2 \u00d73 STRONG!', '#b6ff7a'], half: ['\u25AC WEAK', '#ffd78a'], weak3: ['\u25BC VERY WEAK', '#ff8a75'] }[f.state];
        const [px, py] = this.screen(f.x, f.y, 0.5); x.font = '900 18px Cinzel, Georgia, serif'; x.lineWidth = 4; x.lineJoin = 'round'; x.strokeStyle = '#1c140a';
        const tx = Math.max(70, Math.min(this.w - 70, px)), ty = py - 8 - k * 30;
        x.strokeText(T[0], tx, ty); x.fillStyle = T[1]; x.fillText(T[0], tx, ty); f.box = [tx - 70, ty - 11, tx + 70, ty + 11];
      } else if (f.k === 'text') {
        const [px, py] = this.screen(f.x, f.y, 0.8);
        x.font = '700 14px Cinzel, serif'; x.lineWidth = 3; x.strokeStyle = '#1c140a';
        const tx = Math.max(50, Math.min(this.w - 50, px));
        const ty = py - k * 26 - (f.row || 0) * 22;
        x.strokeText(f.s, tx, ty); x.fillStyle = f.c; x.fillText(f.s, tx, ty);
      } else if (f.k === 'ring') { ringsDrawn++; x.globalAlpha = Math.max(0, 1 - k) * 0.75; ring(f.x, f.y, f.r * (0.55 + 0.45 * k), f.c, ringsDrawn <= 5 ? f.c + '1c' : null, 2); x.globalAlpha = 1; }
      else if (f.k === 'puff' || f.k === 'coin') {
        const cell = this.mon.cell(f.k), kk = Math.max(0, k);
        x.globalAlpha = Math.max(0, 1 - kk);
        if (cell && kk >= 0) {
          const [px, py] = this.screen(f.x, f.y, 0.3);
          if (f.k === 'puff') { const sz = (f.big ? 92 : 50) * (0.5 + kk); x.globalAlpha = 0.9 * (1 - kk); x.drawImage(this.mon.img, cell[0], cell[1], cell[2], cell[3], px - sz / 2, py - sz * 0.6 - kk * 10, sz, sz); }
          else { const sz = 20, hop = Math.sin(kk * Math.PI) * 34; x.globalAlpha = kk < 0.8 ? 1 : (1 - kk) * 5; x.drawImage(this.mon.img, cell[0], cell[1], cell[2], cell[3], px - sz / 2 + (f.dx || 0) * kk, py - hop - sz / 2 - 8, sz, sz); }
        }
      }
      else if (f.k === 'spark') {
        const [px, py] = this.screen(f.x, f.y, 0.5), kk = Math.max(0, k), cx = px + (f.dx || 0) * kk, cy = py + (f.dy || 0) * kk * 3 - kk * 14, r = f.sz * (1 - kk * 0.4);
        x.globalAlpha = Math.max(0, 1 - kk) * (0.55 + 0.45 * Math.sin(kk * 14));
        x.fillStyle = '#ffe9a0'; x.beginPath();
        for (let q = 0; q < 8; q++) { const rr = q % 2 ? r * 0.28 : r, a = q * Math.PI / 4; q ? x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr) : x.moveTo(cx + rr, cy); }
        x.closePath(); x.fill();
      }
      else if (f.k === 'bolt') {
        const [ax, ay] = this.screen(f.x0, f.y0, 0.9), [bx, by] = this.screen(f.x, f.y, 0.4);
        x.strokeStyle = f.c; x.lineWidth = 2.5; x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke();
      }
      x.globalAlpha = 1;
    }
  }

  reset() {
    this.hintSpot = null; this.pull = null;
    if (this.stroller) { this.scene.remove(this.stroller.e.obj); this.stroller = null; }
    for (const m of [this.towers, this.creeps]) { for (const e of m.values()) { this.scene.remove(e.obj); if (e.scaffold) this.scene.remove(e.scaffold); } m.clear(); }
    for (const o of this.shots.values()) this.scene.remove(o);
    for (const f of this.fallen) this.scene.remove(f.obj);
    this.fallen = [];
    this.shots.clear(); this.fx = []; this.flash.clear(); this.setGhost(null);
  }
}
