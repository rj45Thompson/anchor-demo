// weather.js - a rain day on the strip: falling rain, a wet road, a grey sky and soft columns of light where the clouds break.
// The rain is the shared core part (core/gfx/rain.js, its MIT source is credited there). The road, the sky and the light are written here from how the thing behaves,
// and every number below is our own choice for this strip.
//
//   buildRain(THREE, { quality, night }) -> { group, update(camera, dt), dispose() }          rain around the camera, with splashes on the road
//   wetRoad(THREE, material, { quality }) -> { wetness, undo() }                       a node material made wet, and back
//   overcast(THREE, skyMaterial) -> { amount, undo() }                                 the clear sky turned grey, and back
//   buildShafts(THREE, { light, places? }) -> { mesh, update(camera), places }         columns of light along the sun's direction, ONE draw call
// The three/webgpu namespace comes from the caller and its node functions from THREE.TSL, so the plain parts run in node
// (dragrace/weather.test.mjs).
import { makeRain } from '../core/gfx/rain.js';

export const RAIN = {
  high: { near: 2600, far: 3700, splash: 600 }, low: { near: 1300, far: 1850, splash: 300 },   // drops; low is half
  fall: 12, wind: [1.4, -0.9],  // m/s: a heavy shower with a little wind across the strip
  shutter: 0.05,                // s: a drop is drawn as long as the way it goes in this time
  share: 0.3,                   // how much of the car's speed leans the drops. All of it and the rain becomes a star field at 70 m/s
  cut: 200,                     // m/s: a camera faster than this has jumped, not driven
  light: [0xffffff, 1.5], night: [0xa9bce6, 1],   // what the drops catch, and how much of it: a grey sky, or the glow of the lamps and the city
  crown: 0.07,                  // m: a small splash; the rings do the rest
};
export const WET = {
  dark: 0.6, gloss: 0.34,       // wet asphalt: its colour times this, and the roughness of the film on it
  pool: { along: 0.045, across: 0.17, from: 0.12, to: 0.34, dark: 0.5, gloss: 0.04 },   // standing water: long down the strip (the ruts hold it), noise per m and the band where it begins
};
export const RING = {
  cell: 0.5, every: 1.2,        // m, s: one drop lands in each square of this size this often
  speed: 0.34, life: 0.55,      // m/s, s: a small ring runs outwards and is gone
  wave: 0.05, band: 0.028,      // m: from crest to crest, and how wide the running ring is
  slope: 0.2, rough: 0.12,      // how steep its flanks are, and how much it dulls the film
  seen: [10, 28],               // m from the eye: further off rings would only flicker
};
export const OVERCAST = { grey: [0.8, 0.84, 0.9], dim: 0.8, amount: 0.8 };
export const SHAFTS = {
  count: 22, from: -10, to: 560,   // m along the strip
  side: [15, 42],               // m from the middle: outside the 24 m of road, so no column stands in the driver's view of it
  width: [5, 11], length: [46, 70],   // m, to where the light has faded out
  colour: [1, 0.96, 0.86], strength: 0.42,
  air: 30, haze: 170,           // m: the glow needs this much air in front of it to build up, and the haze takes it again over this
  foot: 0.14, head: 0.45,       // share of the length over which it fades in from the ground and out into the cloud
};

const level = (name) => { if (name !== undefined && name !== 'high' && name !== 'low') throw new Error('weather.js: no quality "' + name + '" (high, low)'); return name ?? 'high'; };
const kit = (THREE) => ({ THREE, TSL: THREE.TSL });
const once = (what, back) => { let done = false; return () => { if (done) throw new Error('weather.js ' + what + ': undo() called twice'); done = true; back(); }; };

// ---------------------------------------------------------------- plain numbers
/** how high a ring stands at d metres from its drop, t seconds after it: -1 .. 1. A short wave under a bell that runs outwards and dies */
export function ringHeight(d, t) {
  if (t < 0 || t >= RING.life) return 0;
  const x = d - RING.speed * t, left = 1 - t / RING.life;
  return Math.cos(x * 2 * Math.PI / RING.wave) * Math.exp(-((x / RING.band) ** 2)) * left * left;
}
/** how bright a column looks at u (-1 .. 1 across it): a round column of soft density, looked through from the side, is a bell */
export const columnGlow = (u) => Math.max(0, Math.exp(-3.5 * u * u) - Math.exp(-3.5)) / (1 - Math.exp(-3.5));
/** where the columns stand: one per equal piece of the strip, left and right in turn, spread by the golden ratio (even, never in rows) */
export function shaftPlaces(o = {}) {
  const S = { ...SHAFTS, ...o }, spread = (i, k) => (i * k + 0.37) % 1, mix = ([a, b], t) => a + (b - a) * t, step = (S.to - S.from) / S.count;
  return Array.from({ length: S.count }, (_, i) => ({
    x: S.from + (i + 0.2 + 0.6 * spread(i, 0.7548777)) * step, z: (i % 2 ? 1 : -1) * mix(S.side, spread(i, 0.618034)),
    width: mix(S.width, spread(i, 0.5698403)), length: mix(S.length, spread(i, 0.8191725)) }));
}

// ---------------------------------------------------------------- rain
export function buildRain(THREE, o = {}) {
  const n = RAIN[level(o.quality)], light = o.night ? RAIN.night : RAIN.light;
  const rain = makeRain(kit(THREE), { ...n, wind: RAIN.wind, fall: RAIN.fall, sky: new THREE.Color(light[0]).multiplyScalar(light[1]), crown: RAIN.crown, lens: true, shutter: RAIN.shutter, share: RAIN.share, cut: RAIN.cut });
  return { group: rain.group, counts: n, update: (camera, dt) => rain.update(dt, camera), dispose: rain.dispose };
}

// ---------------------------------------------------------------- a wet road
// Wraps what the material has (its nodes, or its plain colour, map and roughness). Water fills the pores of asphalt: darker and
// glossier; where it stands it is darker again and nearly a mirror of the scene's environment map. Drops send rings through it.
export function wetRoad(THREE, mat, o = {}) {
  const T = THREE.TSL, fine = level(o.quality) === 'high';
  if (!mat || !mat.isNodeMaterial) throw new Error('weather.js wetRoad: a node material is required');
  if (!('roughness' in mat)) throw new Error('weather.js wetRoad: ' + (mat.name || mat.type) + ' has no roughness to wet');
  const was = { colorNode: mat.colorNode, roughnessNode: mat.roughnessNode, normalNode: mat.normalNode };
  const wet = o.wetness ?? T.uniform(1), P = T.positionWorld, W = WET.pool;

  const ground = T.vec3(P.x.mul(W.along), P.z.mul(W.across), 0);
  let lie = T.mx_noise_float(ground);
  if (fine) lie = lie.mul(0.75).add(T.mx_noise_float(ground.mul(4.3).add(7.1)).mul(0.35));   // a ragged edge
  const pool = T.smoothstep(W.from, W.to, lie).mul(wet);

  const base = T.vec4(was.colorNode ?? T.materialColor);
  mat.colorNode = T.vec4(base.rgb.mul(T.mix(1, WET.dark, wet)).mul(T.mix(1, W.dark, pool)), base.a);
  const gloss = T.mix(T.mix(was.roughnessNode ?? T.materialRoughness, WET.gloss, wet), W.gloss, pool);

  // the ring: ringHeight() above, its slope taken by hand (the bell's part is small beside the wave's)
  const at = P.xz.div(RING.cell), id = T.floor(at);
  const chance = (a, b) => T.fract(T.sin(id.x.mul(a).add(id.y.mul(b))).mul(9241.37));
  const turn = T.time.div(RING.every).add(chance(17.13, 41.71)), age = T.fract(turn).mul(RING.every);
  const drop = T.vec2(chance(63.7, 27.9), chance(35.3, 71.2)).mul(0.3).add(0.35);           // near the middle of its square, so the ring is all but gone at the edge
  const way = T.fract(at).sub(drop).mul(RING.cell), d = T.max(T.length(way), 1e-4), x = d.sub(age.mul(RING.speed));
  const left = T.max(T.oneMinus(age.div(RING.life)), 0), near = T.oneMinus(T.smoothstep(RING.seen[0], RING.seen[1], T.length(T.cameraPosition.sub(P))));
  const bell = T.exp(x.mul(x).div(-(RING.band ** 2))).mul(left.mul(left)).mul(near).mul(wet);
  const steep = T.sin(x.mul(2 * Math.PI / RING.wave)).mul(bell).mul(RING.slope);             // minus the slope: the way the normal leans
  const lean = T.vec3(way.x.div(d).mul(steep), 0, way.y.div(d).mul(steep));
  const flat = was.normalNode ?? ((mat.normalMap || mat.bumpMap) ? T.materialNormal : T.normalView);
  mat.normalNode = T.normalize(flat.add(T.cameraViewMatrix.mul(T.vec4(lean, 0)).xyz));
  mat.roughnessNode = T.clamp(gloss.add(bell.mul(RING.rough)), 0.02, 1);
  mat.needsUpdate = true;
  return { wetness: wet, undo: once('wetRoad ' + (mat.name || mat.type), () => { Object.assign(mat, was); mat.needsUpdate = true; }) };
}

// ---------------------------------------------------------------- a grey sky
// Takes the sky mesh's node material (fx.js physicalSky). Only what the camera sees changes; the paint and the road reflect the
// environment map, which app.js builds again from this sky.
export function overcast(THREE, skyMaterial, o = {}) {
  const T = THREE.TSL;
  if (!skyMaterial || !skyMaterial.fragmentNode) throw new Error('weather.js overcast: the sky material has no fragmentNode');
  const was = skyMaterial.fragmentNode, amount = o.amount ?? T.uniform(OVERCAST.amount), c = T.vec4(was);
  const grey = T.vec3(...OVERCAST.grey).mul(T.luminance(c.rgb));
  skyMaterial.fragmentNode = T.vec4(T.mix(c.rgb, grey, amount).mul(T.mix(1, OVERCAST.dim, amount)), c.a);
  skyMaterial.needsUpdate = true;
  return { amount, undo: once('overcast', () => { skyMaterial.fragmentNode = was; skyMaterial.needsUpdate = true; }) };
}

// ---------------------------------------------------------------- columns of light
// The sun through gaps in the clouds: each gap throws a round column of lit, wet air down along the sun's direction. Seen from the
// side its glow is a bell (columnGlow) and grows with the way the eye looks through it, 1 / sin of the angle between look and
// column. So a flat strip, turned about the column's axis to face the eye, is enough. It fades out above the ground, so it needs
// no look at the depth picture.
export function buildShafts(THREE, o = {}) {
  const T = THREE.TSL, S = SHAFTS, light = o.light, places = o.places ?? shaftPlaces();
  if (!light || !light.isDirectionalLight) throw new Error('weather.js buildShafts: the scene\'s DirectionalLight is required (the columns\' direction)');
  if (!places.length) throw new Error('weather.js buildShafts: no places for a column');
  const quad = new THREE.PlaneGeometry(2, 1).translate(0, 0.5, 0), geo = new THREE.InstancedBufferGeometry();   // x -1 .. 1 across, y 0 .. 1 up the column
  geo.index = quad.index; geo.setAttribute('position', quad.attributes.position); geo.setAttribute('normal', quad.attributes.normal); geo.instanceCount = places.length;
  geo.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(places.flatMap((p) => [p.x, p.z, p.width / 2, p.length])), 4));

  const toSun = T.uniform(new THREE.Vector3(0, 1, 0)), eye = T.uniform(new THREE.Vector3()), q = T.positionGeometry, p = T.attribute('place', 'vec4');
  const foot = T.modelWorldMatrix.mul(T.vec4(p.x, 0, p.y, 1)).xyz, axisPoint = foot.add(toSun.mul(q.y.mul(p.w)));
  const look = axisPoint.sub(eye), across = T.cross(toSun, look), sideways = T.length(across);
  const world = axisPoint.add(across.div(T.max(sideways, 1e-3)).mul(q.x.mul(p.z)));
  const far = T.length(look), sine = sideways.div(T.max(far, 1e-3));                         // of the angle between look and column
  const through = T.min(sine.reciprocal(), 2).mul(T.smoothstep(0.08, 0.3, sine));            // a longer way through it; looking up along it there is no side to see
  const build = T.oneMinus(T.exp(far.div(-S.air))).mul(T.exp(far.div(-S.haze)));
  const breath = T.sin(T.time.mul(0.35).add(p.x)).mul(0.2).add(0.8);                         // the clouds move
  const strong = T.varying(through.mul(build).mul(breath), 'v_column'), v = T.varying(q.xy, 'v_columnAt');

  const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending });
  mat.forceSinglePass = true; mat.name = 'weather-shafts';
  mat.positionNode = T.modelWorldMatrixInverse.mul(T.vec4(world, 1)).xyz;
  const rim = Math.exp(-3.5), bell = T.max(T.exp(v.x.mul(v.x).mul(-3.5)).sub(rim), 0).div(1 - rim);
  mat.colorNode = T.vec3(...S.colour);
  mat.opacityNode = bell.mul(T.smoothstep(0, S.foot, v.y)).mul(T.oneMinus(T.smoothstep(1 - S.head, 1, v.y))).mul(strong).mul(S.strength);

  const mesh = new THREE.Mesh(geo, mat), a = new THREE.Vector3(), b = new THREE.Vector3();
  mesh.frustumCulled = false; mesh.renderOrder = 19; mesh.name = 'weather-shafts';
  return { mesh, places, update(camera) { light.getWorldPosition(a); light.target.getWorldPosition(b); toSun.value.copy(a).sub(b).normalize(); camera.getWorldPosition(eye.value); } };
}
