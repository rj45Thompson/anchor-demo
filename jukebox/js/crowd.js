// The crowd: 12 real 3D people (the hall people, art/crowd-sheet.webp, baked by tools/bake_crowd.html) each in 4 moments of a recorded cheer, seen from behind and
// slightly above, lit from the stage side. A few hundred flat cut-outs of THESE pictures: each one a random person, a random start moment, mirrored half of the time,
// +-8 % in size; every person steps through the 4 moments on the beat with an offset of their own, and the higher the hype, the more they jump.
// Phone lights are small points held in the raised hand of every sixth person.
import * as THREE from "three/webgpu";

const rand = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const PERSONS = 12, MOMENTS = 4, COLS = 8, ROWS = 6, CELL_W = 128, CELL_H = 170;
// where a raised hand is in each picture (share of the cell, from the top left), null = the hand is down: [person][moment], printed by tools/bake_crowd.html
const HANDS = [[[0.525,0.088],null,[0.674,0.081],null],[null,[0.509,0.114],null,[0.644,0.099]],[[0.623,0.138],null,[0.499,0.151],null],[null,[0.6,0.139],null,[0.482,0.155]],[[0.508,0.131],null,[0.622,0.114],null],[null,[0.738,0.259],null,[0.709,0.252]],[[0.674,0.081],null,[0.525,0.088],null],[null,[0.644,0.099],null,[0.509,0.114]],[[0.499,0.151],null,[0.623,0.138],null],[null,[0.482,0.155],null,[0.6,0.139]],[[0.622,0.114],null,[0.508,0.131],null],[null,[0.709,0.252],null,[0.738,0.259]]];

function lightTexture() {
  const c = Object.assign(document.createElement("canvas"), { width: 32, height: 32 }), g = c.getContext("2d");
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, "rgba(255,255,235,1)"); gr.addColorStop(0.4, "rgba(255,250,215,0.7)"); gr.addColorStop(1, "rgba(255,250,215,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildCrowd(deck, height) {
  const people = [];
  let i = 0;
  for (let z = 1; z > -46; z -= 1.55) {
    for (let x = -30; x <= 30; x += 1.45) {
      i++;
      const px = x + (rand(i) - 0.5) * 0.9, pz = z + (rand(i + 50) - 0.5) * 0.9, ax = Math.abs(px);
      if (ax < 3.5) continue;                                        // the fretboard's corridor
      if (pz > deck.back - 0.8 && ax < deck.outer + 0.9) continue;   // the decks
      if (rand(i + 70) < 0.18) continue;                             // gaps, so the rows do not read as rows
      people.push({ x: px, z: pz, scale: 0.92 + rand(i + 900) * 0.16, phase: rand(i + 1700), sway: 0.5 + rand(i + 2100), person: Math.floor(rand(i + 2500) * PERSONS), flip: rand(i + 3100) < 0.5 ? -1 : 1, light: people.length % 6 === 5 });
    }
  }
  const sheet = new THREE.TextureLoader().load(new URL("../art/crowd-sheet.webp", import.meta.url).href);
  sheet.colorSpace = THREE.SRGBColorSpace;
  const geometry = new THREE.PlaneGeometry(height * 1.25 * CELL_W / CELL_H, height * 1.25).translate(0, height * 0.625, 0);
  const perPerson = new Array(PERSONS).fill(0); for (const p of people) perPerson[p.person]++;
  const meshes = [];
  for (let k = 0; k < PERSONS * MOMENTS; k++) {                      // one mesh per person and moment, a person moves from mesh to mesh on the beat
    const idx = k, col = idx % COLS, row = Math.floor(idx / COLS), tex = sheet.clone();
    tex.repeat.set(1 / COLS, 1 / ROWS); tex.offset.set(col / COLS, 1 - (row + 1) / ROWS); tex.needsUpdate = true;
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.4, side: THREE.DoubleSide }), Math.max(1, perPerson[Math.floor(k / MOMENTS)]));
    mesh.frustumCulled = false; mesh.count = 0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    meshes.push(mesh);
  }
  const lit = people.filter((p) => p.light);
  const lights = new THREE.InstancedMesh(new THREE.PlaneGeometry(height * 0.05, height * 0.05), new THREE.MeshBasicMaterial({ map: lightTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), Math.max(1, lit.length));
  lights.frustumCulled = false; lights.instanceMatrix.setUsage(THREE.DynamicDrawUsage); lights.renderOrder = 3;
  meshes.push(lights);
  const pw = height * 1.25 * CELL_W / CELL_H, ph = height * 1.25;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at = new THREE.Vector3(), s = new THREE.Vector3();
  const next = new Array(PERSONS * MOMENTS).fill(0);
  return {
    people, meshes,
    update(now, bpm, hype, floor) {
      const beats = now / (60 / bpm);
      next.fill(0); let nl = 0;
      for (const p of people) {
        const phase = ((beats + p.phase * 0.35) % 1 + 1) % 1;
        const jump = Math.sin(phase * Math.PI) ** 2 * (0.05 + 0.4 * hype) * p.scale;
        const lean = Math.sin((beats * 0.5 + p.phase) * Math.PI) * 0.06 * p.sway;
        const moment = (((Math.floor(beats + p.phase * 4)) % MOMENTS) + MOMENTS) % MOMENTS, k = p.person * MOMENTS + moment;
        m.compose(at.set(p.x, floor + jump, p.z), q.setFromEuler(e.set(0, 0, lean)), s.set(p.scale * p.flip, p.scale * (1 + 0.03 * Math.sin(phase * Math.PI)), p.scale));
        meshes[k].setMatrixAt(next[k]++, m);
        if (p.light) { const hd = HANDS[p.person][moment]; if (hd) { m.compose(at.set(p.x + p.flip * (hd[0] - 0.5) * pw * p.scale, floor + jump + (1 - hd[1]) * ph * p.scale + height * 0.03, p.z + 0.02), q.identity(), s.set(1, 1, 1)); lights.setMatrixAt(nl++, m); } }
      }
      for (let k = 0; k < PERSONS * MOMENTS; k++) { meshes[k].count = next[k]; meshes[k].instanceMatrix.needsUpdate = true; }
      lights.count = nl; lights.instanceMatrix.needsUpdate = true;
    },
  };
}
