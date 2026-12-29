// The Camera Room (12-29): the beach of Saltwater Slam (partyroom.js draws the sand, the sea, the plank deck and the stands) with the games that really open the camera
// in play on its half circle. THIS FILE adds what only this room has: a closed crate with a wooden COMING SOON plate on every free place of the arc, and the dark corner
// where Don't Move stands (horror does not stand beside the children's games): a pool of dark on the sand, a red lamp and a night umbrella.
// ADD A GAME = ONE LINE, in puzzleroom.js: put its cabinet id in CAMERA_IDS. It takes the first free place and one crate goes away (CAMERA_SOON counts them).
// Only models the repo owns (brawler/models/props, arcade/decor); the plates, the dark pool and the glow are flat pictures drawn here.
const M = (p) => new URL('../' + p, import.meta.url).href;
export async function dressCamera({T, live, loadOnce, stand, PLACED, SOON}) {
  const jobs = [];
  // the COMING SOON plate: planks, dark letters, our own look (no name of a game that does not exist yet)
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 170; const g = cv.getContext('2d');
  g.fillStyle = '#d9b27a'; g.fillRect(0, 0, 512, 170); for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#cfa56c' : '#e0bb86'; g.fillRect(0, i * 34, 512, 31); }
  g.strokeStyle = '#6a4524'; g.lineWidth = 10; g.strokeRect(5, 5, 502, 160); g.fillStyle = '#3a2410'; g.font = '900 82px "Space Grotesk", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('COMING SOON', 256, 90, 470);
  const plate = new T.CanvasTexture(cv); plate.colorSpace = T.SRGBColorSpace; plate.anisotropy = 4;
  const plateM = new T.MeshLambertMaterial({map: plate}), plateG = new T.PlaneGeometry(1.05, 0.35);
  jobs.push(loadOnce(M('brawler/models/props/crate.glb')).then((got) => { for (const s of SOON) {
    const o = stand(got.scene, 1.0, s.x, s.z, 0); live.add(o);   // small, and turned to the player (the camera looks down the room): the plate is on its front
    const p = new T.Mesh(plateG, plateM); p.position.set(s.x, 0.62, s.z + 0.62); p.rotation.x = -0.35; live.add(p);
  } }));
  // Don't Move's dark corner: a hut behind the cabinet, a pool of night on the sand round them, and a red lamp
  const dm = PLACED.find((s) => s.cab && s.cab.id === 'severance');
  if (dm) {
    const night = document.createElement('canvas'); night.width = night.height = 256; const n = night.getContext('2d'), r = n.createRadialGradient(128, 128, 20, 128, 128, 126);
    r.addColorStop(0, 'rgba(2,1,8,.92)'); r.addColorStop(0.62, 'rgba(2,1,8,.84)'); r.addColorStop(1, 'rgba(4,2,12,0)'); n.fillStyle = r; n.fillRect(0, 0, 256, 256);
    const dark = new T.Mesh(new T.PlaneGeometry(13, 13), new T.MeshBasicMaterial({map: new T.CanvasTexture(night), transparent: true, depthWrite: false, fog: false}));
    dark.rotation.x = -Math.PI / 2; dark.position.set(dm.x, 0.24, dm.z + 0.6); dark.renderOrder = 4; live.add(dark);
    const red = document.createElement('canvas'); red.width = red.height = 128; const q = red.getContext('2d'), rg = q.createRadialGradient(64, 64, 2, 64, 64, 62);
    rg.addColorStop(0, 'rgba(255,40,30,.8)'); rg.addColorStop(1, 'rgba(255,40,30,0)'); q.fillStyle = rg; q.fillRect(0, 0, 128, 128);
    const lamp = new T.Mesh(new T.PlaneGeometry(5.6, 5.6), new T.MeshBasicMaterial({map: new T.CanvasTexture(red), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false}));
    lamp.rotation.x = -Math.PI / 2; lamp.position.set(dm.x, 0.26, dm.z + 1.4); lamp.renderOrder = 5; live.add(lamp);
    jobs.push(loadOnce(M('volley/models/parasol.glb')).then((got) => { const o = stand(got.scene, 3.0, dm.x + 1.7, dm.z - 0.4, dm.yaw); o.traverse((m) => { if (m.isMesh && m.material && m.material.color) { m.material = m.material.clone(); m.material.color.multiplyScalar(0.3); } }); live.add(o); }));   // a night umbrella over the corner
  }
  if (dm) {   // its name on a dark plate over the cabinet, readable from the way in
    const nc = document.createElement('canvas'); nc.width = 512; nc.height = 170; const w = nc.getContext('2d'); w.fillStyle = '#16080c'; w.fillRect(0, 0, 512, 170); w.strokeStyle = '#8a1a1e'; w.lineWidth = 10; w.strokeRect(5, 5, 502, 160);
    w.fillStyle = '#ff3b30'; w.font = '900 86px "Space Grotesk", system-ui, sans-serif'; w.textAlign = 'center'; w.textBaseline = 'middle'; w.fillText("DON'T MOVE", 256, 90, 470);
    const np = new T.Mesh(new T.PlaneGeometry(2.4, 0.8), new T.MeshBasicMaterial({map: new T.CanvasTexture(nc), fog: false})); np.position.set(dm.x, 4.0, dm.z + 0.2); np.rotation.x = -0.25; live.add(np);
  }
  await Promise.all(jobs.map((j) => j.catch((e) => console.error('camera room piece:', e))));
  return null;
}
