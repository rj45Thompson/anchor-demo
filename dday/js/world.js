// Dawn over the Channel: sky, sun, a broken overcast below and the sea under it. All shaders are TSL (WebGPU).
import * as THREE from 'three';
import {Fn, vec2, vec3, float, uniform, positionLocal, positionWorld, cameraPosition, normalize, mix, smoothstep, pow, max, dot, mx_fractal_noise_float, length, abs, exp} from 'three/tsl';

export const SUN = new THREE.Vector3(-0.78, 0.13, -0.61).normalize();

export function makeWorld(scene) {
  const uT = uniform(0), sun = uniform(SUN);

  const skyCol = Fn(([d]) => {
    const h = d.y, s = max(dot(d, sun), 0);
    const zen = vec3(0.07, 0.16, 0.36), mid = vec3(0.38, 0.5, 0.68), hor = vec3(0.93, 0.66, 0.5);
    let c = mix(hor, mid, smoothstep(-0.02, 0.16, h));
    c = mix(c, zen, smoothstep(0.12, 0.7, h));
    c = c.add(vec3(1.0, 0.55, 0.22).mul(pow(s, 6).mul(0.48)));
    c = c.add(vec3(1.0, 0.82, 0.55).mul(pow(s, 160).mul(1.15)));
    c = c.add(vec3(1.0, 0.95, 0.8).mul(smoothstep(0.9994, 0.9998, s).mul(6)));
    return c;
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
    let c = mix(vec3(0.5, 0.5, 0.6), vec3(1.0, 0.86, 0.74), sh);
    c = c.add(vec3(1.0, 0.6, 0.3).mul(pow(max(dot(view, sun), 0), 7).mul(0.34)));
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
    let c = mix(vec3(0.035, 0.085, 0.13), vec3(0.12, 0.22, 0.28), w.mul(0.5).add(0.5));
    c = c.add(vec3(1.0, 0.62, 0.3).mul(glint.mul(2.4)));
    const haze = float(1).sub(exp(length(positionWorld.xz).mul(-0.00005)));
    seaMat.colorNode = mix(c, skyCol(normalize(vec3(view.x, 0.0, view.z))), haze);
  }
  const sea = new THREE.Mesh(new THREE.CircleGeometry(65000, 64), seaMat);
  sea.rotation.x = -Math.PI / 2; sea.position.y = -5200;
  scene.add(sea);

  deck(-2600, 0.00016, 0.4, 0.62, 95, 3.7);
  deck(-1900, 0.00027, 0.57, 0.76, 95, 9.2);

  scene.add(new THREE.HemisphereLight(0xaec4ff, 0xc99a7a, 1.15));
  const key = new THREE.DirectionalLight(0xffc48a, 3.4);
  key.position.copy(SUN).multiplyScalar(1000);
  scene.add(key);

  // puffs of cloud at our own height, streaming past
  const tex = puffTexture();
  const puffs = [];
  let seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 70; i++) {
    const m = new THREE.SpriteMaterial({map: tex, color: new THREE.Color().setHSL(0.06, 0.35, 0.78 + rnd() * 0.18), transparent: true, opacity: 0.5 + rnd() * 0.4, depthWrite: false, fog: false});
    const s = new THREE.Sprite(m);
    const size = 500 + rnd() * 1500;
    s.scale.set(size, size * (0.32 + rnd() * 0.2), 1);
    let x = (rnd() * 2 - 1) * 14000;
    if (Math.abs(x) < 1500) x += Math.sign(x || 1) * 1600;
    s.position.set(x, -1500 + rnd() * 1900, (rnd() * 2 - 1) * 16000);
    scene.add(s); puffs.push(s);
  }

  return {
    update(t, dt) {
      uT.value = t;
      for (const s of puffs) { s.position.z += 95 * dt; if (s.position.z > 16000) s.position.z -= 32000; }
    },
  };
}

// what the aircraft skins reflect: the dawn sky above, the lit overcast below
export function skyEnvironment(renderer) {
  const env = new THREE.Scene();
  const m = new THREE.MeshBasicNodeMaterial({side: THREE.BackSide});
  const d = normalize(positionLocal);
  let c = mix(vec3(0.95, 0.72, 0.58), vec3(0.2, 0.34, 0.6), smoothstep(0, 0.65, d.y));
  c = mix(c, vec3(0.72, 0.66, 0.68), smoothstep(0, -0.25, d.y));
  m.colorNode = c.add(vec3(1.0, 0.66, 0.32).mul(pow(max(dot(d, uniform(SUN)), 0), 12).mul(4)));
  env.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), m));
  return new THREE.PMREMGenerator(renderer).fromScene(env).texture;
}

function puffTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  let seed = 42;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 90; i++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * 82, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d * 0.85, r = 18 + rnd() * 42 * (1 - d / 120);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
