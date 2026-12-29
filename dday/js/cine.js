// The theatrical segues: the intro, the move between guns, into the cloud, out over the city, the first fighter down and the turn for home.
// A segue has its own camera and, where aircraft have to move, its own copies of them. While one plays S.mode is 'cine' and main.js's step
// returns before anything of the battle runs, so afterwards the run is exactly as it was. Any click or key skips. ?nocine turns them all off.
import {glassMat} from './combat.js';
import {seenFilm, markFilm} from './seen.js';
import {filmed} from './newsreel.js';
import * as THREE from 'three';
import {STATIONS, dirOf} from './rules.js';
import {makeMount} from './guns.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (a, b, t) => { const k = clamp01((t - a) / (b - a)); return k * k * (3 - 2 * k); };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const curve = (pts) => new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'centripetal');
const UP = V(0, 1, 0);
const look = (pos, at) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, at, UP));
const aimQuat = (az, el) => new THREE.Quaternion().setFromEuler(new THREE.Euler(el, -az, 0, 'YXZ'));

// GUNNER HOOK. The man in the top turret (models/dday-gunner.glb, Tripo: seated, faces +z, mixamorig rig, clips "gunner" and "fire").
// If the file is not there the segues play without him. sit is how tall he is from his feet to his head bone; hands is where his hands
// are put, measured from the middle of the dome with the guns at twelve o'clock.
const GUNNER = {file: '../models/dday-gunner.glb', sit: 0.9, hands: [0, 0.04, -0.34], yaw: Math.PI};
// the middle of the top turret's dome on the modelled B-17, in the ship's frame, and the box its glass fills
const DOME = [0, 1.0, -3.62], GLASS = {x: 0.74, y: 0.74, z: [-4.14, -2.55]};
async function loadGunner(holder) {
  const url = new URL(GUNNER.file, import.meta.url).href;
  const [{GLTFLoader}, {MeshoptDecoder}] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js')]);
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(url), man = gltf.scene;
  const mixer = new THREE.AnimationMixer(man), acts = {};
  for (const n of ['gunner', 'fire']) { const c = THREE.AnimationClip.findByName(gltf.animations, n); if (!c) throw new Error('the gunner has no clip called ' + n); acts[n] = mixer.clipAction(c); }
  let now = acts.gunner; now.play(); mixer.update(0);
  man.traverse((n) => { if (n.isMesh) n.frustumCulled = false; });
  man.rotation.y = GUNNER.yaw;
  const seat = new THREE.Group();
  seat.add(man);
  holder.add(seat);
  const bone = (end) => { let b = null; man.traverse((n) => { if (!b && n.isBone && n.name.endsWith(end)) b = n; }); if (!b) throw new Error('the gunner has no ' + end); return seat.worldToLocal(b.getWorldPosition(V())); };
  bone('Head'); bone('LeftHand'); bone('RightHand');
  // he is measured in his seated pose, so not until a clip has really been applied
  let fitted = false;
  function fit() {
    fitted = true;
    man.position.set(0, 0, 0);
    seat.updateWorldMatrix(true, true);
    man.scale.multiplyScalar(GUNNER.sit / bone('Head').y);
    seat.updateWorldMatrix(true, true);
    const hands = bone('LeftHand').add(bone('RightHand')).multiplyScalar(0.5);
    man.position.set(GUNNER.hands[0] - hands.x, GUNNER.hands[1] - hands.y, GUNNER.hands[2] - hands.z);
  }
  return {
    seat,
    update(dt, firing) {
      const want = firing ? acts.fire : acts.gunner;
      if (want !== now) { now.stop(); now = want; now.play(); }
      mixer.update(dt || 1e-4);
      if (!fitted) fit();
    },
  };
}

// our ship again, with the top turret's dome turned to glass so the man under it can be seen
function glassShip(own) {
  const ship = own.clone();
  ship.updateMatrixWorld(true);
  const inv = ship.matrixWorld.clone().invert(), v = V(), meshes = [];
  ship.traverse((n) => { if (n.isMesh) meshes.push(n); });
  for (const n of meshes) {
    const g = n.geometry, a = g.attributes.position, idx = g.index, m = inv.clone().multiply(n.matrixWorld);
    const count = idx ? idx.count : a.count, at = (i) => (idx ? idx.getX(i) : i), solid = [], clear = [];
    for (let i = 0; i < count; i += 3) {
      const t = [at(i), at(i + 1), at(i + 2)];
      let x = 0, y = 0, z = 0;
      for (const k of t) { v.fromBufferAttribute(a, k).applyMatrix4(m); x += v.x / 3; y += v.y / 3; z += v.z / 3; }
      (Math.abs(x) < GLASS.x && y > GLASS.y && z > GLASS.z[0] && z < GLASS.z[1] ? clear : solid).push(...t);
    }
    if (!clear.length) continue;
    const part = (list) => { const q = new THREE.BufferGeometry(); for (const [k, b] of Object.entries(g.attributes)) q.setAttribute(k, b); q.setIndex(list); q.computeBoundingSphere(); return q; };
    const mat = n.material.clone();
    Object.assign(mat, {transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide});
    const dome = new THREE.Mesh(part(clear), mat);
    dome.renderOrder = 6;
    n.geometry = part(solid);
    n.add(dome);
  }
  // the pane itself: the model has the frame painted on and nothing in it. A reflective dome of glass and three thin ribs over the man in the turret
  const cx = 0, cy = GLASS.y - 0.05, cz = (GLASS.z[0] + GLASS.z[1]) / 2, rz = (GLASS.z[1] - GLASS.z[0]) / 2;
  const pane = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), glassMat);
  pane.position.set(cx, cy, cz); pane.scale.set(GLASS.x, 0.78, rz); pane.renderOrder = 7;
  const rib = new THREE.MeshStandardMaterial({color: 0x30341f, roughness: 0.5, metalness: 0.7});
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.025, 6, 28, Math.PI), rib);
    r.rotation.y = i * Math.PI / 3; pane.add(r);
  }
  const base = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 6, 32), rib); base.rotation.x = Math.PI / 2; pane.add(base);
  ship.add(pane);
  return ship;
}

export function makeCine(o) {
  const {S, scene, camera, scenePass, post, world, storm, own, friends, fighters, combat, rounds, sound, fx, guncam, coop} = o;
  if (new URLSearchParams(location.search).has('nocine')) return {on: false, name: null, frame: () => false, render: () => false, intro() {}, swap: () => false, victory: () => false, play() {}};

  const cam = new THREE.PerspectiveCamera(54, 1, 0.05, 90000);
  scene.add(cam);
  // moonlight from the camera's shoulder, dark outside a segue: a black aeroplane in a film shot is no use
  const fill = new THREE.DirectionalLight(0xaebfe8, 0);
  scene.add(fill, fill.target);

  const css = document.createElement('style');
  css.textContent = `body.seg #hud { visibility: hidden; }
    body.seg #hud * { visibility: hidden !important; }
    body.seg.quick #touch * { visibility: visible !important; }
    body.seg #view { cursor: none; }
    #seg { position: fixed; inset: 0; z-index: 40; pointer-events: none; visibility: hidden; }
    body.seg #seg { visibility: visible; }
    #seg i { position: absolute; left: 0; right: 0; height: 9.5vh; background: #000; }
    #seg i:first-child { top: 0; } #seg i:nth-child(2) { bottom: 0; }
    #seg p { position: absolute; left: 0; right: 0; bottom: 3.1vh; text-align: center; font: 16px var(--type); letter-spacing: .2em; color: var(--paper); }
    #seg b { position: absolute; right: 2vw; top: 3.4vh; font: 400 11px var(--type); letter-spacing: .14em; color: #8d897b; }`;
  document.head.append(css);
  const ui = document.createElement('div');
  ui.id = 'seg';
  ui.innerHTML = '<i></i><i></i><p></p><b>' + (matchMedia('(pointer:coarse)').matches ? 'Tap to skip' : 'Any key to skip') + '</b>';
  document.body.append(ui);
  const [barA, barB, caption, hint] = ui.children;

  let run = null;            // the segue on screen
  let battle = null, seen = null, killAt = -1;

  // copies of aircraft, for the shots in which they bank or dive
  let stage = null; const ready = new Map();   // copies made ahead for the turn for home: made at the cut they were a freeze of 0.7 s
  // one copy of each ship for the whole visit: the renderer keeps every mesh it ever drew, so new copies for each flight stayed in memory. Used again, it shows the same detail as the ship does now
  function copyOf(src) {
    const list = (o) => { const l = []; o.traverse((n) => l.push(n)); return l; }, a = list(src); let c = ready.get(src), l = c && list(c);
    if (!c || l.length !== a.length) { c = src.clone(); ready.set(src, c); } else a.forEach((n, i) => { l[i].visible = n.visible; });
    return c;
  }
  function makeStage() {
    stage = {group: new THREE.Group(), ships: [], hid: []};
    for (const src of [own, ...friends.map((f) => f.g), ...fighters.map((f) => f.g)]) {
      if (!src.visible) continue;
      const c = copyOf(src); c.position.copy(src.position); c.quaternion.copy(src.quaternion); c.visible = true;
      stage.group.add(c);
      stage.ships.push({c, p: src.position.clone(), q: src.quaternion.clone(), ph: stage.ships.length * 1.7});
      stage.hid.push(src);
      src.visible = false;
    }
    scene.add(stage.group);
  }
  function dropStage() {
    if (!stage) return;
    scene.remove(stage.group); stage.group.clear();   // the copies are on their own again, for the next flight
    for (const s of stage.hid) s.visible = true;
    stage = null;
  }

  // the top turret seen from outside: the same guns the gunner holds, on the same pivot
  const turret = new THREE.Group();
  turret.visible = false;
  scene.add(turret);
  const gunHolder = new THREE.Group();
  turret.add(gunHolder);
  const mount = makeMount(gunHolder, {noLights: true});
  const mountRoot = gunHolder.children[0];
  for (const c of [...mountRoot.children]) if (c.isLight) mountRoot.remove(c);
  const frames = mountRoot.children.slice(2), guns = mountRoot.children.slice(0, 2);
  // from outside only the barrels show, coming out of the dome; inside, the whole mount sits on the gunner's eye
  function setMount(inside) {
    gunHolder.position.fromArray(inside ? STATIONS.top.pivot : DOME);
    mountRoot.position.set(0, inside ? 0 : 0.235, inside ? 0 : 0.2);
    mount.spread(inside ? 0.335 : 0.14);
    for (const g of guns) g.children.forEach((c, i) => { if (i === 0 || i > 6) c.visible = inside; });
  }
  const manYaw = new THREE.Group();
  manYaw.position.fromArray(DOME);
  turret.add(manYaw);
  let man = null, glass = null;
  // he is only seen in the opening flyover: START waits for him when that is about to play, otherwise he comes after it
  const introNext = seenFilm('reel') && !seenFilm('intro');
  let gunnerIn = null, gunnerSettled = false;
  const loadMan = () => (gunnerIn ??= loadGunner(manYaw).then((m) => { man = m; }, (e) => console.error('D-Day: the gunner model did not load', e)).then(() => { gunnerSettled = true; return turret; }));
  if (introNext) loadMan();

  function setTurret(az, el) {
    gunHolder.quaternion.copy(aimQuat(az, el));
    // he and his seat tip with the guns, about the same pivot, so his hands stay on the grips
    manYaw.rotation.set(el, -az, 0, 'YXZ');
  }

  function begin(name, def, then) {
    if (run) return false;
    run = {name, t: 0, then, mode: S.mode, born: performance.now(), arm: 0.45, world: null, ...def()};
    S.mode = 'cine'; S.zoom = false; if (!run.quick) S.firing = false;   // the change of guns: a trigger that is held stays held
    fill.intensity = run.light ?? 1.3;
    caption.textContent = run.text || '';
    hint.hidden = !!run.quick;
    document.body.classList.add('seg'); document.body.classList.toggle('quick', !!run.quick);
    guncam.update(battle || o.battle(), S.aim[S.station], 0, false);
    document.querySelector('#fade').style.opacity = 0;
    pose(0);
    return true;
  }
  function finish() {
    const r = run;
    if (!r) return;
    run = null;
    r.end?.();
    dropStage();
    turret.visible = false;
    if (glass?.parent) { scene.remove(glass); own.visible = true; }
    fill.intensity = 0;
    document.body.classList.remove('seg', 'quick');
    camera.visible = true;
    S.mode = 'play';
    r.then?.();
    // the mouse needs a click or a key to be taken back: without it the run waits on the standing-by card
    setTimeout(() => { if (S.mode === 'play' && !document.pointerLockElement && !S.pad && !document.body.classList.contains('touch')) o.pause(); }, 500);   // S.pad: played on a controller, the mouse is not needed
  }

  function pose(dt) {
    const r = run, t = Math.min(r.t, r.len);
    cam.fov = 46;
    r.shot(t, dt);
    if (cam.aspect !== innerWidth / innerHeight) cam.aspect = innerWidth / innerHeight;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    fill.position.copy(cam.position).add(V(-30, 60, 0));
    fill.target.position.copy(cam.position).add(V(0, 0, -40).applyQuaternion(cam.quaternion));
    fill.target.updateMatrixWorld();
    const bars = (r.quick ? 0.55 : 1) * Math.min(r.open ? 1 : ease(0, 0.35, t), 1 - ease(r.len - 0.4, r.len, t));
    barA.style.transform = `translateY(${(bars - 1) * 100}%)`;
    barB.style.transform = `translateY(${(1 - bars) * 100}%)`;
    caption.style.opacity = (ease(0.3, 0.9, t) * (1 - ease(Math.min(r.len - 0.8, 3.6), Math.min(r.len - 0.2, 4.4), t))).toFixed(2);
  }

  // ---- the shots. Each returns {len, shot(t, dt), ...}: shot places the camera for second t.
  function playerView() {
    if (coop.on) { const g = coop.gunners[0]; return {pos: V(...STATIONS[g.id].pivot), az: g.aim.az, el: g.aim.el, fov: 58}; }
    return {pos: V(...STATIONS[S.station].pivot), az: S.aim[S.station].az, el: S.aim[S.station].el, fov: S.fov};
  }

  function intro() {
    const end = playerView(), piv = V(...DOME), qEnd = aimQuat(end.az, end.el);
    const sweep = curve([[176, 66, -205], [128, 53, -128], [76, 34, -70], [18, 17, -48], [-24, 8.5, -27], [-19, 6.2, -16]]);
    const eyes = curve([[96, 42, -112], [84, 36, -86], [20, 10, -42], [0, 1, -12], [0, 1, -6], [...DOME]]);
    let fired = 0, gunT = 0;
    if (man) {
      if (!glass) glass = glassShip(own);
      scene.add(glass); own.visible = false;
    }
    const aimAt = (t) => {
      // out to starboard for the first burst, round to port for the second, then onto the gunner's own aim
      const settle = ease(7.4, 9.0, t), az = 1.05 + 0.28 * Math.sin(t * 2.1) - 1.75 * ease(5.45, 6.15, t);
      return [az * (1 - settle) + end.az * settle, (0.42 + 0.14 * Math.sin(t * 1.9)) * (1 - settle) + end.el * settle];
    };
    const m = V(), d = V();
    return {
      len: 10.4, rate: 2.6, open: true, text: 'Keep her flying until the bombs drop',
      shot(t, dt) {
        const [az, el] = aimAt(t);
        setTurret(az, el);
        turret.visible = true;
        const firing = (t > 4.3 && t < 5.5) || (t > 6.1 && t < 7.25);
        gunT -= dt;
        if (firing && gunT <= 0 && dt > 0) {
          gunT = 1 / 13; fired++;
          mount.fired(); sound.gun();
          mountRoot.updateWorldMatrix(true, false);
          for (const s of [-1, 1]) {
            m.set(s * 0.14, -0.235, -1.8).applyMatrix4(mountRoot.matrixWorld);
            d.set(0, 0, -1).applyQuaternion(gunHolder.quaternion);
            rounds.spawn(m, d, fired % 2 === 0);
          }
        }
        mount.update(dt, firing ? 0.35 : 0.1);
        rounds.view = null; rounds.update(dt, null);
        if (t < 4) {
          const u = t / 4, k = u + 0.55 * u * (1 - u);
          cam.position.copy(sweep.getPoint(k));
          cam.quaternion.copy(look(cam.position, eyes.getPoint(k)));
          cam.fov = 48;
        } else {
          // closing on the turret, then round behind the man in it
          const a = ease(4, 6.1, t), b = ease(5.9, 8.7, t);
          const bearing = -0.99 + 0.39 * a + (end.az - Math.PI + 0.6) * b;
          const dist = 22.6 + (6.2 - 22.6) * a + (4.2 - 6.2) * b;
          const rise = 5.2 + (2.1 - 5.2) * a + (1.75 - 2.1) * b;
          const out = V(Math.sin(bearing) * dist, rise, -Math.cos(bearing) * dist).add(piv);
          const at = piv.clone().add(V(0, 0.15 + 0.75 * b, -1.2 * b));
          const p = ease(8.6, 10.15, t);
          cam.position.copy(out).lerp(end.pos, p);
          cam.quaternion.copy(look(cam.position, at)).slerp(qEnd, ease(8.3, 9.9, t));
          cam.fov = 46 + (end.fov - 46) * p;
        }
        const near = cam.position.distanceTo(end.pos);
        setMount(near < 1.5);
        for (let i = 0; i < frames.length; i++) frames[i].visible = i === 1 && near < 0.75;
        if (man) { man.seat.visible = near > 1.5; man.update(dt, firing); }
      },
      end() { rounds.live.length = 0; rounds.update(0, null); },
    };
  }

  function swap(from, to, a0) {
    const p0 = V(...STATIONS[from].pivot), p3 = V(...STATIONS[to].pivot);
    const out = (p) => V(-25, p.y < 0 ? -9 : p.y + 4.5, p.z + (p.z > 10 ? 5 : 0));
    const path = new THREE.CubicBezierCurve3(p0, out(p0), out(p3), p3);
    const q0 = aimQuat(a0.az, a0.el), end = playerView(), q3 = aimQuat(end.az, end.el);
    return {
      len: 0.95, quick: true, arm: 0.2, light: 1.1,
      shot(t) {
        const u = ease(0, 0.95, t);
        cam.position.copy(path.getPoint(u));
        const mid = look(cam.position, V(0, 0, (p0.z + p3.z) / 2)), turn = Math.sin(Math.PI * u) ** 0.6;
        cam.quaternion.copy(q0).slerp(q3, ease(0.25, 0.75, u)).slerp(mid, turn);
        cam.fov = end.fov + 8 * Math.sin(Math.PI * u);
      },
    };
  }

  function dive() {
    makeStage();
    const t0 = battle.t;
    return {
      len: 4.3, text: 'Going down through it', light: 1.5,
      shot(t) {
        const u = t / 4.3, dive = ease(0.2, 1.7, t);
        for (const s of stage.ships) {
          s.c.position.copy(s.p); s.c.position.y -= 85 * u * u * u;
          s.c.quaternion.copy(s.q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.2 * dive, 0, Math.sin(t * 0.8 + s.ph) * 0.03)));
        }
        cam.position.set(-78 + 26 * u, 44 - 30 * u - 30 * u * u * u, 66 - 34 * u);
        cam.quaternion.copy(look(cam.position, V(2, -6 - 14 * u - 80 * u * u * u, -42)));
        run.world = {battle: {t: t0 + (171.6 - t0) * ease(0, 0.97, u), phase: 'run', phaseT: 0}, mode: 'play'};
      },
    };
  }

  function city() {
    return {
      len: 4.3, text: 'Under the cloud · The rail yards', light: 1.6,
      shot(t) {
        const u = ease(0, 4.3, t);
        cam.position.set(19 - 9 * u, 13.5 - 5 * u, 50 - 17 * u);
        cam.quaternion.copy(look(cam.position, V(-30 + 24 * u, -105 - 55 * u, -700)));
        cam.fov = 50;
        run.world = {battle: {t: 229 + 9 * u, phase: 'run', phaseT: 0}, mode: 'play'};
      },
    };
  }

  function kill(e) {
    const ghost = {id: -1944, kind: e.kind, hp: 0, p: [...e.p], v: [...e.v], state: 'down', fallT: e.fallT, firing: false, ph: e.ph};
    const fake = {enemies: [ghost], squad: battle.squad};
    const v0 = V(...e.v);
    if (v0.lengthSq() < 1) v0.set(0, 0, 1);
    const fwd = v0.clone().setY(0).normalize();
    if (!fwd.lengthSq()) fwd.set(0, 0, 1);
    const side = V().crossVectors(fwd, UP);
    let blown = false;
    return {
      len: 2.6, arm: 0.7, light: 1.8,
      shot(t, dt) {
        if (!blown) {
          ghost.v[1] -= 34 * dt;
          ghost.fallT += dt * 0.55;
          for (let k = 0; k < 3; k++) ghost.p[k] += ghost.v[k] * dt * 0.8;
        }
        if (!blown && t > 2.1) { blown = true; combat.boom(ghost.p, 7); sound.boom(120); fake.enemies = []; }
        combat.update(fake, dt);
        combat.puffs(dt);
        const u = t / 2.6, at = V(...ghost.p);
        const back = 1 + 0.9 * ease(1.8, 2.3, t);
        cam.position.copy(at).add(V().addScaledVector(fwd, -24 + 16 * u).addScaledVector(side, 16 + 8 * u).add(V(0, 8 - 3 * u, 0)).multiplyScalar(back));
        cam.quaternion.copy(look(cam.position, at));
        cam.fov = 42;
      },
      end() { combat.update(battle, 0); },
    };
  }

  function victory() {
    combat.clear(); combat.update(battle, 0);
    makeStage();
    const b0 = battle, centre = V(-620, 0, 0), spin = new THREE.Quaternion();
    return {
      len: 5.3, text: 'Course three-four-zero · Home', light: 2.6,
      shot(t) {
        const u = t / 5.3, yaw = 0.8 * ease(0.05, 1.15, u), bank = 0.5 * ease(0.02, 0.3, u);
        spin.setFromAxisAngle(UP, yaw);
        for (const s of stage.ships) {
          s.c.position.copy(s.p).sub(centre).applyQuaternion(spin).add(centre);
          s.c.quaternion.copy(spin).multiply(s.q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, bank + Math.sin(t * 0.7 + s.ph) * 0.025)));
        }
        // off our starboard bow, falling behind her as she comes round and away
        const us = stage.ships[0].c.position, swing = new THREE.Quaternion().setFromAxisAngle(UP, yaw * (0.75 - 0.35 * u));
        cam.position.set(58 + 30 * u, 24 + 26 * u, -66 + 150 * ease(0.1, 1, u)).applyQuaternion(swing).add(us);
        cam.quaternion.copy(look(cam.position, V(-26, -8, -20).applyQuaternion(swing).add(us)));
        cam.fov = 50;
        run.world = {battle: {t: b0.t, phase: 'won', phaseT: b0.phaseT + t}, mode: 'cine'};
      },
    };
  }

  // ---- skipping. Keys and clicks are taken before the game hears them.
  const armed = () => run && (performance.now() - run.born) / 1000 > run.arm;
  addEventListener('keydown', (e) => {
    if (!run || e.code === 'KeyM') return;
    if (run.quick) { if (!e.repeat) finish(); return; }   // the change of guns ends at any press, and the press counts: FIRE was dead until it was pressed again
    e.stopImmediatePropagation(); e.preventDefault();
    if (!e.repeat && armed()) finish();
  }, true);
  for (const type of ['mousedown', 'pointerdown']) addEventListener(type, (e) => {
    if (!run || (type === 'pointerdown' && e.pointerType !== 'touch')) return;
    if (run.quick) { if (!document.pointerLockElement) o.lock(); finish(); return; }
    e.stopImmediatePropagation();
    if (!armed()) return;
    if (!document.pointerLockElement) o.lock();
    finish();
  }, true);
  document.addEventListener('pointerlockchange', () => {
    if (!run || document.pointerLockElement) return;
    finish();
    if (S.mode === 'play') o.pause();
  });

  let padWas = true;
  function watch() {
    const b = o.battle();
    if (b !== battle) { battle = b; seen = new Set(); killAt = -1; }
    if (S.mode !== 'play' || coop.on || b.phase !== 'run' || S.moving > 0 || b.guard) return false;   // the guard ship's story never leaves the turret
    if (b.kills > 0 && !seen.has('kill')) {
      if (killAt < 0) killAt = S.t + 0.3;
      else if (S.t >= killAt) {
        const e = b.enemies.filter((x) => x.state === 'down').sort((x, y) => x.fallT - y.fallT)[0];
        seen.add('kill');
        if (e && e.fallT < 1.5) return begin('kill', () => kill(e));
      }
    }
    // a clock that has jumped well past a moment has missed it
    if (!seen.has('storm') && b.t >= 150) { seen.add('storm'); if (b.t < 165) return begin('storm', dive); }
    if (!seen.has('city') && b.t >= 226) { seen.add('city'); if (b.t < 250) return begin('city', city); }
    return false;
  }

  return {
    get on() { return !!run; },
    get name() { return run?.name || null; },
    get t() { return run?.t || 0; },
    camera: cam, finish,
    // for the play script: hold the segue on screen at a given second
    seek(t) { if (!run) return; const step = 1 / 30; run.hold = true; while (run.t + step < t) { run.t += step; pose(step); } },
    frame(dt) {
      if (!run && !watch()) return false;
      const pad = [...(navigator.getGamepads?.() || [])].find(Boolean);
      const down = !!pad && [0, 1, 2, 3, 9].some((i) => pad.buttons[i]?.pressed);
      if (down && !padWas && armed()) { padWas = down; finish(); return false; }
      padWas = down;
      const rdt = (run.rate && dt > 0 ? Math.max(dt, S.rawDt || 0) : dt) * (run.rate || 1);   // the opening flyover runs on real time: on a slow machine it took 9 s instead of 4
      if (!run.hold) run.t += rdt;
      if (run.t >= run.len) { finish(); return S.mode !== 'play'; }
      pose(run.hold ? 0 : rdt);
      const w = run.world;
      const shown = w ? w.battle : battle, night = world.update(S.t + run.t, dt, shown, w ? w.mode : 'cine', storm.flash);
      storm.update(dt, {mode: 'cine'}, shown, night, sound, combat);
      fx?.update(run.hold ? 0 : dt, cam);
      return true;
    },
    render() {
      if (!run) return false;
      // the gunner's own things step aside one by one and his lights stay: hiding the whole camera took its lamps out of the scene, and another number of lights makes
      // the renderer rebuild every material (a freeze of 2 to 3 s going into each film shot and again coming out)
      const shown = camera.children.filter((c) => c.visible && !c.userData.keepVisible);
      for (const c of shown) c.visible = false;
      storm.frame(1);
      scenePass.camera = cam;
      post.render();
      scenePass.camera = camera;
      for (const c of shown) c.visible = true;
      return true;
    },
    // for the warm-up: the gunner (only if the flyover is next) and the carved glass ship, so their shaders compile before the intro needs them
    ready: introNext ? loadMan() : null,
    late: () => [loadMan()],   // gives back the turret he sits in
    ahead() { return [own, ...friends.map((f) => f.g), ...fighters.map((f) => f.g)].filter((s) => s.visible).map((s) => () => copyOf(s)); },   // one at a time: all at once was the same freeze, only earlier
    prepare() { if (!glass) glass = glassShip(own); return glass; },
    intro() {
      if (!gunnerSettled || seenFilm('intro') || filmed()) return;   // straight after the newsreel nobody waits for a second film: the flyover opens the next visit instead
      // the intro film plays once per device; a repeat visit is on the guns at once
      markFilm('intro');
      battle = o.battle(); seen = new Set(); killAt = -1;
      begin('intro', intro);
    },
    // true if the change of guns is being filmed (and is already made)
    swap(id) {
      if (coop.on) return false;
      const from = S.station, a0 = {...S.aim[from]};
      o.setStation(id);
      battle = o.battle();
      return begin('swap', () => swap(from, id, a0));
    },
    victory(then) {
      battle = o.battle();
      if (coop.on || battle.phase !== 'won') return false;
      return begin('victory', victory, then);
    },
    play(name, then) {
      battle = o.battle();
      const defs = {intro, storm: dive, city, victory, kill: () => kill(battle.enemies.find((x) => x.state === 'down'))};
      begin(name, defs[name], then);
    },
  };
}
