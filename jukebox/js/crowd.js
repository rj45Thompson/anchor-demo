// The crowd: 12 real 3D people (the hall people, art/crowd-sheet.webp, baked by tools/bake_crowd.html) each in 4 moments of a recorded cheer, seen from behind and
// slightly above, lit from the stage side. A few hundred flat cut-outs of THESE pictures: each one a random person, a random start moment, mirrored half of the time,
// +-8 % in size; every person steps through the 4 moments on the beat with an offset of their own, and the higher the hype, the more they jump.
// Phone lights are small points held in the raised hand of every sixth person.
import * as THREE from "three/webgpu";
import { createArt } from "../../core/art/loader.js";
import { attribute, uniform, uv, texture, vec2, vec3, vec4, float, floor, mod, fract, sin, cos, clamp, positionLocal } from "three/tsl";

const rand = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const PERSONS = 12, MOMENTS = 4, COLS = 8, ROWS = 6, CELL_W = 128, CELL_H = 170;
// where a raised hand is in each picture (share of the cell, from the top left), null = the hand is down: [person][moment], printed by tools/bake_crowd.html
const HANDS = [[[0.525,0.141],null,[0.674,0.169],null],[null,[0.509,0.185],null,[0.644,0.205]],[[0.623,0.208],null,[0.499,0.186],null],[null,[0.6,0.233],null,[0.482,0.214]],[[0.508,0.219],null,[0.622,0.238],null],[null,[0.738,0.318],null,[0.709,0.346]],[[0.674,0.169],null,[0.525,0.141],null],[null,[0.644,0.205],null,[0.509,0.185]],[[0.499,0.186],null,[0.623,0.208],null],[null,[0.482,0.214],null,[0.6,0.233]],[[0.622,0.238],null,[0.508,0.219],null],[null,[0.709,0.346],null,[0.738,0.318]]];

function lightTexture() {
  const c = Object.assign(document.createElement("canvas"), { width: 32, height: 32 }), g = c.getContext("2d");
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, "rgba(255,255,235,1)"); gr.addColorStop(0.4, "rgba(255,250,215,0.7)"); gr.addColorStop(1, "rgba(255,250,215,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// [x, half width, z of the player, z of the farthest person kept out]: nobody stands in the strip behind the keys (-9.4, -8.6) and the drums (5.1, -10)
const CLEAR = [[-9.4, 4.2, -8.6, -34], [5.1, 5.2, -10, -34]];
// Who stands here: never the same person as one within 2.6 m (no twins side by side), never two white-haired people (2, 5) within 5 m, and never person 11 (the white-haired
// professor in a tinted coat: his hair took the tint too).
const WHITE_HAIR = new Set([2, 5]);
function pickPerson(people, x, z, i) {
  let pick = Math.floor(rand(i + 2500) * PERSONS);
  for (let t = 0; t < PERSONS; t++, pick = (pick + 1) % PERSONS) {
    if (pick === 11) continue;
    const clash = people.some((o) => { const dx = o.x - x, dz = o.z - z, d2 = dx * dx + dz * dz; return (o.person === pick && d2 < 2.6 * 2.6) || (WHITE_HAIR.has(o.person) && WHITE_HAIR.has(pick) && d2 < 25); });
    if (!clash) return pick;
  }
  return pick;
}
export function buildCrowd(deck, height) {
  const people = [];
  let i = 0;
  for (let z = 1; z > -46; z -= 1.55) {
    for (let x = -30; x <= 30; x += 1.45) {
      i++;
      const px = x + (rand(i) - 0.5) * 0.9, pz = z + (rand(i + 50) - 0.5) * 0.9, ax = Math.abs(px);
      if (ax < 3.5) continue;                                        // the fretboard's corridor
      if (pz > deck.back - 14.5 && ax < deck.outer + 2.6) continue;   // the decks, and the strip behind their amps: nobody stands before an amp or hangs over the stage edge (upright, the front row showed there)
      if (CLEAR.some((c) => Math.abs(px - c[0]) < c[1] && pz < c[2] && pz > c[3])) continue;   // the lines behind the keyboard player and the drummer stay free, so they do not vanish in the crowd
      if (rand(i + 70) < 0.18) continue;                             // gaps, so the rows do not read as rows
      people.push({ x: px, z: pz, scale: 0.92 + rand(i + 900) * 0.16, phase: rand(i + 1700), sway: 0.5 + rand(i + 2100), person: pickPerson(people, px, pz, i), flip: rand(i + 3100) < 0.5 ? -1 : 1, light: people.length % 6 === 5 });
    }
  }
  const art = createArt({ THREE }), slot = art.texture(new URL("../art/crowd-sheet.webp", import.meta.url).href, { colorSpace: THREE.SRGBColorSpace }), sheet = slot.texture;   // core/art: a stand-in until the picture is there, one retry
  const pw = height * 1.25 * CELL_W / CELL_H, ph = height * 1.25;
  // ONE draw for all the people: what is fixed per person (place, size, which person, start, mirror, sway) is an instance attribute; the beat, the hype and the floor are three
  // uniforms; the jump, the lean and which of the 4 pictures to show are worked out in the shader. Nothing is rewritten per person per frame.
  const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(pw, ph).translate(0, ph / 2, 0));
  const n = people.length, a3 = new Float32Array(n * 3), a4 = new Float32Array(n * 4);
  people.forEach((p, k) => { a3.set([p.x, p.z, p.scale], k * 3); a4.set([p.person, p.phase, p.flip, p.sway], k * 4); });
  geometry.setAttribute("iPos", new THREE.InstancedBufferAttribute(a3, 3)); geometry.setAttribute("iInfo", new THREE.InstancedBufferAttribute(a4, 4)); geometry.instanceCount = n;
  const uBeats = uniform(0), uHype = uniform(0), uFloor = uniform(0);
  const iPos = attribute("iPos", "vec3"), iInfo = attribute("iInfo", "vec4"), sc = iPos.z;
  const beatPhase = fract(uBeats.add(iInfo.y.mul(0.35))), hop = sin(beatPhase.mul(Math.PI));
  const jump = hop.mul(hop).mul(uHype.mul(0.4).add(0.05)).mul(sc);
  const lean = sin(uBeats.mul(0.5).add(iInfo.y).mul(Math.PI)).mul(0.06).mul(iInfo.w);
  const px = positionLocal.x.mul(iInfo.z), py = positionLocal.y.mul(hop.mul(0.03).add(1));
  const rx = px.mul(cos(lean)).sub(py.mul(sin(lean))), ry = px.mul(sin(lean)).add(py.mul(cos(lean)));
  const moment = floor(mod(uBeats.add(iInfo.y.mul(4)), 4)), idx = iInfo.x.mul(4).add(moment), col = mod(idx, COLS), row = floor(idx.div(COLS));
  const frameUv = uv().mul(vec2(1 / COLS, 1 / ROWS)).add(vec2(col.div(COLS), float(1).sub(row.add(1).div(ROWS))));
  const material = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, alphaTest: 0.4 });
  material.positionNode = vec3(iPos.x.add(rx.mul(sc)), uFloor.add(jump).add(ry.mul(sc)), iPos.y);
  // the band is the brightest thing: the people are a little dimmer than their picture and fade darker the farther back they stand (z -6 .. -42)
  const dim = float(0.86).sub(clamp(iPos.y.negate().sub(6).div(36), 0, 1).mul(0.4));
  material.colorNode = texture(sheet, frameUv).mul(vec4(dim, dim, dim, 1));
  const crowd = new THREE.Mesh(geometry, material); crowd.frustumCulled = false;
  // drawn only once the sheet's picture has loaded (a texture with no image must never reach the renderer); setCrowd() still switches it on and off
  let want = true; Object.defineProperty(crowd, "visible", { get: () => want && slot.loaded, set: (v) => { want = v; } });
  const meshes = [crowd];
  const lit = people.filter((p) => p.light);
  const lights = new THREE.InstancedMesh(new THREE.PlaneGeometry(height * 0.05, height * 0.05), new THREE.MeshBasicMaterial({ map: lightTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), Math.max(1, lit.length));
  lights.frustumCulled = false; lights.instanceMatrix.setUsage(THREE.DynamicDrawUsage); lights.renderOrder = 3;
  meshes.push(lights);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), at = new THREE.Vector3(), s = new THREE.Vector3();
  return {
    people, meshes, dispose: () => art.dispose(),
    update(now, bpm, hype, floor) {
      const beats = now / (60 / bpm);
      uBeats.value = beats; uHype.value = hype; uFloor.value = floor;
      let nl = 0;   // only the phone lights (one person in six) are placed here, in the raised hand of the picture that shows now
      for (const p of lit) {
        const mom = (((Math.floor(beats + p.phase * 4)) % MOMENTS) + MOMENTS) % MOMENTS, hd = HANDS[p.person][mom]; if (!hd) continue;
        const phase = ((beats + p.phase * 0.35) % 1 + 1) % 1, jump = Math.sin(phase * Math.PI) ** 2 * (0.05 + 0.4 * hype) * p.scale;
        m.compose(at.set(p.x + p.flip * (hd[0] - 0.5) * pw * p.scale, floor + jump + (1 - hd[1]) * ph * p.scale + height * 0.03, p.z + 0.02), q.identity(), s.set(1, 1, 1)); lights.setMatrixAt(nl++, m);
      }
      lights.count = nl; lights.instanceMatrix.needsUpdate = true;
    },
  };
}
