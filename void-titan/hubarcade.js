// lobby-cabs: the arcade's machines in the town street. The list is arcade/room.js, the machines are drawn by arcade/cabinet.js and the game
// opens in arcade/overlay.js: the same three files the arcade page uses. Where they stand and how to get round them: hubcabs.js.
import {mergeParts} from './town3d.js';
import {cabinetMaker} from '../arcade/cabinet.js';
import {createGameOverlay} from '../arcade/overlay.js';
import {CAB_SIZE} from '../arcade/room.js';
import {PLACED, cabinetAt, BOSS_ID} from './hubcabs.js';

export function createStreetArcade(T, root, {onOpen, onClose, high}) {
  const make = cabinetMaker(T).make, byMat = new Map(), picks = [], screens = [];
  const glow = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    r.addColorStop(0, '#ffffffcc'); r.addColorStop(1, '#ffffff00'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c);
  })();
  const pickMat = new T.MeshBasicMaterial({colorWrite: false, depthWrite: false});
  for (const s of PLACED) {
    const {group, screen, live} = make(s.cab), boss = s.cab.id === BOSS_ID, wide = s.scale / 0.82;
    group.position.set(s.x, 0, s.z); group.scale.setScalar(s.scale); group.updateMatrixWorld(true);
    // the body parts of every machine merge into one mesh per colour; the screen and the name board stay their own
    const body = [];
    group.traverse((o) => { if (o.isMesh && !live.includes(o)) body.push(o); });
    for (const o of body) {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
      if (!byMat.has(o.material)) byMat.set(o.material, []);
      byMat.get(o.material).push(g);
    }
    for (const o of live) { o.matrixWorld.decompose(o.position, o.quaternion, o.scale); root.add(o); }
    screens.push({...screen, x: s.x});
    const pool = new T.Mesh(new T.PlaneGeometry(2.1 * wide * (boss ? 1.5 : 1), 1.7 * wide * (boss ? 1.5 : 1)), new T.MeshBasicMaterial({map: glow, color: s.cab.color, transparent: true, opacity: boss ? 0.75 : 0.4, blending: T.AdditiveBlending, depthWrite: false}));
    pool.rotation.x = -Math.PI / 2; pool.position.set(s.x, 0.065, s.z + 0.95); pool.renderOrder = 2; root.add(pool);
    const shade = new T.Mesh(new T.PlaneGeometry(2.1 * wide, 1.6 * wide), new T.MeshBasicMaterial({map: glow, color: 0x000000, transparent: true, opacity: 0.75, depthWrite: false}));
    shade.rotation.x = -Math.PI / 2; shade.position.set(s.x, 0.04, s.z); shade.renderOrder = 1; root.add(shade);
    const hit = new T.Mesh(new T.BoxGeometry(CAB_SIZE.w * s.scale, 3.3 * s.scale, CAB_SIZE.d * s.scale), pickMat); hit.position.set(s.x, 1.65 * s.scale, s.z); hit.userData.cab = s; root.add(hit); picks.push(hit);
  }
  for (const [material, list] of byMat) {
    const m = new T.Mesh(mergeParts(T, list), material); m.castShadow = high; m.receiveShadow = true; root.add(m);
  }
  const game = createGameOverlay({onOpen, onClose});
  let wait = 0, clock = 0;
  return {
    picks, game, at: cabinetAt,
    // the attract pictures move, only for the machines near enough to be seen
    tick(dt, x) {
      clock += dt; wait -= dt; if (wait > 0) return; wait = high ? 1 / 12 : 1 / 8;
      for (const s of screens) if (Math.abs(s.x - x) < 16) { s.draw(s.tex.userData.g, clock); s.tex.needsUpdate = true; }
    },
  };
}
