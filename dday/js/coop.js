// Two gunners in one bomber, on one big screen: the top turret on the left, the tail on the right. A phone that scans the QR code
// is a gamepad (our PhonePad relay); a seat with no phone is the mouse and keyboard at the PC.
import { PHONEPAD_RELAY } from '../../gameui/relay-url.js';
import * as THREE from 'three';
import {texture, screenUV, vec2, vec4, select, abs} from 'three/tsl';
import {STATIONS, clampAim, slew, dirOf, newGun, stepGun, GUN, guardGun} from './rules.js';
import {makeMount} from './guns.js';
import {makeSight} from './sight.js';
import {workJam, workEasy, dirFrom, PATH, CLUTCH} from './jam.js';

const RELAY = PHONEPAD_RELAY;
export const SEATS = ['top', 'tail'];

// what a gunner with a jammed gun is told, in the few words his plate has room for
function jamText(m, phone, plain) {
  if (plain) return `JAMMED: hold ${phone ? 'FIRE' : 'SHIFT'}`;
  if (!m || m.pedal < CLUTCH.in && m.step < PATH.length) return `JAMMED · hold ${phone ? 'FIRE' : 'SHIFT'}`;
  if (m.step >= PATH.length) return `JAMMED · let go of ${phone ? 'FIRE' : 'SHIFT'}`;
  const d = PATH[m.step].dir;
  return `JAMMED · ${phone ? 'stick ' + d : {down: 'S', right: 'D'}[d]}`;
}

export function makeCoop(renderer, scene, masked, sound, guard = () => false) {
  let phones = null, on = false, gunners = [], post = null, targets = null;
  const dir = new THREE.Vector3(), muzzle = new THREE.Vector3(), v = new THREE.Vector3();
  const hud = document.querySelector('#coopHud');

  function build() {
    targets = [0, 1].map(() => new THREE.RenderTarget(16, 16, {type: THREE.HalfFloatType, samples: 4}));
    post = new THREE.PostProcessing(renderer);
    const left = texture(targets[0].texture, screenUV.mul(vec2(2, 1))), right = texture(targets[1].texture, screenUV.mul(vec2(2, 1)).sub(vec2(1, 0)));
    const both = select(screenUV.x.lessThan(0.5), left, right);
    post.outputNode = select(abs(screenUV.x.sub(0.5)).lessThan(0.0015), vec4(0.04, 0.04, 0.03, 1), both);
    gunners = SEATS.map((id, seat) => {
      const camera = new THREE.PerspectiveCamera(58, 1, 0.05, 90000);
      scene.add(camera);
      const mount = makeMount(camera);
      mount.setStation(id);
      mount.spread(0.215);
      const sight = makeSight(camera);
      return {id, seat, camera, mount, sight, aim: null, want: null, gun: null, kills: 0, shake: 0, firing: false, masked: false, el: hud.children[seat]};
    });
    api.hideViews();
  }
  const pad = (seat) => (phones ? phones.pads.get(seat) : null);

  const api = {
    get on() { return on; },
    get gunners() { return gunners; },
    get phones() { return phones; },
    // opens the room and draws its QR code; changed() is told whenever a phone comes or goes
    async open(canvas, changed) {
      if (!phones) {
        const {PhonePad} = window.__ddayPhonePad ? {PhonePad: window.__ddayPhonePad} : await import(`${RELAY}/phonepad-host.js`);
        phones = await PhonePad.start({relay: RELAY, layout: 'pad', seats: 2, labels: {b0: 'Fire', b3: 'Change gun', b7: 'Fire'}, onJoin: changed, onLeave: changed});
        phones.overlay?.hide?.();
      }
      phones.drawQR(canvas, 6);
      return phones.code;
    },
    close() { phones?.close(); phones = null; },
    connected: () => SEATS.map((_, i) => !!pad(i)?.connected),
    start() {
      if (!post) build();
      on = true;
      for (const g of gunners) {
        g.id = SEATS[g.seat];   // first: the last run may have ended in the ball
        const [az, el] = g.id === 'top' ? [0, 20 * Math.PI / 180] : STATIONS.tail.home;
        g.mount.setStation(g.id);
        const guns = {[g.id]: newGun(STATIONS[g.id].ammo), ball: newGun(STATIONS.ball.ammo)};
        Object.assign(g, {aim: {az, el}, want: {az, el}, guns, gun: guns[g.id], held3: false, kills: 0, shake: 0, firing: false});
      }
      document.body.classList.add('coop');
    },
    stop() { on = false; document.body.classList.remove('coop'); api.hideViews(); },
    hideViews() { for (const g of gunners) for (const c of g.camera.children) if (!c.userData.keepVisible) c.visible = false; },
    // the seat the mouse drives: the first one with no phone in it
    mouseSeat() { return gunners.find((g) => !pad(g.seat)?.connected) || null; },
    mouseAim(dx, dy) {
      const g = api.mouseSeat();
      if (g) Object.assign(g.want, clampAim(STATIONS[g.id], g.want.az + dx, g.want.el - dy));
    },
    // the guard ship carried a second turret on her back and more guns below: both gunners are put on the ship in trouble, a little apart
    face(at) {
      gunners.forEach((g, i) => { g.guns[at.gun] ||= newGun(STATIONS[at.gun].ammo); g.id = at.gun; g.gun = g.guns[at.gun]; g.mount.setStation(at.gun); g.aim = clampAim(STATIONS[at.gun], at.az + (i ? 0.12 : -0.12), at.el); g.want = {...g.aim}; });
    },
    // down into the ball and back: one gunner at a time may have it
    swap(g) {
      const next = guard() ? (g.id === 'ball' ? 'top' : 'ball') : g.id === 'ball' ? SEATS[g.seat] : gunners.some((o) => o.id === 'ball') ? null : 'ball';
      if (!next) return;
      g.guns[next] ||= newGun(STATIONS[next].ammo);
      g.id = next; g.gun = g.guns[next]; g.mount.setStation(next);
      const [az, el] = STATIONS[next].home;
      g.aim = {az, el}; g.want = {az, el};
    },
    shots: () => gunners.reduce((n, g) => n + Object.values(g.guns).reduce((m, q) => m + q.shots * 2, 0), 0),
    shake(n) { for (const g of gunners) g.shake = Math.max(g.shake, n); },
    // a buzz in the hand: one seat for a kill, both when the ship is hit
    buzz(ms, seat = null) {
      for (const g of gunners) if (on && (seat === null || g.seat === seat)) pad(g.seat)?.vibrationActuator?.playEffect('dual-rumble', {duration: ms});
    },
    credit(owner) { if (gunners[owner]) gunners[owner].kills++; },
    step(dt, flying, mouseFire, held, rounds, sound, battle) {
      const mine = api.mouseSeat();
      for (const g of gunners) {
        const p = pad(g.seat), change = p?.connected ? !!p.buttons[3]?.pressed : g === mine && held.has('KeyQ');
        if (change && !g.held3 && flying) api.swap(g);
        g.held3 = change && (flying || g.held3);   // a press while the ship is not flying (a segue, a phase change) is not lost: it counts when she is flying again
        const st = STATIONS[g.id];
        let trigger = false, clutch = false, lx = 0, ly = 0;
        if (p?.connected) {
          const ax = (i) => (Math.abs(p.axes[i] || 0) > 0.12 ? p.axes[i] : 0);
          let x = ax(0) || ax(2), y = ax(1) || ax(3);
          // jammed: FIRE is the clutch, and while it is down the stick is the lever
          clutch = g.gun.locked && [0, 1, 2, 5, 7].some((b) => p.buttons[b]?.pressed);
          if (clutch && !battle.guard) { lx = x; ly = y; x = y = 0; }
          Object.assign(g.want, clampAim(st, g.want.az + x * Math.abs(x) * 2.4 * dt, g.want.el - y * Math.abs(y) * 1.7 * dt));
          trigger = [0, 1, 2, 5, 7].some((b) => p.buttons[b]?.pressed);
        } else if (g === mine) {
          let kx = (held.has('KeyD') || held.has('ArrowRight') ? 1 : 0) - (held.has('KeyA') || held.has('ArrowLeft') ? 1 : 0);
          let ky = (held.has('KeyW') || held.has('ArrowUp') ? 1 : 0) - (held.has('KeyS') || held.has('ArrowDown') ? 1 : 0);
          if (g.gun.locked) {
            clutch = held.has('ShiftLeft') || held.has('ShiftRight');
            if (!battle.guard) { lx = kx; ly = -ky; kx = ky = 0; }
          }
          if (kx || ky) Object.assign(g.want, clampAim(st, g.want.az + kx * 1.9 * dt, g.want.el + ky * 1.3 * dt));
          trigger = mouseFire;
        }
        if (!g.gun.locked) g.armed = true;
        else if (flying && battle.guard) { if (workEasy(g.gun, !p?.connected && clutch, trigger, dt, sound)) api.buzz(200, g.seat); }
        else if (flying) {
          if (Math.max(Math.abs(lx), Math.abs(ly)) < 0.3) g.armed = true;
          const dir = g.armed ? dirFrom(lx, ly, 0.6) : null;
          if (dir) g.armed = false;
          if (workJam(g.gun, clutch, dir, dt, sound)) api.buzz(200, g.seat);
          else if (g.gun.jam.last === 'grind' && dir) api.buzz(120, g.seat);
        }
        g.aim = clampAim(st, ...Object.values(slew(g.aim, g.want, st.slew, dt)));
        g.firing = trigger && flying;
        g.masked = g.firing && masked(g.id, g.aim);
        const fired = stepGun(g.gun, g.firing && !g.masked, dt, battle.guard ? guardGun(battle.t) : GUN);
        const c = g.camera, j = g.shake * 0.0022;
        c.position.fromArray(st.pivot);
        c.rotation.set(g.aim.el + (Math.random() - 0.5) * j, -g.aim.az + (Math.random() - 0.5) * j, 0, 'YXZ');
        c.updateMatrixWorld();
        if (fired) {
          g.mount.fired(); sound.gun(); g.shake = Math.max(g.shake, 1);
          for (let n = 0; n < fired; n++) for (const s of [-1, 1]) {
            muzzle.set(s * 0.335, -0.235, -1.8).applyMatrix4(c.matrixWorld);
            v.set((Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 2.4, -320).applyMatrix4(c.matrixWorld);
            dir.subVectors(v, muzzle).normalize();
            rounds.spawn(muzzle, dir, (g.gun.shots + n) % GUN.tracerEvery === 0, g.seat);
          }
        }
        g.shake *= Math.exp(-14 * dt);
        g.mount.update(dt, g.gun.heat);
        g.sight.update(g.id, battle, g.aim, dt, performance.now() / 1000);
        const who = p?.connected ? 'Phone ' + (g.seat + 1) : g === mine ? 'Mouse, Q changes gun' : 'Waiting for a phone';
        const text = g.gun.locked ? jamText(g.gun.jam, p?.connected, !!battle.guard) : `${st.name} · ${who}`, el = g.el;
        if (el.children[0].textContent !== text) el.children[0].textContent = text;
        const count = `${String(g.gun.ammo).padStart(4, '0')} rounds · ${g.kills} down`;
        if (el.children[1].textContent !== count) el.children[1].textContent = count;
        el.children[2].firstElementChild.style.transform = `scaleX(${g.gun.heat.toFixed(3)})`;
        el.classList.toggle('hot', g.gun.locked);
      }
    },
    render() {
      const size = renderer.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(2, Math.round(size.x / 2));
      for (const g of gunners) {
        const t = targets[g.seat];
        if (t.width !== w || t.height !== size.y) { t.setSize(w, size.y); g.camera.aspect = w / size.y; g.camera.updateProjectionMatrix(); }
        for (const o of gunners) for (const c of o.camera.children) if (!c.userData.keepVisible) c.visible = o === g;
        renderer.setRenderTarget(t);
        renderer.render(scene, g.camera);
      }
      renderer.setRenderTarget(null);
      post.render();
    },
  };
  return api;
}
