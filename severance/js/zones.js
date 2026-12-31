// The places. Each level is two or three of these end to end: its own walls, floor, ceiling, light and props.
// Surfaces are tex/<name>-{wall,floor,ceil}.webp (+ -n normal, -h height), generated with SDXL on the owner's machine.
// `flesh` is the Meshy rib kit (interior.js). Props are Tripo models.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { wetten } from './wet.js';
import { sample, stretch } from './interior.js';
import { KINDS } from './floors.js';

const CELL = 4, WALL_H = 3, REACH = 17;

export const THEMES = {
  ward: { tex: 'ward', rough: 0.42, fog: 0x030705, density: 0.1, light: 0xe2ffe9, air: 0x2d4236,
    floor: [['lab-bench', 0.95, 0.16], ['flask-set', 0.5, 0.08]], ceil: [['ceiling-light-fixture', 0.75, 0.3]] },
  flesh: { kit: true, fog: 0x000000, density: 0.105, light: 0xfff0cf, air: 0x39424f, floor: [], ceil: [] },
  brick: { tex: 'brick', rough: 0.55, fog: 0x090502, density: 0.11, light: 0xffc27a, air: 0x4a3421,
    floor: [['oil-barrel', 0.95, 0.2], ['crate', 0.72, 0.22], ['rubble-chunk', 0.42, 0.12]], ceil: [] },
  rust: { tex: 'rust', rough: 0.48, fog: 0x0a0100, density: 0.118, light: 0xff6a4a, air: 0x4d1410,
    floor: [['oil-barrel', 0.95, 0.38], ['crate', 0.85, 0.14]], ceil: [['ceiling-light-fixture', 0.7, 0.16]] },
  hive: { tex: 'hive', rough: 0.2, fog: 0x01030a, density: 0.108, light: 0xbcd6ff, air: 0x222c55,
    floor: [['rubble-chunk', 0.38, 0.1]], ceil: [['ceiling-cocoon', 1.05, 0.55]], wall: [['watcher-mask', 0.62, 0.16]] },
  bone: { tex: 'bone', rough: 0.72, fog: 0x070602, density: 0.098, light: 0xffe4a0, air: 0x4a4228,
    floor: [['old-statues', 1.55, 0.22], ['rubble-chunk', 0.45, 0.18]], ceil: [], wall: [['watcher-mask', 0.55, 0.12]] },
  throne: { kit: true, fog: 0x0b0000, density: 0.1, light: 0xff8a78, air: 0x5a1717, floor: [], ceil: [['ceiling-cocoon', 1.1, 0.35]] },
};

// how much of its own colour each ceiling keeps: their pictures are not equally light (the hive's is almost white), and none may outshine a creature under it
const CEIL = { ward: 0.7, brick: 0.6, rust: 0.45, bone: 0.42, hive: 0.18 };

// which place the n-th cell of a level is
export function themeOf(plan, i) {
  for (const [upto, name] of plan.zones || []) if (i <= upto) return name;
  return 'flesh';
}

// What happened in a room, told by what stands in it. f metres along the room from its middle, r metres to the right of the walk (the walk itself is
// kept clear: nothing on the floor within 1.7 m of it), y height, by: which measure `size` is. `light`: the lamp over it. `s`: which side a one-sided room is on.
export const STORIES = {
  // they were cutting one of them open when it woke
  table: { models: ['lab-bench', 'flask-set', 'ceiling-light-fixture', 'chalkboard', 'rubble-chunk'], bodies: ['skitter', 'spiderSac'], light: { f: 0, r: -3.1, y: 2.25, color: 0xd8ffe6, power: 46 },
    put: [['lab-bench', 0.92, 0.0, -3.1, 1.57], ['skitter*', 1.15, 0.0, -3.1, 0.6, 0.93], ['ceiling-light-fixture', 0.8, 0.0, -3.1, 0, 3, 'top'], ['flask-set', 0.42, 1.5, -4.9, 0.4], ['flask-set', 0.34, -1.9, -4.6, 2],
      ['chalkboard', 1.9, 0.2, -5.25, 1.57], ['lab-bench', 0.92, 1.4, 3.4, 0.5], ['lab-bench', 0.92, -1.7, 4.3, 1.9], ['spiderSac*', 0.5, 1.4, 3.4, 2.2, 0.93], ['flask-set', 0.36, -0.2, 3.0, 1], ['rubble-chunk', 0.4, -2.6, 2.9, 0.4]] },
  // somebody prayed to them. it did not help
  shrine: { models: ['old-statues', 'watcher-mask', 'crate', 'rubble-chunk'], bodies: [], light: { f: 0, r: 3.9, y: 0.8, color: 0xff8a44, power: 40 },
    put: [['old-statues', 2.1, 0, 5.0, -1.57], ['old-statues', 1.5, -2.1, 4.5, -0.9], ['old-statues', 1.5, 2.1, 4.5, -2.2], ['watcher-mask', 0.95, 0, 5.3, -1.57, 2.45], ['watcher-mask', 0.6, -1.6, 5.3, -1.57, 2.0], ['watcher-mask', 0.6, 1.6, 5.3, -1.57, 2.0],
      ['crate', 0.62, 1.3, 2.7, 0.3], ['rubble-chunk', 0.34, -1.2, 2.5, 1.4], ['rubble-chunk', 0.28, 0.2, 2.9, 0.2]] },
  // they piled up everything they had. one of them got in from above
  barricade: { models: ['oil-barrel', 'crate', 'rubble-chunk', 'ceiling-cocoon'], bodies: ['scuttler'], light: { f: 0.4, r: 3.3, y: 2.2, color: 0xffb35c, power: 40 },
    put: [['oil-barrel', 0.95, -1.7, 4.2, 0], ['oil-barrel', 0.95, -0.7, 4.6, 1], ['oil-barrel', 0.95, 0.4, 4.4, 2], ['crate', 0.85, 1.7, 4.2, 0.2], ['crate', 0.72, 1.75, 4.2, 0.5, 0.86], ['crate', 0.72, 2.7, 3.2, 0.9], ['rubble-chunk', 0.4, -2.6, 2.8, 0], ['scuttler*', 1.0, 0.3, 2.6, 2.2, 0.02],
      ['ceiling-cocoon', 1.4, 0.4, 3.0, 0, 3, 'top'], ['oil-barrel', 0.95, 1.6, -4.4, 0], ['crate', 0.85, -1.5, -4.1, 0.6], ['crate', 0.6, 0.2, -4.6, 0.1], ['rubble-chunk', 0.36, 2.4, -2.9, 1]] },
  // where they come from
  nest: { models: ['ceiling-cocoon', 'rubble-chunk'], bodies: ['worm', 'spiderBone'], light: { f: 0.4, r: -3.4, y: 0.6, color: 0xff3a24, power: 38 },
    put: [['ceiling-cocoon', 1.5, -2.2, -3.0, 0, 3, 'top'], ['ceiling-cocoon', 1.9, 0.2, -4.3, 1, 3, 'top'], ['ceiling-cocoon', 1.35, 2.2, -2.9, 2, 3, 'top'], ['ceiling-cocoon', 1.7, -1.4, 3.6, 3, 3, 'top'], ['ceiling-cocoon', 1.45, 1.3, 3.0, 4, 3, 'top'], ['ceiling-cocoon', 1.9, 2.9, 4.3, 5, 3, 'top'],
      ['ceiling-cocoon', 1.0, 0.6, -2.9, 0.5, 0, 'height'], ['worm*', 1.3, 0.1, -2.3, 2.4, 0.02], ['spiderBone*', 0.6, 1.6, 2.5, 1, 0.02], ['rubble-chunk', 0.4, -2.4, 4.6, 0]] },
};

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

export class Zones {
  constructor(scene, max, time) {
    this.scene = scene; this.max = max; this.time = time;
    this.surf = {}; this.models = {}; this.props = [];
  }

  // one place's walls, floor and ceiling
  surfacesFor(key) {
    this.asked ||= new Map();
    const th = THEMES[key];
    if (!th.tex) return Promise.resolve();
    if (this.asked.has(key)) return this.asked.get(key);
    const tl = new THREE.TextureLoader();
    const tex = async (name, srgb, rx, ry) => {
      const t = await tl.loadAsync(`tex/${name}.webp`);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4;
      return t;
    };
    const jobs = [], got = {};
    for (const [part, rx, ry, disp] of [['wall', 2, 1.5, 0.11], ['floor', 2, 2, 0.045], ['ceil', 2, 2, 0.09]]) {
      const base = `${th.tex}-${part}`;
      jobs.push(Promise.all([tex(base, true, rx, ry), tex(base + '-n', false, rx, ry), tex(base + '-h', false, rx, ry)]).then(([map, normalMap, h]) => {
        const mat = new THREE.MeshStandardMaterial({ map, normalMap, roughness: th.rough, metalness: th.tex === 'rust' ? 0.35 : 0.04,
          displacementMap: h, displacementScale: disp });
        if (this.max) {
          mat.onBeforeCompile = (shader) => { shader.uniforms.uTime = this.time; wetten(shader, true); };
          mat.customProgramCacheKey = () => 'zone';
        }
        if (part === 'ceil') { mat.color.setScalar(CEIL[key] || 0.7); mat.roughness = Math.max(0.5, th.rough); }   // the ceiling is never what you look at
        const geo = part === 'wall' ? new THREE.PlaneGeometry(CELL, WALL_H + 0.04, this.max ? 96 : 40, this.max ? 72 : 30).translate(0, WALL_H / 2, 0.36)
          : new THREE.PlaneGeometry(CELL, CELL, this.max ? 64 : 24, this.max ? 64 : 24);
        if (part === 'floor') geo.rotateX(-Math.PI / 2).translate(0, -0.012, 0);
        if (part === 'ceil') geo.rotateX(Math.PI / 2).translate(0, WALL_H + 0.01, 0);
        got[part] = { geo, mat };
      }));
    }
    const p = Promise.all(jobs).then(() => this.bake?.(sample(got))).then(() => { this.surf[key] = got; }, (e) => { console.warn('walls for', key, e); this.surf[key] = {}; });
    this.asked.set(key, p);
    return p;
  }

  // one place's furniture
  propsFor(key) {
    this.askedProp ||= new Map();
    const th = THEMES[key], names = new Set();
    for (const list of [th.floor, th.ceil, th.wall || []]) for (const [n] of list) names.add(n);
    return this.fetch(names);
  }

  // what the rooms of a level need
  storiesFor(plan) { return this.fetch(new Set((plan.rooms || []).flatMap((r) => STORIES[r.story].models))); }

  fetch(names) {
    this.askedProp ||= new Map();
    return Promise.all([...names].map((n) => {
      if (!this.askedProp.has(n)) this.askedProp.set(n, loader.loadAsync(`models/props/${n}.glb`).then(async (g) => { g.scene.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = this.max; }); await this.bake?.(g.scene); this.models[n] = g.scene; }, (e) => console.warn('prop', n, e)));
      return this.askedProp.get(n);
    }));
  }

  // cells: [[cx, cz, theme]], walls: [{ x, z, ry, theme }]. returns the instanced sets for interior.js to cull
  surfaces(walls, cells) {
    const sets = [], m = (x, z, ry) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z);
    for (const [key, s] of Object.entries(this.surf)) {
      const lists = { wall: walls.filter((w) => w.theme === key).map((w) => stretch(m(w.x, w.z, w.ry), w)),
        floor: cells.filter((c) => c[2] === key).map((c) => m(c[0] * CELL, c[1] * CELL, ((c[0] * 7 + c[1] * 13) & 3) * Math.PI / 2)),
        ceil: cells.filter((c) => c[2] === key).map((c) => m(c[0] * CELL, c[1] * CELL, ((c[0] * 5 + c[1] * 3) & 3) * Math.PI / 2)) };
      for (const [part, list] of Object.entries(lists)) {
        if (!list.length || !s[part]) continue;
        const mesh = new THREE.InstancedMesh(s[part].geo, s[part].mat, list.length);
        mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.count = 0;
        this.scene.add(mesh);
        sets.push({ name: part, theme: key, mesh, list, pos: list.map((x) => new THREE.Vector3().setFromMatrixPosition(x)) });
      }
    }
    return sets;
  }

  make(name, size, by = 'height') {
    const src = this.models[name];
    if (!src) return null;
    const inner = src.clone(true);
    this.boxes ||= new Map(); if (!this.boxes.has(name)) this.boxes.set(name, new THREE.Box3().setFromObject(inner, true));   // measured once: every corner of every piece was 70 ms of a new floor
    const box = this.boxes.get(name), s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const k = size / (by === 'height' ? s.y : Math.max(s.x, s.y, s.z));
    const out = new THREE.Group(), fit = new THREE.Group();
    inner.position.set(-c.x, by === 'top' ? -box.max.y : -box.min.y, -c.z);
    fit.scale.setScalar(k); fit.add(inner); out.add(fit);
    if (by === 'height' && s.z > 1.5 * s.x) {   // a long piece stands with its length along the wall, not out into the corridor
      fit.rotation.y = Math.PI / 2;
      out.userData.long = { half: s.z * k * 0.5, deep: s.x * k * 0.5 };
    }
    out.userData.tall = s.y * k;
    out.userData.radius = Math.max(s.x, s.z) * k * 0.5;
    out.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = this.max; } });
    return out;
  }

  // the rooms of a level: each story put down round the middle of its room
  stories(group, plan, world) {
    const pts = world.curve;
    for (const r of plan.rooms || []) {
      const st = STORIES[r.story]; if (!st || !pts) continue;
      const mid = world.roomMiddle(r), f = mid.fwd, right = mid.right, at = (a, b, y) => new THREE.Vector3(mid.x + f.x * a + right.x * b, y, mid.z + f.z * a + right.z * b), turn = Math.atan2(-f.x, -f.z);
      world.rooms.push({ at: at(st.light.f, st.light.r, st.light.y), color: st.light.color, power: st.light.power, story: r.story, mid });
      for (const [name, size, a, b, ry, y = 0, by = 'height'] of st.put) {
        const body = name.endsWith('*'), o = body ? this.carcass?.(name.slice(0, -1), size) : this.make(name, size, by);
        if (!o) continue;
        const p = at(a, b, by === 'top' ? WALL_H - 0.04 : y);
        o.position.copy(p); o.rotation.y = turn + ry;
        group.add(o);
        const floor = !body && !y && by !== 'top', long = floor && o.userData.long, c = Math.cos(o.rotation.y), s = Math.sin(o.rotation.y);
        const spots = long && [-1, 0, 1].map((k) => ({ x: p.x + c * k * (long.half - long.deep), z: p.z - s * k * (long.half - long.deep), r: long.deep }));
        if (floor) world.obstacles.push(...(spots || [{ x: p.x, z: p.z, r: o.userData.radius * 0.92 }]));
        this.props.push({ x: p.x, z: p.z, o, story: true, floor, h: size, spots });
      }
    }
  }

  // the stretches of the walk where something tall comes at you: [{ x, z, h }], a point every half metre
  tallWay(plan, world) {
    const out = [];
    for (const b of plan.beats) for (const c of [...(b.fight || []), b.still, b.creep && { ...b.creep, from: 'sleep' }, b.scream && { ...b.scream, from: 'dark' }]) {
      if (!c) continue;
      const h = KINDS[c.kind].height || 0, far = c.from === 'dark' ? (c.u0 ? 6 : 11.5) : c.from === 'sleep' ? b.creep.length + 2 : c.from ? 3.6 : 8;   // out of the dark it starts 10 m ahead (the Warden, already on its way, nearer); the one that lets you go walks off
      for (let s = b.at; s <= b.at + far; s += 0.5) { const p = world.frameAt(s).pos; out.push({ x: p.x, z: p.z, h }); }
    }
    return out;
  }

  // stand the furniture along the walls and hang things from the ceiling. the middle of the corridor stays clear.
  furnish(group, plan, walls, cells, world, rand) {
    const pick = (list) => {
      let r = rand();
      for (const it of list) { if (r < it[2]) return it; r -= it[2]; }
      return null;
    };
    const busy = (x, z) => world.doors.some((d) => (d.pos.x - x) ** 2 + (d.pos.z - z) ** 2 < 2.6) || (x * x + z * z < 9);
    for (const w of walls) {
      const th = THEMES[w.theme], nx = Math.sin(w.ry), nz = Math.cos(w.ry);
      const it = pick(th.floor);
      if (it) {
        const o = this.make(it[0], it[1]);
        if (o) {
          const r = Math.min(0.5, o.userData.radius), long = o.userData.long, along = (rand() - 0.5) * (long ? 1.1 : 2.2), inw = 0.5 + r * 0.8;
          const x = w.x + nx * inw + nz * along, z = w.z + nz * inw - nx * along;
          if (!busy(x, z) && !this.props.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 1.2)) {
            o.position.set(x, 0, z);
            o.rotation.y = w.ry + (rand() - 0.5) * (long ? 0.12 : 0.9);
            group.add(o);
            // round pieces are one circle to walk round, a long one is three in a row
            const spots = long && [-1, 0, 1].map((k) => ({ x: x + nz * k * (long.half - long.deep), z: z - nx * k * (long.half - long.deep), r: long.deep }));
            world.obstacles.push(...(spots || [{ x, z, r: r * 0.85 }]));
            this.props.push({ x, z, o, floor: true, h: it[1], spots });
          }
        }
      }
      const up = th.wall && pick(th.wall);
      if (up) {
        const o = this.make(up[0], up[1]);
        if (o) {
          const along = (rand() - 0.5) * 2.4;
          o.position.set(w.x + nx * 0.5 + nz * along, 1.35 + rand() * 0.55, w.z + nz * 0.5 - nx * along);
          o.rotation.y = w.ry;
          if (!busy(o.position.x, o.position.z)) { group.add(o); this.props.push({ x: o.position.x, z: o.position.z, o }); }
        }
      }
    }
    const tall = this.tallWay(plan, world);
    for (const [cx, cz, key] of cells) {
      const it = pick(THEMES[key].ceil);
      if (!it || (!cx && !cz)) continue;
      const o = this.make(it[0], it[1], 'top');
      if (!o) continue;
      const x = cx * CELL + (rand() - 0.5) * 1.6, z = cz * CELL + (rand() - 0.5) * 1.6;
      o.position.set(x, WALL_H - 0.04, z);
      o.rotation.y = rand() * 6.28;
      // nothing hangs where a tall one has to walk through it with its head
      if (tall.some((t) => t.h * 1.1 > WALL_H - 0.1 - o.userData.tall && (t.x - x) ** 2 + (t.z - z) ** 2 < 1.7)) continue;
      group.add(o);
      this.props.push({ x, z, o });
    }
  }

  update(camera) {
    const p = camera.position;
    for (const q of this.props) q.o.visible = (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < REACH * REACH;
  }
}
