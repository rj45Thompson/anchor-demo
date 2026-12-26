// The stage: everything behind the singer's pitch band, drawn with three.js on a canvas laid under the flat one.
// The venue (venue.js), the band, the drummer at the kit (drummer.js) and the note highway (track3d.js), all seen
// by the highway's own camera (scene.js camera()), so touch points and score words land where things are drawn.
// Nothing here decides anything; band.js, drumplan.js and scoring.js do, and this only draws it.
// three's WebGPU build: WebGPU where the browser has it, its own WebGL 2 backend where it does not.
import * as THREE from "three/webgpu";
import { pass, vec4 } from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { PARTS, beatPulse, castBand, lightColor, lightFor, loopClock } from "./band.js";
import { createHeldCopy, holdInstrument } from "./instrument.js";
import { createDrummer } from "./drummer.js";
import { createMountains, createTrack } from "./track3d.js";
import { BACK_RISER, CORRIDOR, DECK, KIT, buildVenue } from "./venue.js";
import { SING_PANEL, VOCAL_PANEL } from "./scene.js";
import { createShow } from "./show.js";
import { createPuppet } from "./puppet.js";
import { createKeyist } from "./keyist.js";

// Where each character stands, in highway units (a lane is 0.95 wide, the fretboard runs from x = -2.4 to 2.4, the
// hit line is z = 0 and the chart comes in from -z). `face` turns the character toward the road, in radians about y;
// `height` is how tall the whole model (instrument included) is scaled to. `high` is its place on the back riser,
// where the band goes on a phone held upright. Every model file and its author is listed in models/credits.json.
export const CHARACTERS = {
  guitar: { file: "models/band_guitar.glb", body: "models/player_guitar.glb", at: [4.5, 0, -2.8], face: -0.5, height: 2.6, high: [4.1, -0.25] },
  bass: { file: "models/band_bass.glb", body: "models/player_bass.glb", at: [-4.5, 0, -2.8], face: 0.5, height: 2.4, high: [-4.1, 0.25] },
  singer: { file: "models/band_singer.glb", at: [-3.9, 0, -8], face: 0.55, height: 2.4, high: [-2.3, 0.15] },
  // the drummer sits at the kit: placed from the kit, so the two always agree
  drums: { file: "models/band_drums.glb", body: "models/player_drums.glb", at: null, face: 0, height: 2.15, high: [0, 0] },
  keys: { file: "models/band_keys.glb", keyist: "models/player_keys.glb", at: [-9.4, 0, -8.6], face: 0.55, height: 2.3, high: [2.3, -0.1] },
};
// Where the drummer's stool is, in the kit's own units.
const SEAT = [0.0, 0, 0.32];   // closer to the kit than the stool: the far drums were out of the arms' reach
// Where the two singers stand for Duet Night, facing out.
export const DUET = [{ at: [-4.1, 0, -1], face: 0.45 }, { at: [4.1, 0, -1], face: -0.45 }];
// The camera shape below which the side decks are off the screen.
export const PORTRAIT_ASPECT = 1;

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

// `forceWebGL` keeps the band on WebGL 2 when the highway was asked to be (?backend=gl).
export async function startRenderer(canvas, forceWebGL) {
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

export async function createStage(canvas, { bpm, forceWebGL = false, keep = false, startQuality = 0 }) {
  let envTexture = null;
  const renderer = await startRenderer(canvas, forceWebGL);
  const backendName = renderer.backend && renderer.backend.isWebGPUBackend ? "WebGPU" : "WebGL 2";
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070a1c);
  scene.fog = new THREE.Fog(0x070a1c, 34, 95);
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.45;
  } catch (e) {
    console.warn("no reflections:", e);
  }
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 260);
  scene.add(new THREE.HemisphereLight(0x8d9bff, 0x1a1020, 0.9));
  const key = new THREE.DirectionalLight(0xfff0dd, 1.7);
  key.position.set(4, 14, 9);
  key.target.position.set(0, 0, -8);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 50 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  const rim = new THREE.DirectionalLight(0xff4fd8, 0.6);
  rim.position.set(-6, 8, -30);
  const fill = new THREE.DirectionalLight(0x6ad7ff, 0.6);
  fill.position.set(8, 4, -6);
  scene.add(key, key.target, rim, fill);

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const load = (file) => new Promise((resolve, reject) => {
    loader.load(new URL(`../${file}`, import.meta.url).href, resolve, undefined,
      (e) => reject(new Error(`${file} did not load: ${e && e.message ? e.message : e}`)));
  });

  const venue = await buildVenue(load);
  scene.add(venue.root);
  const track = createTrack();
  scene.add(track.group);
  // the fret catchers are a model; if it cannot load, the built ones stay and the reason is in the console
  try { track.useCatcher((await load("models/fret_catcher.glb")).scene); } catch (e) { console.error("fret catchers:", e); }
  const show = createShow();
  scene.add(show.sky, show.fx);
  let sound = null;
  const mountains = createMountains();
  mountains.group.visible = false;
  scene.add(mountains.group);
  // behind the singer's pitch band, so its notes read against the stage
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x05060f, transparent: true, opacity: 0.72, depthWrite: false, fog: false }));
  shade.visible = false;
  scene.add(shade);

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
    // the pose the file was rigged in, before the animation moves anything: a puppet body is measured against it
    const bones = [];
    model.traverse((o) => { if (o.isBone) bones.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]); });
    const mixer = new THREE.AnimationMixer(model);
    const action = mixer.clipAction(clip);
    action.play();
    mixer.update(0);
    const holder = new THREE.Group();
    holder.add(model);
    fitModel(model, spec.height);
    // a member with a `body` is played by that model, moved by this one's animation and keeping its instrument
    let puppet = null;
    if (spec.body) {
      const posed = bones.map(([o]) => [o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]);
      const set = (list) => { for (const [o, p, q, s] of list) { o.position.copy(p); o.quaternion.copy(q); o.scale.copy(s); } holder.updateMatrixWorld(true); };
      try {
        const body = (await load(spec.body)).scene;
        set(bones);
        puppet = createPuppet(model, body);
        model.traverse((o) => { if (o.isSkinnedMesh) o.visible = false; });
      } catch (e) {
        console.error(`${part} player:`, e);
      }
      set(posed);
      if (puppet) puppet.update();
    }
    let keyist = null;
    if (spec.keyist) {
      try { keyist = createKeyist(model, (await load(spec.keyist)).scene, spec.height); keyist.update(0, 120); }
      catch (e) { console.error(`${part} player:`, e); }
    }
    scene.add(holder);
    // the colour that answers the player behind the character
    const spot = new THREE.SpotLight(0xffffff, 0, 16, 0.4, 0.7, 1.1);
    scene.add(spot, spot.target);
    members[part] = { part, spec, holder, model, mixer, action, clip, spot, puppet, keyist, height: spec.height, seat: null, home: new THREE.Vector3() };
  }

  // the drummer on the stool behind the kit, both in the kit's frame
  venue.root.updateMatrixWorld(true);
  const seat = venue.kitUnits.localToWorld(new THREE.Vector3(...SEAT));
  const drums = members.drums;
  const faceDrums = KIT.face;
  function seatDrummer() {
    venue.kit.updateWorldMatrix(true, true);
    venue.kitUnits.localToWorld(seat.set(...SEAT));
    drums.holder.position.set(seat.x, venue.kit.position.y, seat.z);
    drums.holder.rotation.y = faceDrums;
    // the stool under the hips
    drums.holder.updateMatrixWorld(true);
    let hips = null;
    drums.model.traverse((o) => { if (!hips && /^(mixamorig:?)?Hips(_\d+)?$/.test(o.name)) hips = o; });
    const h = hips.getWorldPosition(new THREE.Vector3());
    const local = venue.kit.worldToLocal(h.clone());
    venue.stool.position.set(local.x, local.y - 0.22, local.z);
    venue.post.scale.y = Math.max(0.1, venue.stool.position.y);
    venue.post.position.set(local.x, venue.stool.position.y / 2, local.z);
  }
  const drummer = createDrummer(drums.puppet ? { model: drums.puppet.root, holder: drums.holder } : drums, venue.kitUnits);
  scene.add(...drummer.meshes);

  const bass = createHeldCopy(members.guitar, members.bass);
  scene.add(bass.mesh);
  // both hands of the visible guitar and bass players are placed on their instruments, fingers closed round them
  const bassBody = members.bass.puppet ? members.bass.puppet.root : members.bass.model, guitarBody = members.guitar.puppet ? members.guitar.puppet.root : members.guitar.model;
  const guitarHands = holdInstrument(guitarBody, () => members.guitar.holder.visible && bass.donorGrip());
  const bassHands = holdInstrument(bassBody, () => bass.copyGrip());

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
  // a front light for each singer, in their part's colour, lit only for Duet Night
  const fronts = [0xff4fa3, 0x3fc8ff].map((color, i) => {
    const light = new THREE.SpotLight(color, 0, 20, 0.6, 0.6, 1.2);
    light.position.set(DUET[i].at[0] * 0.8, 5, DUET[i].at[2] + 4);
    light.target.position.set(DUET[i].at[0], 1.2, DUET[i].at[2]);
    scene.add(light, light.target);
    return light;
  });

  const RIDERS = ["guitar", "bass"];
  let duet = false, roadMode = false, portrait = false;

  // Who stands where, and who is seen, for the screen's shape and the mode.
  function arrange() {
    venue.high.visible = portrait && !roadMode && !duet;
    venue.wide.visible = !roadMode;
    venue.kit.visible = !roadMode;
    venue.kit.position.set(...(portrait ? [0, BACK_RISER.y, BACK_RISER.z] : KIT.at));
    venue.riser.visible = !portrait;
    venue.kit.rotation.y = Math.PI + (portrait ? 0 : KIT.face);
    venue.ground.visible = !roadMode;
    for (const part of PARTS) {
      const m = members[part], spec = m.spec;
      if (part !== "drums") {
        const one = duet && part === "singer";
        if (one) { m.home.set(...DUET[0].at); m.holder.rotation.y = DUET[0].face; }
        else if (portrait && !roadMode) { m.home.set(spec.high[0], BACK_RISER.y, BACK_RISER.z + 0.6); m.holder.rotation.y = spec.high[1]; }
        else { m.home.set(...spec.at); m.holder.rotation.y = spec.face; }
        m.holder.position.copy(m.home);
      }
      const seen = roadMode ? RIDERS.includes(part) : !(duet && (RIDERS.includes(part) || part === "keys"));
      m.holder.visible = seen;
      m.spotOn = seen && state.quality < 3; // the light stays in the scene (intensity 0) so the lit shaders keep one variant
    }
    seatDrummer();
    if (portrait && !roadMode) { drums.holder.rotation.y = 0; }
    for (const stick of drummer.meshes) stick.visible = drums.holder.visible;
    bass.mesh.visible = members.bass.holder.visible;
    partner.holder.visible = duet;
    drummer.state.footBase = null;
  }
  // Bloom: lamps, the screen, lit gems and sparks bleed light into the air around them.
  let post = null, postFull = null;
  try {
    post = new THREE.PostProcessing(renderer);
    const color = pass(scene, camera).getTextureNode("output");
    const glow = bloom(color, 0.28, 0.3, 0.85);
    post.outputNode = vec4(color.rgb.add(glow.rgb), 1);
    postFull = post;
  } catch (e) {
    console.warn("bloom is off:", e);
    post = null;
  }

  const state = { cast: null, unplaced: [], bpm, drawnAt: null, quality: 0, tooSlow: false, split: 0, halves: [] };

  // A slow machine sheds the costly things a step at a time until the song runs smoothly, and takes them back when it runs smoothly again (presses are judged when
  // the page gets to them, so frame rate is timing). 0: everything. 1: no reflections, crowd, lasers or smoke. 2: also no bloom or shadows. 3: also plain lights
  // and 0.7 of the pixels (never lower). The wooden highway and the round gems are in every level. Frames count only after 5 s of play (loading, shader builds and the
  // first beats say nothing about the machine); a step up needs three smooth windows in a row, and one that fails right after a climb is not tried again.
  const FORCED = (() => { try { const q = new URLSearchParams(location.search).get("quality"); return q === null ? null : Math.max(0, Math.min(3, Number(q) || 0)); } catch { return null; } })();
  let lastDraw = 0, spent = 0, frames = 0, warm = 0, wasPlaying = false, playStart = 0, smooth = 0, climbedAt = 0, floorLevel = 0;
  function pace(playing) {
    const now = performance.now(), gap = now - lastDraw;
    lastDraw = now;
    if (FORCED !== null) return;
    if (playing && !wasPlaying) playStart = now;
    wasPlaying = playing;
    if (gap > 1000) return;   // a pause, a hidden tab or a load says nothing about the machine
    if (++warm <= 30) return; // nor do the first frames of a look, while its shaders are built
    if (playing && now - playStart < 5000) return;   // nor the first 5 s of a song
    spent += gap;
    frames++;
    if (frames < 60) return;
    const each = spent / frames;
    spent = frames = 0;
    const bad = each > (playing ? 60 : 30);
    if (bad && state.quality < 3) { smooth = 0; if (climbedAt && now - climbedAt < 20000) floorLevel = state.quality + 1; shed(state.quality + 1); }
    else if (!bad && each < (playing ? 24 : 18) && state.quality > floorLevel) { if (++smooth >= 3) { smooth = 0; climbedAt = now; shed(state.quality - 1); } }
    else smooth = 0;
  }
  // Sets the level (up or down): every effect is derived from it, so it can come back.
  function shed(level) {
    state.quality = level;
    warm = 0;
    post = level < 2 ? postFull : null;
    key.castShadow = level < 2;
    venue.setCrowd(level < 1);
    scene.environment = level < 1 ? envTexture : null;
    for (const part of PARTS) if (level >= 3) members[part].spotOn = false;
  }
  { const start = FORCED !== null ? FORCED : startQuality; if (start > 0) shed(Math.min(3, start)); }   // a slow phone starts low; ?quality=N forces a level (proof stills)
  const projected = new THREE.Vector3(), pa = new THREE.Vector3(), pb = new THREE.Vector3();
  arrange();

  function aim(cam, aspect) {
    camera.aspect = aspect;
    camera.fov = (cam.fov * 180) / Math.PI;
    camera.near = cam.near;
    camera.far = cam.far;
    camera.position.set(...cam.eye);
    camera.up.set(...cam.up);
    camera.lookAt(...cam.target);
    camera.updateProjectionMatrix();
  }
  // `views` is how many highways share the screen side by side (2 for a two-player split screen): each is
  // views times narrower, so the band takes the shape a narrow screen gets.
  function place(w, h, cam, views = 1) {
    renderer.setPixelRatio(1);
    const k = [1, 1, 1, 0.7][state.quality];   // never under 0.7 of the screen's own pixels
    const bw = Math.round(w * k), bh = Math.round(h * k);
    if (canvas.width !== bw || canvas.height !== bh) renderer.setSize(bw, bh, false);
    aim(cam, w / views / h);
    const narrow = w / views / h < PORTRAIT_ASPECT;
    if (narrow !== portrait) { portrait = narrow; arrange(); }
    return { bw, bh };
  }

  // build the shaders before the first frame, so the page does not freeze on it
  // Everything the show can reveal later (kit, road, partner, sky fx, mountains) is switched on for the compile and put
  // back, so no shader is built in the middle of a song.
  try {
    venue.update(0, bpm, 0);
    const was = [];
    scene.traverse((o) => { was.push([o, o.visible]); o.visible = true; });
    try {
      await renderer.compileAsync(scene, camera);
      // one whole frame, bloom and post included, so their pipelines and targets exist before the first shown frame
      if (post) await (post.renderAsync ? post.renderAsync() : post.render()); else await renderer.renderAsync(scene, camera);
    } finally { for (const [o, v] of was) o.visible = v; }
  } catch (e) { console.warn("shaders compile on first use:", e); }

  const api = {
    members,
    hands: { guitar: guitarHands, bass: bassHands },
    venue,
    track,
    drummer,
    // What the playing song sounds like right now: a function returning { bass, high } (0..1), or null.
    setSound(read) { sound = read; },
    get show() { return show.stats(); },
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
    // The song's written drum hits, or null for a plain beat.
    setDrums(events) { drummer.setHits(events); },
    // Duet Night: the singer and a partner come to the front; the players beside the road stand aside.
    setDuet(on) {
      duet = on;
      for (const light of fronts) light.intensity = on ? 40 : 0;
      arrange();
    },
    // Song Road: the two players beside the road ride along between the hills; the rest of the band stays behind.
    setRoad(on) {
      roadMode = on;
      mountains.group.visible = on;
      arrange();
    },
    // One frame. `now` is song time, `play` the scoring state (or null between songs), `cam` the highway camera,
    // w and h the canvas size, `bend` Song Road's hills, `road` what comes down the fretboard (track3d.update) and
    // `sing` whether there is a pitch band to back.
    // `split` (two players, each on their own highway): [{ cam, road }, { cam, road }], left half then right half.
    // Each half is the whole stage seen by that player's camera, with that player's gems, held lanes and sparks on
    // the road. Bloom is left out of a split frame: it would run once per half.
    draw(now, play, cam, w, h, bend = null, road = null, sing = null, split = null) {
      pace(!!play);
      const { bw, bh } = place(w, h, split ? split[0].cam : cam, split ? split.length : 1);
      for (const part of RIDERS) {
        const m = members[part];
        const [dx, dy] = bend && roadMode ? bend(m.home.z) : [0, 0];
        m.holder.position.set(m.home.x + dx, m.home.y + dy, m.home.z);
      }
      state.drawnAt = now;
      const pulse = beatPulse(now, state.bpm);
      // Hands cost frame time: a character that is not the player's own, or is under 60 px tall, or is in a narrow split-screen half, is posed every
      // second frame (the pose simply stays), so the band's arms are solved at half rate where nobody looks closely.
      state.frame = (state.frame || 0) + 1;
      camera.updateMatrixWorld();
      const narrow = split && w / split.length < 560;
      const skipped = {};
      PARTS.forEach((part, idx) => {
        const m = members[part];
        let slow = !(m.seat && play) || narrow;
        if (!slow) {
          const hp = m.holder.position;
          pa.set(hp.x, hp.y + m.height, hp.z).project(camera); pb.set(hp.x, hp.y, hp.z).project(camera);
          slow = Math.abs(pa.y - pb.y) * 0.5 * h < 60;
        }
        skipped[part] = slow && ((state.frame + idx) & 1) === 1;
      });
      for (const part of PARTS) {
        const m = members[part];
        if (!skipped[part]) {
          const clock = loopClock(now, state.bpm, m.clip.duration);
          m.action.time = clock.time;
          m.mixer.update(0);
          if (m.puppet && m.holder.visible) m.puppet.update();
          if (m.keyist && m.holder.visible) m.keyist.update(now, state.bpm);
          if (part === "guitar" && m.holder.visible) guitarHands.update();
        }
        const player = m.seat && play ? play.seats.get(m.seat.id) : null;
        const light = lightFor(player, now);
        const [r, g, b] = lightColor(part, light);
        const level = Math.max(0, light.energy * (0.72 + 0.28 * pulse) + 0.9 * light.hit - 0.5 * light.miss);
        const at = m.holder.position;
        m.spot.position.set(at.x * 0.9, at.y + 6, at.z + 2);
        m.spot.target.position.set(at.x, at.y + 0.8, at.z);
        m.spot.color.setRGB(r, g, b);
        m.spot.intensity = m.spotOn ? level * 60 : 0;
      }
      if (!skipped.bass) { bass.update(); if (members.bass.holder.visible) bassHands.update(); }
      if (drums.holder.visible && !skipped.drums) drummer.update(now, state.bpm);
      if (duet) {
        partner.action.time = loopClock(now + 1.7, state.bpm, partner.clip.duration).time;
        partner.mixer.update(0);
      }
      let hype = 0;
      if (play) for (const s of play.seats.values()) hype = Math.max(hype, Math.min(1, s.combo / 40), s.starUntil > now ? 1 : 0);
      venue.update(now, state.bpm, hype);
      show.fx.visible = state.quality < 1 && !roadMode;
      if (show.fx.visible) {
        let star = false;
        if (play) for (const p of play.seats.values()) if (p.starUntil > now) star = true;
        show.update(now, { bpm: state.bpm, sound: play && sound ? sound() : null, hype, star, playing: !!play });
      }
      if (split) {
        track.group.visible = true;
        shade.visible = false;
        renderer.autoClear = false;
        renderer.setScissorTest(false);
        renderer.setViewport(0, 0, bw, bh);
        renderer.clear();
        renderer.setScissorTest(true);
        const n = split.length, each = bw / n;
        split.forEach((view, i) => {
          const x = Math.round(i * each), vw = Math.round((i + 1) * each) - x;
          renderer.setViewport(x, 0, vw, bh);
          renderer.setScissor(x, 0, vw, bh);
          aim(view.cam, w / n / h);
          track.update({ ...view.road, now: Math.max(0, now), bend });
          renderer.render(scene, camera);
          state.halves[i] = track.drawn;
        });
        renderer.setScissorTest(false);
        renderer.setViewport(0, 0, bw, bh);
        renderer.autoClear = true;
        state.split = n;
        return;
      }
      state.split = 0;
      track.group.visible = !!road && !duet;
      if (track.group.visible) track.update({ ...road, now: Math.max(0, now), bend });
      if (roadMode && road && road.bassAt) mountains.update(Math.max(0, now), road.bassAt, bend, road.starLit);
      shade.visible = !!sing;
      if (sing) {
        const P = sing.only ? SING_PANEL : VOCAL_PANEL;
        shade.position.set(0, (P.yLow + P.yHigh) / 2, P.z - 0.02);
        shade.scale.set((P.halfX + 0.25) * 2, P.yHigh - P.yLow + 0.44, 1);
      }
      if (post) post.render(); else renderer.render(scene, camera);
    },
    drummerGrip() { return drummer.gripGaps(); },
    get quality() { return state.quality; },
    get tooSlow() { return state.tooSlow; },
    get camera() { return camera; },
    get bass() { return bass; },
    get portrait() { return portrait; },
    // What the last frame drew, for the browser test.
    stats() {
      const out = { catchers: track.catchers, backend: backendName, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, drawnAt: state.drawnAt, track: track.drawn,
        split: state.split, halves: state.split ? state.halves.slice(0, state.split) : [], parts: {} };
      for (const part of PARTS) {
        const m = members[part];
        out.parts[part] = { body: m.puppet ? "puppet" : m.keyist ? "keyist" : "own", time: m.action.time, clip: m.clip.duration, light: m.spot.intensity, seat: m.seat ? m.seat.id : null, seen: m.holder.visible };
      }
      return out;
    },
    // Which pieces of the venue stand in the space over the fretboard, and which characters are off the screen
    // (for the browser test).
    intrusions() {
      scene.updateMatrixWorld(true);
      const clear = new THREE.Box3(new THREE.Vector3(-CORRIDOR.x, CORRIDOR.y0, CORRIDOR.z0), new THREE.Vector3(CORRIDOR.x, CORRIDOR.y1, CORRIDOR.z1));
      const found = [];
      const one = new THREE.Box3(), m = new THREE.Matrix4(), corner = new THREE.Vector3();
      venue.root.traverseVisible((o) => {
        if (!o.isMesh || o === venue.ground) return;
        o.geometry.computeBoundingBox();
        if (o.isInstancedMesh) {
          for (let i = 0; i < o.count; i++) {
            o.getMatrixAt(i, m);
            if (one.copy(o.geometry.boundingBox).applyMatrix4(m.premultiply(o.matrixWorld)).intersectsBox(clear)) { found.push(`fan ${i}`); break; }
          }
        } else if (one.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).intersectsBox(clear)) {
          found.push(`${o.geometry.type} at ${one.getCenter(corner).toArray().map((v) => v.toFixed(1))}`);
        }
      });
      return found;
    },
    // Where a world point is on the screen: x and y in -1..1.
    project(point) { return projected.set(...point).project(camera).toArray(); },
    // Where a character's head is on screen, in CSS pixels, for its name tag.
    headOnScreen(part, cssW, cssH) {
      const m = members[part];
      if (!m.holder.visible) return null;
      const p = new THREE.Vector3(0, m.height + 0.25, 0).applyMatrix4(m.holder.matrixWorld);
      p.project(camera);
      if (p.z > 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1) return null;
      return { x: (p.x * 0.5 + 0.5) * cssW, y: (-p.y * 0.5 + 0.5) * cssH };
    },
    state,
    backendName,
  };
  // Browser-test hook: with window.__prof set, a frame whose draw took over 25 ms is logged with the time spent inside renderer.render.
  if (globalThis.__prof) {
    let rendering = 0; const r0 = renderer.render.bind(renderer);
    renderer.render = (...a) => { const t = performance.now(); r0(...a); rendering += performance.now() - t; };
    try { const be = renderer.backend; const cp = be.createRenderPipeline.bind(be); let at = -9; be.createRenderPipeline = (ro, ...r) => { globalThis.__prof.push({ pipeline: ro.material && (ro.material.name || ro.material.type), obj: ro.object && (ro.object.name || ro.object.type), song: at }); return cp(ro, ...r); }; globalThis.__pipeAt = (t) => { at = t; }; } catch (e) { console.warn('pipeline hook:', e); }
    const d0 = api.draw;
    api.draw = (...a) => { rendering = 0; if (globalThis.__pipeAt) globalThis.__pipeAt(+a[0].toFixed(2)); const t = performance.now(); d0(...a); const dt = performance.now() - t; if (dt > 25) globalThis.__prof.push({ song: +a[0].toFixed(2), draw: Math.round(dt), render: Math.round(rendering), split: !!a[8] }); };
  }
  return api;
}
