// The night raid's world, driven by the run's clock (js/journey.js): stars over a moonlit overcast, down through the cloud in a storm,
// out underneath over a dark city with searchlights, fires where the bombs land.
// The sky is a photograph (art/sky-night.jpg, graded from two Poly Haven pure skies, CC0) and so is the city (art/city.jpg, NASA ISS035-E-017335);
// the cloud and the sea are TSL shaders, waiting for professional textures.
import * as THREE from 'three';
import {Fn, texture, equirectUV, vec2, vec3, float, uniform, positionLocal, positionWorld, cameraPosition, normalize, mix, smoothstep, pow, max, dot, mx_fractal_noise_float, mx_noise_float, length, abs, exp, sin, floor, fract, uv, normalWorld} from 'three/tsl';
import {journey, THICK} from './journey.js';

// the moon, port bow, sixteen degrees up
export const MOON = new THREE.Vector3(-0.756, 0.282, -0.591).normalize();

const load = async (name) => {
  const t = await new THREE.TextureLoader().loadAsync(new URL('../art/' + name, import.meta.url).href);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
performance.mark('dday sky and city asked for');   // tests/loadsteps.py reads these marks
const [skyTex, deckTex, seaTex] = await Promise.all([load('sky-night.jpg'), load('cloud-deck.webp'), load('sea.webp')]);
for (const t of [deckTex, seaTex]) { t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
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

const SPEED = 95, CITY_W = 30000, CITY_H = CITY_W * 2 / 3;
const hash = (v) => fract(sin(dot(v, vec2(127.1, 311.7))).mul(43758.5453));

export function makeWorld(scene) {
  const uT = uniform(0), sun = uniform(MOON);
  // everything that changes along the run
  const uMurk = uniform(0), uUnder = uniform(0), uCity = uniform(0), uFlash = uniform(0), uFlak = uniform(0);
  const uRun = uniform(0), uDrop = uniform(-1), uWhite = uniform(0);   // uWhite: moonlit cloud round us, bright, on the way down to a ship in trouble (js/guard.js)

  // the photograph's moon sits at 0.606 rad round; turn it to where ours is
  const turn = 0.606 - Math.atan2(MOON.z, MOON.x), ct = Math.cos(turn), st = Math.sin(turn);
  const skyCol = Fn(([d]) => {
    const r = vec3(d.x.mul(ct).sub(d.z.mul(st)), d.y, d.x.mul(st).add(d.z.mul(ct)));
    const c = texture(skyTex, equirectUV(r)).rgb;
    const s = max(dot(d, sun), 0);
    const disc = c.add(vec3(0.8, 0.86, 1.0).mul(smoothstep(0.99992, 0.99996, s).mul(1.6)));
    if (DARK) return disc;
    return disc.add(moonHaze(d).mul(exp(abs(d.y).mul(-3.4)))).add(vec3(0.02, 0.028, 0.05)).add(vec3(0.16, 0.2, 0.3).mul(pow(s, 14)));
  });
  const murkCol = lit3([0.016, 0.02, 0.032], [0.04, 0.05, 0.075]).add(vec3(0.5, 0.56, 0.75).mul(uFlash.mul(0.55))).add(vec3(0.5, 0.2, 0.05).mul(uFlak.mul(0.12))).add(vec3(0.5, 0.57, 0.7).mul(uWhite));

  const skyMat = new THREE.MeshBasicNodeMaterial({side: THREE.BackSide, depthWrite: false, fog: false});
  {
    const d = normalize(positionLocal);
    const open = skyCol(d);
    const dark = lit3([0.004, 0.005, 0.009], [0.012, 0.013, 0.02]).add(lit3([0.05, 0.03, 0.012], [0.17, 0.1, 0.045]).mul(exp(abs(d.y).mul(DARK ? -7 : -4)))).add(vec3(0.3, 0.33, 0.45).mul(uFlash.mul(0.25)));
    skyMat.colorNode = mix(mix(open, dark, uUnder), murkCol, uMurk);
  }
  const sky = new THREE.Mesh(new THREE.SphereGeometry(70000, 48, 32), skyMat);
  sky.renderOrder = -10;
  scene.add(sky);

  // the formation flies to -z, so everything below drifts to +z
  const drift = (p, speed, scale) => vec2(p.x, p.z.sub(uT.mul(speed))).mul(scale);

  // the overcast seen from above, by moonlight
  const deck = (scale, lo, hi, speed, seed) => {
    const m = new THREE.MeshBasicNodeMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false});
    const at = drift(positionWorld, speed, scale);
    const n = mx_fractal_noise_float(vec3(at, seed), 5, 2.1, 0.52, 1).mul(0.5).add(0.5);
    const lit = mx_fractal_noise_float(vec3(at.add(vec2(sun.x, sun.z).mul(0.06)), seed), 3, 2.1, 0.52, 1).mul(0.5).add(0.5);
    const view = normalize(positionWorld.sub(cameraPosition));
    const sh = smoothstep(-0.08, 0.1, n.sub(lit));
    let c = mix(lit3([0.010, 0.014, 0.028], [0.034, 0.045, 0.075]), lit3([0.15, 0.185, 0.28], [0.25, 0.31, 0.45]), sh).mul(texture(deckTex, at.mul(0.62)).r.mul(1.55).add(0.2));   // the billows are a picture (art/SOURCES.txt)
    c = c.add(vec3(0.32, 0.4, 0.62).mul(pow(max(dot(view, sun), 0), 7).mul(0.3)));
    // lightning inside the layer lights it from within, in patches
    c = c.add(vec3(0.55, 0.62, 0.9).mul(uFlash.mul(pow(n, 2)).mul(2.2)));
    const far = length(positionWorld.xz);
    const haze = float(1).sub(exp(far.mul(-0.000055)));
    m.colorNode = mix(c, DARK ? vec3(0.009, 0.013, 0.028) : moonHaze(view), haze);
    m.opacityNode = max(smoothstep(lo, hi, n), haze.mul(0.96)).mul(float(1).sub(smoothstep(42000, 58000, far))).mul(float(1).sub(uUnder)).mul(float(1).sub(uMurk));
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(60000, 64), m);
    mesh.rotation.x = -Math.PI / 2;
    scene.add(mesh);
    return mesh;
  };

  // the same overcast from underneath: black, stained amber by the city, lit up by lightning and flak
  const ceilMat = new THREE.MeshBasicNodeMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false});
  {
    const at = drift(positionWorld, SPEED, 0.00022);
    const n = mx_fractal_noise_float(vec3(at, 5.1), 5, 2.1, 0.55, 1).mul(0.5).add(0.5);
    const far = length(positionWorld.xz);
    let c = mix(lit3([0.004, 0.005, 0.009], [0.012, 0.013, 0.02]), lit3([0.06, 0.04, 0.022], [0.15, 0.095, 0.05]), pow(n, 1.6).mul(uCity));
    c = c.add(vec3(0.6, 0.66, 0.95).mul(uFlash.mul(pow(n, 2.5)).mul(2.4)));
    c = c.add(vec3(0.6, 0.25, 0.06).mul(uFlak.mul(n).mul(0.16)));
    const haze = float(1).sub(exp(far.mul(-0.00007)));
    ceilMat.colorNode = mix(c, lit3([0.022, 0.015, 0.009], [0.12, 0.074, 0.038]), haze);
    ceilMat.opacityNode = max(smoothstep(0.2, 0.55, n), haze).mul(float(1).sub(smoothstep(42000, 58000, far))).mul(uUnder);
  }
  const ceiling = new THREE.Mesh(new THREE.CircleGeometry(60000, 64), ceilMat);
  ceiling.rotation.x = -Math.PI / 2;
  scene.add(ceiling);

  // sea first, then the city
  const groundMat = new THREE.MeshBasicNodeMaterial({fog: false});
  {
    const view = normalize(positionWorld.sub(cameraPosition));
    const at = drift(positionWorld, SPEED, 0.0016);
    const w = mx_fractal_noise_float(vec3(at, uT.mul(0.03)), 4, 2.3, 0.55, 1);
    const r = vec3(view.x, abs(view.y), view.z);
    const glint = pow(max(dot(normalize(r.add(vec3(w, 0, w).mul(0.08))), sun), 0), 40);
    const swell = texture(seaTex, at.mul(0.23)).r.mul(1.3).add(0.35);   // the swell is a picture (art/SOURCES.txt)
    const sea = mix(vec3(0.002, 0.004, 0.009), vec3(0.010, 0.018, 0.034), w.mul(0.5).add(0.5)).mul(swell).add(vec3(0.6, 0.72, 1.0).mul(glint.mul(0.8).mul(float(1).sub(uUnder))));

    // the city's own frame: its middle is under the aiming point when the clock reaches the drop
    const q = vec2(positionWorld.x, positionWorld.z.sub(500).sub(uRun.sub(360).mul(SPEED)));
    const cuv = vec2(q.x.div(CITY_W).add(0.5), float(0.5).sub(q.y.div(CITY_H)));
    const edge = smoothstep(0, 0.07, cuv.x).mul(smoothstep(0, 0.07, float(1).sub(cuv.x))).mul(smoothstep(0, 0.09, cuv.y)).mul(smoothstep(0, 0.09, float(1).sub(cuv.y)));
    const ph = texture(cityTex, cuv).rgb.mul(edge);
    const lum = dot(ph, vec3(0.35, 0.5, 0.15));
    const dist = length(positionWorld.sub(cameraPosition));
    const near = exp(dist.mul(-0.00026));
    let c = vec3(0.0025, 0.003, 0.005).add(pow(ph, vec3(1.35)).mul(mix(0.78, 0.3, near)));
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
    const haze = float(1).sub(exp(length(positionWorld.xz).mul(-0.000048)));
    c = mix(c.add(vec3(0.25, 0.27, 0.36).mul(uFlash.mul(0.06))), lit3([0.022, 0.015, 0.009], [0.12, 0.074, 0.038]), haze);
    groundMat.colorNode = mix(mix(mix(sea, DARK ? vec3(0.009, 0.013, 0.028) : moonHaze(view), haze), c, uCity), vec3(0.54, 0.62, 0.775), uWhite);
  }
  const ground = new THREE.Mesh(new THREE.CircleGeometry(65000, 96), groundMat);
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const deckLow = deck(0.00016, 0.4, 0.62, SPEED, 3.7), deckTop = deck(0.00027, 0.57, 0.76, SPEED, 9.2);

  // inside the cloud: two shells of torn vapour streaming past the ship
  const shell = (radius, scale, speed, thick) => {
    const m = new THREE.MeshBasicNodeMaterial({transparent: true, depthWrite: false, side: THREE.BackSide, fog: false});
    const d = normalize(positionLocal);
    const n = mx_fractal_noise_float(vec3(d.x, d.y.mul(1.7), d.z).mul(scale).add(vec3(0, 0, uT.mul(-speed))), 4, 2.2, 0.55, 1).mul(0.5).add(0.5);
    m.colorNode = murkCol.add(vec3(0.03, 0.038, 0.06).mul(n)).add(vec3(0.34, 0.36, 0.38).mul(n.sub(0.45)).mul(uWhite));
    m.opacityNode = smoothstep(0.28, 0.75, n).mul(thick).mul(uMurk);
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 20), m);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  const shells = [shell(520, 2.6, 0.55, 0.8), shell(75, 1.9, 1.7, 0.45)];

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
      uT.value = t;
      // the clock can jump (next contact, a lull): the sky runs on to meet it in a couple of seconds, and snaps over a big jump
      const clock = !battle || mode === 'title' || mode === 'room' ? 0 : battle.t;
      if (shown === null || clock < shown || clock - shown > 75) shown = clock;
      else shown += (clock - shown) * (1 - Math.exp(-2.2 * dt));
      const J = battle?.sky && clock > 0 ? battle.sky : journey(shown), white = J.white || 0;   // the guard ship has a sky of its own: above the cloud, through it, under it
      uWhite.value = white;
      const step = mode === 'pause' ? 0 : dt;
      uRun.value = J.run || shown;
      uMurk.value = J.murk; uUnder.value = J.under; uCity.value = J.city;
      uDrop.value = battle && (battle.phase === 'drop' || battle.phase === 'won') && clock > 0 ? battle.phaseT : -1;
      uFlak.value *= Math.exp(-5 * step);

      deckTop.position.y = J.top; deckLow.position.y = J.low ?? J.top - 600;
      deckTop.visible = deckLow.visible = J.under < 0.99;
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
  const env = new THREE.Scene();
  const m = new THREE.MeshBasicNodeMaterial({side: THREE.BackSide});
  const turn = 0.606 - Math.atan2(MOON.z, MOON.x), d = normalize(positionLocal);
  const r = vec3(d.x.mul(Math.cos(turn)).sub(d.z.mul(Math.sin(turn))), d.y, d.x.mul(Math.sin(turn)).add(d.z.mul(Math.cos(turn))));
  m.colorNode = texture(skyTex, equirectUV(r)).rgb.add(vec3(0.62, 0.72, 1.0).mul(pow(max(dot(d, uniform(MOON)), 0), 6).mul(1.5))).add(mix(vec3(0.012, 0.015, 0.026), vec3(0.075, 0.095, 0.16), smoothstep(-0.5, 0.8, d.y)));
  env.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), m));
  return new THREE.PMREMGenerator(renderer).fromScene(env).texture;
}
