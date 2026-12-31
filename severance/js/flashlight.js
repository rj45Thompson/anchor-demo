// The dark stretches: the lights are out and the torch goes where you wave it. Finger, mouse or phone tilt (or your
// hands, in camera play). The Tripo flashlight comes up in the corner and points where the beam points.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

import { TORCH_HOLD } from './core.js';

const FAR = 6, REACH = 0.3;   // half-angle of what counts as lit, radians

export class Torch {
  constructor(api) {
    this.api = api;
    this.aim = new THREE.Vector2(0, 0); this.want = new THREE.Vector2(0, 0); this.tilt = new THREE.Vector2(0, 0);
    this.still = 0; this.finger = false; this.was = new THREE.Vector2(9, 9);   // still: seconds since the player last moved it (core.js: it holds them only while he does)
    this.base = null; this.k = 0; this.dir = new THREE.Vector3(0, 0, -1);
    this.model = null;
    const { camera, stage } = api;
    const to = (e) => this.want.set((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1));
    stage.addEventListener('pointerdown', (e) => { if (api.dark()) { to(e); this.finger = true; } });
    stage.addEventListener('pointermove', (e) => { if (api.dark()) { to(e); this.still = 0; } });
    for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, () => { this.finger = false; });
    addEventListener('deviceorientation', (e) => {
      if (e.gamma == null || e.beta == null || !api.dark()) return;
      const land = innerWidth > innerHeight, a = (screen.orientation && screen.orientation.angle) || 0;
      let x = land ? e.beta * (a === 270 ? -1 : 1) : e.gamma, y = land ? e.gamma * (a === 270 ? 1 : -1) : e.beta;
      if (!this.base) this.base = [x, y];
      this.tilt.set(THREE.MathUtils.clamp((x - this.base[0]) / 22, -1.2, 1.2), THREE.MathUtils.clamp(-(y - this.base[1]) / 18, -1.2, 1.2));
    });
    // the visible shaft of the beam
    const geo = new THREE.ConeGeometry(1.35, 6, 40, 1, true).translate(0, -3, 0).rotateX(-Math.PI / 2);
    this.shaft = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uK: { value: 0 }, uColor: { value: new THREE.Color(0xfff1c8) } },
      vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = mv.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform float uK; uniform vec3 uColor; varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ float along = clamp(-vP.z / 6.0, 0.0, 1.0); float edge = pow(abs(dot(normalize(vN), normalize(vV))), 2.0); gl_FragColor = vec4(uColor, uK * 0.075 * edge * smoothstep(0.02, 0.2, along) * (1.0 - along)); }',
    }));
    this.shaft.visible = false;
    this.shaft.frustumCulled = false;
    camera.add(this.shaft);
  }

  async load() {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    try {
      const gltf = await loader.loadAsync('models/flashlight.glb');
      const inner = gltf.scene, box = new THREE.Box3().setFromObject(inner, true), s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
      inner.position.sub(c);
      await this.api.bake?.(inner);
      const k = 0.26 / Math.max(s.x, s.y, s.z), fit = new THREE.Group();
      fit.add(inner); fit.scale.setScalar(k);
      fit.rotation.y = Math.PI;                  // its lens is +Z; a camera looks down -Z
      this.model = new THREE.Group();
      this.model.add(fit);
      this.model.visible = false;
      this.api.camera.add(this.model);
    } catch (e) { console.warn('no flashlight model', e); }
  }

  // iPhones only hand over tilt if asked, from a tap
  ask() {
    const D = window.DeviceOrientationEvent;
    if (D && typeof D.requestPermission === 'function') D.requestPermission().catch(() => {});
  }

  update(dt, on, hands) {
    const { camera, world } = this.api;
    this.k += ((on ? 1 : 0) - this.k) * Math.min(1, dt * 5);
    if (!on) { this.base = null; this.tilt.set(0, 0); this.want.set(0, 0); this.still = 0; this.finger = false; }
    let tx = this.want.x + this.tilt.x, ty = this.want.y + this.tilt.y;
    if (hands) {
      const p = hands.filter(Boolean).sort((a, b) => a[1] - b[1])[0];
      if (p) { tx = (p[0] / innerWidth) * 2 - 1; ty = -((p[1] / innerHeight) * 2 - 1); }
    }
    // a finger on it, a mouse on the move, a phone tilted or a hand in the picture: his. A phone's own small shaking is not
    this.still += dt;
    if (this.finger || Math.hypot(tx - this.was.x, ty - this.was.y) > 0.12) { this.still = 0; this.was.set(tx, ty); }
    world.torchRest = !on || this.still < TORCH_HOLD - 0.7 ? 1 : 0.42 + 0.2 * Math.sin(this.still * 31) * Math.sin(this.still * 13);   // it flickers low before it lets go: move it
    this.aim.x += (THREE.MathUtils.clamp(tx, -1.1, 1.1) - this.aim.x) * Math.min(1, dt * 12);
    this.aim.y += (THREE.MathUtils.clamp(ty, -1.1, 1.1) - this.aim.y) * Math.min(1, dt * 12);
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    this.dir.set(this.aim.x * t * camera.aspect, this.aim.y * t, -1).normalize();
    const F = world.flash, k = this.k;
    F.target.position.copy(this.dir).multiplyScalar(4).multiplyScalar(k).add(new THREE.Vector3(0, -0.05 * (1 - k), -4 * (1 - k)));
    F.angle = 0.6 - 0.34 * k; F.penumbra = 1 - 0.45 * k;
    this.shaft.visible = k > 0.03;
    this.shaft.material.uniforms.uK.value = k * world.torchRest;
    this.shaft.material.uniforms.uColor.value.copy(F.color);
    if (this.shaft.visible) { this.shaft.position.set(0.3, -0.25, -0.35); this.shaft.lookAt(camera.localToWorld(this.dir.clone().multiplyScalar(5))); this.shaft.rotateY(Math.PI); }
    if (this.model) {
      this.model.visible = k > 0.03;
      if (this.model.visible) {
        this.model.position.set(0.36 + this.aim.x * 0.05, -0.27 - (1 - k) * 0.5 + this.aim.y * 0.03, -0.62);
        this.model.lookAt(camera.localToWorld(this.dir.clone().multiplyScalar(5)));
        this.model.rotateY(Math.PI);
      }
    }
  }

  // is this world position in the beam?
  lights(point) {
    const { camera } = this.api;
    const d = camera.worldToLocal(point.clone());
    if (d.length() > FAR) return false;   // farther off the dark swallows the beam: one that stopped there was never seen
    d.normalize();
    return d.angleTo(this.dir) < REACH;
  }
}
