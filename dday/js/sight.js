// The gunsights, as fitted. Top and ball turrets: the Sperry K-4, a box with a horizontal line and two vertical stadia bars that close on
// a fighter's wings (here they range the fighter nearest the axis). Tail: the N-8 reflector sight, a lamp house with a ring and dot.
// Each is a real object on the mount: housing, lens, tilted glass. The reticle is not painted on the glass: it is worked out per pixel
// from the angle between the eye's line and the guns' line, which is what a collimator does, so it stays on the aim point at infinity
// however the head moves or the mount kicks, and it is only seen where there is glass to see it in.
import * as THREE from 'three';
import {uniform, positionWorld, positionLocal, cameraPosition, vec2, vec3, float, abs, smoothstep, length, max, min, exp, fwidth, dot, normalize, cross, mix} from 'three/tsl';
import {dirOf} from './rules.js';

const SPAN = {bf109: 9.9, fw190: 10.5};
const KIND = {top: 'k4', ball: 'k4', tail: 'n8'};

// the rheostat on the lamp
export const LAMPS = [['night', 1], ['day', 1.7], ['dim', 0.5]];
const lamp = {i: 0, k: uniform(1)};
try { lamp.i = Math.max(0, LAMPS.findIndex((l) => l[0] === localStorage.getItem('dday-lamp'))); } catch { /* not kept */ }
export const lampName = () => LAMPS[lamp.i][0];
export function turnLamp() {
  lamp.i = (lamp.i + 1) % LAMPS.length;
  try { localStorage.setItem('dday-lamp', lampName()); } catch { /* not kept */ }
  return lampName();
}

const crinkle = new THREE.MeshStandardMaterial({color: 0x24271f, roughness: 0.68, metalness: 0.5, emissive: 0x060705});
const rim = new THREE.MeshStandardMaterial({color: 0x54574f, roughness: 0.38, metalness: 0.9, emissive: 0x0b0b0a});
const lensMat = new THREE.MeshStandardMaterial({color: 0x0c1110, roughness: 0.08, metalness: 0.6, emissive: 0x6a3305});

function plateMat(lines) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#8f8a74'; g.fillRect(0, 0, 256, 128);
  g.strokeStyle = '#2b2a24'; g.lineWidth = 6; g.strokeRect(9, 9, 238, 110);
  g.fillStyle = '#211f1a'; g.textAlign = 'center';
  lines.forEach((t, i) => { g.font = `600 ${i ? 24 : 36}px "Courier New", monospace`; g.fillText(t, 128, 54 + i * 40); });
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({map, roughness: 0.5, metalness: 0.7, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.06});
}

const TILT = -0.7, GW = 0.104, GH = 0.078;   // the glass leans away from the gunner; half width and half height in its own plane
function glassShape() {
  const s = new THREE.Shape(), r = 0.014, t = 0.9;   // a little narrower at the top
  s.moveTo(-GW + r, -GH); s.lineTo(GW - r, -GH); s.quadraticCurveTo(GW, -GH, GW, -GH + r);
  s.lineTo(GW * t, GH - r); s.quadraticCurveTo(GW * t, GH, GW * t - r, GH);
  s.lineTo(-GW * t + r, GH); s.quadraticCurveTo(-GW * t, GH, -GW * t, GH - r);
  s.lineTo(-GW, -GH + r); s.quadraticCurveTo(-GW, -GH, -GW + r, -GH);
  return new THREE.ShapeGeometry(s, 6);
}

function reticleMaterial(U) {
  const d = normalize(positionWorld.sub(cameraPosition));
  const z = max(dot(d, U.f), 0.2);
  const x = dot(d, U.r).div(z), y = dot(d, U.u).div(z);
  const px = max(fwidth(x), 0.0002);
  const R = length(vec2(x, y)), ax = abs(x), ay = abs(y);
  const w = max(float(0.00085), px.mul(0.55));
  const line = (s) => float(1).sub(smoothstep(w, w.add(px.mul(1.2)), s));
  const glow = (s) => exp(s.div(-0.0035)).mul(0.34).add(exp(s.div(-0.016)).mul(0.07));
  const pip = max(R.sub(0.0021), 0);
  const ring = abs(R.sub(0.07));
  const ticks = min(max(ay, max(ax.sub(0.1), float(0.08).sub(ax))), max(ax, max(ay.sub(0.1), float(0.08).sub(ay))));
  const bars = max(abs(ax.sub(U.gap.mul(0.5))), ay.sub(0.078));
  const level = max(ay, max(ax.sub(0.15), float(0.013).sub(ax)));
  const s = mix(min(pip, min(ring, ticks)), min(pip, min(bars, level)), U.k4);
  const core = line(s);
  let light = core.add(glow(s)).add(line(ring).mul(0.3).mul(U.k4));
  // where the rounds have to go to meet the man coming in: a faint mark in the same glass
  const a = length(cross(d, U.lead));
  light = light.add(line(abs(a.sub(0.013))).mul(0.3).mul(U.leadOn).mul(smoothstep(0, 0.5, dot(d, U.lead))));
  const m = new THREE.MeshBasicNodeMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false});
  m.colorNode = vec3(1.0, 0.5, 0.09).mul(light).add(vec3(0.3, 0.24, 0.12).mul(core)).mul(U.lamp).mul(lamp.k);
  m.opacityNode = float(1);
  return m;
}

function tintMaterial() {
  const m = new THREE.MeshBasicNodeMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false});
  // a cool cast and one soft reflection of the canopy across it
  const k = positionLocal.x.mul(0.8).add(positionLocal.y).sub(0.02).div(0.022);
  const sheen = exp(k.mul(k).negate()).mul(0.055);
  m.colorNode = mix(vec3(0.3, 0.42, 0.38), vec3(0.75, 0.85, 0.8), sheen.mul(12));
  m.opacityNode = float(0.05).add(sheen).add(smoothstep(0, GH, positionLocal.y.negate()).mul(0.035));
  return m;
}

function strut(a, b, r, mat) {
  const d = new THREE.Vector3().subVectors(b, a), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 10), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mesh = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };
const onGlass = (x, y) => V(x, y * Math.cos(TILT), y * Math.sin(TILT));

function housing(kind) {
  const g = new THREE.Group();
  // the glass's frame: two sides and the foot it stands in, open at the top so nothing hides a fighter coming from above
  for (const s of [-1, 1]) {
    g.add(strut(onGlass(s * GW, -GH), onGlass(s * GW * 0.9, GH * 0.86), 0.0026, rim));
    g.add(strut(onGlass(s * GW, -GH), V(s * 0.062, -0.088, 0.012), 0.005, crinkle));
    g.add(strut(onGlass(s * GW * 0.96, -GH * 0.25), V(s * 0.062, -0.094, -0.022), 0.0042, crinkle));
  }
  g.add(strut(onGlass(-GW, -GH), onGlass(GW, -GH), 0.0042, rim));
  if (kind === 'n8') {
    const prof = [[0, -0.075], [0.05, -0.075], [0.055, -0.082], [0.055, -0.098], [0.048, -0.104], [0.048, -0.118], [0.053, -0.122], [0.053, -0.132], [0.048, -0.136], [0.048, -0.15], [0.053, -0.154], [0.053, -0.164], [0.046, -0.172], [0.046, -0.225], [0.062, -0.235], [0.062, -0.27], [0, -0.27]];
    g.add(new THREE.Mesh(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 40), crinkle));
    const lip = mesh(new THREE.TorusGeometry(0.039, 0.005, 10, 40), rim, 0, -0.073, 0); lip.rotation.x = Math.PI / 2; g.add(lip);
    const lens = mesh(new THREE.SphereGeometry(0.075, 32, 8, 0, Math.PI * 2, 0, 0.53), lensMat, 0, -0.138, 0); g.add(lens);
    const knob = mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.026, 14), rim, 0.066, -0.14, 0.012); knob.rotation.z = Math.PI / 2; g.add(knob);
    g.add(mesh(new THREE.PlaneGeometry(0.052, 0.026), plateMat(['N-8', 'REFLECTOR']), 0, -0.143, 0.0545));
  } else {
    const w = 0.088, h = 0.062, r = 0.016, s = new THREE.Shape();
    s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h);
    s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h);
    const box = new THREE.ExtrudeGeometry(s, {depth: 0.15, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.007, bevelSegments: 3, curveSegments: 6});
    box.translate(0, 0, -0.085);
    g.add(mesh(box, crinkle, 0, -0.147, 0));
    const lip = mesh(new THREE.TorusGeometry(0.043, 0.006, 10, 40), rim, 0, -0.077, -0.004); lip.rotation.x = Math.PI / 2; g.add(lip);
    g.add(mesh(new THREE.SphereGeometry(0.085, 32, 8, 0, Math.PI * 2, 0, 0.52), lensMat, 0, -0.151, -0.004));
    for (const x of [-1, 1]) {
      const dial = mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.02, 28), rim, x * 0.105, -0.145, 0.005); dial.rotation.z = Math.PI / 2; g.add(dial);
      const hub = mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.03, 8), crinkle, x * 0.117, -0.145, 0.005); hub.rotation.z = Math.PI / 2; g.add(hub);
    }
    g.add(mesh(new THREE.PlaneGeometry(0.082, 0.041), plateMat(['K-4', 'SIGHT']), 0, -0.128, 0.0735));
    for (const [x, y] of [[-0.072, -0.096], [0.072, -0.096], [-0.072, -0.196], [0.072, -0.196]]) { const b = mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.006, 6), rim, x, y, 0.074); b.rotation.x = Math.PI / 2; g.add(b); }
  }
  return g;
}

export function makeSight(camera) {
  const U = {f: uniform(V(0, 0, -1)), r: uniform(V(1, 0, 0)), u: uniform(V(0, 1, 0)), gap: uniform(0.12), k4: uniform(1), lamp: uniform(1), lead: uniform(V(0, 0, 1)), leadOn: uniform(0)};
  const unit = new THREE.Group();
  unit.position.set(0, 0, -0.42); unit.scale.setScalar(0.88);
  const geo = glassShape();
  const tint = new THREE.Mesh(geo, tintMaterial()), glow = new THREE.Mesh(geo, reticleMaterial(U));
  for (const m of [tint, glow]) { m.rotation.x = TILT; m.frustumCulled = false; unit.add(m); }
  tint.renderOrder = 20; glow.renderOrder = 21;
  const bodies = {k4: housing('k4'), n8: housing('n8')};
  unit.add(bodies.k4, bodies.n8);
  bodies.n8.visible = false;
  camera.add(unit);
  const q = new THREE.Quaternion(), e = new THREE.Euler(), p = V(0, 0, 0);
  let kind = 'k4', was = null;
  return {
    unit, uniforms: U,
    get kind() { return kind; },
    get gap() { return U.gap.value; },
    // where to shoot to hit the nearest fighter, as a direction from the gunner, or null
    get lead() { return U.leadOn.value ? U.lead.value : null; },
    update(station, battle, aim, dt, t, range = Infinity, on = true) {
      kind = KIND[station];
      bodies.k4.visible = kind === 'k4'; bodies.n8.visible = kind === 'n8';
      U.k4.value = kind === 'k4' ? 1 : 0;
      lamp.k.value = LAMPS[lamp.i][1];
      // a filament lamp on a running bomber's supply is never quite steady
      U.lamp.value = 0.92 + 0.05 * Math.sin(t * 47) + 0.03 * Math.sin(t * 13.7);
      // the guns' own line, without the shake: that is where the light is
      q.setFromEuler(e.set(aim.el, -aim.az, 0, 'YXZ'));
      U.f.value.set(0, 0, -1).applyQuaternion(q); U.r.value.set(1, 0, 0).applyQuaternion(q); U.u.value.set(0, 1, 0).applyQuaternion(q);
      // the sight is bolted to the mount and the head is not: it lags a few millimetres behind a swing
      const k = 1 - Math.exp(-9 * dt), lim = (v) => Math.max(-0.007, Math.min(0.007, v));
      const sx = was && dt > 0 ? lim((aim.az - was[0]) / dt * 0.0035) : 0, sy = was && dt > 0 ? lim((aim.el - was[1]) / dt * -0.0035) : 0;
      unit.position.x += (sx - unit.position.x) * k; unit.position.y += (sy - unit.position.y) * k;
      was = [aim.az, aim.el];
      let tgt = null, td = 1300;
      if (on) for (const en of battle.enemies) { const d = Math.hypot(...en.p); if (en.state === 'run' && d < td && (en.firing || d <= range)) { td = d; tgt = en; } }
      U.leadOn.value = tgt ? 1 : 0;
      if (tgt) { camera.getWorldPosition(p); U.lead.value.fromArray(tgt.p.map((x, i) => x + tgt.v[i] * td / 880)).sub(p).normalize(); }
      if (kind !== 'k4') return;
      const dd = dirOf(aim.az, aim.el);
      let best = null, off = 0.16;
      for (const en of battle.enemies) {
        if (en.state === 'down') continue;
        const l = Math.hypot(...en.p) || 1, a = Math.acos(Math.min(1, (en.p[0] * dd[0] + en.p[1] * dd[1] + en.p[2] * dd[2]) / l));
        if (a < off) { off = a; best = en; }
      }
      const to = best ? Math.min(0.28, Math.max(0.018, SPAN[best.kind] / Math.hypot(...best.p))) : 0.12;
      U.gap.value += (to - U.gap.value) * (1 - Math.exp(-7 * dt));
    },
  };
}
