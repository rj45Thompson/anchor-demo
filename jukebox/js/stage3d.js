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
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { PARTS, beatPulse, castBand, lightColor, lightFor, loopClock } from "./band.js";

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
  drums: { file: "models/band_drums.glb", stage: "left", at: [0, 0, -0.4], face: 0, height: 2.6 },
  keys: { file: "models/band_keys.glb", stage: "right", at: [0, 0, -0.2], face: 0, height: 2.2 },
};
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
  return addOnly(new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { color: { value: new THREE.Color(1, 1, 1) }, strength: { value: 0.3 } },
    vertexShader: `
      varying float vAlong; varying vec3 vN; varying vec3 vView;
      void main() {
        vAlong = uv.y;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal); vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 color; uniform float strength;
      varying float vAlong; varying vec3 vN; varying vec3 vView;
      void main() {
        float edge = pow(abs(dot(vN, vView)), 1.6);
        float fall = pow(vAlong, 1.5);
        gl_FragColor = vec4(color * strength * edge * fall, 0.0);
      }`,
  }), false);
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

export async function createStage(canvas, { bpm }) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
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

    members[part] = { part, spec, holder, model, mixer, action, clip, spot, beam, pool, height: spec.height, seat: null };
  }

  const state = { cast: null, unplaced: [], bpm, drawnAt: null };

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
    draw(now, play, cam, w, h) {
      place(w, h, cam);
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
        m.beam.material.uniforms.color.value.setRGB(r, g, b);
        m.beam.material.uniforms.strength.value = level * 0.32;
        m.pool.material.color.setRGB(r * level, g * level, b * level);
      }
      renderer.render(scene, camera);
    },
    // What the last frame drew, for the browser test: draw calls and triangles from
    // three.js itself, and each character's clip time, light and seat.
    stats() {
      const out = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, drawnAt: state.drawnAt, parts: {} };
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
    coverage(now, play, cam, w, h, polygons) {
      this.draw(now, play, cam, w, h);
      const gl = renderer.getContext();
      const px = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const out = {};
      for (const [name, corners] of Object.entries(polygons)) {
        const pts = corners.map((c) => {
          const v = new THREE.Vector3(...c).project(camera);
          return [(v.x * 0.5 + 0.5) * w, (v.y * 0.5 + 0.5) * h];   // GL rows run bottom-up, as readPixels does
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
      const p = new THREE.Vector3(0, m.height + 0.25, 0).applyMatrix4(m.holder.matrixWorld);
      p.project(camera);
      if (p.z > 1) return null;
      return { x: (p.x * 0.5 + 0.5) * cssW, y: (-p.y * 0.5 + 0.5) * cssH };
    },
    state,
  };
}
