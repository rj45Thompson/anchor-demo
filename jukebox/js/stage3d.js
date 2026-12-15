// The stage: the band in 3D, drawn with three.js on a see-through canvas laid over the
// highway. It is moved by the highway's own camera (scene.js camera()), so the band
// stands in the same world as the lanes: two players either side of the road like a
// catwalk through the band, the singer behind the left one, and two stages further back
// at the sides for the drummer and the keys.
// Nothing here decides anything; band.js does, and this only draws it.
//
// Two rules keep the highway readable, because this canvas lies on top of it:
//   - nobody stands over the road (|x| < 2.4) or the singer's pitch band (centre top);
//   - lights only ADD colour. Beams and floor glows write no alpha, so where they cross
//     the road the lanes show through them, brighter, instead of being painted over.
// three's WebGPU build: WebGPU where the browser has it, its own WebGL 2 backend where it
// does not, so the band is drawn by the same API as the highway under it.
import * as THREE from "three/webgpu";
import { abs, dot, normalView, pass, positionView, pow, uniform, uv, vec4 } from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { PARTS, beatPulse, castBand, lightColor, lightFor, loopClock } from "./band.js";
import { createMenu3d } from "./menu3d.js";
import { createHeldCopy } from "./instrument.js";

// Where each character stands, in highway units (a lane is 0.95 wide, the road runs
// from x = -2.4 to 2.4, the hit line is z = 0 and the chart comes in from -z).
// `face` turns the character toward the road, in radians about y; `height` is how tall
// the whole model (instrument included) is scaled to. `stage` puts a character on one
// of the two side stages instead of the ground, at `at` relative to that stage's deck.
// Every model file and its author is listed in models/credits.json.
export const CHARACTERS = {
  guitar: { file: "models/band_guitar.glb", at: [4.9, 0, -3.4], face: -0.5, height: 2.6 },
  bass: { file: "models/band_bass.glb", at: [-4.9, 0, -3.4], face: 0.5, height: 2.4 },
  singer: { file: "models/band_singer.glb", at: [-7.4, 0, -9.5], face: 0.55, height: 2.3 },
  // The drum model mimes: it came with no kit, so the drummer stays off stage until there is one.
  drums: { file: "models/band_drums.glb", stage: "left", at: [0, 0, -0.4], face: 0, height: 2.6, hidden: true },
  keys: { file: "models/band_keys.glb", stage: "right", at: [0, 0, -0.2], face: 0, height: 2.2 },
};
// Where the two singers stand for Duet Night, facing out.
export const DUET = [{ at: [-4.1, 0, -1], face: 0.45 }, { at: [4.1, 0, -1], face: -0.45 }];
export const STAGE = { file: "models/band_stage.glb", height: 4.6 };
export const STAGES = {
  left: { at: [-13.5, 0, -18.5], face: 0.55 },
  right: { at: [13.5, 0, -18.5], face: -0.55 },
};

const SPOT_HEIGHT = 7.5;

// Lights that only add: colour is added to what is under it, alpha is left as it was.
function addOnly(material, scaleByAlpha) {
  material.transparent = true;
  material.depthWrite = false;
  material.blending = THREE.CustomBlending;
  material.blendEquation = THREE.AddEquation;
  material.blendSrc = scaleByAlpha ? THREE.SrcAlphaFactor : THREE.OneFactor;
  material.blendDst = THREE.OneFactor;
  material.blendSrcAlpha = THREE.ZeroFactor;
  material.blendDstAlpha = THREE.OneFactor;
  return material;
}

// A soft round glow for the floor under each character, drawn once into a canvas.
function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.35, "rgba(255,255,255,.45)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// The visible cone of a stage light: brightest at the lamp, fading to nothing at the
// floor, softer at its edges than through its middle.
function beamMaterial() {
  const color = uniform(new THREE.Color(1, 1, 1));
  const strength = uniform(0.3);
  const material = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  const edge = pow(abs(dot(normalView, positionView.negate().normalize())), 1.6);
  const fall = pow(uv().y, 1.5);
  // The whole fragment: no lighting, no tone mapping, and alpha 0 so it only adds.
  material.fragmentNode = vec4(color.mul(strength).mul(edge).mul(fall), 0);
  material.userData = { color, strength };
  return addOnly(material, false);
}

// Fits a loaded model to `height`, with its feet on y = 0 and centred on its own x and z.
function fitModel(root, height) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root, true);
  const size = box.getSize(new THREE.Vector3());
  if (!(size.y > 0)) throw new Error("a model has no height to fit");
  root.scale.multiplyScalar(height / size.y);
  root.updateMatrixWorld(true);
  const fitted = new THREE.Box3().setFromObject(root, true);
  const c = fitted.getCenter(new THREE.Vector3());
  root.position.set(root.position.x - c.x, root.position.y - fitted.min.y, root.position.z - c.z);
  root.updateMatrixWorld(true);
  return fitted.getSize(new THREE.Vector3());
}

// The height of a stage's deck under its centre: a ray straight down from half the
// stage's height (under the roof, over the floor) to the first surface it meets.
function deckHeight(stageGroup, height) {
  stageGroup.updateMatrixWorld(true);
  const from = new THREE.Vector3(0, height * 0.5, 0).applyMatrix4(stageGroup.matrixWorld);
  const hit = new THREE.Raycaster(from, new THREE.Vector3(0, -1, 0), 0, height).intersectObject(stageGroup, true)[0];
  if (!hit) throw new Error("the stage has no deck under its centre");
  return hit.point.y;
}

// `forceWebGL` keeps the band on WebGL 2 when the highway was asked to be (?backend=gl).
async function startRenderer(canvas, forceWebGL) {
  const make = (gl) => new THREE.WebGPURenderer({ canvas, alpha: true, antialias: true, forceWebGL: gl, powerPreference: "high-performance" });
  let renderer = make(forceWebGL);
  try {
    await renderer.init();
  } catch (e) {
    if (forceWebGL) throw e;
    renderer.dispose();
    renderer = make(true);
    await renderer.init();
  }
  return renderer;
}

// A stable pseudo-random number, so the crowd stands in the same place every run.
function rand(n) {
  const x = Math.sin(n * 91.7 + 17.3) * 43758.5453;
  return x - Math.floor(x);
}

export const CROWD = { perSide: 12, xFrom: 7.5, xTo: 17, zFrom: -16.5, zTo: -10.5, height: 2.1 };
// The crowd are the band's own two casual characters, frozen at different moments and drawn many times: the singer's
// dancing, and the guitarist without the guitar, which reads as air guitar.
export const CROWD_POSES = [["singer", 0.6], ["guitar", 0.9], ["singer", 4.2], ["guitar", 2.7], ["singer", 9.1], ["guitar", 4.4]];
const CROWD_TINTS = [0x8f93b8, 0x9a7f8c, 0x6f86a8, 0xa89a80, 0x7a9a8c, 0x8a7aa8];

// One posed, unskinned copy of a character: feet on y = 0, `CROWD.height` tall, facing +z.
function posed(gltf, seconds, tint) {
  const clip = gltf.animations[0];
  const mixer = new THREE.AnimationMixer(gltf.scene);
  mixer.clipAction(clip).play();
  mixer.setTime(seconds % clip.duration);
  gltf.scene.updateMatrixWorld(true);
  let source = null;
  gltf.scene.traverse((o) => { if (!source && o.isSkinnedMesh) source = o; });
  if (!source) throw new Error("a crowd model has no skinned mesh");
  source.skeleton.update();
  const from = source.geometry.getAttribute("position");
  const to = new Float32Array(from.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < from.count; i++) {
    v.fromBufferAttribute(from, i);
    source.applyBoneTransform(i, v);
    v.applyMatrix4(source.matrixWorld).toArray(to, i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(to, 3));
  geometry.setAttribute("uv", source.geometry.getAttribute("uv"));
  geometry.setIndex(source.geometry.getIndex());
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const k = CROWD.height / (box.max.y - box.min.y);
  geometry.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2).scale(k, k, k);
  geometry.computeVertexNormals();
  // the house lights are down: the crowd is darker than the band
  const material = new THREE.MeshStandardMaterial({ map: source.material.map, color: tint, roughness: 0.8, metalness: 0 });
  return { geometry, material };
}

function buildCrowd(scene, models) {
  const n = CROWD.perSide * 2;
  const people = [];
  for (let i = 0; i < n; i++) {
    const side = i < CROWD.perSide ? -1 : 1;
    // rows of six, so nobody stands inside anybody
    const col = (i % CROWD.perSide) % 6;
    const row = Math.floor((i % CROWD.perSide) / 6);
    const x = side * (CROWD.xFrom + ((col + rand(i) * 0.6) / 6) * (CROWD.xTo - CROWD.xFrom));
    const z = CROWD.zTo - (row / 3) * (CROWD.zTo - CROWD.zFrom) - rand(i + 500) * 0.8;
    people.push({ x, z, scale: 0.85 + rand(i + 900) * 0.25, turn: -side * 0.35 + (rand(i + 1300) - 0.5) * 0.6,
      phase: rand(i + 1700) * 0.25, model: i % models.length });
  }
  const meshes = models.map((m, k) => {
    const mesh = new THREE.InstancedMesh(m.geometry, m.material, people.filter((p) => p.model === k).length);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  });
  const mat = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3();
  const at = new THREE.Vector3();
  return {
    people,
    meshes,
    update(now, bpm, hype) {
      const beat = 60 / bpm;
      const next = meshes.map(() => 0);
      for (const p of people) {
        const phase = ((now / beat + p.phase) % 1 + 1) % 1;
        const jump = Math.pow(Math.sin(phase * Math.PI), 2) * (0.04 + 0.32 * hype) * p.scale;
        mat.compose(at.set(p.x, jump, p.z), q.setFromAxisAngle(up, p.turn), one.setScalar(p.scale));
        meshes[p.model].setMatrixAt(next[p.model]++, mat);
      }
      for (const m of meshes) m.instanceMatrix.needsUpdate = true;
    },
  };
}

export async function createStage(canvas, { bpm, forceWebGL = false }) {
  const renderer = await startRenderer(canvas, forceWebGL);
  const backendName = renderer.backend && renderer.backend.isWebGPUBackend ? "WebGPU" : "WebGL 2";
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 260);
  scene.add(new THREE.HemisphereLight(0x5b6cff, 0x0a0614, 0.55));
  const rim = new THREE.DirectionalLight(0xff4fd8, 1.6);
  rim.position.set(0, 6, -30);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0x6ad7ff, 0.6);
  fill.position.set(0, 4, 12);
  scene.add(fill);

  const loader = new GLTFLoader();
  const load = (file) => new Promise((resolve, reject) => {
    loader.load(new URL(`../${file}`, import.meta.url).href, resolve, undefined,
      (e) => reject(new Error(`${file} did not load: ${e && e.message ? e.message : e}`)));
  });

  // The two side stages: one model, placed twice.
  const stageGltf = await load(STAGE.file);
  const stages = {};
  for (const [side, spec] of Object.entries(STAGES)) {
    const model = side === "left" ? stageGltf.scene : stageGltf.scene.clone(true);
    model.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = false; } });
    const group = new THREE.Group();
    group.add(model);
    fitModel(model, STAGE.height);
    group.position.set(...spec.at);
    group.rotation.y = spec.face;
    scene.add(group);
    stages[side] = { group, deck: deckHeight(group, STAGE.height) };
  }

  const glow = glowTexture();
  const members = {};
  for (const part of PARTS) {
    const spec = CHARACTERS[part];
    const gltf = await load(spec.file);
    const clip = gltf.animations[0];
    if (!clip) throw new Error(`${spec.file} has no animation in it`);
    const model = gltf.scene;
    model.traverse((o) => {
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; }
    });
    const mixer = new THREE.AnimationMixer(model);
    const action = mixer.clipAction(clip);
    action.play();
    mixer.update(0);
    const holder = new THREE.Group();
    holder.add(model);
    const size = fitModel(model, spec.height);

    // Where they stand, in the world: on the ground, or on their stage's deck.
    let feet;
    if (spec.stage) {
      const st = stages[spec.stage];
      feet = new THREE.Vector3(spec.at[0], st.deck + spec.at[1], spec.at[2]).applyMatrix4(
        new THREE.Matrix4().makeRotationY(st.group.rotation.y)).add(new THREE.Vector3(st.group.position.x, 0, st.group.position.z));
      holder.rotation.y = st.group.rotation.y + spec.face;
    } else {
      feet = new THREE.Vector3(...spec.at);
      holder.rotation.y = spec.face;
    }
    holder.position.copy(feet);
    scene.add(holder);

    // The pool of light on the floor, in the part's colour.
    const span = Math.max(size.x, size.z) * 1.6 + 1.4;
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(span, span),
      addOnly(new THREE.MeshBasicMaterial({ map: glow }), true));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(feet.x, feet.y + 0.03, feet.z);
    scene.add(pool);

    // The spot over them, and its visible beam.
    const spot = new THREE.SpotLight(0xffffff, 0, 30, 0.42, 0.55, 1.2);
    spot.position.set(feet.x * 0.92, feet.y + SPOT_HEIGHT, feet.z + 1.2);
    spot.target.position.copy(feet);
    spot.castShadow = true;
    spot.shadow.mapSize.set(1024, 1024);
    spot.shadow.bias = -0.0004;
    scene.add(spot, spot.target);
    const reach = spot.position.distanceTo(feet) + 0.2;
    const beamGeo = new THREE.CylinderGeometry(0.06, Math.tan(0.42) * reach, reach, 40, 1, true);
    beamGeo.translate(0, -reach / 2, 0);
    const beam = new THREE.Mesh(beamGeo, beamMaterial());
    beam.position.copy(spot.position);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), feet.clone().sub(spot.position).normalize());
    scene.add(beam);

    if (spec.hidden) for (const o of [holder, pool, spot, beam]) o.visible = false;
    members[part] = { part, spec, holder, model, mixer, action, clip, spot, beam, pool, height: spec.height, seat: null,
      base: { holder: holder.position.clone(), pool: pool.position.clone(), spot: spot.position.clone(), target: spot.target.position.clone(), beam: beam.position.clone() } };
  }

  const bass = createHeldCopy(members.guitar, members.bass);
  scene.add(bass.mesh);

  // The second singer: the same model again, with its own skeleton, seen only for Duet Night.
  const second = await load(CHARACTERS.singer.file);
  second.scene.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true; o.frustumCulled = false;
      o.material = o.material.clone();
      o.material.color = new THREE.Color(0x9fc4ff);
    }
  });
  const partner = { model: second.scene, mixer: new THREE.AnimationMixer(second.scene), holder: new THREE.Group(), clip: second.animations[0] };
  partner.action = partner.mixer.clipAction(partner.clip);
  partner.action.play();
  partner.mixer.update(0);
  partner.holder.add(partner.model);
  fitModel(partner.model, CHARACTERS.singer.height);
  partner.holder.position.set(...DUET[1].at);
  partner.holder.rotation.y = DUET[1].face;
  partner.holder.visible = false;
  scene.add(partner.holder);
  let duet = false;
  // a front light for each singer, in their part's colour, lit only for Duet Night
  const fronts = [0xff4fa3, 0x3fc8ff].map((color, i) => {
    const light = new THREE.SpotLight(color, 0, 20, 0.6, 0.6, 1.2);
    light.position.set(DUET[i].at[0] * 0.8, 5, DUET[i].at[2] + 4);
    light.target.position.set(DUET[i].at[0], 1.2, DUET[i].at[2]);
    const white = new THREE.SpotLight(0xffffff, 0, 20, 0.5, 0.6, 1.2);
    white.position.set(DUET[i].at[0] * 0.5, 3.5, DUET[i].at[2] + 4.5);
    white.target = light.target;
    scene.add(light, white, light.target);
    return [light, white];
  });

  // The crowd in front of the two side stages, well clear of the road and the singer, bouncing on the beat. They
  // jump higher as the band's combo climbs.
  const dancers = { singer: await load(CHARACTERS.singer.file), guitar: await load(CHARACTERS.guitar.file) };
  const crowd = buildCrowd(scene, CROWD_POSES.map(([who, seconds], i) => posed(dancers[who], seconds, CROWD_TINTS[i])));
  const RIDERS = ["guitar", "bass"];
  let roadMode = false;

  // Bloom: the stage lights and the band's neon bleed light into the air around them.
  // Only the colour is bloomed; alpha stays the models' own, so the glow is ADDED over
  // the highway (lights write no alpha, rule two above) and never paints over it.
  let post = null;
  try {
    post = new THREE.PostProcessing(renderer);
    const scenePass = pass(scene, camera);
    const color = scenePass.getTextureNode("output");
    const glow = bloom(color, 0.45, 0.35, 0.5);
    post.outputNode = vec4(color.rgb.add(glow.rgb), color.a);
  } catch (e) {
    console.warn("band bloom is off:", e);
    post = null;
  }

  const state = { cast: null, unplaced: [], bpm, drawnAt: null };
  let menu = null, menuClock = performance.now();

  function place(w, h, cam) {
    renderer.setPixelRatio(1);
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = (cam.fov * 180) / Math.PI;
    camera.near = cam.near;
    camera.far = cam.far;
    camera.position.set(...cam.eye);
    camera.up.set(...cam.up);
    camera.lookAt(...cam.target);
    camera.updateProjectionMatrix();
  }

  return {
    members,
    // Puts the playing seats onto the characters. `seats` is the game's active seat list.
    cast(seats) {
      const { cast, unplaced } = castBand(seats);
      state.cast = cast;
      state.unplaced = unplaced;
      for (const part of PARTS) members[part].seat = cast[part];
      return { cast, unplaced };
    },
    // A live song's tempo is read as it plays; the band follows it.
    setTempo(bpm) {
      if (!(bpm > 0)) throw new Error(`bpm must be above 0, got ${bpm}`);
      state.bpm = bpm;
    },
    // One frame. `now` is song time, `play` the scoring state (or null on the join
    // screen), `cam` the highway camera for this frame, w and h the canvas size.
    // Song Road: only the two players beside the road ride along; the stages, the crowd
    // and the rest of the band stand aside. `bend` (roadmap.js) moves the riders with
    // the road under them.
    // Duet Night: the singer and a partner come to the front; the players stand aside.
    setDuet(on) {
      duet = on;
      partner.holder.visible = on;
      for (const [light, white] of fronts) {
        light.intensity = on ? 55 : 0;
        white.intensity = on ? 18 : 0;
      }
      const one = members.singer;
      one.holder.position.copy(on ? new THREE.Vector3(...DUET[0].at) : one.base.holder);
      one.holder.rotation.y = on ? DUET[0].face : one.spec.face;
      one.pool.position.copy(on ? one.holder.position.clone().setY(0.03) : one.base.pool);
      one.spot.target.position.copy(on ? one.holder.position : one.base.target);
      one.beam.visible = !on;
      for (const part of RIDERS) {
        const m = members[part];
        for (const o of [m.holder, m.pool, m.beam]) o.visible = !on;
      }
      bass.mesh.visible = !on;
    },
    setRoad(on) {
      roadMode = on;
      for (const st of Object.values(stages)) st.group.visible = !on;
      for (const mesh of crowd.meshes) mesh.visible = !on;
      for (const part of PARTS) {
        const m = members[part], keep = !on || RIDERS.includes(part);
        for (const o of [m.holder, m.pool, m.spot, m.beam]) o.visible = keep && !m.spec.hidden;
      }
    },
    draw(now, play, cam, w, h, bend = null) {
      place(w, h, cam);
      for (const part of RIDERS) {
        const m = members[part], b = m.base;
        const [dx, dy] = bend && roadMode ? bend(b.holder.z) : [0, 0];
        m.holder.position.set(b.holder.x + dx, b.holder.y + dy, b.holder.z);
        m.pool.position.set(b.pool.x + dx, b.pool.y + dy, b.pool.z);
        m.spot.position.set(b.spot.x + dx, b.spot.y + dy, b.spot.z);
        m.spot.target.position.set(b.target.x + dx, b.target.y + dy, b.target.z);
        m.beam.position.set(b.beam.x + dx, b.beam.y + dy, b.beam.z);
      }
      state.drawnAt = now;
      const pulse = beatPulse(now, state.bpm);
      for (const part of PARTS) {
        const m = members[part];
        const clock = loopClock(now, state.bpm, m.clip.duration);
        m.action.time = clock.time;
        m.mixer.update(0);
        const seat = m.seat && play ? play.seats.get(m.seat.id) : null;
        const light = lightFor(seat, now);
        const [r, g, b] = lightColor(part, light);
        const level = Math.max(0, light.energy * (0.72 + 0.28 * pulse) + 0.9 * light.hit - 0.5 * light.miss);
        m.spot.color.setRGB(r, g, b);
        m.spot.intensity = level * 260;
        m.beam.material.userData.color.value.setRGB(r, g, b);
        m.beam.material.userData.strength.value = level * 0.32;
        m.pool.material.color.setRGB(r * level, g * level, b * level);
      }
      bass.update();
      if (duet) {
        partner.action.time = loopClock(now + 1.7, state.bpm, partner.clip.duration).time;
        partner.mixer.update(0);
      }
      let hype = 0;
      if (play) for (const seat of play.seats.values()) hype = Math.max(hype, Math.min(1, seat.combo / 40), seat.starUntil > now ? 1 : 0);
      crowd.update(now, state.bpm, hype);
      if (menu) {
        const ms = performance.now();
        menu.update(ms / 1000, Math.min(0.1, (ms - menuClock) / 1000));
        menuClock = ms;
      }
      if (post) post.render(); else renderer.render(scene, camera);
    },
    // The menu's ring of panels, in this scene (js/menu3d.js).
    addMenu(items) { menu = createMenu3d(scene, items); return menu; },
    get camera() { return camera; },
    get bass() { return bass; },
    // What the last frame drew, for the browser test: draw calls and triangles from
    // three.js itself, and each character's clip time, light and seat.
    stats() {
      const out = { backend: backendName, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, drawnAt: state.drawnAt, parts: {} };
      for (const part of PARTS) {
        const m = members[part];
        out.parts[part] = { time: m.action.time, clip: m.clip.duration, light: m.spot.intensity, seat: m.seat ? m.seat.id : null };
      }
      return out;
    },
    // How much of each world-space area this canvas covers, for the browser test: draws
    // a frame, reads its alpha back, and for each named polygon (corners in highway
    // units) returns the share of its on-screen pixels the band paints over (alpha > 0.05).
    // Lights write no alpha, so only characters and stages can count here.
    // Read through a 2D canvas in the same task as the draw, which works for WebGPU and
    // WebGL alike; its rows run top-down.
    coverage(now, play, cam, w, h, polygons) {
      this.draw(now, play, cam, w, h);
      const copy = document.createElement("canvas");
      copy.width = w; copy.height = h;
      const g = copy.getContext("2d", { willReadFrequently: true });
      g.drawImage(canvas, 0, 0);
      const px = g.getImageData(0, 0, w, h).data;
      const out = {};
      for (const [name, corners] of Object.entries(polygons)) {
        const pts = corners.map((c) => {
          const v = new THREE.Vector3(...c).project(camera);
          return [(v.x * 0.5 + 0.5) * w, (-v.y * 0.5 + 0.5) * h];   // top-down, as getImageData is
        });
        let inside = 0, covered = 0;
        const ys = pts.map((p) => p[1]), xs = pts.map((p) => p[0]);
        for (let y = Math.max(0, Math.floor(Math.min(...ys))); y < Math.min(h, Math.ceil(Math.max(...ys))); y++) {
          for (let x = Math.max(0, Math.floor(Math.min(...xs))); x < Math.min(w, Math.ceil(Math.max(...xs))); x++) {
            let inPoly = false;
            for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
              const [xi, yi] = pts[i], [xj, yj] = pts[j];
              if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inPoly = !inPoly;
            }
            if (!inPoly) continue;
            inside++;
            if (px[(y * w + x) * 4 + 3] > 13) covered++;
          }
        }
        out[name] = { pixels: inside, covered, share: inside ? covered / inside : 0 };
      }
      return out;
    },
    // Where a character's head is on screen, in CSS pixels, for its name tag.
    headOnScreen(part, cssW, cssH) {
      const m = members[part];
      if (!m.holder.visible) return null;
      const p = new THREE.Vector3(0, m.height + 0.25, 0).applyMatrix4(m.holder.matrixWorld);
      p.project(camera);
      if (p.z > 1) return null;
      return { x: (p.x * 0.5 + 0.5) * cssW, y: (-p.y * 0.5 + 0.5) * cssH };
    },
    state,
    backendName,
  };
}
