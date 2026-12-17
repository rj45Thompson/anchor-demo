// Draws a game state with three.js. Reads the state, never changes it.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { TOWER, rangeOf } from '../rules/sim.js';
import { EL_COLOR, EL_MARK } from '../app/text.js';
import { loadClips, clipUrl, Actor } from '../../anim/anim.js';

const U = 1 / 160; // world units -> scene units (one tower tile = 1)
const touch = matchMedia('(pointer: coarse)').matches;

const MODELS = {
  castle: 'castle', cannon: 'cannon', tower: 'tower', goblin: 'goblin', knight: 'knight', kite: 'kite', bomb: 'bomb', barrel: 'barrel',
  treasure: 'treasure', oak: 'oak', bush: 'bush', rockS: 'rock_small', rockL: 'rock_large', houseA: 'house_a', houseB: 'house_b',
  hollow: 'hollow', gaunt: 'gaunt', bloated: 'bloated', flayed: 'flayed',
  grass: 'ground_grass', straight: 'ground_pathStraight', bend: 'ground_pathBend', ring: 'statue_ring', obelisk: 'statue_obelisk', head: 'statue_head', rockTall: 'rock_tallA',
  boulder: 'rock_largeA', stone: 'stone_smallA', log: 'log', campfire: 'campfire_stones', treeS: 'tree_small', treeOak: 'tree_oak',
  pineA: 'tree_pineRoundA', pineC: 'tree_pineRoundC', treeD: 'tree_default', treeT: 'tree_detailed', bushK: 'plant_bushDetailed',
  pot: 'pot_large',
  mush: 'mushroom_tanTall', mushR: 'mushroom_redGroup', stump: 'stump_round',
  towerFire: 'fire-tower-1', towerWater: 'water-tower-1', towerNature: 'nature-tower-1', towerEarth: 'earth-tower-1', towerLight: 'light-tower-1', towerDark: 'dark-tower-1',
  towerFire2: 'fire-tower-2', towerFire3: 'fire-tower-3', towerFire4: 'fire-tower-pure', towerWater2: 'water-tower-2', towerWater3: 'water-tower-3', towerWater4: 'water-tower-pure',
  towerNature2: 'nature-tower-2', towerNature3: 'nature-tower-3', towerNature4: 'nature-tower-pure', towerEarth2: 'earth-tower-2', towerEarth3: 'earth-tower-3', towerEarth4: 'earth-tower-pure',
  troll: 'regen-troll', healer: 'healer', tinman: 'mechanical', imp: 'time-lapse-imp', giant: 'boss-crowned-giant',
};
// Tripo exports face +X; everything here expects a model to face +Z.
const FACES_X = new Set(Object.keys(MODELS).filter((k) => /^tower[A-Z]/.test(k) && k !== 'towerNature2').concat('troll', 'healer', 'tinman', 'imp', 'giant'));
// The single-element towers, one model per stage. A stage with no model yet uses the last one there is, grown with the tier.
const stages = (key, h, n) => Array.from({ length: n }, (_, i) => [i ? key + (i + 1) : key, h]);
const ELTOWER = { FIRE: stages('towerFire', 1.45, 4), WATER: stages('towerWater', 1.45, 4), NATURE: stages('towerNature', 1.5, 4), EARTH: stages('towerEarth', 1.4, 4), LIGHT: stages('towerLight', 1.65, 1), DARK: stages('towerDark', 1.35, 1) };
const FALLEN = touch ? 4 : 6; // ordinary enemies lying as ragdolls at once; bosses and guardians always fall

// Which owned model stands for which family (towers waiting for their own Meshy model are listed in POLISH.md).
const ELPROP = { fire: 'campfire', water: 'pot', nature: 'treeS', earth: 'rockTall', light: 'obelisk', dark: 'mush' };
const FAMBODY = {
  ARCHER: ['tower', 1.45], CANNON: ['cannon', 0.82], FIRE: ['cannon', 0.82], WATER: ['cannon', 0.82], NATURE: ['oak', 1.5], EARTH: ['cannon', 0.82],
  LIGHT: ['obelisk', 1.6], DARK: ['tower', 1.5], PRISM: ['tower', 1.9],
  'WATER+DARK': ['pot', 1.0], 'EARTH+DARK': ['barrel', 1.05], 'NATURE+DARK': ['mushR', 1.0], 'WATER+EARTH': ['boulder', 0.95],
  'FIRE+EARTH+LIGHT': ['treasure', 0.85], 'FIRE+NATURE+EARTH': ['stump', 0.8], 'NATURE+EARTH+DARK': ['treeT', 1.4], 'FIRE+NATURE+LIGHT': ['bushK', 0.95],
  'NATURE+EARTH': ['head', 1.15], 'NATURE+LIGHT': ['treeT', 1.45], 'FIRE+NATURE': ['bushK', 0.95], 'WATER+NATURE+EARTH': ['treeD', 1.45],
  'WATER+EARTH+DARK': ['cannon', 0.86], 'WATER+NATURE+DARK': ['pot', 1.05],
};
const RECIPE_EL = (fam) => fam.split('+').map((s) => s.toLowerCase()).filter((e) => e in ELPROP);

export class View {
  constructor(canvas, overlay) {
    this.canvas = canvas; this.overlay = overlay; this.ctx = overlay.getContext('2d');
    this.r = new THREE.WebGLRenderer({ canvas, antialias: !touch, powerPreference: 'high-performance' });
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
    this.lib = {}; this.towers = new Map(); this.creeps = new Map(); this.shots = new Map(); this.areas = new Map();
    this.fx = []; this.fallen = []; this.board = new THREE.Group(); this.scene.add(this.board);
    this.ray = new THREE.Raycaster(); this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.v = new THREE.Vector3(); this.inset = { top: 0, bottom: 0, left: 0, right: 0 };
    this.cols = 10; this.rows = 17; this.sel = null; this.ghost = null; this.flash = new Map();
    this.portraits = new Map();
  }

  async load(onProgress) {
    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    const keys = Object.keys(MODELS); let done = 0;
    await Promise.all(keys.map(async (k) => {
      const g = await loader.loadAsync(new URL(`../assets/models/${MODELS[k]}.glb`, import.meta.url).href);
      let skinned = false;
      g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = !touch; if (o.isSkinnedMesh) { o.frustumCulled = false; skinned = true; } } });
      let scene = g.scene;
      if (FACES_X.has(k)) { scene.rotation.y = -Math.PI / 2; scene = new THREE.Group().add(g.scene); }
      scene.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(scene, true);
      this.lib[k] = { scene, clips: g.animations, box, skinned };
      onProgress(++done / keys.length);
    }));
    // motion capture for walking and for the ragdolls; without it the game still plays
    this.lib.mocap = await loadClips(clipUrl('move')).catch((e) => { console.warn(e); return null; });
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

  setBoard(b) {
    this.b = b;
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
        const im = new THREE.InstancedMesh(geo, mat, cells.length);
        im.receiveShadow = !touch;
        const m = new THREE.Matrix4(), col = new THREE.Color();
        cells.forEach(([x, z, shade, ry], i) => {
          m.makeRotationY(ry || 0).setPosition(x + 0.5 - this.cols / 2, y, z + 0.5 - this.rows / 2); im.setMatrixAt(i, m);
          col.setScalar(shade ?? 1); im.setColorAt(i, col);
        });
        this.board.add(im);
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
      if (path.has(x + ',' + z)) laneTile(x, z); else grass.push([x, z, (x + z) & 1 ? 0.9 : 1]);
    }
    tileMesh('grass', grass.concat(out));
    if (straight.length) tileMesh('straight', straight);
    if (bend.length) tileMesh('bend', bend);

    const put = (key, size, x, z, ry = 0, opts = {}) => {
      const o = this.make(key, size, opts); o.position.set(x + 0.5 - b.cols / 2, 0, z + 0.5 - b.rows / 2); o.rotation.y = ry; this.board.add(o); return o;
    };
    const castle = put('castle', 2.3, b.castle[0], b.castle[1] + 0.35, Math.PI, { max: 2.9 });
    this.castle = castle;
    this.portal = put('ring', 1.5, b.portal[0], b.portal[1] - 0.55, 0, { max: 1.6 });
    // scenery around the board: owned trees, rocks and houses, placed by a fixed pattern
    const deco = [['pineA', 1.7], ['treeD', 1.6], ['pineC', 1.9], ['rockL', 0.8], ['oak', 2.2], ['bush', 0.6], ['treeT', 1.8], ['rockS', 0.45], ['bushK', 0.55], ['treeOak', 1.9]];
    let i = 0;
    for (let z = -5; z < b.rows + 5; z++) for (let x = -5; x < b.cols + 5; x++) {
      const dx = x < 0 ? -x : x >= b.cols ? x - b.cols + 1 : 0, dz = z < 0 ? -z : z >= b.rows ? z - b.rows + 1 : 0;
      const d = Math.max(dx, dz); if (!d) continue;
      const h = Math.abs(Math.sin(x * 127.1 + z * 311.7) * 43758.5453) % 1;
      if (h > (d === 1 ? 0.34 : 0.5)) continue;
      if (z < 0 && Math.abs(x - b.portal[0]) < 2 && z > -3) continue;
      if (z >= b.rows && Math.abs(x - b.castle[0]) < 3 && z < b.rows + 3) continue;
      const [k, s] = deco[(i++ * 7) % deco.length];
      put(k, d === 1 ? s * 0.7 : s, x + (h - 0.2), z + h * 0.6, h * 20, { max: 2.6 });
    }
    put('houseA', 1.5, -2.6, b.rows * 0.3, 0.7, { max: 2.2 });
    put('houseB', 1.5, b.cols + 1.7, b.rows * 0.66, -0.9, { max: 2.2 });
    put('houseA', 1.4, b.cols + 1.9, b.rows * 0.18, -1.9, { max: 2.2 });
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
    const { w, h, inset } = this;
    const aw = w - inset.left - inset.right, ah = h - inset.top - inset.bottom;
    const wide = aw > ah * 1.1;
    this.wide = wide;
    const az = wide ? -Math.PI / 2 : 0, el = wide ? 0.95 : 1.13;
    const cam = this.cam; cam.aspect = w / h; cam.clearViewOffset();
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    const hx = this.cols / 2, hz = this.rows / 2;
    const pts = [];
    for (const x of [-hx, hx]) for (const z of [-hz - 0.7, hz + 0.9]) for (const y of [0, 0.6]) pts.push(new THREE.Vector3(x, y, z));
    let lo = 5, hi = 150, box = null;
    for (let i = 0; i < 26; i++) {
      const d = (lo + hi) / 2;
      cam.position.copy(dir).multiplyScalar(d); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const p of pts) { const q = p.clone().project(cam); const sx = (q.x + 1) / 2 * w, sy = (1 - q.y) / 2 * h; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
      box = { x0, x1, y0, y1 };
      if (x1 - x0 > aw || y1 - y0 > ah) lo = d; else hi = d;
    }
    cam.setViewOffset(w, h, (box.x0 + box.x1) / 2 - (inset.left + aw / 2), (box.y0 + box.y1) / 2 - (inset.top + ah / 2), w, h);
    cam.updateProjectionMatrix();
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
    const own = ELTOWER[def.fam]?.[Math.min(def.tier, ELTOWER[def.fam].length) - 1];
    const [body, h] = own || FAMBODY[def.fam] || [def.splash ? 'cannon' : 'tower', def.splash ? 0.82 : 1.45];
    const grow = def.fam === 'ARCHER' || def.fam === 'CANNON' ? (def.tier > 1 ? 1.08 : 1) : [1, 1.1, 1.22, 1.38][def.tier - 1];
    const col = EL_COLOR[def.el], plain = def.el === 'composite';
    const main = this.make(body, h * grow, { max: 1.0 * grow, tint: plain || own ? null : col, amount: 0.42 });
    main.name = 'body'; g.add(main);
    g.userData.turns = body === 'cannon'; g.userData.front = !!own; g.userData.height = main.userData.height;
    let els = own ? [] : def.fam === 'ARCHER' || def.fam === 'CANNON' ? (plain ? [] : [def.el]) : def.fam === 'PRISM' ? Object.keys(ELPROP) : RECIPE_EL(def.fam);
    els.forEach((e, i) => {
      const a = els.length === 1 ? 0.8 : i / els.length * Math.PI * 2 + 0.8;
      const p = this.make(ELPROP[e], e === 'fire' ? 0.22 : 0.42, { max: 0.34, tint: EL_COLOR[e], amount: 0.6 });
      p.position.set(Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4); g.add(p);
    });
    return g;
  }

  creepModel(c) {
    let key = 'goblin', h = 0.62, tint = EL_COLOR[c.armor], amount = c.armor === 'composite' ? 0 : 0.3;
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
    return { obj: g, mixer, actor, key, size, opts, fly: !!c.fly, big: c.kind === 'boss' || c.kind === 'guardian', height: g.userData.height, x: null, z: null, ry: 0, off: ((c.id * 0.618) % 1 - 0.5) * 0.42 };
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
    if (def.fam === 'ARCHER') { const g = new THREE.Group(), m = this.make('log', 0.42, { width: 0.42, tint: EL_COLOR[s.el], amount: 0.5 }); m.scale.set(1, 0.3, 0.3); g.add(m); g.userData.arrow = true; return g; }
    if (def.splash) return this.make('bomb', 0.28, { tint: s.el === 'composite' ? null : EL_COLOR[s.el], amount: 0.5 });
    return this.make('stone', 0.22, { width: 0.26, tint: EL_COLOR[s.el], amount: 0.75 });
  }

  // A small picture of a tower for the menus, rendered from its own model.
  portrait(type) {
    if (this.portraits.has(type)) return this.portraits.get(type);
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
    cv.getContext('2d').putImageData(img, 0, 0);
    const url = cv.toDataURL();
    this.portraits.set(type, url);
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

  event(ev, g) {
    const now = performance.now();
    if (ev.e === 'die' || ev.e === 'down') this.fall(ev.id, g, ev.e === 'down');
    else if (ev.e === 'rise') this.rise(ev.id);
    if (ev.e === 'die' && ev.gold > 0) this.fx.push({ k: 'text', x: ev.x, y: ev.y, s: '+' + ev.gold, c: '#ffd34d', t: now, life: 900 });
    else if (ev.e === 'splash') this.fx.push({ k: 'ring', x: ev.x, y: ev.y, r: ev.r, c: EL_COLOR[ev.el], t: now, life: 380 });
    else if (ev.e === 'zap') this.fx.push({ k: 'bolt', x0: ev.x0, y0: ev.y0, x: ev.x, y: ev.y, c: EL_COLOR[ev.el], t: now, life: 220 });
    else if (ev.e === 'pulse') this.fx.push({ k: 'ring', x: ev.x, y: ev.y, r: ev.r, c: EL_COLOR[ev.el], t: now, life: 520 });
    else if (ev.e === 'hit') this.flash.set(ev.id, now);
    else if (ev.e === 'interest' && ev.gold > 0) this.fx.push({ k: 'text', x: this.b ? (this.b.castle[0] + 0.5) * 160 : 0, y: this.b ? this.b.castle[1] * 160 : 0, s: '+' + ev.gold + ' interest', c: '#b6ff7a', t: now, life: 1500 });
    else if (ev.e === 'leak') this.fx.push({ k: 'text', x: (this.b.castle[0] + 0.5) * 160, y: (this.b.castle[1] - 0.5) * 160, s: '-' + ev.cost, c: '#ff5b4a', t: now, life: 1100 });
    if (this.fx.length > 220) this.fx.splice(0, this.fx.length - 220);
  }

  sync(g, dt, speed) {
    // towers
    const seen = new Set();
    for (const t of g.towers) {
      seen.add(t.id);
      let e = this.towers.get(t.id);
      if (!e || e.type !== t.type) {
        if (e) this.scene.remove(e.obj);
        const obj = this.towerModel(t.type);
        if (t.clone) obj.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.6; } });
        const [x, z] = this.toScene(t.x, t.y); obj.position.set(x, 0, z);
        this.scene.add(obj);
        e = { obj, type: t.type, body: obj.getObjectByName('body'), yaw: 0 };
        this.towers.set(t.id, e);
      }
      const grow = t.busy > 0 ? 0.55 + 0.45 * (1 - t.busy) : 1;
      const kick = Math.max(0, 1 - (g.t - t.shotAt) * 6);
      e.obj.scale.set(grow * (1 + kick * 0.05), grow * (1 - kick * 0.08), grow * (1 + kick * 0.05));
      if (e.obj.userData.turns) {
        const want = Math.atan2(Math.cos(t.face), Math.sin(t.face));
        let d = want - e.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
        e.yaw += d * Math.min(1, dt * 12); e.body.rotation.y = e.yaw;
      } else if (e.obj.userData.front) e.body.rotation.y = this.wide ? -Math.PI / 2 : 0;
    }
    for (const [id, e] of this.towers) if (!seen.has(id)) { this.scene.remove(e.obj); this.towers.delete(id); }
    // creeps
    seen.clear();
    const many = g.creeps.length > 70;
    this.frame = (this.frame || 0) + 1;
    for (const c of g.creeps) {
      if (c.dead) continue; // killed between two steps: its body (if any) is already with the ragdolls
      seen.add(c.id);
      let e = this.creeps.get(c.id);
      if (!e) { e = this.creepModel(c); this.scene.add(e.obj); this.creeps.set(c.id, e); }
      const lying = this.fallen.length && this.fallen.find((f) => f.id === c.id);
      if (lying) { if (c.down <= 0) this.rise(c.id); else continue; }
      let [x, z] = this.toScene(c.x, c.y);
      if (e.x !== null) {
        const dx = x - e.x, dz = z - e.z;
        if (dx * dx + dz * dz > 1e-7 && dx * dx + dz * dz < 1) e.ry = Math.atan2(dx, dz);
      } else e.ry = 0;
      e.x = x; e.z = z;
      const ox = Math.cos(e.ry) * e.off, oz = -Math.sin(e.ry) * e.off;
      e.obj.position.set(x + ox, c.fly ? 0.9 + Math.sin(g.t * 3 + c.id) * 0.1 : 0, z + oz);
      e.obj.rotation.y += Math.atan2(Math.sin(e.ry - e.obj.rotation.y), Math.cos(e.ry - e.obj.rotation.y)) * Math.min(1, dt * 14);
      e.obj.rotation.x = c.down > 0 ? -1.35 : 0;
      if (e.mixer && c.down <= 0 && (!many || (c.id + this.frame) % 2 === 0)) e.mixer.update(dt * speed * (many ? 2 : 1) * Math.max(0.15, c.speed / 300));
      if (e.actor && c.down <= 0 && (!many || (c.id + this.frame) % 2 === 0)) {
        const natural = (this.lib.mocap[e.actor.clip].speed || 1) * e.actor.size;
        e.actor.update(dt * speed * (many ? 2 : 1) * Math.min(2.2, Math.max(0.35, c.speed * U / natural)));
      }
      const fl = this.flash.get(c.id);
      if (fl) { const k = 1 - (performance.now() - fl) / 140; e.obj.scale.setScalar(k > 0 ? 1 + k * 0.12 : 1); if (k <= 0) this.flash.delete(c.id); }
    }
    for (const [id, e] of this.creeps) if (!seen.has(id)) { this.scene.remove(e.obj); this.creeps.delete(id); this.flash.delete(id); }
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
    this.r.render(this.scene, this.cam);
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
    const quad = (wx, wy, half, stroke, fill) => {
      x.beginPath();
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], i) => { const [px, py] = this.screen(wx + a * half, wy + b * half); if (i) x.lineTo(px, py); else x.moveTo(px, py); });
      x.closePath();
      if (fill) { x.fillStyle = fill; x.fill(); }
      x.strokeStyle = stroke; x.lineWidth = 2; x.stroke();
    };
    if (ui.overlay) ui.overlay(x, { ring, quad });
    for (const a of g.areas) if (a.kind === 'pool' || a.kind === 'tornado' || a.kind === 'burn') ring(a.x, a.y, a.r, EL_COLOR[a.el] + 'aa', EL_COLOR[a.el] + '33', 1.5);
    // tier pips and support marks
    x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const t of g.towers) {
      const def = TOWER[t.type], e = this.towers.get(t.id);
      const [px, py] = this.screen(t.x, t.y + 62);
      const n = def.tier;
      x.font = '700 9px system-ui';
      for (let i = 0; i < n; i++) {
        const cx = px + (i - (n - 1) / 2) * 9;
        x.fillStyle = '#1c140a'; x.fillText('◆', cx, py + 1);
        x.fillStyle = EL_COLOR[def.el]; x.fillText('◆', cx, py);
      }
      if (t.busy > 0) { x.fillStyle = 'rgba(20,14,6,.75)'; x.fillRect(px - 16, py + 7, 32, 5); x.fillStyle = '#ffd34d'; x.fillRect(px - 15, py + 8, 30 * (1 - t.busy), 3); }
      if ((t.buffDmg && t.buffDmg.until > g.t) || (t.buffSpeed && t.buffSpeed.until > g.t)) ring(t.x, t.y, 85, '#b6ff7a', null, 1.5);
      if (t.weakUntil > g.t) ring(t.x, t.y, 78, '#ff5b4a', null, 1.5, [4, 4]);
    }
    // health bars with the armour element's shape
    for (const c of g.creeps) {
      const e = this.creeps.get(c.id); if (!e || c.down > 0) continue;
      const [px, py] = this.screen(c.x, c.y, (c.fly ? 0.9 : 0) + e.height + 0.16);
      const big = c.kind !== 'wave' && c.kind !== 'sent', bw = big ? 38 : 22, k = Math.max(0, Math.min(1, c.hp / c.max));
      x.fillStyle = 'rgba(20,14,6,.78)'; x.fillRect(px - bw / 2 - 1, py - 1, bw + 2, big ? 7 : 5);
      x.fillStyle = k > 0.5 ? '#76d43a' : k > 0.25 ? '#ffb020' : '#ff4a35'; x.fillRect(px - bw / 2, py, bw * k, big ? 5 : 3);
      x.font = `700 ${big ? 13 : 10}px system-ui`;
      x.fillStyle = '#1c140a'; x.fillText(EL_MARK[c.armor], px - bw / 2 - 7, py + 3);
      x.fillStyle = EL_COLOR[c.armor]; x.fillText(EL_MARK[c.armor], px - bw / 2 - 7, py + 2);
      if (g.t < c.immuneUntil) { x.strokeStyle = '#aee9ff'; x.lineWidth = 1.5; x.strokeRect(px - bw / 2 - 2, py - 2, bw + 4, big ? 9 : 7); }
      for (const s in c.slows) if (c.slows[s].until > g.t) { x.fillStyle = '#7fd4ff'; x.fillRect(px - bw / 2, py + (big ? 6 : 4), bw, 2); break; }
    }
    const now = performance.now();
    this.fx = this.fx.filter((f) => now - f.t < f.life);
    for (const f of this.fx) {
      const k = (now - f.t) / f.life;
      x.globalAlpha = 1 - k;
      if (f.k === 'text') {
        const [px, py] = this.screen(f.x, f.y, 0.8);
        x.font = '700 14px Cinzel, serif'; x.lineWidth = 3; x.strokeStyle = '#1c140a';
        const tx = Math.max(50, Math.min(this.w - 50, px));
        x.strokeText(f.s, tx, py - k * 26); x.fillStyle = f.c; x.fillText(f.s, tx, py - k * 26);
      } else if (f.k === 'ring') ring(f.x, f.y, f.r * (0.55 + 0.45 * k), f.c, f.c + '30', 2);
      else if (f.k === 'bolt') {
        const [ax, ay] = this.screen(f.x0, f.y0, 0.9), [bx, by] = this.screen(f.x, f.y, 0.4);
        x.strokeStyle = f.c; x.lineWidth = 2.5; x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke();
      }
      x.globalAlpha = 1;
    }
  }

  reset() {
    for (const m of [this.towers, this.creeps]) { for (const e of m.values()) this.scene.remove(e.obj); m.clear(); }
    for (const o of this.shots.values()) this.scene.remove(o);
    for (const f of this.fallen) this.scene.remove(f.obj);
    this.fallen = [];
    this.shots.clear(); this.fx = []; this.flash.clear(); this.setGhost(null);
  }
}
