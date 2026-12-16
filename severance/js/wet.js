// It is wet in here: a sheen and running trickles on the flesh, standing water between the floor ribs that mirrors the
// torch and the walls, and drops falling from the ceiling into it. The surfaces themselves are the Meshy pieces.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

const NOISE = `
float wHash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float wNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wHash(i), wHash(i + vec2(1, 0)), f.x), mix(wHash(i + vec2(0, 1)), wHash(i + vec2(1, 1)), f.x), f.y);
}`;

// add the wet look to one of the flesh materials (call inside its onBeforeCompile)
export function wetten(shader, max) {
  shader.vertexShader = 'varying vec3 vWet;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    {
      vec4 wetP = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
      wetP = instanceMatrix * wetP;
      #endif
      vWet = (modelMatrix * wetP).xyz;
    }`);
  let f = 'uniform float uTime;\nvarying vec3 vWet;\n' + NOISE + '\n' + shader.fragmentShader;
  f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
    float wetPatch = smoothstep(0.28, 0.72, wNoise(vWet.xz * 0.9 + vWet.y * 0.6));
    vec2 wetRun = vec2((vWet.x + vWet.z) * 7.0, vWet.y * 1.1 + uTime * 0.22);
    float wetDrip = smoothstep(0.62, 0.82, wNoise(wetRun)) * smoothstep(0.35, 0.7, wNoise(wetRun * vec2(0.37, 0.6) + 7.0));
    float wet = clamp(0.35 + 0.65 * wetPatch + wetDrip, 0.0, 1.0);
    roughnessFactor = mix(roughnessFactor, 0.13, wet);
    diffuseColor.rgb *= mix(1.0, 0.62, wet);`);
  f = f.replace('#include <opaque_fragment>', `{
      // the torch is at your eye, so a wet surface throws it back wherever it faces you
      float facing = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
      float d = length(vViewPosition);
      float beam = smoothstep(0.72, 0.97, normalize(-vViewPosition).z * -1.0) / (1.0 + 0.07 * d * d);
      float glint = (pow(facing, 90.0) * 2.6 + pow(facing, 14.0) * 0.22) * wet + pow(facing, 30.0) * wetDrip * 1.6;
      outgoingLight += vec3(1.0, 0.93, 0.82) * glint * beam * uWetLight;
    }
    #include <opaque_fragment>`);
  f = 'uniform float uWetLight;\n' + f;
  shader.fragmentShader = f;
  shader.uniforms.uWetLight = wetLight;
}
export const wetLight = { value: 1 };

const DROPS = 26, RIPPLES = 8;

export class Water {
  constructor(scene, max, time) {
    this.scene = scene; this.max = max; this.time = time;
    this.ripples = Array.from({ length: RIPPLES }, () => new THREE.Vector3(0, 0, -99));
    this.ri = 0;
    const uniforms = {
      color: { value: new THREE.Color(0x070102) }, tDiffuse: { value: null }, textureMatrix: { value: null },
      uTime: time, uLight: wetLight, uRipples: { value: this.ripples }, uMirror: { value: max ? 1 : 0 },
    };
    const shader = {
      name: 'Puddles', uniforms,
      vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; varying vec3 vV;
        void main() {
          vUv = textureMatrix * vec4(position, 1.0);
          vW = (modelMatrix * vec4(position, 1.0)).xyz;
          vV = (modelViewMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * vec4(vV, 1.0);
        }`,
      fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 color; uniform float uTime; uniform float uLight; uniform float uMirror;
        uniform vec3 uRipples[${RIPPLES}];
        varying vec4 vUv; varying vec3 vW; varying vec3 vV;
        ${NOISE}
        void main() {
          float n = wNoise(vW.xz * 0.55) * 0.7 + wNoise(vW.xz * 1.7 + 4.0) * 0.3;
          float mask = smoothstep(0.34, 0.5, n);
          if (mask < 0.01) discard;
          vec2 bend = vec2(wNoise(vW.xz * 2.4 + uTime * 0.12), wNoise(vW.xz * 2.4 - uTime * 0.1 + 9.0)) - 0.5;
          bend *= 0.035;
          float ring = 0.0;
          for (int i = 0; i < ${RIPPLES}; i++) {
            float age = uTime - uRipples[i].z;
            if (age < 0.0 || age > 2.2) continue;
            vec2 to = vW.xz - uRipples[i].xy;
            float r = length(to), w = sin((r - age * 0.42) * 38.0) * exp(-abs(r - age * 0.42) * 9.0) * (1.0 - age / 2.2);
            bend += normalize(to + 1e-4) * w * 0.045;
            ring += w;
          }
          vec4 uv = vUv; uv.xy += bend * uv.w;
          vec3 refl = uMirror > 0.5 ? texture2DProj(tDiffuse, uv).rgb : vec3(0.0);
          refl = refl / (1.0 + 3.0 * refl);
          float d = length(vV);
          float graze = pow(1.0 - clamp(-normalize(vV).y * 0.0 + abs(normalize(vV).z) * 0.55, 0.0, 1.0), 1.5);
          float beam = smoothstep(0.7, 0.97, -normalize(vV).z) * uLight / (1.0 + 0.05 * d * d);
          vec3 c = color + refl * (0.14 + 0.3 * graze) * vec3(1.0, 0.5, 0.48) + vec3(0.5, 0.4, 0.36) * max(ring, 0.0) * beam;
          c *= exp(-0.008 * d * d);
          gl_FragColor = vec4(c, mask * 0.8);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    };
    const geo = new THREE.PlaneGeometry(36, 36);
    if (max) {
      this.mesh = new Reflector(geo, { shader, color: 0x070102, textureWidth: 512, textureHeight: 256, clipBias: 0.003, multisample: 0 });
      this.mesh.material.uniforms.uRipples.value = this.ripples;
      this.mesh.material.uniforms.uTime = time;
      this.mesh.material.uniforms.uLight = wetLight;
    } else {
      this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial(shader));
      uniforms.textureMatrix.value = new THREE.Matrix4();
    }
    this.mesh.material.transparent = true;
    this.mesh.material.depthWrite = false;
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.y = -0.012;
    this.mesh.renderOrder = 1;
    this.mesh.visible = false;
    scene.add(this.mesh);

    // drops off the ceiling: short bright streaks
    this.drops = Array.from({ length: DROPS }, () => ({ x: 0, y: -9, z: 0, v: 0, wait: Math.random() * 3 }));
    this.pos = new Float32Array(DROPS * 6);
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xb98f88, transparent: true, opacity: 0.55, depthWrite: false }));
    this.lines.frustumCulled = false;
    this.lines.visible = false;
    scene.add(this.lines);
    this.fwd = new THREE.Vector3();
  }

  update(dt, t, camera, on, light) {
    this.mesh.visible = this.lines.visible = on;
    wetLight.value = light;
    if (!on) return;
    this.mesh.position.x = camera.position.x; this.mesh.position.z = camera.position.z;
    camera.getWorldDirection(this.fwd);
    this.lines.material.opacity = 0.6 * light;
    for (let i = 0; i < DROPS; i++) {
      const d = this.drops[i];
      if (d.wait > 0) {
        if ((d.wait -= dt) <= 0) {
          const a = Math.atan2(this.fwd.z, this.fwd.x) + (Math.random() - 0.5) * 1.7, r = 1 + Math.random() * 6;
          d.x = camera.position.x + Math.cos(a) * r; d.z = camera.position.z + Math.sin(a) * r;
          d.y = 2.55 + Math.random() * 0.25; d.v = 0.4;
        }
        this.pos.fill(-99, i * 6, i * 6 + 6);
        continue;
      }
      d.v += 9.8 * dt; d.y -= d.v * dt;
      if (d.y < 0) {
        this.ripples[this.ri].set(d.x, d.z, t);
        this.ri = (this.ri + 1) % RIPPLES;
        d.wait = 0.3 + Math.random() * 2.6; d.y = -9;
      }
      const len = 0.03 + d.v * 0.022;
      this.pos.set([d.x, d.y, d.z, d.x, d.y + len, d.z], i * 6);
    }
    this.lines.geometry.attributes.position.needsUpdate = true;
  }
}
