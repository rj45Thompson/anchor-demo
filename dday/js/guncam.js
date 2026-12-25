// The gun camera: a telephoto picture of the fighter you are aiming at, so the aircraft are seen big enough to look like what they
// are. It stays on a fighter you hit until he has gone down. Drawn into a target and laid into the frame by the post pass.
import * as THREE from 'three';
import {texture, uniform, screenUV, vec4, mix, step} from 'three/tsl';
import {dirOf} from './rules.js';
import {KIND_NAMES} from './planes.js';

// outlines(on): the bright edge that makes a far fighter stand out is made for the turret's view; this close it is a white aeroplane stuck to the real one
export function makeGunCam(renderer, scene, plate, outlines = () => {}) {
  const rt = new THREE.RenderTarget(720, 450, {type: THREE.HalfFloatType, samples: 4});
  const cam = new THREE.PerspectiveCamera(34, 1.6, 0.5, 90000);
  const rect = uniform(new THREE.Vector4(2, 2, 1, 1)), on = uniform(0);
  const caption = plate.querySelector('span');
  let subject = null, hold = 0, live = false, odd = false, drawn = null;
  const at = new THREE.Vector3(), want = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

  function choose(b, aim) {
    const d = dirOf(aim.az, aim.el);
    let best = null, score = Infinity;
    for (const e of b.enemies) {
      if (e.state === 'down') continue;
      const l = Math.hypot(...e.p) || 1, off = Math.acos(Math.min(1, (e.p[0] * d[0] + e.p[1] * d[1] + e.p[2] * d[2]) / l));
      const s = off + l / 6000;
      if (s < score) { score = s; best = e; }
    }
    return best;
  }

  return {
    ready: false, camera: cam, target: rt,
    node(color) {
      const uv = screenUV.sub(rect.xy).div(rect.zw);
      const inside = step(0, uv.x).mul(step(uv.x, 1)).mul(step(0, uv.y)).mul(step(uv.y, 1)).mul(on);
      return mix(color, vec4(texture(rt.texture, uv).rgb, 1), inside);
    },
    hitOn(id, b) {
      const e = b.enemies.find((x) => x.id === id);
      if (e && (!subject || subject.state !== 'down' || e.state === 'down')) { subject = e; hold = e.state === 'down' ? 3.4 : 1.6; }
    },
    reset() { subject = null; hold = 0; },
    update(b, aim, dt, show) {
      hold -= dt;
      if (subject && !b.enemies.includes(subject)) { if (hold > 1.2) hold = 1.2; }
      else if (!subject || hold <= 0) {
        const next = choose(b, aim);
        if (next !== subject) { subject = next; live = false; hold = 1.3; }
      }
      if (subject && hold <= 0 && !b.enemies.includes(subject)) subject = null;
      const visible = show && !!subject && this.ready;
      plate.hidden = !visible; on.value = visible ? 1 : 0;
      if (!visible) { live = false; return; }
      const r = plate.firstElementChild.getBoundingClientRect();
      rect.value.set(r.left / innerWidth, r.top / innerHeight, r.width / innerWidth, r.height / innerHeight);
      at.fromArray(subject.p);
      // off his nose quarter, a little above, close enough to read the paint
      const fwd = want.fromArray(subject.v).normalize();
      side.crossVectors(fwd, up).normalize();
      const pos = fwd.multiplyScalar(17).addScaledVector(side, 13).addScaledVector(up, 4.5).add(at);
      cam.position.copy(pos);
      cam.lookAt(at);
      live = true;
      const d = Math.round(at.length() / 10) * 10;
      const text = subject.state === 'down' ? `${KIND_NAMES[subject.kind]} · going down` : `${KIND_NAMES[subject.kind]} · ${d} m`;
      if (caption.textContent !== text) caption.textContent = text;
    },
    render() {
      if (!live) { drawn = null; return; }
      odd = !odd; if (odd && drawn === subject) return;   // every second frame is plenty for a small picture, and it draws the whole scene again
      drawn = subject;
      renderer.setRenderTarget(rt);
      const back = outlines();
      renderer.render(scene, cam);
      back?.();
      renderer.setRenderTarget(null);
    },
    get subject() { return subject; },
  };
}
