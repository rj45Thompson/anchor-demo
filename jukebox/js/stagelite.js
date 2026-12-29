// Level 4 of the quality ladder: the stage PICTURE stands behind (the one that is shown while the 3D stage loads), and only the wooden highway with its round
// gems and fret catchers is drawn in 3D on top. No band, no crowd, no venue: one renderer, one camera, the track. It has the same calls as the full stage, so the
// page does not know the difference. A phone that cannot run the whole stage plays on this.
import * as THREE from "three/webgpu";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { createTrack } from "./track3d.js";
import { startRenderer } from "./renderer.js";
import { buildCrowd } from "./crowd.js";
import { DECK, CROWD, AMPS } from "./venue.js";

export async function createLiteStage(canvas, { bpm, forceWebGL = false }) {
  const renderer = await startRenderer(canvas, forceWebGL);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 260);
  scene.add(new THREE.HemisphereLight(0x8d9bff, 0x1a1020, 1.1));
  const key = new THREE.DirectionalLight(0xfff0dd, 1.7);
  key.position.set(4, 10, 6); scene.add(key);
  const track = createTrack();
  scene.add(track.group);
  // the people of the full stage (crowd.js), drawn over the stage picture at the same places, in motion, so level 4 and the full stage look alike
  const fans = buildCrowd(DECK, CROWD.height); scene.add(...fans.meshes);
  // The stage picture has its amps painted in, with no depth: a person drawn over it stood in front of an amp. Each amp gets an invisible box (depth only, no colour) that
  // reaches down to the crowd's floor, so the people behind an amp are hidden up to its top edge, as at a real show: heads, arms and chests above it.
  const hide = new THREE.MeshBasicMaterial({ colorWrite: false });
  for (const [x, , z, turn] of AMPS) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.9, 3.0, 1.1), hide); b.position.set(x, 0.4, z); b.rotation.y = turn; b.renderOrder = -1; b.frustumCulled = false; scene.add(b); }
  // the band (guitar, bass, keys, drums): flat pictures of the real members' recorded playing, baked from the full stage with the game's own camera (tools/bakeband), drawn as
  // camera-facing planes at the places the full stage puts them, stepping through 12 frames with the beat
  const bandSprites = { info: null, sheets: {}, planes: {} };
  try {
    bandSprites.info = await (await fetch(new URL("../art/band-sprites.json", import.meta.url))).json();
    // each sheet's planes are made only once its picture is there: a copy of a texture that has no picture yet stops the WebGPU build's draw ("null ... complete") and with it the road and the gems
    for (const o of ["wide", "tall"]) new THREE.TextureLoader().loadAsync(new URL(`../art/band-${o}.webp`, import.meta.url).href).then((sheet) => {
      bandSprites.sheets[o] = sheet;
      for (const part of Object.keys(bandSprites.info[o])) {
        const map = sheet.clone(); map.colorSpace = THREE.SRGBColorSpace; map.needsUpdate = true;
        const mat = new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.25, side: THREE.DoubleSide, depthWrite: true });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); mesh.visible = false; mesh.frustumCulled = false; scene.add(mesh); (bandSprites.planes[o] ||= {})[part] = mesh;
      }
    }).catch((e) => console.error("band picture:", o, e));
  } catch (e) { console.error("band pictures:", e); bandSprites.info = null; }
  // a soft contact shadow under each member's feet, so nobody floats over the ramp (a flat dark spot on the deck, at the member's place)
  const shadowTex = (() => { const c = Object.assign(document.createElement("canvas"), { width: 64, height: 64 }), g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(0,0,0,0.75)"); gr.addColorStop(0.55, "rgba(0,0,0,0.4)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const shadows = {};
  for (const part of ["guitar", "bass", "keys", "drums"]) {
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(part === "drums" ? 4.2 : 1.7, part === "drums" ? 3 : 1.2), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.renderOrder = 1; sh.visible = false; sh.frustumCulled = false; scene.add(sh); shadows[part] = sh;
  }
  const camR = new THREE.Vector3(), camU = new THREE.Vector3(), camF = new THREE.Vector3(), wp = new THREE.Vector3();
  const placeBand = (now, aspect) => {
    if (!bandSprites.info) return;
    const orient = aspect >= 1 ? "wide" : "tall", info = bandSprites.info[orient], planes = bandSprites.planes[orient];
    if (!planes) return;
    for (const o of ["wide", "tall"]) for (const m of Object.values(bandSprites.planes[o] || {})) m.visible = o === orient;
    for (const [part, sh] of Object.entries(shadows)) { const d = info[part]; sh.visible = !!d; if (d) sh.position.set(d.world[0], d.world[1] + 0.02, d.world[2]); }
    camera.updateMatrixWorld(true); camera.getWorldDirection(camF); camR.setFromMatrixColumn(camera.matrixWorld, 0); camU.setFromMatrixColumn(camera.matrixWorld, 1);
    const beats = now / (60 / bpm);
    for (const [part, m] of Object.entries(planes)) {
      const d = info[part], img = m.material.map.image; if (!img || !img.width) continue;
      wp.set(...d.world); const depth = wp.clone().sub(camera.position).dot(camF); if (depth <= 0.1) { m.visible = false; continue; }
      const unit = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * depth, hv = d.H, c = d.clip;
      const ox = ((c.x + c.width / 2) - d.screen[0]) / hv, oy = (d.screen[1] - (c.y + c.height / 2)) / hv;
      m.position.copy(wp).addScaledVector(camR, ox * unit).addScaledVector(camU, oy * unit); m.quaternion.copy(camera.quaternion);
      m.scale.set((c.width / hv) * unit, (c.height / hv) * unit, 1);
      const k = Math.floor(beats * 2 + Object.keys(planes).indexOf(part) * 3) % 12, tex = m.material.map;
      tex.repeat.set(d.cw / img.width, d.ch / img.height); tex.offset.set((k * d.cw) / img.width, 1 - ((d.row + 1) * d.ch) / img.height);
    }
  };
  try {
    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await new Promise((ok, no) => loader.load(new URL("../models/fret_catcher.glb", import.meta.url).href, ok, undefined, no));
    track.useCatcher(gltf.scene);
  } catch (e) { console.error("fret catchers:", e); }
  const state = { quality: 4, tooSlow: false };
  const aim = (cam, aspect) => {
    camera.aspect = aspect; camera.fov = (cam.fov * 180) / Math.PI; camera.near = cam.near; camera.far = cam.far;
    camera.position.set(...cam.eye); camera.up.set(...cam.up); camera.lookAt(...cam.target); camera.updateProjectionMatrix();
  };
  renderer.setPixelRatio(1);
  return {
    members: {}, setDuet() {}, setDrums() {}, setTempo() {}, setSound() {}, setRoad() {}, setOutro() {},
    cast: () => ({ cast: {}, unplaced: [] }),
    headOnScreen: () => null,
    get quality() { return state.quality; },
    get tooSlow() { return false; },
    get camera() { return camera; },
    draw(now, play, cam, w, h, bend = null, road = null, sing = null, split = null) {
      const bw = Math.round(w * 0.85), bh = Math.round(h * 0.85);    // the highway is drawn at 0.85 of the pixels: the picture behind it is soft anyway
      if (canvas.width !== bw || canvas.height !== bh) renderer.setSize(bw, bh, false);
      if (split) {
        renderer.autoClear = false; renderer.setScissorTest(true); renderer.setViewport(0, 0, bw, bh); renderer.clear();
        const n = split.length, each = bw / n;
        track.group.visible = true;
        split.forEach((view, i) => {
          const x = Math.round(i * each), vw = Math.round((i + 1) * each) - x;
          renderer.setViewport(x, 0, vw, bh); renderer.setScissor(x, 0, vw, bh);
          fans.update(Math.max(0, now), bpm, 0, -DECK.drop);
          aim(view.cam, w / n / h); placeBand(now, w / n / h);
          track.update({ ...view.road, now: Math.max(0, now), bend });
          renderer.render(scene, camera);
        });
        renderer.setScissorTest(false); renderer.setViewport(0, 0, bw, bh); renderer.autoClear = true;
        return;
      }
      let hype = 0; if (play) for (const s of play.seats.values()) hype = Math.max(hype, Math.min(1, s.combo / 40), s.starUntil > now ? 1 : 0);
      fans.update(Math.max(0, now), bpm, hype, -DECK.drop);
      aim(cam, w / h); placeBand(now, w / h);
      track.group.visible = !!road;
      if (road) track.update({ ...road, now: Math.max(0, now), bend });
      renderer.render(scene, camera);
    },
    stats() { return { backend: "lite", catchers: track.catchers, parts: {} }; },
    lite: true,
    dispose() { try { renderer.dispose(); } catch { /* gone */ } },
  };
}
