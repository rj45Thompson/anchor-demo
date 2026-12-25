// app.js - House of Cars: the showroom (a ring of slides you fly between, like the site's 3D fly-through) and the Time Trial lap,
// drawn with three.js WebGPURenderer (WebGPU, or its WebGL 2 backend where WebGPU is absent). Everything it shows about a car or the
// track is READ out of Unreal (data/*.json, built by tools/build_site.py); the physics is the Chaos port (chaos_vehicle.js), the
// rules are the Time Trial Blueprints' port (rules.js), the world is the landscape + road read from the level (world.js).
// Serves UC-1.1..1.4, UC-1.1a, UC-1.2a, UC-2.1..2.5, UC-2.2a (D:/_houseofcars/USE_CASES.md).
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as Rules from './rules.js';
import { loadWorld } from './world.js';
import { rotatorAxes, threeMatrix, threeMatrixFromAxes, toThreePoint, toThreeDir, verticalFovDeg } from './ue_space.js';
import { makeRig, updateRig } from './camera_rig.js';
import { SLIDES } from './slides.js';
import { svgIcon, drawIcon } from './icons.js';
import { studioEnvironment, upgradePaint, polishedTops, glowMaterial, makePost, physicalSky, skyEnv, fetchProbeFile, loadBakedProbe, setPaint, paint, groundDetail, lightBeam, asphaltRoad, concreteWall, contactShadow, showroomFloor, plinthMaterial, makeInset } from './fx.js';
import { freeRects, fitSubject, mergeGroups, FRAME } from './lot_frame.js';            // UC-44.3: the subject framed where the panels leave room
import { focusWeight, level, LIGHT } from './lot_light.js';                             // UC-44.3: the light follows the slide in view
import { buildRain, wetRoad, sunTracker, overcast, buildShafts } from './weather.js';        // UC-40: rain, a wet road, a grey sky, the strip's shafts (the circuit's: fx.js makePost)
import { makeAudio, driveSound, silence, blip, loadSfx, loadTakes, playTake, sfx, grind, crack, launchBark, crowd } from './audio.js';
import { engineOf } from './engine_voice.js';                                  // UC-50.2 the engine's voice from its listing's engine line
import { Radio } from './radio.js';                                                       // UC-27: the car radio
import { makeWalker, stepWalker, facing, EYE_M } from './walk.js';                        // UC-28: walking the lot
import { buildDressing } from './dress.js';
import { dressModels, standMaker } from './dress_models.js';                               // the modelled posts, gantries and sign stands                                                // UC-33: kerbs, lines, posts, gantries
import { makeSpeedFx, stepSpeedFx } from './speedfx.js';                                   // UC-33: the view widens with speed, a shake when fast
import { buildTach, updateTach, popCountdown, lapBanner, readRecord, writeRecord, buildMinimap, drawMinimap } from './hud.js';
import { makeSkids, clearSkids, laySkids, slideAmount } from './effects.js';
import { makeGamepad, readGamepad, readPadRaw } from './gamepad.js';
import { makeRecorder, record, saveGhost, loadGhost, ghostPose } from './ghost.js';
import { overlapsGate, carAxes } from './gates.js';   // one gate test for the page and the sim (tools/sim_ghost.mjs)
import { loadHoles, withHoles } from './ground_holes.js';
import * as AI from './ai_driver.js';
import { lotCars, leadsFor, compareHTML, priceVsPace } from './sale.js';
import { loadingShow, loadingDone } from './loading.js';
import { dragOnly, pickCar, CLEAN_CARS, STORY_RIVALS } from './drag_only.js';                           // ?drag=only: the strip alone (dragrace/)
import * as Garage from '../dragrace/garage.js';
import { addUpgradeMarks, addTyreShadows } from '../dragrace/upgrade_marks.js';                                                   // the drag race's cars, upgrades and pay (dragrace/)
import { createGarage } from '../dragrace/garage_ui.js';
import { initTouch } from '../dragrace/touch.js';
import { showLoadFail, hideLoadFail, gfxNotice, hideGfx } from '../dragrace/strip.js';
import * as Drag from './drag.js';                                                          // UC-22: the drag strip's rules
import { STRIP, TREE_ROW, roadsideTree, makeDirector, stepDirector, framing, shotId, verticalFor } from './drag_cam.js';   // UC-35: the filmed run
import * as Sim from './drag_sim.js';
import { pickRival, easeFirstWin, rivalLine, leader, SHORT, SAY_S, DRIVERS, JITTER } from './rivals.js';             // UC-38 the rival in the other lane                                                       // UC-34: the clutch pedal, the H gate
import { clusterSVG, bindCluster, powerReserve, compactSpec } from './gauges.js';                          // UC-36: each car's own cluster
import { buildScenery } from './scenery.js';
import { traction, bogRPM } from './traction.js';                                                    // UC-39: the launch read off the tyres                                                  // UC-37.4: grass, trees and hills past the walls
import { knowHTML, knownSpecsHTML } from './know.js';                                                   // UC-14: Know this car (know.js)                  // the page's own driver (UC-9.2): the sim's ghosts, and the page check's lap
import { dragyHUD } from './dragstats.js';                                                  // UC-21: Dragy owners' runs (dragstats.js)
import { ScoreBoard, HOUSE_NAME, checkName, checkEmail, ranked, qualifies, boardHTML, lastName, keepName, maskWords } from './scores.js';   // UC-25: the shared boards
import { playerSims, rivalSims } from './strip_sims.js';                    // 12-23 the strip's sims, in a worker (sim_worker.js) or here
import * as Replay from './drag_replay.js';                                 // UC-46: a drag run's inputs step by step, so a first place can be run again before its coffee (tools/verify_claim.mjs)
import { mark, timed, ResolutionGovernor } from './perf.js';                                                   // UC-30: ?perf logs where the time goes
import { batchStatic } from './batch.js';                                                  // GFX 11-08: a car's meshes drawn one draw per material (batch.js)
import { makeLotFocus } from './lot_focus.js';                                             // GFX 11-08: the tops' reflection draws only the slides near the one in view
import { KICK, makeKick, stepKick, kickLens, frameAccel, buildSmoke, emitSmoke, haloMaterial, haloLook, raceResult, verdictWords, FINISH } from './drag_fx.js';   // UC-44.4 / 44.5 the run's drama, read off the sim
import { warmSlices, warmSteps, drawnInEveryPass } from './warm.js';
import { night, nightCar, nightSky, nightRoad, nightLamps, nightGlow, nightStands, buildNightProbe, NIGHT_PROBE_KEY, carLight, NIGHT_ON } from './night.js';
import { buildStands } from './crowd.js';                                          // grandstands and a crowd along the strip                                          // ?night: the strip after dark                                  // UC-44.2: shaders built before they are seen (warm.js)
mark('app.js running');
const perfFirst = [];                                   // UC-30: the models just added, marked again once a frame has drawn them (declared first: a model can arrive while the page is still setting up)

// AUTHORED for the page itself (look and layout, never presented as Unreal's): see AUTHORED in the report
export const AUTHORED = [
  'showroom: the ring, its radius, the pedestals, the slide panels, the turntable spin and the fly speed are the page\'s own layout',
  'look (fx.js): a studio light environment, clear-coated paint, polished reflective pedestal tops, bloom on the accent lights, a vignette and 4x multisampling are the page\'s own',
  'lighting: an environment map, a hemisphere light and a sun whose DIRECTION is the level\'s DirectionalLight rotator (READ) but whose intensity is the page\'s (Unreal\'s Lumen lighting is not ported)',
  'sky: three.js SkyMesh (physical scattering) lit from the READ sun direction, distance fog, and the same sky as the paint\'s light probe, all the page\'s own. The level\'s SM_SkySphere baked to black in the glTF export (measured: a black sky in the first race screenshot); the sky Unreal shows comes from SkyAtmosphere and VolumetricCloud, which glTF cannot carry',
  'gates are invisible in Unreal (a BoxComponent each); the G key draws them for review only. The floating marker over the NEXT gate (the rules\' target) is the page\'s own',
  'sound (audio.js): a synthesised engine note on the ported RPM and throttle, tyre noise on Unreal\'s IsSkidding / IsSlipping, wind, recorded UI sounds; the voicing is the page\'s own (no Unreal sound is ported)',
  'instruments (hud.js): the tachometer drawing (its scale and red band are the READ max and change-up RPM), the countdown motion, the lap banner with its split, the minimap, and the device record (the Blueprint\'s Best Time lasts one play)',
  'skid marks and tyre smoke (effects.js): laid where Unreal\'s IsSkidding / IsSlipping hold, at the wheel trace hit, READ wheel_width wide; their darkness, soft edges, fading and amount are the page\'s',
  'ghost (ghost.js): the best lap driven on this device, recorded on the rules\' lap clock and replayed as a see-through car; the page\'s own',
  'ground detail (fx.js groundDetail): a two-scale noise over M_Landscape\'s READ colours, the page\'s own (Unreal\'s landscape layers are not ported)',
  'touch controls: on-screen buttons of the page\'s own (Unreal\'s UI_Touch_Vehicle widget is not ported)',
  'gamepad: the bindings and dead zones are READ (data/input.json); the W3C standard layout they are matched to is the browser\'s. In the showroom (no Unreal binding): the d-pad or stick browses, A drives',
  'showroom light beams (fx.js lightBeam) and the save-picture button are the page\'s own',
  'intro: the camera sweep onto the lot and the card motion are the page\'s own (none when the OS asks for reduced motion)',
  'cars for sale: their physics are tools/sim_car.py (READ factory numbers on the template SportsCar, every stand-in named in data/sim_cars); their bodies are 3D models, made in Meshy or hand-made by Sketchfab artists (each credited on its card, data/models.json) and painted the car\'s own colour; they ride the SportsCar\'s cameras',
  'loading screen (loading.js): the photo is the listing\'s own (shown from the dealer\'s image server); the rock shooter and its numbers are the page\'s own',
  'selling tools (sale.js): the leads-the-lot badges, compare table and price-vs-pace chart are DERIVED from READ figures and the sim laps; the share link, QR code and kiosk tour are the page\'s own',
  'paint picker: the colours are the page\'s own; Factory is the colour Unreal\'s glTF export baked. Dragging a car turns it on its pedestal',
  'resolution: the page picks its own pixel ratio from the frame time (the Resolution pill says which)',
  'physics runs at a fixed 120 Hz on the page (Unreal ticks Chaos with the engine\'s own substepping)',
];

const $ = (id) => document.getElementById(id);
const CSSV = (n) => { const v = getComputedStyle(document.documentElement).getPropertyValue(n).trim(); if (!v) throw new Error('index.html :root lacks ' + n); return v; };
const PAL = { accent: CSSV('--accent'), soft: CSSV('--accent-soft'), ink: CSSV('--ink'), bg: CSSV('--bg'), bg2: CSSV('--bg2'), slate: CSSV('--slate') };   // UC-6.1
// the panels are drawn once, so the face is awaited before the first one (UC-44.1: asked for now, awaited at the stands; until then the
// renderer starts and the data arrives instead of waiting on the font)
const fontsReady = Promise.all(['800 88px "Chakra Petch"', '700 32px "Chakra Petch"', '600 40px "Chakra Petch"'].map((f) => document.fonts.load(f)));
const jsonCache = new Map();                            // each data file is fetched once (the track preloads them behind the lot)
// a file that does not come down (a dropped line, a 503 from the host) is asked for twice more before anybody is told; a 404 is not
const httpError = (path, r) => Object.assign(new Error(path + ': HTTP ' + r.status), { permanent: r.status >= 400 && r.status < 500 && r.status !== 408 && r.status !== 429 });
const again = (what, left = 2) => what().catch((e) => {
  if (!left || (e && e.permanent)) throw e;
  return new Promise((res) => setTimeout(res, left === 2 ? 700 : 2000)).then(() => again(what, left - 1));
});
const fetchJson = (f) => {
  if (!jsonCache.has(f)) {
    const got = again(() => fetch('data/' + f).then((r) => { if (!r.ok) throw httpError('data/' + f, r); return r.json(); }));
    jsonCache.set(f, got); got.catch(() => { if (jsonCache.get(f) === got) jsonCache.delete(f); });
  }
  return jsonCache.get(f);
};
// UC-44.1 every data file the lot awaits below, asked for at once, now: the lot used to ask in four rounds, each after the one before
// had arrived and after the renderer had started (on a 70 ms line, four round trips in a row). The same promises are awaited below
const firstFiles = Promise.all(['showroom.json', 'track.json', 'timetrial_rules.json', 'camera.json', 'input.json', 'listings.json', 'models.json', 'glb_bytes.json', 'ghosts/index.json',
  'scores.json', 'sale_specs.json', 'reviews.json', 'recalls.json', 'colours.json', 'photos.json', 'dragy.json'].map(fetchJson));
const binCache = new Map();   // the track view and the world both read the ground bins: one download, each reader a copy (the readers may write)
const fetchBin = (f) => {
  if (!binCache.has(f)) { const p = again(() => fetch('data/' + f).then((r) => { if (!r.ok) throw httpError('data/' + f, r); return r.arrayBuffer(); })); p.catch(() => { if (binCache.get(f) === p) binCache.delete(f); }); binCache.set(f, p); }
  return binCache.get(f).then((b) => b.slice(0));
};
const canvas = $('view');
const ONLY = dragOnly(location.search), CLEAN = /[?&]clean\b/.test(location.search);   // ?clean: for filming             // ?drag=only: no lot is built; the strip opens at the end of this file
const probeFile = ONLY.on && NIGHT_ON ? fetchProbeFile('data/night_probe.bin.gz') : null;   // 12-23 round 2: the night probe, baked (night.js; tools/bake_probe.mjs), asked for with the page. The DAY sky's probe is built as before: baked it saved nothing (see dragrace/LOAD_ROUND2.md)
// a file the page cannot open without, still missing after its retries: said, with Try again, never the loading screen for ever
let lotIsOpen = false;
function lotFailed(e) {
  console.error(e);
  if (lotIsOpen) return;
  if (window.HOC_LOADING && window.HOC_LOADING.game) window.HOC_LOADING.game.stop();
  showLoadFail(e, () => location.reload(), ONLY.on ? null : { title: 'The lot did not finish loading', text: 'A file did not come down, probably the connection. Check it and try again.' });
}
firstFiles.catch(lotFailed);
// the garage: cash, cars and upgrades (dragrace/garage_ui.js) - the drag race alone, not the story's strip, which keeps its fixed cars
const GAR = ONLY.on && !ONLY.story && !ONLY.vs ? createGarage({ drive: (key, o) => startDrag({ name: key, sim: true, drivable: true }, o), race: () => race, bought: (key, up) => garageBought(key, up) }) : null;
import { MeshoptDecoder as MESHOPT } from 'three/addons/libs/meshopt_decoder.module.js';
const loader = new GLTFLoader().setMeshoptDecoder(MESHOPT);
const glbCache = new Map();
const prog = new Map();                          // UC-4.2b: the loading bar shows real bytes, per file, as they arrive
// UC-20 against each model's own size (data/glb_bytes.json, tools/glb_sizes.py): GitHub Pages sends models gzipped, and a progress
// event counts the unpacked bytes loaded against the packed length, so the bar passed 100 % (READ 11-07: the i8's 6.1 MB as 4.4)
let GLB_BYTES = null;
// UC-48 the load as the screen tells it (the owner 11-09: "a freeze on iPhone, lag at 100 percent", "more loading stats"). The bar
// was the bytes alone, so it sat at 100 % while the lot was still being built and its shaders prepared, the longest part on a phone.
// Now the bytes fill DL_SHARE of it and the build's own steps the rest (loadStage), so 100 % is the lot ready; under it, the line's
// speed and the time left while bytes come (DERIVED from the bytes of the last 2 s), then the stage and its count
const DL_SHARE = 0.8;                                    // AUTHORED: the bytes' share of the bar; the build's steps fill the rest
const LOAD = { samples: [], stage: null, done: 0, total: 0 };
const STAGE = { build: 'Building the lot', warm: 'Preparing the paint and the light', gpu: 'The graphics card is finishing the shaders', open: '' };
function loadStage(stage, done = 0, total = 0) {
  if (!(stage in STAGE)) throw new Error('loadStage: no stage ' + stage);
  LOAD.stage = stage; LOAD.done = done; LOAD.total = total; showProgress();
}
function showProgress() {
  if (window.LP) return;                                  // ?drag=only: the loading number (index.html LP) draws the bar
  let l = 0, t = 0;
  for (const v of prog.values()) { l += v.l; t += v.t; }
  const bar = document.querySelector('#bar i');
  if (!bar || !t) return;
  const now = performance.now(), S = LOAD.samples;
  S.push([now, l]); while (S.length > 2 && now - S[0][0] > 2000) S.shift();
  // the lot's first load splits the bar; once the lot is open, a later load (the track, the strip) is its bytes alone, as before
  const lot = LOAD.stage !== 'open', dl = l / t, build = LOAD.total ? LOAD.done / LOAD.total : 0, frac = lot ? DL_SHARE * dl + (1 - DL_SHARE) * build : dl;
  bar.style.width = (100 * frac).toFixed(0) + '%';
  $('lmb').textContent = Math.floor(100 * frac) + ' % · ' + (l / 1e6).toFixed(1) + ' / ' + (t / 1e6).toFixed(1) + ' MB';
  const rate = now > S[0][0] ? (l - S[0][1]) / ((now - S[0][0]) / 1000) : 0;   // bytes a second, the last 2 s
  $('lstat').textContent = dl < 1 ? (rate > 0 ? 'Downloading the 3D models · ' + (rate / 1e6).toFixed(1) + ' MB/s · about ' + Math.max(1, Math.ceil((t - l) / rate)) + ' s left' : 'Downloading the 3D models…')
    : lot && LOAD.stage ? STAGE[LOAD.stage] + (LOAD.stage === 'warm' ? ': ' + LOAD.done + ' of ' + (LOAD.total - 1) : '') + '…' : '';
}
// UC-44.1 a model's bytes and its unpacking are two steps: a car for sale comes down the line while the lot warms up, and is unpacked
// (GLTFLoader.parse, on the main thread: up to 250 ms a car on the desktop profile, MEASURED 11-08 in ?perf's long animation frames)
// only when its turn to join comes, after the lot has opened. bar: whether its bytes count on the loading screen's bar (the lot's own
// cars do, the cars for sale fetched behind it do not: the lot does not wait for them)
const bytesCache = new Map();
function glbBytes(url, bar = true) {
  const size = GLB_BYTES[url];
  if (size === undefined) throw new Error(url + ' is not in data/glb_bytes.json: run py tools/glb_sizes.py');
  if (!bytesCache.has(url)) {
    mark('glb asked', url);
    bytesCache.set(url, again(() => fetch(url).then(async (r) => {
      if (!r.ok) throw httpError(url, r);
      const reader = r.body.getReader(), parts = [];
      let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value); got += value.length;
        if (bar) { prog.set(url, { l: got, t: size }); showProgress(); }   // UC-4.2b: unpacked bytes against the unpacked size, as before
      }
      const buf = new Uint8Array(got);
      for (let o = 0, k = 0; k < parts.length; o += parts[k].length, k++) buf.set(parts[k], o);
      mark('glb fetched', url);
      return buf.buffer;
    })));
  }
  const got = bytesCache.get(url); got.catch(() => { if (bytesCache.get(url) === got) bytesCache.delete(url); });
  return got;
}
const loadGlb = (url) => {
  if (!glbCache.has(url)) glbCache.set(url, glbBytes(url).then((b) => loader.parseAsync(b, url.slice(0, url.lastIndexOf('/') + 1))).then((g) => { mark('glb parsed', url); upgradePaint(g.scene); return g; }));
  const got = glbCache.get(url); got.catch(() => { if (glbCache.get(url) === got) glbCache.delete(url); });   // a failed car file is asked for again on a retry
  return got;
};
const meshUrl = (assetPath) => 'data/meshes/' + assetPath.split('/').pop().split('.').pop() + '.glb';   // "/Game/X/SM_A.SM_A" or "/Game/X/SM_A"
// UC-44.1 the lot's own cars' parts (the 'car' slides of slides.js, their parts in showroom.json): their bytes are asked for the moment
// the two files that name them are in, so they come down the line while the renderer starts; buildCar unpacks them (loadGlb)
const lotOwnUrls = (show) => ONLY.on ? [] : [...new Set(SLIDES.filter((d) => d.kind === 'car').map((d) => {
  const e = show.cars.find((c) => c.name === d.car); if (!e) throw new Error('slides.js names a car showroom.json lacks: ' + d.car); return e;
}).flatMap((e) => (e.drivable ? e.parts.map((p) => meshUrl(p.mesh)) : [meshUrl(e.mesh)])))];
const lotOwnBytes = Promise.all([fetchJson('showroom.json'), fetchJson('glb_bytes.json')]).then(([S, G]) => { GLB_BYTES = G.bytes; return Promise.all(lotOwnUrls(S).map((u) => glbBytes(u))); });

// ---------------------------------------------------------------- renderer (UC-1.1, UC-1.1a)
function webgl2Available() { try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; } }
if (!navigator.gpu && !webgl2Available()) {
  $('nogpu').style.display = 'grid';
  $('loading').remove();
  throw new Error('3D car lot: no WebGPU and no WebGL 2');
}
const GL_ONLY = /[?&]backend=gl\b/.test(location.search);
const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: GL_ONLY });
await renderer.init();
const BACKEND = renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2';
// safety net: a lost graphics device (another program took the GPU memory, a driver reset) must not leave a dead page: reload once on WebGL 2
{
  const recover = (why) => {
    if (GL_ONLY || document.visibilityState === 'unload') return;
    try { if (sessionStorage.getItem('hoc.glretry')) return; sessionStorage.setItem('hoc.glretry', '1'); } catch {}
    console.warn('graphics device lost (' + why + '): reloading on WebGL 2');
    const u = new URL(location.href); u.searchParams.set('backend', 'gl'); location.replace(u.href);
  };
  window.HOC_loseDevice = () => { const d = renderer.backend.device; if (d) d.destroy(); else canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(); };
  if (renderer.backend.device && renderer.backend.device.lost) renderer.backend.device.lost.then((i) => recover(i && i.reason ? i.reason : 'lost'));
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); recover('webgl context lost'); });
}
mark('renderer ready', BACKEND);
// the scenery's and the weather's level of detail: low on a phone or without WebGPU, where they cost most (scenery.js, weather.js)
// 12-24 the low tier, MEASURED not named (lobby): a fixed 0.25 M-step loop on the page's own thread, timed once at boot (this PC about 10-12 ms, at CPU x4 about 45 ms; it cost 340 ms at x4 when it ran twice at 0.5 M). A slow one (> 30 ms) draws the strip without the second wet-road plane, without bloom and without 4x multisampling:
// the first picture is the same dark wet road, the lamps' streaks and the glow are what goes. ?tier=low / ?tier=high force it (the page checks); a device that drove slowly for its first 3 s is remembered as low (tickDrag, tierDt)
const TIER_V = 'r8', PIC = (() => { try { return localStorage.getItem('hoc.pic') || 'auto'; } catch (e) { return 'auto'; } })();   // PIC: the menu's Picture: auto / best / fast
const storedLow = () => { try { const j = JSON.parse(localStorage.getItem('hoc.tier') || 'null'); if (!j || j.v !== TIER_V) { localStorage.removeItem('hoc.tier'); return false; } j.n = (j.n || 0) + 1; if (j.n > 5) { localStorage.removeItem('hoc.tier'); return false; } localStorage.setItem('hoc.tier', JSON.stringify(j)); return j.low === true; } catch (e) { return false; } };   // a remembered low is tried again after 5 visits or a new version
const LOW_TIER = /[?&]tier=low\b/.test(location.search) || (!/[?&]tier=high\b/.test(location.search) && PIC !== 'best' && (PIC === 'fast' || storedLow() || (() => { const t = performance.now(); let a = 0; for (let i = 0; i < 250000; i++) a += Math.sin(i * 0.001) * Math.sqrt(i + 1); const ms = performance.now() - t + (a < 0 ? 1 : 0); window.__benchMs = ms; return ms > 30; })()));
const GFX_Q = BACKEND !== 'WebGPU' || matchMedia('(pointer: coarse)').matches ? 'low' : 'high';
// UC-30 the first full frame builds every shader it meets: 11-07 ?perf on WebGL 2, the lot's first frame took 8.3 s, and with one
// frame drawn behind the loading screen first, the next took 26 ms. So the lot is drawn behind the loading screen a piece at a time
// (each piece's shaders in a frame of their own, the loading game drawn in between), and the cars' models join it one at a time
// (UC-32). Tried first and dropped: renderer.compileAsync, aimed at the canvas and then at the post pass's target; the real frame
// did not reuse what it built (the pedestal tops' reflection and the shadow map draw the scene again, each with its own shaders)
const pause = (ms) => new Promise((r) => setTimeout(r, ms));   // a timer, not a frame: it still runs in a tab in the background
// UC-44.2 a new animation frame since frame f (renderer.info.frame, moved by the renderer's own loop): three draws a post pass's scene
// once a frame (warm.js 3), so a piece drawn in the same frame as the one before it is never drawn. A tab in the background
// draws no frames: the warm-up then waits for the visitor to look, and the lot opens with its shaders built
const frameAfter = (f) => new Promise((res) => { const go = () => (renderer.info.frame !== f ? res() : requestAnimationFrame(go)); requestAnimationFrame(go); });
const drawables = (o) => { const m = []; o.traverse((x) => { if (x.isMesh || x.isSprite || x.isLine || x.isPoints) m.push(x); }); return m; };
// a scene drawn behind its loading screen a piece at a time, so its first visible frame builds nothing; a piece drawn once is not
// drawn again (the track and the strip are warmed on the first race only, the car of each race on its own). 11-07: the strip's first
// frame froze the page for longer than the page check's 30 s click wait, the lot's had for 8.3 s
// UC-44.2 the GPU's half of a build. With the WGSL written, the first draw of a pipeline also waits for the GPU to compile it
// (MEASURED 11-08, desktop: frames of 400 to 700 ms while a car warmed, of which 100 to 300 ms was script). So a warming mesh is not
// drawn: three's own compile path (the one renderer.compileAsync uses: _createObjectPipeline, createRenderPipelineAsync) prepares it
// in the very pass and render target that is drawing (its shaders, its reflection's and its shadow map's, which that path runs too),
// and it is drawn once every pipeline it asked for is ready. These are three r175 internals, so they are checked here and the page
// stops, said, if the importmap ever loads a three without them
const warming = new Map();                                   // a mesh being warmed -> the promises of the pipelines it asked for; .only: a pass test (the mesh is prepared only where it passes)
{
  const R = renderer, direct = R._renderObjectDirect;
  if (typeof direct !== 'function' || typeof R._createObjectPipeline !== 'function' || R._handleObjectFunction !== direct || R._compilationPromises !== null)
    throw new Error('three.js internals the warm-up uses (Renderer._renderObjectDirect, _createObjectPipeline, _handleObjectFunction, _compilationPromises) are not as in r175: the importmap must load three@0.175.0');
  R._renderObjectDirect = R._handleObjectFunction = function (object, ...rest) {
    const asked = warming.get(object);
    if (!asked) return direct.call(this, object, ...rest);
    if (asked.only && !asked.only()) return;                   // not prepared in this pass (warmModel: the reflection first)
    const was = this._compilationPromises; this._compilationPromises = asked;
    try { return this._createObjectPipeline(object, ...rest); } finally { this._compilationPromises = was; }
  };
}
// AUTHORED: pipelines not ready this long after they were asked for are a failure, thrown (three's createRenderPipelineAsync wrapper
// never settles when the GPU refuses a pipeline: without a limit the page would wait for ever)
const PIPELINES_S = 60;
/** every pipeline the meshes asked for while warming, ready; resolves with how many */
async function pipelinesReady(meshes, what) {
  const asked = meshes.flatMap((m) => warming.get(m));
  let late = null;
  const r = await Promise.race([Promise.all(asked), new Promise((res) => { late = setTimeout(res, PIPELINES_S * 1000, 'late'); })]).finally(() => clearTimeout(late));
  if (r === 'late') throw new Error(what + ': ' + asked.length + ' GPU pipelines not ready ' + PIPELINES_S + ' s after their shaders were written');
  return asked.length;
}
const warmed = new WeakSet();
const warmWho = (m) => { let n = m.name || '', p = m.parent; for (let i = 0; !n && p && i < 4; i++, p = p.parent) n = p.name || ''; const mt = Array.isArray(m.material) ? m.material[0] : m.material; return (n || m.geometry?.type || m.type) + '/' + (mt && (mt.name || mt.type)) + (m.isInstancedMesh ? '/inst' : ''); };   // ?perf: what a warm step was
// UC-44.2 the pieces' meshes are warmed a frame at a time, each frame at most one lit material (warm.js warmSteps). A warming mesh is
// prepared, not drawn (warming), so a warm-up frame draws next to nothing and stays cheap even in software: the reason for the old cap
// (WARM_STEPS 8 frames, 11-07: the strip's 56 pieces, one a frame, took 60 s in software, each frame drawing everything warmed so
// far). MEASURED 11-08, phone profile: the old step holding the three template cars held the loading screen still for 9.2 s
async function warmPieces(scene, render, label, before, told = null) {   // told(done, total): UC-48 the steps as they go
  const pieces = scene.children.filter((p) => !warmed.has(p) && drawables(p).length), was = new Map();
  if (!pieces.length) return;
  for (const piece of pieces) for (const m of drawables(piece)) { was.set(m, [m.visible, m.frustumCulled]); m.visible = false; warming.set(m, []); }   // the lights stay on: shaders depend on them; UC-44.2 prepared, not drawn, until its pipelines are ready
  try {
    for (const p of pieces) warmed.add(p);
    const steps = warmSteps(warmSlices([...was.keys()].filter((m) => was.get(m)[0])));   // a part hidden in its model stays hidden
    let f = renderer.info.frame;
    if (before) before();
    for (const [k, ms] of steps.entries()) {
      if (told) told(k, steps.length + 1);                         // UC-48: the GPU's wait below is the last step
      for (const m of ms) { m.visible = true; m.frustumCulled = false; }   // unculled, so a piece out of view is built too
      await frameAfter(f); f = renderer.info.frame;               // UC-44.2: in a frame of its own (was a 16 ms timer: two steps could share a frame)
      await timed('warmed ' + label, ms.length + ' meshes ' + warmWho(ms[0]), () => { render(); });
      for (const m of ms) m.frustumCulled = was.get(m)[1];
    }
    if (told) told(steps.length, steps.length + 1);
    mark('pipelines ready', label + ' (' + await pipelinesReady([...was.keys()], label) + ')');   // UC-44.2: compiled by the GPU while the loading screen ran on
  } finally { for (const m of was.keys()) warming.delete(m); }
}
// 12-23 the strip's warm-up in two parts, so START is usable early (the lobby's list; ?drag=only at 9 Mbit/s and a CPU 4x slower, MEASURED:
// the warm-up was most of the wait). First the pieces the staged picture shows (isCritical), behind the loading screen exactly as
// warmPieces does; then the late ones (the crowd, the hills and groves, the far models), one step a frame INSIDE the page's own frame loop
// (it draws the strip every frame once the strip is open: its render is the one that prepares each step, so the late steps' own render is
// a no-op, renderLate), the late pieces drawn together once the GPU has every pipeline they asked for (a late piece appears, it never stutters in; released one step at a time
// it drew a mesh whose pipeline was still compiling, a WebGPU setPipeline error on every frame: MEASURED 12-23).
// Returns { nearDone, allDone }; goLate (a promise) holds the late part back until the page's loop is drawing the strip
function warmSplit(scene, renderNear, renderLate, label, isCritical, goLate, canStep = () => true, onStep = null, only = null) {   // only: pieces to warm instead of the scene's children (anything with traverse())
  const pieces = (only || scene.children).filter((p) => !warmed.has(p) && drawables(p).length), was = new Map();
  let ok, bad, nearIn = false; const nearDone = new Promise((res, rej) => { ok = res; bad = rej; });
  if (!pieces.length) { ok(); return { nearDone, allDone: Promise.resolve() }; }
  for (const piece of pieces) for (const m of drawables(piece)) { was.set(m, [m.visible, m.frustumCulled]); m.visible = false; warming.set(m, []); }
  for (const p of pieces) warmed.add(p);
  const meshes = [...was.keys()].filter((m) => was.get(m)[0]);                  // a part hidden in its model stays hidden
  const near = meshes.filter(isCritical), late = meshes.filter((m) => !isCritical(m));
  let f = renderer.info.frame;
  const step = async (ms, tag, render) => {
    for (const m of ms) { m.visible = true; m.frustumCulled = false; }          // unculled, so a piece out of view is built too
    await frameAfter(f); f = renderer.info.frame;                               // in a frame of its own (warm.js 3)
    await timed('warmed ' + tag, ms.length + ' meshes ' + [...new Set(ms.map(warmWho))].slice(0, 6).join(' + '), () => { render(); });
    for (const m of ms) m.frustumCulled = was.get(m)[1];
  };
  const job = (async () => {
    try {
      const ns = warmSteps(warmSlices(near));   // (12-24: 3 lit materials a step in the low tier was measured against 1 in four interleaved pairs: no gain, 18.2 vs 20.1 s, so one it stays)
      let si = 0; for (const ms of ns) { await step(ms, label, renderNear); if (onStep) onStep(++si, ns.length); }
      if (onStep) onStep(ns.length, ns.length, true);   // the steps are in; the GPU's compile of what they asked for is the rest
      mark('pipelines ready', label + ' (' + await pipelinesReady(near, label) + ')');
      for (const m of near) warming.delete(m);                                  // the staged picture draws from now
      nearIn = true; ok();
      await goLate;
      for (const ms of warmSteps(warmSlices(late))) { while (!canStep()) await frameAfter(f), f = renderer.info.frame; await step(ms, label + ' late', renderLate); }   // canStep: not while a run is on (a step is 0.1-1 s of the main thread on a slow phone: a hitch in the launch)
      mark('pipelines ready', label + ' late (' + await pipelinesReady(late, label + ' late') + ')');   // all asked, all ready: then they draw (a mesh released with a pipeline still compiling is drawn without one: setPipeline fails)
    } catch (e) { if (!nearIn) { bad(e); return; } throw e; }   // before the strip opens the caller says it; after, the late part's own catch does
    finally { for (const m of was.keys()) warming.delete(m); }
  })();
  return { nearDone, allDone: job };
}
const warmLot = () => warmPieces(show.scene, () => showPost.render(), 'lot', () => tickShow(0),   // tickShow: the camera where the lot opens
  (done, total) => loadStage(done < total - 1 ? 'warm' : 'gpu', done, total));   // UC-48
// UC-31 not on WebGPU: say so, with the reason the browser gives and what would run it (Chrome's own release notes, linked)
async function gpuNotice() {
  try { if (localStorage.getItem('hoc.gpunote') === BACKEND) return; } catch (e) { /* a private window: shown each visit */ }
  let why;
  if (!navigator.gpu) why = 'this browser has no WebGPU';
  else {
    let adapter = null;
    try { adapter = await navigator.gpu.requestAdapter(); } catch (e) { why = 'WebGPU refused the page (' + e.message + ')'; }
    if (!why) why = adapter ? 'WebGPU would not start with this graphics adapter' : 'this browser has WebGPU but gave the page no graphics adapter: Chrome keeps WebGPU off on graphics chips it has not cleared';
  }
  const android = /Android/i.test(navigator.userAgent), chromium = /Chrome\/|Edg\//.test(navigator.userAgent);
  const fix = android
    ? 'On Android, WebGPU runs in Chrome 121 or newer on Android 12 or newer with a Qualcomm or ARM graphics chip (<a href="https://developer.chrome.com/blog/new-in-webgpu-121" target="_blank" rel="noopener">Chrome&rsquo;s notes</a>): update Chrome, or open the lot on a computer in Chrome or Edge.'
    : navigator.gpu && chromium
      ? 'This browser can run WebGPU, so the graphics chip, its driver or the browser&rsquo;s hardware acceleration is holding it back: type chrome://gpu in the address bar to see which, update the graphics driver, or open the lot on another computer.'
      : 'WebGPU runs in Chrome or Edge 113 or newer on Windows, macOS and ChromeOS (<a href="https://developer.chrome.com/blog/webgpu-release" target="_blank" rel="noopener">Chrome&rsquo;s notes</a>): open the lot there.';
  $('gpunotetext').innerHTML = '<b>You are not seeing the best version of this page.</b> It is built for WebGPU and is running on ' + BACKEND + ' here, because ' + esc(why) + '. ' + fix;
  $('gpunote').hidden = false;
  $('gpunoteok').onclick = () => { $('gpunote').hidden = true; try { localStorage.setItem('hoc.gpunote', BACKEND); } catch (e) { /* not kept */ } };
}
$('renderer').textContent = BACKEND;
renderer.toneMapping = THREE.NeutralToneMapping;              // UC-37.1 (AUTHORED): Khronos PBR Neutral: a hot highlight rolls off to its own colour (ACES bleached it white; AgX left the picture grey)
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const studioTex = ONLY.on ? null : studioEnvironment(renderer, PAL.accent);   // ?drag=only has no showroom: no probe built for it (12-23)                  // the showroom's (fx.js)

const [SHOW, TRACK, RULES, CAMS, INPUT, LISTINGS, MODELS, GLBS] = await Promise.all([fetchJson('showroom.json'), fetchJson('track.json'), fetchJson('timetrial_rules.json'),
  fetchJson('camera.json'), fetchJson('input.json'), fetchJson('listings.json'), fetchJson('models.json'), fetchJson('glb_bytes.json')]);
GLB_BYTES = GLBS.bytes;
const GHOSTS = await fetchJson('ghosts/index.json');      // UC-9.3: the simulated laps (tools/ghost_index.py)
mark('data json in');
const SCORES = new ScoreBoard(await fetchJson('scores.json'));   // UC-25: where the shared boards live (null: not set up, and said)
// UC-26 a car's model, or null when it has none or its model is withdrawn ("withheld": why, a model that cannot be fixed). Every
// lookup goes through here, so a withdrawn model leaves the whole page at once and its car says SOON instead of showing it
const modelOf = (key) => { const m = MODELS.models[key]; return m && !m.withheld ? m : null; };
const SOON = 'No model yet · coming soon';
// UC-33.4a / 1a the Motion switch: the speed widening and the shake on or off, kept on this device
const MOTION = { on: (() => { try { return localStorage.getItem('hoc.motion') !== 'off'; } catch (e) { return true; } })() };
// UC-35.3a the strip's camera: filmed (drag_cam.js, the default) or the chase camera, kept on this device
const DRAGCAM = { film: (() => { try { return localStorage.getItem('hoc.dragcam') !== 'chase'; } catch (e) { return true; } })() };
// UC-34 the strip's gearbox: the clutch and the H gate (the default), or the paddles of UC-22, kept on this device
// UC-40 the weather: rain (the default, RJ 11-07) or dry, kept on this device; with the clutch the tyres follow the wet or dry curve
const WEATHER = { rain: (() => { try { return localStorage.getItem('hoc.weather') === 'rain'; } catch (e) { return false; } })() };
// UC-56 a new driver on this device: the paddles first (no clutch, no stall), the clutch offered after a clean run, then the clutch
// with anti-stall (chaos_vehicle.js A14) until NOVICE.CLUTCH_CLEAN_RUNS clean clutch runs. A visitor who had chosen a gearbox or done
// the clutch coach before this record existed has driven the strip already: a veteran, no aid. Storage blocked or the record
// unreadable: nothing is kept, so a new driver each visit (the use case's alternate)
const DRIVER_KEY = 'hoc.driver', NOVICE = { CLUTCH_CLEAN_RUNS: 3 };   // AUTHORED: three clean clutch runs and the aid goes
const newDriver = () => ({ paddleClean: 0, clutchClean: 0, tried: false, offer: 'on' });
const driverOk = (d) => !!d && typeof d === 'object' && (d.veteran === true || (Number.isInteger(d.paddleClean) && Number.isInteger(d.clutchClean) && typeof d.tried === 'boolean' && (d.offer === 'on' || d.offer === 'off')));
const DRIVER = (() => {
  let kept = null, gearbox = null, coached = false;
  try { kept = localStorage.getItem(DRIVER_KEY); gearbox = localStorage.getItem('hoc.gearbox'); coached = localStorage.getItem('hoc.coach.strip') === '1'; } catch (e) { return newDriver(); }
  if (kept !== null) { let d = null; try { d = JSON.parse(kept); } catch (e) { d = null; } if (driverOk(d)) return d; }
  const d = gearbox !== null || coached ? { veteran: true } : newDriver();
  try { localStorage.setItem(DRIVER_KEY, JSON.stringify(d)); } catch (e) { /* not kept */ }
  return d;
})();
function saveDriver() { try { localStorage.setItem(DRIVER_KEY, JSON.stringify(DRIVER)); } catch (e) { /* not kept: a new driver next visit */ } }
// shift-fun (RJ 12-16 "the shifting is horrible"): everyone starts on the quick shift (one press, the clutch is automatic); the clutch and
// H gate are the PRO choice (G or the menu). A device that had the clutch from before is moved to the quick shift once.
const DRAGBOX = { clutch: (() => { let g = null; try { if (localStorage.getItem('hoc.gearbox.quick') !== '1') { localStorage.setItem('hoc.gearbox', 'paddles'); localStorage.setItem('hoc.gearbox.quick', '1'); } g = localStorage.getItem('hoc.gearbox'); } catch (e) { g = null; } return g === 'clutch'; })() };
const antiStallOn = () => DRAGBOX.clutch && !DRIVER.veteran && DRIVER.clutchClean < NOVICE.CLUTCH_CLEAN_RUNS;   // UC-56.3
const DEG = Math.PI / 180;
const SALE_SPECS = await fetchJson('sale_specs.json');    // UC-9.1: each car for sale's factory numbers, READ with sources (tools/sale_specs.py)
const [REVIEWS, RECALLS, COLOURS, PHOTOS, DRAGY] = await Promise.all([fetchJson('reviews.json'), fetchJson('recalls.json'), fetchJson('colours.json'), fetchJson('photos.json'), fetchJson('dragy.json')]);   // UC-14: ratings, owner reports, mods, clubs (tools/reviews.py); recalls (tools/recalls.py)
// UC-8: the lot's slides, with `listings` expanded into one slide per car for sale (data/listings.json) and per pick the site lacks
const LOT = SLIDES.flatMap((d) => d.kind !== 'listings' ? [d]
  : [...LISTINGS.cars.map((l) => ({ kind: 'listing', listing: l })), ...LISTINGS.absent.map((x) => ({ kind: 'unlisted', unlisted: x }))]);
const pad = makeGamepad(INPUT);                                    // UC-7.5a: the IMC's gamepad bindings (gamepad.js)
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;   // UC-7.2b
const START_HASH = decodeURIComponent(location.hash);     // read once: select() rewrites the hash to follow the slide
const KIOSK = START_HASH === '#kiosk';                     // UC-11.5
window.HOC = { BACKEND, SHOW, TRACK, RULES, tier: LOW_TIER ? 'low' : 'high', benchMs: window.__benchMs, state: null, paint, saleModels: { want: [], on: [], soon: [] } };   // saleModels.on: in the order they joined (UC-32)   // for the page check (test/page_check.py) and for review in devtools; saleModels: the Meshy models asked for and those on their pedestals
window.HOC.weather = WEATHER;                                                 // UC-40 for the page check
window.HOC.renderer = renderer;                                               // the page check and devtools: renderer.info (draw calls, triangles)

// ---------------------------------------------------------------- a car out of its Unreal parts (UC-1.2)
// Each part's mesh is the glTF Unreal exported; it hangs at the transform READ off the spawned pawn (actor space).
async function buildCar(entry) {
  const car = new THREE.Group();
  car.name = entry.name;
  const wheels = [];
  if (entry.drivable) {
    for (const p of entry.parts) {
      const g = await loadGlb(meshUrl(p.mesh));
      const node = new THREE.Group();
      node.add(g.scene.clone(true));
      node.matrixAutoUpdate = false;
      node.matrix.fromArray(threeMatrix(p.rotation, p.scale, p.location));
      if (!p.visible) node.visible = false;
      car.add(node);
      const w = entry.wheels.findIndex((x) => x.bone === p.attach_socket || x.bone.replace('Phys', 'Vis') === p.attach_socket || 'VisWheel' + x.bone.slice(-3) === p.attach_socket);
      if (w >= 0) wheels[w] = { node, part: p };
    }
  } else {
    const g = await loadGlb(meshUrl(entry.mesh));
    car.add(g.scene.clone(true));
  }
  car.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { group: car, wheels };
}

// wheel pose: the READ rest transform, spun about the car's Y (the axle) and steered about its Z, at the bone + suspension offset
function poseWheel(w, steerDeg, spinRad, suspensionCm) {
  if (w.sale) {   // a car for sale's cut-out wheel (simBody): in the body's frame +X is forward, +Y up, +Z right (ue_space)
    w.steer.rotation.y = w.steers ? -steerDeg * Math.PI / 180 : 0;   // Unreal yaw + is a right turn; about three's +Y that is -
    w.spin.rotation.z = -spinRad;                                    // rolling forward turns the top forward: clockwise seen from +Z
    w.steer.position.y = w.restY + suspensionCm / 100;
    return;
  }
  const rest = rotatorAxes(w.part.rotation).map((a, i) => a.map((v) => v * w.part.scale[i]));
  const spin = rotatorAxes({ pitch: -spinRad * 180 / Math.PI, yaw: 0, roll: 0 });
  const steer = rotatorAxes({ pitch: 0, yaw: steerDeg, roll: 0 });
  const apply = (M, v) => [0, 1, 2].map((k) => M[0][k] * v[0] + M[1][k] * v[1] + M[2][k] * v[2]);
  const axes = rest.map((v) => apply(steer, apply(spin, v)));
  const loc = [w.part.location[0], w.part.location[1], w.part.location[2] + suspensionCm];
  w.node.matrix.fromArray(threeMatrixFromAxes(axes, [1, 1, 1], loc));
}

// ---------------------------------------------------------------- the flyout: every section of the lot is a slide on a ring (UC-1, UC-5)
// The order is a dealership homepage's (slides.js); the car slides are the cars READ out of Unreal (data/showroom.json).
const show = { scene: new THREE.Scene(), slides: [], index: 0, angle: 0, targetAngle: 0, lastCar: 'SportsCar', paint: {}, drag: null, holdSpin: 0 };
// the paint picker's colours (AUTHORED; Factory = the baked colour of Unreal's export, see fx.js)
const PAINTS = [{ name: 'Factory', hex: null }, { name: 'Arctic white', hex: '#e9ecef' }, { name: 'Obsidian', hex: '#15171b' }, { name: 'Graphite', hex: '#545b63' },
  { name: 'Racing blue', hex: '#2766ee' }, { name: 'Crimson', hex: '#b0102c' }, { name: 'Lime', hex: '#8cd23f' }, { name: 'Sunburst', hex: '#f2a516' }];
show.scene.environment = studioTex;
show.scene.background = new THREE.Color(0x07090c);
const DOME = { horizon: 0x202a38, top: 0x07090c };          // the dome's colours (AUTHORED look); UC-44.3 the floor fades into its horizon
{ // the room (AUTHORED look): a dark dome, a glossy floor, an orange light ring, a key light and soft fill
  const g = new THREE.SphereGeometry(160, 48, 24), col = [];
  for (let i = 0; i < g.attributes.position.count; i++) {
    const h = Math.max(0, g.attributes.position.getY(i) / 160);
    const c = new THREE.Color(DOME.horizon).lerp(new THREE.Color(DOME.top), Math.pow(h, 0.45));
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const dome = new THREE.Mesh(g, new THREE.MeshBasicNodeMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false }));
  show.scene.add(dome);
  new THREE.TextureLoader().load(new URL('./data/art/lot-night-sky.webp', import.meta.url).href, (t) => {   // the city at night (data/art/SOURCES.txt); the gradient stands until it is in
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(-2, 1.25); t.offset.set(0, -0.31);
    dome.material = new THREE.MeshBasicNodeMaterial({ map: t, side: THREE.BackSide, depthWrite: false });
  });
}
show.scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x1a1410, 0.55));
const key = new THREE.DirectionalLight(0xffffff, 1.8);
key.position.set(10, 22, 14); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, far: 90 });
show.scene.add(key);
const RING = Math.max(15, LOT.length * 9.4 / (2 * Math.PI));   // m (layout, AUTHORED): ~9.4 m of ring per slide, so pedestals never touch
const SPOT_I = 140;                                            // each pedestal's spot (AUTHORED look); UC-44.3 dimmed off the slide in view (lot_light.js)
const floor = new THREE.Mesh(new THREE.CircleGeometry(80, 128), showroomFloor(80, 0x07080a, DOME.horizon, RING + 16));   // UC-44.3 slabs, and no edge against the dome (fx.js); AUTHORED: the fade starts 16 m past the ring, beyond every slide
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; show.scene.add(floor);
const tops = polishedTops(0.301, 0x0a0b0d);                   // every pedestal top shares one reflector (fx.js)
show.scene.add(tops.target);
const ringLight = new THREE.Mesh(new THREE.TorusGeometry(RING, 0.05, 8, 256), glowMaterial(PAL.accent, 8));
ringLight.rotation.x = Math.PI / 2; ringLight.position.y = 0.03; show.scene.add(ringLight);
const showCam = new THREE.PerspectiveCamera(40, 1, 0.1, 500);
const showPost = makePost(renderer, show.scene, showCam, { bloomStrength: 0.6, bloomRadius: 0.4, bloomThreshold: 1.2, vignette: 0.6 });

function panelTexture(def, car) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 576;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 1024, 576); grd.addColorStop(0, PAL.bg2); grd.addColorStop(1, PAL.bg);
  g.fillStyle = grd; g.fillRect(0, 0, 1024, 576);
  g.fillStyle = PAL.slate; g.globalAlpha = 0.35; g.fillRect(0, 520, 1024, 56); g.globalAlpha = 1;
  g.strokeStyle = PAL.accent; g.lineWidth = 6; g.strokeRect(6, 6, 1012, 564);
  g.fillStyle = PAL.accent; g.fillRect(48, 70, 12, 132);
  const kicker = car ? (car.drivable ? 'On the lot · drivable' : 'On the lot · showroom only') : def.kicker;
  const title = car ? car.name.replace(/([a-z])([A-Z])/g, '$1 $2') : def.title;
  const icon = car ? (car.drivable ? (car.name === 'OffroadCar' ? 'offroad' : 'coupe') : 'concept') : def.icon;
  drawIcon(g, icon, 868, 62, 108, PAL.accent);
  g.fillStyle = PAL.soft; g.font = '700 32px "Chakra Petch", sans-serif'; g.fillText(kicker.toUpperCase(), 80, 102);
  let tsize = 84;                                  // the title fits left of the icon (measured: 'Pick your body style' ran into it)
  do { g.font = '800 ' + tsize + 'px "Chakra Petch", sans-serif'; tsize -= 2; } while (g.measureText(title).width > 770 && tsize > 48);
  g.fillStyle = PAL.ink; g.fillText(title, 76, 188);
  let lines = def.lines;
  if (car) {
    const pick = (l) => car.specs.find((s) => s.label === l);
    lines = (car.drivable ? ['Max torque', 'Peak power', 'Top gear at redline', 'Drive'] : ['Length x width x height', 'Engine, gears, wheels'])
      .map((l) => { const s = pick(l); return s ? l + ': ' + s.value + (s.unit ? ' ' + s.unit : '') : null; }).filter(Boolean);
  }
  g.font = '600 40px "Chakra Petch", sans-serif'; g.fillStyle = '#d9dddf';
  if (def.picks) def.picks.forEach((p, i) => { drawIcon(g, p.icon, 80, 252 + i * 74, 44, PAL.accent); g.fillText(p.label + '  →  ' + p.car.replace(/([a-z])([A-Z])/g, '$1 $2'), 146, 290 + i * 74); });
  else lines.forEach((l, i) => g.fillText(l, 80, 290 + i * 62));
  g.fillStyle = PAL.soft; g.font = '600 24px "Chakra Petch", sans-serif'; g.fillText('3D CAR LOT · CONCEPT', 80, 556);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ---------------------------------------------------------------- the cars for sale (UC-8)
const V = (f) => (f && (f.kind === 'READ' || f.kind === 'DERIVED') ? f.value : null);   // a listing field's value (READ, or DERIVED from READ), or null when ABSENT
const money = (n, cur) => new Intl.NumberFormat('en-CA', { style: 'currency', currency: cur || 'CAD', maximumFractionDigits: 0 }).format(n);
const readDay = new Date(LISTINGS.read_at).toLocaleDateString('en-CA', { year: 'numeric', month: 'short', day: 'numeric' });
const saleTitle = (l) => V(l.display) || [V(l.year), V(l.make), V(l.model)].filter(Boolean).join(' ');
function salePanel(def) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 576;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 1024, 576); grd.addColorStop(0, PAL.bg2); grd.addColorStop(1, PAL.bg);
  g.fillStyle = grd; g.fillRect(0, 0, 1024, 576);
  g.strokeStyle = PAL.accent; g.lineWidth = 6; g.strokeRect(6, 6, 1012, 564);
  g.fillStyle = PAL.accent; g.fillRect(48, 70, 12, 132);
  drawIcon(g, 'tag', 868, 62, 108, PAL.accent);
  let kicker, title, lines;
  if (def.kind === 'listing') {
    const l = def.listing;
    kicker = 'For sale · ' + (V(l.store) === V(l.city) ? V(l.city) : V(l.city) + ', ' + V(l.store));
    title = saleTitle(l);
    lines = [V(l.price) !== null ? money(V(l.price), V(l.currency)) + (V(l.km) !== null ? '  ·  ' + V(l.km).toLocaleString('en-CA') + ' km' : '') : 'Price not listed',
             [V(l.trim), V(l.engine)].filter(Boolean).join(' · '), 'As listed by the dealer, ' + readDay];
  } else {
    kicker = 'In the showroom · not listed online'; title = def.unlisted.key === 'audi_s7' ? 'Linden S7' : def.unlisted.key;
    lines = ['No dealer listing', 'on ' + readDay + ': no price shown.', ''];
  }
  g.fillStyle = PAL.soft; g.font = '700 32px "Chakra Petch", sans-serif'; g.fillText(kicker.toUpperCase(), 80, 102);
  let ts = 76; do { g.font = '800 ' + ts + 'px "Chakra Petch", sans-serif'; ts -= 2; } while (g.measureText(title).width > 770 && ts > 44);
  g.fillStyle = PAL.ink; g.fillText(title, 76, 188);
  g.font = '800 46px "Chakra Petch", sans-serif'; g.fillStyle = PAL.ink; g.fillText(lines[0], 80, 290);
  g.font = '600 34px "Chakra Petch", sans-serif'; g.fillStyle = '#d9dddf';
  let el = lines[1]; while (g.measureText(el).width > 860 && el.length > 8) el = el.slice(0, -2);
  g.fillText(el === lines[1] ? el : el + '…', 80, 350); g.fillText(lines[2], 80, 404);
  if (!def.model && def.kind === 'listing') { g.fillStyle = PAL.accent; g.font = '800 30px "Chakra Petch", sans-serif'; g.fillText(SOON.toUpperCase(), 80, 470); }   // UC-26
  g.fillStyle = PAL.soft; g.font = '600 24px "Chakra Petch", sans-serif'; g.fillText('3D CAR LOT · CONCEPT', 80, 556);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// a car for sale in the race: its 3D model (Meshy's or hand-made), nose along the body's X, standing on the car's ground line and centred on its
// wheelbase (data/sim_cars: the wheels are the physics', not drawn separately; the model carries its own)
function wheelInfo(key, carJson) {   // where the wheels stand in the car's group (m): the marks and the tyre shadows (dragrace/upgrade_marks.js) use it
  const wb = carJson.wheels.map((x) => x.bone_location.value);
  return { key, cx: wb.reduce((a, p) => a + p[0], 0) / wb.length / 100, ground: Math.min(...carJson.wheels.map((x, i) => wb[i][2] - x.setup.wheel_radius.value)) / 100, bones: wb.map((p, i) => [p[0] / 100, p[1] / 100, carJson.wheels[i].setup.wheel_radius.value / 100]) };
}
async function simBody(key, carJson) {
  const m = modelOf(key);
  if (!m) throw new Error('no 3D model of ' + key + ' yet: it can be raced as a ghost, not driven');
  const body = m.skin ? await skinModel(m, carJson) : await saleModel(m);
  const w = carJson.wheels.map((x) => x.bone_location.value);
  const ground = Math.min(...carJson.wheels.map((x, i) => w[i][2] - x.setup.wheel_radius.value));
  const cx = w.reduce((a, p) => a + p[0], 0) / w.length;
  body.position.set(cx / 100, ground / 100, 0);
  const g = new THREE.Group(); g.add(body);
  const B = carJson.bounds_cm.value, cs = contactShadow(B.box_extent[0] * 2 / 100, B.box_extent[1] * 2 / 100);   // UC-37.3
  cs.position.set((B.origin[0]) / 100, ground / 100 + 0.012, 0); g.add(cs);
  // UC-15.4: the wheels import_models.py cut out of a Meshy body or took from a hand-made model's own parts (models.json wheels: the node, its sim wheel, its centre in
  // the model's real-size frame); each hangs on a steer pivot (about up) holding a spin pivot (about the axle, the body's Z),
  // both at the wheel's centre, so the physics turns them as it turns the template cars' wheels. No wheels = the reason is
  // models.json wheels_why, and none are drawn turning.
  const wheels = [];
  g.updateMatrixWorld(true);
  const scene = body.children[0];
  for (const w of m.wheels || []) {
    const mesh = scene.getObjectByName(w.node);
    if (!mesh) throw new Error(m.glb + ' has no node ' + w.node + ', which data/models.json names as a wheel: re-run tools/import_models.py');
    const c = body.worldToLocal(scene.localToWorld(new THREE.Vector3(...w.centre_m)));
    const steer = new THREE.Group(), spin = new THREE.Group();
    steer.position.copy(c); body.add(steer); steer.add(spin); g.updateMatrixWorld(true);
    spin.attach(mesh);
    wheels[w.sim_wheel] = { sale: true, steer, spin, steers: w.steers, restY: c.y };
  }
  if (m.skin) return { group: g, wheels, skin: body };   // one whole-body model: no wheels to spin; skinFeel pitches and rolls it
  batchStatic(THREE, body, { keep: wheels.filter(Boolean).map((x) => x.steer) });   // GFX 11-08: the body one draw per material, the wheels left on their pivots
  return { group: g, wheels };
}
// a Tripo whole-body car (dragrace/models/car-*.glb, meshopt + webp, front +Z, wheels not separate): loaded when it is picked, never with the lot, turned
// nose along +X and scaled to the base sim car's READ body length, lowest point at 0
const skinCache = new Map();
function skinLoad(m) {   // fetched and parsed once; started early for the strip's cars (startDragRun) so it overlaps the track build
  if (!skinCache.has(m.glb)) {
    skinCache.set(m.glb, import('three/addons/libs/meshopt_decoder.module.js').then(({ MeshoptDecoder }) =>
      new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(new URL('data/meshes/' + m.glb, document.baseURI).href)).then((got) => got.scene));
    skinCache.get(m.glb).catch(() => skinCache.delete(m.glb));
  }
  return skinCache.get(m.glb);
}
async function skinModel(m, carJson) {
  const g = (await skinLoad(m)).clone(true);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const turn = new THREE.Group(); turn.add(g); turn.rotation.y = Math.PI / 2;      // +Z (front) -> +X
  const holder = new THREE.Group(); holder.add(turn); holder.updateMatrixWorld(true);
  const b0 = new THREE.Box3().setFromObject(holder), want = carJson.bounds_cm.value.box_extent[0] * 2 / 100, s = want / (b0.max.x - b0.min.x);
  holder.scale.setScalar(s); holder.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(holder), c = b.getCenter(new THREE.Vector3());
  turn.position.set(-c.x / s, -b.min.y / s, -c.z / s);
  const wrap = new THREE.Group(); wrap.add(holder); return wrap;
}
// body pitch (squat on the throttle, dive on the brake), roll in a turn, and a fine shake with speed: stands in for wheels that cannot spin
function skinFeel(s, v, dt, tnow) {
  const sp = v.forwardSpeedCmS / 100, acc = (sp - (s.userData.sp ?? sp)) / Math.max(dt, 1e-3); s.userData.sp = sp;
  s.userData.acc = (s.userData.acc || 0) + (acc - (s.userData.acc || 0)) * Math.min(1, dt * 5);
  const pitch = Math.max(-0.05, Math.min(0.06, s.userData.acc * 0.004)), steer = v.wheels[0] ? v.wheels[0].steerDeg : 0;
  const roll = Math.max(-0.05, Math.min(0.05, -steer * sp * 0.00012)), shake = Math.sin(tnow * 70) * 0.0025 * Math.min(1, sp / 50);
  s.rotation.z += (pitch + shake - s.rotation.z) * Math.min(1, dt * 8); s.rotation.x += (roll - s.rotation.x) * Math.min(1, dt * 6);
}
// the baked wheels cannot spin: a dark blur disc over each wheel that fades in with speed, and orange sparks off the rear on a hard launch
function skinWheelFx(r, v, dt) {
  const sk = r.car.skin; let root = sk; while (root.parent) root = root.parent;
  let fx = sk.userData.fx;
  if (!fx) {
    const disc = new THREE.CircleGeometry(0.34, 20), mat = () => new THREE.MeshBasicMaterial({ color: 0x15171a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    fx = sk.userData.fx = { discs: v.wheels.map(() => { const m = new THREE.Mesh(disc, mat()); m.renderOrder = 3; root.add(m); return m; }), sp: [], t: 0 };
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(60 * 3), 3));
    fx.pts = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffb040, size: 0.07, transparent: true, depthWrite: false })); fx.pts.frustumCulled = false; root.add(fx.pts);
  }
  const sp = Math.abs(v.forwardSpeedCmS) / 100, k = Math.min(1, sp / 40);
  v.wheels.forEach((ws, i) => {
    const d = fx.discs[i]; if (!d || !ws.contactCm) return;
    const p = toThreePoint(ws.contactCm); d.position.set(p[0], p[1] + 0.32, p[2]); d.material.opacity = 0.55 * k;
  });
  fx.t += dt;
  const hard = v.wheels.some((w) => w.slipping) && sp < 45;
  if (hard && fx.t > 0.03 && v.wheels[2] && v.wheels[2].contactCm) {
    fx.t = 0; const p = toThreePoint(v.wheels[2].contactCm);
    fx.sp.push({ x: p[0], y: p[1] + 0.05, z: p[2] + (Math.random() - 0.5) * 1.2, vx: -2 - Math.random() * 3, vy: 1 + Math.random() * 2, vz: (Math.random() - 0.5) * 2, life: 0.4 });
  }
  const a = fx.pts.geometry.attributes.position; let n = 0;
  fx.sp = fx.sp.filter((q) => (q.life -= dt) > 0 && n < 60); 
  for (const q of fx.sp) { q.vy -= 9 * dt; q.x += q.vx * dt; q.y = Math.max(0.02, q.y + q.vy * dt); q.z += q.vz * dt; a.setXYZ(n++, q.x, q.y, q.z); }
  for (let j = n; j < 60; j++) a.setXYZ(j, 0, -50, 0);
  a.needsUpdate = true;
}
// a 3D model of a car for sale (Meshy's or hand-made), on its pedestal: scaled so its length is the car's READ length (data/models.json says where
// the length came from), its lowest point on the pedestal top, its nose along +X like the Unreal cars
const LO_CARS = ONLY.on && matchMedia('(pointer: coarse)').matches;   // a phone draws the listing cars from ~8 % copies (about 20k triangles instead of 200-300k)
async function saleModel(m) {
  const file = LO_CARS && /^listing_/.test(m.glb) ? m.glb.replace(/\.glb$/, '_lo.glb') : m.glb;
  const g = (await loadGlb('data/meshes/' + file)).scene.clone(true);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  if (m.yaw_deg) g.rotation.y = m.yaw_deg * Math.PI / 180;
  const b2 = new THREE.Box3().setFromObject(g), c = b2.getCenter(new THREE.Vector3()), size = b2.getSize(new THREE.Vector3());
  const len0 = Math.max(size.x, size.z), k0 = m.length_m.value / len0;
  if (Math.abs(k0 - 1) < (LO_CARS ? 0.1 : 0.03)) { g.scale.multiplyScalar(k0); g.updateMatrixWorld(true); b2.setFromObject(g); b2.getCenter(c); b2.getSize(size); }   // meshopt packing moves a body's length by about 1 %: scaled back to its READ length
  if (Math.abs(Math.max(size.x, size.z) - m.length_m.value) > 0.02) throw new Error(m.glb + ' is ' + Math.max(size.x, size.z).toFixed(3) + ' m long, not its READ ' + m.length_m.value + ' m: re-run tools/import_models.py');
  g.position.set(-c.x, -b2.min.y, -c.z);
  const wrap = new THREE.Group(); wrap.add(g); return wrap;
}
// UC-26 the sign on the pedestal of a car with no model: SOON on a lit card standing where the car would
function soonSign() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(10,10,10,.82)'; g.fillRect(0, 0, 1024, 256);
  g.strokeStyle = PAL.accent; g.lineWidth = 10; g.strokeRect(5, 5, 1014, 246);
  g.textAlign = 'center'; g.fillStyle = '#fefefe'; g.font = '800 96px "Chakra Petch", sans-serif'; g.fillText('NO MODEL YET', 512, 120);
  g.fillStyle = PAL.accent; g.font = '800 64px "Chakra Petch", sans-serif'; g.fillText('COMING SOON', 512, 210);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 1.0), new THREE.MeshBasicNodeMaterial({ map: t, transparent: true, side: THREE.DoubleSide }));
  m.position.set(0, 1.4, 0); m.name = 'soon_sign'; return m;
}
const carEntry = (name) => { const e = SHOW.cars.find((c) => c.name === name); if (!e) throw new Error('slides.js names a car showroom.json lacks: ' + name); return e; };
// UC-32 the cars' models join the lot one at a time, the car on show first, then those beside it round the ring; a car the visitor
// heads for (select, a link, walking up to it, a drive) goes to the front. Every model downloads at once; only the joining is
// queued, so no two cars' shaders are built in one frame. Until its model joins, a car stands as its own first listing photo
const modelQ = { items: [], busy: false };
// UC-44.2 a joining car is prepared before it is seen (warm.js 2 and 4): hung on warmHold (scaled to 0, so no triangle has area; on
// the lot's own scene, so its lights and environment are the ones the car will be lit by; outside every slide, so lot_focus never hides
// it from the reflection) and prepared one material a frame, each in a frame of the lot that ran the main view, the tops' reflection and
// the key light's shadow map (warm.js drawnInEveryPass); once the GPU has its pipelines it rolls onto its pedestal, and that frame
// builds nothing. While the visitor is away from the lot (a race, the strip) no lot frame is drawn, and the car waits for the lot
const warmHold = new THREE.Group(); warmHold.name = 'warm-hold'; warmHold.scale.setScalar(0); show.scene.add(warmHold);
const lotDrawn = { frame: -1 };                                  // the last frame tickShow / tickWalk drew the lot in (renderer.info.frame)
const lotFrameAfter = (after) => new Promise((res) => {
  const go = () => (drawnInEveryPass(after, { lot: lotDrawn.frame, reflect: lotFocus.reflectFrame, shadow: lotFocus.shadowFrame }) ? res() : requestAnimationFrame(go));
  requestAnimationFrame(go);
});
async function warmModel(g) {
  const ms = drawables(g), was = new Map(ms.map((m) => [m, [m.visible, m.frustumCulled]]));
  for (const m of ms) { m.visible = false; warming.set(m, []); }
  warmHold.add(g);
  try {
    // each step in two frames: the tops' reflection first, then the main view and the shadow map. Each camera keeps a built shader of its
    // own (warm.js 1), so preparing both in one frame built every lit material twice in it (MEASURED 11-08, desktop ?perf: frames of up to
    // 490 ms of script while a car warmed)
    const reflectOnly = () => lotFocus.reflecting;
    for (const step of warmSteps(warmSlices(ms.filter((m) => was.get(m)[0])))) {   // a part hidden in the model stays hidden, and is never drawn
      for (const m of step) { m.visible = true; m.frustumCulled = false; warming.get(m).only = reflectOnly; }   // unculled: the holder's bounds are a point
      await lotFrameAfter(renderer.info.frame);
      for (const m of step) warming.get(m).only = null;
      await lotFrameAfter(renderer.info.frame);
    }
    mark('pipelines ready', g.name + ' (' + await pipelinesReady(ms, g.name) + ')');   // every pipeline it asked for, in every pass
  } finally {
    for (const [m, [v, c]] of was) { m.visible = v; m.frustumCulled = c; warming.delete(m); }
    warmHold.remove(g);
  }
}
const ringGap = (i) => { const n = show.slides.length, d = Math.abs(i - show.index); return Math.min(d, n - d); };
const joinOrder = (a, b) => (b.urgent || 0) - (a.urgent || 0) || ringGap(a.i) - ringGap(b.i);
function wantModel(key) { const it = modelQ.items.find((x) => x.key === key); if (it) it.urgent = performance.now(); pumpDownloads(); pumpModels(); }
// UC-44.1 / UC-32.2 a car for sale's model is fetched once the lot's own cars are in (lotOwn: the lot cannot open without them, and the
// seven models asked for beside them took the line from them: 25.6 of the 34.0 MB of models the lot asked for, READ data/glb_bytes.json),
// then in the order the cars join, DOWNLOADS at a time, so the car that joins first is the one that arrives first.
// AUTHORED: 2 keeps the line busy while one model is being unpacked on the main thread, and still gives the first car half the line
const DOWNLOADS = 2;
function fetchBytes(it) {                                        // its bytes only; a failure is reported when its turn comes (fetchModel)
  if (!it.bytes) it.bytes = glbBytes('data/meshes/' + it.model.glb, false).then(() => {}, () => {}).then(() => { it.fetched = true; pumpDownloads(); });
  return it.bytes;
}
function fetchModel(it) {                                        // unpacked, at its turn to join: { g } or { e }
  fetchBytes(it);
  if (!it.ready) it.ready = saleModel(it.model).then((g) => { g.name = it.key; batchStatic(THREE, g); return { g }; }).catch((e) => ({ e }));   // GFX 11-08: batched (batch.js)
  return it.ready;
}
function pumpDownloads() {
  if (!modelQ.lotOwnIn) return;
  const busy = modelQ.items.filter((x) => x.bytes && !x.fetched).length;
  for (const it of modelQ.items.filter((x) => !x.bytes).sort(joinOrder).slice(0, Math.max(0, DOWNLOADS - busy))) fetchBytes(it);
}
async function pumpModels() {
  if (modelQ.busy || !modelQ.open) return;
  const next = modelQ.items.filter((x) => x.state === 'wait').sort(joinOrder)[0];
  if (!next) { if (modelQ.items.every((x) => x.state === 'on' || x.state === 'failed')) preloadTrack(); return; }   // UC-44.1: then the track
  modelQ.busy = true; next.state = 'joining';
  const got = await fetchModel(next);                            // in flight already, or asked for now (the visitor went to it)
  const fail = (e, say) => { next.state = 'failed'; if (next.caption) { next.caption.material.map = captionTex(say); next.caption.material.needsUpdate = true; } reportError(e); };
  if (got.e) fail(got.e, '3D model did not load');
  else {
    let warm = null;
    // UC-44.2 its unpacking (just done: GLTFLoader.parse and batching, up to 1.3 s of script on the phone profile) and its first build
    // in frames of their own: MEASURED 11-08, phone profile, the two in one frame made the longest frames after the lot opened (2.4 to 3.5 s)
    await frameAfter(renderer.info.frame);
    try { await timed('warmed model', next.key, () => warmModel(got.g)); } catch (e) { warm = e; }   // UC-44.2: its shaders built before it shows
    if (warm) fail(warm, '3D model did not draw');               // said on its pedestal and reported, never shown half-built
    else {
      next.turn.add(got.g);
      if (next.card) { next.stand.remove(next.card, next.caption); next.card.material.map.dispose(); }
      next.state = 'on'; HOC.saleModels.on.push(next.key); mark('model on its pedestal', next.key); perfFirst.push(next.key);
    }
  }
  await pause(120);                                              // a beat between two cars joining (UC-32.2: never two in one frame)
  modelQ.busy = false; pumpModels();
}
function captionTex(text) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 96; const g = c.getContext('2d');
  g.fillStyle = 'rgba(10,10,10,.8)'; g.fillRect(0, 0, 1024, 96); g.fillStyle = PAL.soft; g.font = '700 46px "Chakra Petch", sans-serif'; g.textAlign = 'center'; g.fillText(text, 512, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// the car's own first listing photo (UC-18: the dealer's image server, which serves it to any page: Access-Control-Allow-Origin *)
function photoCard(key) {
  const ph = PHOTOS.cars[key] && PHOTOS.cars[key].photos[0];
  const caption = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.41), new THREE.MeshBasicNodeMaterial({ map: captionTex('3D model on its way'), transparent: true, side: THREE.DoubleSide }));
  caption.position.set(0, 0.62, 0.02);
  if (!ph) return { card: null, caption };                       // UC-32.1a: no photo, the line alone
  const tex = new THREE.TextureLoader().setCrossOrigin('anonymous').load(ph.full, undefined, undefined, () => reportError(new Error('the listing photo did not load: ' + ph.full)));
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const card = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 3.3), new THREE.MeshBasicNodeMaterial({ map: tex, side: THREE.DoubleSide }));   // both faces: across the ring it is seen from behind
  card.position.set(0, 2.5, 0); card.name = 'photo_' + key;
  return { card, caption };
}
await fontsReady; mark('fonts ready');                    // the panels below are drawn in the face
// UC-44.1 the lot's own cars' parts, every file at once (buildCar below asks for a car's parts one after another, each once the one
// before has arrived and been unpacked; their bytes were asked for at the top: lotOwnBytes); the cars for sale only once these are in
const lotOwn = lotOwnBytes.then(() => Promise.all(lotOwnUrls(SHOW).map(loadGlb)));
lotOwn.then(() => { modelQ.lotOwnIn = true; pumpDownloads(); }, lotFailed);   // a part that fails fails the lot itself: buildCar awaits the same promise
loadStage(ONLY.on ? 'open' : 'build');                                       // UC-48: the bytes are in or coming; the stands and the cars are built
const signStands = [];                                  // the slides with a sign and no pedestal: their stand is a model once it is in
for (let i = 0; i < (ONLY.on ? 0 : LOT.length); i++) {
  const def = LOT[i];
  const a = (i / LOT.length) * Math.PI * 2;
  const stand = new THREE.Group();
  stand.position.set(Math.sin(a) * RING, 0, Math.cos(a) * RING);
  stand.rotation.y = a;
  const car = def.kind === 'car' ? carEntry(def.car) : null;
  const onPed = car || def.kind === 'listing' || def.kind === 'unlisted';       // a slide with a pedestal (a car, or a car for sale)
  const saleKey = def.kind === 'listing' ? def.listing.key : def.kind === 'unlisted' ? def.unlisted.key : null;
  if (saleKey) def.model = modelOf(saleKey);   // UC-8.3: a model of THAT car, or none; looked up before its panel says which
  const tints = [];                                                     // UC-44.3 the colours the light's focus dims: [colour, its full value, its dim level] (lightSlides)
  const tint = (col, dim) => tints.push([col, col.clone(), dim]);
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(onPed ? 5.0 : 6.2, onPed ? 2.8 : 3.5), new THREE.MeshBasicNodeMaterial({ map: car || !onPed ? panelTexture(def, car) : salePanel(def) }));   // UC-44.3 dimmed through its own colour (lightSlides)
  panel.position.set(0, onPed ? 4.0 : 2.6, onPed ? -4.2 : 0);
  stand.add(panel);
  let turn = null, spot = null, photo = null;
  if (onPed) {
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.3, 0.3, 64), new THREE.MeshStandardNodeMaterial({ color: 0x14161a, roughness: 0.45, metalness: 0.3 }));
    ped.position.y = 0.15; ped.receiveShadow = true; stand.add(ped);
    const top = new THREE.Mesh(new THREE.CircleGeometry(3.1, 64), tops.material);
    top.rotation.x = -Math.PI / 2; top.position.y = 0.301; top.receiveShadow = true; stand.add(top);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.03, 8, 128), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(PAL.accent).multiplyScalar(8) }));   // glowMaterial's accent x 8, as a colour the focus can dim
    tint(rim.material.color, LIGHT.RIM_DIM);
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.31; stand.add(rim);
    spot = new THREE.SpotLight(0xffffff, SPOT_I, 18, 0.55, 0.6, 1.6);
    spot.position.set(0, 9, 3); spot.target.position.set(0, 0.6, 0); stand.add(spot, spot.target);
    const beam = lightBeam(spot.position, spot.target.position, 3.4, 0xfff4e6, 0.09); stand.add(beam);   // its beam in the air (fx.js)
    tint(beam.material.color, LIGHT.SPOT_DIM);
    turn = new THREE.Group();
    if (car) {
      const { group } = await buildCar(car);
      batchStatic(THREE, group);                                   // GFX 11-08: on the lot nothing of it moves but the turntable (batch.js)
      if (car.drivable) turn.position.y = 0.3 - Math.min(...car.wheels.map((w) => w.bone_location[2] - w.radius)) / 100;   // wheels on the pedestal
      else turn.position.y = 0.3 - (car.bounds_cm.origin[2] - car.bounds_cm.box_extent[2]) / 100;
      turn.add(group);
    } else {
      // UC-8.3a: none, and the panel says so. A model loads behind the lot (about 4-6 MB each, seven of them): the lot opens at
      // once and each car rolls onto its pedestal as it arrives; a model that fails is a page error, never a silent empty pedestal
      if (def.model) {
        turn.position.y = 0.3; HOC.saleModels.want.push(saleKey);
        const { card, caption } = photoCard(saleKey);
        if (card) stand.add(card); stand.add(caption); photo = card;   // UC-44.3 framed with the pedestal until the model joins
        modelQ.items.push({ i, key: saleKey, turn, stand, card, caption, state: 'wait', model: def.model, ready: null });   // UC-44.1: fetched by pumpDownloads
      } else { turn.add(soonSign()); HOC.saleModels.soon.push(saleKey); }   // UC-26: the empty pedestal says why
    }
    stand.add(turn);
  } else {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.12, 0.9), plinthMaterial(0x14161a, PAL.accent));   // UC-44.3 (fx.js): dark, its front edge lit
    tint(plinth.material.emissive, LIGHT.RIM_DIM);
    plinth.position.set(0, 0.06, 0); stand.add(plinth);
    signStands.push({ stand, plinth, tints });
  }
  show.scene.add(stand);
  tint(panel.material.color, LIGHT.SIGN_DIM);
  show.slides.push({ def, car, stand, turn, angle: a, spot, photo, tints, signH: onPed ? 0 : 3.5 });   // signH: a sign slide's sign, framed (UC-44.3)
}
// GFX 11-08 (lot_focus.js): the tops' reflection draws only the slides near the one in view; on once the lot is warmed
const lotFocus = ONLY.on ? { update() {} } : makeLotFocus(THREE, { renderer, light: key, reflector: tops.reflector, planeY: tops.target.position.y, scene: show.scene, stands: show.slides.map((s) => s.stand) });
window.HOC.lotFocus = lotFocus;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SIMS = new Set(GHOSTS.ghosts.map((g) => g.car));
// ---------------------------------------------------------------- the salesperson's tools (UC-11): leaders, compare, share, QR, kiosk
const LOT_CARS = lotCars(LISTINGS, SALE_SPECS, GHOSTS, { money: (v) => money(v, 'CAD'), time: (v) => Rules.formatTime(v, RULES) });
const carLink = (key) => location.origin + location.pathname + '#car=' + key;
function openCompare(focus) {
  $('cmpbody').innerHTML = compareHTML(LOT_CARS, focus) + priceVsPace(LOT_CARS, focus, PAL.accent);
  $('compare').hidden = false; $('cmpclose').focus();
}
$('cmpclose').addEventListener('click', () => { $('compare').hidden = true; });
$('compare').addEventListener('click', (e) => { if (e.target.id === 'compare') $('compare').hidden = true; });
async function shareCar(key, btn) {
  const url = carLink(key), title = (LOT_CARS.find((c) => c.key === key) || {}).title;
  if (navigator.share) { try { await navigator.share({ title: title + ' · 3D car lot demo (concept)', url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  await navigator.clipboard.writeText(url);
  btn.textContent = 'Link copied'; setTimeout(() => { btn.innerHTML = svgIcon('link', 16) + ' Share this car'; }, 2200);
}
async function openAR(key, title) {
  const m = modelOf(key); if (!m) return;
  if (!customElements.get('model-viewer')) await import('model-viewer');
  const t = title || LOT_CARS.find((c) => c.key === key).title;
  $('arbody').innerHTML = '<model-viewer src="data/meshes/' + esc(m.glb) + '" alt="' + esc(t) + ', 3D model" ar ar-modes="webxr scene-viewer quick-look" ar-scale="fixed" camera-controls auto-rotate shadow-intensity="1" exposure="1.1" environment-image="neutral"><button slot="ar-button" class="act">See it in your driveway</button></model-viewer>' +
    '<p class="cmpnote">' + esc(t) + ' at its real length (' + esc(String(m.length_m.value)) + ' m, ' + esc(m.length_m.src) + '). On a phone, the button puts it in your driveway; on a computer, drag to turn it.</p>';
  $('ar').hidden = false; $('arclose').focus();
}
$('arclose').addEventListener('click', () => { $('ar').hidden = true; $('arbody').innerHTML = ''; });
async function drawQR(key, el) {                          // a QR code of the car's own link, for a buyer's phone (qrcode-generator, MIT)
  const { default: qrcode } = await import('qrcode-generator');
  const q = qrcode(0, 'M'); q.addData(carLink(key)); q.make();
  el.innerHTML = q.createSvgTag({ cellSize: 3, margin: 2, scalable: true }) + '<span>Scan for this car</span>';
}
let pendingGhost = null;                                  // the ghost a 'Race its ghost' press asked for (localStorage may be off)
function saleCard(s, card) {
  const d = s.def;
  if (d.kind === 'unlisted') {
    card.innerHTML = '<p class="kick">In the showroom · not listed online</p><h2>' + svgIcon('tag', 22) + 'Linden S7</h2>' +
      '<p>the dealer lists no Linden S7 on ' + esc(readDay) + ', so this page shows no price for it: it never types one in.</p>' +
      '<div class="acts">' + (d.model ? '<button class="pick2" id="aropen">' + svgIcon('lot', 16) + ' In your driveway (AR)</button>' : '') +
      '<a class="act" href="details.html#car=' + esc(d.unlisted.key) + '">Full details</a></div>' +      // UC-16.1: the car's own page (details.js)
      (d.model ? '' : '<p class="soon">' + SOON + '</p>') +   // UC-26
      '<div id="srcline">' + (d.model ? '3D model: ' + esc(d.model.src) + ' Length: ' + esc(d.model.length_m.src) + '<br>' : '') +
      d.unlisted.searched.map(esc).join('<br>') + '</div>' + knownSpecsHTML(d.unlisted.key, REVIEWS) + dragyHUD(d.unlisted.key, DRAGY, 'card') + knowHTML(d.unlisted.key, REVIEWS, RECALLS);
    card.querySelectorAll('button.src').forEach((b) => b.addEventListener('click', () => { $('srcline').textContent = b.title; }));
    if ($('aropen')) $('aropen').addEventListener('click', () => openAR(d.unlisted.key, 'Linden S7'));
    return;
  }
  const l = d.listing;
  const row = (label, f, fmt) => '<dt>' + esc(label) + '</dt><dd>' + (V(f) === null ? '<span class="abs" title="' + esc(f.why) + '">not listed</span>' : esc(fmt ? fmt(V(f)) : V(f))) + '</dd>';
  const leads = leadsFor(l.key, LOT_CARS);
  card.innerHTML = '<p class="kick">For sale · ' + esc(V(l.city)) + (V(l.store) !== V(l.city) ? ' · ' + esc(V(l.store)) : '') + ' store</p><h2>' + esc(saleTitle(l)) + '</h2>' +
    (leads.length ? '<div class="leads" title="Best of the ' + LOT_CARS.length + ' cars for sale on this lot, from their published figures and simulated laps">' + leads.map((x) => '<span>' + esc(x) + '</span>').join('') + '</div>' : '') +
    (V(l.trim) ? '<div class="sub">' + esc(V(l.trim)) + '</div>' : '') + (modelOf(l.key) ? '' : '<p class="soon">' + SOON + '</p>') + '<div class="price">' + (V(l.price) !== null ? esc(money(V(l.price), V(l.currency))) : 'Price not listed') + '<small>as listed by the dealer, ' + esc(readDay) + '</small></div>' +
    '<dl>' + row('Kilometres', l.km, (v) => v.toLocaleString('en-CA') + ' km') + row('Engine', l.engine) + row('Colour', COLOURS.cars[l.key] || l.colour) + row('Interior', l.interior) +
    row('VIN', l.vin) + row('Stock', l.stock) + '</dl>' +
    specRows(l.key) + simLine(l.key) +
    '<div class="acts">' + (modelOf(l.key) && SIMS.has(l.key) ? '<button class="act go" data-drag="' + l.key + '">Drag race it</button><button class="act" data-drive="' + l.key + '">Lap the track</button>' : '') +
    (GHOSTS.ghosts.some((g) => g.car === l.key) ? '<button class="act" data-race="' + l.key + '">Race its ghost</button>' : '') +
    '<a class="act" href="' + esc(l.url) + '" target="_blank" rel="noopener">' + svgIcon('link', 16) + ' See the listing</a>' +
    '<a class="act" href="details.html#car=' + esc(l.key) + '">Full details</a>' +      // UC-16.1: the car's own page (details.js)
    (modelOf(l.key) && modelOf(l.key).interior ? '<a class="act" href="details.html#car=' + esc(l.key) + '&inside">Look inside</a>' : '') + '</div>' +   // UC-17: a model with a cabin
    '<div class="sell"><button class="pick2" id="cmpopen">' + svgIcon('numbers', 16) + ' Compare the lot</button><button class="pick2" id="share">' + svgIcon('link', 16) + ' Share this car</button>' +
    (modelOf(l.key) ? '<button class="pick2" id="aropen">' + svgIcon('lot', 16) + ' In your driveway (AR)</button>' : '') + '</div>' +
    photoStrip(l.key) +
    dragyHUD(l.key, DRAGY, 'card') + knowHTML(l.key, REVIEWS, RECALLS) +
    '<div class="qr" id="qr"></div>' +
    '<div id="srcline">' + (d.model ? '3D model: ' + esc(d.model.src) : '3D model not made yet.') + ' Listing: ' + esc(l.name.src) + '</div>';
  card.querySelectorAll('button.src').forEach((b) => b.addEventListener('click', () => { $('srcline').textContent = SALE_SPECS.cars[l.key].rows[+b.dataset.k].src; }));
  card.querySelectorAll('button[data-race]').forEach((b) => b.addEventListener('click', () => {
    try { localStorage.setItem(GHOST_KEY, b.dataset.race + '.json'); } catch (e) { /* the picker still shows it in the race */ }
    pendingGhost = b.dataset.race + '.json'; startRace(carEntry('SportsCar'));
  }));
  card.querySelectorAll('button[data-drive]').forEach((b) => b.addEventListener('click', () => startRace({ name: b.dataset.drive, sim: true, drivable: true })));
  card.querySelectorAll('button[data-drag]').forEach((b) => b.addEventListener('click', () => startDrag({ name: b.dataset.drag, sim: true, drivable: true }).catch((e) => reportError(e))));   // UC-22
  $('cmpopen').addEventListener('click', () => openCompare(l.key));
  if ($('aropen')) $('aropen').addEventListener('click', () => openAR(l.key));
  $('share').addEventListener('click', (e) => shareCar(l.key, e.currentTarget));
  drawQR(l.key, $('qr'));
}
// UC-18: the car's own listing photos (data/photos.json, tools/photos.py), shown from the dealer's image server and credited;
// each opens the details page's gallery
function photoStrip(key) {
  const p = PHOTOS.cars[key];
  if (!p || !p.photos.length) return '';
  return '<p class="kick" style="margin-top:12px">This car&#39;s photos</p><div class="pstrip">' +
    p.photos.slice(0, 8).map((x, i) => '<a href="details.html#car=' + key + '" title="Listing photo ' + (i + 1) + ' of ' + p.count + '"><img loading="lazy" src="' + esc(x.thumb) + '" alt="Listing photo ' + (i + 1) + ' of ' + p.count + '"></a>').join('') +
    '</div><p class="pcred"><a href="details.html#car=' + key + '">All ' + p.count + ' photos</a> · <a href="' + esc(p.listing) + '" target="_blank" rel="noopener">' + esc(p.credit) + '</a></p>';
}
function specRows(key) {
  const sp = SALE_SPECS.cars[key];
  if (!sp || !sp.rows) return '<p class="abs">Factory figures not read yet.</p>';
  return '<p class="kick" style="margin-top:12px">Factory figures</p><dl>' + sp.rows.map((r, k) => '<dt>' + esc(r.label) + '</dt><dd>' + esc(r.value) +
    '<button class="src k-' + r.kind + '" data-k="' + k + '" title="' + r.kind + ': where this came from">' + r.kind + '</button></dd>').join('') + '</dl>';
}
function simLine(key) {
  const g = GHOSTS.ghosts.find((x) => x.car === key);
  if (!g) return '';
  const sports = GHOSTS.ghosts.find((x) => x.car === 'SportsCar');
  return '<div class="simlap"><b>' + esc(Rules.formatTime(g.lap, RULES)) + '</b><span>simulated Time Trial lap: its own weight, power, torque, gears and drag, on the template\'s tyres, the page\'s driver' +
    (sports ? ' (template Sports Car: ' + esc(Rules.formatTime(sports.lap, RULES)) + ')' : '') + '</span></div>';
}
function renderCard() {
  const s = show.slides[show.index], d = s.def, card = $('card');
  if (d.kind === 'listing' || d.kind === 'unlisted') saleCard(s, card);
  else if (s.car) {
    const e = s.car;
    const rows = e.specs.map((sp, k) => '<dt>' + esc(sp.label) + '</dt><dd>' + esc(sp.value) + (sp.unit ? ' ' + esc(sp.unit) : '') +
      '<button class="src k-' + sp.kind + '" data-k="' + k + '" title="' + sp.kind + ': where this came from">' + sp.kind + '</button></dd>').join('');
    const chosen = show.paint[e.name] ?? null;
    const sw = PAINTS.map((c, k) => '<button class="sw' + ((c.hex ?? null) === chosen ? ' on' : '') + '" data-p="' + k + '" title="' + esc(c.name) + '" aria-label="Paint: ' + esc(c.name) +
      '" style="--c:' + (c.hex ?? '#' + paint[e.name].factory.toString(16).padStart(6, '0')) + '"></button>').join('');
    card.innerHTML = '<p class="kick">' + (e.drivable ? 'On the lot · drivable' : 'On the lot · showroom only') + '</p><h2>' + esc(e.name.replace(/([a-z])([A-Z])/g, '$1 $2')) +
      '</h2><div class="sub">' + esc(e.drivable ? e.blueprint : e.mesh) + '</div><div class="paint"><span id="pname">Paint · ' + esc((PAINTS.find((c) => (c.hex ?? null) === chosen) || PAINTS[0]).name) +
      '</span><div>' + sw + '</div></div><dl>' + rows + '</dl><div id="srcline">Press a badge to see where the number came from. Drag the car to turn it.</div>' +
      '<button class="photo" id="photo" title="Save what the 3D view shows as a PNG (P)">' + svgIcon('camera', 16) + ' Save a picture</button>';
    $('photo').addEventListener('click', () => savePicture(e.name));
    card.querySelectorAll('button.src').forEach((b) => b.addEventListener('click', () => { $('srcline').textContent = e.specs[+b.dataset.k].src; }));
    card.querySelectorAll('button.sw').forEach((b) => b.addEventListener('click', () => {
      const c = PAINTS[+b.dataset.p]; show.paint[e.name] = c.hex; setPaint(e.name, c.hex);
      card.querySelectorAll('button.sw').forEach((x) => x.classList.toggle('on', x === b)); $('pname').textContent = 'Paint · ' + c.name;
    }));
  } else {
    if (d.kind === 'sale') d.picks = LISTINGS.cars.map((l) => ({ label: V(l.make), icon: 'tag', sale: l.key, sub: V(l.price) !== null ? money(V(l.price), V(l.currency)) : '' }));
    const picks = (d.picks || []).map((p) => p.sale ? '<button class="pick" data-sale="' + p.sale + '">' + svgIcon(p.icon, 26) + '<b>' + esc(p.label) + '</b><small>' + esc(p.sub) + '</small></button>' : '<button class="pick" data-car="' + p.car + '">' + svgIcon(p.icon, 30) + '<b>' + esc(p.label) + '</b><small>' + esc(p.car.replace(/([a-z])([A-Z])/g, '$1 $2')) + '</small></button>').join('');
    const pts = (d.points || []).map((q) => '<li>' + svgIcon(q.icon, 22) + '<div><b>' + esc(q.title) + '</b><span>' + esc(q.text) + '</span></div></li>').join('');
    let acts = (d.actions || []).map((a, k) => a.href ? '<a class="act" href="' + esc(a.href) + '">' + esc(a.label) + '</a>' : '<button class="act" data-a="' + k + '">' + esc(a.label) + '</button>').join('');
    if (d.drives) acts += SHOW.cars.filter((c) => c.drivable).map((c) => '<button class="act" data-car="' + c.name + '">Drive the ' + esc(c.name.replace(/([a-z])([A-Z])/g, '$1 $2')) + '</button>').join('');
    card.innerHTML = '<p class="kick">' + esc(d.kicker) + '</p><h2>' + svgIcon(d.icon, 22) + esc(d.title) + '</h2>' + (d.body || []).map((p) => '<p>' + esc(p) + '</p>').join('') +
      (pts ? '<ul class="pts">' + pts + '</ul>' : '') +
      (picks ? '<div class="picks">' + picks + '</div>' : '') + (acts ? '<div class="acts">' + acts + '</div>' : '');
    if (d.kind === 'sale') { card.insertAdjacentHTML('beforeend', '<div class="sell"><button class="pick2" id="cmpopen">' + svgIcon('numbers', 16) + ' Compare the lot</button></div>'); $('cmpopen').addEventListener('click', () => openCompare(null)); }
    card.querySelectorAll('button.pick').forEach((b) => b.addEventListener('click', () => select(show.slides.findIndex((x) =>
      b.dataset.sale ? x.def.kind === 'listing' && x.def.listing.key === b.dataset.sale : x.car && x.car.name === b.dataset.car))));
    card.querySelectorAll('button.act').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.car) { startRace(carEntry(b.dataset.car)); return; }
      const a = d.actions[+b.dataset.a];
      if (a.go) select(show.index + a.go);
      if (a.drive) startRace(carEntry(show.lastCar));
    }));
  }
  const sale = d.kind === 'listing' || d.kind === 'unlisted';
  const saleDrive = d.kind === 'listing' && modelOf(d.listing.key) && SIMS.has(d.listing.key);
  const drivable = sale ? !!saleDrive : s.car ? s.car.drivable : s.def.kind === 'drive';
  const sign = !sale && !s.car && s.def.kind !== 'drive';             // a sign (the opening screen): TEST DRIVE goes to a car you can drive
  $('drive').disabled = !drivable && !sign;
  $('drive').textContent = sale && !saleDrive ? 'FOR SALE' : sale ? 'DRAG RACE' : s.car && !s.car.drivable ? 'SHOWROOM ONLY' : 'TEST DRIVE';
  $('drive').title = sign ? 'Go to a car you can drive' : drivable ? 'Race the Time Trial lap in ' + (s.car ? s.car.name : show.lastCar) : 'This car is a static mesh in Unreal: nothing to drive';
  $('pos').textContent = (show.index + 1) + ' / ' + show.slides.length;
  card.classList.remove('in'); void card.offsetWidth; card.classList.add('in');
}
function select(i) {
  if (ONLY.on) return;                                   // no lot, no slides
  show.index = (i + show.slides.length) % show.slides.length;
  const s = show.slides[show.index];
  const h = s.def.kind === 'listing' ? '#car=' + s.def.listing.key : s.def.kind === 'unlisted' ? '#car=' + s.def.unlisted.key : KIOSK ? '#kiosk' : '';
  if (location.hash !== h) history.replaceState(null, '', location.pathname + location.search + h);
  if (s.car && s.car.drivable) show.lastCar = s.car.name;
  let d = s.angle - show.targetAngle;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  show.targetAngle += d;
  renderCard();
  pumpModels();                                          // UC-32.3: the queue reorders round the car now on show
}
$('prev').onclick = () => select(show.index - 1);
$('next').onclick = () => select(show.index + 1);
$('drive').onclick = () => {
  const s = show.slides[show.index];
  if (s.def.kind === 'listing') { startDrag({ name: s.def.listing.key, sim: true, drivable: true }).catch((e) => reportError(e)); return; }   // UC-23.1: a car for sale races the strip
  if (!s.car && s.def.kind !== 'drive') { select(show.slides.findIndex((x) => x.car && x.car.drivable)); return; }
  startRace(s.car ? s.car : carEntry(show.lastCar));
};
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
canvas.addEventListener('click', (ev) => {
  if (suppressClick) { suppressClick = false; return; }
  if (mode !== 'show') return;
  ndc.set((ev.clientX / innerWidth) * 2 - 1, -(ev.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, showCam);
  const hit = ray.intersectObjects(show.slides.map((c) => c.stand), true)[0];
  if (hit) { const i = show.slides.findIndex((c) => { let o = hit.object; while (o) { if (o === c.stand) return true; o = o.parent; } return false; }); if (i >= 0 && i !== show.index) select(i); }
});
let dragX = null;
canvas.addEventListener('pointerdown', (e) => {
  dragX = e.clientX; show.drag = null;
  const s = show.slides[show.index];
  if (mode !== 'show' || !s || !s.turn) return;
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, showCam);
  if (ray.intersectObject(s.turn, true).length) { show.drag = { x: e.clientX, rot: s.turn.rotation.y, moved: false }; canvas.setPointerCapture(e.pointerId); }
});
canvas.addEventListener('pointermove', (e) => {
  if (!show.drag || !show.slides[show.index]) return;
  const dx = e.clientX - show.drag.x;
  if (Math.abs(dx) > 4) show.drag.moved = true;
  show.slides[show.index].turn.rotation.y = show.drag.rot + dx * 0.012; show.holdSpin = 4;
});
canvas.addEventListener('pointerup', (e) => {
  if (show.drag) { if (show.drag.moved) suppressClick = true; show.drag = null; dragX = null; return; }
  if (mode === 'show' && dragX !== null && Math.abs(e.clientX - dragX) > 60) { select(show.index + (e.clientX < dragX ? 1 : -1)); suppressClick = true; }
  dragX = null;
});
let suppressClick = false;
window.HOC.show = show;
window.HOC.autopilot = () => { race.auto = AI.makeDriver(trackView.line, race.v); };   // the page check drives a lap with the sim's driver
// the page check drives a lap's RULES without driving skill: it puts the car in each gate in turn (the rules decide the rest)
window.HOC.teleport = (i) => { const p = trackView.gateGroundUe[i]; Chaos.resetVehicle(race.v, [p[0], p[1], p[2] + 60], TRACK.gates[i].yaw_deg + 90); };
window.HOC.carScreen = () => {                           // the current car's centre on screen, CSS px (page check: drag-turn)
  const t = show.slides[show.index] && show.slides[show.index].turn; if (!t) return null;
  const p = new THREE.Vector3(0, 0.6, 0); t.localToWorld(p); p.project(showCam);
  return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight];
};

const padMenu = { prev: {} };
function padShow() {                                    // edges only: one press, one slide
  if (ONLY.on) return;
  const p = readPadRaw(); if (!p) return;
  const on = { left: p.buttons[14]?.pressed || p.axes[0] < -0.5, right: p.buttons[15]?.pressed || p.axes[0] > 0.5, a: p.buttons[0]?.pressed };
  if (on.left && !padMenu.prev.left) select(show.index - 1);
  if (on.right && !padMenu.prev.right) select(show.index + 1);
  if (on.a && !padMenu.prev.a && !$('drive').disabled) $('drive').click();
  padMenu.prev = on;
}
let intro = REDUCED ? 1 : 0;
const ease = (t) => 1 - Math.pow(1 - t, 3);

// ---------------------------------------------------------------- walking the lot (UC-28, walk.js): the lot's own camera at a standing
// eye height, among the same pedestals; the pedestals' radius is the one built above (CylinderGeometry 3.3 at its foot)
const PED_R = 3.3;
const walk = { w: null, faced: -1, lastFaced: -1, stick: { x: 0, y: 0 }, dyaw: 0, dpitch: 0, look: null, move: null, fov: 40 };
const walkTargets = () => show.slides.map((c) => (c.turn && (c.car || c.def.model) ? { x: c.stand.position.x, z: c.stand.position.z } : null));
const walkObstacles = () => show.slides.filter((c) => c.turn).map((c) => ({ x: c.stand.position.x, z: c.stand.position.z, r: PED_R }));
function slideName(i) {
  const d = show.slides[i].def;
  if (d.kind === 'listing') { const l = d.listing; return '<b>' + esc(saleTitle(l)) + '</b>' + (V(l.price) !== null ? ' · ' + esc(money(V(l.price), V(l.currency))) : ''); }
  if (d.kind === 'unlisted') return '<b>' + esc(saleTitle(d.unlisted)) + '</b>';
  return '<b>' + esc(show.slides[i].car ? show.slides[i].car.name : '') + '</b> · Unreal Engine 5.7 template car';
}
function startWalk() {
  if (mode !== 'show') return;
  const a = show.slides[show.index].angle, out = RING + 7.5;           // just outside the ring, facing the car on show
  walk.w = makeWalker(Math.sin(a) * out, Math.cos(a) * out, a);
  walk.fov = showCam.fov; showCam.fov = 70; showCam.clearViewOffset(); showCam.updateProjectionMatrix();   // UC-44.3: no lens shift on foot
  walk.faced = -1; walk.lastFaced = show.index; walk.stick = { x: 0, y: 0 }; keys.clear();
  mode = 'walk'; document.body.classList.add('walking'); $('walkhud').hidden = false; $('walklabel').hidden = true;
}
function endWalk(open) {
  showCam.fov = walk.fov; showCam.updateProjectionMatrix();
  mode = 'show'; document.body.classList.remove('walking'); $('walkhud').hidden = true; $('walklabel').hidden = true; keys.clear();
  intro = 1; select(open >= 0 ? open : walk.lastFaced);                // UC-28.3 / 28.4: that car's card, or the one last looked at
}
function tickWalk(dt) {
  const k = (c) => keys.has(c);
  const fwd = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0) - walk.stick.y;
  const side = (k('KeyD') ? 1 : 0) - (k('KeyA') ? 1 : 0) + walk.stick.x;
  const turn = ((k('ArrowLeft') ? 1 : 0) - (k('ArrowRight') ? 1 : 0)) * 1.8 * dt;   // AUTHORED: a turn of about 100 degrees a second
  stepWalker(walk.w, { fwd, side, fast: k('ShiftLeft') || k('ShiftRight'), turn: turn + walk.dyaw, lift: walk.dpitch }, dt, walkObstacles(), { r: RING + 16 });
  walk.dyaw = 0; walk.dpitch = 0;
  showCam.position.set(walk.w.x, EYE_M, walk.w.z);
  showCam.rotation.set(walk.w.pitch, walk.w.yaw, 0, 'YXZ');
  const i = facing(walk.w, walkTargets());
  lotFocus.update(walk.w.x, walk.w.z, true);                             // GFX 11-08: a walker can look across the ring: nothing culled
  lightSlides(1);                                                        // UC-44.3: every stand lit for a walker
  if (i !== walk.faced) {
    walk.faced = i; if (i >= 0) { walk.lastFaced = i; const d = show.slides[i].def; if (d.kind === 'listing' || d.kind === 'unlisted') wantModel((d.listing || d.unlisted).key); }   // UC-32.3
    const el = $('walklabel'); el.hidden = i < 0;
    if (i >= 0) el.innerHTML = slideName(i) + '<span>' + (matchMedia('(pointer:coarse)').matches ? 'Tap to see this car' : 'Enter: see this car') + '</span>';
  }
  showPost.render(); lotDrawn.frame = renderer.info.frame;               // UC-44.2: a frame of the lot (a joining car warms in it)
}
$('walk').onclick = () => startWalk();
$('walkexit').onclick = () => endWalk(-1);
$('walklabel').onclick = () => { if (walk.faced >= 0) endWalk(walk.faced); };
// looking: a drag (a mouse anywhere, a finger on the right half); walking on a phone: a finger on the left half is a thumb stick
canvas.addEventListener('pointerdown', (e) => {
  if (mode !== 'walk') return;
  if (e.pointerType === 'touch' && e.clientX < innerWidth / 2) walk.move = { id: e.pointerId, x: e.clientX, y: e.clientY };
  else walk.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (mode !== 'walk') return;
  if (walk.look && e.pointerId === walk.look.id) { walk.dyaw -= (e.clientX - walk.look.x) * 0.005; walk.dpitch -= (e.clientY - walk.look.y) * 0.004; walk.look.x = e.clientX; walk.look.y = e.clientY; }
  if (walk.move && e.pointerId === walk.move.id) walk.stick = { x: Math.max(-1, Math.min(1, (e.clientX - walk.move.x) / 60)), y: Math.max(-1, Math.min(1, (e.clientY - walk.move.y) / 60)) };
});
const walkUp = (e) => { if (walk.look && e.pointerId === walk.look.id) walk.look = null; if (walk.move && e.pointerId === walk.move.id) { walk.move = null; walk.stick = { x: 0, y: 0 }; } };
canvas.addEventListener('pointerup', walkUp); canvas.addEventListener('pointercancel', walkUp);
window.HOC.walk = walk; window.HOC.startWalk = startWalk; window.HOC.walkTick = (dt) => tickWalk(dt);   // the page check steps the walk by its own clock
// UC-44.3 the panels' boxes (the header's row, the card, the nav's row, the footer, the sales chat, the WebGL note), read off the page
// only when one changes, and the rectangles they leave free (lot_frame.js); the chat is another script's (sales_chat.js): a page
// without it has one panel fewer
const lotFrame = { rects: null, s: 1, dx: 0, dy: 0, last: null };
window.HOC.lotFrame = lotFrame;                             // the page check and devtools: the last fit (UC-44.3)
function readPanels() {
  const box = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 ? [r.left, r.top, r.right, r.bottom] : null; };   // hidden: no size
  const boxes = {}, put = (k, e) => { const b = e && box(e); if (b) boxes[k] = b; };
  document.querySelectorAll('header > *').forEach((e, i) => put('header:' + i, e));
  document.querySelectorAll('#showroom .nav > *').forEach((e, i) => put('nav:' + i, e));
  for (const id of ['card', 'foot', 'gpunote']) put(id, $(id));
  put('chat', document.querySelector('#salechat'));
  lotFrame.rects = freeRects({ w: innerWidth, h: innerHeight }, mergeGroups(boxes), FRAME.GAP);
}
const panelWatch = new ResizeObserver(() => { lotFrame.rects = null; });
for (const e of [document.querySelector('header'), $('card'), document.querySelector('#showroom .nav'), $('foot'), $('gpunote'), document.querySelector('#salechat')]) if (e) panelWatch.observe(e);
addEventListener('resize', () => { lotFrame.rects = null; });
// the slide's subject on screen (CSS px) under the authored camera: a pedestal and what stands on it (a cylinder round the
// pedestal, as tall as its car, so the box does not breathe as the turntable turns), or a sign slide's sign; null when a point is
// behind the camera (nothing to frame)
const SUBJ = Array.from({ length: 16 }, () => new THREE.Vector3()), subBox = new THREE.Box3();
function subjectRect(c) {
  let n = 0;
  if (c.turn) {
    subBox.setFromObject(c.turn);
    const top = Math.max(0.3, subBox.isEmpty() ? 0 : subBox.max.y, c.photo && c.photo.parent ? c.photo.position.y + 1.65 : 0);   // photoCard: 3.3 m tall at 2.5
    for (let k = 0; k < 8; k++) for (const y of [0, top]) SUBJ[n++].set(Math.sin(k * Math.PI / 4) * PED_R, y, Math.cos(k * Math.PI / 4) * PED_R);
  } else for (const x of [-3.1, 3.1]) for (const y of [2.6 - c.signH / 2, 2.6 + c.signH / 2]) SUBJ[n++].set(x, y, 0);   // the sign: 6.2 m wide at 2.6 (the stand loop)
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let k = 0; k < n; k++) {
    const p = c.stand.localToWorld(SUBJ[k]).project(showCam);
    if (p.z > 1 || p.z < -1) return null;
    const x = (p.x + 1) / 2 * innerWidth, y = (1 - p.y) / 2 * innerHeight;
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  return [x0, y0, x1, y1];
}
// the authored camera pulled back by 1 / s from what it looks at, and the picture shifted (dx, dy) px by a lens shift (the pose, the
// ring behind and the light stay the authored ones); the intro flies in unframed and lands framed (weight e). AUTHORED: it settles in
// about a second; with Motion off it moves at once (no animated zoom)
function frameSubject(dt, e, still, target) {
  showCam.clearViewOffset(); showCam.updateMatrixWorld();
  if (!lotFrame.rects) readPanels();
  const sub = e > 0 ? subjectRect(show.slides[show.index]) : null;
  lotFrame.sub = sub;                                       // the page check and devtools: what was framed
  const f = lotFrame.last = sub ? fitSubject(sub, lotFrame.rects, { w: innerWidth, h: innerHeight }) : { s: 1, dx: 0, dy: 0, fits: false };
  const k = still ? 1 : Math.min(1, dt * 3);
  lotFrame.s += (1 + (f.s - 1) * e - lotFrame.s) * k; lotFrame.dx += (f.dx * e - lotFrame.dx) * k; lotFrame.dy += (f.dy * e - lotFrame.dy) * k;
  showCam.position.sub(target).divideScalar(lotFrame.s).add(target);
  if (Math.abs(lotFrame.dx) > 0.5 || Math.abs(lotFrame.dy) > 0.5) showCam.setViewOffset(innerWidth, innerHeight, -lotFrame.dx, -lotFrame.dy, innerWidth, innerHeight);
}
// UC-44.3 the light follows the slide in view (lot_light.js): its spot, beam, rim and sign full, the others dimmed; whole (0..1) lifts
// every stand back up (the intro's fly-in, walking the lot)
const litAt = { angle: NaN, whole: NaN };
function lightSlides(whole) {
  // the camera at rest: nothing to change. MEASURED (lot pass, profile_lot.py, the Ghost's slide): writing the levels every frame
  // re-uploaded 13 lights' and about 50 materials' uniforms every frame, since show.angle creeps toward its target forever.
  // AUTHORED: 1e-4 rad is 3 mm of the camera's travel round the ring
  if (Math.abs(show.angle - litAt.angle) < 1e-4 && whole === litAt.whole) return;
  litAt.angle = show.angle; litAt.whole = whole;
  const sp = 2 * Math.PI / show.slides.length;
  for (const c of show.slides) {
    const w = focusWeight(c.angle, show.angle, sp);
    for (const [col, full, dim] of c.tints) col.copy(full).multiplyScalar(level(w, dim, whole));   // the materials' own colours: no extra uniform
    if (c.spot) c.spot.intensity = SPOT_I * level(w, LIGHT.SPOT_DIM, whole);
  }
}
const showTarget = new THREE.Vector3();
function tickShow(dt) {
  if (ONLY.on) return;
  show.angle += (show.targetAngle - show.angle) * Math.min(1, dt * 2.6);
  intro = Math.min(1, intro + dt / 3.2);
  const aspect = innerWidth / innerHeight;
  const a = show.angle, R = RING + 10.5 * (aspect < 1 ? Math.min(2.2, 0.85 / aspect) : 1);   // portrait: back off so the slide fits the width
  const still = REDUCED || !MOTION.on;                       // UC-44 alternates: the OS's reduced motion or the Motion pill off: no sway
  const bob = still ? 0 : Math.sin(performance.now() / 2400) * 0.12;
  const e = ease(intro), sweep = (1 - e) * 1.4;              // the intro: down from above the lot, swinging in
  const ea = a - sweep, Rr = R + (1 - e) * 26;
  const lift = aspect < 1 ? 1.4 : 0, aim = aspect < 1 ? 0.2 : 1.6;   // portrait: look down on the car a little more
  showCam.position.set(Math.sin(ea) * Rr, 2.5 + lift + bob + (1 - e) * 24, Math.cos(ea) * Rr);
  showTarget.set(Math.sin(a) * RING * e, aim - (1 - e) * aim, Math.cos(a) * RING * e);
  showCam.lookAt(showTarget);
  frameSubject(dt, e, still, showTarget);                    // UC-44.3 (lot_frame.js): replaces the 1.6 m step left over 900 px wide
  show.holdSpin = Math.max(0, show.holdSpin - dt);             // a drag holds the turntable for a few seconds
  show.slides.forEach((c, i) => { if (c.turn && i === show.index && !show.drag && show.holdSpin === 0) c.turn.rotation.y += dt * 0.35; });
  lightSlides(1 - e);                                         // UC-44.3: every stand lit while the intro flies in, then the one in view
  lotFocus.update(Math.sin(show.angle) * RING, Math.cos(show.angle) * RING, e < 1);   // GFX 11-08: the slide the camera is turned to; the whole ring while the intro flies in
  showPost.render(); lotDrawn.frame = renderer.info.frame;               // UC-44.2: a frame of the lot (a joining car warms in it)
}

// ---------------------------------------------------------------- the Time Trial (UC-2.1..2.5)
let race = null;
// dragrace/frame_check.py: the track's build is long stretches of script, and a frame that holds one is a hitch on the loading screen; so it is cut:
// a frame between its sections, and the ground's loops give the frame back every SLICE_MS (the build takes as long, the screen stays alive)
const LPs = (k, f) => { if (window.LP) window.LP.set(k, f); }, LPstart = (k) => { if (window.LP) window.LP.start(k); };   // the loading number (index.html LP): a step's share of it
const SLICE_MS = 6;
const nextFrame = () => new Promise((res) => requestAnimationFrame(() => res()));
const slicer = () => { let t = performance.now(); return async () => { if (performance.now() - t > SLICE_MS) { await nextFrame(); t = performance.now(); } }; };
async function buildTrack(stripOnly = false) {   // stripOnly (?drag=only): the sky, sun and haze only; the circuit is never drawn there
  LPstart('sky'); const scene = new THREE.Scene();
  // the sun: Unreal's DirectionalLight shines along its rotator's X axis (READ: track actors)
  const L = (await fetchJson('track_lights.json')).directional;
  const dir = toThreePoint(rotatorAxes(L.rotation)[0].map((v) => v * 100));
  LPs('sky', 0.25);
  const gcol = TRACK.landscape_material.ground_col;
  const baked = probeFile && loadBakedProbe(await probeFile, NIGHT_ON ? { key: NIGHT_PROBE_KEY } : { dir: dir.map((v) => +v.toFixed(5)), gain: 0.32, ground: gcol });   // null: another sun, ground or gain than it was baked from, or the file is missing: built as before
  mark('bt probe', baked ? 'baked' : 'built');
  const sky = NIGHT_ON ? { mesh: nightSky(THREE, scene), env: null } : physicalSky(renderer, dir, 0.32, gcol, baked);   // fx.js; see AUTHORED: sky; UC-37.2 the ground in the probe   // ?night: no scattering sky is built at all
  if (!NIGHT_ON) { sky.mesh.name = 'page-sky'; sky.mesh.frustumCulled = false; sky.mesh.renderOrder = -1; scene.add(sky.mesh); }
  mark('bt sky'); LPs('sky', 0.6); await nextFrame();
  if (!NIGHT_ON) {   // 12-23 day v2: a few soft clouds in a ring high above the strip (sprites, no assets)
    const c = document.createElement('canvas'); c.width = c.height = 128; const g2 = c.getContext('2d'); const gr = g2.createRadialGradient(64, 64, 4, 64, 64, 62);
    gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.5, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, 128, 128);
    const ct = new THREE.CanvasTexture(c); let sd = 7; const rd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const clouds = new THREE.Group(); clouds.name = 'page-clouds';
    for (let i = 0; i < 26; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ct, transparent: true, depthWrite: false, fog: false, opacity: 0.85 })); const a2 = rd() * Math.PI * 2, rr = 900 + rd() * 900;
      sp.position.set(Math.cos(a2) * rr, 280 + rd() * 260, Math.sin(a2) * rr); sp.scale.set(420 + rd() * 520, 150 + rd() * 120, 1); sp.renderOrder = -1; clouds.add(sp); }
    scene.add(clouds); scene.userData.clouds = clouds;
  }
  scene.environment = sky.env; scene.environmentIntensity = 1.05;
  scene.fog = new THREE.Fog(0xcfe2f4, 380, 3000);                         // haze, lighter and further (12-23 day v2: the picture was grey)                           // haze (AUTHORED): distance reads as distance
  const hemi = new THREE.HemisphereLight(0xd6e6ff, 0x6a6052, 0.95); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffecc8, 4.4);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 400 });
  scene.add(sun, sun.target);
  if (NIGHT_ON) night(THREE, renderer, scene, sun, hemi, { probe: baked || { env: buildNightProbe(THREE, renderer) } });   // ?night
  if (stripOnly) {   // 12-23 ?drag=only: the strip runs on drag.js flatStrip (z = 0) and hides the landscape, the road glb, the gates and the dressing (setDragScene), so none of their 9 MB is fetched or built
    const none = () => { const o = new THREE.Group(); o.visible = false; scene.add(o); return o; };   // the parts setDragScene() switches, empty
    LPs('sky', 1);
    return { scene, sun, sunDir: dir, gates: none(), sky: sky.mesh, marker: none(), chev: new THREE.Object3D(), skids: makeSkids(scene), gateGround: [], ground: none(), track: none() };
  }
  // the ground: the traced heights and normals, coloured by M_Landscape's own graph (data/track.json landscape_material)
  const G = TRACK.ground.grid, M = TRACK.landscape_material;
  const H = new Float32Array(await fetchBin('ground_height.bin')), N = new Float32Array(await fetchBin('ground_normal.bin')); mark('bt ground bins');
  const n = G.nx * G.ny, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  const give = slicer();
  for (let j = 0; j < G.ny; j++) { await give(); for (let i = 0; i < G.nx; i++) {
    const k = j * G.nx + i;
    const p = toThreePoint([G.origin_cm[0] + i * G.step_cm, G.origin_cm[1] + j * G.step_cm, H[k]]);
    pos.set(p, 3 * k);
    nor.set([N[3 * k], N[3 * k + 2], N[3 * k + 1]], 3 * k);
    const up = N[3 * k] * M.slope_axis[0] + N[3 * k + 1] * M.slope_axis[1] + N[3 * k + 2] * M.slope_axis[2];
    const a = Math.pow(Math.max(up, 0), M.slope_exponent);              // lerp(RoadCol, GroundCol, pow(dot(N, axis), exponent))
    for (let c = 0; c < 3; c++) col[3 * k + c] = M.road_col[c] + (M.ground_col[c] - M.road_col[c]) * a;
  } }
  // the landscape's holes (the tunnel mouths, READ from Unreal's game collision: ground_holes.js) are not drawn either
  const holes = await loadHoles(fetchBin, fetchJson, G);
  const idxAll = new Uint32Array((G.nx - 1) * (G.ny - 1) * 6);
  let q = 0;
  for (let j = 0; j < G.ny - 1; j++) { await give(); for (let i = 0; i < G.nx - 1; i++) {
    if (holes.isHole(G.origin_cm[0] + (i + 0.5) * G.step_cm, G.origin_cm[1] + (j + 0.5) * G.step_cm)) continue;
    const a = j * G.nx + i, b = a + 1, c = a + G.nx, d = c + 1;
    idxAll.set([a, c, b, b, c, d], q); q += 6;
  } }
  const idx = idxAll.subarray(0, q); mark('bt ground index');
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const ground = new THREE.Mesh(geo, groundDetail(new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: M.roughness, metalness: 0, side: THREE.DoubleSide })));
  ground.receiveShadow = true;
  scene.add(ground); mark('bt ground mesh'); await nextFrame();
  // the road, tunnel, cones, walls and sky, as Unreal's glTF exporter wrote them
  const trk = await loadGlb('data/' + TRACK.glb);
  const t = trk.scene.clone(true); mark('bt glb loaded'); await nextFrame();
  // UC-40 the road's two materials as node materials, so weather.js wetRoad can wet them: three's own conversion of a glTF material
  // (renderer.library.fromMaterial, the one the renderer makes on every build of it, so the road draws as it did), one per material
  const nodeOf = new Map(), ROADS = new Set(['MI_TrackEdge_Inst', 'MI_TrackEdge']), roads = new Set();
  t.traverse((o) => {
    if (!o.isMesh) return;
    if (/SkySphere/i.test(o.name) || /SkySphere/i.test(o.material?.name || '')) { o.visible = false; return; }   // see AUTHORED: sky
    o.castShadow = true; o.receiveShadow = true;
    for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) if (o.material && o.material[k]) o.material[k].anisotropy = renderer.getMaxAnisotropy();   // UC-33.3
    if (o.material && ROADS.has(o.material.name)) {
      if (!o.material.isNodeMaterial) {
        if (!nodeOf.has(o.material)) nodeOf.set(o.material, renderer.library.fromMaterial(o.material));
        o.material = nodeOf.get(o.material);
      }
      roads.add(o.material);
    }
    if (o.material && !o.material.userData.restyled) {                    // UC-33: the template's grid road and tinted walls, restyled (fx.js)
      if (o.material.name === 'MI_TrackEdge_Inst') { asphaltRoad(o.material, false); o.material.userData.restyled = 'asphalt'; }
      else if (o.material.name === 'MI_TrackEdge') { asphaltRoad(o.material, true); o.material.userData.restyled = 'shoulder'; }
      else if (o.material.name === 'M_TintCol') { concreteWall(o.material); o.material.userData.restyled = 'concrete'; }
    }
  });
  for (const n of ROADS) if (![...roads].some((m) => m.name === n)) throw new Error('data/' + TRACK.glb + ' has no ' + n + ': UC-40 would have no road to wet');
  for (const m of roads) rainDay.road(m);                                    // UC-40: the asphalt and its shoulders get wet
  scene.add(t);
  // the gates (G toggles; invisible in Unreal)
  const gates = new THREE.Group(); gates.visible = false;
  for (const g of TRACK.gates) {
    const he = g.half_extent_cm;
    const box = new THREE.Mesh(new THREE.BoxGeometry(2 * he[0] / 100, 2 * he[2] / 100, 2 * he[1] / 100),
      new THREE.MeshBasicNodeMaterial({ color: g.finish ? 0xffffff : new THREE.Color(PAL.accent), transparent: true, opacity: 0.18, depthWrite: false }));
    box.matrixAutoUpdate = false;
    box.matrix.fromArray(threeMatrix({ pitch: g.pitch_deg, yaw: g.yaw_deg, roll: g.roll_deg }, [1, 1, 1], g.center_cm));
    gates.add(box);
  }
  scene.add(gates);
  // the next gate's marker (AUTHORED): a glowing chevron and a light beam over the rules' current target
  const marker = new THREE.Group();
  const chev = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.8, 4), glowMaterial(PAL.accent, 5));
  chev.rotation.x = Math.PI; chev.position.y = 7; marker.add(chev);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 40, 8, 1, true),
    new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(PAL.accent), transparent: true, opacity: 0.35, depthWrite: false, fog: false }));
  beam.position.y = 20; marker.add(beam);
  scene.add(marker);
  const skids = makeSkids(scene);
  return { scene, sun, sunDir: dir, gates, sky: sky.mesh, marker, chev, skids, gateGround: [], ground, track: t };   // ground and track: hidden on the drag strip
}

// ---------------------------------------------------------------- UC-40 a rain day on the track's scene (weather.js)
// The circuit and the strip share the track's scene, so they share one rain day: weather.js's rain around the race camera, every road
// registered with road() made wet (the circuit's asphalt and shoulders, the strip's asphalt and launch pad), the sky greyed and the
// paint's light probe rebuilt from that grey sky (fx.js skyEnv), and the light shafts in the run's post chain (rays(), handed to fx.js
// makePost). set() puts all of it on, or takes all of it off, at the start of a run (startRace / startDrag): a switch mid-run waits for
// the next one. Dry, nothing of it is left: the rain out of the scene, every road undone, the clear sky and its own probe back
const rainDay = {
  on: false, roads: [], shafts: [], wet: new Map(), rain: null, sky: null, sunT: null, envDry: null, envWet: null,
  road(mat) { this.roads.push(mat); },
  shaft(s) { this.shafts.push(s); s.mesh.visible = this.on; },   // UC-40.4 a scene's own shafts (weather.js buildShafts): shown on a rain day
  set(want) {                                          // -> whether anything changed (its shaders are then new)
    const tv = trackView;
    let changed = false;
    if (!this.sunT) { this.sunT = sunTracker(THREE, tv.sun); this.envDry = tv.scene.environment; }
    for (const m of this.roads) {                      // a road registered since the last run (the strip) is set too
      if (want && !this.wet.has(m)) { this.wet.set(m, wetRoad(THREE, m, { quality: GFX_Q })); changed = true; }
      if (!want && this.wet.has(m)) { this.wet.get(m).undo(); this.wet.delete(m); changed = true; }
    }
    for (const s of this.shafts) if (s.mesh.visible !== want) { s.mesh.visible = want; changed = true; }
    if (want === this.on) return changed;
    if (want) {
      if (!this.rain) this.rain = buildRain(THREE, { quality: GFX_Q });
      tv.scene.add(this.rain.group);
      this.sky = overcast(THREE, tv.sky.material);
      if (!this.envWet) {                              // the probe of the grey sky: a clone of the sky the camera sees shares its material
        const s = tv.sky.clone(); s.position.set(0, 0, 0); s.scale.setScalar(100);
        this.envWet = skyEnv(renderer, s, TRACK.landscape_material.ground_col);
      }
      tv.scene.environment = this.envWet;
    } else {
      tv.scene.remove(this.rain.group);
      this.sky.undo(); this.sky = null;
      tv.scene.environment = this.envDry;
    }
    this.on = want;
    return true;
  },
  rays() { return this.on ? { sun: this.sunT, quality: GFX_Q } : null; },
  frame(camera, dt) { if (this.on) { this.rain.update(camera, dt); this.sunT.update(camera); for (const s of this.shafts) if (s.mesh.parent && s.mesh.parent.visible) s.update(camera); } },   // each frame, before the post renders
};
window.HOC.rainDay = rainDay;                                                  // UC-40 for the page check

let trackView = null, world = null, Chaos = null;
Object.defineProperty(window.HOC, 'trackView', { get: () => trackView });   // for the page checks (triangle budget)
// the save-picture button (AUTHORED): the 3D view as a PNG, read off the canvas right after the frame that drew it
let photoReq = null;
function savePicture(carName) { photoReq = 'house-of-cars-concept-' + carName.toLowerCase() + '.png'; }
function takePicture() {
  const name = photoReq; photoReq = null;
  canvas.toBlob((b) => {
    if (!b) throw new Error('the canvas gave no picture');
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, 'image/png');
}
let trackReady = null;
// UC-44.1 the track loads behind the lot once every car for sale has joined (pumpModels). It started 1.5 s after the stands were built:
// its 9.1 MB (READ: the sizes of track.glb, collision.bin and ground_*.bin) and its scene build then ran beside the lot's own loading, its warm-up and
// the cars' joining (MEASURED 11-08, phone profile: its build began 23 s before the lot opened). A drive asked for sooner starts it
// at once: startRace and startDrag await the same promise, and show any error
const preloadTrack = () => prepareTrack().catch((e) => { console.error(e); });
function prepareTrack() {                               // once: the physics module, the track, the world, the minimap, the gate points
  if (!trackReady) trackReady = (async () => {
    mark('track: start');
    Chaos = await timed('track: physics module', 'chaos_vehicle.js', () => import('./chaos_vehicle.js'));
    const tv = await timed('track: scene', 'buildTrack', () => buildTrack(ONLY.on)); trackView = tv;
    if (ONLY.on) { trackView.dressing = new THREE.Group(); trackView.dressing.visible = false; trackView.scene.add(trackView.dressing); await Promise.all(['cars.json', 'physics.json', 'chaos_unexported.json'].map(fetchJson)); window.HOC.trackPreloaded = true; return; }   // the strip's own scene is all it needs (no world: its physics is flatStrip)
    world = await timed('track: world', 'collision + ground', async () => withHoles(await loadWorld(fetchBin, TRACK), await loadHoles(fetchBin, fetchJson, TRACK.ground.grid)));   // the tunnel mouths are holes (UC-2.2)
    trackView.minimap = await timed('track: minimap', '', async () => buildMinimap($('minimap'), await fetchJson('road_spline.json'), TRACK.gates));
    trackView.gateGroundUe = TRACK.gates.map((g) => {          // where each gate's marker stands: the ground under its centre (UE cm)
      const c = g.center_cm, hit = world.trace([c[0], c[1], c[2] + g.half_extent_cm[2]], [c[0], c[1], c[2] - g.half_extent_cm[2]]);
      if (!hit) throw new Error('no ground under gate ' + g.label);
      return hit.point;
    });
    trackView.gateGround = trackView.gateGroundUe.map(toThreePoint);
    trackView.line = AI.buildRacingLine(await fetchJson('road_spline.json'), TRACK);   // the road's own spline (READ), as the sim drives it
    trackView.dressing = await timed('track: dressing', '', async () => buildDressing(THREE, toThreePoint, await fetchJson('road_spline.json'), await fetchJson('track_dress.json'), TRACK.gates, trackView.gateGroundUe, renderer.getMaxAnisotropy()));
    trackView.scene.add(trackView.dressing);                // UC-33.2 / 33.3
    await timed('track: dressing models', '', () => dressModels(THREE, toThreePoint, trackView.dressing, renderer.getMaxAnisotropy()));
    await Promise.all(['cars.json', 'physics.json', 'chaos_unexported.json'].map(fetchJson));
    window.HOC.trackPreloaded = true;
  })();
  trackReady.catch(() => { trackReady = null; });                      // a download that failed is tried again, not remembered
  return trackReady;
}
async function startRace(entry) {
  hideLoadFail();
  try { await startRaceRun(entry); } catch (e) { console.error(e); showLoadFail(e, () => startRace(entry), { title: 'The track did not load', text: 'A file for the lap did not come down, probably the connection. Check it and try again.' }); }
}
async function startRaceRun(entry) {
  onLot = false; if (window.HOC_SALES) window.HOC_SALES.hide();                      // not over a race (its corner is the minimap's)
  loadingShow('Rolling the car out to the track…', entry.name);   // UC-20: the car's own listing photo, and the game
  await prepareTrack();
  if (dragView) setDragScene(false);                      // back from the strip: the track as it was
  clearSkids(trackView.skids);
  window.HOC.track = trackView;
  if (race && race.car) { trackView.scene.remove(race.car.group); if (race.ghostCar) trackView.scene.remove(race.ghostCar); if (race.opp) trackView.scene.remove(race.opp.car.group); }
  mode = 'show';                                          // (a ghost pick in flight must not draw a half-built race)
  const carJson = entry.sim ? await fetchJson('sim_cars/' + entry.name + '.json') : (await fetchJson('cars.json')).cars[entry.name];
  const car = entry.sim ? await simBody(entry.name, carJson) : await buildCar(entry);
  trackView.scene.add(car.group);
  car.group.matrixAutoUpdate = false;
  const gravity = (await fetchJson('physics.json')).gravity_z.value;
  const unexported = entry.sim ? await fetchJson('sim_cars/' + entry.name + '.unexported.json') : (await fetchJson('chaos_unexported.json')).cars[entry.name];   // tools/ue_unexported.mjs: the .uasset chain
  const v = Chaos.makeVehicle(carJson, { gravityZ: gravity, unexported, angularDampingOnGround: RULES.angular_damping.on_ground, angularDampingInAir: RULES.angular_damping.in_air });
  const start = TRACK.player_start;
  Chaos.resetVehicle(v, start.location_cm, start.yaw_deg);
  const camKey = entry.sim ? 'SportsCar' : entry.name;    // a car for sale rides the template SportsCar's cameras (STAND-IN: AUTHORED list)
  const arm = CAMS.cars[camKey].BackSpringArm, cam = CAMS.cars[camKey].BackCamera;
  audio.setVoice(carVoice(entry));                                      // UC-50.2
  race = { entry, car, v, rules: Rules.makeRace(TRACK.gates, RULES), now: 0, rig: makeRig(arm), fov: cam.field_of_view,
           inside: TRACK.gates.map(() => false), carBox: carJson.bounds_cm.value, front: false,
           wheelWidths: carJson.wheels.map((w) => w.setup.wheel_width.value), throttle: 0, camKey };
  const tachEl = $('hud-speed'); tachEl.querySelector('svg.tach')?.remove();
  race.tach = buildTach(tachEl, carJson.engine.max_rpm.value, carJson.transmission.change_up_rpm.value);   // READ scale and red band
  // the ghost (ghost.js, UC-9.3): the device's best lap in this car, or a car's simulated lap (data/ghosts, tools/sim_ghost.mjs)
  race.rec = makeRecorder();
  fillGhostPicker();
  await applyGhostPick();
  const rec = readRecord(entry.name);
  $('t-rec').textContent = rec === null ? '—' : Rules.formatTime(rec, RULES);
  $('lapb').classList.remove('show');
  race.camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 3000);
  const wxChanged = rainDay.set(WEATHER.rain);           // UC-40: rain or dry, as the switch says at the start of the run
  race.post = makePost(renderer, trackView.scene, race.camera, { bloomStrength: 0.25, bloomRadius: 0.3, bloomThreshold: 1.2, vignette: 0.45, bloomCap: 6, saturation: 1.08, godRays: rainDay.rays() });   // UC-37.5, UC-40
  await warmPieces(trackView.scene, () => race.post.render(), 'track');   // UC-30: behind the loading screen
  if (wxChanged) race.post.render();                      // UC-40: the weather's new shaders built behind the loading screen too
  await loadingDone();                                    // UC-20.3: a game in play ends when its player says, not under a countdown
  audio.start();
  window.HOC.state = race;
  mode = 'race';
  race.selfDrive = false; syncAuto();                                 // UC-45: AUTO there to press
  $('showroom').style.display = 'none'; $('race').style.display = 'block'; document.body.classList.add('inrun');
  $('t-best').textContent = '—';
}
// the visitor is on the lot (not leaving it for a race or the strip, which may still be loading): the sales chat's moment
let onLot = true;
function backToShowroom() {
  if (ONLY.on) return;                                  // nowhere to go back to
  leaveOnline();                                                       // UC-42: off the strip, out of the lobby
  mode = 'show'; onLot = true;
  window.dispatchEvent(new CustomEvent('hoc:lot-open'));              // the sales chat belongs to the lot: it greets the first time, shows its tab after
  if (dragView && trackView) setDragScene(false);
  silence(audio);
  $('showroom').style.display = ''; $('race').style.display = 'none'; document.body.classList.remove('inrun');
}

// keys, as IMC_Vehicle_Default maps them (data: ue_out/bp/IMC_Vehicle_Default.t3d), plus Esc and G for the page
const keys = new Set();
let startSpace = false;
const PAD_CLUTCH_FULL = 0.9;                                          // UC-34.1e: a pad's left trigger at 90 % or more is the clutch on the floor (tickDrag)                                               // UC-22.1b: the Space press that started the tree, until it is let go
const touch = { throttle: false, brake: false, left: false, right: false };
const audio = makeAudio();
// UC-27 the radio: the button names the station, a change puts its name across the top for a moment, as a car game shows one
const radio = new Radio(audio, (st, note) => {
  $('radio').textContent = st ? 'Radio: ' + st.name : note === 'no sound' ? 'Radio: no sound' : 'Radio off';
  $('radio').setAttribute('aria-pressed', String(!!st));
  const b = $('rbanner'); b.innerHTML = st ? '<b>' + esc(st.name) + '</b><span>' + esc(note || st.tag) + '</span>' : '<b>Radio off</b>';
  b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
});
window.HOC.radio = radio; window.HOC.modelQ = modelQ;   // UC-32: the page check reads the queue
$('radio').addEventListener('click', () => radio.next());
function syncMotion() { $('motion').textContent = 'Motion ' + (MOTION.on ? 'on' : 'off'); $('motion').setAttribute('aria-pressed', String(MOTION.on)); document.body.classList.toggle('motionoff', !MOTION.on); }   // UC-44: the CSS's own motion (the slip's reveal) follows the switch too
function toggleMotion() { MOTION.on = !MOTION.on; try { localStorage.setItem('hoc.motion', MOTION.on ? 'on' : 'off'); } catch (e) { /* not kept */ } syncMotion(); }
$('motion').addEventListener('click', toggleMotion); syncMotion();
function syncDragCam() { $('dcam').textContent = 'Camera: ' + (DRAGCAM.film ? 'filmed' : 'chase'); $('dcam').setAttribute('aria-pressed', String(DRAGCAM.film)); }
function toggleDragCam() { DRAGCAM.film = !DRAGCAM.film; try { localStorage.setItem('hoc.dragcam', DRAGCAM.film ? 'film' : 'chase'); } catch (e) { /* not kept */ } syncDragCam(); }
$('dcam').addEventListener('click', toggleDragCam); syncDragCam();
// UC-40.3 the Rain pill (and U, in a race or on the strip): rain or dry, kept on this device. It takes effect at the next run (rainDay
// is set at a run's start); on the strip that is now, a new run, as the Clutch pill does
function syncWeather() { $('rain').textContent = 'Rain ' + (WEATHER.rain ? 'on' : 'off'); $('rain').setAttribute('aria-pressed', String(WEATHER.rain)); }
function toggleWeather() { WEATHER.rain = !WEATHER.rain; try { localStorage.setItem('hoc.weather', WEATHER.rain ? 'rain' : 'dry'); } catch (e) { /* not kept */ } syncWeather(); if (mode === 'drag') dragRerun(); }
$('rain').addEventListener('click', toggleWeather); syncWeather();
// 12-24 the look, by night or by day, a choice in the menu (it is built into the page's first picture, so it reloads): index.html reads hoc.look
if (ONLY.on) { const pc = $('pic'); pc.hidden = false; pc.textContent = 'Picture: ' + { auto: 'Auto', best: 'Best', fast: 'Fast' }[PIC]; pc.addEventListener('click', () => { const nx = { auto: 'best', best: 'fast', fast: 'auto' }[PIC]; try { localStorage.setItem('hoc.pic', nx); localStorage.removeItem('hoc.tier'); } catch (e) { /* kept for this visit only */ } location.reload(); }); }
if (ONLY.on) { const lk = $('look'); lk.hidden = false; lk.textContent = 'Look: ' + (NIGHT_ON ? 'night' : 'day'); lk.addEventListener('click', () => { try { localStorage.setItem('hoc.look', NIGHT_ON ? 'day' : 'night'); } catch (e) { /* kept for this visit only: the address then says it */ } const u = new URL(location.href); u.searchParams.delete('night'); u.searchParams.delete('day'); u.searchParams.set(NIGHT_ON ? 'day' : 'night', '1'); location.href = u.href; }); }
window.HOC.dragCam = DRAGCAM;
window.HOC.motion = MOTION;
// UC-50.2 a car's engine voice: its listing's engine line, READ (data/listings.json); a car with none (the template's) has the page's own
function carVoice(entry) {
  const L = entry.sim && LISTINGS.cars.find((c) => c.key === entry.name);
  return L && L.engine && L.engine.kind === 'READ' ? engineOf(L.engine.value) : null;
}
function syncMute() { $('mute').textContent = !audio.available() ? 'No sound' : audio.muted ? 'Sound off' : 'Sound on'; $('mute').setAttribute('aria-pressed', String(!audio.muted)); if (audio.muted && typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); }   // UC-27.4: the talk station's voice too
$('mute').addEventListener('click', () => { audio.start(); audio.setMuted(!audio.muted); syncMute(); });
syncMute();
// UC-7.4b the sound starts with the first press that a browser lets start it. iOS counts the END of a touch (or a click), not its
// start, so the page asks again on every press until the context runs (it was once, on pointerdown: an iPhone stayed silent)
const soundOn = () => { audio.start(); if (audio.running()) for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click']) removeEventListener(ev, soundOn, true); };
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click']) addEventListener(ev, soundOn, true);
addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;   // a name being typed (UC-25.3) drives nothing: R would rerun, E shift
  audio.start();
  if (e.key === 'm' || e.key === 'M') { audio.setMuted(!audio.muted); syncMute(); return; }
  if ((e.key === 'n' || e.key === 'N') && !(mode === 'drag' && race && race.clutchMode)) { radio.next(); return; }   // on the manual strip N is neutral
  if (e.key === 'v' || e.key === 'V') { toggleMotion(); return; }   // UC-33.4a   // UC-27.2: the next station, or the one before
  if (e.key === 'b' || e.key === 'B') { radio.back(); return; }
  if (mode === 'walk') {                                  // UC-28: walking keys; Enter opens the car faced, Esc leaves
    if (e.key === 'Escape') { endWalk(-1); return; }
    if (e.key === 'Enter') { if (walk.faced >= 0) endWalk(walk.faced); return; }
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    keys.add(e.code); return;
  }
  if (mode === 'show') {
    if (ONLY.on) return;
    if (e.key === 'k' || e.key === 'K') { startWalk(); return; }
    if (e.key === 'ArrowLeft') select(show.index - 1);
    if (e.key === 'ArrowRight') select(show.index + 1);
    if (e.key === 'Enter' && !$('drive').disabled) $('drive').click();
    return;
  }
  if (mode === 'drag') {                                  // UC-22 the strip's keys (the page's own: Unreal's template has no manual gears)
    if (e.key === 'Escape') { backToShowroom(); return; }
    if (e.key === 'e' || e.key === 'E' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') { e.preventDefault(); if (!e.repeat) dragPress('up'); return; }
    if (race.clutchMode && !race.selfDrive && !e.repeat && (/^Digit[0-9]$/.test(e.code) || e.key === 'n' || e.key === 'N')) { requestGear(race, /^Digit/.test(e.code) ? +e.code.slice(5) : 0); return; }   // UC-34.1a the gate on keys: 1..7, N or 0 neutral
    if ((e.key === 'x' || e.key === 'X') && GAR) { if (!e.repeat) GAR.nosFire(race); return; }   // the nitrous (dragrace/garage_ui.js)
    if (e.key === 'g' || e.key === 'G') { toggleDragBox(); return; }
    if (e.key === 'q' || e.key === 'Q') { if (!e.repeat) dragPress('down'); return; }
    // UC-22.1b START, then gas (UC-34.1d). The press that starts the tree is START only: gas from it crept the car a few cm on the
    // tree, which set the run's first motion there and put the tree's 4.5 s into the slip's 0-100 (measured 11-08: 7.84 s for 3.2).
    // Let go and press again for gas
    if (e.code === 'Space' && !race.over && !race.run.done) { e.preventDefault(); if (!race.armed && !e.repeat) { armDrag(); startSpace = true; } if (!startSpace) keys.add('Space'); return; }
    if (e.key === 'Enter' && !race.armed && !race.over) { e.preventDefault(); armDrag(); return; }   // UC-22.1b START
    if ((e.key === 'r' || e.key === 'R' || e.key === 'Enter' || e.code === 'Space') && (race.over || race.run.done || race.v.stalled)) { e.preventDefault(); if (!e.repeat) dragRerun(); return; }   // a held Space past the line is not a rerun
    if (e.key === 'p' || e.key === 'P') { savePicture(race.entry.name + '-drag'); return; }
    if (e.key === 'c' || e.key === 'C') { toggleDragCam(); return; }   // UC-35.3a
    if (e.key === 'u' || e.key === 'U') { toggleWeather(); return; }   // UC-40.3: a new run in the other weather
    keys.add(e.code); return;
  }
  if (e.key === 'Escape') { backToShowroom(); return; }
  if (e.key === 'p' || e.key === 'P') { savePicture(race.entry.name + '-drive'); return; }
  if (e.key === 'u' || e.key === 'U') { toggleWeather(); return; }     // UC-40.3: from the next race
  // Tab: the template's FrontSpringArm. A car for sale is a Meshy shell with no cabin, and that camera sits inside it (11-06:
  // the view was the inside of the body), so it keeps the chase camera
  if (e.key === 'Tab') { e.preventDefault(); if (!race.entry.sim) race.front = !race.front; return; }
  if (e.key === 'g' || e.key === 'G') { trackView.gates.visible = !trackView.gates.visible; return; }
  if (e.key === 'Backspace') { e.preventDefault(); doReset(); return; }
  keys.add(e.code);
});
addEventListener('keyup', (e) => { keys.delete(e.code); if (e.code === 'Space') startSpace = false; });
addEventListener('blur', () => { keys.clear(); startSpace = false; });   // a key let go in another window sends no keyup
$('back').addEventListener('click', () => backToShowroom());   // UC-5.6: a phone has no Esc
// UC-47 a phone as the controller (phone_controller.js, the PhonePad session's): the pill opens the room and its QR code, and closes
// it again; the phone is then a standard gamepad (gamepad.js, the pad pill), so nothing else here changes
$('phonepill').addEventListener('click', () => {
  const P = window.HOC_PHONE, b = $('phonepill');
  if (!P) throw new Error('phone_controller.js did not load (index.html names it)');
  if (P.pads) { P.stop(); b.textContent = 'Phone pad'; b.setAttribute('aria-pressed', 'false'); return; }
  b.textContent = 'Phone pad: opening…';
  P.start().then(() => { b.textContent = 'Phone pad: on'; b.setAttribute('aria-pressed', 'true'); },
    (e) => { b.textContent = 'Phone pad'; b.setAttribute('aria-pressed', 'false'); reportError(e); });
});
document.querySelectorAll('#touch button').forEach((b) => {
  const k = b.dataset.k;
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (k === 'reset') doReset(); else touch[k] = true; });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => { if (k !== 'reset') touch[k] = false; });
});
function readInput() {
  const on = (...c) => c.some((x) => keys.has(x));
  const k = {
    throttle: on('KeyW', 'ArrowUp') || touch.throttle || (mode === 'drag' && (on('Space') || mouseGas.size > 0)) ? 1 : 0,   // UC-34.1d the strip's gas
    brake: on('KeyS', 'ArrowDown') || touch.brake ? 1 : 0,
    steering: (on('KeyD', 'ArrowRight') || touch.right ? 1 : 0) - (on('KeyA', 'ArrowLeft') || touch.left ? 1 : 0),
    handbrake: on('Space') && mode !== 'drag' ? 1 : 0,                  // on the strip Space is gas
  };
  const g = readGamepad(pad);                            // the IMC maps both to the same actions: the larger input wins
  $('padpill').textContent = pad.id ? 'Gamepad' : pad.nonstandard ? 'Gamepad: unknown layout' : '';
  $('padpill').style.display = pad.id || pad.nonstandard ? '' : 'none';
  if (!g) return k;
  if (g.pressed.has('IA_Reset') && mode !== 'drag') doReset();          // the strip has no reset: Run again
  if (g.pressed.has('IA_ToggleCamera') && !race.entry.sim) race.front = !race.front;   // as Tab: no cabin camera in a car for sale
  const big = (a, b) => (Math.abs(a) >= Math.abs(b) ? a : b);
  return { throttle: Math.max(k.throttle, g.throttle), brake: Math.max(k.brake, g.brake), steering: big(k.steering, g.steering), handbrake: Math.max(k.handbrake, g.handbrake) };
}
function doReset() {                                   // IA_Reset / Manual_Reset (rules.resetPose): here, +offset, yaw only, stopped
  const [X] = carAxes(race.v);
  const p = Rules.resetPose(race.v.pos, Math.atan2(X[1], X[0]) * 180 / Math.PI, RULES);
  Chaos.resetVehicle(race.v, p.pos, p.yawDeg);
}

const STEP = 1 / 120;
let acc = 0;
function tickRace(dt) {
  const r = race;
  Rules.tickCountdown(r.rules, dt, r.now);
  const raw = readInput();
  const input = Rules.inputEnabled(r.rules) ? raw : { throttle: 0, brake: 0, steering: 0, handbrake: 0 };
  r.lastInput = input;                                   // for the page check (gamepad dead zone)
  acc += Math.min(dt, 0.1);
  while (acc >= STEP) {
    Chaos.stepVehicle(r.v, r.auto && Rules.inputEnabled(r.rules) ? AI.drive(r.auto, r.v, STEP) : input, STEP, world);   // the page check's autopilot: one decision a step, as the sim
    r.now += STEP; acc -= STEP;
    TRACK.gates.forEach((g, i) => {
      const inNow = overlapsGate(r.v, r.carBox, g);
      if (inNow && !r.inside[i]) {                                               // ReceiveActorBeginOverlap
        const laps = r.rules.laps, offset = r.rules.timeOffset, best = r.rules.bestTime;
        if (Rules.gateOverlapBegin(r.rules, i, r.now)) {
          if (r.rules.laps > laps) lapDone(r, r.rules.timeOffset - offset, best); else blip(audio, 'gate');
        }
      }
      r.inside[i] = inNow;
    });
  }
  const [X, Y, Z] = carAxes(r.v);
  if (Rules.tickFlipCheck(r.rules, dt, Z[2])) doReset();
  // the ghost: record this lap, replay the best one at the same lap time
  if (r.rules.startTimer) {
    const tLap = r.now - r.rules.timeOffset;
    record(r.rec, tLap, r.v.pos, [X, Y, Z]);
    const gp = r.ghost && r.ghostCar && ghostPose(r.ghost, tLap);
    if (r.ghostCar) r.ghostCar.visible = !!gp;
    if (gp) r.ghostCar.matrix.fromArray(threeMatrixFromAxes(gp.axes, [1, 1, 1], gp.pos));
  }
  // draw the car
  r.car.group.matrix.fromArray(threeMatrixFromAxes([X, Y, Z], [1, 1, 1], r.v.pos));
  r.car.wheels.forEach((w, i) => { if (w) { const s = r.v.wheels[i]; poseWheel(w, s.steerDeg, s.spinRad, s.suspensionOffsetCm); } });
  // the camera: BackSpringArm (or FrontSpringArm on Tab)
  const cam = r.camera;
  if (r.front) {
    const fa = CAMS.cars[r.camKey].FrontSpringArm.relative_location;
    const e = [0, 1, 2].map((k) => r.v.pos[k] + X[k] * fa[0] + Y[k] * fa[1] + Z[k] * fa[2]);
    const l = [0, 1, 2].map((k) => e[k] + X[k] * 1000);
    cam.position.fromArray(toThreePoint(e)); cam.up.fromArray([Z[0], Z[2], Z[1]]); cam.lookAt(...toThreePoint(l));
    cam.fov = verticalFovDeg(CAMS.cars[r.camKey].FrontCamera.field_of_view, cam.aspect);
  } else {
    const rig = updateRig(r.rig, r.v.pos, [X, Y, Z], dt);
    cam.position.fromArray(toThreePoint(rig.eye)); cam.up.set(0, 1, 0); cam.lookAt(...toThreePoint(rig.look));
    const sf = stepSpeedFx(r.speedfx || (r.speedfx = makeSpeedFx()), r.v.forwardSpeedCmS * 0.036, dt, MOTION.on);   // UC-33.1 / 33.4
    cam.fov = verticalFovDeg(r.fov + sf.fovDeg, cam.aspect);
    cam.rotateX(sf.pitchDeg * DEG); cam.rotateZ(sf.rollDeg * DEG); cam.rotateY(sf.yawDeg * DEG);
  }
  cam.updateProjectionMatrix();
  // the sun's shadow and the sky follow the car
  const cp = toThreePoint(r.v.pos);
  if (trackView.scene.userData.carLight) trackView.scene.userData.carLight.position.set(cp[0], cp[1], cp[2]);   // ?night
  trackView.sky.position.copy(cam.position); if (trackView.scene.userData.clouds) trackView.scene.userData.clouds.position.set(cam.position.x, 0, cam.position.z);
  trackView.sun.target.position.set(cp[0], cp[1], cp[2]);
  trackView.sun.position.set(cp[0] - trackView.sunDir[0] * 1.5, cp[1] - trackView.sunDir[1] * 1.5, cp[2] - trackView.sunDir[2] * 1.5);
  // HUD: UI_Vehicle (speed, gear), UI_Timetrial (time, best), UI_Start (countdown); the drawing is hud.js
  $('speed').textContent = Rules.speedText(r.v.forwardSpeedCmS, RULES);
  $('unit').textContent = RULES.speed.unit;
  $('gear').textContent = Rules.gearText(r.v.gear, RULES);
  $('t-now').textContent = Rules.timeText(r.rules, r.now);
  if (r.rules.bestText) $('t-best').textContent = r.rules.bestText;
  const cd = r.rules.countdown.removed ? '' : r.rules.countdown.text;
  if (popCountdown($('countdown'), cd) && cd) blip(audio, cd === 'GO' ? 'go' : 'count');
  updateTach(r.tach, r.v.engineRPM);
  // the next gate's marker and the minimap
  const tg = trackView.gateGround[r.rules.target], tnow = performance.now() / 1000;
  trackView.marker.position.set(tg[0], tg[1] + Math.sin(tnow * 2.2) * 0.4, tg[2]);
  trackView.chev.rotation.y = tnow * 1.6;
  drawMinimap(trackView.minimap, r.v.pos, Math.atan2(X[1], X[0]) * 180 / Math.PI, r.rules.target, PAL.accent);
  // the tyres and the sound
  laySkids(trackView.skids, r.v, Y, r.wheelWidths, dt);
  r.throttle += (input.throttle - r.throttle) * Math.min(1, dt * 8);
  const slide = r.v.wheels.reduce((a, w) => a + slideAmount(w), 0) / r.v.wheels.length;
  driveSound(audio, { rpm: r.v.engineRPM, throttle: r.throttle, speedCmS: r.v.forwardSpeedCmS, slide, gear: r.v.gear, running: true });
  rainDay.frame(cam, dt);                                // UC-40: the rain around this camera, the sun on its screen
  r.post.render();
}

// ---------------------------------------------------------------- the drag strip (UC-22): a quarter mile, the tree, shift by hand
// drag.js holds the strip's rules (the marks, the tree, the timing, the shift points); this draws the strip in the track's own scene
// (its sky, sun and haze; the track itself hidden while it is shown), runs the car on drag.js flatStrip with the gearbox in manual,
// and shows the tree, the shift lights and the slip. The strip's look is the page's own (AUTHORED): two lanes, 24 m wide, 700 m
// of shut-down after the quarter mile, the landscape's own ground colour for the grass.
const DRAG_LANE_Y_CM = -600;                                 // the left lane's centre (UE Y, cm): the strip is 24 m wide, two lanes
let dragView = null;
function dragBoard(text, w, h, bg, fg) {                    // a sign on the strip: a canvas texture, the page's own lettering
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = fg; g.font = '800 ' + Math.round(h * 0.52) + 'px "Chakra Petch", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
async function buildDragStrip(scene) {
  const g = new THREE.Group(); g.visible = false; g.name = 'drag-strip';
  const Q = Drag.MARKS.quarter, END = Q + 700, W = STRIP.width_m, behind = 30;     // 700 m to coast down from 200+ km/h on the idle brake
  const mat = (color, rough) => new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(color), roughness: rough, metalness: 0 });
  const M = TRACK.landscape_material;
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), mat(new THREE.Color(...M.ground_col), 1));   // the landscape's READ ground colour
  grass.rotation.x = -Math.PI / 2; grass.position.set(END / 2, -0.03, 0); grass.receiveShadow = true; g.add(grass);
  // UC-37.4 past the walls: mown grass, groves and hills in the haze (scenery.js; low on a phone or without WebGPU, where it costs most)
  const scenery = buildScenery(THREE, { quality: GFX_Q, seed: 1107, anisotropy: 8, fog: scene.fog, groundColour: M.ground_col });
  grass.material = scenery.grassMaterial; g.add(scenery.group); scenery.group.userData.late = true;   // 12-23: the hills and groves are warmed after the strip opens (warmSplit)
  LPs('strip', 0.25); await nextFrame();   // the loading number: a frame to draw it between the strip's big sections
  // the asphalt: a fine noise of the page's own, tiled every 4 m (fx.js groundDetail is the landscape's, and 11-06 it went white
  // this far from the track's own ground)
  const grain = document.createElement('canvas'); grain.width = grain.height = 512;
  { const c = grain.getContext('2d'), im = c.createImageData(512, 512); const d = im.data; for (let i = 0, j = 0; i < 512 * 512; i++, j += 4) { const n = 38 + Math.random() * 22; d[j] = n; d[j + 1] = n + 1; d[j + 2] = n + 3; d[j + 3] = 255; } c.putImageData(im, 0, 0); }   // (12-24: written straight into the pixel array; data.set([..]) made 262 144 little arrays, the boot's CPU profile at x4)
  const gt = new THREE.CanvasTexture(grain); gt.colorSpace = THREE.SRGBColorSpace; gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set((END + behind) / 4, W / 4); gt.anisotropy = 8;
  { const photo = new Image();                                 // the aggregate (data/art/SOURCES.txt); the noise stands until it is in
    photo.onload = () => { grain.getContext('2d').drawImage(photo, 0, 0, 512, 512); gt.needsUpdate = true; };
    photo.src = new URL('./data/art/asphalt.webp', import.meta.url).href; }
  const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(END + behind, W), new THREE.MeshStandardNodeMaterial({ map: gt, roughness: 0.88, metalness: 0 }));
  asphalt.rotation.x = -Math.PI / 2; asphalt.position.set((END - behind) / 2, 0, 0); asphalt.receiveShadow = true; g.add(asphalt);
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(110, W), mat(0x47494c, 0.8));   // the launch pad: the first 100 m, lighter
  pad.rotation.x = -Math.PI / 2; pad.position.set(45, 0.005, 0); pad.receiveShadow = true; g.add(pad);
  asphalt.material.name = 'strip-asphalt'; pad.material.name = 'strip-pad';
  rainDay.road(asphalt.material); rainDay.road(pad.material);                         // UC-40: the strip's road gets wet, the launch pad too
  // UC-40.4 the sun's shafts over the strip: Elami's GodRayShaft quads along the sun's own direction (weather.js buildShafts). They
  // replace the screen-space LSPP pass here (the owner 11-08: "god rays ... not visible, do shafts"; Elami replaced it the same way)
  const shafts = buildShafts(THREE, { light: trackView.sun }); g.add(shafts.mesh); rainDay.shaft(shafts);
  shafts.mesh.visible = false;                                         // 12-23: the sun's shaft quads read as thick white beams in the middle of the picture; off
  if (NIGHT_ON) { shafts.mesh.visible = false; scenery.grassMaterial.colorNode = scenery.grassMaterial.colorNode.mul(0.1); }   // ?night: no sun shafts, grass in the dark
  const line = (x0, x1, z, w, color = 0xf2f2f2) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, w), NIGHT_ON ? mat(new THREE.Color(color).multiplyScalar(color === 0xffd400 ? 0.3 : 0.45), 1) : mat(color, 0.6)); if (NIGHT_ON) m.material.emissive.copy(new THREE.Color(color)).multiplyScalar(color === 0xffd400 ? 0.16 : 0.2); /* ?night: paint is matte (roughness 1: at the road's grazing angle a glossy line caught the sky and glowed) and dim */ m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, 0.01, z); g.add(m); };
  line(-behind, END, -W / 2 + 0.3, 0.2); line(-behind, END, W / 2 - 0.3, 0.2); line(-behind, END, 0, 0.18, 0xffd400);   // the lane edges and the centre line
  line(-0.15, 0.15, -W / 4, W / 2 - 0.8); line(-0.15, 0.15, W / 4, W / 2 - 0.8);                                       // the start line, both lanes
  line(Drag.MARKS.eighth - 0.15, Drag.MARKS.eighth + 0.15, 0, W - 0.8, 0xd9d9d9);                                     // the 1/8 mile
  const check = document.createElement('canvas'); check.width = 64; check.height = 512;
  { const c = check.getContext('2d'); for (let j = 0; j < 32; j++) for (let i = 0; i < 4; i++) { c.fillStyle = (i + j) % 2 ? '#111' : '#f4f4f4'; c.fillRect(i * 16, j * 16, 16, 16); } }
  const ct = new THREE.CanvasTexture(check); ct.colorSpace = THREE.SRGBColorSpace;
  const fin = new THREE.Mesh(new THREE.PlaneGeometry(2, W - 0.8), new THREE.MeshStandardNodeMaterial({ map: ct, roughness: 0.7 }));
  fin.rotation.x = -Math.PI / 2; fin.position.set(Q, 0.012, 0); fin.userData.late = true; g.add(fin);                                           // the finish, checkered
  if (!NIGHT_ON) asphalt.material.color.multiplyScalar(1.7);          // 12-23 day v2: lighter asphalt
  { // rubber laid down by the cars' tyres on the first 140 m of both lanes and the painted start boxes (white, behind the line)
    const rc = document.createElement('canvas'); rc.width = 256; rc.height = 8; const rg = rc.getContext('2d'); const lg = rg.createLinearGradient(0, 0, 256, 0);
    const rk = NIGHT_ON ? '96,104,150' : '10,10,12'; lg.addColorStop(0, 'rgba(' + rk + ',' + (NIGHT_ON ? '.42' : '.62') + ')'); lg.addColorStop(0.35, 'rgba(' + rk + ',' + (NIGHT_ON ? '.26' : '.4') + ')'); lg.addColorStop(1, 'rgba(' + rk + ',0)');   // ?night: the rubber is a pale sheen on the black road rg.fillStyle = lg; rg.fillRect(0, 0, 256, 8);
    const rt = new THREE.CanvasTexture(rc), rmat = new THREE.MeshBasicNodeMaterial({ map: rt, transparent: true, depthWrite: false, fog: false });
    for (const zc of [-W / 4, W / 4]) for (const off of [-0.95, 0.95]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(150, 0.42), rmat); m.rotation.x = -Math.PI / 2; m.position.set(70, 0.016, zc + off); m.renderOrder = 1; g.add(m); }
    for (const zc of [-W / 4, W / 4]) { line(-6.2, 0.2, zc - 1.5, 0.14); line(-6.2, 0.2, zc + 1.5, 0.14); line(-6.2, -6.06, zc, 3.14); }
  }
  // the finish gantry and the distance boards
  const post = (x, z, h) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, h, 10), mat(0x9aa0a6, 0.4)); p.position.set(x, h / 2, z); p.castShadow = true; p.userData.late = x > 150; g.add(p); };
  post(Q, -W / 2 - 1, 7); post(Q, W / 2 + 1, 7);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.6, W + 2.4), [mat(0x222, 0.5), mat(0x222, 0.5), mat(0x222, 0.5), mat(0x222, 0.5),
    new THREE.MeshBasicNodeMaterial({ map: dragBoard('FINISH · 1/4 MILE', 1024, 96, '#0a0a0a', PAL.accent) }), new THREE.MeshBasicNodeMaterial({ map: dragBoard(ONLY.on ? 'DRAG STRIP' : 'CAR LOT', 1024, 96, '#0a0a0a', '#fefefe') })]);
  bar.position.set(Q, 6.6, 0); bar.userData.late = true; g.add(bar);
  for (const [x, label] of [[Drag.MARKS.sixty, '60 FT'], [Drag.MARKS.eighth, '1/8 MILE'], [Q - 0.5, '1/4 MILE']]) {
    post(x, W / 2 + 2.2, 2.6);
    const bm = new THREE.MeshBasicNodeMaterial({ map: dragBoard(label, 512, 176, '#f4f4f4', '#0a0a0a') });   // 12-24: one plane for each side, each readable (a double-sided plane showed the back mirrored)
    for (const [ry, dz] of [[-Math.PI / 2, 0], [Math.PI / 2, 0.02]]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.9), bm); b.position.set(x, 2.8, W / 2 + 2.2 + dz); b.rotation.y = ry; b.userData.late = x > 150; g.add(b); }
  }
  LPs('strip', 0.45); await nextFrame();
  // UC-35.5 walls along both sides and light poles outside them, so the speed shows as things flashing past (drag_cam.js STRIP;
  // AUTHORED, the page's own): concrete with the page's orange band and its name every 12 m, readable from inside the strip
  const wc = document.createElement('canvas'); wc.width = 1024; wc.height = 128;
  { const c = wc.getContext('2d'), im = c.createImageData(1024, 128);
    { const d = im.data; for (let i = 0, j = 0; i < 1024 * 128; i++, j += 4) { const n = 150 + Math.random() * 26; d[j] = n; d[j + 1] = n - 2; d[j + 2] = n - 6; d[j + 3] = 255; } }
    c.putImageData(im, 0, 0); c.fillStyle = PAL.accent; c.fillRect(0, 0, 1024, 22);
    c.fillStyle = 'rgba(20,20,20,.82)'; c.font = '800 54px "Chakra Petch", sans-serif'; c.textBaseline = 'middle'; const word = ONLY.on ? 'DRAG STRIP' : 'CAR LOT'; c.fillText(word, 40, 78); c.fillText(word, 552, 78); }
  const wt = new THREE.CanvasTexture(wc); wt.colorSpace = THREE.SRGBColorSpace; wt.wrapS = THREE.RepeatWrapping; wt.anisotropy = 8; wt.repeat.set((END + behind) / 24, 1);
  for (const side of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(END + behind, STRIP.wall_top_m, STRIP.wall_thick_m), new THREE.MeshStandardNodeMaterial({ map: wt, roughness: 0.9, metalness: 0 }));
    if (NIGHT_ON) w.material.color.setScalar(0.22); w.position.set((END - behind) / 2, STRIP.wall_top_m / 2, side * STRIP.wall_y_m); w.castShadow = w.receiveShadow = true; g.add(w);
  }
  const nPoles = Math.floor(END / STRIP.pole_every_m) + 1, poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.16, STRIP.pole_h_m, 8), mat(0x8d9399, 0.45), nPoles * 2);
  const heads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.22, 1.6), glowMaterial('#fff4dc', 2.5), nPoles * 2), m4 = new THREE.Matrix4();
  for (let i = 0; i < nPoles; i++) for (const [j, side] of [[0, -1], [1, 1]]) {
    const x = i * STRIP.pole_every_m, z = side * STRIP.pole_y_m;
    poles.setMatrixAt(i * 2 + j, m4.makeTranslation(x, STRIP.pole_h_m / 2, z));
    heads.setMatrixAt(i * 2 + j, m4.makeTranslation(x, STRIP.pole_h_m - 0.1, z - side * 0.7));   // the lamp leans out over the strip
  }
  poles.castShadow = true; g.add(poles, heads);
  LPs('strip', 0.6); await nextFrame();   // the loading number: a frame to draw it between the strip's big sections
  const lateMats = new Set(), hadBefore = new Set(); g.traverse((o) => hadBefore.add(o));
  const crowdKit = buildStands(THREE, g, { poleY: STRIP.pole_y_m, phone: LO_CARS, figures: true });
  g.traverse((o) => { if ((o.isMesh || o.isPoints) && !hadBefore.has(o)) for (const m of [].concat(o.material)) lateMats.add(m); });   // the stands' materials: late (warmSplit)
  const pFigs = import('three/addons/libs/meshopt_decoder.module.js').then(({ MeshoptDecoder }) => crowdKit.loadFigures(new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), new URL('../swarmbreak/models/', import.meta.url).href)).then((k) => { if (k) k.forEach((m) => { m.userData.fig = true; m.userData.late = true; if (NIGHT_ON) for (const mt of [].concat(m.material)) if (mt.map && !mt.emissiveMap) { mt.emissiveMap = mt.map; mt.emissive.setScalar(0.5); } }); }).catch((e) => console.warn('drag: the crowd figures did not load', e));   // 12-23: stands with a crowd and phone flashes on both sides, outside the poles
  window.HOC.crowd = crowdKit;
  LPs('strip', 0.8); await nextFrame();   // the loading number: a frame to draw it between the strip's big sections
  if (NIGHT_ON) { trackView.scene.userData.carLight = carLight(THREE, trackView.scene); nightStands(THREE, [...lateMats]); const gl = []; for (let i = 0; i < nPoles; i++) for (const side of [-1, 1]) gl.push([i * STRIP.pole_every_m, STRIP.pole_h_m - 0.2, side * (STRIP.pole_y_m - 0.7)]); nightGlow(THREE, g, gl, 0xffe2b0, 6).userData.late = true; }   // ?night: pools and streaks of lamp light on the wet road
  // the tree: a post between the lanes behind the start line; each lamp an unlit and a lit material, swapped by the run
  const tree = new THREE.Group(); tree.position.set(5, 0, 0); g.add(tree);          // just past the start line, facing the cars, as on a strip
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.4, 0.5), mat(0x15171a, 0.6)); pole.position.y = 1.7; tree.add(pole);
  const lamps = {}, treeBody = [pole], off = new THREE.MeshStandardNodeMaterial({ color: 0x1b1b1b, roughness: 0.3 });
  const lamp = (name, y, color, r) => {
    const on = glowMaterial(color, 7), list = [];
    for (const z of [-0.42, 0.42]) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), off); m.position.set(-0.12, y, z); tree.add(m); list.push(m); }
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.2, r * 2.6, 1.4), mat(0x0d0e10, 0.5)); housing.position.set(0, y, 0); tree.add(housing); treeBody.push(housing);
    // UC-44.4 the lamp's glow in the haze (drag_fx.js HALO): a soft sprite in front of each bulb, shown only while the bulb is lit
    const halo = haloMaterial(THREE, color), halos = [-0.42, 0.42].map((z) => { const h = new THREE.Sprite(halo.material); h.position.set(-0.14 - r, y, z); h.visible = false; h.renderOrder = 4; tree.add(h); return h; });
    lamps[name] = { list, on, off, halos, halo, r };
  };
  lamp('prestage', 3.5, '#ffd27a', 0.09); lamp('stage', 3.3, '#ffd27a', 0.09);
  lamp('a1', 2.9, '#ffb020', 0.15); lamp('a2', 2.5, '#ffb020', 0.15); lamp('a3', 2.1, '#ffb020', 0.15);
  lamp('green', 1.6, '#3dff7a', 0.16); lamp('red', 1.15, '#ff3b30', 0.16);
  // GFX 11-08 (batch.js): the strip's static parts one draw per material; kept as they are: the tree's lamps (their materials swap),
  // the roads and the grass (the rain and the scenery re-material them), the shafts and the scenery (already a few draws)
  LPs('strip', 0.92); await nextFrame();
  // UC-44.4 the tyre smoke: one pool, one draw call, as many puffs as the page's quality allows (drag_fx.js SMOKE)
  const smoke = buildSmoke(THREE, { quality: GFX_Q, night: NIGHT_ON }); g.add(smoke.mesh);
  batchStatic(THREE, g, { keep: [scenery.group, shafts.mesh, grass, asphalt, pad, smoke.mesh, poles, heads, ...crowdKit.keep, ...treeBody, ...Object.values(lamps).flatMap((L) => [...L.list, ...L.halos])] });
  // the tree's body is the modelled start lights (dragrace/models/); the bulbs and their glow stay the run's own. The plain post shows only if it fails to load
  const pLights = import('three/addons/libs/meshopt_decoder.module.js').then(({ MeshoptDecoder }) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(new URL('../dragrace/models/christmas-tree-start-lights.glb', import.meta.url).href)).then((got) => {
    const o = got.scene, b0 = new THREE.Box3().setFromObject(o), size = b0.getSize(new THREE.Vector3()), k = 3.75 / size.y;
    o.scale.setScalar(k); if (size.x > size.z) o.rotation.y = Math.PI / 2;      // its two columns stand across the lanes
    o.updateMatrixWorld(true);
    const b1 = new THREE.Box3().setFromObject(o), c = b1.getCenter(new THREE.Vector3());
    o.position.set(-c.x + 0.05, -b1.min.y, -c.z);
    tree.add(o); treeBody.forEach((m) => { m.visible = false; }); window.HOC.treeModel = o;
  }).catch((e) => console.warn('drag: the start-lights model did not load, the plain post stays', e));
  scene.add(g);
  // the finish gantry over the quarter-mile line and the light poles down both sides are models (dragrace/models/); the plain poles show only if theirs fails
  const pModels = import('three/addons/libs/meshopt_decoder.module.js').then(async ({ MeshoptDecoder }) => {
    const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), get = (f) => L.loadAsync(new URL('../dragrace/models/' + f, import.meta.url).href).then((r) => r.scene);
    const fit = (o, k) => { const h = new THREE.Group(); o.scale.setScalar(k); o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()); o.position.set(-c.x, -b.min.y, -c.z); h.add(o); return h; };
    const [gantry, pole1] = await Promise.all([get('finish-gantry.glb'), get('track-light-pole.glb')]);
    let size = new THREE.Box3().setFromObject(gantry).getSize(new THREE.Vector3());
    const across = fit(gantry, (2 * STRIP.wall_y_m + 3) / Math.max(size.x, size.z));
    if (size.x > size.z) across.rotation.y = Math.PI / 2;
    across.position.x = Q; across.userData.late = true; scene.add(across);
    size = new THREE.Box3().setFromObject(pole1).getSize(new THREE.Vector3());
    const one = fit(pole1, STRIP.pole_h_m / size.y);
    for (let i = 0; i < nPoles; i++) for (const side of [-1, 1]) {
      const p = one.clone(true); p.position.set(i * STRIP.pole_every_m, 0, side * STRIP.pole_y_m); p.rotation.y = side < 0 ? 0 : Math.PI; p.userData.late = true; scene.add(p);
    }
    poles.visible = false; heads.visible = false; window.HOC.trackModels = { gantry: across };
    // real trees along both walls, where the cameras look (the far forest stays scenery.js's)
    if (!NIGHT_ON) await Promise.all(['roadside-tree-a.glb', 'roadside-tree-b.glb'].map(get)).then((both) => {   // 12-24 ?night: no roadside trees (dark lumps behind the stands)
      const kinds = both.map((t) => fit(t, 1 / new THREE.Box3().setFromObject(t).getSize(new THREE.Vector3()).y));
      const far = LO_CARS ? 230 : GFX_Q === 'low' ? 320 : 520;   // a phone plants fewer, nearer trees (the triangle budget)
      const crowns = kinds.map((k) => { const b = new THREE.Box3().setFromObject(k); return Math.hypot(Math.max(-b.min.x, b.max.x), Math.max(-b.min.z, b.max.z)); });   // of the unit-high tree, whichever way it is turned
      const planted = [];
      for (let i = 0; TREE_ROW.from_m + i * TREE_ROW.every_m < far; i += LO_CARS ? 2 : 1) for (const side of [-1, 1]) {
        const kind = (i + (side > 0 ? 1 : 0)) % 2, o = kinds[kind].clone(true), h = 7.5 + ((i * 7 + (side > 0 ? 3 : 0)) % 5); o.scale.setScalar(h);
        const at = roadsideTree(side, i, crowns[kind] * h);
        o.position.set(at.x, 0, at.z); o.rotation.y = i * 2.3 + side; o.userData.late = true; scene.add(o); planted.push(o);
      }
      window.HOC.roadsideTrees = planted;
    }).catch((e) => console.warn('drag: the tree model did not load', e));
  }).catch((e) => console.warn('drag: the gantry and pole models did not load', e));
  // the halos' size and strength for the day (drag_fx.js haloLook): wider and brighter in the rain, set at the start of a run
  const halo = (rain) => { const H = haloLook(rain); for (const L of Object.values(lamps)) { L.halo.strength.value = H.strength; for (const h of L.halos) h.scale.setScalar(H.size * L.r / 0.15); } };
  // the smoke, the glows and the lamps' lit material are not drawn until the run needs them, so the warm-up would never build them: shown
  // for it (the smoke with nothing in it; behind the loading screen), then put back (tickDrag sets the lamps every frame)
  const warmFx = (on) => { smoke.mesh.visible = on; for (const L of Object.values(lamps)) { for (const h of L.halos) h.visible = on; for (const m of L.list) m.material = on ? L.on : L.off; } };
  return { group: g, lamps, smoke, halo, warmFx, lateMats, ready: Promise.all([pLights, pModels, pFigs]) };   // ready: the start lights, gantry, poles and trees are in the strip (the warm-up waits for them)
}
function setLamp(dv, name, lit) { const L = dv.lamps[name]; for (const m of L.list) m.material = lit ? L.on : L.off; for (const h of L.halos) h.visible = lit; if (dv.night) dv.night.setLamp(name, lit); }   // UC-44.4 its glow with it
// the track's own pieces hide while the strip shows, and come back as they were
function setDragScene(on) {
  const parts = [trackView.ground, trackView.track, trackView.gates, trackView.marker, trackView.dressing];   // the dressing is the track's, not the strip's
  if (on) { trackView.beforeDrag = parts.map((o) => o.visible); parts.forEach((o) => { o.visible = false; }); }
  else if (trackView.beforeDrag) { parts.forEach((o, i) => { o.visible = trackView.beforeDrag[i]; }); trackView.beforeDrag = null; }
  if (dragView) dragView.group.visible = on;
  document.body.classList.toggle('dragmode', on); if (!on) document.body.classList.remove('dragover');   // UC-22.5 the run-over look ends with the strip
  $('drag').hidden = !on;
}
const dragTimeRows = [['rt', 'Reaction'], ['sixty', '60 ft'], ['kmh100', '0-100 km/h'], ['eighth', '1/8 mile'], ['quarter', '1/4 mile']];
// UC-38 the rivals' cars, in the lot's order (rivals.js DRIVERS has one for each), and how many strips have been entered from the lot
const RIVAL_CARS = Object.keys(DRIVERS);   // the four generic cars (12-23)
let rivalN = 0;
function garageWins() { try { const s = JSON.parse(localStorage.getItem('dragrace.garage.v1')); return s && s.wins > 0 ? s.wins | 0 : 0; } catch (e) { return 0; } }   // dragrace/garage.js SAVE_KEY
// dragstory/ UC-DS step 4: the chapter's rival, leaving its reaction after the green, the same jitter as the lot's rivals
function storyRival(id) { const d = STORY_RIVALS[id]; return { key: d.car, driver: d, name: d.name, reaction: d.reaction + (Math.random() * 2 - 1) * JITTER }; }
// UC-DS steps 5-6: inside the story page, the finished (or failed) run is told to it
function tellStory(r) { if (ONLY.story && window.parent !== window) window.parent.postMessage({ type: 'hoc-drag', run: Object.assign({ auto: !!r.selfDrive }, lastDrag) }, location.origin); }
// dragrace/LOAD_FAILURE_NOTE.md 1: a load that fails (a car file that did not download) is said plainly with Try again (strip.js), never the loading screen for ever
async function startDrag(entry, o = {}) {
  hideLoadFail();
  try { await startDragRun(entry, o); } catch (e) { console.error(e); showLoadFail(e, () => startDrag(entry, o)); }
}
function garageHTML(r, s) { return GAR && r.garage ? GAR.finish(r, s, dragResult(r, s)).html : ''; }
// 12-23 the strip's pre-run sims (the player's best and house run, the rival's house run) cost 3.6 s of the page's thread at CPU x4: they run in a worker
// (sim_worker.js, the same functions) while the page builds the sky and the strip, and on the page itself if no worker starts
let simW = null, simSeq = 0; const simPend = new Map();
function simRun(kind, a) {
  const direct = async () => { const C = Chaos || await import('./chaos_vehicle.js'); return kind === 'player' ? playerSims(C, Drag, Replay, a) : rivalSims(C, Drag, a); };
  if (simW === false || typeof Worker === 'undefined') return direct();
  try {
    if (!simW) {
      simW = new Worker(new URL('./sim_worker.js', import.meta.url), { type: 'module' });
      simW.onmessage = (e) => { const p = simPend.get(e.data.id); if (!p) return; simPend.delete(e.data.id); if (e.data.err) p.fail(e.data.err); else p.ok(e.data.ok); };
      simW.onerror = (e) => { if (e.preventDefault) e.preventDefault(); simW = false; for (const p of simPend.values()) p.fail('the sim worker failed'); simPend.clear(); };
    }
  } catch (e) { simW = false; return direct(); }
  return new Promise((ok, fail) => { const id = ++simSeq; simPend.set(id, { ok, fail }); simW.postMessage({ id, kind, a }); })
    .catch((e) => { console.warn('the strip\'s sim worker did not answer, the page runs them itself:', e); return direct(); });
}
async function startDragRun(entry, o = {}) {
  onLot = false; if (window.HOC_SALES) window.HOC_SALES.hide();                      // not over the strip's dials
  if (entry.sim) wantModel(entry.name);                  // UC-32.3
  loadingShow('Rolling the car to the strip…', entry.name);
  // the car models come down while the track is built (they were asked for only after it: 12-23 timeline, track ready at 4.1 s, the first car asked for at 6.5 s, the second at 7.7 s)
  if (entry.sim && ONLY.on) for (const k of [entry.name, ...CLEAN_CARS]) { const m = modelOf(k); if (m && m.skin) skinLoad(m).catch(() => {}); else if (m) { const f = LO_CARS && /^listing_/.test(m.glb) ? m.glb.replace(/\.glb$/, '_lo.glb') : m.glb; loadGlb('data/meshes/' + f).catch(() => {}); } }
  const trackP = prepareTrack(); trackP.catch(() => {});             // the track builds meanwhile (awaited below)
  // the car's files, then the sims asked for NOW: a worker runs them while the track is built
  const [carJson0, gravity, unexported] = await Promise.all([
    entry.sim ? fetchJson('sim_cars/' + entry.name + '.json') : fetchJson('cars.json').then((c) => c.cars[entry.name]),
    fetchJson('physics.json').then((x) => x.gravity_z.value),
    entry.sim ? fetchJson('sim_cars/' + entry.name + '.unexported.json') : fetchJson('chaos_unexported.json').then((x) => x.cars[entry.name])]);
  const garaged = !!GAR && !!entry.sim && !o.online;                  // dragrace/garage.js: this car's upgrades (or a test drive's) in the sim, on a copy of the car file
  const carJson = garaged ? Garage.applyUpgrades(carJson0, o.test ? (o.upg || Garage.emptyUpg()) : GAR.upgOf(entry.name)) : carJson0;
  const opts = { gravityZ: gravity, unexported, angularDampingOnGround: RULES.angular_damping.on_ground, angularDampingInAir: RULES.angular_damping.in_air };
  const houseOpts = DRAGBOX.clutch ? { road: WEATHER.rain ? 'wet' : 'dry' } : undefined;
  const simArgs = { friction: TRACK.surface_friction.road, laneY: DRAG_LANE_Y_CM, step: STEP, houseOpts };
  const playerP = simRun('player', { ...simArgs, carJson, opts }); playerP.catch(() => {}); playerP.then(() => LPs('sims', 0.6), () => {});
  // UC-38 the car in the other lane: a rival (rivals.js), another car of the lot with its own driver, its own house run on the same
  // road, replayed a human reaction after the green. A rerun is a rematch with the same driver; a strip entered from the lot brings
  // the next one
  const kept = o.rematch && race && race.opp && race.opp.rival && race.entry && race.entry.name === entry.name ? race.opp.rival : null;
  const rival = entry.sim && !o.online ? kept || (ONLY.vs ? storyRival(ONLY.vs) : ONLY.on ? easeFirstWin(pickRival(entry.name, RIVAL_CARS.filter((k) => CLEAN_CARS.includes(k)), rivalN++), garageWins()) : pickRival(entry.name, RIVAL_CARS, rivalN++)) : null;
  let rivalP = null;
  if (rival && !o.online) {
    wantModel(rival.key);
    rivalP = (async () => { const rJson = await fetchJson('sim_cars/' + rival.key + '.json'), ux = await fetchJson('sim_cars/' + rival.key + '.unexported.json');
      return { rJson, sims: await simRun('rival', { ...simArgs, rJson, opts: { gravityZ: gravity, unexported: ux, angularDampingOnGround: RULES.angular_damping.on_ground, angularDampingInAir: RULES.angular_damping.in_air } }) }; })();
    rivalP.catch(() => {}); rivalP.then(() => LPs('sims', 1), () => {});
  }
  await trackP; mark('drag: track ready');
  LPstart('strip'); if (!dragView) dragView = await buildDragStrip(trackView.scene); LPs('strip', 1);
  mark('drag: strip built');
  if (NIGHT_ON && !dragView.night) {   // ?night (once per strip): the wet black mirror; the lamps' and the tree's reflections are in the road's own shader (night.js nightRoad)
    const lamps = nightLamps(THREE, [['prestage', 3.5, '#ffd27a'], ['stage', 3.3, '#ffd27a'], ['a1', 2.9, '#ffb020'], ['a2', 2.5, '#ffb020'], ['a3', 2.1, '#ffb020'], ['green', 1.6, '#3dff7a'], ['red', 1.15, '#ff3b30']].map(([name, y, color]) => ({ name, y, color })));
    dragView.night = lamps;
    const roads = []; trackView.scene.traverse((o) => { const m = o.material; if (m && (m.name === 'strip-asphalt' || m.name === 'strip-pad')) roads.push(o); });
    // 12-24 the road is lit by the moon and the sky only: the car's own point lights (carLight) printed pink and orange glints on it that started far below the tyres ("the car hovers"); the lamps', tree's and crowd's streaks are the road's own shader
    const roadLights = THREE.TSL.lights([trackView.sun, ...trackView.scene.children.filter((c) => c.isHemisphereLight)]);
    for (const o of roads) {
      const m = o.material; m.roughness = 0.3; m.metalness = 0.15; if (m.color) m.color.multiplyScalar(m.name === 'strip-pad' ? 0.3 : 0.32); m.envMapIntensity = 0.12; m.lightsNode = roadLights;   // 12-24 (lobby: a giant blurred cyan/white patch in the road): the neon panels of the probe were mirrored in it at 1.6; now a blurrier, weaker reflection, the lamps' streaks are the road's own shader
      if (m.name === 'strip-pad') { o.visible = false; continue; }   // the lighter launch pad is not drawn at night: one road material to build (4 s of node build at CPU x4 each), one draw less
      // the road of the first picture is the plain wet black one; the lamps', the tree's and the crowd's reflections are a second plane just above it (a heavy shader: 1.2 s of node build at CPU x4),
      // built with the late pieces, once START is up
      if (LOW_TIER) {   // the low tier: no second plane, and an unlit road (map x a dark blue) until the first race is over: the lit shader (lights node, env, 0.4 s at x4) is built for the first picture otherwise
        const bm = new THREE.MeshBasicNodeMaterial({ map: m.map, color: m.color.clone().multiply(new THREE.Color(1.2, 1.5, 2.4)) }); bm.name = 'strip-asphalt-simple'; o.userData.fullMat = m; o.material = bm; (dragView.simpleRoads || (dragView.simpleRoads = [])).push(o); continue;
      }
      const wm = new THREE.MeshStandardNodeMaterial({ map: m.map, roughness: 0.3, metalness: 0.15 }); wm.color.copy(m.color); wm.envMapIntensity = 0.12; wm.lightsNode = roadLights;   // (not m.clone(): a node material's clone came back with roughness 1 and no map: a lilac matte road)
      const wet = new THREE.Mesh(o.geometry, wm); wet.material.name = 'strip-asphalt-wet'; wet.rotation.copy(o.rotation); wet.position.copy(o.position); wet.position.y += 0.003; wet.receiveShadow = true; wet.userData.late = true; o.parent.add(wet);
      nightRoad(THREE, wet.material, { every: STRIP.pole_every_m, poleY: STRIP.pole_y_m, headY: STRIP.pole_h_m - 0.1, headIn: 0.7, lamps, treeX: 4.86, finishX: Drag.MARKS.quarter, stands: { y: 1.8, z: STRIP.pole_y_m + 6 } });
    }
  }
  window.HOC.dragView = dragView;                                       // UC-44.4 the page check: the smoke pool, the tree's glows
  window.HOC.track = trackView;
  if (race && race.car) { trackView.scene.remove(race.car.group); if (race.ghostCar) trackView.scene.remove(race.ghostCar); if (race.opp) trackView.scene.remove(race.opp.car.group); }
  mode = 'show';
  setDragScene(true);
  clearSkids(trackView.skids);
  const car = entry.sim ? await simBody(entry.name, carJson) : await buildCar(entry);
  trackView.scene.add(car.group);
  car.group.matrixAutoUpdate = false;
  const wi = wheelInfo(entry.name, carJson);
  addTyreShadows(THREE, car.group, carJson.bounds_cm.value, wi);   // 12-24 a dark patch under each tyre, day and night
  car.wi = wi;
  if (garaged) {   // 12-24: what the upgrades look like on the car (dragrace/upgrade_marks.js)
    car.marks = addUpgradeMarks(THREE, car.group, carJson.bounds_cm.value, o.test ? (o.upg || Garage.emptyUpg()) : GAR.upgOf(entry.name), wi);
  }
  if (NIGHT_ON) nightCar(THREE, car.group, carJson.bounds_cm.value, entry.name);   // the car in the dark: gunmetal paint, lit tail lights
  mark('drag: car body and files'); LPs('car', 1);
  const strip = Drag.flatStrip(TRACK.surface_friction.road);                // the template road's READ grip
  const stage = Replay.stagePoint(carJson, DRAG_LANE_Y_CM);           // the nose on the line, in the left lane (drag_replay.js: a claim's check stages it the same way)
  const settle = (v) => Replay.settle(Chaos, v, stage, strip, STEP);  // reset at the stage, settled on its springs (drag_replay.js, shared with the check)
  const v = settle(Chaos.makeVehicle(carJson, opts)); mark('drag: vehicle settled');
  const { best, house } = await playerP; mark('drag: best and house run in'); LPs('sims', 0.7);   // the sim's own best run, for the slip (DERIVED); UC-40: the house car on the same road, UC-25.2: R.J.Thompson's run on this car's board (DERIVED) - run by the worker (strip_sims.js)
  const opp = o.online ? await onlineOpp(o.online, gravity, strip) : rival ? await rivalRun(rival, rivalP) : null; mark('drag: rival run'); LPs('sims', 1);   // UC-42
  const camKey = entry.sim ? 'SportsCar' : entry.name;
  const arm = CAMS.cars[camKey].BackSpringArm, cam = CAMS.cars[camKey].BackCamera;
  audio.setVoice(carVoice(entry));                                      // UC-50.2
  race = { kind: 'drag', entry, car, carJson, v, strip, best, house, pts: best.points, run: Drag.makeRun(), x0: v.pos[0], now: 0, rig: makeRig(arm), fov: cam.field_of_view,
           wheelWidths: carJson.wheels.map((w) => w.setup.wheel_width.value), throttle: 0, camKey, presses: [], gradeT: 0, front: false, slipShown: false, padPrev: {},
           director: makeDirector(), body: carJson.bounds_cm.value };   // UC-35: the filmed run, framed on the car's own READ bounds
  race.opp = opp;                                                      // UC-38
  if (garaged) GAR.setup(race, entry.name, o); else { document.body.classList.remove('hasnos'); if (GAR) GAR.testBanner(false); }   // the upgrades and the nitrous button
  race.kick = makeKick(); race.fxSpeed = null; race.fxGear = 0; race.fxRpm01 = 0; race.fin = null;   // UC-44.4 the camera's answer to the car, the shifts heard, the line
  $('dfin').hidden = true; $('dphoto').hidden = true; document.body.classList.remove('dragfin');
  race.online = o.online || null; race.onlineGo = false; race.sentFinish = false; race.onlineResult = null;   // UC-42 an online match
  race.clutchMode = DRAGBOX.clutch;                                    // UC-34: in neutral, the pedal up, the gate drawn
  race.road = WEATHER.rain ? 'wet' : 'dry';                           // UC-40: the run's road, kept for the run (the rain switch starts a new run)
  race.antiStall = race.clutchMode && antiStallOn();                  // UC-56.3 for the whole run (the tape says it once)
  race.tape = entry.sim ? Replay.makeTape({ car: entry.name, clutch: race.clutchMode, road: race.clutchMode ? race.road : null, antiStall: race.antiStall }) : null;   // UC-46: the run as the sim takes it, for a first place's coffee
  race.selfDrive = false;                                             // UC-45: the visitor drives until they press AUTO
  if (race.clutchMode) { const layout = Sim.gateLayout(v.cfg.trans.forward.length); race.gate = { layout, knob: Sim.knobFor(0, layout), gear: 0 }; race.pedal = { depth: 0, held: false, anchor: 0, prev: 0 }; race.cut = null; }
  document.body.classList.toggle('clutchmode', race.clutchMode); drawGate(race); drawPedal(race);
  race.armed = false; race.over = null; document.body.classList.remove('dragover'); $('dfail').hidden = true; $('dstart').hidden = !!race.online;   // UC-22.1b staged, the tree dark (UC-42: the lobby's Ready instead)
  mark('drag: race object'); race.cluster = await buildCluster(entry, v, race.pts); mark('drag: cluster');              // UC-36: the car's own cluster, or the page's tach (36.1a)
  const tachEl = $('hud-speed'); tachEl.querySelector('svg.tach')?.remove();
  race.tach = buildTach(tachEl, v.cfg.engine.maxRPM, Math.min(...race.pts));   // the red band from the earliest derived shift point
  $('dslip').hidden = true; $('dgrade').textContent = '';
  $('dtimes').innerHTML = dragTimeRows.map(([k, l]) => '<div data-k="' + k + '"><span>' + l + '</span><b>--</b></div>').join('');
  race.title = entry.sim ? (LOT_CARS.find((c) => c.key === entry.name) || {}).title || SHORT[entry.name] || entry.name : entry.name;
  const vsName = o.online ? o.online.name : opp ? opp.rival.name : null, vsCar = o.online ? o.online.car : opp ? opp.rival.key : null;
  $('dcar').textContent = vsName ? (SHORT[entry.name] || race.title) + ' vs ' + vsName.toUpperCase() + ' · ' + SHORT[vsCar] : race.title;   // UC-38.1 / UC-42 who you race
  $('dsayn').textContent = opp && opp.rival ? opp.rival.name.toUpperCase() + ' · ' + SHORT[opp.rival.key] : '';
  $('dkeys').hidden = false; mouseGas.clear();                          // UC-34.1d the controls, while staged
  syncAuto(); prizeTease(race); $('dhow').hidden = !!race.online;   // UC-52.2 the ? by AUTO
  { let seen = false; try { seen = localStorage.getItem(FTUE_KEY) === '1'; } catch (e) { seen = false; } if (!seen) showFtue(race); }   // UC-52.2 the first strip on this device
  coachStart(race, false);                                             // UC-51.1 until a launch has been coached to its end on this device
  syncLive();
  race.camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 3000);
  const wxChanged = rainDay.set(WEATHER.rain);                          // UC-40: rain or dry, as the switch says at the start of the run
  dragView.halo(WEATHER.rain); dragView.smoke.clear();                  // UC-44.4 the tree's glow for the day; no smoke left from the last run
  mark('drag: hud'); race.post = makePost(renderer, trackView.scene, race.camera, { bloomStrength: 0.35, bloomRadius: 0.3, bloomThreshold: 1.2, vignette: 0.45, bloomCap: 6, saturation: 1.08, lowTier: LOW_TIER }); mark('drag: post made');   // UC-40.4 the strip's shafts are in its scene, not the post
  mark('drag: car and rivals built');
  // UC-44.4 / UC-30 / UC-44.2 the strip behind the loading screen, a step a frame (the old warm-up's steps 16 ms apart fell inside one frame,
  // so only the first drew anything: measured 11-08 by both the strip's and the speed pass), and the loading screen goes once the GPU has
  // every pipeline the staged picture asked for. 12-23: the crowd, the hills and the far models (late) are built after the strip opens
  // (warmSplit), and the tree waits for them (armDrag) for up to 3 s
  // 12-24 round 3: the FIRST run warms in two goes. The strip as it stands (sky, road, lines, walls, both cars) is warmed at once, while the models
  // (the tree, the gantry, the poles, the trees, the crowd's figures) are still on their way: that wait was 1.5 - 4 s of idle main thread at CPU x4. Then
  // the models join and the strip's group is warmed again for what came (cached pipelines are cheap). A second run (rematch) warms once, as before.
  const isLate = (m) => { for (const x of [].concat(m.material)) if (dragView.lateMats.has(x)) return true; for (let o = m; o; o = o.parent) if (o.userData && o.userData.late) return true; return false; };
  const canStep = () => { const r = race; return !(r && r.kind === 'drag' && r.armed && !r.over && r.run && r.run.green !== null && !r.run.done); };   // the late pieces wait while a run is on, and go on at its end
  let lateGo; const goLate = new Promise((res) => { lateGo = res; });
  const warmNow = (go, only = null) => warmSplit(trackView.scene, () => { race.post.render(); if (!SHORT_SCREEN.matches) tyreWarm(race.camera); },   // a phone on its side has no tyre camera (tyreOpen), so its pass is not warmed: 6.4 s of warm-up became 3.3 s (MEASURED 12-22, ?notyre A/B, real GPU)
    () => { if (!SHORT_SCREEN.matches) tyreWarm(race.camera); }, 'strip', (m) => !isLate(m), go, canStep,
    (i, n, last) => LPs('warm', last ? 0.93 : 0.85 * i / n), only);   // the loading number
  let W, W1 = null, w1go;
  LPstart('warm');
  if (!dragView.warmedOnce) {
    dragView.warmFx(true);                                              // UC-44.4 the smoke's and the glows' shaders built here too
    const seen = new Set(drawables(dragView.group));                    // what the strip's group holds now; what joins it later is the second go's
    W1 = warmNow(new Promise((res) => { w1go = res; }));                // its late pieces (crowd, hills) wait until the second go's late pieces are done
    await dragView.ready; mark('drag: strip models in'); LPs('files', 1);   // the models join the strip a little after it
    await W1.nearDone; dragView.warmFx(false); dragView.warmedOnce = true;
    const fresh = drawables(dragView.group).filter((m) => !seen.has(m)), news = { traverse: (f) => fresh.forEach(f) };   // the start lights' model, the crowd's figures: inside the group, warmed already as a piece
    W = warmNow(goLate, [...trackView.scene.children.filter((c) => c !== dragView.group), news]); W.allDone.catch(() => {}).finally(w1go);
  } else { await dragView.ready; mark('drag: strip models in'); LPs('files', 1); const fx = !warmed.has(dragView.group); if (fx) dragView.warmFx(true); W = warmNow(goLate); W.nearDone.then(() => { if (fx) dragView.warmFx(false); }, () => {}); }
  await W.nearDone;
  if (W1) dragView.warmFx(false);
  if (wxChanged) race.post.render();                                    // UC-40: the weather's new shaders built behind the loading screen too
  if (window.LP) { window.LP.done(); await nextFrame(); }              // 100 %, drawn once: START works from here
  await loadingDone();
  audio.start();
  loadSfx(audio).catch((e) => reportError(e));                         // UC-34 4b the stick's sounds
  loadTakes(audio, new URL('../audio/dragrace/', import.meta.url).href).catch((e) => console.warn('drag: the recorded launch and shift takes did not load', e));   // 12-24 the audio session's takes (audio/dragrace)
  window.HOC.state = race;
  mode = 'drag';
  $('showroom').style.display = 'none'; $('race').style.display = 'block'; document.body.classList.add('inrun'); mark('INRUN');
  if (CLEAN) setTimeout(() => { if (race && race.kind === 'drag' && !race.run.done) window.HOC.dragBot(); }, 900);   // ?clean: the house driver runs it
  if (!o.online) setTimeout(() => autoLobby().catch((e) => reportError(e)), LOBBY_DELAY_MS);   // UC-53.1 once the strip is up (mode drag), after its first frames
  { const late = Promise.all([W.allDone, W1 ? W1.allDone : null]).catch((e) => reportError(e)).finally(() => { if (dragView.lateWarm === late) dragView.lateWarm = null; }); dragView.lateWarm = late; lateGo(); }   // the late pieces, now the loop draws the strip
}
document.querySelectorAll('#dtouch button[data-d]').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); dragPress(b.dataset.d); }));   // a phone's shift buttons
{ const gas = $('dgas');                                     // UC-35 6b: the strip's gas, on the left, held as the race's own gas button
  gas.addEventListener('pointerdown', (e) => { e.preventDefault(); touch.throttle = true; gas.classList.add('on'); });   // UC-50.4 lit while held
  const letGo = () => { touch.throttle = false; touch.brake = false; touch.left = false; touch.right = false; try { mouseGas.clear(); } catch (e) { /* not built yet */ } gas.classList.remove('on'); };
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) gas.addEventListener(ev, letGo);
  // 12-24 (Kit's test with real touches): hold the gas, then switch app / hide the tab / leave the page: the finger's release never arrives and the car kept accelerating
  addEventListener('blur', letGo); addEventListener('pagehide', letGo); document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); }); }
// UC-41 the sales chat: what is on the visitor's page (relay rules.js readPage checks every field) and the two things it may do
window.HOC.salesPage = () => {
  const lot = show.slides[show.index], lotCar = lot && lot.def.kind === 'listing' ? lot.def.listing.key : null;
  const view = mode === 'drag' ? 'drag' : mode === 'drive' ? 'drive' : 'lot';
  const page = { view, car: view === 'drag' && race ? race.entry.name : lotCar };
  if (lastDrag) page.run = Object.fromEntries(Object.entries(lastDrag).filter(([, v]) => v !== null && v !== undefined));
  return page;
};
window.HOC.salesAct = (a) => {
  if (a.name === 'drag_race') { startDrag({ name: a.car, sim: true, drivable: true }).catch((e) => reportError(e)); return; }
  if (a.name === 'show_car') {
    const i = show.slides.findIndex((s) => s.def.kind === 'listing' && s.def.listing.key === a.car);
    if (i < 0) throw new Error('salesAct: ' + a.car + ' is not on the lot');
    if (mode !== 'show') backToShowroom();
    select(i); return;
  }
  throw new Error('salesAct: the page cannot ' + a.name);
};
window.HOC.dragBot = () => { if (race && race.kind === 'drag') { race.bot = true; armDrag(); } };   // the bot presses START too
// UC-45 AUTO (the owner 11-08: "add a button to go to automatic driving but when they press the button tell them that you can't have
// a leaderboard score in automatic mode that's cheating!"): the car drives itself, the house driver on the strip (both gearboxes, from
// wherever the run is) and the sim's driver on the circuit; the run is marked AUTO and never goes on a board or a record
function autoDrive() {
  const r = race;
  if (!r || r.selfDrive || r.online) return;
  if (r.kind === 'drag') { if (mode !== 'drag' || r.over || r.run.done) return; r.bot = true; if (!r.armed) armDrag(); }
  else { if (mode !== 'race') return; r.auto = AI.makeDriver(trackView.line, r.v); }
  r.selfDrive = true; syncAuto();
  const el = $('autonote');
  el.innerHTML = '<b>AUTO:</b> the car drives itself. You can\'t have a leaderboard score in automatic mode' + (r.kind === 'drag' && r.prizeOpen ? ', or the coffee' : '') + ': that\'s cheating!';
  el.hidden = false; clearTimeout(autoDrive.t); autoDrive.t = setTimeout(() => { el.hidden = true; }, 5000);   // AUTHORED: 5 s to read it
}
function syncAuto() {                                                  // UC-45 the button: there while a run can still be handed over
  const b = $('auto'), r = race, on = !!(r && r.selfDrive);
  b.hidden = !r || !!r.online || (r.kind === 'drag' && !on && (!!r.over || r.run.done));
  b.textContent = on ? 'AUTO ON' : 'AUTO'; b.setAttribute('aria-pressed', String(on)); b.disabled = on;
}
tapOn($('auto'), autoDrive);
// UC-52.2 the first drive (the owner 11-09: "highlight the controls, the user doesn't know what they are first time! a first time FTUE
// popup"): a card of this device's controls for this gearbox, the real controls ringed while it shows; once per device (kept), the ? again
const FTUE_KEY = 'hoc.ftue.strip';
let ftueOn = false;                                                   // the card or the rings are showing (a phone shows the rings only)
function ftueLines(r) {
  const coarse = matchMedia('(pointer:coarse)').matches, L = [];
  if (r.clutchMode) {
    L.push(['CLUTCH', coarse ? 'the slider on the left: slide it down to press it in' : 'the mouse wheel: roll down to press it in, up to let it out', coarse ? 'dslider' : 'dpedal']);
    L.push(['GEARS', coarse ? 'drag the knob in the gate, with the clutch in' : 'drag the knob, or keys 1 to 7 (N neutral), with the clutch in', 'dgate']);
    L.push(['GAS', coarse ? 'the pedal beside the gate: hold it' : 'hold a mouse button, W, the up arrow or Space', coarse ? 'dgas' : 'dgasm']);
  } else {
    L.push(['GAS', coarse ? 'the pedal: hold it' : 'hold W, the up arrow or Space', coarse ? 'dgas' : null]);
    L.push(['SHIFT', coarse ? 'the up and down buttons' : 'E or Shift up, Q down', null]);
  }
  L.push(['START', coarse ? 'press it, then go on the green' : 'press it (or Space), then go on the green', 'dstart']);
  return L;
}
function showFtue(r, asked = false) {
  const el = $('dftue');
  if (!r || r.kind !== 'drag' || r.online) return;
  const L = ftueLines(r);
  $('dftuel').innerHTML = L.map(([k, w]) => '<li><b>' + esc(k) + '</b>' + esc(w) + '</li>').join('');
  for (const [, , id] of L) if (id && $(id)) $(id).classList.add('ftue-ring');
  el.hidden = !asked && matchMedia('(pointer:coarse)').matches; el.classList.toggle('asked', asked); if (asked) document.body.appendChild(el);   // out of the HUD's stacking, over the notices   // a phone gets the card when it asks (the menu's HOW TO DRIVE)
  const tr = $('dtrac').getBoundingClientRect(), tw = $('dtracw').getBoundingClientRect();   // under the traction bar and its word, clear of both (11-09: it sat on them)
  el.style.top = Math.round(Math.max(96, tr.height ? tr.bottom : 0, tw.height ? tw.bottom : 0) + 8) + 'px'; ftueOn = true;   // a phone: the rings and the controls' own line under START (#dkeys); a card there would sit on START
}
function hideFtue() {
  if (!ftueOn) return;
  ftueOn = false; $('dftue').hidden = true; document.querySelectorAll('.ftue-ring').forEach((e) => e.classList.remove('ftue-ring'));
  try { localStorage.setItem(FTUE_KEY, '1'); } catch (e) { /* a private window keeps none: the card comes again next time */ }
}
$('dftuego').addEventListener('click', hideFtue);
$('dhow').addEventListener('click', () => { showFtue(race); if (race && !race.armed) coachStart(race, true); });   // UC-51.1 the ? coaches the launch again
// UC-51.1 the launch, coached (the owner 11-09: "add a launch tutorial"): the first strips on this device, or the ?, walk the launch one
// step at a time in the controls' line under START, each step done when the car shows it (the pedal, the gate, the tree, the clutch
// out, the first graded shift), never on a timer, its control ringed. Not in AUTO, online, or a bot's run (it comes again next time).
// The revs' band is the car's own: from bogRPM (traction.js: the lowest rpm at the torque curve's peak, READ) to the red (the earliest
// derived shift point, the tach's red band). A test browser coaches only when asked (?coach=1), so the other checks keep their line
const COACH_KEY = 'hoc.coach.strip', COACH_KEY_PADDLES = 'hoc.coach.paddles';   // UC-56: each gearbox's launch coached once
const coachKey = (r) => (r.clutchMode ? COACH_KEY : COACH_KEY_PADDLES);
const COACH_DONE_S = 2.5;                                              // AUTHORED: how long "that is a launch" stays
const DKEYS_HTML = $('dkeys').innerHTML;
const coachAllowed = () => !navigator.webdriver || new URLSearchParams(location.search).get('coach') === '1';
const rpmText = (x) => (Math.round(x / 50) * 50).toLocaleString('en-CA');
function coachSteps(r) {
  const coarse = COARSE.matches, run = r.run;
  if (r.clutchMode) return [
    { say: coarse ? 'Slide the clutch all the way down' : 'Clutch in: roll the wheel all the way down', ring: coarse ? 'dslider' : 'dpedal', done: () => r.pedal.depth >= Sim.FULL_CLUTCH },
    { say: coarse ? 'Drag the knob up into 1' : 'Drag the knob into 1, or press 1', ring: 'dgate', done: () => r.gate.gear === 1 },
    { say: coarse ? 'Press START' : 'Press START or Space', ring: 'dstart', done: () => r.armed },
    { say: () => { const [lo, hi] = r.coach.band, rpm = r.v.engineRPM, w = rpm < lo ? 'low' : rpm >= hi ? 'high' : 'good';
        return coarse ? 'Gas: revs ' + rpmText(lo) + '-' + rpmText(hi) + ' (' + rpmText(rpm) + ' ' + w + ')' : 'Gas, the clutch still in: revs ' + rpmText(lo) + ' to ' + rpmText(hi) + ' (now ' + rpmText(rpm) + ', ' + w + ')'; },
      ring: coarse ? 'dgas' : 'dgasm', done: () => run.green !== null },
    { say: 'GREEN: clutch out, gas floored', ring: coarse ? 'dslider' : 'dpedal', done: () => run.leave !== null && r.pedal.depth === 0 },
    { say: coarse ? 'Shift light: clutch in, 2, out' : 'On the shift light: clutch in, 2, clutch out', ring: 'dgate', done: () => run.shifts.length > 0 },
  ];
  return [
    { say: coarse ? 'Press START' : 'Press START or Space', ring: 'dstart', done: () => r.armed },
    { say: 'On the green: hold the gas', ring: coarse ? 'dgas' : null, done: () => run.leave !== null },
    { say: coarse ? 'Shift light: the up button' : 'On the shift light: E or Shift', ring: null, done: () => run.shifts.length > 0 },
  ];
}
function coachStart(r, again) {
  if (!r || r.kind !== 'drag' || r.online || r.bot || r.selfDrive || !coachAllowed()) return;
  if (!again && lobbyGet(coachKey(r)) === '1') return;
  if (r.coach) coachEnd(r, false);
  r.coach = { i: 0, doneAt: null, ring: null, said: '', test: false, band: r.clutchMode ? [bogRPM(r.v), Math.min(...r.pts)] : null };
  r.coach.steps = coachSteps(r);
  const k = $('dkeys');
  k.innerHTML = '<b id="dcoachn"></b><span id="dcoachw"></span><button type="button" id="dcoachskip">Skip</button>';
  k.classList.add('coach'); k.hidden = false;
}
function coachEnd(r, seen) {
  if (!r || !r.coach) return;
  if (r.coach.ring) $(r.coach.ring)?.classList.remove('ftue-ring');
  r.coach = null;
  const k = $('dkeys'); k.classList.remove('coach'); k.innerHTML = DKEYS_HTML;
  if (r.armed) k.hidden = true;                                        // in a run the controls' line has had its 3 s
  if (seen) lobbySet(coachKey(r), '1');
}
function coachTick(r) {
  const C = r.coach;
  if (!C) return;
  if (r.bot || r.selfDrive || r.online) return coachEnd(r, false);     // AUTO took over: coached again next time
  if (!C.test) {
    if (C.doneAt === null) { while (C.i < C.steps.length && C.steps[C.i].done()) C.i++; if (C.i >= C.steps.length) C.doneAt = r.run.t; }
    else if (r.run.t - C.doneAt > COACH_DONE_S) return coachEnd(r, true);
  }
  const s = C.steps[Math.min(C.i, C.steps.length - 1)], fin = C.doneAt !== null;
  const say = fin ? 'That is a launch. Keep shifting on the light.' : typeof s.say === 'function' ? s.say() : s.say;
  const ring = !fin && s.ring && !ftueOn ? s.ring : null;
  if (ring !== C.ring) { if (C.ring) $(C.ring)?.classList.remove('ftue-ring'); if (ring) $(ring)?.classList.add('ftue-ring'); C.ring = ring; }
  if (say !== C.said) { C.said = say; $('dcoachn').textContent = fin ? 'LAUNCH' : 'LAUNCH ' + (C.i + 1) + '/' + C.steps.length; $('dcoachw').textContent = say; $('dcoachskip').hidden = fin; }
}
$('dkeys').addEventListener('click', (e) => { if (e.target.id === 'dcoachskip') coachEnd(race, true); });
window.HOC.coachTest = (i) => { const r = race; if (i === null) return coachEnd(r, false); coachStart(r, true); if (!r.coach) return; r.coach.test = true; r.coach.i = i; coachTick(r); };   // test/layout9.py: each step laid out

// UC-51.2 the tyre camera (the owner 11-09: "a camera that shows the tires so we can see the hookup better"): from START until a few
// seconds after the car leaves, a small view low beside the rearmost driven tyre on the side away from the other car, drawn into its
// own corner of the same canvas (scissored) over the main picture; placed clear of the HUD, or skipped and said. Motion off keeps it
const TYRE_CAM = { SIDE_CM: 115, AHEAD_CM: 150, DOWN_CM: 8, LOOK_BACK_CM: 25, VFOV: 40, FAR_M: 30, AFTER_S: 3, W_VW: 0.2, W_MIN: 140, W_MAX: 300 };   // AUTHORED: its framing, how far it sees (measured 11-09: 400 m cost 4.3 ms a frame, CPU, the strip's scenery all drawn twice), how long it stays after the car leaves, its size
function tyreWheel(r) {                                                // the wheel's rest point is READ (chaos_vehicle.js cfg.wheels[i].rest)
  const v = r.v, driven = v.w.map((w, i) => (w.engine ? i : -1)).filter((i) => i >= 0);
  if (!driven.length) return null;
  const back = Math.min(...driven.map((i) => v.cfg.wheels[i].rest[0])), rear = driven.filter((i) => v.cfg.wheels[i].rest[0] <= back + 1);
  let side = 1;
  if (r.opp && r.opp.car) {
    const o = new THREE.Vector3().setFromMatrixPosition(r.opp.car.group.matrix), me = toThreePoint(v.pos), Yt = toThreeDir(r.v.rot.map((row) => row[1]));
    side = (o.x - me[0]) * Yt[0] + (o.y - me[1]) * Yt[1] + (o.z - me[2]) * Yt[2] > 0 ? -1 : 1;
  }
  return rear.find((i) => Math.sign(v.cfg.wheels[i].rest[1]) === side) ?? rear[0];
}
function tyreOpen(r) {
  tyreClose(r);
  const el = $('dtyre'); r.tyre = null;
  const i = tyreWheel(r);
  if (i === null) { r.tyre = { off: 'no driven wheel' }; return; }
  if (SHORT_SCREEN.matches) { r.tyre = { off: 'short screen' }; return; }   // a phone on its side: no corner that is not on the road or a car
  const W = innerWidth, w = Math.round(Math.max(TYRE_CAM.W_MIN, Math.min(TYRE_CAM.W_MAX, W * TYRE_CAM.W_VW))), h = Math.round(w * 9 / 16);
  const boxes = hudBoxes(), x = W - w - 14;
  const top = [innerHeight - h - 40, 52].find((t0) => clearOf(boxes, x, t0, x + w, t0 + h));   // the bottom right corner, else under the times
  if (top === undefined) { r.tyre = { off: 'no room on this screen' }; $('dgrade').textContent = 'Tyre camera: no room on this screen'; return; }
  r.tyre = { i, cam: tyreCamFor(w, h), inset: tyreInsetFor(w, h), rect: { x, y: top, w, h }, ms: 0, frames: 0, firstMs: null };
  Object.assign(el.style, { left: x + 'px', top: top + 'px', width: w + 'px', height: h + 'px' }); el.hidden = false;
}
function tyreClose(r) { $('dtyre').hidden = true; if (r && r.tyre) r.tyre.cam = null; }
// one inset and one camera for every run, drawn with each piece behind the strip's loading screen (measured 11-09: made at START, the
// first frame took 905 ms, the tree starting under a frozen page: three keeps each object's draw state per camera and target, so a
// new camera or target rebuilt them all); resized for each run's corner: the same target and camera, so nothing is rebuilt
let tyreInset = null, tyreCam = null;
function tyreCamFor(w, h) { if (!tyreCam) tyreCam = new THREE.PerspectiveCamera(TYRE_CAM.VFOV, w / h, 0.05, TYRE_CAM.FAR_M); else { tyreCam.aspect = w / h; tyreCam.updateProjectionMatrix(); } return tyreCam; }
function tyreInsetFor(w, h) { if (!tyreInset) tyreInset = makeInset(renderer, w, h); else tyreInset.setSize(w, h); return tyreInset; }
function tyreWarm(camera) { const c = tyreCamFor(64, 36); c.position.copy(camera.position); c.quaternion.copy(camera.quaternion); c.updateMatrixWorld(); tyreInsetFor(64, 36).draw(trackView.scene, c, 0, 0, 1, 1); }   // a 1 px corner, under the loading screen
function tyreFrame(r, v, X, Y, Z) {
  const T = r.tyre, run = r.run;
  if (!T || !T.cam) return;
  if (run.done || r.over || (run.leave !== null && run.t - run.leave > TYRE_CAM.AFTER_S)) return tyreClose(r);
  const t0 = performance.now(), rest = v.cfg.wheels[T.i].rest, s = Math.sign(rest[1]) || 1;
  const at = (fx, fy, fz) => toThreePoint([0, 1, 2].map((k) => v.pos[k] + X[k] * fx + Y[k] * fy + Z[k] * fz));
  const eye = at(rest[0] + TYRE_CAM.AHEAD_CM, rest[1] + s * TYRE_CAM.SIDE_CM, rest[2] - TYRE_CAM.DOWN_CM), look = at(rest[0] - TYRE_CAM.LOOK_BACK_CM, rest[1], rest[2] - TYRE_CAM.DOWN_CM);
  const cam = T.cam; cam.position.set(...eye); cam.up.set(...toThreeDir(Z)); cam.lookAt(...look); cam.updateMatrixWorld();
  T.inset.draw(trackView.scene, cam, T.rect.x, T.rect.y, T.rect.w, T.rect.h);
  const dt = performance.now() - t0;                                    // the cost of the second view, CPU side (test/coach_check.py reports it); the first frame builds its pipeline
  if (T.firstMs === null) T.firstMs = dt; else { T.ms += dt; T.frames++; }
}
addEventListener('resize', () => { if (race && race.tyre && race.tyre.cam) tyreClose(race); });   // its corner was measured for the old size

// UC-22.1b the tree waits for the driver: the strip opens staged with the tree dark; START (Space or Enter) begins it
function armDrag() {                                                  // UC-42: online, only GO starts the tree
  if (!(mode === 'drag' && race && race.kind === 'drag') || race.armed || race.over || (race.online && !race.onlineGo)) return;
  if (dragView && dragView.lateWarm && !race.armGo) {                   // 12-23 the strip's crowd and far models are still being built: the tree starts when they are, at the latest 3 s after START (AUTHORED)
    if (!race.armHold) { const r0 = race; r0.armHold = true; $('dstart').hidden = true; Promise.race([dragView.lateWarm, pause(3000)]).then(() => { r0.armGo = true; if (race === r0) armDrag(); }); }
    return;
  }
  race.armed = true; $('dstart').hidden = true; $('dprize').hidden = true; hideFtue(); hideGfx();   // UC-52.2 the card goes on START
  blip(audio, 'count'); if (race.opp && race.opp.say && race.opp.say.moment === 'stage') race.opp.say = null;   // (round 25 had put the comment above in front of this line, silencing both)
  $('dtracw').hidden = false;                                          // the traction word back for the run, before the two below measure around it
  syncLive();                                                          // UC-53 a phone's lobby line moves for the run first (the camera must see it there)
  tyreOpen(race);                                                      // UC-51.2 the tyre camera, placed now START and the card are gone
}
// UC-22.5 a run that failed (a stall, a red light): FAIL, why in a word, and one RESTART; the driving HUD goes
function showFail(r, why) {
  r.over = 'fail'; $('dstart').hidden = true; document.body.classList.add('dragover'); $('dfailw').textContent = why; $('dfail').hidden = false; blip(audio, 'count');
  if (r.online) sendOnlineFinish(r);                                   // UC-42.5 a stall or a red light is a finish too
  const o = r.opp, line = o && o.rival ? rivalSay(r, why === 'Stalled' ? 'stall' : 'red') : null;   // UC-38.4 the rival has a word
  $('dfailq').hidden = !line; $('dfailq').textContent = line ? o.rival.name + ': "' + line + '"' : '';
  if (GAR) GAR.fail(r);                                                // a red light or a stall pays nothing and ends the streak
  lastDrag = { car: r.entry.name, foul: !!r.run.foul, stalled: why === 'Stalled', result: 'none', rival: o && o.rival ? { name: o.rival.name, car: o.rival.key } : null };   // UC-41 for the chat
  tellStory(r);
}   // the page check: gas on the green, every shift at its derived point, through the same presses
window.HOC.dragTick = (dt) => tickDrag(dt);                                      // the page check steps frames itself (a background page draws few)
function dragPress(dir, bot = false) {
  if (!(mode === 'drag' && race && race.kind === 'drag' && !race.run.done) || (race.selfDrive && !bot)) return;   // UC-45: under AUTO only the house driver shifts
  if (race.clutchMode) requestGear(race, race.gate.gear + (dir === 'up' ? 1 : -1)); else race.presses.push(dir);   // UC-34: through the gate
}
function gradePop(text, kind) { const el = $('dgrade'); el.textContent = text; el.className = 'g-' + kind; void el.offsetWidth; el.classList.add('pop'); document.body.classList.add('gradeon'); clearTimeout(gradePop.t); gradePop.t = setTimeout(() => document.body.classList.remove('gradeon'), 1700); }   // the shift word wins over the traction word (index.html body.gradeon)
function gradeShift(r, gear, rpm) {                                   // UC-22.3 an upshift graded against the gear it leaves
  const grade = Drag.noteShift(r.run, gear, rpm, r.pts[gear - 1], r.v.cfg.engine.maxRPM, r.rpmRate || 0);
  gradePop(grade === 'PERFECT' ? 'PERFECT SHIFT!' : grade === 'GOOD' ? 'GOOD SHIFT' : (grade === 'EARLY' ? 'EARLY · ' : 'LATE · ') + Math.round(rpm) + ' rpm', grade.toLowerCase());
  blip(audio, grade === 'PERFECT' || grade === 'GOOD' ? 'go' : 'gate'); if (grade === 'PERFECT') playTake(audio, 'perfect_shift');   // 12-24 a recorded ting on a perfect shift
  // shift-fun: a perfect shift kicks (more torque for a moment, a green flash); a good one a little. The house driver and the page
  // check's bot shift on the points every run, so they get no kick and their times stay what the tests know
  if (!r.bot && !r.selfDrive && (grade === 'PERFECT' || grade === 'GOOD')) {
    r.shiftKick = grade === 'PERFECT' ? { t: 0.6, mult: 1.25 } : { t: 0.35, mult: 1.1 };
    if (grade === 'PERFECT') { document.body.classList.remove('shiftflash'); void document.body.offsetWidth; document.body.classList.add('shiftflash'); }
  }
}
// UC-34.4 a gear asked for through the gate: in, if the clutch is down (or the revs match); a grind, and the gear stays, if not
const CLUTCH_REARM = 0.8;                                             // UC-55.3 AUTHORED: how far up the pedal comes before the floor clunks again
function requestGear(r, g) {
  const v = r.v, n = v.cfg.trans.forward.length; g = Math.max(0, Math.min(n, g));
  if (g === r.gate.gear || r.run.done) return true;
  const wheel = v.w.find((w) => w.engine), wheelRpm = wheel ? Math.abs(wheel.omega) * 30 / Math.PI : 0;
  const out = Sim.shiftOutcome(g, r.pedal.depth, v.engine.rpm, g ? wheelRpm * Math.abs(Chaos.gearRatio(v, g)) : 0);
  if (!out.ok) { gradePop('GRIND · clutch in to shift', 'late'); grind(audio); r.grinds = (r.grinds || 0) + 1; r.gate.knob = Sim.knobFor(r.gate.gear, r.gate.layout); drawGate(r); return false; }
  const from = r.gate.gear; r.gate.gear = g; r.gate.knob = Sim.knobFor(g, r.gate.layout);
  if (g === 0) sfx(audio, 'gear_out', 0.7); else { sfx(audio, 'gate', 0.35); sfx(audio, 'gear_in_' + (1 + Math.floor(Math.random() * 3)), 0.85); }   // UC-34 4b
  if (from >= 1 && g === from + 1 && from < n && r.cut && r.cut.gear === from) gradeShift(r, from, r.cut.rpm);   // graded at the rpm the drive was cut
  drawGate(r); return true;
}
// the page check's driver for the clutch (as HOC.dragBot for the paddles): revs up with the clutch in, lets it out over 1.2 s on the
// green, and shifts at the car's derived points through the clutch: in, the next gear, out over 0.25 s. AUTHORED, its timings
function botClutch(r, raw, dt) {
  const v = r.v, b = r.botState || (r.botState = { phase: 'stage', t: 0 }), n = v.cfg.trans.forward.length;
  b.t += dt; raw.throttle = 1;
  if (b.phase === 'stage') { r.pedal.depth = 1; raw.throttle = 0.7; if (r.gate.gear === 0) requestGear(r, 1); if (r.run.green !== null) { b.phase = 'launch'; b.t = 0; } }
  else if (b.phase === 'launch' || b.phase === 'engage') { r.pedal.depth = Math.max(0, 1 - b.t / (b.phase === 'launch' ? 1.2 : 0.25)); if (r.pedal.depth === 0 && v.clutch.locked) { b.phase = 'run'; b.t = 0; } }
  else if (b.phase === 'run') { const g = r.gate.gear; if (g < n && v.clutch.locked && v.engine.rpm >= r.pts[g - 1]) { b.phase = 'shift'; b.t = 0; r.pedal.depth = 1; raw.throttle = 0; } }
  else if (b.phase === 'shift') { r.pedal.depth = 1; raw.throttle = 0; if (b.t >= 0.08) { requestGear(r, r.gate.gear + 1); b.phase = 'engage'; b.t = 0; } }
}
// the gate, drawn: its slots, the gears at their ends, the knob where it is (a phone drags it; a computer shows it)
function drawGate(r) {
  const el = $('dgate'); if (!r.clutchMode) { el.innerHTML = ''; return; }
  const L = r.gate.layout, X = (x) => (8 + x * 84).toFixed(1), Y = (y) => (8 + y * 84).toFixed(1), k = r.gate.knob;
  // UC-34 1d a shift plate: brushed metal, the slots cut into it (a dark groove with a lit lower lip), and a knob: a polished
  // ball on a leather boot, a black top insert with the gear in the car's orange (AUTHORED, the page's drawing)
  let path = 'M' + X(L.slots[0].x) + ' ' + Y(L.row.mid) + 'H' + X(L.slots[L.slots.length - 1].x);
  for (const q of L.slots) path += 'M' + X(q.x) + ' ' + Y(L.row.top) + 'V' + Y(q.down ? L.row.bottom : L.row.mid);
  let s = '<svg viewBox="0 0 100 100" aria-label="Shift gate: gear ' + (r.gate.gear || 'N') + '"><defs>' +
    '<linearGradient id="gplate" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b3f46"/><stop offset=".5" stop-color="#1d2025"/><stop offset="1" stop-color="#2c3036"/></linearGradient>' +
    '<pattern id="gbrush" width="100" height="1.4" patternUnits="userSpaceOnUse"><rect width="100" height=".5" fill="#fff" opacity=".035"/></pattern>' +
    '<radialGradient id="gknob" cx=".36" cy=".3" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".18" stop-color="#d9dde3"/><stop offset=".55" stop-color="#7d838c"/><stop offset="1" stop-color="#2a2d32"/></radialGradient>' +
    '<radialGradient id="gboot" cx=".5" cy=".45" r=".55"><stop offset=".55" stop-color="#121315"/><stop offset="1" stop-color="#050505" stop-opacity="0"/></radialGradient>' +
    '<filter id="gsh" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="1" dy="2.2" stdDeviation="1.6" flood-color="#000" flood-opacity=".75"/></filter></defs>' +
    '<rect x="2" y="2" width="96" height="96" rx="12" fill="url(#gplate)" opacity=".45"/><rect x="2" y="2" width="96" height="96" rx="12" fill="url(#gbrush)"/>' +   // see-through (11-08, RJ: "increase transparency")
    '<path d="' + path + '" class="lip"/><path d="' + path + '" class="slot"/>';
  for (const q of L.slots) { s += '<text x="' + X(q.x) + '" y="' + (+Y(L.row.top) - 1.5) + '" class="' + (r.gate.gear === q.up ? 'on' : '') + '">' + q.up + '</text>'; if (q.down) s += '<text x="' + X(q.x) + '" y="' + (+Y(L.row.bottom) + 7.5) + '" class="' + (r.gate.gear === q.down ? 'on' : '') + '">' + q.down + '</text>'; }
  const kx = X(k.x), ky = Y(k.y);
  s += '<ellipse cx="' + kx + '" cy="' + (+ky + 2.5) + '" rx="12" ry="10" fill="url(#gboot)"/>' +
    '<g filter="url(#gsh)"><circle cx="' + kx + '" cy="' + ky + '" r="9.5" fill="url(#gknob)"/>' +
    '<circle cx="' + kx + '" cy="' + ky + '" r="5.6" fill="#0b0c0e" stroke="#9aa0a8" stroke-width=".5"/></g>' +
    '<text class="kn" x="' + kx + '" y="' + (+ky + 2.4) + '">' + (r.gate.gear || 'N') + '</text>' +
    '<ellipse cx="' + (+kx - 3) + '" cy="' + (+ky - 4.2) + '" rx="3.2" ry="1.6" fill="#fff" opacity=".55"/></svg>';
  el.innerHTML = s;
}
function drawPedal(r) {                                              // the clutch pedal, as far down as it is (a computer's and a phone's)
  const d = r.clutchMode ? r.pedal.depth : 0;
  for (const el of document.querySelectorAll('.clutchdepth')) el.style.setProperty('--d', d.toFixed(3));
  $('dgasm').style.setProperty('--d', (r.throttle || 0).toFixed(3));                 // the gas meter, right of the clutch (UC-34 1d)
  $('dpedal').setAttribute('aria-valuenow', String(Math.round(d * 100)));
}
// UC-34.1d a computer's clutch is the mouse wheel (drag_sim.js wheelDepth: down presses it in, and it stays where the wheel leaves it)
// and its gas a held mouse button on the strip's picture, either one (the owner 11-08: "lets use the mousewheel as the clutch, left
// right click as gas"); the mouse also drags the gate's knob
const mouseGas = new Set();
addEventListener('wheel', (e) => {
  if (!(mode === 'drag' && race && race.clutchMode && race.pedal) || race.over || race.bot) return;
  if (e.target.closest && e.target.closest('#dslip, header, #salechat')) return;
  e.preventDefault(); race.pedal.wheel = true; race.pedal.depth = Sim.wheelDepth(race.pedal.depth, e.deltaY, e.deltaMode);
}, { passive: false });
// capture phase: the gate's own handler redraws it (drawGate sets innerHTML), which detaches the element the press landed on, and a
// detached target is in no #dgate any more, so a knob press read as gas (measured 11-08: throttle 0.99 while dragging the knob)
addEventListener('pointerdown', (e) => {
  if (!(mode === 'drag' && race) || e.pointerType !== 'mouse' || (e.button !== 0 && e.button !== 2) || race.over) return;
  if (e.target.closest && e.target.closest('button, a, input, #dslip, #dgate, header, #salechat')) return;
  mouseGas.add(e.button); e.preventDefault();
}, true);
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, (e) => { if (e.pointerType === 'mouse') mouseGas.delete(e.button); });
addEventListener('blur', () => mouseGas.clear());
addEventListener('contextmenu', (e) => { if (mode === 'drag') e.preventDefault(); });   // the right button is gas on the strip

// UC-34.1c a phone's clutch: a slider on the left beside the gas, held where the finger is, springing up when it lifts
{ const sl = $('dslider');
  const at = (e) => { const b = sl.getBoundingClientRect(); race.pedal.depth = Sim.sliderDepth(e.clientY, b.top, b.bottom); };
  sl.addEventListener('pointerdown', (e) => { if (!(race && race.clutchMode)) return; e.preventDefault(); sl.setPointerCapture(e.pointerId); race.pedal.held = true; at(e); });
  sl.addEventListener('pointermove', (e) => { if (race && race.clutchMode && race.pedal.held) at(e); });
  for (const ev of ['pointerup', 'pointercancel']) sl.addEventListener(ev, () => { if (race && race.pedal) race.pedal.held = false; }); }
// UC-34.1 a phone's gate: the knob dragged along the slots; a gear the gearbox refuses leaves it where it was
{ const gt = $('dgate'); let dragging = false;
  const at = (e) => { const b = gt.getBoundingClientRect(), r = race, want = { x: ((e.clientX - b.left) / b.width * 100 - 8) / 84, y: ((e.clientY - b.top) / b.height * 100 - 8) / 84 };
    r.gate.knob = Sim.moveKnob(r.gate.knob, want, r.gate.layout); const g = Sim.gearAt(r.gate.knob, r.gate.layout);
    if (g !== r.gate.gear && (g !== 0 || Math.abs(r.gate.knob.y - r.gate.layout.row.mid) < 0.02)) { if (!requestGear(r, g)) dragging = false; } drawGate(r); };
  gt.addEventListener('pointerdown', (e) => { if (!(race && race.clutchMode) || race.run.done || race.selfDrive) return; e.preventDefault(); gt.setPointerCapture(e.pointerId); dragging = true; at(e); });
  gt.addEventListener('pointermove', (e) => { if (dragging) at(e); });
  for (const ev of ['pointerup', 'pointercancel']) gt.addEventListener(ev, () => { dragging = false; if (race && race.gate) { race.gate.knob = Sim.knobFor(race.gate.gear, race.gate.layout); drawGate(race); } }); }
function syncDragBox() { $('dbox').textContent = DRAGBOX.clutch ? (antiStallOn() ? 'Clutch on · anti-stall' : 'Clutch on') : 'Clutch off';
  $('dbox').title = antiStallOn() ? 'Anti-stall: the engine catches itself for your first ' + NOVICE.CLUTCH_CLEAN_RUNS + ' clean clutch runs (' + DRIVER.clutchClean + ' done)' : ''; $('dbox').setAttribute('aria-pressed', String(DRAGBOX.clutch)); }
function toggleDragBox() { DRAGBOX.clutch = !DRAGBOX.clutch; if (DRAGBOX.clutch && !DRIVER.veteran && !DRIVER.tried) { DRIVER.tried = true; saveDriver(); }   // UC-56.3 the clutch taken
  try { localStorage.setItem('hoc.gearbox', DRAGBOX.clutch ? 'clutch' : 'paddles'); } catch (e) { /* not kept */ } syncDragBox(); dragRerun(); }   // a new run with the other gearbox
// UC-22.1b alt 3: a race button pressed while the other hand holds the clutch. A phone does not make a click of a second finger's
// tap while the first holds the slider (measured 11-08: START stayed up, the slider's finger let go, the car stalled), so each
// pointer's own press and lift on the button is the press: down and up on it, any finger, not cancelled (a scroll cancels it).
// The keyboard's click (Enter or Space on the focused button) still counts
function tapOn(el, fn) {
  const down = new Set();
  el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.button !== 0) return; e.preventDefault(); down.add(e.pointerId); });
  el.addEventListener('pointerup', (e) => { if (down.delete(e.pointerId)) fn(); });
  el.addEventListener('pointercancel', (e) => down.delete(e.pointerId));
  addEventListener('pointerup', (e) => { if (!el.contains(e.target)) down.delete(e.pointerId); }, true);   // a mouse's one id, let go elsewhere
  el.addEventListener('click', (e) => { if (e.detail === 0) fn(); });
}
$('dbox').addEventListener('click', toggleDragBox); syncDragBox(); tapOn($('dstart'), () => armDrag()); tapOn($('dfailr'), () => dragRerun());
window.HOC.dragBox = DRAGBOX;
window.HOC.audio = audio;                                                     // the page check: the stick's sounds loaded (UC-34 4b)
function dragRerun() {
  if (race && race.kind === 'drag' && race.online) { openOnline().catch((e) => reportError(e)); return; }   // UC-42: a rematch online is a new challenge in the lobby
  if (race && race.kind === 'drag') startDrag(race.entry, { rematch: true, test: !!(race.garage && race.garage.test), upg: race.garage && race.garage.upg }).catch((e) => reportError(e));   // UC-38: the same rival
}
function fmt(s, d = 3) { return s === null || s === undefined ? '--' : s.toFixed(d); }
const coveredBy = () => ['dset', 'dgarage', 'dftue'].some((id) => { const e = $(id); return e && !e.hidden && (id !== 'dftue' || e.classList.contains('asked')); }) || getComputedStyle($('rotate')).display !== 'none';
// 12-24 (lobby): right after buying an upgrade the camera goes to the new part for 2 s: the car's marks are made again with the new level, and the garage panel steps aside (garage_ui.js)
function garageBought(key, up) {
  const r = race; if (!r || r.kind !== 'drag' || r.armed || r.over || !r.car || r.entry.name !== key || !r.car.wi || !r.carJson) return false;
  if (r.car.marks) r.car.group.remove(r.car.marks);
  r.car.marks = addUpgradeMarks(THREE, r.car.group, r.carJson.bounds_cm.value, GAR.upgOf(key), r.car.wi);
  const a = r.car.marks && r.car.marks.userData.anchor && r.car.marks.userData.anchor[up]; if (!a) return false;
  r.partCam = { t: 0, dur: 2.3, up, a }; return true;
}
// the close-up: from in front and beside the new part, low and near, turning a quarter way round it while it lasts
function partCamTick(r, cam, dt) {
  const p = r.partCam; p.t += Math.min(dt, 0.1); const k = Math.min(1, p.t / p.dur);
  document.body.classList.toggle('partcam', p.t < p.dur);   // the START card and the dials step aside (index.html)
  if (p.t >= p.dur) { r.partCam = null; return; }
  const rear = p.up === 'nitrous', wheel = p.up === 'tyres', mouth = p.up === 'engine' || p.up === 'turbo', ang = (wheel ? -0.35 : rear ? 2.9 : mouth ? 0.25 : 0.45) + (mouth ? 0.35 : 0.55) * k, d = wheel ? 1.5 : mouth ? 1.7 : 1.9, h = wheel ? 0.1 : mouth ? 0.85 : 0.95;   // the engine's close-up looks into the scoop's mouth (nose on, a little to the left)
  const eye = wheel ? [p.a[0] + 2.0 - 0.9 * k, p.a[1] + 0.25, p.a[2] + 2.6] : [p.a[0] + Math.cos(ang) * d, p.a[1] + h, p.a[2] + Math.sin(ang) * d];
  const to = (x) => r.car.group.localToWorld(new THREE.Vector3(...x));
  cam.position.copy(to(eye)); cam.up.set(0, 1, 0); cam.lookAt(to([p.a[0], p.a[1] + (wheel ? 0 : 0.05), p.a[2]])); cam.fov = 46; cam.updateProjectionMatrix();
}
function tickDrag(dt) {
  const r = race, v = r.v, c = v.cfg, run = r.run;
  if (r.armed && !r.over && !run.done && !r.online && (!r.bot || r.selfDrive) && coveredBy()) { touch.throttle = false; return; }   // the run waits behind the menu, the garage and TURN SIDEWAYS
  if (online || liveTest || noteUntil) syncLive();                    // UC-53 the lobby's line follows the run (painted only on a change)
  // 12-24 the boot's bench can pick wrong on a busy device: if the first 3 s of driving ran under about 22 frames a second, the page remembers the device as low for the next load (hoc.tier); ?tier=high ignores it and forgets it
  if (run.green !== null && !r.tierDone && !document.hidden) { (r.tierDt || (r.tierDt = [])).push(dt); if (run.t - run.green > 3 && r.tierDt.length > 20) { r.tierDone = true; const ds = r.tierDt.slice().sort((a, b) => a - b), med = ds[ds.length >> 1]; try { if (med > 0.045 && !LOW_TIER && PIC === 'auto') localStorage.setItem('hoc.tier', JSON.stringify({ v: TIER_V, low: true, n: 0 })); else if (/[?&]tier=high\b/.test(location.search)) localStorage.removeItem('hoc.tier'); } catch (e) { /* not kept */ } } }
  coachTick(r);                                                       // UC-51.1
  document.body.classList.toggle('tachbig', !COARSE.matches || (running(r) && $('dkeys').hidden));   // UC-51.3 a phone: in the run, once the controls' line is gone
  const raw = readInput();
  // 12-24 (lobby: "GAS practice while the rest loads") before START the gas only revs the engine: the sim gets no throttle (the car used to drive off backwards: the stage's gear is reverse), the tach and the sound follow a rev of their own
  const staged = !r.armed && !r.over && !run.done && run.green === null && !r.bot;
  r.pracGas = staged ? raw.throttle : 0; if (staged) { raw.throttle = 0; raw.brake = 0; }
  // the pad's shift buttons, edges only: RB up, Y down (no Unreal binding: the page's own)
  const pad = navigator.getGamepads ? [...navigator.getGamepads()].find((p) => p && p.connected && p.mapping === 'standard') : null;
  if (pad) { for (const [b, dir] of [[5, 'up'], [3, 'down']]) { const d = !!(pad.buttons[b] && pad.buttons[b].pressed); if (d && !r.padPrev[b]) dragPress(dir); r.padPrev[b] = d; } }
  const finished = run.done;
  if (r.bot && !r.clutchMode && run.green !== null && !finished) { raw.throttle = 1; const gg = v.trans.target; if (gg >= 1 && gg < c.trans.forward.length && v.trans.current === gg && v.trans.engineRPM >= r.pts[gg - 1] && !r.presses.length) dragPress('up', true); }
  if (r.clutchMode) {                                                  // UC-34: the pedal springs up when let go; the bot drives it
    // UC-34.1e a pad's left trigger is the clutch here (a phone's left pedal, labelled "Brake / clutch" by index.html for PhonePad): a drag
    // car has no use for the brake before the line, and a manual car's left pedal is its clutch. The pad holds the pedal where it is
    // pressed and lets it up when let go; its trigger is then not also the brake (the keys' S and the down arrow still are)
    // PAD_CLUTCH_FULL (AUTHORED): a press of 90 % of the trigger or more is the pedal on the floor. A thumb on the phone's pedal tops
    // out at 0.955 (MEASURED 11-09, test/phone_drive.py), and the clutch at 0.955 still passes 4.5 % of the engine's torque: in first at
    // full gas the E 63 S crept 3.6 m in 3 s, the i8 3.0 m, the Wraith 2.0 m (MEASURED, node, the sim's own cars): past the 1 ft
    // roll-out, a red light on the tree. Below it the pedal follows the trigger in proportion
    const padClutch = !r.bot && !finished && pad && pad.buttons[6] ? Math.min(1, pad.buttons[6].value / PAD_CLUTCH_FULL) : 0;
    if (r.bot && !finished) botClutch(r, raw, dt);
    else if (padClutch > 0 || r.pedal.pad) { r.pedal.depth = padClutch; r.pedal.pad = padClutch > 0; raw.brake = keys.has('KeyS') || keys.has('ArrowDown') || touch.brake ? 1 : 0; }
    else if (!r.pedal.held && !r.pedal.wheel) r.pedal.depth = Sim.pedalRelease(r.pedal.depth, dt);   // a wheel-set pedal stays
    if (finished) r.pedal.depth = 1;                                   // past the line the clutch goes in: it coasts, it cannot stall
    if (r.pedal.depth >= 0.5 && r.pedal.prev < 0.5 && r.gate.gear >= 1) r.cut = { gear: r.gate.gear, rpm: v.engine.rpm };   // the drive cut: the shift's rpm
    if (r.pedal.depth >= 0.98 && !r.pedal.floored && !finished) { sfx(audio, 'clutch_floor', 0.45, 0.7); r.pedal.floored = true; r.pedal.clunks = (r.pedal.clunks || 0) + 1; }   // UC-34 4b the pedal at the floor
    else if (r.pedal.depth < CLUTCH_REARM) r.pedal.floored = false;   // UC-55.3 heard again only once the pedal has come back up
    r.pedal.prev = r.pedal.depth; drawPedal(r);
    if (v.stalled && !r.over) showFail(r, 'Stalled');                 // UC-34.3a a lost run
  }
  // past the line the car shuts down: off the gas, coasting on its own READ idle brake and engine braking, and only below 30 km/h
  // the brake (AUTHORED): a brake press at speed is a FULL brake in Unreal's reverse-as-brake model, the wheels locked (no ABS) and
  // the tyre smoke filled the screen (11-06)
  const fouled = run.foul && !!r.over;                                  // a red light: the run is over, the car rolls to a stop
  if (fouled) raw.throttle = 0;
  const shut = (finished || fouled) && v.forwardSpeedCmS * 0.036 < 30;
  if (r.selfDrive) { raw.brake = 0; raw.steering = 0; if (!r.clutchMode && run.green === null) raw.throttle = 0; }   // UC-45 AUTO: the visitor's keys do not drive (the house driver sets the gas)
  // design review 12-16: a stranger sat at a green light for 75 s. Three seconds of green with no gas says what to press
  if (raw.throttle > 0.1 || r.selfDrive) r.gassed = true;
  { const idle = run.green !== null && !r.gassed && !finished && !r.over;
    if (idle && r.idleAt === undefined) r.idleAt = performance.now();
    $('dnudge').hidden = !(idle && performance.now() - r.idleAt > 3000); }
  const input = { throttle: finished ? 0 : raw.throttle, brake: finished || fouled ? (shut ? 1 : 0) : raw.brake, steering: raw.steering, handbrake: 0, transmission: 'manual' };
  if (r.clutchMode) { input.clutch = r.pedal.depth; input.gear = r.gate.gear; input.road = r.road; input.antiStall = r.antiStall; }   // UC-40 the wet or dry curve   // UC-34 (chaos_vehicle.js A11)
  if (GAR) GAR.tick(r, dt);                                           // the nitrous (dragrace/garage_ui.js)
  // shift-fun: how fast the revs climb in this gear (for the time windows), and a perfect shift's kick on top of the nitrous
  { const g = v.trans.target, rpmNow = v.trans.engineRPM;
    if (r.rpmPrev && r.rpmPrev.g === g && dt > 0 && rpmNow > r.rpmPrev.rpm) { const inst = (rpmNow - r.rpmPrev.rpm) / Math.min(dt, 0.1); r.rpmRate = r.rpmRate ? r.rpmRate * 0.7 + inst * 0.3 : inst; }
    else if (!r.rpmPrev || r.rpmPrev.g !== g) r.rpmRate = 0;
    r.rpmPrev = { g, rpm: rpmNow };
    if (r.tq0 === undefined) r.tq0 = r.nos ? r.nos.base : v.engine.maxTorque;
    const nosMult = r.nos && r.nos.t > 0 ? r.nos.torque : 1, k = r.shiftKick && r.shiftKick.t > 0 ? r.shiftKick.mult : 1;
    if (r.shiftKick) { r.shiftKick.t = Math.max(0, r.shiftKick.t - Math.min(dt, 0.1)); if (r.shiftKick.t === 0) r.shiftKick = null; }
    v.engine.maxTorque = r.tq0 * nosMult * k; }
  acc += Math.min(dt, 0.1);
  let stepped = 0, crossed = false;                                    // UC-44.4: the physics time this frame ran, and the line crossed in it
  while (acc >= STEP) {
    const p = r.presses.shift(), gear = v.trans.target, rpm = v.trans.engineRPM;
    if (p === 'up' && gear >= 1 && gear < c.trans.forward.length) { gradeShift(r, gear, rpm); sfx(audio, 'gear_in_' + (1 + Math.floor(Math.random() * 3)), 0.7); }
    const took = r.tape && !run.done ? Replay.recordStep(r.tape, input, p, r.armed) : Object.assign({}, input, { gearUp: p === 'up', gearDown: p === 'down' });   // UC-46: recorded as the sim takes it
    Chaos.stepVehicle(v, took, STEP, r.strip);
    const ev = Drag.tick(run, { dt: r.armed ? STEP : 0, distM: (v.pos[0] - r.x0) / 100, speedKmh: v.forwardSpeedCmS * 0.036, rpm: v.trans.engineRPM, gear: v.trans.target, maxRPM: c.engine.maxRPM });
    for (const e of ev) {
      if (e === 'green') { blip(audio, 'go'); if (!playTake(audio, 'launch')) launchBark(audio, 1); document.body.classList.remove('launchflash'); void document.body.offsetWidth; document.body.classList.add('launchflash'); }
      if (e === 'red') blip(audio, 'count');
      if (e === 'finish') crossed = true;
    }
    r.now += STEP; acc -= STEP; stepped += STEP;
  }
  if (run.foul && !r.over) { r.slipShown = true; showFail(r, 'Red light: gone before the green'); }   // UC-22.5 a red light is said as the car leaves, not a quarter mile later
  // UC-44.4 an upshift heard: the sim's gear went up this frame (the crack as loud as the revs it left)
  if (v.trans.target > r.fxGear && r.fxGear >= 1) crack(audio, r.fxRpm01);
  r.fxGear = v.trans.target; r.fxRpm01 = v.engineRPM / c.engine.maxRPM;
  // the tree
  const T = r.armed ? run.tree : { prestage: false, stage: false, ambers: 0, green: false, red: run.tree.red };   // UC-22.1b dark until START
  setLamp(dragView, 'prestage', T.prestage); setLamp(dragView, 'stage', T.stage);
  setLamp(dragView, 'a1', T.ambers >= 1 && !T.green); setLamp(dragView, 'a2', T.ambers >= 2 && !T.green); setLamp(dragView, 'a3', T.ambers >= 3 && !T.green);
  setLamp(dragView, 'green', T.green); setLamp(dragView, 'red', T.red);
  document.body.classList.toggle('dgreen', !!T.green || run.green !== null);
  document.querySelectorAll('#dtree i').forEach((el) => { const k = el.dataset.l; el.classList.toggle('on', k === 'prestage' ? T.prestage : k === 'stage' ? T.stage : k === 'green' ? T.green : k === 'red' ? T.red : T.ambers >= +k.slice(1) && !T.green); });
  // the times as they come
  const s = Drag.slip(run);
  const val = { rt: s.reaction_s, sixty: s.sixty_s, kmh100: s.kmh100_s, eighth: s.eighth_s, quarter: s.quarter_s };
  for (const [k] of dragTimeRows) { const el = document.querySelector('#dtimes [data-k="' + k + '"] b'); const t = val[k]; el.textContent = t === null || t === undefined ? '--' : (k === 'rt' && t >= 0 ? '+' : '') + t.toFixed(3); el.parentNode.classList.toggle('foul', k === 'rt' && run.foul); }
  // the car, the camera, the sun
  const [X, Y, Z] = carAxes(v);
  r.car.group.matrix.fromArray(threeMatrixFromAxes([X, Y, Z], [1, 1, 1], v.pos));
  r.car.wheels.forEach((w, i) => { if (w) { const ws = v.wheels[i]; poseWheel(w, ws.steerDeg, ws.spinRad, ws.suspensionOffsetCm); } });
  if (r.car.skin) { skinFeel(r.car.skin, v, dt, performance.now() / 1000); skinWheelFx(r, v, dt); }
  { const tr = r.car.marks && r.car.marks.userData.turboRings; if (tr) { const on = !!((r.nos && r.nos.t > 0 && !r.over) || (r.partCam && r.partCam.up === 'turbo')); for (const m of tr) m.visible = on; } }   // the turbo's blue ring: only while the nitrous fires (or in its own close-up)
  if (r.car.marks && r.car.marks.userData.tick) r.car.marks.userData.tick(dt, Math.abs(v.forwardSpeedCmS) / 100);   // the sidewall dashes turn at the road's speed
  if (r.opp) { placeOpponent(r); rivalTalk(r); }                         // UC-38
  if (r.online && online) online.sendPose({ t: run.t, pos: v.pos, axes: [0, 1, 2].map((j) => [v.rot[0][j], v.rot[1][j], v.rot[2][j]]), w: v.wheels.map((ws) => [ws.steerDeg, ws.spinRad, ws.suspensionOffsetCm]) });   // UC-42.4 (20 a second at most, online.js)
  if (!$('dkeys').hidden && r.armed && r.run.t > 3 && !r.coach) $('dkeys').hidden = true;   // UC-34.1d the controls go 3 s after START (UC-51.1 the coach keeps the line)
  const cam = r.camera, rig = updateRig(r.rig, v.pos, [X, Y, Z], dt);     // the chase rig runs either way, so C switches back to it settled
  const sf = stepSpeedFx(r.speedfx || (r.speedfx = makeSpeedFx()), v.forwardSpeedCmS * 0.036, dt, MOTION.on);   // UC-33.1 / 33.4
  // UC-44.4 the camera's answer to the car (drag_fx.js stepKick): its acceleration measured off the sim over the physics time this frame
  // ran (the launch, the clutch biting after a shift), the share of the driven tyres the sim says are spinning, the revs on the line
  const driven = v.w.map((w, i) => (w.engine ? i : -1)).filter((i) => i >= 0);
  const spin = driven.filter((i) => v.wheels[i].slipping && v.wheels[i].inContact).length / driven.length;
  const kick = stepKick(r.kick, { accel: frameAccel(r.fxSpeed, v.forwardSpeedCmS, stepped), spin, rpm01: v.engineRPM / c.engine.maxRPM, throttle: r.throttle, standing: run.leave === null }, dt, MOTION.on);
  if (stepped > 0) r.fxSpeed = v.forwardSpeedCmS;
  r.kickOut = kick;                                                     // the page check reads what the camera was given
  const B = r.body, centre = [0, 1, 2].map((k) => v.pos[k] + X[k] * B.origin[0] + Y[k] * B.origin[1] + Z[k] * B.origin[2]);
  const gNow = v.trans.target, shiftNow = gNow >= 1 && gNow < c.trans.forward.length && !!Drag.shiftLight(v.engineRPM, r.pts[gNow - 1]).shift;   // the shift light's window is open
  stepDirector(r.director, { left: run.leave !== null, distM: (v.pos[0] - r.x0) / 100, carX: centre[0], quarterX: Drag.MARKS.quarter * 100, shiftNow }, dt);   // UC-35.1-4
  r.shot = DRAGCAM.film ? shotId(r.director) : 'chase';
  if (DRAGCAM.film) {
    const f = framing(r.director, { c: centre, len: B.box_extent[0] * 2, halfWidth: B.box_extent[1], height: B.box_extent[2] * 2 }, { laneY: DRAG_LANE_Y_CM, quarterX: Drag.MARKS.quarter * 100, aspect: cam.aspect, burn: run.green !== null ? (run.t - run.green) / 0.5 : 0,
      other: r.opp && r.opp.centre ? { c: r.opp.centre, len: B.box_extent[0] * 2, halfWidth: B.box_extent[1], height: B.box_extent[2] * 2 } : undefined });   // UC-38.3: both cars while near
    cam.position.fromArray(toThreePoint(f.eye)); cam.up.set(0, 1, 0); cam.lookAt(...toThreePoint(f.look));
    const kw = f.mounted ? 1 : KICK.FIXED_SHARE;                       // UC-44.4 the kick: whole riding with the car, half standing beside it (its lens punches in)
    cam.fov = verticalFor(f.hfovDeg + (f.mounted ? sf.fovDeg : 0) + kickLens(kick.fovDeg, f.mounted), cam.aspect);   // UC-35.3b: a camera riding with the car widens and shakes with it
    if (f.mounted) { cam.rotateX(sf.pitchDeg * DEG); cam.rotateZ(sf.rollDeg * DEG); cam.rotateY(sf.yawDeg * DEG); }
    cam.rotateX(kick.pitchDeg * kw * DEG); cam.rotateZ(kick.rollDeg * kw * DEG); cam.rotateY(kick.yawDeg * kw * DEG);
  } else {
    cam.position.fromArray(toThreePoint(rig.eye)); cam.up.set(0, 1, 0); cam.lookAt(...toThreePoint(rig.look));
    cam.fov = verticalFovDeg(r.fov + sf.fovDeg + kick.fovDeg, cam.aspect); cam.rotateX((sf.pitchDeg + kick.pitchDeg) * DEG); cam.rotateZ((sf.rollDeg + kick.rollDeg) * DEG); cam.rotateY((sf.yawDeg + kick.yawDeg) * DEG);
  }
  if (r.partCam) partCamTick(r, cam, dt);                              // 12-24 the garage's close-up on a part just bought
  cam.updateProjectionMatrix();
  $('drag').classList.toggle('running', run.leave !== null);   // UC-35.6: the tree steps back once the car has left
  const cp = toThreePoint(v.pos);
  if (trackView.scene.userData.carLight) trackView.scene.userData.carLight.position.set(cp[0], cp[1], cp[2]);   // ?night
  if (window.HOC.crowd) window.HOC.crowd.tick(performance.now() / 1000);
  trackView.sky.position.copy(cam.position); if (trackView.scene.userData.clouds) trackView.scene.userData.clouds.position.set(cam.position.x, 0, cam.position.z);
  trackView.sun.target.position.set(cp[0], cp[1], cp[2]);
  trackView.sun.position.set(cp[0] - trackView.sunDir[0] * 1.5, cp[1] - trackView.sunDir[1] * 1.5, cp[2] - trackView.sunDir[2] * 1.5);
  // the cluster: speed, gear, tach, and the shift light for the gear the car is in
  $('speed').textContent = Rules.speedText(v.forwardSpeedCmS, RULES); $('unit').textContent = RULES.speed.unit;
  $('gear').textContent = Rules.gearText(v.gear, RULES);
  if (staged) { const idle = c.engine.idleRPM, top = idle + (c.engine.maxRPM - idle) * 0.6; r.pracRpm = r.pracRpm ?? idle; r.pracRpm += ((r.pracGas ? top : idle) - r.pracRpm) * Math.min(1, dt * (r.pracGas ? 3.2 : 2)); if (r.pracRpm > idle + 30) v.engineRPM = r.pracRpm; } else r.pracRpm = undefined;   // the practice rev (tach, sound)
  updateTach(r.tach, v.engineRPM);
  if (r.cluster) updateCluster(r);                                      // UC-36
  drawTraction(r);                                                      // UC-39
  const g = v.trans.target, sl = g >= 1 && g < c.trans.forward.length ? Drag.shiftLight(v.engineRPM, r.pts[g - 1]) : { fill: 0, shift: false };
  const leds = document.querySelectorAll('#dleds i'), lit = Math.round(sl.fill * leds.length);
  leds.forEach((el, i) => { el.classList.toggle('on', i < lit); el.classList.toggle('flash', sl.shift); });
  $('hud-speed').querySelector('#shift').classList.toggle('on', sl.shift);
  // the slip, once, at the line
  // filmed, it waits for the finish camera to see the car through the line and past it (about a second, UC-35.4)
  if (crossed) finishMoment(r);                                         // UC-44.4 the line
  r.doneFor = run.done ? (r.doneFor || 0) + dt : 0;
  if (run.done && !r.slipShown && !r.over && (!DRAGCAM.film || r.shot === 'roll' || r.doneFor > 4) && !(r.fin && r.fin.hold > 0)) { r.slipShown = true; if (run.foul) showFail(r, 'Red light: gone before the green'); else showDragSlip(r); }   // UC-22.5
  laySkids(trackView.skids, v, Y, r.wheelWidths, dt, { smoke: false, markAlpha: DRAG_MARK_ALPHA });   // UC-44.4 the strip's smoke is its own (below)
  // UC-44.4 tyre smoke from each driven tyre the sim says is spinning (drag_fx.js emitSmoke), as hard as it slides, thrown back along the car
  if (stepped > 0) {
    const fwd = toThreeDir(X), carVel = toThreeDir(v.vel).map((x) => x / 100), P = dragView.smoke.pool;
    for (const i of driven) {
      const ws = v.wheels[i];
      if (!ws.inContact || !ws.contactCm || !ws.slipping) { P.acc[i] = 0; continue; }
      emitSmoke(P, i, toThreePoint(ws.contactCm), fwd.map((x) => x * ws.slipCmS / 100), carVel, slideAmount(ws), stepped, Math.random);
    }
  }
  cam.updateMatrixWorld(); dragView.smoke.update(cam, dt);
  // RJ 12-16 "use all the VFX packs": tyre smoke and the nitrous flame are the baked effects (vfx/lib); the drawn puffs stay until they load
  if (dragView.vfx === undefined) {
    dragView.vfx = null;
    import('../vfx/lib/fx.js').then(({ loadFx }) => loadFx(THREE, (() => { let n = dragView.smoke.mesh; while (n.parent) n = n.parent; return n; })(), ['fire', 'impact'])).then((f) => { dragView.vfx = { f, smoke: new Map(), nos: null, tail: new THREE.Object3D() }; dragView.smoke.mesh.visible = false; window.HOC.vfx = dragView.vfx; })
      .catch((e) => console.warn('drag: the effects did not load, the drawn smoke stays: ' + e));
  }
  if (dragView.vfx) {
    const V = dragView.vfx, fwd = toThreeDir(X);
    for (const i of driven) {
      const ws = v.wheels[i], on = !r.over && ws.inContact && ws.contactCm && ws.slipping && slideAmount(ws) > 0.2;
      let w = V.smoke.get(i);
      if (!w) V.smoke.set(i, w = { at: new THREE.Object3D(), h: null });
      if (ws.contactCm) { w.at.position.fromArray(toThreePoint(ws.contactCm)); w.at.updateMatrixWorld(); }
      if (on && !w.h) w.h = V.f.play('smoke', { follow: w.at, scale: 0.8 });
      else if (!on && w.h) { w.h.stop(); w.h = null; }
    }
    const burn = !r.over && r.nos && r.nos.t > 0, pts = driven.map((i) => v.wheels[i].contactCm && toThreePoint(v.wheels[i].contactCm)).filter(Boolean);
    if (pts.length) { const c = [0, 1, 2].map((k) => pts.reduce((t, q) => t + q[k], 0) / pts.length); V.tail.position.set(c[0] - fwd[0] * 1.35, c[1] + 0.3, c[2] - fwd[2] * 1.35); V.tail.updateMatrixWorld(); }   // between the driven tyres, behind the bumper
    if (burn && !V.nos) V.nos = V.f.play('fire', { follow: V.tail, scale: 0.55 });
    else if (!burn && V.nos) { V.nos.stop(); V.nos = null; }
    V.f.update(Math.min(dt, 0.1), cam);
  }
  r.throttle += (Math.max(input.throttle, r.pracGas || 0) - r.throttle) * Math.min(1, dt * 8);
  const slide = v.wheels.reduce((a, w) => a + slideAmount(w), 0) / v.wheels.length;
  driveSound(audio, { rpm: v.engineRPM, throttle: r.throttle, speedCmS: v.forwardSpeedCmS, slide, gear: v.gear, running: true });
  // UC-44.4 the held frame at the line (drag_fx.js FINISH): the crossing frame stays on screen as a copy (#dphoto) and nothing is drawn
  // under it while it holds; a resize ends it (the copy would be stretched)
  const F = r.fin;
  if (F && F.hold > 0 && F.drawn) { F.hold -= dt; if (canvas.width !== F.w || canvas.height !== F.h) F.hold = 0; if (F.hold > 0) return; $('dphoto').hidden = true; }
  rainDay.frame(cam, dt);                                               // UC-40: the rain around this camera, the sun on its screen
  r.post.render();
  tyreFrame(r, v, X, Y, Z);                                             // UC-51.2 over the main picture, in its own corner
  if (F && !F.drawn) { F.drawn = true; if (F.hold > 0) holdPhoto(); }
}
// the crossing frame copied off the canvas in the task that drew it, while the browser still holds it (WebGL's drawing buffer and
// WebGPU's current texture are only readable then): what a held canvas shows when nothing is drawn depends on how the browser presents
// it (measured 11-08: WebGL 2 kept an older frame), a copy does not
function holdPhoto() {
  const p = $('dphoto');
  if (p.width !== canvas.width || p.height !== canvas.height) { p.width = canvas.width; p.height = canvas.height; }
  p.getContext('2d').drawImage(canvas, 0, 0); p.hidden = false;
}
// UC-44.4 / 44.5 the line: the frame the visitor's car crosses it is held (drag_fx.js FINISH) with a flash and the result over it, who
// crossed first and by how much (dragResult: the two slips on the run's clock), and a win or a loss heard. A red light holds nothing:
// the fail panel says it (showFail)
const DRAG_MARK_ALPHA = 0.55;                                          // AUTHORED: the strip's rubber at full slide (the circuit's 0.34 vanished on the wet launch pad)
function finishMoment(r) {
  const s = Drag.slip(r.run), res = dragResult(r, s);
  r.fin = { res, hold: s.foul ? 0 : FINISH.hold_s, drawn: false, w: canvas.width, h: canvas.height };
  if (s.foul) return;
  const W = autoWords(r, verdictWords(res, r.online ? r.online.name : r.opp && r.opp.rival ? r.opp.rival.name : null));
  $('dfinv').textContent = W.head; $('dfinl').textContent = W.line; $('dfinet').textContent = fmt(s.quarter_s) + ' s @ ' + Math.round(s.quarter_kmh) + ' km/h';
  $('dfin').className = 'v-' + res.kind; $('dfin').hidden = false; document.body.classList.add('dragfin');
  if (MOTION.on && !REDUCED) { const f = $('dflash'); f.style.animationDuration = FINISH.flash_s + 's'; f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }   // the photo's flash: not with Motion off
  blip(audio, res.kind === 'win' ? 'best' : res.kind === 'lose' ? 'lose' : 'lap');
  if (res.kind === 'win') crowd(audio, 0.14, 3);
}
// UC-39 the traction bar (traction.js reads the driven tyres off the sim: left of the band the engine bogs, in it the tyres grip,
// right of it they spin). Shown for the launch: staging, and until a second past 60 ft
function drawTraction(r) {
  const el = $('dtrac'), run = r.run, t = traction(r.v), on = !run.done && (run.marks.sixty === undefined || run.t - run.leave - run.marks.sixty < 1);
  el.classList.toggle('on', on);
  $('dtracw').hidden = !r.armed;                                        // staged it only says TRACTION, where a small phone's START sits (layout9 11-09)
  if (!on || t.bar === null) return;
  // three fixed zones (AUTHORED: thirds), the marker by the measure each uses: bogging, the revs against the car's bog rpm (its
  // torque curve's peak); gripping, the drive asked against the tyres' grip (bar + 1, 0..1) and slip within the threshold;
  // spinning, the slip past the threshold up to the bar's end
  const c01 = (q) => Math.max(0, Math.min(1, q));
  const x = t.state === 'bog' ? 0.33 * c01(t.rpm / t.bogRPM)
    : t.state === 'spin' ? 0.67 + 0.33 * c01((t.bar - 1) / Math.max(1e-6, t.barRange[1] - 1))
    : 0.33 + 0.34 * c01(t.bar < 0 ? t.bar + 1 : 1);
  el.style.setProperty('--x', x.toFixed(3)); el.style.setProperty('--lo', '0.33'); el.style.setProperty('--hi', '0.67');
  el.dataset.state = t.state;
  $('dtracw').textContent = t.state === 'spin' ? 'WHEELSPIN' : t.state === 'bog' ? (t.stalled ? 'STALLED' : 'BOGGING') : t.state === 'grip' ? 'HOOKED' : 'TRACTION';
}
// UC-38 the other lane's car at the run's clock: between the two recorded poses either side of it (positions blended, the axes and
// the wheels the nearer one's), moved to the other lane; the last pose once the recording ends
function placeOpponent(r) {
  const o = r.opp, rec = o.rec, g = r.run.greenAt, late = o.rival ? o.rival.reaction : 0;
  const t = late && g !== undefined && g !== null && r.run.t > g ? Math.max(g, r.run.t - late) : r.run.t;   // UC-38.2 a human reaction after the green
  while (o.i < rec.length - 2 && rec[o.i + 1].t <= t) o.i++;
  const a = rec[o.i], b = rec[Math.min(o.i + 1, rec.length - 1)], u = b.t > a.t ? Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))) : 0, n = u < 0.5 ? a : b;
  const pos = [0, 1, 2].map((k) => a.pos[k] + (b.pos[k] - a.pos[k]) * u + (k === 1 ? o.laneShift : 0));
  o.car.group.matrix.fromArray(threeMatrixFromAxes(n.axes, [1, 1, 1], pos));
  o.car.wheels.forEach((w, i) => { if (w) poseWheel(w, n.w[i][0], n.w[i][1], n.w[i][2]); });
  const B = o.body || r.body, X = n.axes[0], Y = n.axes[1], Z = n.axes[2];
  o.centre = [0, 1, 2].map((k) => pos[k] + X[k] * B.origin[0] + Y[k] * B.origin[1] + Z[k] * B.origin[2]);
  o.distM = (pos[0] - o.x0) / 100;                                     // along the strip from its own staged nose, as the player's
}
// UC-38 the rival's car and run: its own READ car file and body, staged in the left lane as the player's car is, its house run on the
// same road (drag.js houseRun, DERIVED) recorded for the replay, shown 12 m to the right. finishT: when it crosses the quarter on the
// run's clock, its reaction included
async function stageCar(key, gravity, strip) {                        // a lot car staged in the left lane, settled, as the player's is
  wantModel(key);
  const rJson = await fetchJson('sim_cars/' + key + '.json'), unexported = await fetchJson('sim_cars/' + key + '.unexported.json');
  const opts = { gravityZ: gravity, unexported, angularDampingOnGround: RULES.angular_damping.on_ground, angularDampingInAir: RULES.angular_damping.in_air };
  const B = rJson.bounds_cm.value, stage = [-(B.origin[0] + B.box_extent[0]), DRAG_LANE_Y_CM, 60];
  const v = Chaos.makeVehicle(rJson, opts); Chaos.resetVehicle(v, stage, 0);
  for (let i = 0; i < 240; i++) Chaos.stepVehicle(v, { throttle: 0, brake: 0, steering: 0, handbrake: 0, transmission: 'manual' }, STEP, strip);
  return { rJson, B, v, x0: v.pos[0] };
}
async function rivalRun(rival, rivalP) {   // its sims were asked for at the start of startDragRun (the worker): here its body, once they are in
  const key = rival.key, { rJson, sims } = await rivalP, { B, x0, rec } = sims, run = { slip: sims.slip };
  const body = await simBody(key, rJson); body.group.matrixAutoUpdate = false; trackView.scene.add(body.group);
  addTyreShadows(THREE, body.group, rJson.bounds_cm.value, wheelInfo(key, rJson));   // 12-24
  const fin = rec.find((p) => (p.pos[0] - x0) / 100 >= Drag.MARKS.quarter);
  if (!fin) throw new Error('rivals: the ' + key + ' house run never reached the quarter mile in its recording');
  return { car: body, rec, i: 0, laneShift: -2 * DRAG_LANE_Y_CM, rival, x0, body: B, slip: run.slip, finishT: fin.t + rival.reaction, distM: 0, lead: null, lines: 0, said: [], say: null };
}
// UC-38.3 the rival talks: a taunt while staged (it stays until START), a line when the lead changes after the green (3 a run at
// most, one at a time), a word at the finish or a failure; shown in a bubble over its car
function rivalSay(r, moment) {
  const o = r.opp, line = rivalLine(o.rival, moment, r.entry.name);
  o.said.push(moment); o.say = { moment, line, until: moment === 'stage' ? performance.now() + 3500 : performance.now() + SAY_S * 1000 };   // the taunt while staged is gone after 3.5 s (12-23)
  $('dsayw').textContent = line;
  return line;
}
function rivalTalk(r) {
  const o = r.opp;
  if (!o.rival) return;
  if (!o.said.length && !r.armed) rivalSay(r, 'stage');
  if (r.run.green !== null && !r.run.done && !r.over && !(o.say && performance.now() < o.say.until)) {
    const L = leader((r.v.pos[0] - r.x0) / 100, o.distM);
    if (L && L !== o.lead) { if (o.lead && o.lines < 3) { rivalSay(r, L === 'rival' ? 'ahead' : 'passed'); o.lines++; } o.lead = L; }
  }
  const el = $('dsay'), on = !!(o.say && performance.now() < o.say.until && !r.over && mode === 'drag' && o.noRoom !== o.say);   // UC-49.4 a line with no room is held back
  el.hidden = !on;
  if (on && (o.placed !== o.say || !sayClear(el))) { o.placed = o.say; placeSay(r, el); }   // re-placed when the HUD moves onto it
}
// where a line goes, once per line: over the rival's car when that spot is clear of the HUD, else the clear spot nearest it, with no
// tail (11-08, a phone on its side: the car parks behind the times panel and the bubble covered it). Clear: 6 px from every HUD box
const HUD_BOXES = ['back', 'auto', 'dftue', 'dlive', 'dtyre', 'dtach', 'dpanel', 'dleds', 'dtrac', 'dtracw', 'dstart', 'dkeys', 'dcluster', 'dgate', 'dtree', 'dslider', 'dgas', 'dpedal', 'dgasm', 'dpedalk', 'dgasmk', 'hud-speed', 'dgrade', 'dhelp'];
// the HUD's boxes now (measured 11-08: placed once, the bubble sat on START and the controls on two phones, laid out after it)
const hudBoxes = () => HUD_BOXES.map((id) => document.getElementById(id)).filter((e) => e && !e.hidden && getComputedStyle(e).display !== 'none')
  .map((e) => e.getBoundingClientRect()).filter((b) => b.width > 0 && b.height > 0);
const clearOf = (boxes, x0, y0, x1, y1) => x0 >= 8 && x1 <= innerWidth - 8 && y0 >= 52 && y1 <= innerHeight - 8 &&
  !boxes.some((b) => x0 < b.right + 6 && x1 > b.left - 6 && y0 < b.bottom + 6 && y1 > b.top - 6);
function sayClear(el) { const b = el.getBoundingClientRect(); return clearOf(hudBoxes(), b.left, b.top, b.right, b.bottom); }
// UC-49.4 a small phone (measured 11-09, test/layout9.py: at 740 x 360 the long line found no clear spot and its last resort, over the
// car, covered the Lot and AUTO buttons, the tree, the shift lights and START): the line is tried smaller and narrower first, and with
// no room even then it is held back, never laid over the HUD (the rival still has its word on the slip, rivalBlock)
function placeSay(r, el) {
  el.classList.remove('tight');
  let spot = saySpot(r, el);
  if (!spot) { el.classList.add('tight'); spot = saySpot(r, el); }
  if (!spot) { r.opp.noRoom = r.opp.say; el.hidden = true; return; }
  el.style.left = Math.round(spot.cx) + 'px'; el.style.top = Math.round(spot.top) + 'px'; el.classList.toggle('free', !spot.over);
}
function saySpot(r, el) {
  const w = el.offsetWidth, h = el.offsetHeight, W = innerWidth, H = innerHeight, boxes = hudBoxes();
  const clear = (cx, top) => clearOf(boxes, cx - w / 2, top, cx + w / 2, top + h);
  const p = new THREE.Vector3().setFromMatrixPosition(r.opp.car.group.matrix).project(r.camera);
  const seen = p.z <= 1 && Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1, ax = (p.x + 1) / 2 * W, ay = (1 - p.y) / 2 * H - 60;
  let best = seen && clear(ax, ay - h) ? { cx: ax, top: ay - h, over: true } : null;
  if (!best) for (let gy = 0.1; gy <= 0.75; gy += 0.025) for (let gx = 0.08; gx <= 0.92; gx += 0.02) {
    const cx = gx * W, top = gy * H;
    if (!clear(cx, top)) continue;
    const d = seen ? (cx - ax) ** 2 + (top + h - ay) ** 2 : (cx - W / 2) ** 2 + (top - H * 0.2) ** 2;
    if (!best || d < best.d) best = { cx, top, over: false, d };
  }
  return best;
}
// UC-36 the car's own cluster (data/clusters.json: its facts READ, its drawing the page's): built at the start, its red band from the car's
// own derived shift points where its redline was not read, the Power Reserve the share of the power not in use (gauges.js)
let CLUSTERS = null;
const TACH_BIG = 1.2;                                                 // AUTHORED: UC-51.3 how much bigger the rev counter is drawn (1.3 reached into the middle of the screen)
const SHORT_SCREEN = matchMedia('(max-height:500px) and (orientation:landscape)');   // a phone on its side: the cluster's rev counter and speed only
const COARSE = matchMedia('(pointer:coarse)');
async function buildCluster(entry, v, pts) {
  if (!CLUSTERS) CLUSTERS = (await fetchJson('clusters.json')).cars;
  const src = entry.sim && CLUSTERS[entry.name], el = $('dcluster');
  document.body.classList.toggle('hascluster', !!src);
  if (!src) { el.innerHTML = ''; return null; }
  const full = JSON.parse(JSON.stringify(src));
  for (const d of full.dials) if (d.red_from === 'derived') d.red_from = Math.min(...pts);
  const small = SHORT_SCREEN.matches, spec = small ? compactSpec(full) : full;
  const [, , vw, vh] = spec.view || [0, 0, spec.w, spec.h];
  document.body.style.setProperty('--clar', (vw / vh).toFixed(3));
  el.innerHTML = clusterSVG(spec, 'c' + entry.name.length);
  const rd = spec.dials.find((d) => d.id === 'rpm'), tach = !small && rd && el.querySelector('[data-id="rpm"]');   // UC-51.3 (the Rolls-Royces have none: a power reserve)
  if (tach) { tach.id = 'dtach'; tach.style.transformOrigin = rd.x + 'px ' + (rd.y + rd.r) + 'px'; tach.style.setProperty('--big', TACH_BIG);
    spec.authored.push('the rev counter drawn ' + TACH_BIG + ' times its size against the photo on the strip, grown from its foot (the owner 11-09: bigger rpm)'); }
  el.title = 'Drawn after this car\'s own cluster. Read from: ' + spec.read_from.join(' ; ') + '. The page\'s own: ' + spec.authored.join(' ; ');
  requestAnimationFrame(() => document.body.style.setProperty('--clh', Math.round(el.getBoundingClientRect().height) + 'px'));
  return { spec, b: bindCluster(el, spec) };
}
addEventListener('resize', () => { const el = document.getElementById('dcluster'); if (el && el.firstChild) document.body.style.setProperty('--clh', Math.round(el.getBoundingClientRect().height) + 'px'); });
function updateCluster(r) {
  const v = r.v, kmh = v.forwardSpeedCmS * 0.036, run = r.run, cl = r.cluster;
  const st = { rpm: v.engineRPM, speed: Math.max(0, kmh), speed_mph: Math.max(0, kmh) / 1.609344, reserve: 100 * powerReserve(v.engine.throttle, v.engine.started) };
  const et = run.leave === null ? 0 : run.done ? run.marks.quarter : run.t - run.leave, gear = Rules.gearText(v.gear, RULES), now = new Date();
  for (const t of cl.spec.texts || []) {
    const f = t.fmt;
    if (f === 'speed') st['text:' + t.id] = String(Math.round(Math.max(0, cl.spec.dials.some((d) => d.id === 'speed_mph') ? st.speed_mph : kmh)));
    else if (f === 'gear') st['text:' + t.id] = gear;
    else if (f === 'gear_s') st['text:' + t.id] = (/^\d/.test(gear) ? 'S ' : '') + gear;
    else if (f === 'time') st['text:' + t.id] = et.toFixed(3);
    else if (f === 'rpm') st['text:' + t.id] = Math.round(v.engineRPM).toLocaleString('en-CA') + ' RPM';   // a cluster with no tachometer (the Rolls-Royces)
    else if (f === 'clock') st['text:' + t.id] = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
  }
  cl.b.update(st);
}
// UC-23.3 the slip sells: this car's own listing (price, kilometres, where it is) and your best quarter mile in every car on the lot,
// ranked, each one a race away. The bests are this device's own (localStorage), as the lap record (hud.js readRecord)
const DRAG_BEST = (k) => 'hoc.drag.best.' + k;
function readDragBest(k) { try { const v = localStorage.getItem(DRAG_BEST(k)); return v === null ? null : +v; } catch (e) { return null; } }
function writeDragBest(k, t) { try { const b = readDragBest(k); if (b === null || t < b) { localStorage.setItem(DRAG_BEST(k), String(t)); return true; } } catch (e) { /* a private window keeps none */ } return false; }
function sellHTML(r, s) {
  const key = r.entry.name, L = LISTINGS.cars.find((c) => c.key === key);
  const isBest = !s.foul && !r.selfDrive && s.quarter_s !== null && writeDragBest(key, s.quarter_s);   // UC-45.2: an AUTO run is not the visitor's best
  const cars = LOT_CARS.filter((c) => SIMS.has(c.key) && modelOf(c.key));
  const board = cars.map((c) => ({ c, t: readDragBest(c.key) })).sort((a, b) => (a.t === null) - (b.t === null) || (a.t || 0) - (b.t || 0));
  const listing = L && !ONLY.on ? '<div class="sellbox"><div><p class="kick">This car is for sale</p><b>' + esc(V(L.price) !== null ? money(V(L.price), V(L.currency)) : 'Price not listed') + '</b>' +
    (V(L.km) !== null ? ' · ' + esc(V(L.km).toLocaleString('en-CA')) + ' km' : '') + (V(L.store) ? ' · ' + esc(V(L.store)) : '') + '</div>' +
    '<div class="acts"><a class="act go" href="' + esc(L.url) + '" target="_blank" rel="noopener">See the listing</a><a class="act" href="details.html#car=' + esc(key) + '">Full details</a></div></div>' : '';
  const rows = board.map((x, i) => '<li class="' + (x.c.key === key ? 'me' : '') + '"><span class="n">' + (x.t === null ? '-' : i + 1) + '</span><span class="nm">' + esc(x.c.title) + '</span>' +
    '<b>' + (x.t === null ? 'not run yet' : x.t.toFixed(3) + ' s') + '</b>' + (x.c.key === key ? '' : '<button class="act" data-dragto="' + esc(x.c.key) + '">Race it</button>') + '</li>').join('');
  return (isBest ? '<p class="newbest">Your best in this car</p>' : '') + listing + '<p class="kick">Your quarter mile, every car' + (ONLY.on ? '' : ' on the lot') + '</p><ol class="board">' + rows + '</ol>';
}
// UC-23.2 how near the sim car is to the real one: fitted to its owners' Dragy runs (tools/drag_fit.mjs), or why it is not
function fitHTML(r) {
  const f = r.carJson && r.carJson.drag_fit;
  if (!f) return '<p class="fit">This car is not fitted to its owners&#39; runs: it is the sim car as built.</p>';
  if (!f.fitted) return '<p class="fit">Not fitted to its owners&#39; runs: ' + esc(f.why.replace(/^not fitted: /, '')) + '. Its driveline and tyres are the template&#39;s.</p>';
  if (f.accepted === false) return '<p class="fit"><b>Fit rejected:</b> ' + esc(f.why.replace(/^fit rejected: /, '')) + '. The real car runs slower than this sim one; the owners&#39; times beside it show by how much.</p>';
  const res = f.residuals.map((x) => { const kmh = /km\/h/.test(x.name); return esc(x.name.replace(/ \(.*\)/, '')) + ' ' + (x.off >= 0 ? '+' : '') + x.off.toFixed(kmh ? 1 : 2) + (kmh ? ' km/h' : ' s'); }).join(', ');
  return '<p class="fit">Sim fitted to its owners&#39; Dragy runs: driveline efficiency ' + f.best.efficiency + ', tyre grip x' + f.best.friction + ' (off by ' + res + ')' +
    (f.near_bound && (f.near_bound.efficiency || f.near_bound.friction) ? '. <b>Near the edge of the search:</b> the fit stretches a stand-in to cover something the sim lacks' : '') + '.</p>';
}
// UC-38.4 the rival on the slip: who crossed the quarter first on the run's clock (reaction and ET both count), its reaction and
// its 1/4 mile, and its word; also what the sales chat is told about the run (UC-41)
let lastDrag = null;
// UC-42 race someone online (online.js, loaded only when asked: it fetches Trystero from jsDelivr, so a static import would take the
// page down with the CDN). The other lane is the other driver's own car, its poses streamed onto race.opp.rec for placeOpponent;
// START becomes the lobby's Ready and GO starts both trees; at the line each sends its slip and both learn who won
let online = null, Online = null, lobbyCar = null;
const ONLINE_APP = 'houseofcars-drag-1';
// UC-53 a lobby of its own by link (?lobby=<name>: the tests use a fresh one each run; anyone may share one with a friend)
const LOBBY_ROOM = (() => { const q = new URLSearchParams(location.search).get('lobby'); return q && /^[A-Za-z0-9_-]{1,40}$/.test(q) ? q : null; })();
function onlineSay(t) { $('donlinemsg').textContent = t; if (t) liveNote(t); }
async function loadOnline() {
  if (!Online) Online = await import('./online.js');
  return Online;
}
// the lobby for the car on the strip, its panel mounted in #donline (shown or not); the page's own callbacks, and the lobby's line
// (#dlive) follows every change
function joinLobby(nickname) {
  const me = race.entry.name;
  online = Online.createOnline({ appId: ONLINE_APP, ...(LOBBY_ROOM ? { room: LOBBY_ROOM } : {}), nickname, car: me,
    onMatch: (m) => {
      chatLines = []; chatMuted = false; chatOpen = false; chatUnread = 0; $('dchatl').replaceChildren();   // UC-53.3 a new person, a new chat (before the strip restarts: a first line may come while it does)
      if (!RIVAL_CARS.includes(m.car)) { onlineSay('Their car is not one of this lot\'s, so it cannot be drawn.'); return; }
      onlineSay(''); startDrag({ name: me, sim: true, drivable: true }, { online: m }).catch((e) => reportError(e));
    },
    onGo: () => { if (race && race.online) { race.onlineGo = true; armDrag(); $('donline').hidden = true; } },
    onPose: (p) => { if (race && race.online && race.opp) race.opp.rec.push(p); },
    onFinish: (f) => { if (!(race && race.online)) return; race.onlineResult = f; const el = document.querySelector('#dslip .rival'); if (el) el.outerHTML = onlineBlock(race);
      const vd = document.querySelector('#dslip .verdict'); if (vd) vd.outerHTML = verdictHTML(race, Drag.slip(race.run)); },   // UC-44.5 the verdict, once both times are in
    onLeave: (l) => { if (race && race.online && race.online.peerId === l.peerId) onlineSay((l.name || 'The other driver') + ' left' + (l.during === 'go' || l.during === 'racing' ? ': the run goes on alone.' : '.')); },
    onChat: (c) => chatIn(c),
    onError: (e) => onlineSay('Online, ' + e.where + ': ' + e.message) });
  lobbyCar = me;
  $('dchati').maxLength = Online.CHAT_MAX;
  Online.mountLobby($('donlinebox'), online, { carName: (k) => SHORT[k] || k });
  for (const e of ['lobby', 'state', 'challenge', 'match', 'leave']) online.on(e, () => syncLive());
  online.on('challenge', (c) => { const w = c.dir === 'out' ? { declined: ' said not now.', busy: ' is racing someone else.', timeout: ' did not answer.', left: ' left the lobby.' }[c.state] : null; if (w) liveNote(maskWords(c.name || 'They') + w); });   // UC-53.2 the answer, told
  syncLive();
}
async function openOnline() {
  $('donline').hidden = false;
  try { localStorage.removeItem(LOBBY_AUTO_KEY); } catch (e) { /* not kept: the automatic lobby is on by default anyway */ }   // UC-53.1 asking for the lobby turns the automatic one back on
  if (online) return;
  const box = $('donlinebox'), me = race && race.kind === 'drag' && mode === 'drag' ? race.entry.name : null;
  if (!me || !RIVAL_CARS.includes(me)) { onlineSay('Take one of the lot\'s cars to the strip first.'); return; }
  try { await loadOnline(); } catch (e) { onlineSay('The online lobby could not load: ' + e.message); return; }
  const nickname = await Online.askNickname(box);
  if (online) return;                                                  // the automatic lobby came in while the name was typed
  joinLobby(nickname);
}

// UC-53 the lobby on its own (the owner 11-09: "automatically put people in a lobby to play and when you play with a human make sure
// that you let them know and give them a chat box"). Every strip run with a lot car joins the lobby under a nickname made for the
// visitor (online.js autoNickname); the first time, the lobby's line says so, with the IP address the others can see, and one tap
// plays offline (kept). A test browser (navigator.webdriver) never joins the public lobby: only a room of its own (?lobby=)
const LOBBY_AUTO_KEY = 'hoc.lobby.auto', LOBBY_TOLD_KEY = 'hoc.lobby.told';
const LOBBY_DELAY_MS = 1200;                                           // AUTHORED: after the strip's first frames, so the lobby's CDN fetch never competes with them
const lobbyGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };   // storage blocked: nothing kept, so the defaults (in, told again)
const lobbySet = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* a private window keeps none */ } };
const lobbyOn = () => !ONLY.on && lobbyGet(LOBBY_AUTO_KEY) !== 'off' && (!navigator.webdriver || !!LOBBY_ROOM);
async function autoLobby() {
  const r = race;
  if (!(mode === 'drag' && r && r.kind === 'drag') || r.online || !lobbyOn() || !RIVAL_CARS.includes(r.entry.name)) return;
  if (online && lobbyCar === r.entry.name) return;
  if (online) leaveOnline();                                           // another car: its hello names the car, so the lobby again with this one
  try { await loadOnline(); } catch (e) { liveNote('The online lobby could not load: ' + e.message); return; }
  if (online || race !== r || mode !== 'drag') return;                 // joined meanwhile, or the strip left
  joinLobby(Online.autoNickname());
}
// what the line shows, from the lobby and the run: live (matched) > asked > asking / joining > the first-time notice > an offer
const notNow = new Set();
let chatLines = [], chatMuted = false, chatOpen = false, chatUnread = 0, noteText = '', noteUntil = 0, liveSig = '', liveTest = null;
const running = (r) => !!(r && r.armed && !r.over && !(r.run && r.run.done));
const carWord = (k) => SHORT[k] || k;
function liveNote(t) { noteText = t; noteUntil = performance.now() + 5000; syncLive(); }
function liveModel() {
  if (liveTest) return liveTest;                                       // the layout check's states (test/layout9.py, HOC.liveTest)
  const r = race && race.kind === 'drag' && mode === 'drag' ? race : null;
  const note = noteUntil ? noteText : '';
  if (!r) return null;
  if (!online) return note ? { mode: 'note', note } : null;          // out of the lobby (Play offline, a lobby that would not load): its note alone
  const s = online.state();
  if (r.online) { const m = s.match; return { mode: 'live', name: r.online.name, car: r.online.car, phase: s.phase, step: m ? (m.syncing ? 'sync' : m.meReady ? 'waiting' : m.oppReady ? 'theyready' : 'ready') : null, here: !!(m && m.oppHere), note }; }
  if (s.phase === 'asked' && s.inc) return running(r) ? null : { mode: 'asked', name: s.inc.name, car: s.inc.car, peerId: s.inc.peerId };
  if (s.phase === 'asking' && s.out) return { mode: 'asking', name: s.out.name, car: s.out.car };
  if (s.phase === 'joining') return { mode: 'joining' };
  if (running(r)) return note ? { mode: 'note', note } : null;
  if (lobbyGet(LOBBY_TOLD_KEY) !== '1') return { mode: 'told', me: s.me.name };
  const p = online.list().find((x) => x.state === 'lobby' && !notNow.has(x.peerId) && RIVAL_CARS.includes(x.car));
  if (p) return { mode: 'offer', name: p.name, car: p.car, peerId: p.peerId, note };
  return note ? { mode: 'note', note } : null;
}
function syncLive() {
  if (noteUntil && performance.now() >= noteUntil) noteUntil = 0;
  const m = liveModel(), el = $('dlive'), coarse = matchMedia('(pointer:coarse)').matches, r = race, run = running(r);
  if (run) chatOpen = false;                                           // a phone's chat sheet goes when the tree starts
  const chatShown = !!(m && m.mode === 'live' && m.here) && (!coarse || chatOpen);
  const sig = JSON.stringify([m, chatShown, chatUnread, chatMuted, coarse, run]);
  if (sig === liveSig) return;
  liveSig = sig;
  el.hidden = !m; el.classList.toggle('live', !!m && m.mode === 'live'); el.classList.toggle('chat', chatShown && coarse); el.classList.toggle('run', run);
  document.body.classList.toggle('livebar', !!m); document.body.classList.toggle('liverun', run);
  if (coarse && run) { const tr = $('dtrac').getBoundingClientRect(), tw = $('dtracw').getBoundingClientRect(); el.style.top = Math.round(Math.max(tr.bottom, tw.height ? tw.bottom : 0) + 6) + 'px'; } else el.style.top = '';   // a phone's run: under the bar and its word, measured (a tablet's sit lower)   // a phone: the line takes the blank times panel's corner while staged
  $('dchat').hidden = !chatShown;
  if (!m) return;
  const n = (x) => '<b>' + esc(maskWords(x)) + '</b>', c = (k) => esc(carWord(k));
  const T = {
    live: () => '<span class="livebadge">LIVE</span>A real person: ' + n(m.name) + ' in the ' + c(m.car) +
      (m.phase === 'match' ? '<small>' + ({ sync: 'Timing the connection…', waiting: 'Ready. Waiting for ' + esc(maskWords(m.name)) + '…', theyready: esc(maskWords(m.name)) + ' is ready.', ready: 'Press Ready when you are.' })[m.step] + '</small>' : '') +
      (!m.here ? '<small>' + esc(maskWords(m.name)) + ' left: racing on alone.</small>' : m.note ? '<small>' + esc(m.note) + '</small>' : ''),
    asked: () => '<span class="livebadge">LIVE</span>' + n(m.name) + ' in the ' + c(m.car) + ' wants to race you.<small>A real person, not the house driver.</small>',
    asking: () => 'Asking ' + n(m.name) + ' in the ' + c(m.car) + '…<small>A real person.</small>',
    joining: () => 'Starting the race…',
    told: () => 'You are in the online lobby as ' + n(m.me) + ': real people can race you.<small>Players connect directly, so they can see your IP address.</small>',
    offer: () => 'A real person is ready to race: ' + n(m.name) + ' in the ' + c(m.car) + (m.note ? '<small>' + esc(m.note) + '</small>' : ''),
    note: () => esc(m.note),
  };
  $('dlivet').innerHTML = T[m.mode]();
  const B = { live: m.phase === 'match' && (m.step === 'ready' || m.step === 'theyready') ? [['ready', 'Ready', true]] : [],   // Ready until I have pressed it, whoever was first
    asked: [['yes', 'Race them', true], ['no', 'Not now']], asking: [], joining: [],
    told: [['told', 'OK', true], ['offline', 'Play offline']], offer: [['race', 'Race them', true], ['notnow', 'Not now']], note: [] }[m.mode];
  if (m.mode === 'live' && m.here && coarse && !run) B.push(['chat', chatOpen ? 'Close chat' : 'Chat' + (chatUnread ? ' (' + chatUnread + ')' : '')]);
  $('dliveb').innerHTML = B.map(([act, label, go]) => '<button type="button" data-act="' + act + '"' + (go ? ' class="go"' : '') + '>' + esc(label) + '</button>').join('');
  if (m.mode === 'live') { $('dchatm').textContent = chatMuted ? 'Unmute' : 'Mute'; $('dchatm').title = $('dchatm').ariaLabel = (chatMuted ? 'Show ' : 'Hide ') + maskWords(m.name) + '\u2019s lines'; }
  if (chatShown) chatUnread = 0;
}
$('dliveb').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-act]'), m = liveModel();
  if (!b || !m) return;
  const act = b.dataset.act;
  const tryDo = (f) => { try { f(); } catch (err) { liveNote(String(err.message).replace(/^online: /, '')); } };
  if (act === 'told') lobbySet(LOBBY_TOLD_KEY, '1');
  else if (act === 'offline') { lobbySet(LOBBY_TOLD_KEY, '1'); lobbySet(LOBBY_AUTO_KEY, 'off'); leaveOnline(); liveNote('Playing offline. Race online (at the top) takes you back to the lobby.'); }
  else if (act === 'race' && online) tryDo(() => online.challenge(m.peerId));
  else if (act === 'notnow') notNow.add(m.peerId);
  else if (act === 'yes' && online) tryDo(() => online.answer(m.peerId, true));
  else if (act === 'no' && online) tryDo(() => online.answer(m.peerId, false));
  else if (act === 'ready' && online) tryDo(() => online.ready());
  else if (act === 'chat') { chatOpen = !chatOpen; if (chatOpen) chatUnread = 0; }
  liveSig = ''; syncLive();
  if (act === 'chat' && chatOpen) $('dchati').focus();
});
// UC-53.3 the chat: each line through the board's word list (scores.js maskWords) both ways, sent cleaned (online_core.js cleanChat),
// the last few shown; Mute hides the other's lines on this page only
const CHAT_KEEP = 30;                                                  // AUTHORED: lines kept in the box
function chatAdd(who, text, mine) {
  chatLines.push({ who, text, mine }); if (chatLines.length > CHAT_KEEP) chatLines.shift();
  $('dchatl').replaceChildren(...chatLines.map((l) => { const li = document.createElement('li'); if (l.mine) li.className = 'me'; const b = document.createElement('b'); b.textContent = l.who; li.append(b, document.createTextNode(l.text)); return li; }));
  $('dchatl').scrollTop = $('dchatl').scrollHeight;
}
function chatIn(c) {                                                  // only the person matched with gets here (online_core.js ON.chat)
  if (chatMuted) return;
  chatAdd(maskWords(c.name || 'Them'), maskWords(c.text), false);
  if ($('dchat').hidden) chatUnread++;
  liveSig = ''; syncLive();
}
$('dchatf').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!online) return;
  const raw = $('dchati').value;
  if (!raw.trim()) return;
  let line;
  try { line = online.sendChat(maskWords(raw)); } catch (err) { liveNote(String(err.message).replace(/^online: /, '')); return; }
  $('dchati').value = ''; chatAdd('You', line, true);
});
$('dchatm').addEventListener('click', () => { chatMuted = !chatMuted; liveSig = ''; syncLive(); });
// keys typed into the line belong to it, not to driving (as the lobby panel and the sales chat do); Esc leaves the box
for (const t of ['keydown', 'keyup', 'keypress']) $('dlive').addEventListener(t, (e) => { e.stopPropagation(); if (t === 'keydown' && e.key === 'Escape') e.target.blur(); });
window.HOC.lobby = () => (online ? { phase: online.state().phase, me: online.state().me.name, car: lobbyCar, others: online.list().length } : null);   // test/online_live.py
window.HOC.liveTest = (m) => { liveTest = m || null; chatOpen = !!(m && m.open); if (m && m.lines) { chatLines = []; for (const l of m.lines) chatAdd(l[0], l[1], l[0] === 'You'); } liveSig = ''; syncLive(); };   // test/layout9.py: each state laid out with no network
$('donlinebtn').addEventListener('click', () => openOnline().catch((e) => reportError(e)));
$('donlinex').addEventListener('click', () => { $('donline').hidden = true; });
function leaveOnline() { if (online) { online.leave(); online = null; } lobbyCar = null; chatLines = []; chatOpen = false; chatUnread = 0; $('dchatl').replaceChildren(); $('donlinebox').innerHTML = ''; $('donlinemsg').textContent = ''; $('donline').hidden = true; liveSig = ''; syncLive(); }
// the other driver's car staged in the left lane as the player's is (its READ car file and body), shown 12 m to the right; its first
// pose the staged one (placeOpponent reads rec[0]), the rest streamed
async function onlineOpp(m, gravity, strip) {
  const s = await stageCar(m.car, gravity, strip), v = s.v;
  const rec = [{ t: 0, pos: v.pos.slice(), axes: [0, 1, 2].map((j) => [v.rot[0][j], v.rot[1][j], v.rot[2][j]]), w: v.wheels.map((w) => [w.steerDeg, w.spinRad, w.suspensionOffsetCm]) }];
  const body = await simBody(m.car, s.rJson); body.group.matrixAutoUpdate = false; trackView.scene.add(body.group);
  return { car: body, rec, i: 0, laneShift: -2 * DRAG_LANE_Y_CM, rival: null, x0: s.x0, body: s.B, slip: null, finishT: null, distM: 0, lead: null, lines: 0, said: [], say: null };
}
function sendOnlineFinish(r) {
  if (r.sentFinish || !online) return;
  r.sentFinish = true;                                                 // once: online.js throws on a second finish
  const s = Drag.slip(r.run);
  online.sendFinish({ reaction_s: s.reaction_s, sixty_s: s.sixty_s, eighth_s: s.eighth_s, quarter_s: s.quarter_s,
    quarterAt: r.run.move !== null && r.run.quarterAt !== null ? r.run.move + r.run.quarterAt : null, foul: !!r.run.foul });   // the run's clock at the line
}
function onlineBlock(r) {
  const n = esc(r.online.name), f = r.onlineResult, car = esc(SHORT[r.online.car] || r.online.car);
  if (!f) return '<div class="rival"><p class="kick">' + n + ' in the ' + car + '</p><p>Waiting for their time...</p></div>';
  const head = { win: 'You beat ' + n, lose: 'Beaten by ' + n, tie: 'A dead heat with ' + n, solo: n + ' left the race', none: 'Nobody reached the line' }[f.result] || esc(f.result);
  const t = f.theirs || {}, num = (x) => (typeof x === 'number' ? fmt(x) : '--');
  return '<div class="rival ' + (f.result === 'win' ? 'won' : f.result === 'lose' ? 'lost' : '') + '"><p class="kick">' + head + ' in the ' + car + '</p>' +
    '<p>' + n + ': reaction ' + num(t.reaction_s) + ' s · 1/4 mile ' + num(t.quarter_s) + ' s' + (typeof f.margin_s === 'number' ? ' · by ' + fmt(f.margin_s) + ' s' : '') + '</p>' +
    '<p class="q">' + esc(f.why || '') + '</p></div>';
}
function rivalBlock(r, s) {
  const o = r.opp;
  lastDrag = { car: r.entry.name, reaction: s.reaction_s, sixty: s.sixty_s, eighth: s.eighth_s, quarter: s.quarter_s, foul: !!s.foul, stalled: false, result: 'none', rival: null };
  if (r.online) { sendOnlineFinish(r); return onlineBlock(r); }        // UC-42.5 (a person's name never goes to the sales chat)
  if (!o || !o.rival) return '';
  // UC-44.5 the same result the verdict and the line show (dragResult). Was: against the rival's first RECORDED pose past the line (1/60 s
  // apart, up to one physics step late); now its own slip, at the physics' own step, as the visitor's
  const res = dragResult(r, s), won = res.kind === 'win', rs = o.slip, rt = rs.reaction_s === null ? null : rs.reaction_s + o.rival.reaction;
  const line = rivalSay(r, won ? 'lose' : 'win');
  lastDrag.result = won ? 'win' : 'lose'; lastDrag.rival = { name: o.rival.name, car: o.rival.key, quarter: rs.quarter_s };
  tellStory(r);
  return '<div class="rival ' + (won ? 'won' : res.kind === 'tie' ? '' : 'lost') + '"><p class="kick">' + (won ? 'You beat ' : res.kind === 'tie' ? 'A dead heat with ' : 'Beaten by ') + esc(o.rival.name) + ' in the ' + esc(SHORT[o.rival.key]) + '</p>' +
    '<p>' + esc(o.rival.name) + ': reaction ' + (rt === null ? '--' : fmt(rt)) + ' s · 1/4 mile ' + (rs.quarter_s === null ? '--' : fmt(rs.quarter_s)) + ' s</p>' +
    '<p class="q">' + esc(o.rival.name) + ': "' + esc(line) + '"</p></div>';
}
// UC-44.5 who crossed first and by how much (drag_fx.js raceResult): the visitor's slip against the rival's own (its house run's slip, its
// driver's reaction added); online, the result the two pages agreed (online.js); alone, the time itself
function dragResult(r, s) {
  if (r.online) {
    const f = r.onlineResult;
    if (f && (f.result === 'win' || f.result === 'lose' || f.result === 'tie') && typeof f.margin_s === 'number') return { kind: f.result, margin_s: f.margin_s, holeshot: false, et: s.quarter_s };
    return raceResult(s, null);
  }
  const o = r.opp;
  return raceResult(s, o && o.rival ? { reaction_s: o.slip.reaction_s + o.rival.reaction, quarter_s: o.slip.quarter_s } : null);
}
// the slip's verdict: the result in a word, the margin, the time and the trap speed, big, above the table (UC-44.5)
// UC-45.2 an AUTO run: the house driver drove it, so the verdict is the car's (the strip agent's question 11-09: an AUTO run said YOU WIN)
function autoWords(r, W) { return r.selfDrive && W.head === 'YOU WIN' ? Object.assign({}, W, { head: 'AUTO WINS', note: 'The car drove itself: a win, but not yours to keep.' }) : W; }
// design review 12-16: a loss names the biggest thing that cost it
function lossWhy(r, s) {
  const n = (g) => (r.run.shifts || []).filter((x) => x.grade === g).length, early = n('EARLY'), late = n('LATE');
  if (early >= 2 && early >= late) return 'You shifted too early ' + early + ' times. Wait until the lights across the top flash, then shift.';
  if (late >= 2) return 'You shifted late ' + late + ' times. Shift the moment the lights across the top flash.';
  if (s.reaction_s > 0.9) return 'You were slow off the line. Hit the gas the moment the light goes green.';
  return 'That was a decent run: their car is quicker. Spend your winnings in the GARAGE and go again.';
}
// 12-23 (the lobby: the result was a wall of small text): the shift list is one of the things behind DETAILS (showDragSlip)
function gradesHTML(s) {
  const gr = (s.shifts || []).map((x) => '<span class="g-' + x.grade.toLowerCase() + '">' + x.from + '→' + (x.from + 1) + ' ' + x.grade.toLowerCase() + '</span>').join('');
  return '<div class="grades">' + (gr || '<span>no shifts</span>') + '</div>';
}
function verdictHTML(r, s) {
  const res = dragResult(r, s), W = autoWords(r, verdictWords(res, r.online ? r.online.name : r.opp && r.opp.rival ? r.opp.rival.name : null));
  if (!W.head) return '';
  // design-vs-best (Trackmania's finish delta): against this car's best on this device, read before sellHTML saves this run
  const was = readDragBest(r.entry.name), d = was === null || s.quarter_s === null ? null : s.quarter_s - was;
  const pb = s.foul || r.selfDrive || s.quarter_s === null ? '' : '<p class="pb ' + (d === null || d < 0 ? 'up' : 'off') + '">' +
    (d === null ? 'First time on the board for this car' : d < 0 ? 'NEW BEST by ' + fmt(-d, 2) + ' s' : fmt(d, 2) + ' s off your best ' + fmt(was, 2)) + '</p>';
  return '<div class="verdict v-' + res.kind + '"><b>' + esc(W.head) + '</b><span>' + esc(W.line) + '</span><p>' + fmt(s.quarter_s) + ' s @ ' + Math.round(s.quarter_kmh) + ' km/h · reaction ' +
    (s.reaction_s >= 0 ? '+' : '') + fmt(s.reaction_s) + '</p>' + pb + (W.note ? '<p class="hs">' + esc(W.note) + '</p>' : '') + (res.kind === 'lose' && !r.selfDrive ? '<p class="why">' + esc(lossWhy(r, s)) + '</p>' : '') + '</div>';
}
// UC-56 a clean run (the line reached, no red light, the visitor driving): counted for this gearbox. After a clean paddle run the slip
// offers the clutch until it is taken or put off (56.2); the clean clutch run that ends anti-stall says so (56.4). '' when nothing
function noviceRun(r, s) {
  if (DRIVER.veteran || r.selfDrive || r.bot || s.foul || s.quarter_s === null) return '';
  if (r.clutchMode) {
    DRIVER.clutchClean++; saveDriver(); syncDragBox();
    return r.antiStall && DRIVER.clutchClean === NOVICE.CLUTCH_CLEAN_RUNS ? '<div id="dnovice" class="novice"><p><b>Anti-stall off from your next run.</b> ' + NOVICE.CLUTCH_CLEAN_RUNS + ' clean clutch runs: the clutch is all yours now, so let it out too low and the engine stalls.</p></div>' : '';
  }
  DRIVER.paddleClean++; saveDriver();
  if (DRIVER.tried || DRIVER.offer === 'off') return '';
  return '<div id="dnovice" class="novice"><p><b>Ready for the clutch?</b> Shift with a clutch and a gate, like the real car. Anti-stall catches the engine for your first ' + NOVICE.CLUTCH_CLEAN_RUNS + ' clean runs.</p>' +
    '<button type="button" class="act go" id="dtryclutch">Try the clutch</button><button type="button" class="act" id="dnotyet">Not yet</button></div>';
}
window.HOC.driver = () => JSON.parse(JSON.stringify(DRIVER));                 // the novice check (test/novice_check.py)
function showDragSlip(r) {
  if (dragView && dragView.simpleRoads) { for (const o of dragView.simpleRoads) o.material = o.userData.fullMat; dragView.simpleRoads = null; }   // the first race is over: the lit road takes over (its shader builds now, not while driving)
  const s = Drag.slip(r.run), b = r.best.slip;
  const dg = DRAGY.cars[r.entry.name], q = dg && dg.tests['1/4 mile'], e8 = dg && dg.tests['1/8 mile'], z = dg && dg.tests['0-100 km/h'];
  const own = (rec) => rec && rec.kind === 'READ' ? (rec.no_mods_listed || rec.all) : null;
  const ownQ = own(q), own8 = own(e8), ownZ = own(z);
  const row = (label, you, sim, owners) => '<tr><th>' + label + '</th><td>' + you + '</td><td>' + sim + '</td><td>' + owners + '</td></tr>';
  const kmh = (x) => (x === null || x === undefined ? '' : ' @ ' + Math.round(x) + ' km/h');
  r.over = 'slip'; document.body.classList.add('dragover');            // UC-22.5 the slip alone, RACE AGAIN on top of it
  const novice = noviceRun(r, s);                                      // UC-56.2 / 56.4
  $('dslip').innerHTML = '<div class="slipgo"><button class="act go" id="drerun">RACE AGAIN<small>R</small></button>' + (ONLY.on ? '' : '<button class="act" id="dlot">Lot<small>Esc</small></button>') + '</div>' +
    verdictHTML(r, s) + garageHTML(r, s) + (s.foul ? '<p class="foul">RED LIGHT: left ' + fmt(-s.reaction_s) + ' s before the green</p>' : '') +
    '<button type="button" class="act" id="dmore" aria-expanded="false">DETAILS</button><div id="dmoreb" hidden>' + gradesHTML(s) + novice +
    '<p class="kick">Time slip</p><h3>' + esc(r.title) + (r.selfDrive ? ' <span class="autotag">AUTO</span>' : '') + '</h3>' + rivalBlock(r, s) +
    '<table><tr><th></th><td>You</td><td>Sim, best shifts</td><td>Dragy owners</td></tr>' +
    row('Reaction', s.reaction_s === null ? '--' : (s.reaction_s >= 0 ? '+' : '') + fmt(s.reaction_s), fmt(b.reaction_s), '') +
    row('60 ft', fmt(s.sixty_s), fmt(b.sixty_s), '') +
    row('0-100 km/h', fmt(s.kmh100_standing_s, 2), fmt(b.kmh100_standing_s, 2), ownZ ? fmt(ownZ.median_s, 2) : '--') +   // from a standstill, as Dragy's board times it
    row('1/8 mile', fmt(s.eighth_s) + kmh(s.eighth_kmh), fmt(b.eighth_s) + kmh(b.eighth_kmh), own8 ? fmt(own8.median_s, 2) + kmh(own8.median_trap_kmh) : '--') +
    row('1/4 mile', fmt(s.quarter_s) + kmh(s.quarter_kmh), fmt(b.quarter_s) + kmh(b.quarter_kmh), ownQ ? fmt(ownQ.median_s, 2) + kmh(ownQ.median_trap_kmh) : '--') + '</table>' +
    '<div id="dboard"></div>' +
    '<p class="dimp">Sim: the same car and physics, every shift at its best point (from the car\'s own torque curve and gear ratios). Dragy owners: the median of the runs ' +
    'Dragy users uploaded that list no mods' + (dg ? ' (<a href="' + esc(dg.board) + '" target="_blank" rel="noopener">their leaderboard</a>)' : '') + '. 0-100 from a standstill, as Dragy times it; 60 ft, 1/8 and 1/4 from 1 ft of roll-out, as a strip times them (Dragy does not say which its 1/4 uses).</p>' +
    fitHTML(r) +
    sellHTML(r, s) + '</div>';
  $('dslip').hidden = false; $('dslip').scrollTop = 0;   // each slip opens at its verdict
  if (CLEAN) setTimeout(() => dragRerun(), 2200);          // ?clean: and again
  tapOn($('drerun'), dragRerun);
  tapOn($('dmore'), () => { const more = $('dmoreb'), open = more.hidden; more.hidden = !open; $('dmore').textContent = open ? 'HIDE DETAILS' : 'DETAILS'; $('dmore').setAttribute('aria-expanded', String(open)); if (open) more.scrollIntoView({ block: 'nearest' }); });   // 12-23 the result is the verdict, the cash and one tip; the rest is here
  if ($('dlot')) $('dlot').onclick = () => backToShowroom();
  if (GAR) GAR.bindSlip($('dslip'));
  if ($('dtryclutch')) { tapOn($('dtryclutch'), () => { if (!DRAGBOX.clutch) toggleDragBox(); }); $('dnotyet').onclick = () => { DRIVER.offer = 'off'; saveDriver(); $('dnovice').remove(); }; }
  $('dslip').querySelectorAll('button[data-dragto]').forEach((b) => { b.onclick = () => startDrag({ name: b.dataset.dragto, sim: true, drivable: true }).catch((e) => reportError(e)); });   // UC-23.3
  quarterBoard(r, s);
}
// UC-46 the coffee (the owner 11-08: "say if you get the top high score you win a free Tim Hortons coffee. Which will email me if it
// happens. Let them enter their email."). The words are the page's own; the prize is the page's maker's, not House of Cars' or Tim
// Hortons'. It is offered only while the board's server says it takes claims (tools/scores_server.gs), and only on a car for sale,
// whose run the owner can run again from its tape (tools/verify_claim.mjs) before the coffee goes out
const PRIZE = {
  tease: (t) => '&#9749; Beat <b>' + t.toFixed(3) + ' s</b> for a free Tim Hortons coffee',
  board: '&#9749; First place on this car\'s board wins a free Tim Hortons coffee from the maker of this page.',
  terms: 'Your email goes only to the maker of this page, to send the coffee: never on the board, never shared. Your run\'s replay is checked first. One coffee per person. Not from any dealer or Tim Hortons.'
};
function prizeTease(r) {                                               // UC-46.1 while staged: the time to beat for the coffee
  const el = $('dprize'); el.hidden = true; r.prizeOpen = false;
  if (!r.entry.sim || r.online || ONLY.on) return;   // inside another game (dragrace/): no coffee offer
  SCORES.board('drag.' + r.entry.name).then(({ rows, claims }) => {
    if (race !== r || !claims) return;
    r.prizeOpen = true;
    if (r.armed) return;
    el.innerHTML = PRIZE.tease(ranked(rows, { name: HOUSE_NAME, score: r.house.slip.quarter_s }, true)[0].score); el.hidden = false;
  }, (e) => { el.dataset.why = e.message; });                         // no offer without the board; the slip's board block says why it could not be read (UC-25.3a)
}
// UC-25 this car's quarter-mile board, shared by everyone (scores.js): R.J.Thompson's house run first, then the names people save.
// A board that cannot be reached says so and keeps the run nowhere else (UC-25.3a); a red light never goes on it (UC-25.1a), nor a
// run the car drove itself (UC-45.2). UC-46.2: a run that takes first place claims the coffee
function quarterBoard(r, s) {
  const run = r.run, id = 'drag.' + r.entry.name, el = $('dboard');
  const house = { name: HOUSE_NAME, score: r.house.slip.quarter_s, kmh: r.house.slip.quarter_kmh, at: '' };
  const fmt = (x) => x.score.toFixed(3) + ' s' + (x.kmh ? ' @ ' + Math.round(x.kmh) + ' km/h' : '');
  const show = (rows, mine) => { $('dbrows').innerHTML = boardHTML(ranked(rows, house, true), fmt, mine); };
  const live = () => race === r && r.run === run;       // the slip still shows this run (not a rerun or another car)
  el.innerHTML = '<p class="kick">Quarter-mile board: everyone in this car</p><p id="dbprize" hidden>' + PRIZE.board + '</p><div id="dbrows"></div>' +
    '<form id="dbform" hidden><label for="dbname">Your name for the board</label><div><input id="dbname" maxlength="16" autocomplete="nickname" spellcheck="false"><button class="act go" type="submit">Save</button></div></form>' +
    '<form id="dbcoffee" hidden novalidate><label for="dbemail">First place! Your email, for the coffee</label><div><input id="dbemail" type="email" maxlength="120" autocomplete="email" spellcheck="false"><button class="act go" type="submit">Claim</button></div><p class="fine">' + PRIZE.terms + '</p></form>' +
    '<p id="dbmsg" aria-live="polite">Reading the board…</p>';
  show([]);
  const msg = (t) => { $('dbmsg').textContent = t; };
  SCORES.board(id).then(({ rows, claims }) => {
    if (!live()) return;
    show(rows);
    const prize = claims && !!r.tape && !ONLY.on;                                    // UC-46.1: the server takes claims and this run has a tape to check
    $('dbprize').hidden = !prize;
    if (r.selfDrive) { msg('AUTO: no leaderboard score' + (prize ? ' and no coffee' : '') + ' in automatic mode. That would be cheating!'); return; }   // UC-45.2
    if (s.foul || s.quarter_s === null) { msg(s.foul ? 'A red light does not go on the board.' : ''); return; }
    if (!qualifies(rows, house, true, s.quarter_s)) { msg(s.quarter_s < house.score ? '' : 'Beat ' + HOUSE_NAME + '’s ' + house.score.toFixed(3) + ' s: every shift on the light.'); return; }
    msg('You made the top ten.'); $('dbform').hidden = false;
    const box = $('dbname'); box.value = lastName(); if (!COARSE.matches) { box.focus({ preventScroll: true }); box.select(); }   // the slip stays at its verdict; a phone's keyboard waits for a tap
    $('dbform').onsubmit = (e) => {
      e.preventDefault();
      const c = checkName(box.value); if (!c.ok) { msg(c.why); return; }
      const entry = { name: c.name, score: Math.round(s.quarter_s * 1000) / 1000, kmh: Math.round(s.quarter_kmh * 10) / 10, at: new Date().toISOString() };
      $('dbform').hidden = true; msg('Saving…');
      SCORES.submit(id, entry).then((after) => {
        if (!live()) return; keepName(c.name); show(after, entry); msg('Saved. You are on the board.');
        const first = ranked(after, house, true)[0];
        if (prize && first && !first.house && first.name === entry.name && first.score === entry.score) coffee(r, id, entry, msg);   // UC-46.2 first place
      }, (err) => { if (!live()) return; $('dbform').hidden = false; msg((err instanceof TypeError ? 'The board cannot be reached right now' : err.message) + '. Not saved: try again.'); });
    };
  }, (e) => { if (live()) msg((e instanceof TypeError ? 'The board cannot be reached right now' : e.message) + '. Your run is not on it.'); });
}
// UC-46.2-3 first place: the visitor's email for the coffee, sent with the run's tape so the owner can run it again first
function coffee(r, id, entry, msg) {
  const tape = Replay.encode(r.tape);
  if (tape.length > Replay.TAPE.maxChars) { msg('First place! But this run\'s replay is too long to send (' + tape.length + ' characters), so it cannot be checked for the coffee.'); return; }
  const f = $('dbcoffee'), box = $('dbemail');
  f.hidden = false; msg('First place on this car. Claim your coffee:'); box.focus();
  f.onsubmit = (e) => {
    e.preventDefault();
    const c = checkEmail(box.value); if (!c.ok) { msg(c.why); return; }
    f.hidden = true; msg('Sending your claim…');
    SCORES.claim(id, { name: entry.name, score: entry.score, kmh: entry.kmh, email: c.email, tape }).then(
      () => { if (race === r) msg('Claimed! Your run\'s replay is checked, then ' + c.email + ' hears about the coffee.'); },
      (err) => { if (race !== r) return; f.hidden = false; msg(err.message + '. Not claimed: try again.'); });
  };
}
// ---------------------------------------------------------------- the ghost picker (UC-9.3)
const GHOST_KEY = 'hoc.ghostpick';
function fillGhostPicker() {
  const sel = $('ghostpick'), keep = (() => { try { return localStorage.getItem(GHOST_KEY); } catch (e) { return null; } })() || 'mine';
  sel.innerHTML = '<option value="mine">Ghost: your best lap</option>' + GHOSTS.ghosts.map((g) =>
    '<option value="' + esc(g.file) + '">Ghost: ' + esc(g.label) + ' (sim, ' + esc(Rules.formatTime(g.lap, RULES)) + ')</option>').join('') + '<option value="none">No ghost</option>';
  const want = pendingGhost || keep; pendingGhost = null;
  sel.value = [...sel.options].some((o) => o.value === want) ? want : 'mine';
}
async function ghostBody(name) {                         // the ghost looks like ITS car when the page has that car's model
  const e = SHOW.cars.find((c) => c.name === name);
  if (e) return (await buildCar(e)).group;
  const l = LISTINGS.cars.find((c) => c.key === name), m = modelOf(name);
  if (l && m) return saleModel(m);
  return race.car.group.clone(true);                    // no model of that car on the page: the driven car's shape, and the label says whose lap it is
}
async function applyGhostPick() {
  const r = race, pick = $('ghostpick').value;
  try { localStorage.setItem(GHOST_KEY, pick); } catch (e) { /* a per-viewer convenience */ }
  r.ghostPick = pick;
  if (r.ghostCar) trackView.scene.remove(r.ghostCar);
  r.ghostCar = null; r.ghost = null; r.ghostLabel = '';
  if (pick === 'none') { showGhostLine(r); return; }
  let body;
  if (pick === 'mine') { r.ghost = loadGhost(r.entry.name); r.ghostLabel = 'your best'; body = r.car.group.clone(true); }
  else {
    const g = GHOSTS.ghosts.find((x) => x.file === pick);
    r.ghost = await fetchJson('ghosts/' + g.file); r.ghostLabel = g.label; body = await ghostBody(g.car);
  }
  const mat = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(PAL.soft), transparent: true, opacity: 0.26, depthWrite: false });
  body.traverse((o) => { if (o.isMesh) { o.material = mat; o.castShadow = false; o.receiveShadow = false; } });
  const holder = new THREE.Group(); holder.add(body);
  holder.matrixAutoUpdate = false; holder.visible = false; trackView.scene.add(holder);
  r.ghostCar = holder;
  showGhostLine(r);
}
function showGhostLine(r) { $('t-ghost').textContent = r.ghost ? ' · Ghost ' + Rules.formatTime(r.ghost.lap, RULES) + (r.ghostPick !== 'mine' ? ' (' + r.ghostLabel + ')' : '') : ''; }
$('ghostpick').addEventListener('change', () => { applyGhostPick(); $('ghostpick').blur(); });

// a lap is done (Increment_Lap_Count ran): the banner, the chime, and the device record (hud.js)
function lapDone(r, lapS, bestBefore) {
  const isBest = !r.selfDrive && lapS < bestBefore;                  // UC-45.2: an AUTO lap is not called a best
  const rec = readRecord(r.entry.name), isRecord = !r.selfDrive && (rec === null || lapS < rec);   // UC-45.2: a lap the car drove itself is never a record
  if (isRecord && writeRecord(r.entry.name, lapS)) $('t-rec').textContent = Rules.formatTime(lapS, RULES);
  if (isRecord) { const g = saveGhost(r.entry.name, r.rec, lapS); if (r.ghostPick === 'mine') { r.ghost = g; showGhostLine(r); } }
  r.rec = makeRecorder();                                // the next lap starts on the clock the rules just restarted
  const vs = r.ghost && r.ghostPick !== 'mine' ? (lapS <= r.ghost.lap ? 'You beat the ' : 'The ') + r.ghostLabel + (lapS <= r.ghost.lap ? ' by ' : ' was faster by ') + Math.abs(lapS - r.ghost.lap).toFixed(3) + ' s' : null;
  lapBanner($('lapb'), Rules.formatTime(lapS, RULES), bestBefore !== RULES.best_time_default.value ? lapS - bestBefore : null, isBest, [isRecord ? 'Record on this device' : null, r.selfDrive ? 'AUTO: not a record' : null, vs].filter(Boolean).join(' · ') || null);
  blip(audio, isBest ? 'best' : 'lap');
}

// ---------------------------------------------------------------- the loop
let mode = 'show', last = performance.now();
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  showCam.aspect = innerWidth / innerHeight; showCam.updateProjectionMatrix();
  if (race && race.camera) { race.camera.aspect = innerWidth / innerHeight; }   // a race being built has no camera yet (the loading screen may be up)
}
addEventListener('resize', resize); resize();
select(0);
// UC-11.1: a link to one car opens the lot on it; a car no longer listed opens 'For sale now' and says so (UC-11.1a). Also when
// the page is already open and only the link's #car= changes (a second QR scan in the same tab): select() itself rewrites the
// hash with replaceState, which fires no hashchange, so this follows only links from outside
function openCarLink(hash) {
  const m = /^#car=([\w-]+)(&drag)?$/.exec(hash);
  if (!m) return;
  if (m[2] && SIMS.has(m[1]) && modelOf(m[1])) { startDrag({ name: m[1], sim: true, drivable: true }).catch((e) => reportError(e)); return; }   // UC-23.1
  const k = show.slides.findIndex((x) => (x.def.kind === 'listing' && x.def.listing.key === m[1]) || (x.def.kind === 'unlisted' && x.def.unlisted.key === m[1]));
  if (k >= 0) select(k);
  else { select(show.slides.findIndex((x) => x.def.kind === 'sale')); $('card').insertAdjacentHTML('afterbegin', '<p class="gone">That car is no longer on this lot\'s list (read ' + esc(readDay) + ').</p>'); }
}
if (!ONLY.on) openCarLink(START_HASH);
window.addEventListener('hashchange', () => { if (mode === 'show') openCarLink(decodeURIComponent(location.hash)); });
// UC-11.5 kiosk (#kiosk): an unattended tour of the cars for sale, one every 9 s; a touch or key pauses it for 45 s
if (KIOSK) {
  const sale = show.slides.map((x, k) => (x.def.kind === 'listing' ? k : -1)).filter((k) => k >= 0);
  let hold = 0, at = 0;
  const poke = () => { hold = performance.now() + 45000; };
  addEventListener('pointerdown', poke); addEventListener('keydown', poke);
  select(sale[0]);
  setInterval(() => { if (mode === 'show' && performance.now() > hold) { at = (at + 1) % sale.length; select(sale[at]); } }, 9000);
  document.body.classList.add('kiosk');
}
if (!ONLY.on) {
await warmLot();                                         // UC-30: behind the loading screen
loadStage('open');                                       // UC-48: 100 % is the lot ready
lotIsOpen = true;
lotFocus.active = true;                                  // GFX 11-08: the warm-up drew every piece in every pass; from here the reflection follows the view
mark('lot warmed');
loadingDone().then(async () => {                         // behind the lot, warmed like a car for sale's model before it shows
  if (!signStands.length) return;
  const make = await standMaker(THREE), models = signStands.map(make), all = new THREE.Group();
  all.name = 'sign-stands'; all.add(...models);
  await warmModel(all);
  signStands.forEach((s, i) => {
    const m = models[i], c = m.material.color;
    s.tints.push([c, c.clone(), LIGHT.SIGN_DIM]);
    s.stand.add(m); s.plinth.visible = false;
  });
  window.HOC.signStands = models;
}).catch((e) => console.warn('lot: the sign stand model did not load, the plinths stay', e));
loadingDone().then(() => { mark('lot open'); modelQ.open = true; pumpModels(); if (BACKEND !== 'WebGPU') gpuNotice().catch((e) => reportError(e)); if (onLot) window.dispatchEvent(new CustomEvent('hoc:lot-open')); });   // the sales chat (sales_chat.js) greets once the lot is open (a race or the strip opened by a link: when the visitor reaches the lot)   // UC-20.3: closes now, or when a player says; UC-31 then the notice, once the lot is in view
}
// UC-7.2a: the page lowers its own resolution when frames run steadily slow AND fewer pixels make them quicker (perf.js
// ResolutionGovernor: a step that buys no time is undone), raises it again when they are quick, and says which it chose
const governor = new ResolutionGovernor([0.75, 0.85, 1, 1.25, 1.5, 2].filter((x) => x <= Math.min(devicePixelRatio, 2) + 1e-6));
window.HOC.resolution = governor;                         // the page check and devtools: governor.log says what it did and why
function setQuality() { renderer.setPixelRatio(governor.ratio); resize(); $('quality').textContent = 'Resolution ' + governor.ratio + 'x'; }
function adapt(dt) { if (governor.frame(dt)) setQuality(); }
setQuality();
renderer.setAnimationLoop(() => {
  const t = performance.now(), dt = Math.min(0.1, (t - last) / 1000); last = t;
  if (mode === 'show') { padShow(); tickShow(dt); } else if (mode === 'walk') tickWalk(dt); else if (mode === 'drag') tickDrag(dt); else tickRace(dt);
  while (perfFirst.length) mark('first frame drawn with', perfFirst.shift() + ' (' + Math.round(performance.now() - t) + ' ms frame)');
  if (photoReq) takePicture();
  adapt(dt);
});
mark('module body done');
// ?drag=only: straight onto the strip (after the loop starts: the strip's warm-up counts frames)
if (ONLY.story) document.head.insertAdjacentHTML('beforeend', '<style>#dslip button[data-dragto],#dslip #dboard,#dslip .dimp{display:none}</style>');
// ?drag=only: onto the strip (the garage above)
if (ONLY.on) {
  const explicit = new URLSearchParams(location.search).has('car');   // a link to one car (?car=): that car as a free test drive
  const key = pickCar(explicit || !GAR ? ONLY.car : GAR.current(), (k) => (SIMS.has(k) || CLEAN_CARS.includes(k)) && !!modelOf(k));   // 12-23: the strip's two cars are not in the ghosts' list (SIMS): the Hot Rod chosen in the garage came back as the Muscle on every reload, and ?car=tripo_hotrod too
  initTouch({ garage: () => GAR && GAR.open(), how: () => { if (race && race.kind === 'drag') showFtue(race, true); } });   // a phone: bigger controls and the settings sheet (dragrace/touch.js)
  gfxNotice(BACKEND, !navigator.gpu ? 'this browser has no WebGPU' : 'WebGPU would not start here');   // dragrace/LOAD_FAILURE_NOTE.md 2
  startDrag({ name: key, sim: true, drivable: true }, GAR && explicit ? { test: true, upg: Garage.emptyUpg() } : {});
}
