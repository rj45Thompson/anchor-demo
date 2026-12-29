// The night raid's world, driven by the run's clock (js/journey.js): stars over a moonlit overcast, down through the cloud in a storm,
// out underneath over a dark city with searchlights, fires where the bombs land.
// The sky is a photograph (art/sky-night.jpg, graded from two Poly Haven pure skies, CC0) and so is the city (art/city.jpg, NASA ISS035-E-017335);
// the cloud and the sea are TSL shaders over three small pictures made by art/clouds.py: how high the cloud is, how the moon lights it, how high the swell is.
import * as THREE from 'three';
import {Fn, log2, If, Loop, Break, dFdx, dFdy, atan, texture, equirectUV, vec2, vec3, vec4, float, uniform, positionLocal, positionWorld, cameraPosition, normalize, mix, smoothstep, pow, min, max, dot, mx_noise_float, mx_fractal_noise_float, length, abs, exp, sin, floor, fract, uv, normalWorld} from 'three/tsl';
import {journey, THICK} from './journey.js';

// the moon, port bow, sixteen degrees up
export const MOON = new THREE.Vector3(-0.756, 0.282, -0.591).normalize();

// Nothing here may hold the game up for ever. A picture that is late or lost, or a shader the browser never finishes (three r175 has no answer to a build that fails: it waits for good), is
// waited for until PICS or BUILT after this line and no longer, so that START is there within twelve seconds: then the plain old sky, which needs no pictures, takes over. Back on the title the new one returns if it has come after all.
// The clock only runs while the page is free to answer: a slow processor busy with its own work is not a sky that does not come.
const PICS = 5500, BUILT = 4000, nap = (ms) => new Promise((r) => setTimeout(r, ms));
let clock = 0; { let last = performance.now(); setInterval(() => { const now = performance.now(); clock += Math.min(now - last, 150); last = now; }, 100); }
const until = async (t) => { while (clock < t) await nap(100); };
performance.mark('dday sky and city asked for');   // tests/loadsteps.py reads these marks
let missing = 4;
const waits = [], load = (name) => { let t; waits.push(new Promise((done) => { t = new THREE.TextureLoader().load(new URL('../art/' + name, import.meta.url).href, () => { missing--; done(); }, undefined, () => { console.warn('D-Day: no picture ' + name); done(); }); })); t.colorSpace = THREE.SRGBColorSpace; return t; };
const [skyTex, deckTex, lightTex, seaTex] = ['sky-night.jpg', 'cloud-deck.webp', 'cloud-light.webp', 'sea.webp'].map(load);
for (const t of [deckTex, lightTex, seaTex]) { t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false; t.anisotropy = 4; }   // not flipped: down the picture is +z, as the moonlight in it was made
await Promise.race([Promise.all(waits), until(PICS)]);
skyTex.wrapS = THREE.RepeatWrapping; skyTex.generateMipmaps = false; skyTex.minFilter = THREE.LinearFilter;
// The city is the biggest file of the game (1.9 MB) and lies under the overcast until 176 s into the raid (js/journey.js): START does not wait for it. Black until it is in.
const cityTex = new THREE.Texture(); cityTex.colorSpace = THREE.SRGBColorSpace; cityTex.anisotropy = 8;
export async function loadCity() {
  const img = await new THREE.ImageLoader().loadAsync(new URL('../art/city.jpg', import.meta.url).href);
  await img.decode?.().catch(() => {});   // unpacked off the game's own thread
  return (renderer) => { cityTex.image = img; cityTex.needsUpdate = true; renderer.initTexture(cityTex); };
}

// Moonlight, so that an aeroplane is a dark shape against something and not black on black: a pale haze along the horizon, brighter under the moon, lit cloud below, and the city's glow
// once we are under the overcast. ?darksky is the old sky, for before/after pictures. Linear values; tracers, fires and the moon stay far above them.
const DARK = new URLSearchParams(location.search).has('darksky'), lit3 = (dark, light) => vec3(...(DARK ? dark : light));
const moonHaze = Fn(([d]) => {   // the haze's light in direction d
  const m = max(d.x.mul(MOON.x).add(d.z.mul(MOON.z)).div(Math.hypot(MOON.x, MOON.z)), 0);
  return vec3(0.085, 0.112, 0.17).mul(m.mul(m).mul(0.75).add(0.72));
});

const PHONE = !!globalThis.matchMedia?.('(pointer:coarse)').matches;
const SPEED = 95, CITY_W = 30000, CITY_H = CITY_W * 2 / 3;
const hash = (v) => fract(sin(dot(v, vec2(127.1, 311.7))).mul(43758.5453));

// the sky's own shaders, watched while the browser builds them
const own = new Set(), asked = new Map(); let end = 0;
function watch(renderer) {
  const B = renderer.backend, make = B.createRenderPipeline; if (!B.isWebGPUBackend) return;
  B.createRenderPipeline = function (o, promises) {
    const mine = own.has(o.material), n = promises?.length; make.call(this, o, promises); if (!mine) return;
    if (!asked.has(o.material)) asked.set(o.material, {data: this.get(o.pipeline), at: clock});
    end ||= Math.max(BUILT, clock + 3000);
    if (promises) for (let i = n; i < promises.length; i++) promises[i] = Promise.race([promises[i], until(end > clock ? end : clock + 3000)]);   // whoever waits for it goes on after that
  };
}
const unbuilt = (m) => { const a = asked.get(m); return !!a && !a.data.pipeline; };

export function makeWorld(scene) {
  const uT = uniform(0), sun = uniform(MOON);
  // everything that changes along the run
  const uMurk = uniform(0), uUnder = uniform(0), uCity = uniform(0), uFlash = uniform(0), uFlak = uniform(0);
  const uRun = uniform(0), uGaps = uniform(0), uDrop = uniform(-1), uWhite = uniform(0);   // uWhite: moonlit cloud round us, bright, on the way down to a ship in trouble (js/guard.js)

  // the photograph's moon sits at 0.606 rad round; turn it to where ours is
  const turn = 0.606 - Math.atan2(MOON.z, MOON.x), ct = Math.cos(turn), st = Math.sin(turn);
  const skyCol = Fn(([d]) => {
    const r = vec3(d.x.mul(ct).sub(d.z.mul(st)), d.y, d.x.mul(st).add(d.z.mul(ct)));
    const c = texture(skyTex, equirectUV(r)).rgb;
    const s = max(dot(d, sun), 0);
    const disc = c.add(vec3(0.8, 0.86, 1.0).mul(smoothstep(0.99992, 0.99996, s).mul(1.6)));
    if (DARK) return disc;
    return mix(vec3(0), disc, smoothstep(-0.01, 0.07, d.y)).add(air(d));
  });
  const CITY_AIR = [0.115, 0.069, 0.032];
  // the light of the air itself in direction d, and what everything far away fades into: sky, cloud, sea and city meet at the horizon because they all end in this
  const air = Fn(([d]) => {
    const s = max(dot(d, sun), 0), up = max(d.y, 0);
    const above = mix(moonHaze(d), vec3(0.03, 0.04, 0.064), uCity.mul(0.72)).mul(exp(up.mul(-3.4))).add(vec3(0.02, 0.028, 0.05)).add(vec3(0.16, 0.2, 0.3).mul(pow(s, 14)))
      .add(vec3(0.034, 0.025, 0.012).mul(uCity.mul(exp(up.mul(-9)))));
    const below = vec3(0.012, 0.013, 0.02).add(vec3(...CITY_AIR).mul(exp(up.mul(-4)))).add(vec3(0.3, 0.33, 0.45).mul(uFlash.mul(0.12)));
    return mix(above, below, uUnder);
  });
  const reach = (far, k) => max(float(1).sub(exp(far.mul(k).negate())), float(1).sub(smoothstep(1 / 62000, 1 / 16000, float(1).div(max(far, 1)))));   // how much of the air is in front of it: all of it before the edge of the plate is reached
  const murkCol = lit3([0.016, 0.02, 0.032], [0.04, 0.05, 0.075]).add(vec3(0.5, 0.56, 0.75).mul(uFlash.mul(0.55))).add(vec3(0.5, 0.2, 0.05).mul(uFlak.mul(0.12))).add(vec3(0.5, 0.57, 0.7).mul(uWhite));

  const skyMat = new THREE.MeshBasicNodeMaterial({side: THREE.BackSide, depthWrite: false, fog: false});
  {
    const d = normalize(positionLocal);
    const open = skyCol(d);
    const dark = lit3([0.004, 0.005, 0.009], [0.012, 0.013, 0.02]).add(lit3([0.05, 0.03, 0.012], [0.17, 0.1, 0.045]).mul(exp(abs(d.y).mul(DARK ? -7 : -4)))).add(vec3(0.3, 0.33, 0.45).mul(uFlash.mul(0.25)));
    skyMat.colorNode = mix(mix(open, DARK ? dark : air(d), uUnder), murkCol, uMurk);
  }
  const sky = new THREE.Mesh(new THREE.SphereGeometry(70000, 48, 32), skyMat);
  sky.renderOrder = -10;
  scene.add(sky);

  // the formation flies to -z, so everything below drifts to +z
  const drift = (p, speed, scale) => vec2(p.x, p.z.sub(uT.mul(speed))).mul(scale);

  // The overcast by moonlight. From above it has depth: the line of sight is followed down into the heaped-up tops until it meets one, so near heaps stand in front of far ones, and the light
  // on them (moonlit side, blue shadow, dark gaps) was worked out beforehand in cloud-light.webp. From underneath it is a broken ceiling, thin edges bright with the moon behind them.
  const TILE = 6000;
  const deck = (tile, lo, hi, speed, seed, deep, low) => {
    const m = new THREE.MeshBasicNodeMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false}), STEPS = PHONE ? 6 : 10;
    const hit = Fn(() => {   // rgb and how thick
      const ray = positionWorld.sub(cameraPosition), view = normalize(ray).toVar(), far = length(positionWorld.xz).toVar();
      const at = drift(positionWorld, speed, 1 / tile).add(seed).toVar(), gx = dFdx(at).toVar(), gy = dFdy(at).toVar();
      const wide = texture(deckTex, at.mul(0.173).add(0.31)).r.sub(0.55).mul(0.85).toVar();   // open and closed weather, many kilometres across
      // the heights are read a little out of focus, more so far away, and heaps lie flatter in the distance: sharp, their steep sides broke up into slats and their far edges crawled
      const a1 = length(gx), a2 = length(gy), sharp = log2(max(max(min(a1, a2), max(a1, a2).div(4)).mul(768), 0.001)), soft = view.y.lessThan(0).select(max(sharp.add(1), 3), sharp).toVar();
      const q = at.toVar(), h = texture(deckTex, at).level(soft).r.toVar();
      If(view.y.lessThan(0), () => {
        const slide = view.xz.div(max(view.y.negate(), 0.38)).mul(exp(far.mul(-0.0001)).mul(deep / tile)).toVar(), top = float(1).toVar(), over = float(1).sub(h).toVar();
        Loop(STEPS, () => {
          const next = top.sub(1 / STEPS).toVar(), p = at.add(slide.mul(float(1).sub(next))), k = texture(deckTex, p).level(soft).r.toVar(), gap = next.sub(k).toVar();
          If(gap.lessThanEqual(0), () => {
            const a = top.toVar(), b = next.toVar();   // between these two heights: halved three times, then a straight line, or steep sides show as slats
            for (let i = 0; i < 3; i++) { const mid = a.add(b).mul(0.5).toVar(), g = mid.sub(texture(deckTex, at.add(slide.mul(float(1).sub(mid)))).level(soft).r).toVar(); If(g.lessThanEqual(0), () => { b.assign(mid); gap.assign(g); }).Else(() => { a.assign(mid); over.assign(g); }); }
            h.assign(mix(a, b, over.div(max(over.sub(gap), 0.0001)))); q.assign(at.add(slide.mul(float(1).sub(h)))); Break(); });
          top.assign(next); over.assign(gap); q.assign(p); h.assign(k);
        });
      });
      const near = exp(far.mul(-0.00035)).toVar();
      const fine = texture(lightTex, q.mul(5.3)).grad(gx.mul(5.3), gy.mul(5.3)).r.sub(0.5).toVar();
      const L = texture(lightTex, q).grad(gx.mul(1.4), gy.mul(1.4)).r.add(fine.mul(near.mul(0.42))).toVar();
      const moonward = pow(max(dot(view, sun), 0), 6).toVar(), body = h.add(wide).add(fine.mul(near.mul(0.12))).toVar();
      const above = view.y.lessThan(0), thick = smoothstep(above.select(lo, lo - 0.02), above.select(hi, hi + 0.2), body.sub(above.select(uGaps, uGaps.mul(0.6)))).toVar();
      const tops = mix(vec3(0.026, 0.036, 0.066), vec3(0.34, 0.415, 0.58), pow(max(L, 0), 1.5)).mul(h.mul(0.5).add(0.62)).add(vec3(0.3, 0.37, 0.56).mul(moonward.mul(L.mul(0.5).add(0.1))));
      const under = mix(vec3(0.3, 0.365, 0.51), vec3(0.075, 0.095, 0.15), smoothstep(lo + 0.05, hi + 0.4, body)).add(vec3(0.5, 0.6, 0.86).mul(moonward.mul(float(1).sub(thick.mul(0.75)))));
      let c = above.select(tops, under);
      if (DARK) c = c.mul(0.5);
      c = c.add(vec3(0.55, 0.62, 0.9).mul(uFlash.mul(h.mul(h)).mul(2.2)));   // lightning inside the layer lights it from within, in patches
      const haze = reach(far, above.select(0.000055, 0.00012));
      return vec4(mix(c, air(view), haze), max(thick, haze.mul(low)).mul(float(1).sub(smoothstep(42000, 58000, far))).mul(float(1).sub(uUnder)).mul(float(1).sub(uMurk)));
    })().toVar();
    m.colorNode = hit.rgb; m.opacityNode = hit.a;
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(60000, 64), m);
    mesh.rotation.x = -Math.PI / 2;
    scene.add(mesh);
    return mesh;
  };

  // the same overcast from underneath: black, stained amber by the city, lit up by lightning and flak
  const ceilMat = new THREE.MeshBasicNodeMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false});
  {
    const at = drift(positionWorld, SPEED, 1 / 7000);
    const n = float(1).sub(texture(deckTex, at).r).mul(0.6).add(texture(deckTex, at.mul(0.31)).r.mul(0.5)).add(texture(lightTex, at.mul(3.1)).r.mul(0.16)).sub(0.1);
    const far = length(positionWorld.xz);
    let c = mix(lit3([0.004, 0.005, 0.009], [0.012, 0.013, 0.02]), lit3([0.06, 0.04, 0.022], [0.15, 0.095, 0.05]), pow(max(n, 0), 1.6).mul(uCity));
    c = c.add(vec3(0.6, 0.66, 0.95).mul(uFlash.mul(pow(max(n, 0), 2.5)).mul(2.4)));
    c = c.add(vec3(0.6, 0.25, 0.06).mul(uFlak.mul(n).mul(0.16)));
    const haze = reach(far, 0.00007);
    ceilMat.colorNode = mix(c, air(normalize(positionWorld.sub(cameraPosition))), haze);
    ceilMat.opacityNode = max(smoothstep(0.1, 0.45, n), haze).mul(float(1).sub(smoothstep(42000, 58000, far))).mul(uUnder);
  }
  const ceiling = new THREE.Mesh(new THREE.CircleGeometry(60000, 64), ceilMat);
  ceiling.rotation.x = -Math.PI / 2;
  scene.add(ceiling);

  // sea first, then the city
  const groundMat = new THREE.MeshBasicNodeMaterial({fog: false}); let cityCol;
  {
    // the sea: how the swell leans decides where the moon is seen in it. Wide and broken under the moon, a dull shine of the sky elsewhere, more of it towards the horizon
    const seaCol = Fn(([view]) => {
      const p = drift(positionWorld, SPEED, 1).toVar(), lean = vec2(0).toVar();
      for (const [size, tall, vx, vz] of [[5200, 0.9, 11, 5], [1500, 0.75, -6, 9]]) {
        const a = p.add(vec2(uT.mul(vx), uT.mul(vz))).div(size).toVar(), e = 1.5 / 512, h = texture(seaTex, a).r;
        lean.addAssign(vec2(texture(seaTex, a.add(vec2(e, 0))).r.sub(h), texture(seaTex, a.add(vec2(0, e))).r.sub(h)).mul(tall));
      }
      const half = normalize(sun.sub(view)), off = half.xz.div(max(half.y, 0.05)).add(lean.mul(2.6)), rough = 0.022;
      const glint = exp(dot(off, off).mul(-0.5 / rough));
      const flat = max(view.y.negate().add(dot(lean, view.xz).mul(1.6)), 0), shine = pow(float(1).sub(flat).clamp(0, 1), 5).mul(0.9).add(0.03);
      return mix(vec3(0.004, 0.0075, 0.016), air(vec3(view.x, abs(view.y), view.z)), shine).add(vec3(0.62, 0.72, 0.95).mul(glint.mul(0.85).mul(float(1).sub(uUnder))));
    });
    cityCol = Fn(() => {
    // the city's own frame: its middle is under the aiming point when the clock reaches the drop
    const q = vec2(positionWorld.x, positionWorld.z.sub(500).sub(uRun.sub(360).mul(SPEED)));
    const cuv = vec2(q.x.div(CITY_W).add(0.5), float(0.5).sub(q.y.div(CITY_H)));
    const edge = smoothstep(0, 0.07, cuv.x).mul(smoothstep(0, 0.07, float(1).sub(cuv.x))).mul(smoothstep(0, 0.09, cuv.y)).mul(smoothstep(0, 0.09, float(1).sub(cuv.y)));
    const ph = texture(cityTex, cuv).rgb.mul(edge);
    const lum = dot(ph, vec3(0.35, 0.5, 0.15));
    const dist = length(positionWorld.sub(cameraPosition));
    const near = exp(dist.mul(-0.00026));
    let c = vec3(0.004, 0.0045, 0.007).add(pow(ph, vec3(1.35)).mul(mix(0.78, 0.3, near)));
    // single street lamps, where the photograph says there is light: what keeps it sharp from a low ball turret
    const cell = q.div(34), id = floor(cell);
    const spot = vec2(hash(id), hash(id.add(17.3))).mul(0.6).add(0.2);
    const lamp = smoothstep(0.17, 0.03, length(fract(cell).sub(spot))).mul(smoothstep(0.35, 0.6, hash(id.add(5.7))));
    c = c.add(mix(vec3(1.0, 0.55, 0.16), vec3(1.0, 0.88, 0.62), hash(id.add(9.1))).mul(lamp.mul(lum).mul(near).mul(9)));
    // the guns on the ground: muzzle flashes winking across the city
    const gcell = q.div(700), gid = floor(gcell);
    const beat = floor(uT.mul(2.2).add(hash(gid).mul(10)));
    const on = smoothstep(0.93, 0.95, hash(gid.add(beat.mul(0.37)))).mul(exp(fract(uT.mul(2.2).add(hash(gid).mul(10))).mul(-5)));
    const gd = length(fract(gcell).sub(vec2(hash(gid.add(2.2)), hash(gid.add(3.3))).mul(0.6).add(0.2)));
    c = c.add(vec3(1.0, 0.72, 0.35).mul(on.mul(exp(gd.mul(-14))).mul(7).mul(edge)));
    // where the load lands: each cell flashes white when its bomb arrives, then burns
    const fc = q.add(vec2(0, 0)).div(150), fid = floor(fc);
    const home = length(vec2(q.x.div(750), q.y.div(1250)));
    const due = hash(fid.add(31.7)).mul(3.6).add(6.9).add(home.mul(0.7));
    const age = uDrop.sub(due);
    const hit = smoothstep(1.15, 0.55, home).mul(smoothstep(0.42, 0.5, hash(fid.add(7.7)))).mul(smoothstep(0, 0.04, age));
    const fd = length(fract(fc).sub(vec2(hash(fid.add(11.1)), hash(fid.add(12.2))).mul(0.5).add(0.25)));
    const flick = mx_noise_float(vec3(q.mul(0.02), uT.mul(2.4))).mul(0.5).add(0.8);
    const burst = exp(max(age, 0).mul(-4.5)).mul(exp(fd.mul(-6.5))).mul(smoothstep(0.5, 0.2, fd)).mul(14);
    const burn = exp(fd.mul(-8)).mul(smoothstep(0.5, 0.22, fd)).mul(flick).mul(4.5);
    c = c.add(mix(vec3(1.0, 0.36, 0.06), vec3(1.0, 0.85, 0.6), exp(max(age, 0).mul(-5))).mul(hit.mul(burst.add(burn))));
    c = c.add(vec3(0.5, 0.13, 0.02).mul(smoothstep(8, 11, uDrop).mul(exp(home.mul(-1.6)))));
    return c.add(vec3(0.25, 0.27, 0.36).mul(uFlash.mul(0.06)));
    });
    groundMat.colorNode = Fn(() => {   // only what is to be seen is worked out: the sea, or the city, or both while the one gives way to the other
      const view = normalize(positionWorld.sub(cameraPosition)).toVar(), c = vec3(0).toVar();
      If(uCity.lessThan(1), () => { c.assign(seaCol(view)); });
      If(uCity.greaterThan(0), () => { c.assign(mix(c, cityCol(), uCity)); });
      const fires = vec3(0.075, 0.031, 0.008).mul(uCity.mul(float(1).sub(uUnder)).mul(smoothstep(0.015, 0.3, view.y.negate())));   // the burning city lights the haze above it, low down
      return mix(mix(c, air(view).add(fires), reach(length(positionWorld.xz), 0.000036)), vec3(0.54, 0.62, 0.775), uWhite);
    })();
  }
  const ground = new THREE.Mesh(new THREE.CircleGeometry(65000, 96), groundMat);
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const deckLow = deck(TILE * 1.35, 0.43, 0.58, SPEED, 0.37, 600, 0.8), deckTop = deck(TILE * 0.8, 0.42, 0.6, SPEED, 0.12, 420, 0.96);

  // the plain sky the game had before, for when the pictures or the shaders above do not come: made only then
  const plain = () => {
    const basic = (o) => new THREE.MeshBasicNodeMaterial({fog: false, ...o}), flat = {transparent: true, depthWrite: false, side: THREE.DoubleSide}, far = length(positionWorld.xz), view = normalize(positionWorld.sub(cameraPosition)), rim = float(1).sub(smoothstep(42000, 58000, far));
    const noise = (at, seed, n) => mx_fractal_noise_float(vec3(at, seed), n, 2.1, 0.52, 1).mul(0.5).add(0.5), mist = (k) => float(1).sub(exp(far.mul(-k)));
    const cloud = (scale, lo, hi, seed) => {
      const m = basic(flat), at = drift(positionWorld, SPEED, scale), n = noise(at, seed, 5), sh = smoothstep(-0.08, 0.1, n.sub(noise(at.add(vec2(sun.x, sun.z).mul(0.06)), seed, 3))), haze = mist(0.000055);
      const c = mix(vec3(0.034, 0.045, 0.075), vec3(0.25, 0.31, 0.45), sh).add(vec3(0.32, 0.4, 0.62).mul(pow(max(dot(view, sun), 0), 7).mul(0.3))).add(vec3(0.55, 0.62, 0.9).mul(uFlash.mul(pow(n, 2)).mul(2.2)));
      m.colorNode = mix(c, air(view), haze); m.opacityNode = max(smoothstep(lo, hi, n), haze.mul(0.96)).mul(rim).mul(float(1).sub(uUnder)).mul(float(1).sub(uMurk)); return m;
    };
    const lid = basic(flat), n = noise(drift(positionWorld, SPEED, 0.00022), 5.1, 5);
    lid.colorNode = mix(mix(vec3(0.012, 0.013, 0.02), vec3(0.15, 0.095, 0.05), pow(n, 1.6).mul(uCity)).add(vec3(0.6, 0.66, 0.95).mul(uFlash.mul(pow(n, 2.5)).mul(2.4))), air(view), mist(0.00007)); lid.opacityNode = max(smoothstep(0.2, 0.55, n), mist(0.00007)).mul(rim).mul(uUnder);
    const floor = basic({}), w = mx_fractal_noise_float(vec3(drift(positionWorld, SPEED, 0.0016), uT.mul(0.03)), 4, 2.3, 0.55, 1), glint = pow(max(dot(normalize(vec3(view.x, abs(view.y), view.z).add(vec3(w, 0, w).mul(0.08))), sun), 0), 40);
    const sea = mix(vec3(0.002, 0.004, 0.009), vec3(0.010, 0.018, 0.034), w.mul(0.5).add(0.5)).add(vec3(0.6, 0.72, 1.0).mul(glint.mul(0.8).mul(float(1).sub(uUnder))));
    floor.colorNode = mix(mix(mix(sea, cityCol(), uCity), air(view), mist(0.000048)), vec3(0.54, 0.62, 0.775), uWhite);
    const dome = basic({side: THREE.BackSide, depthWrite: false}); dome.colorNode = mix(air(normalize(positionLocal)), murkCol, uMurk);
    return [dome, cloud(0.00016, 0.4, 0.62, 3.7), cloud(0.00027, 0.57, 0.76, 9.2), lid, floor];
  };
  const parts = [sky, deckLow, deckTop, ceiling, ground], fine = parts.map((m) => m.material); let spare = null;
  for (const m of fine) { own.add(m); m.name = 'dday-sky'; }   // the name is for tests/skyload.py
  const wear = (old) => { parts.forEach((m, i) => { m.material = old ? (spare ||= plain())[i] : fine[i]; }); globalThis.__sky = old ? 'old' : 'new'; };
  let drawn = false; wear(missing > 0);
  if (missing) Promise.all(waits).then(() => { if (!missing && !drawn) wear(false); });   // a slow line: they came while the aeroplanes were still on their way
  const choose = (mode) => {
    drawn = true;
    const late = missing > 0 || fine.some(unbuilt), old = parts[0].material !== fine[0];
    if (!old && late && clock > BUILT && (missing > 0 || fine.some((m) => unbuilt(m) && clock > asked.get(m).at + 3000))) { console.warn('D-Day: the new sky is not ready, the old one takes its place'); wear(true); }
    else if (old && !late && mode === 'title') wear(false);
  };

  // inside the cloud: two shells of torn vapour streaming past the ship
  const shell = (radius, scale, speed, thick) => {
    const m = new THREE.MeshBasicNodeMaterial({transparent: true, depthWrite: false, side: THREE.BackSide, fog: false});
    const d = normalize(positionLocal);
    // the vapour lies on a tube round the line of flight, so it streams past us from the nose to the tail; dead ahead and astern, where the tube closes, it is plain mist
    const round = max(length(d.xy), 0.02), along = d.z.div(round), w = vec2(atan(d.y, d.x).div(2 * Math.PI).mul(scale), along.mul(0.16).sub(uT.mul(speed))), blurred = abs(along).mul(0.7).add(1.5);
    const n = mix(0.5, texture(deckTex, w).level(blurred).r.mul(0.6).add(texture(lightTex, w.mul(vec2(2, 1.7)).add(0.4)).level(blurred).r.mul(0.4)), smoothstep(7, 2, abs(along)));
    m.colorNode = murkCol.add(vec3(0.03, 0.038, 0.06).mul(n)).add(vec3(0.34, 0.36, 0.38).mul(n.sub(0.45)).mul(uWhite));
    m.opacityNode = smoothstep(0.28, 0.75, n).mul(thick).mul(uMurk);
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 20), m);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  const shells = [shell(520, 2, 0.22, 0.8), shell(75, 1, 0.5, 0.45)]; for (const m of shells) own.add(m.material);

  // searchlights, standing on the city and drifting back with it
  const beamMat = new THREE.MeshBasicNodeMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false});
  {
    const view = normalize(cameraPosition.sub(positionWorld));
    const core = pow(abs(dot(normalize(normalWorld), view)), 2.2);
    const h = uv().y;
    beamMat.colorNode = vec3(0.72, 0.8, 1.0);
    beamMat.opacityNode = core.mul(pow(float(1).sub(h), 0.8)).mul(smoothstep(0, 0.02, h)).mul(0.3).mul(uUnder);
  }
  const beamGeo = new THREE.CylinderGeometry(130, 9, 1, 20, 1, true);
  beamGeo.translate(0, 0.5, 0);
  const rnd = (i, k) => { const s = Math.sin(i * 91.7 + k * 47.3) * 43758.5453; return s - Math.floor(s); };
  const beams = Array.from({length: 14}, (_, i) => {
    const mesh = new THREE.Mesh(beamGeo, beamMat);
    mesh.frustumCulled = false; scene.add(mesh);
    return {mesh, x: (rnd(i, 1) - 0.5) * 11000, z: -9500 + i * 800 + rnd(i, 2) * 500, w: 0.12 + rnd(i, 3) * 0.2, p: rnd(i, 4) * 7, hunter: i % 4 === 2};
  });
  const up = new THREE.Vector3(0, 1, 0), aim = new THREE.Vector3(), toShip = new THREE.Vector3();

  const hemi = new THREE.HemisphereLight(0x6f86c4, 0x1c2233, 1.25);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xbfd0ff, 2.5);
  key.position.copy(MOON).multiplyScalar(1000);
  scene.add(key);
  // what a searchlight puts on us when it finds the ship, from below
  const found = new THREE.DirectionalLight(0xdfe8ff, 0);
  scene.add(found);
  // shell bursts light the aircraft for an instant
  const bursts = Array.from({length: 4}, () => {
    const l = new THREE.PointLight(0xffa050, 0, 0, 2);
    scene.add(l);
    return {l, t: 9, peak: 0};
  });
  let nextBurst = 0;
  scene.fog = new THREE.FogExp2(0x04060a, 0.000001);

  const skyHemi = new THREE.Color(0x6f86c4), underHemi = new THREE.Color(0x232838), cloudHemi = new THREE.Color(0x55617f);
  const seaBounce = new THREE.Color(0x1c2233), cityBounce = new THREE.Color(0x8a5a22);
  let shown = null;
  const out = {buffet: 0, clock: 0, dread: 0, coned: 0};

  return {
    // a flak burst at p (ship's frame)
    flak(p, near) {
      const b = bursts[nextBurst++ % bursts.length];
      b.l.position.fromArray(p);
      const d2 = p[0] * p[0] + p[1] * p[1] + p[2] * p[2];
      b.peak = d2 * (near ? 14 : 5); b.t = 0;
      uFlak.value = Math.min(1.6, uFlak.value + (near ? 1.2 : 0.3));
    },
    update(t, dt, battle, mode, flash = 0) {
      uT.value = t; choose(mode);
      // the clock can jump (next contact, a lull): the sky runs on to meet it in a couple of seconds, and snaps over a big jump
      const clock = !battle || mode === 'title' || mode === 'room' ? 0 : battle.t;
      if (shown === null || clock < shown || clock - shown > 75) shown = clock;
      else shown += (clock - shown) * (1 - Math.exp(-2.2 * dt));
      const J = battle?.sky && clock > 0 ? battle.sky : journey(shown), white = J.white || 0;   // the guard ship has a sky of its own: above the cloud, through it, under it
      uWhite.value = white; uGaps.value = 0.17 * (J.light || 0);   // beside the bombers the cloud is broken, above and below: stars and moon over them, the moon in the sea under them
      const step = mode === 'pause' ? 0 : dt;
      uRun.value = J.run || shown;
      uMurk.value = J.murk; uUnder.value = J.under; uCity.value = J.city;
      uDrop.value = battle && (battle.phase === 'drop' || battle.phase === 'won') && clock > 0 ? battle.phaseT : -1;
      uFlak.value *= Math.exp(-5 * step);

      deckTop.position.y = J.top; deckLow.position.y = J.low ?? J.top - 600;
      deckTop.visible = J.under < 0.99 && J.murk < 0.999; deckLow.visible = deckTop.visible && deckLow.position.y > J.ground;   // not worked out where it cannot be seen: in the white, or under the ground
      ceiling.position.y = J.bottom; ceiling.visible = J.under > 0.01;
      ground.position.y = J.ground;
      for (const s of shells) s.visible = J.murk > 0.005;
      scene.fog.density = 0.000001 + 0.0016 * J.murk + 0.03 * white ** 3;
      scene.fog.color.setRGB(...(DARK ? [0.016, 0.02, 0.032] : [0.04, 0.05, 0.075]).map((c, i) => c + [0.5, 0.57, 0.7][i] * white));

      // lightning is the storm's (js/storm.js); this is how much of it is lighting the sky now
      uFlash.value = flash;
      out.clock = battle?.sky ? 0 : shown;

      let coned = 0;
      for (const b of beams) {
        const z = b.z + 500 + (shown - 300) * SPEED;
        b.mesh.visible = J.under > 0.01 && z > -16000 && z < 14000;
        if (!b.mesh.visible) continue;
        b.mesh.position.set(b.x, J.ground, z);
        aim.set(Math.sin(t * b.w + b.p) * 0.62, 1, Math.cos(t * b.w * 0.73 + b.p * 2) * 0.62).normalize();
        if (b.hunter) {
          // some crews are looking for us: every so often a beam swings on to the ship, holds, and loses it
          const k = 0.5 + 0.5 * Math.sin(t * 0.21 + b.p * 3), lock = Math.min(1, Math.max(0, (k - 0.78) / 0.16));
          toShip.set(-b.x, -J.ground, -z).normalize();
          aim.lerp(toShip, lock).normalize();
          const on = Math.max(0, (aim.dot(toShip) - 0.9993) / 0.0007);
          if (on > coned) { coned = on; found.position.copy(toShip).multiplyScalar(-1000); }
        }
        b.mesh.quaternion.setFromUnitVectors(up, aim);
        // up to the cloud base and no further
        b.mesh.scale.set(1, Math.min(7000, (J.bottom - J.ground + 250) / Math.max(0.35, aim.y)), 1);
      }
      found.intensity = coned * 5 * J.under;

      hemi.color.copy(skyHemi).lerp(cloudHemi, J.murk).lerp(underHemi, J.under);
      hemi.groundColor.copy(seaBounce).lerp(cityBounce, J.city * J.under);
      hemi.intensity = 1.25 + flash * 0.9;
      key.intensity = 2.5 * (1 - 0.82 * J.murk) * (1 - 0.8 * J.under) + flash * 0.8;
      scene.environmentIntensity = 0.75 * (1 - 0.6 * Math.max(J.murk, J.under)) + flash * 0.12;
      hemi.groundColor.setHex(J.light ? 0x8c9abc : 0x1c2233);   // the lit cloud under us shines up on their bellies
      if (J.light) { hemi.intensity += 1.7 * J.light; key.intensity += 3.4 * J.light; scene.environmentIntensity += 0.5 * J.light; found.position.set(-J.side * 500, 420, 380); found.intensity = 3.6 * J.light; }   // the last from over our shoulder, so the side of her we see is the lit one   // moonlight off the cloud above and below: who is who has to be seen at once
      for (const b of bursts) {
        b.t += step;
        b.l.intensity = b.t < 1.2 ? b.peak * Math.exp(-b.t * 7) : 0;
      }
      out.buffet = J.buffet; out.coned = coned * J.under;
      out.dread = 0.18 + 0.55 * J.murk + 0.6 * J.under;
      return out;
    },
  };
}

// what the aircraft skins reflect: the night sky, with the moon and a little skylight added so they read
export function skyEnvironment(renderer) {
  watch(renderer);
  const env = new THREE.Scene();
  const m = new THREE.MeshBasicNodeMaterial({side: THREE.BackSide});
  const turn = 0.606 - Math.atan2(MOON.z, MOON.x), d = normalize(positionLocal);
  const r = vec3(d.x.mul(Math.cos(turn)).sub(d.z.mul(Math.sin(turn))), d.y, d.x.mul(Math.sin(turn)).add(d.z.mul(Math.cos(turn))));
  m.colorNode = texture(skyTex, equirectUV(r)).rgb.add(vec3(0.62, 0.72, 1.0).mul(pow(max(dot(d, uniform(MOON)), 0), 6).mul(1.5))).add(mix(vec3(0.012, 0.015, 0.026), vec3(0.075, 0.095, 0.16), smoothstep(-0.5, 0.8, d.y)));
  env.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), m));
  return new THREE.PMREMGenerator(renderer).fromScene(env).texture;
}
