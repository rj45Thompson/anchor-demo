// arena-props: the training room spars with a practice dummy, not with the first boss wearing a new name. A war-sized post with a straw
// sack body, a sack head with stitched eyes, a log for arms and a painted target. Built once, in the boss pivot's own space (head at y = head).
export function buildDummy(THREE, head) {
  const tex = (base, line, draw) => { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d');
    c.fillStyle = base; c.fillRect(0, 0, 256, 256); c.strokeStyle = line; c.fillStyle = line; let s = 11; draw(c, () => (s = (s * 16807) % 2147483647) / 2147483647);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const grain = tex('#8a5a32', '#4c2d17', (c, r) => { for (let i = 0; i < 90; i++) { const x = r() * 256, y = r() * 256; c.lineWidth = .6 + r() * 2.4; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + 6 - r() * 12, y + 30, x + 6 - r() * 12, y + 60, x, y + 40 + r() * 70); c.stroke(); } });
  const weave = tex('#b89a63', '#8a6f42', (c, r) => { for (let i = 0; i < 256; i += 6) { c.globalAlpha = .45; c.fillRect(i, 0, 2, 256); c.fillRect(0, i, 256, 2); } c.globalAlpha = .25; for (let i = 0; i < 500; i++) c.fillRect(r() * 256, r() * 256, 2, 7 + r() * 8); });
  const M = (map, o = {}) => new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: .12, roughness: .95, metalness: 0, ...o });
  const wood = M(grain), sack = M(weave), rope = new THREE.MeshStandardMaterial({ color: 0x5a4224, roughness: 1 }), ink = new THREE.MeshStandardMaterial({ color: 0x1c130b, roughness: 1 });
  const red = new THREE.MeshStandardMaterial({ color: 0x9c2f26, roughness: .9 }), pale = new THREE.MeshStandardMaterial({ color: 0xd9c9a0, roughness: .9 });
  const g = new THREE.Group(), add = (geo, mat, x, y, z, rz = 0, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, head + y, z); m.rotation.set(rx, 0, rz); m.castShadow = true; g.add(m); return m; };
  const lathe = (pts) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 28);
  add(new THREE.CylinderGeometry(1.05, 1.35, 22, 14), wood, 0, -20, -.6);                                                   // the post, down into the mist
  add(lathe([[0, -4.2], [2.2, -4], [3, -2], [3.2, 1], [2.9, 3], [1.6, 4], [0, 4.2]]), sack, 0, -7.4, 0);                  // the body
  add(lathe([[0, -2.3], [1.1, -2.1], [2, -.8], [2.1, .7], [1.5, 1.9], [0, 2.3]]), sack, 0, -1.2, 0);                       // the head
  add(new THREE.CylinderGeometry(.72, .82, 15, 12), wood, 0, -5.4, -1.2, Math.PI / 2);                                      // the arms
  for (const s of [-1, 1]) { add(lathe([[0, -1.3], [1.2, -1], [1.35, .6], [.9, 1.3], [0, 1.4]]), sack, s * 6.9, -5.4, -1.2, s * -Math.PI / 2); add(new THREE.TorusGeometry(.92, .2, 8, 20), rope, s * 5.9, -5.4, -1.2).rotation.y = Math.PI / 2; }
  for (const [y, r] of [[-3.4, 1.25], [-4.7, 2.5], [-9.6, 3.05]]) add(new THREE.TorusGeometry(r, .22, 8, 40), rope, 0, y, 0, 0, Math.PI / 2);
  for (const s of [-1, 1]) for (const a of [.75, -.75]) add(new THREE.BoxGeometry(1, .18, .18), ink, s * .8, -.8, 2.05, a);    // stitched eyes
  for (let i = -2; i <= 2; i++) add(new THREE.BoxGeometry(.14, .5, .14), ink, i * .34, -2, 1.85);                              // a stitched mouth
  add(new THREE.BoxGeometry(1.9, .12, .12), ink, 0, -2, 1.9);
  [[2.1, red], [1.45, pale], [.8, red]].forEach(([r, m], i) => add(new THREE.CylinderGeometry(r, r, .14, 36), m, 0, -7.2, 3.14 + i * .08, 0, Math.PI / 2));
  return g;
}
