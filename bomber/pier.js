// Storm Pier (map 7) as a pier in a storm: open sea with foam round the piles, the gates standing in the water, the trees on small rocks, rain with splashes, wet boards.
// The sea and the rain are core/gfx. main.js asks for this file the first time the map is shown; without it, or with ?pier=0, the map looks as it did before.
import * as THREE from 'three';
import * as TSL from 'three/tsl';
import { makeWater } from '../core/gfx/water.js';
import { makeRain } from '../core/gfx/rain.js';
import { createQuality, firstLevel } from '../core/quality/quality.js';

const SEA = -0.62, DROP = SEA - 0.5, BED = -2.6, K = { THREE, TSL };
// how much of it a device draws: all, fewer drops, hardly any drops and a plain sea that reads nothing from the picture behind it
const LEVELS = [{ rain: 1, clear: true }, { rain: 0.45, clear: true }, { rain: 0.2, clear: false }];

export function makePier({ scene, W, H, floor, ground, gates, trees, store }) {
  const group = new THREE.Group(); group.name = 'storm pier'; group.visible = false; scene.add(group);
  const water = makeWater(K, { look: 'sea', shallow: 0x3b9a9c, deep: 0x0d3a50, foam: 0xdcecf2, clear: 1.35, ripple: 0.8, shore: 0.42, crest: 0, mirror: 1.4, sky: 0x2c4256, horizon: 0x7590a3, sun: [-0.4, 0.75, -0.35], sunColor: 0xbcd4e6, glitter: 0.1, bend: 0.04,
    waves: [{ dir: [0.5, 1], length: 7.5, height: 0.085, speed: 0.8 }, { dir: [-0.7, 0.8], length: 4.6, height: 0.05, speed: 0.9 }, { dir: [1, 0.3], length: 2.7, height: 0.022, speed: 1 }] });
  // how high the bed stands over its middle at a place, -1 .. 1.5: banks and hollows, so the water is pale here and dark there; the camera looks almost straight down, and over an even bed the sea was one flat colour
  const bank = (x, z) => Math.sin(x * 0.42 + 1.7 * Math.sin(z * 0.23)) * Math.sin(z * 0.37 + 1.4 * Math.sin(x * 0.19 + 2)) + 0.45 * Math.sin(x * 0.9 + z * 0.7 + 1.3 * Math.sin(z * 0.6));
  const plain = new THREE.MeshBasicMaterial({ vertexColors: true });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(70, 52, 44, 34).rotateX(-Math.PI / 2), water.material); sea.position.y = SEA; sea.frustumCulled = false; group.add(sea);
  { const S = sea.geometry.attributes.position, tint = new Float32Array(S.count * 3), dark = new THREE.Color(0x0b4456), pale = new THREE.Color(0x1f7a7c), c = new THREE.Color();
    for (let i = 0; i < S.count; i++) c.lerpColors(dark, pale, Math.max(0, Math.min(1, 0.45 + 0.42 * bank(S.getX(i), S.getZ(i))))).toArray(tint, i * 3);
    sea.geometry.setAttribute('color', new THREE.BufferAttribute(tint, 3)); }
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(70, 52, 48, 36).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x8d9a86 })), B = bed.geometry.attributes.position;
  for (let i = 0; i < B.count; i++) B.setY(i, BED + 0.75 * bank(B.getX(i), B.getZ(i)));
  bed.geometry.computeVertexNormals(); bed.frustumCulled = false; group.add(bed);
  // under the board: a deck, a rim of planks and piles down to the bed
  const wood = new THREE.MeshLambertMaterial({ color: 0x4a3626 }), rock = new THREE.MeshLambertMaterial({ color: 0x8b989c, flatShading: true });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(W + 0.3, 0.26, H + 0.3), wood); deck.position.y = -0.17; group.add(deck);
  const spots = []; for (let x = 0; x <= W; x += 2.5) spots.push([x - W / 2, -H / 2], [x - W / 2, H / 2]); for (let z = 2.6; z < H - 1; z += 2.6) spots.push([-W / 2, z - H / 2], [W / 2, z - H / 2]);
  const piles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.24, -BED, 10), wood, spots.length), m = new THREE.Matrix4();
  spots.forEach(([x, z], i) => piles.setMatrixAt(i, m.makeTranslation(x * 1.018, BED / 2 - 0.05, z * 1.022))); piles.frustumCulled = false; group.add(piles);
  // a rock under each tree
  const stone = new THREE.CylinderGeometry(1.25, 2.5, -BED, 9, 3), P = stone.attributes.position;
  for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getZ(i), P.getX(i)), k = 1 + 0.16 * Math.sin(a * 3 + P.getY(i) * 2) + 0.08 * Math.sin(a * 5); if (Math.hypot(P.getX(i), P.getZ(i)) > 0.1) { P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); } }
  stone.computeVertexNormals();
  const rocks = new THREE.InstancedMesh(stone, rock, trees.length); trees.forEach(([x, z], i) => rocks.setMatrixAt(i, m.makeRotationY(i * 1.9).setPosition(x, BED / 2 + 0.02, z))); rocks.frustumCulled = false; group.add(rocks);

  const { vec2, abs, max, step, mix, float } = TSL, over = (xz) => step(max(abs(xz.x).div(W / 2), abs(xz.y).div(H / 2)), float(1));
  const rain = makeRain(K, { near: 0, far: 3600, splash: 600, wind: [2.2, 0.7], fall: 13, sky: 0xb4cbe0, floor: SEA, roof: (xz) => mix(float(SEA), float(0.02), over(vec2(xz))), over: { x: 0, z: 0, wide: 46, deep: 34, high: 13, crown: 0.5, bright: 3.2 } });
  group.add(rain.group);

  const quality = createQuality({ levels: LEVELS.length, start: firstLevel(LEVELS.length), key: 'bakudan-pier', sig: [screen.width, screen.height].sort((a, b) => a - b).join('x') + '@' + devicePixelRatio, store });
  let level = -1; const dry = floor.material.roughness;
  const apply = (l) => { level = l; rain.setQuality(LEVELS[l].rain); sea.material = LEVELS[l].clear ? water.material : plain; bed.visible = LEVELS[l].clear; };
  apply(quality.level);
  return {
    group, sea, rain, water, apply, gateDrop: DROP, get level() { return level; },
    show(on) {
      if (group.visible === on) return; group.visible = on;
      ground.visible = !on; floor.material.roughness = on ? 0.42 : dry;
      for (const g of gates) g.position.y += on ? DROP : -DROP;
    },
    update(dt, ms, playing, camera) {
      if (!group.visible) return;
      const l = quality.frame(ms, playing); if (l !== level) apply(l);
      water.update(dt); rain.update(dt, camera);
    },
  };
}
