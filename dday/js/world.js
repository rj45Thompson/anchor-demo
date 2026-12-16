// Night over the Channel. The sky is a photograph (art/sky-night.jpg, graded from Poly Haven's "Qwantani Moonrise" and "Qwantani Night" pure skies, CC0); the overcast below and the sea
// under it are still TSL shaders, waiting for professional textures.
import * as THREE from 'three';
import {Fn, texture, equirectUV, vec2, vec3, float, uniform, positionLocal, positionWorld, cameraPosition, normalize, mix, smoothstep, pow, max, dot, mx_fractal_noise_float, length, abs, exp} from 'three/tsl';

// the moon, port bow, sixteen degrees up
export const MOON = new THREE.Vector3(-0.756, 0.282, -0.591).normalize();

const skyTex = await new THREE.TextureLoader().loadAsync(new URL('../art/sky-night.jpg', import.meta.url).href);
skyTex.colorSpace = THREE.SRGBColorSpace; skyTex.wrapS = THREE.RepeatWrapping; skyTex.generateMipmaps = false; skyTex.minFilter = THREE.LinearFilter;

export function makeWorld(scene) {
  const uT = uniform(0), sun = uniform(MOON);

  // the photograph's moon sits at 0.565 rad round; turn it to where ours is
  const turn = 0.606 - Math.atan2(MOON.z, MOON.x), ct = Math.cos(turn), st = Math.sin(turn);
  const skyCol = Fn(([d]) => {
    const r = vec3(d.x.mul(ct).sub(d.z.mul(st)), d.y, d.x.mul(st).add(d.z.mul(ct)));
    const c = texture(skyTex, equirectUV(r)).rgb;
    const s = max(dot(d, sun), 0);
    return c.add(vec3(0.8, 0.86, 1.0).mul(smoothstep(0.99992, 0.99996, s).mul(1.6)));
  });

  const skyMat = new THREE.MeshBasicNodeMaterial({side: THREE.BackSide, depthWrite: false, fog: false});
  skyMat.colorNode = skyCol(normalize(positionLocal));
  const sky = new THREE.Mesh(new THREE.SphereGeometry(70000, 48, 32), skyMat);
  sky.renderOrder = -10;
  scene.add(sky);

  // the formation flies to -z, so everything below drifts to +z
  const drift = (p, speed, scale) => vec2(p.x, p.z.sub(uT.mul(speed))).mul(scale);

  const deck = (y, scale, lo, hi, speed, seed) => {
    const m = new THREE.MeshBasicNodeMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false});
    const uv = drift(positionWorld, speed, scale);
    const n = mx_fractal_noise_float(vec3(uv, seed), 5, 2.1, 0.52, 1).mul(0.5).add(0.5);
    const lit = mx_fractal_noise_float(vec3(uv.add(vec2(sun.x, sun.z).mul(0.06)), seed), 3, 2.1, 0.52, 1).mul(0.5).add(0.5);
    const view = normalize(positionWorld.sub(cameraPosition));
    const sh = smoothstep(-0.08, 0.1, n.sub(lit));
    let c = mix(vec3(0.010, 0.014, 0.028), vec3(0.15, 0.185, 0.28), sh);
    c = c.add(vec3(0.32, 0.4, 0.62).mul(pow(max(dot(view, sun), 0), 7).mul(0.3)));
    const far = length(positionWorld.xz);
    const haze = float(1).sub(exp(far.mul(-0.000055)));
    m.colorNode = mix(c, skyCol(normalize(vec3(view.x, 0.0, view.z))), haze);
    m.opacityNode = max(smoothstep(lo, hi, n), haze.mul(0.96)).mul(float(1).sub(smoothstep(42000, 58000, far)));
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(60000, 64), m);
    mesh.rotation.x = -Math.PI / 2; mesh.position.y = y;
    scene.add(mesh);
    return mesh;
  };

  const seaMat = new THREE.MeshBasicNodeMaterial({fog: false});
  {
    const uv = drift(positionWorld, 95, 0.0016);
    const w = mx_fractal_noise_float(vec3(uv, uT.mul(0.03)), 4, 2.3, 0.55, 1);
    const view = normalize(positionWorld.sub(cameraPosition));
    const r = vec3(view.x, abs(view.y), view.z);
    const glint = pow(max(dot(normalize(r.add(vec3(w, 0, w).mul(0.08))), sun), 0), 40);
    let c = mix(vec3(0.002, 0.004, 0.009), vec3(0.010, 0.018, 0.034), w.mul(0.5).add(0.5));
    c = c.add(vec3(0.6, 0.72, 1.0).mul(glint.mul(0.8)));
    const haze = float(1).sub(exp(length(positionWorld.xz).mul(-0.00005)));
    seaMat.colorNode = mix(c, skyCol(normalize(vec3(view.x, 0.0, view.z))), haze);
  }
  const sea = new THREE.Mesh(new THREE.CircleGeometry(65000, 64), seaMat);
  sea.rotation.x = -Math.PI / 2; sea.position.y = -5200;
  scene.add(sea);

  deck(-2600, 0.00016, 0.4, 0.62, 95, 3.7);
  deck(-1900, 0.00027, 0.57, 0.76, 95, 9.2);

  scene.add(new THREE.HemisphereLight(0x6f86c4, 0x1c2233, 1.25));
  const key = new THREE.DirectionalLight(0xbfd0ff, 2.5);
  key.position.copy(MOON).multiplyScalar(1000);
  scene.add(key);

  return {
    update(t, dt) {
      uT.value = t;
    },
  };
}

// what the aircraft skins reflect: the same photographed sky
export function skyEnvironment(renderer) {
  const env = new THREE.Scene();
  const m = new THREE.MeshBasicNodeMaterial({side: THREE.BackSide});
  const turn = 0.606 - Math.atan2(MOON.z, MOON.x), d = normalize(positionLocal);
  const r = vec3(d.x.mul(Math.cos(turn)).sub(d.z.mul(Math.sin(turn))), d.y, d.x.mul(Math.sin(turn)).add(d.z.mul(Math.cos(turn))));
  m.colorNode = texture(skyTex, equirectUV(r)).rgb.add(vec3(0.62, 0.72, 1.0).mul(pow(max(dot(d, uniform(MOON)), 0), 6).mul(1.5))).add(mix(vec3(0.012, 0.015, 0.026), vec3(0.075, 0.095, 0.16), smoothstep(-0.5, 0.8, d.y)));
  env.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), m));
  return new THREE.PMREMGenerator(renderer).fromScene(env).texture;
}
