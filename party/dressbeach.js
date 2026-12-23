// The Party Room beach festival as one light block for a room (no stage.js, no minigame code).
//   import { dressBeach } from '../party/dressbeach.js';
//   const beach = await dressBeach({ T: THREE, live: (fn) => ticks.push(fn), add: (o) => scene.add(o), load: (url) => gltfLoader.loadAsync(url) });
// A room of 22 m x 14 m: x -11..11, z -7..7, the back wall at z -7, the open side at z +7. Everything is added with add(); live(fn) gets fn(t, dt) every frame
// (crowd jumps, sea bobs). Returns { group, cheer(seconds), size }. Models and textures load only when this is called (volley/art + volley/models, about 0.95 MB).
// Cost: about 150k triangles, 14 draw calls (crowd, sea and bunting are instanced), no shadow maps, no lights of its own except one hemisphere light if light !== false.
const U = (p) => new URL('../volley/' + p, import.meta.url).href;

export async function dressBeach({ T, live, add, load, light = true, mood = 'day' }) {
  const rnd = (() => { let s = 21; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const tl = new T.TextureLoader(), tex = (p) => new Promise((ok) => tl.load(U(p), (t) => { t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; ok(t); }, undefined, () => ok(null)));
  const names = ['bleachers', 'palm-tree', 'parasol', 'spectator-man', 'spectator-woman'];
  const [sand, sea, sheet, ...g] = await Promise.all([tex('art/sand.webp'), tex('art/sea.webp'), tex('art/sponsor-boards-6-on-one-sheet.webp'), ...names.map((n) => load(U('models/' + n + '.glb')).catch(() => null))]);
  const meshOf = (src) => { if (!src) return null; let m = null; src.scene.updateMatrixWorld(true); src.scene.traverse((o) => { if (o.isMesh && !m) m = o; }); if (!m) return null; const geo = m.geometry.clone(); geo.applyMatrix4(m.matrixWorld); return { geo, material: m.material }; };
  const M = {}; names.forEach((n, i) => { M[n] = meshOf(g[i]); });
  const grp = new T.Group(); add(grp);
  const pal = mood === 'night' ? { sand: 0x8f9ad0, sea: [0x6f7ab2, 0x1b4690, 0x22508f], hemi: [0xc8d0ff, 0x6a64b0, 1.2] } : { sand: 0xffffff, sea: [0x2fb8cf, 0x25a9c4, 0x3ec6d6], hemi: [0xfff3d6, 0xe8b978, 1.45] };
  if (light) { const h = new T.HemisphereLight(pal.hemi[0], pal.hemi[1], pal.hemi[2]); grp.add(h); }
  // sand floor
  if (sand) sand.repeat.set(11, 7);
  const floor = new T.Mesh(new T.PlaneGeometry(22, 14), new T.MeshLambertMaterial({ color: pal.sand, map: sand })); floor.rotation.x = -Math.PI / 2; grp.add(floor);
  // the sea along the left side: a strip of cubes that bob (instanced)
  const cols = 14, rows = 3, water = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial({ map: sea }), cols * rows), wd = [], c = new T.Color(); water.frustumCulled = false;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { wd.push({ x: -11.5 + j * 1.4, z: -6.5 + i * 1, k: rnd() * 6 }); water.setColorAt(j * cols + i, c.set(j === 0 ? 0xeafffb : pal.sea[(i + j) % 3])); }
  grp.add(water);
  // bleachers without the awning, along the back wall, and the crowd standing on them
  const crowd = [];
  if (M.bleachers) {
    const flat = M.bleachers.geo.clone().rotateY(-Math.PI / 2).toNonIndexed(), pos = flat.attributes.position, keep = [];
    for (let t = 0; t < pos.count; t += 3) if ((pos.getY(t) + pos.getY(t + 1) + pos.getY(t + 2)) / 3 < 0.745) keep.push(t, t + 1, t + 2);
    const seats = new T.BufferGeometry(); for (const [nm, a] of Object.entries(flat.attributes)) { const out = new Float32Array(keep.length * a.itemSize); keep.forEach((v, i) => { for (let j = 0; j < a.itemSize; j++) out[i * a.itemSize + j] = a.array[v * a.itemSize + j]; }); seats.setAttribute(nm, new T.BufferAttribute(out, a.itemSize)); }
    const n = 4, w = 18 / n, sc = w / 0.9, stands = new T.Group(); grp.add(stands);
    for (let i = 0; i < n; i++) { const o = new T.Mesh(seats, M.bleachers.material); o.position.set(-9 + w * (i + 0.5), 0, -6.15); o.scale.set(sc, sc * 0.68, sc); stands.add(o); }
    stands.updateMatrixWorld(true);
    const ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0), lists = [[], []];
    for (let row = 0; row < 2; row++) for (let j = 0; j < 26; j++) { const q = { x: -9 + j * 0.7 + (row % 2) * 0.35, y: 0.6, z: -5.2 - row * 0.9, k: rnd() * 6, hop: 0.6 + rnd() * 0.7, size: 1.3 + rnd() * 0.2, turn: (rnd() - 0.5) * 0.7 }; ray.set(new T.Vector3(q.x, 9, q.z), down); const h = ray.intersectObject(stands, true)[0]; if (h) q.y = h.point.y; lists[rnd() < 0.5 ? 0 : 1].push(q); }
    const CLOTH = ['smoothstep(1.15, 1.5, max(c.g, c.b) / max(c.r, 0.004))', 'smoothstep(0.55, 0.65, c.g / max(c.r, 0.004)) * (1.0 - smoothstep(0.25, 0.4, c.b / max(c.g, 0.004)))'];
    ['spectator-man', 'spectator-woman'].forEach((nm, k) => { const m = M[nm]; if (!m || !lists[k].length) return; const geo = m.geo.clone().rotateY(-Math.PI / 2), mat = m.material.clone();
      mat.onBeforeCompile = (sh) => { sh.vertexShader = 'attribute float aHue;\nvarying float vHue;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHue = aHue;'); sh.fragmentShader = 'varying float vHue;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n{ vec3 c = diffuseColor.rgb; float cloth = ${CLOTH[k]}; vec3 ax = vec3(0.57735); vec3 turned = c * cos(vHue) + cross(ax, c) * sin(vHue) + ax * dot(ax, c) * (1.0 - cos(vHue)); diffuseColor.rgb = mix(c, max(turned, vec3(0.0)), cloth); }`); };
      mat.customProgramCacheKey = () => 'dressbeach' + k; geo.setAttribute('aHue', new T.InstancedBufferAttribute(Float32Array.from(lists[k], () => rnd() * Math.PI * 2), 1));
      const im = new T.InstancedMesh(geo, mat, lists[k].length); im.frustumCulled = false; grp.add(im); crowd.push([im, lists[k]]); });
  }
  // ad boards in front of the stands (the painted sponsor sheet)
  if (sheet) for (let i = 0; i < 4; i++) { const t = sheet.clone(); t.repeat.set(1, 1 / 6); t.offset.set(0, (5 - i) / 6); t.needsUpdate = true; const b = new T.Mesh(new T.PlaneGeometry(4.2, 0.95), new T.MeshBasicMaterial({ map: t })); b.position.set(-6.5 + i * 4.3, 0.5, -4.6); grp.add(b); }
  // plank signs (canvas text, no files)
  const sign = (txt, x, y, z, ry = 0) => { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const x2 = cv.getContext('2d'); x2.fillStyle = '#b98a55'; x2.fillRect(0, 0, 512, 128); x2.strokeStyle = '#5a3a1c'; x2.lineWidth = 8; x2.strokeRect(4, 4, 504, 120); x2.fillStyle = '#fff7e0'; x2.strokeStyle = '#3a2112'; x2.lineWidth = 8; x2.font = '700 64px Impact,sans-serif'; x2.textAlign = 'center'; x2.textBaseline = 'middle'; x2.strokeText(txt, 256, 68, 480); x2.fillText(txt, 256, 68, 480);
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; const m = new T.Mesh(new T.PlaneGeometry(3.2, 0.8), new T.MeshBasicMaterial({ map: t })); m.position.set(x, y, z); m.rotation.y = ry; grp.add(m); const post = new T.Mesh(new T.BoxGeometry(0.15, y, 0.15), new T.MeshLambertMaterial({ color: 0x6a4a2a })); post.position.set(x, y / 2, z - 0.05); post.rotation.y = ry; grp.add(post); return m; };
  sign('PARTY ROOM', 0, 2.6, -4.2); sign('GAMES THIS WAY', 6.5, 1.5, 3.5, -0.5);
  // bunting across the back: flags and bulbs, instanced
  const flags = new T.InstancedMesh(new T.ConeGeometry(0.22, 0.5, 3).rotateX(Math.PI), new T.MeshLambertMaterial(), 36), bulbs = new T.InstancedMesh(new T.SphereGeometry(0.1, 8, 6), new T.MeshBasicMaterial({ toneMapped: false }), 36), o3 = new T.Object3D(), cc = [0xff5a3c, 0x2f9bff, 0xffd23a, 0x3ddc84, 0xff9ad0];
  for (let i = 0; i < 36; i++) { const t = i / 35, x = -10 + t * 20, y = 4.4 - 0.5 * Math.sin(((t * 3) % 1) * Math.PI); o3.position.set(x, y, -4.0); o3.updateMatrix(); flags.setMatrixAt(i, o3.matrix); flags.setColorAt(i, c.set(cc[i % 5])); o3.position.set(x + 0.28, y + 0.35, -4.0); o3.updateMatrix(); bulbs.setMatrixAt(i, o3.matrix); bulbs.setColorAt(i, c.set(mood === 'night' ? 0xffb84a : cc[(i + 2) % 5])); }
  grp.add(flags, bulbs);
  // palms and parasols
  const put = (m, x, z, s, ry, y0 = 0) => { if (!m) return; const o = new T.Mesh(m.geo, m.material); o.position.set(x, y0, z); o.scale.setScalar(s); o.rotation.y = ry; grp.add(o); };
  put(M['palm-tree'], -9.6, -4.6, 6.6, 0.4); put(M['palm-tree'], 9.6, -4.8, 7.2, 2.5); put(M['palm-tree'], 9.8, 4.2, 5.6, 1.4); put(M.parasol, 7.4, -1.6, 3.5, 2.4, -0.35); put(M.parasol, -6.2, 3.8, 3.5, 0.6, -0.35);
  // life
  const dm = new T.Object3D(); let cheer = 0;
  live((t, dt) => {
    cheer = Math.max(0, cheer - dt);
    wd.forEach((q, i) => { dm.position.set(q.x, -0.2 + Math.sin(t * 1.5 + q.k + q.z * 0.3) * 0.12, q.z); dm.scale.set(1.4, 0.8, 1); dm.updateMatrix(); water.setMatrixAt(i, dm.matrix); }); water.instanceMatrix.needsUpdate = true;
    crowd.forEach(([im, list]) => { list.forEach((q, i) => { const bob = Math.abs(Math.sin(t * (cheer > 0 ? 7 : 1.8) * q.hop + q.k)) * (cheer > 0 ? 0.5 : 0.07); dm.position.set(q.x, q.y + bob, q.z); dm.rotation.set(0, q.turn, 0); dm.scale.setScalar(q.size); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); }); im.instanceMatrix.needsUpdate = true; });
    dm.rotation.set(0, 0, 0);
  });
  return { group: grp, cheer: (s = 2) => { cheer = s; }, size: { x: [-11, 11], z: [-7, 7] } };
}
