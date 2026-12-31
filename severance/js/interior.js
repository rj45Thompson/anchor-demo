// The inside of it: two Meshy pieces (a wall section and a rib archway) laid along the walk, wet, and breathing.
// The wall section is also the floor and the ceiling. Only what is near the camera is drawn; the fog hides the rest.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { wetten } from './wet.js';

const CELL = 4, WALL_H = 3, REACH = 17;
const time = { value: 0 };

// one geometry in metres out of whatever the file holds, as plain floats so it can be transformed
function flatten(gltf) {
  let mesh = null;
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => { if (o.isMesh && (!mesh || o.geometry.attributes.position.count > mesh.geometry.attributes.position.count)) mesh = o; });
  if (!mesh) throw new Error('no mesh in the file');
  const src = mesh.geometry, geo = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    const a = src.attributes[name];
    if (!a) continue;
    const out = new Float32Array(a.count * size);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < size; k++) out[i * size + k] = a.getComponent(i, k);
    geo.setAttribute(name, new THREE.BufferAttribute(out, size));
  }
  if (src.index) geo.setIndex(Array.from(src.index.array));
  geo.applyMatrix4(mesh.matrixWorld);
  if (!geo.attributes.normal) geo.computeVertexNormals();
  return { geo, mat: mesh.material };
}

const rest = () => new Promise((r) => setTimeout(r, 20));   // the shaping of these pieces, 350 ms in one go, is spread over a few frames

// scale a piece into a w x h x d box: centred left to right, standing on y = 0, its back at z = 0
function fit(geo, w, h, d) {
  geo.computeBoundingBox();
  let b = geo.boundingBox, s = b.getSize(new THREE.Vector3());
  if (s.x < s.z) { geo.rotateY(Math.PI / 2); geo.computeBoundingBox(); b = geo.boundingBox; s = b.getSize(new THREE.Vector3()); }
  geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -b.min.z);
  geo.scale(w / s.x, h / s.y, d / s.z);
  geo.computeBoundingSphere();
  return geo;
}

function flesh(source, max, amp, shade) {
  const common = { map: source.map || null, normalMap: source.normalMap || null, color: new THREE.Color(shade, shade * 0.93, shade * 0.9), metalness: 0.08, side: THREE.DoubleSide };
  const mat = max
    ? new THREE.MeshPhysicalMaterial({ ...common, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.16, clearcoatNormalMap: source.normalMap || null })
    : new THREE.MeshStandardMaterial({ ...common, roughness: 0.5 });
  if (max) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = time;
      shader.uniforms.uAmp = { value: amp };
      shader.vertexShader = 'uniform float uTime;\nuniform float uAmp;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          vec4 wp = vec4(position, 1.0);
          #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
          #endif
          float ph = wp.x * 0.83 + wp.z * 0.71 + wp.y * 1.37;
          float breath = 0.5 + 0.5 * sin(uTime * 1.15 + ph);
          float twitch = pow(0.5 + 0.5 * sin(uTime * 0.37 + ph * 2.3), 9.0);
          transformed += normal * uAmp * (breath * (0.65 + 0.35 * sin(ph * 2.9)) + twitch * 0.8);
        }`);
      wetten(shader, max);
    };
    mat.customProgramCacheKey = () => 'flesh';   // the strength is the uAmp uniform: one program for all of them
  }
  return mat;
}

// a wall made longer at the ends that stand at an outward corner (world.js)
const wide = new THREE.Matrix4();
export function stretch(m, w) {
  const l = w.left || 0, r = w.right || 0;
  return l || r ? m.multiply(wide.makeScale((CELL + l + r) / CELL, 1, 1).setPosition((r - l) / 2, 0, 0)) : m;
}

// one of each piece, to compile before any of them is put up
export function sample(pieces, casts = () => false) {
  const g = new THREE.Group();
  for (const [name, p] of Object.entries(pieces)) { const m = new THREE.InstancedMesh(p.geo, p.mat, 1); m.receiveShadow = true; m.castShadow = casts(name); g.add(m); }
  return g;
}

export class Interior {
  constructor(scene, max) {
    this.scene = scene; this.max = max;
    this.kit = null; this.sets = []; this.time = time; this.bake = null;   // bake: see bake.js; set by the page
    this.at = new THREE.Vector3(1e9, 0, 0);
  }

  async load() {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    try {
      const [w, a] = await Promise.all([loader.loadAsync('models/wall.glb'), loader.loadAsync('models/arch.glb')]);
      const wall = flatten(w); await rest(); const arch = flatten(a); await rest();
      const wallGeo = fit(wall.geo, CELL + 0.06, WALL_H + 0.04, 0.42);
      await rest();
      const floorGeo = wallGeo.clone();
      floorGeo.scale(1, (CELL + 0.06) / (WALL_H + 0.04), 0.28);
      floorGeo.translate(0, -(CELL + 0.06) / 2, 0);
      const floor = floorGeo.clone().rotateX(-Math.PI / 2).translate(0, -0.1, 0);
      await rest();
      const ceil = floorGeo.clone().rotateX(Math.PI / 2).translate(0, WALL_H + 0.06, 0);
      await rest();
      const archGeo = fit(arch.geo, CELL + 0.1, WALL_H + 0.08, 0.85);
      archGeo.translate(0, 0, -0.425);
      const kit = {
        wall: { geo: wallGeo, mat: flesh(wall.mat, this.max, 0.05, 0.95) },
        floor: { geo: floor, mat: flesh(wall.mat, this.max, 0.012, 0.42) },
        ceil: { geo: ceil, mat: flesh(wall.mat, this.max, 0.045, 0.6) },
        arch: { geo: archGeo, mat: flesh(arch.mat, this.max, 0.028, 1) },
      };
      // Behind every piece, more of the same flesh in shadow. Without it the gaps between bones open onto flat black
      // and each piece reads as a cutout.
      const deep = (g) => ({ geo: g, mat: flesh(wall.mat, this.max, 0.01, 0.2) });
      const W2 = CELL + 0.9;
      const sheet = () => {
        const g = new THREE.PlaneGeometry(W2, W2, 1, 1);
        const uv = g.attributes.uv;
        // the middle of the wall texture, where there is no empty border
        for (let k = 0; k < uv.count; k++) uv.setXY(k, 0.2 + uv.getX(k) * 0.6, 0.2 + uv.getY(k) * 0.6);
        return g;
      };
      kit.backWall = deep(sheet().translate(0, WALL_H / 2, 0.04));
      kit.backFloor = deep(sheet().rotateX(-Math.PI / 2).translate(0, -0.09, 0));
      kit.backCeil = deep(sheet().rotateX(Math.PI / 2).translate(0, WALL_H + 0.05, 0));
      await this.bake?.(sample(kit, (name) => name === 'arch' || name === 'wall'));
      this.kit = kit;   // only now can it be put up
    } catch (e) {
      console.warn('the interior kit could not be loaded; the plain walls stay', e);
    }
    return !!this.kit;
  }

  // walls: [{ x, z, ry, theme }] on corridor edges; cells: [[cx, cz, theme]] in walking order. `extra`: other places' surfaces
  // `walk`: how many of the cells are the walk (the rest are rooms beside it); no arch stands inside a room
  build(walls, cells, isKit = () => true, extra = [], walk = cells.length, sameRoom = () => false) {
    for (const s of this.sets) { this.scene.remove(s.mesh); s.mesh.dispose(); }
    this.sets = [];
    if (!this.kit) { this.sets.push(...extra); this.at.set(1e9, 0, 0); return; }
    const places = { wall: [], floor: [], ceil: [], arch: [], backWall: [], backFloor: [], backCeil: [] };
    const m = (x, y, z, ry) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
    for (const w of walls) if (isKit(w.theme)) { places.wall.push(stretch(m(w.x, -0.02, w.z, w.ry), w)); places.backWall.push(m(w.x, 0, w.z, w.ry)); }
    const done = new Set();
    for (let i = 0; i < cells.length; i++) {
      const [cx, cz, theme] = cells[i], key = cx + ',' + cz;
      if (!done.has(key) && isKit(theme)) {
        done.add(key);
        const turn = ((cx * 7 + cz * 13) & 3) * Math.PI / 2;
        places.floor.push(m(cx * CELL, 0, cz * CELL, turn));
        places.ceil.push(m(cx * CELL, 0, cz * CELL, turn + Math.PI));
        places.backFloor.push(m(cx * CELL, 0, cz * CELL, turn));
        places.backCeil.push(m(cx * CELL, 0, cz * CELL, turn));
      }
      // a rib arch wherever the ribs are, and one as the way through from one place to the next
      if (i && i < walk && !sameRoom(cells[i - 1], cells[i]) && (isKit(theme) || isKit(cells[i - 1][2]) || theme !== cells[i - 1][2])) {
        const [px, pz] = cells[i - 1];
        places.arch.push(m((cx + px) / 2 * CELL, -0.02, (cz + pz) / 2 * CELL, px === cx ? 0 : Math.PI / 2));
      }
    }
    for (const [name, list] of Object.entries(places)) {
      const k = this.kit[name], mesh = new THREE.InstancedMesh(k.geo, k.mat, Math.max(1, list.length));
      mesh.frustumCulled = false;
      mesh.castShadow = this.max && (name === 'arch' || name === 'wall');
      mesh.receiveShadow = true;
      mesh.count = 0;
      this.scene.add(mesh);
      this.sets.push({ name, mesh, list, pos: list.map((x) => new THREE.Vector3().setFromMatrixPosition(x)) });
    }
    this.sets.push(...extra);
    this.at.set(1e9, 0, 0);
  }

  update(t, camera) {
    time.value = t;
    if (!this.sets.length || this.at.distanceToSquared(camera.position) < 0.8) return;
    this.at.copy(camera.position);
    for (const s of this.sets) {
      let n = 0;
      for (let i = 0; i < s.list.length; i++) {
        const p = s.pos[i];
        if ((p.x - this.at.x) ** 2 + (p.z - this.at.z) ** 2 > REACH * REACH) continue;
        s.mesh.setMatrixAt(n++, s.list[i]);
      }
      s.mesh.count = n;
      s.mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
