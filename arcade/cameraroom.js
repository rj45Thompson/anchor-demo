// The Camera room (12-29): a small TV studio of the 80s arcade. Two round stages with a big machine each (machines.js builds the machines: the mole machine
// of Whomp Hollow and the claw machine of Grab Night), light stands on both sides, a lit truss over them, a big bulb frame in the middle of the back wall that
// shows the games' pictures, a sofa and palms in one corner and the way back to the hall with a sign that says where the other camera games went.
// Only models the repo owns (decor/, party/shared/models/lo, dragrace/models); the floor discs, the light pools and the sign's plate are drawn here.
const M = (p) => new URL('../' + p, import.meta.url).href;
export async function dressCamera({T, V, live, high, HALL, place, loadOnce, stand, PLACED}) {
  const glowT = new T.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, '#fff'); r.addColorStop(0.55, '#fff8'); r.addColorStop(1, '#fff0'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return c; })());
  const pool = (w, c, x, z, o = 0.5) => { const m = new T.Mesh(new T.PlaneGeometry(w, w), new T.MeshBasicMaterial({map: glowT, color: c, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false, fog: false})); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.03, z); m.renderOrder = 2; live.add(m); return m; };
  const tl = new T.TextureLoader(), ticks = [], jobs = [];
  const stages = PLACED.filter((s) => s.cab && (s.cab.id === 'whomp' || s.cab.id === 'grabnight'));
  const hue = {whomp: 0xff9a2e, grabnight: 0xff4fa8};
  // the stages: the champion dais, flattened to a round plate, the machine on its back half
  jobs.push(loadOnce(M('arcade/decor/champion-dais.glb')).then((got) => { for (const s of stages) {
    const d = got.scene.clone(true), b = new T.Box3().setFromObject(d), k = 4.0 / (b.max.x - b.min.x), g = new T.Group();
    d.scale.set(k, k * 0.32, k); d.position.set(-(b.max.x + b.min.x) / 2 * k, -b.min.y * k * 0.32, -(b.max.z + b.min.z) / 2 * k); d.traverse((n) => { if (n.isMesh) { n.castShadow = high; n.receiveShadow = high; } });
    g.add(d); g.position.set(s.x + Math.sin(s.yaw) * 1.2, 0, s.z + Math.cos(s.yaw) * 1.2); g.rotation.y = s.yaw; live.add(g);
    pool(6.4, hue[s.cab.id], g.position.x, g.position.z + 0.1, 0.42);
  } }));
  // light stands OUTSIDE each stage (the middle ones stood before the big screen), turned to it
  jobs.push(loadOnce(M('dragrace/models/track-light-pole.glb')).then((got) => { for (const s of stages) for (const k of [s.x < 0 ? -1 : 1]) {
    const px = s.x + k * 3.0 + Math.sin(s.yaw) * 0.8, pz = s.z + 0.6, o = stand(got.scene, 3.4, px, pz, s.yaw + Math.PI + k * 0.5); live.add(o);
    pool(2.6, hue[s.cab.id], px - k * 1.0, pz + 0.4, 0.22);
  } }));
  // the truss over both stages
  jobs.push(loadOnce(M('arcade/decor/ceiling-truss-lights.glb')).then((got) => { const t = got.scene.clone(true), b = new T.Box3().setFromObject(t), k = 11 / (b.max.x - b.min.x);
    t.scale.setScalar(k); t.position.set(-(b.max.x + b.min.x) / 2 * k, 6.0 - (b.max.y + b.min.y) / 2 * k, -4.9 - (b.max.z + b.min.z) / 2 * k); live.add(t); }));
  // the bulb frame in the middle of the back wall: it shows the pictures of the room's games, one after the other
  const pics = ['whomp', 'grabnight'].map((n) => { const t = tl.load(M('arcade/ui/cam-' + n + '.webp')); t.colorSpace = T.SRGBColorSpace; return t; });
  jobs.push(loadOnce(M('party/shared/models/lo/w-scoreboard-frame.glb')).then((got) => {
    const o = stand(got.scene, 2.9, 0, HALL.back + 0.35, -Math.PI / 2); o.position.y = 1.0; live.add(o);
    const w = 2.35, h = w * 0.75, mats = pics.map((t) => new T.MeshBasicMaterial({map: t, transparent: true, opacity: 0, fog: false, toneMapped: false}));
    mats.forEach((m, i) => { const p = new T.Mesh(new T.PlaneGeometry(w, h), m); p.position.set(0, 1.0 + 2.9 * 0.5, HALL.back + 0.62 + i * 0.002); live.add(p); });
    ticks.push((t) => { const u = (t % 10) / 10, k = u < 0.4 ? 0 : u < 0.5 ? (u - 0.4) * 10 : u < 0.9 ? 1 : 1 - (u - 0.9) * 10; mats[0].opacity = 1; mats[1].opacity = k; });   // 4 s one picture, 1 s fade, 4 s the other, 1 s back
    pool(7.5, 0xff8ad0, 0, HALL.back + 2.2, 0.28);
  }));
  // the corner: sofa, pillow, palms
  place('lounge-couch-set', 1.15, 8.2, 0, -3.4, -0.7);
  place('../party/shared/models/lo/pillow', 0.55, 8.35, 0.5, -3.5, -1.0);
  place('../party/shared/models/lo/w-palm-tree', 3.2, 9.3, 0, -5.4, 0.4);
  place('../party/shared/models/lo/w-palm-tree', 2.6, 7.6, 0, -5.8, -0.3);
  // the neon on the walls
  place('neon-wall-piece', 1.7, -HALL.x + 0.35, 3.1, -1.5, Math.PI / 2);
  place('neon-wall-piece', 1.7, HALL.x - 0.35, 3.1, -1.5, -Math.PI / 2);
  // the sign at the way out: where the other camera games went
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 384; const g = cv.getContext('2d');
  g.fillStyle = '#1a1230'; g.fillRect(0, 0, 1024, 384); g.strokeStyle = '#f0cd7a'; g.lineWidth = 12; g.strokeRect(14, 14, 996, 356);
  g.fillStyle = '#f0cd7a'; g.beginPath(); g.moveTo(40, 192); g.lineTo(190, 80); g.lineTo(190, 150); g.lineTo(290, 150); g.lineTo(290, 234); g.lineTo(190, 234); g.lineTo(190, 304); g.closePath(); g.fill();
  g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = '900 96px "Space Grotesk", system-ui, sans-serif'; g.fillText('PARTY ROOM', 330, 130, 650);
  g.fillStyle = '#ff9bd6'; g.font = '800 70px "Space Grotesk", system-ui, sans-serif'; g.fillText('RIM RIOT', 330, 235, 650); g.fillText('RING ROLL', 330, 315, 650);
  const st = new T.CanvasTexture(cv); st.colorSpace = T.SRGBColorSpace; st.anisotropy = 8;
  const sign = new T.Mesh(new T.PlaneGeometry(4.6, 1.72), new T.MeshBasicMaterial({map: st, fog: false})); sign.position.set(-HALL.x + 0.06, 3.0, 2.0); sign.rotation.y = Math.PI / 2; sign.name = 'camera-door-sign'; live.add(sign);
  await Promise.all(jobs.map((j) => j.catch((e) => console.error('camera room piece:', e))));
  return (t) => { for (const f of ticks) f(t); };
}
