// The venue: a festival at night. The band plays on two decks either side of the fretboard (which runs between
// them like a catwalk), amps behind them, the drum kit on a riser, a crowd on the ground all round and the main
// stage with its screen at the far end. Every model is listed, with its licence, in models/credits.json.
// Held upright, a phone cannot see the side decks, so the band moves to a high riser at the back.
import * as THREE from "three/webgpu";

export const DECK = { inner: 2.85, outer: 11.5, front: 3, back: -15.5, drop: 1.1 };
export const BACK_RISER = { y: 3.1, z: -21 };
// Where the fretboard and its players' sight of it must stay clear (tests/band.browser.mjs).
export const CORRIDOR = { x: 2.7, z0: -34, z1: 7, y0: 0.05, y1: 2.4 };

export const PROPS = {
  stage: "models/venue_stage.glb",
  drumkit: "models/venue_drumkit.glb",
  amp: "models/venue_amp.glb",
  fans: ["models/venue_fan1.glb", "models/venue_fan2.glb", "models/venue_fan3.glb"],
};
// x, y, z, turn about y
const AMPS = [[7.4, 0, -13.2, -0.35], [9.2, 0, -12.4, -0.55], [-7.4, 0, -13.2, 0.35], [-9.2, 0, -12.4, 0.55], [3.9, 0, -14.3, -0.1], [-3.9, 0, -14.3, 0.1]];
export const KIT = { at: [4.9, 0.8, -10], face: -0.4, scale: 1.75 };
export const CROWD = { count: 96, height: 2.0 };

const rand = (n) => { const x = Math.sin(n * 91.7 + 17.3) * 43758.5453; return x - Math.floor(x); };

// Meshy's community models come centred on their own middle: this stands one on y = 0, centred, `size` tall or wide.
export function stand(root, { height = 0, width = 0 }) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root, true), size = box.getSize(new THREE.Vector3());
  const k = height ? height / size.y : width / size.x;
  const c = box.getCenter(new THREE.Vector3());
  const inner = new THREE.Group();
  inner.add(root);
  inner.scale.setScalar(k);
  inner.position.set(-c.x * k, -box.min.y * k, -c.z * k);
  const out = new THREE.Group();
  out.add(inner);
  return out;
}

const box = (w, h, d, x, y, z, material) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  return mesh;
};

// Black stage deck: worn paint, plank seams.
function deckTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#1b1c22";
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) {
    const v = rand(i) > 0.5 ? 255 : 0;
    g.fillStyle = `rgba(${v},${v},${v},${0.015 + 0.05 * rand(i + 1)})`;
    g.fillRect(rand(i + 2) * 512, rand(i + 3) * 512, 1 + rand(i + 4) * 30, 1 + rand(i + 5) * 2);
  }
  g.fillStyle = "rgba(0,0,0,.55)";
  for (let y = 0; y < 512; y += 64) { g.fillRect(0, y, 512, 2); g.fillRect((y * 7) % 512, y, 2, 64); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 4);
  return tex;
}

export async function buildVenue(load) {
  const [stageGltf, kitGltf, ampGltf, ...fans] = await Promise.all([PROPS.stage, PROPS.drumkit, PROPS.amp, ...PROPS.fans].map(load));
  const root = new THREE.Group();
  const wide = new THREE.Group();   // everything Song Road leaves behind
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const deck = std({ map: deckTexture(), roughness: 0.55, metalness: 0.25 });
  const skirt = std({ color: 0x08080c, roughness: 0.9 });
  const trim = std({ color: 0xaab2c4, metalness: 0.9, roughness: 0.35 });

  // the ground the crowd stands on
  const ground = box(140, 0.2, 110, 0, -DECK.drop - 0.1, -34, std({ color: 0x0b0c14, roughness: 1 }));
  root.add(ground);

  const w = DECK.outer - DECK.inner, d = DECK.front - DECK.back, zm = (DECK.front + DECK.back) / 2;
  for (const s of [-1, 1]) {
    const x = s * (DECK.inner + w / 2);
    wide.add(box(w, 0.08, d, x, -0.05, zm, deck));
    wide.add(box(w - 0.1, DECK.drop - 0.09, d - 0.1, x, -DECK.drop / 2 - 0.04, zm, skirt));
    // aluminium edging, along the fretboard, the back and the outside
    wide.add(box(0.1, 0.1, d, s * DECK.inner, -0.04, zm, trim), box(0.1, 0.1, d, s * DECK.outer, -0.04, zm, trim), box(w, 0.1, 0.1, x, -0.04, DECK.back, trim));
  }

  // the drum riser and kit, and the drummer's stool
  // (the riser is its own group: when the kit goes up to the back riser it is left empty, so it is hidden)
  const riser = new THREE.Group();
  riser.add(box(4.2, KIT.at[1], 3.4, KIT.at[0], KIT.at[1] / 2 - 0.02, KIT.at[2], skirt));
  riser.add(box(4.3, 0.06, 3.5, KIT.at[0], KIT.at[1] - 0.03, KIT.at[2], deck));
  wide.add(riser);
  const kit = new THREE.Group();
  const kitModel = kitGltf.scene;
  kitModel.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  // the model is in its own units; the inner group puts them on the riser, `KIT.scale` big
  kitModel.updateMatrixWorld(true);
  const kb = new THREE.Box3().setFromObject(kitModel, true);
  const kitUnits = new THREE.Group();   // STRIKES (drumplan.js) are measured in here
  kitUnits.add(kitModel);
  kitUnits.scale.setScalar(KIT.scale);
  kitUnits.position.y = -kb.min.y * KIT.scale;
  kit.add(kitUnits);
  kit.position.set(...KIT.at);
  kit.rotation.y = Math.PI + KIT.face;
  const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.14, 20), std({ color: 0x101014, roughness: 0.6 }));
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 10), trim);
  kit.add(stool, post);
  wide.add(kit);

  const amp = stand(ampGltf.scene, { height: 1.9 });
  amp.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  for (const [x, y, z, turn] of AMPS) {
    const a = amp.clone(true);
    a.position.set(x, y, z);
    a.rotation.y = turn;
    wide.add(a);
  }

  // the riser an upright phone sees the band on
  const high = new THREE.Group();
  high.add(box(13, 0.3, 4.4, 0, BACK_RISER.y - 0.16, BACK_RISER.z, deck));
  high.add(box(13.1, 0.12, 0.12, 0, BACK_RISER.y - 0.06, BACK_RISER.z + 2.2, trim));
  for (const x of [-6.3, 6.3]) for (const z of [-2, 2]) high.add(box(0.18, BACK_RISER.y + DECK.drop, 0.18, x, (BACK_RISER.y - DECK.drop) / 2 - 0.2, BACK_RISER.z + z, trim));
  high.visible = false;
  wide.add(high);

  // the main stage at the far end; its screen and lamps give their own light
  stageGltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    o.material.emissive = new THREE.Color(0xffffff);
    o.material.emissiveMap = o.material.map;
    o.material.emissiveIntensity = 0.55;
    o.material.fog = false;
  });
  const main = stand(stageGltf.scene, { width: 44 });
  main.position.set(0, -DECK.drop, -56);
  root.add(main);

  // the crowd: three fans, many times over, jumping on the beat
  const people = [];
  for (let i = 0; i < CROWD.count; i++) {
    const s = i % 2 ? 1 : -1, j = i >> 1;
    let x, z;
    if (j < 30) {           // beside the decks
      x = s * (DECK.outer + 1.2 + (j % 4) * 2.1 + rand(i) * 1.2);
      z = 0 - Math.floor(j / 4) * 3.4 - rand(i + 50) * 1.6;
    } else {                // between the decks and the main stage
      const k = j - 30;
      x = s * (3.4 + (k % 6) * 2.3 + rand(i) * 1.3);
      z = DECK.back - 3 - Math.floor(k / 6) * 3.6 - rand(i + 50) * 2;
    }
    people.push({ x, z, scale: 0.86 + rand(i + 900) * 0.26, turn: -s * (j < 30 ? 0.6 : 0.12) + (rand(i + 1300) - 0.5) * 0.5,
      phase: rand(i + 1700) * 0.3, model: i % fans.length });
  }
  const crowd = fans.map((gltf, k) => {
    let source = null;
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => { if (!source && o.isMesh) source = o; });
    const geometry = source.geometry.clone();
    // bake the model's own node transform (the models are quantized), then stand it on its feet
    const from = source.geometry.getAttribute("position"), to = new Float32Array(from.count * 3), v = new THREE.Vector3();
    for (let i = 0; i < from.count; i++) v.fromBufferAttribute(from, i).applyMatrix4(source.matrixWorld).toArray(to, i * 3);
    geometry.setAttribute("position", new THREE.BufferAttribute(to, 3));
    geometry.computeBoundingBox();
    const b = geometry.boundingBox, s = CROWD.height / (b.max.y - b.min.y);
    geometry.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2).scale(s, s, s);
    geometry.computeVertexNormals();
    const material = std({ map: source.material.map, color: 0xb4b8d8, roughness: 0.85 });
    const mesh = new THREE.InstancedMesh(geometry, material, people.filter((p) => p.model === k).length);
    mesh.frustumCulled = false;
    wide.add(mesh);
    return mesh;
  });
  root.add(wide);

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(), at = new THREE.Vector3();
  return {
    root, wide, high, riser, kit, kitUnits, stool, post, ground, people,
    setCrowd(on) { for (const mesh of crowd) mesh.visible = on; },
    // Jumps on the beat, higher as the band's combo climbs.
    update(now, bpm, hype) {
      const beat = 60 / bpm, next = crowd.map(() => 0);
      for (const p of people) {
        const phase = ((now / beat + p.phase) % 1 + 1) % 1;
        const jump = Math.sin(phase * Math.PI) ** 2 * (0.05 + 0.4 * hype) * p.scale;
        m.compose(at.set(p.x, -DECK.drop + jump, p.z), q.setFromAxisAngle(up, p.turn), one.setScalar(p.scale));
        crowd[p.model].setMatrixAt(next[p.model]++, m);
      }
      for (const mesh of crowd) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
