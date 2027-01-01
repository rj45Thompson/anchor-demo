// Party Room: places of their own for single games, in place of the beach. A game names one with place: 'farm' | 'harbour' | 'bedroom' | 'mine'.
//   PLACES[id] = { mood, models: { name: url }, build({ T, S, root, M, D, LW, rnd, ctex, put, fans }) -> tick(t, dt, cheer) or nothing }
//   D: the field's back edge (z -D), LW: its width; the ground is y -0.6. The camera looks down, so there is no horizon: what counts stands between z -D-1 and -D-16.
// Everything code-made goes into one merged mesh per place; the models are the ones other games here already use.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeHarbour } from '../kit/harbour.js';
const U = (p) => new URL('../' + p, import.meta.url).href, G = -0.6;

// a bag of painted shapes that becomes one mesh
function bag(T) { const list = [], c = new T.Color(), add = (g, hex, foot = 1) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.computeBoundingBox(); const p = g.attributes.position, y0 = g.boundingBox.min.y, h = Math.max(0.01, g.boundingBox.max.y - y0), a = new Float32Array(p.count * 3); c.set(hex); for (let i = 0; i < p.count; i++) { const k = foot + (1 - foot) * Math.min(1, (p.getY(i) - y0) / h); a[i * 3] = c.r * k; a[i * 3 + 1] = c.g * k; a[i * 3 + 2] = c.b * k; } g.setAttribute('color', new T.BufferAttribute(a, 3)); list.push(g); };
  return { add, box: (w, h, d, x, y, z, hex, ry = 0, foot = 1, rz = 0) => add(new T.BoxGeometry(w, h, d).rotateZ(rz).rotateY(ry).translate(x, y + h / 2, z), hex, foot), cyl: (r0, r1, h, x, y, z, hex, n = 12, foot = 1) => add(new T.CylinderGeometry(r0, r1, h, n).translate(x, y + h / 2, z), hex, foot), roll: (r, w, x, y, z, hex, ry = 0) => add(new T.CylinderGeometry(r, r, w, 14).rotateZ(Math.PI / 2).rotateY(ry).translate(x, y + r, z), hex, 0.75),
    mesh(mat) { const m = new T.Mesh(mergeGeometries(list), mat || new T.MeshLambertMaterial({ vertexColors: true })); list.forEach((g) => g.dispose()); m.receiveShadow = true; m.castShadow = false; return m; } }; }
const floor = (T, root, map, rx, rz, color = 0xffffff, z = 0) => { map.wrapS = map.wrapT = T.RepeatWrapping; map.repeat.set(rx, rz); map.anisotropy = 4; const m = new T.Mesh(new T.PlaneGeometry(90, 60), new T.MeshLambertMaterial({ map, color })); m.rotation.x = -Math.PI / 2; m.position.set(0, G, z); m.receiveShadow = true; root.add(m); return m; };
// a frame for the title sign, other than the beach's scoreboard; w x h is the picture
const frame = (b, w, h, y, z, wood, edge, post = true) => { const t = 0.34; b.box(w + 2 * t, h + 2 * t, 0.3, 0, y - h / 2 - t, z - 0.2, wood); for (const k of [-1, 1]) { b.box(t, h + 2 * t, 0.5, k * (w / 2 + t / 2), y - h / 2 - t, z, edge); b.box(w + 2 * t, t, 0.5, 0, y + k * (h / 2 + t / 2) - t / 2, z, edge); if (post) b.box(0.5, y - G, 0.5, k * w * 0.36, G, z - 0.45, wood, 0, 0.7); } };

export const PLACES = {
  // HURDLE HOP: the village sports day on a meadow
  farm: { mood: { sky: ['#6fc4f0', '#bfe8ee', '#e9f6c8'], hemi: [0xf4fbe0, 0x8fb060, 1.5], sun: [0xfff0c0, 2.3], fog: 0xc4e8d8 }, sign: [0x9a6a3c, 0xfaf0d8],
    models: { scarecrow: U('whomp/models/farm-scarecrow.glb'), trees: U('whomp/models/broadleaf-trees.glb'), stump: U('whomp/models/stump-and-log.glb'), bushes: U('ogtd/assets/models/low/bushes-and-mushrooms.glb') },
    build({ T, S, root, D, LW, rnd, ctex, put, fans }) {
      const grass = ctex(256, 256, (x) => { for (let j = 0; j < 2; j++) { x.fillStyle = j ? '#79bb4c' : '#83c554'; x.fillRect(0, j * 128, 256, 128); } for (let i = 0; i < 700; i++) { x.fillStyle = ['#6dae43', '#94d163', '#619e3c'][i % 3]; const u = rnd() * 256, v = rnd() * 256; x.fillRect(u, v, 2, 4 + rnd() * 4); } for (let i = 0; i < 26; i++) { x.fillStyle = i % 3 ? '#fff8e0' : '#ffd84a'; x.fillRect(rnd() * 254, rnd() * 254, 4, 4); } });
      floor(T, root, grass, 16, 10.6);
      const b = bag(T), W = LW / 2 + 9;
      // a white fence behind the track, the crowd behind it, some on bales
      for (let x = -W; x <= W; x += 2.2) b.box(0.26, 1.35, 0.26, x, G, -D - 1.1, 0xfaf6e8, 0, 0.8); for (const y of [0.05, 0.5]) b.box(W * 2, 0.2, 0.12, 0, y - 0.25, -D - 1.02, 0xfaf6e8);
      const seats = []; for (let x = -W + 1; x < W - 1; x += 3.4 + rnd()) { const z = -D - 3.1 - rnd() * 0.7, ry = (rnd() - 0.5) * 0.5; b.box(2.3, 0.95, 1.2, x, G, z, 0xe6bd55, ry, 0.72); for (const k of [-0.55, 0.55]) b.box(0.1, 0.97, 1.23, x + Math.cos(ry) * k, G, z - Math.sin(ry) * k, 0xb4553c, ry); for (const k of [-0.55, 0.55]) if (rnd() < 0.8) seats.push({ x: x + Math.cos(ry) * k, y: G + 0.95, z: z - Math.sin(ry) * k, sit: rnd() < 0.7, s: 1.42, ry }); }
      for (let x = -W + 1; x < W - 1; x += 1.25) if (rnd() < 0.62) seats.push({ x: x + (rnd() - 0.5) * 0.4, y: G, z: -D - 2 + (rnd() - 0.5) * 0.3, s: 1.42, ry: (rnd() - 0.5) * 0.5 });
      const crowd = fans(seats);
      // the red barn, the silo, the white farmhouse
      const bz = -D - 11.5, barn = (x, w, h, d, wall, roof) => { b.box(w, h, d, x, G, bz - d / 2, wall, 0, 0.75); for (const k of [-1, 1]) b.box(w * 0.62, 0.3, d + 0.8, x + k * w * 0.27, G + h + w * 0.155 - 0.15, bz - d / 2, roof, 0, 1, -k * 0.55); const tri = new T.Shape([new T.Vector2(-w / 2, 0), new T.Vector2(w / 2, 0), new T.Vector2(0, w * 0.31)]); b.add(new T.ExtrudeGeometry(tri, { depth: d, bevelEnabled: false }).translate(x, G + h, bz - d), wall); };
      barn(-W * 0.62, 7, 4.2, 6, 0xc8432f, 0x5d4a44); b.box(2.9, 3, 0.14, -W * 0.62, G, bz + 0.05, 0xfaf0dc); for (const k of [-1, 1]) { b.box(1.24, 2.7, 0.2, -W * 0.62 + k * 0.67, G, bz + 0.07, 0xb23a28); b.box(0.16, 2.9, 0.24, -W * 0.62 + k * 0.67, G, bz + 0.08, 0xfaf0dc, 0, 1, k * 0.4); } b.box(1.2, 1.1, 0.14, -W * 0.62, G + 3.7, bz + 0.05, 0x3a2b28); b.cyl(1.35, 1.35, 6.4, -W * 0.62 + 5.4, G, bz - 2.6, 0xd8dbd6, 16, 0.8); b.add(new T.SphereGeometry(1.4, 16, 8, 0, 6.3, 0, 1.57).translate(-W * 0.62 + 5.4, G + 6.4, bz - 2.6), 0xb5452f);
      barn(W * 0.64, 5.6, 3.6, 5, 0xfaf2dc, 0x4c7f9c); b.box(1.1, 2.1, 0.14, W * 0.64 + 1.3, G, bz + 0.05, 0x3f7f9c); for (const k of [-1.5, -0.2]) { b.box(1.05, 1.05, 0.12, W * 0.64 + k, G + 1.1, bz + 0.05, 0xffffff); b.box(0.8, 0.8, 0.16, W * 0.64 + k, G + 1.22, bz + 0.05, 0x7cc0dc); }
      // rows of corn and of cabbages between the crowd and the farm, bunting over the fence
      for (let r = 0; r < 3; r++) for (let x = -W - 3; x < W + 3; x += 0.95) { if (Math.abs(x) < 4.4) continue; const z = -D - 6 - r * 1.5, h = 1.3 + rnd() * 0.6; b.box(0.34, h, 0.34, x + rnd() * 0.3, G, z, r % 2 ? 0x5da03c : 0x6bb048, rnd(), 0.6); b.box(0.9, 0.16, 0.2, x + 0.1, G + h * 0.5, z, 0x7cc255, rnd() * 3); if (rnd() < 0.7) b.box(0.24, 0.5, 0.24, x + 0.1, G + h, z, 0xf6cd4a, 0, 0.8); }
      for (let x = -W; x < W; x += 0.62) { const k = ((x + W) % 7) / 7; b.add(new T.ConeGeometry(0.24, 0.5, 3).rotateX(Math.PI).translate(x, 3 - Math.sin(k * Math.PI) * 0.7, -D - 4.6), [0xff5a3c, 0x2f9bff, 0xffd23a, 0xffffff][Math.round((x + W) / 0.62) % 4]); } for (let x = -W; x <= W + 0.1; x += 7) b.cyl(0.1, 0.13, 3.8, x, G, -D - 4.7, 0x9a6a3c, 8);
      root.add(b.mesh());
      put('trees', -LW / 2 - 3.6, -D - 3.4, 5.4, 0.3); put('trees', LW / 2 + 3.8, -D - 4.2, 6, 2.1); put('trees', 3, -D - 15.5, 6.2, 1); put('scarecrow', LW / 2 + 2.4, -D + 0.5, 3.5, -0.35); put('stump', -LW / 2 - 2.6, -D + 1.6, 1.2, 0.5); put('bushes', LW / 2 + 2.9, 2.4, 1.5, 0); put('bushes', -LW / 2 - 3, 3.4, 1.4, 2);
      return crowd; } },

  // MAGNET GRAB: the harbour quay at dusk, the magnets hang on a crane
  harbour: { mood: { sky: ['#5a5aa8', '#e08a8a', '#ffd49a'], hemi: [0xffe6d0, 0x8a80b0, 1.4], sun: [0xffcf9a, 2.1], sunPos: [-9, 11, 10], fog: 0xd89aa0 }, sign: [0x37516e, 0xffc23a],
    models: { barrel: U('whomp/models/barrel.glb') },
    build({ T, S, root, D, LW, rnd, ctex, put, fans }) {
      floor(T, root, ctex(256, 256, (x) => { x.fillStyle = '#8f8a86'; x.fillRect(0, 0, 256, 256); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { x.fillStyle = ['#a59f98', '#9b958f', '#aea8a0', '#959089'][(rnd() * 4) | 0]; x.fillRect(((i * 64 + (j % 2) * 32) % 256) + 2, j * 64 + 2, 60, 60); if (j % 2 && i === 3) x.fillRect(-30, j * 64 + 2, 60, 60); } }), 11, 7.3);
      const h = makeHarbour(T, mergeGeometries, { x0: -30, x1: 30, z: -23, haze: [0xe8a8a0, 0.14] }); h.group.position.set(2, G - 0.1, 14.5 - D); root.add(h.group); h.glow.emissiveIntensity = 0.9;
      const b = bag(T), w = LW / 2;
      // the crane: two striped legs, a beam over the four lanes, a cabin
      if (!S.pt) { const x1 = w + 0.4; for (const k of [-1, 1]) { for (let i = 0; i < 8; i++) b.box(0.55, 0.85, 0.55, k * x1, G + i * 0.85, -1.2, i % 2 ? 0x2b2f3a : 0xffc23a); b.box(1.5, 0.35, 2.4, k * x1, G, -1.2, 0x37516e); } for (let i = 0; i < 22; i++) b.box(x1 * 2 / 22, 0.5, 0.6, -x1 + (i + 0.5) * x1 * 2 / 22, 5.9, -1.2, i % 2 ? 0x2b2f3a : 0xffc23a); }
      // stacked containers left and right, a yellow line along the quay, bollards
      const con = (x, y, z, L, c, ry = 0) => { b.box(L, 2, 2, x, y, z, c, ry, 0.8); for (let i = 0; i < L / 0.5 - 1; i++) { const u = -L / 2 + 0.5 + i * 0.5; b.box(0.13, 1.7, 2.1, x + Math.cos(ry) * u, y + 0.15, z - Math.sin(ry) * u, new T.Color(c).multiplyScalar(0.78).getHex(), ry); } };
      con(-w - 3.8, G, -D - 0.8, 5, 0x2f8fb8, 0.12); con(-w - 3.6, G + 2, -D - 0.9, 5, 0xe2572f, 0.05); con(w + 4, G, -D - 0.6, 5, 0x3f9a62, -0.1); con(w + 3.7, G + 2, -D - 0.8, 5, 0xe8b02e, -0.16); con(-w - 5, G, 1.2, 4, 0xe8b02e, 1.4); con(w + 5.2, G, 1, 4, 0xd0487a, 1.7);
      b.box(60, 0.03, 0.3, 0, G, D + 0.9, 0xffd23a); for (let x = -w - 5; x <= w + 5; x += 3.6) { b.cyl(0.26, 0.32, 0.6, x, G, D + 1.6, 0x2b2f3a, 10); b.cyl(0.4, 0.4, 0.16, x, G + 0.6, D + 1.6, 0x2b2f3a, 10); }
      const seats = []; for (let x = -w - 1; x < w + 1; x += 1.3) if (rnd() < 0.7) seats.push({ x: x + (rnd() - 0.5) * 0.4, y: G + 0.02, z: -D - 1.7 - (rnd() < 0.4 ? 1.1 : 0) - rnd() * 0.3, s: 1.42, ry: (rnd() - 0.5) * 0.6 });
      root.add(b.mesh()); put('barrel', w + 2.2, 2.6, 1.5, 0.4); put('barrel', w + 3.3, 1.7, 1.5, 2); put('barrel', -w - 2.3, 2.4, 1.5, 1);
      // the water in front of the quay
      const sea = new T.Mesh(new T.PlaneGeometry(90, 14, 1, 1), new T.MeshLambertMaterial({ color: 0x2f6f96 })); sea.rotation.x = -Math.PI / 2; sea.position.set(0, G + 0.02, D + 2.2 + 7); root.add(sea);
      const cap = new T.InstancedMesh(new T.BoxGeometry(1.5, 0.03, 0.12), new T.MeshLambertMaterial({ color: 0x9fd0dc }), 40), o = new T.Object3D(), at = [...Array(40)].map(() => [(rnd() - 0.5) * 34, D + 2.8 + rnd() * 9, rnd() * 6]); cap.frustumCulled = false; root.add(cap);
      const crowd = fans(seats); return (t, dt, cheer) => { crowd(t, dt, cheer); at.forEach(([x, z, k], i) => { o.position.set(x + Math.sin(t * 0.6 + k) * 0.5, G + 0.05, z); o.scale.set(0.6 + 0.4 * Math.sin(t * 1.3 + k), 1, 1); o.updateMatrix(); cap.setMatrixAt(i, o.matrix); }); cap.instanceMatrix.needsUpdate = true; }; } },

  // PILLOW ROYALE: a child's bedroom at night, the toys watch
  bedroom: { mood: { sky: ['#2a2350', '#3a2f66', '#4a3a78'], hemi: [0xffe6d2, 0x8a6ab0, 1.35], sun: [0xffdcae, 1.9], sunPos: [8, 12, 8], fog: 0x3a2f66 }, sign: [0x8a5a34, 0xffd9a0],
    models: { bear: U('arcade/play3d/models/prize-bear.glb'), cat: U('arcade/play3d/models/prize-cat.glb'), dino: U('arcade/play3d/models/prize-dino.glb'), robot: U('arcade/play3d/models/prize-robot.glb'), duck: U('arcade/play3d/models/prize-duck.glb') },
    build({ T, S, root, D, LW, rnd, ctex, put }) {
      floor(T, root, ctex(512, 256, (x) => { for (let j = 0; j < 4; j++) { const off = rnd() * 512; for (let i = 0; i < 3; i++) { x.fillStyle = ['#c08a58', '#b57f4e', '#c99462', '#ab7646'][(rnd() * 4) | 0]; x.fillRect((off + i * 171) % 512, j * 64, 172, 62); x.fillRect((off + i * 171) % 512 - 512, j * 64, 172, 62); } x.fillStyle = '#8a5c36'; x.fillRect(0, j * 64 + 62, 512, 2); } for (let i = 0; i < 120; i++) { x.fillStyle = 'rgba(110,70,38,.28)'; x.fillRect(rnd() * 512, rnd() * 256, 20 + rnd() * 50, 1.5); } }), 9, 12);
      const wz = -D - 5.6, wall = new T.Mesh(new T.PlaneGeometry(60, 18), new T.MeshLambertMaterial({ map: ctex(256, 256, (x) => { x.fillStyle = '#5f6fc0'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#6c7ccc'; for (let i = 0; i < 4; i++) x.fillRect(i * 64, 0, 32, 256); x.fillStyle = '#ffe9a8'; for (let i = 0; i < 8; i++) { const cx = 16 + (i % 4) * 64, cy = 40 + (i >> 2) * 128 + (i % 2) * 56; x.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 4 : 10, a = k * Math.PI / 5 - Math.PI / 2; x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } x.fill(); } }) })); wall.material.map.wrapS = wall.material.map.wrapT = T.RepeatWrapping; wall.material.map.repeat.set(12, 3.6); wall.position.set(0, G + 9, wz); wall.receiveShadow = true; root.add(wall);
      const b = bag(T), w = Math.max(6.4, LW / 2 + 1.4); b.box(60, 0.9, 0.2, 0, G, wz + 0.1, 0xfaf2e4); b.box(60, 0.14, 0.3, 0, G + 0.9, wz + 0.12, 0xffffff);
      // the window with the moon left, a shelf with books right, the bed's foot end behind the ring
      const win = (x, y) => { b.box(4.4, 3.8, 0.2, x, y, wz + 0.1, 0x18204e); for (const k of [-1, 1]) { b.box(0.3, 4.2, 0.4, x + k * 2.2, y - 0.2, wz + 0.2, 0xfaf2e4); b.box(4.7, 0.3, 0.4, x, y + 1.75 + k * 1.95, wz + 0.2, 0xfaf2e4); b.box(1.3, 5, 0.3, x + k * 3, y - 0.8, wz + 0.45, 0xff8a7a, 0, 0.8); b.box(0.5, 5, 0.34, x + k * 2.75, y - 0.8, wz + 0.5, 0xffa596, 0, 0.8); } b.box(0.18, 3.8, 0.3, x, y, wz + 0.2, 0xfaf2e4); b.box(4.4, 0.18, 0.3, x, y + 1.8, wz + 0.2, 0xfaf2e4); };
      win(-w - 1.4, 2.4); const mo = new T.Mesh(new T.CircleGeometry(0.62, 24), new T.MeshBasicMaterial({ color: 0xfff1b8 })); mo.position.set(-w - 0.4, 5.1, wz + 0.24); root.add(mo); for (let i = 0; i < 9; i++) { const s = new T.Mesh(new T.PlaneGeometry(0.1, 0.1), new T.MeshBasicMaterial({ color: 0xffffff })); s.position.set(-w - 3.3 + (i * 1.37) % 3.8, 2.7 + (i * 0.83) % 3.2, wz + 0.23); root.add(s); }
      const sx = w + 1.6; b.box(5, 7.4, 0.2, sx, G, wz + 0.2, 0x7a4c2c); for (const k of [-1, 1]) b.box(0.3, 7.6, 1.7, sx + k * 2.5, G, wz + 0.9, 0xa86f42); for (let r = 0; r < 5; r++) { b.box(5, 0.24, 1.7, sx, G + r * 1.85, wz + 0.9, 0xb87d4c); if (r < 4) for (let x = -2.2; x < 2.0;) { const bw = 0.22 + rnd() * 0.25, bh = 0.95 + rnd() * 0.45; if (rnd() < 0.86) b.box(bw - 0.03, bh, 1, sx + x + bw / 2, G + r * 1.85 + 0.24, wz + 1, [0xe8553f, 0xf5bd3a, 0x3a9bdc, 0x2fa584, 0xec82a4, 0xfaf0dc][(rnd() * 6) | 0]); x += bw; } }
      // letter blocks and crayons on the floor
      const tex = (ch, c) => ctex(128, 128, (x) => { x.fillStyle = '#fbeed2'; x.fillRect(0, 0, 128, 128); x.lineWidth = 14; x.strokeStyle = c; x.strokeRect(7, 7, 114, 114); x.fillStyle = c; x.font = '700 82px "PartyFace",Impact,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 64, 70); });
      const cube = (ch, c, s, x, y, z, ry) => { const m = new T.Mesh(new T.BoxGeometry(s, s, s), new T.MeshLambertMaterial({ map: tex(ch, c) })); m.position.set(x, G + y + s / 2, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; root.add(m); };
      cube('A', '#e0452f', 1.7, -w - 0.5, 0, -2.2, 0.3); cube('B', '#2f7fd0', 1.7, -w - 2.5, 0, -1.8, -0.2); cube('C', '#2f9a5a', 1.5, -w - 1.4, 1.7, -2, 0.1); cube('Z', '#c24a9a', 1.6, w + 0.7, 0, 0.6, -0.35);
      [[0xe8553f, 0.4], [0x3a9bdc, 1.1], [0xf5bd3a, 2.2]].forEach(([c, a], i) => { const x = w + 0.6 + i * 0.7, z = 3.2 + i * 0.7; b.roll(0.16, 1.9, x, G, z, c, a); b.roll(0.17, 0.5, x, G, z, 0xfaf0dc, a); });
      root.add(b.mesh());
      // the toys: the audience
      const toys = [['bear', -4.4, 3.1], ['cat', -1.7, 2.5], ['dino', 1.1, 2.9], ['robot', 4, 2.8], ['duck', w + 0.9, 2.2, -0.2, -0.6]].map(([n, x, h, z, ry], i) => [put(n, x * (S.cam.aspect < 1 ? 0.86 : 1), z === undefined ? -D - 1.9 - (i % 2) * 0.5 : -D + 0.6, h, ry ?? -x * 0.04), i]).filter((q) => q[0]);
      return (t, dt, cheer) => toys.forEach(([o, i]) => { const k = cheer > 0 ? 7 : 1.5; o.position.y = o.userData.y0 + Math.abs(Math.sin(t * k + i * 1.3)) * (cheer > 0 ? 0.55 : 0.05); o.rotation.z = Math.sin(t * k * 0.5 + i) * (cheer > 0 ? 0.12 : 0.03); }); } },

  // COIN RAIN: the gold mine, the coins fall from the shaft
  mine: { mood: { sky: ['#1a120e', '#241812', '#2e1f16'], hemi: [0xffe2ba, 0x6a4a3a, 1.45], sun: [0xffdc9c, 2.2], sunPos: [5, 15, 9], fog: 0x241812 }, sign: [0x6e4a2a, 0xc79a5a], signZ: 4.2,   /* in front of the timber frame */
    models: { blue: U('arcade/decor/garden/gem-blue.glb'), red: U('arcade/decor/garden/gem-red.glb'), treasure: U('tidewall/assets/models/treasure.glb'), barrel: U('whomp/models/barrel.glb') },
    build({ T, S, root, D, LW, rnd, ctex, put, fans }) {
      floor(T, root, ctex(256, 256, (x) => { x.fillStyle = '#6d5442'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 260; i++) { const s = 5 + rnd() * 20; x.fillStyle = ['#7a5f4a', '#634a39', '#836852', '#5a4232'][i % 4]; x.fillRect(rnd() * 256, rnd() * 256, s, s * 0.7); } for (let i = 0; i < 26; i++) { x.fillStyle = '#ffd34a'; x.fillRect(rnd() * 253, rnd() * 253, 3, 3); } }), 11, 7.3);
      const b = bag(T), w = LW / 2 + 1.6, R = [0x6a5040, 0x76594a, 0x5c4436, 0x82644f];
      // the rock: a ledge for the miners, walls that climb in steps behind it and at the sides
      const rock = (x, y, z, s, h) => b.box(s * (0.9 + rnd() * 0.5), h, s * (0.9 + rnd() * 0.4), x, y, z, R[(rnd() * 4) | 0], (rnd() - 0.5) * 0.35, 0.6);
      b.box(60, 1.5, 3.4, 0, G, -D - 3.3, 0x6a5040, 0, 0.6); for (let x = -26; x < 26; x += 1.7) rock(x, G, -D - 1.9, 1.5, 0.9 + rnd() * 0.75);
      for (let r = 0; r < 5; r++) for (let x = -28; x < 28; x += 2.3) rock(x + rnd(), G + (r ? 1 + r * 1.3 : 0), -D - 6.2 - r * 1.5, 2.6, 2.6 + rnd() * 1.6 + r * 0.5);
      for (const k of [-1, 1]) for (let z = -D - 2; z < 9; z += 1.9) for (let r = 0; r < 3; r++) rock(k * (w + 2.6 + r * 1.9 + rnd() * 0.5), G, z, 2.2, 0.7 + r * 1.7 + rnd() * 1.1);
      // timber frames and lanterns
      const lamp = new T.InstancedMesh(new T.SphereGeometry(0.24, 10, 8), new T.MeshBasicMaterial({ color: 0xffd070, toneMapped: false }), 12), o = new T.Object3D(); let nl = 0;
      const timber = (x, z, h) => { b.box(0.5, h, 0.5, x, G, z, 0x9a6a3c, 0, 0.65); }, light = (x, y, z) => { b.box(0.5, 0.12, 0.5, x, y + 0.26, z, 0x3a2b22); b.box(0.42, 0.1, 0.42, x, y - 0.34, z, 0x3a2b22); o.position.set(x, y, z); o.updateMatrix(); lamp.setMatrixAt(nl++, o.matrix); };
      for (const x of [-w * 1.05, -w * 0.52, w * 0.52, w * 1.05]) { timber(x, -D - 4.9, 6.2); light(x, 3.6, -D - 4.5); b.box(0.1, 0.1, 0.5, x, 3.95, -D - 4.6, 0x3a2b22); } b.box(w * 2.1 + 1.4, 0.55, 0.6, 0, G + 6.1, -D - 4.9, 0x8a5c33); for (const k of [-1, 1]) { b.box(0.3, 2.2, 0.36, k * w * 0.52 + 0.7, 3.9, -D - 4.85, 0x8a5c33, 0, 1, 0.75); b.box(0.3, 2.2, 0.36, k * w * 1.05 - k * 0.7, 3.9, -D - 4.85, 0x8a5c33, 0, 1, k * 0.75); }
      // gold veins in the wall, rails across the back
      for (let i = 0; i < 26; i++) b.box(0.3 + rnd() * 0.5, 0.25 + rnd() * 0.3, 0.4, (rnd() - 0.5) * w * 3, 0.9 + rnd() * 3.4, -D - 4.95 - rnd() * 0.3, 0xffc93a, rnd());
      for (let x = -24; x < 24; x += 0.95) b.box(0.3, 0.1, 1.5, x, G, -D - 0.6, 0x7a5330); for (const k of [-0.5, 0.5]) b.box(50, 0.14, 0.12, 0, G + 0.1, -D - 0.6 + k, 0xb8bcc4);
      const seats = []; for (let x = -w - 1; x < w + 1; x += 1.25) if (rnd() < 0.72) seats.push({ x: x + (rnd() - 0.5) * 0.4, y: G + 1.5, z: -D - 3.2 - rnd() * 0.9, s: 1.42, ry: (rnd() - 0.5) * 0.4, sit: false });
      lamp.count = nl; root.add(b.mesh(), lamp);
      put('blue', -w - 1.1, -D + 0.9, 2.2, 0.4); put('red', w + 1.2, -D + 1.1, 2, 1.2); put('blue', w + 1.5, 2.6, 1.5, 2.4); put('red', -w - 1.3, 3, 1.3, 0.2); put('treasure', S.pt ? 0 : -w * 0.26, -D - 2.3, 1.7, 0, 0.9); put('barrel', w * 0.32, -D - 2.2, 1.4, 1, 0.9);
      return fans(seats); } },

  // MOLE BONK: a clearing in the mushroom wood
  forest: { mood: { sky: ['#4f9a8a', '#8fc8a0', '#d8e8a8'], hemi: [0xeaf6d0, 0x5a7a4a, 1.4], sun: [0xfff0b8, 2.2], fog: 0x6fa888 }, sign: [0x6e4a2a, 0x9ccf5a],
    models: { pine: U('ogtd/assets/models/low/pine-trees.glb'), stump: U('whomp/models/stump-and-log.glb'), bushes: U('ogtd/assets/models/low/bushes-and-mushrooms.glb'), rocks: U('ogtd/assets/models/low/maze-rocks.glb') },
    build({ T, S, root, D, LW, rnd, ctex, put, fans }) {
      floor(T, root, ctex(256, 256, (x) => { x.fillStyle = '#4f7f42'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 90; i++) { x.fillStyle = ['#5a8c4a', '#46743b', '#64964f', '#7a7040'][i % 4]; x.beginPath(); x.arc(rnd() * 256, rnd() * 256, 6 + rnd() * 16, 0, 7); x.fill(); } for (let i = 0; i < 90; i++) { x.fillStyle = ['#c98a3c', '#b8632f', '#8fb858'][i % 3]; x.save(); x.translate(rnd() * 250, rnd() * 250); x.rotate(rnd() * 3); x.fillRect(0, 0, 7, 3); x.restore(); } }), 11, 7.3);
      const b = bag(T), w = LW / 2, seats = [];
      const shroom = (x, z, h, r, c) => { b.cyl(r * 0.26, r * 0.36, h, x, G, z, 0xf6ead0, 10, 0.75); b.add(new T.SphereGeometry(r, 14, 6, 0, 6.3, 0, 1.57).scale(1, 0.72, 1).translate(x, G + h - 0.05, z), c); b.add(new T.CylinderGeometry(r * 0.98, r * 0.5, 0.16, 14).translate(x, G + h - 0.1, z), 0xe8d4ac); for (let k = 0; k < 7; k++) { const a = k * 0.9 + x, e = 0.35 + (k % 3) * 0.36; b.add(new T.SphereGeometry(r * 0.13, 6, 4).translate(x + Math.cos(a) * r * Math.sin(e), G + h + r * 0.72 * Math.cos(e), z + Math.sin(a) * r * Math.sin(e)), 0xfff6e0); } };
      shroom(-w - 1.6, -D - 0.4, 2.7, 1.8, 0xd8402f); shroom(w + 1.8, -D - 0.8, 3.2, 2, 0xd8402f); shroom(-w - 3.6, 1.2, 1.7, 1.2, 0xe89a35); shroom(w + 2.6, 2.2, 1.3, 0.95, 0xe89a35); shroom(-w * 0.34, -D - 6.4, 3.4, 2, 0xe89a35); shroom(w * 0.42, -D - 7, 4, 2.3, 0xd8402f); shroom(-w * 0.9, -D - 7.6, 4.4, 2.4, 0xb04a8a);
      for (const [r, z, y] of [[0, -D - 1.7, 0], [1, -D - 3.2, 0.7]]) { for (let x = -w - 1.5; x < w + 1.5; x += 4.3) { const L = 3.7; b.roll(0.42, L, x + L / 2 + r, G + y - (r ? 0.42 : 0) * 0, z, 0x8a5c36); for (const k of [0, L]) b.roll(0.36, 0.05, x + k + r + (k ? 0.03 : -0.03), G + y + 0.06, z, 0xe0b880); if (r) b.box(L, y, 0.5, x + L / 2 + r, G, z, 0x5f4328); for (let q = 0.5; q < L; q += 1.05) if (rnd() < 0.66) seats.push({ x: x + q + r, y: G + y + 0.8, z, sit: rnd() < 0.75, s: 1.42, ry: (rnd() - 0.5) * 0.4 }); } }
      root.add(b.mesh()); for (const [x, z, h] of [[-w - 5.5, -D - 4, 6.4], [w + 5.6, -D - 4.6, 6.8], [-w * 0.1, -D - 9.6, 6.6], [w * 0.95, -D - 10, 7.4], [-w * 1.5, -D - 10.4, 7.4], [w * 1.75, -D - 9, 7]]) put('pine', x, z, h, x);
      put('stump', w + 4.6, 0.2, 1.3, 0.6); put('bushes', -w - 1.9, 3.2, 1.1, 1); put('rocks', -w - 5.4, -1.6, 1.7, 0.4); put('rocks', w + 5.2, -2.6, 2, 2);
      return fans(seats); } },

  // CAKE STACK: the bakery
  bakery: { mood: { sky: ['#f2d8b0', '#f8e4c4', '#fff2dc'], hemi: [0xfff2dc, 0xd8a880, 1.45], sun: [0xfff0d0, 2], fog: 0xf2d8b0 }, sign: [0xb4553c, 0xfff2dc],
    models: { bread: U('brawler/models/props/baguette.glb') },
    build({ T, S, root, D, LW, rnd, ctex, put, fans }) {
      floor(T, root, ctex(128, 128, (x) => { for (let i = 0; i < 4; i++) { x.fillStyle = (i + (i >> 1)) % 2 ? '#c8745a' : '#f6e6cc'; x.fillRect((i % 2) * 64, (i >> 1) * 64, 63, 63); } }), 26, 17);
      const wz = -D - 6.2, wt = ctex(256, 256, (x) => { x.fillStyle = '#d8ece4'; x.fillRect(0, 0, 256, 256); for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) { x.fillStyle = ['#fbfdf8', '#f2f8f2', '#eaf4ee'][(rnd() * 3) | 0]; x.fillRect((i * 64 + (j % 2) * 32) % 256 + 1.5, j * 32 + 1.5, 61, 29); if (j % 2 && i === 3) x.fillRect(-30.5, j * 32 + 1.5, 61, 29); } }); wt.wrapS = wt.wrapT = T.RepeatWrapping; wt.repeat.set(13, 4);
      const wall = new T.Mesh(new T.PlaneGeometry(60, 18), new T.MeshLambertMaterial({ map: wt })); wall.position.set(0, G + 9, wz); wall.receiveShadow = true; root.add(wall);
      const b = bag(T), w = LW / 2, R = Math.max(5.6, w * 0.8), loaf = (x, y, z) => { const k = (rnd() * 3) | 0; if (k === 0) b.add(new T.SphereGeometry(0.42, 10, 6).scale(1.15, 0.8, 0.9).translate(x, y + 0.28, z), 0xd8913f); else if (k === 1) b.add(new T.CapsuleGeometry(0.24, 0.5, 3, 8).rotateZ(1.57).translate(x, y + 0.24, z), 0xc97a34); else { b.box(0.8, 0.44, 0.5, x, y, z, 0xb8692c); b.box(0.86, 0.2, 0.56, x, y + 0.36, z, 0xe0a050); } };
      // the counter with a glass front, cakes on it, the crowd queues behind
      b.box(R * 2.5, 1.15, 1.3, 0, G, -D - 1.6, 0xb4553c, 0, 0.8); b.box(R * 2.5 + 0.3, 0.16, 1.5, 0, G + 1.15, -D - 1.6, 0xfff6e6); for (let x = -R * 1.18; x < R * 1.2; x += 1.5) b.box(1.2, 0.72, 0.06, x, G + 0.22, -D - 0.93, 0xf6d9a8);
      // brick ovens with fire in them, shelves of bread between
      for (const x of [-R * 1.05, R * 1.05]) { b.box(4.4, 5.2, 2, x, G, wz + 1, 0xb8644a, 0, 0.8); for (let r = 0; r < 9; r++) for (let q = 0; q < 6; q++) if (rnd() < 0.45) b.box(0.62, 0.42, 0.06, x - 1.85 + q * 0.74, G + 0.2 + r * 0.55, wz + 2.02, [0xc97558, 0xa85a42, 0xd08468][(rnd() * 3) | 0]); b.box(2.5, 1.7, 0.1, x, G + 1.4, wz + 2.05, 0x2a1610); b.box(2.9, 0.26, 0.5, x, G + 1.15, wz + 2.2, 0xf0e0c8); b.box(2.9, 0.3, 0.2, x, G + 3.1, wz + 2.1, 0xf0e0c8); b.box(4.8, 0.35, 2.3, x, G + 5.2, wz + 1, 0xf0e0c8); b.box(1.5, 9, 1.4, x, G + 5.4, wz + 0.8, 0xb8644a); }
      const fire = new T.InstancedMesh(new T.ConeGeometry(0.3, 1, 5), new T.MeshBasicMaterial({ color: 0xffa030, toneMapped: false }), 10), o = new T.Object3D(); root.add(fire);
      for (let r = 0; r < 4; r++) { const L = R * 2.1 - 5, y = G + 1.5 + r * 1.35; b.box(L, 0.16, 1, 0, y, wz + 0.55, 0x9a6438); for (let x = -L / 2 + 0.6; x < L / 2 - 0.3; x += 1.02) if (rnd() < 0.88) loaf(x, y + 0.16, wz + 0.6); }
      // flour sacks, a rolling pin, a milk churn on the floor
      for (const [x, z, k] of [[-w - 1.7, -1.6, 1], [-w - 3.1, -1, 0.9], [-w - 2.3, -0.2, 0.8]]) { b.add(new T.SphereGeometry(0.95 * k, 12, 8).scale(1, 1.15, 0.85).translate(x, G + 0.95 * k, z), 0xf2e6cc, 0.8); b.cyl(0.42 * k, 0.24 * k, 0.4, x, G + 1.85 * k, z, 0xf2e6cc, 8); b.box(0.8 * k, 0.5 * k, 0.1, x, G + 0.8 * k, z + 0.78 * k, 0xc8745a); }
      b.cyl(0.55, 0.75, 1.7, w + 2.3, G, -0.6, 0xc8d2d8, 14, 0.75); b.cyl(0.42, 0.55, 0.3, w + 2.3, G + 1.7, -0.6, 0xaab6be, 14); b.roll(0.28, 2.1, w + 2.4, G, 2.4, 0xe0b070, 0.5); b.roll(0.12, 3, w + 2.4, G + 0.16, 2.4, 0xb8743c, 0.5);
      root.add(b.mesh()); put('bread', -R * 0.72, -D - 1.6, 0.9, 0.4, 1.3); put('cake-cream', R * 0.72, -D - 1.6, 0.75, -0.3, 1.3); put('cake-cream', -R * 0.26, -D - 1.6, 0.75, 0, 1.3); put('cake-pink', R * 0.26, -D - 1.6, 0.75, 0, 1.3);
      const seats = []; for (let x = -R * 1.2; x < R * 1.2; x += 1.2) if (rnd() < 0.78) seats.push({ x: x + (rnd() - 0.5) * 0.3, y: G + 0.35, z: -D - 3 - rnd() * 0.5, s: 1.42, ry: (rnd() - 0.5) * 0.4 });
      const crowd = fans(seats); return (t, dt, cheer) => { crowd(t, dt, cheer); for (let i = 0; i < 10; i++) { const k = 0.7 + 0.35 * Math.sin(t * 9 + i * 2.1); o.position.set((i < 5 ? -1 : 1) * R * 1.05 - 0.9 + (i % 5) * 0.45, G + 1.42 + k * 0.5, wz + 2.15); o.scale.set(1, k, 0.4); o.updateMatrix(); fire.setMatrixAt(i, o.matrix); } fire.instanceMatrix.needsUpdate = true; }; } },

  // PIT STOP PANIC: the pit lane
  garage: { mood: { sky: ['#7ab8e8', '#b8dcf0', '#e8f0f0'], hemi: [0xf2f6ff, 0x9a9490, 1.4], sun: [0xfff4dc, 2.3], fog: 0xb8dcf0 }, sign: [0x2b2f3a, 0xffffff],
    models: { pole: U('dragrace/models/track-light-pole.glb'), drum: U('severance/models/props/oil-barrel.glb') },
    build({ T, S, root, D, LW, rnd, ctex, put, fans }) {
      floor(T, root, ctex(256, 256, (x) => { x.fillStyle = '#5b5f68'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 900; i++) { x.fillStyle = ['#646872', '#52565f', '#6d717b'][i % 3]; x.fillRect(rnd() * 254, rnd() * 254, 2 + rnd() * 2, 2); } x.strokeStyle = 'rgba(30,32,38,.35)'; x.lineWidth = 7; for (let i = 0; i < 2; i++) { x.beginPath(); x.moveTo(0, 60 + i * 120); x.bezierCurveTo(80, 50 + i * 120, 170, 76 + i * 120, 256, 60 + i * 120); x.stroke(); } }), 8, 5.3);
      const b = bag(T), w = LW / 2, C = [0xe8503f, 0x2f8fe0, 0xf5bd3a, 0x3fb56a], bz = -D - 3.6, n = 7, bw = 4.4;
      // the pit building: open and closed bays, a white band, the crowd on its roof behind a rail
      for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * bw, c = C[(i + 1) % 4], open = i % 2 === 1; b.box(0.5, 3.5, 3, x - bw / 2, G, bz - 1.5, 0xeef0ee, 0, 0.8); if (open) { b.box(bw - 0.5, 3, 0.2, x, G, bz - 2.8, 0x3a3f4a); b.box(bw - 0.5, 0.5, 0.2, x, G + 2.5, bz - 0.2, c); b.box(1.6, 1.1, 0.8, x - 0.9, G, bz - 2.2, c); for (let k = 0; k < 3; k++) b.box(1.6, 0.05, 0.82, x - 0.9, G + 0.3 + k * 0.3, bz - 2.2, 0x23262e); b.box(1, 0.7, 0.1, x + 0.9, G + 1.3, bz - 2.65, 0x7fd0e8); } else { for (let k = 0; k < 6; k++) b.box(bw - 0.5, 0.46, 0.2, x, G + k * 0.5, bz - 0.2 - (k % 2) * 0.03, c, 0, 0.92); } b.box(1, 0.6, 0.12, x, G + 3.05, bz + 0.05, 0x23262e); }
      b.box(n * bw + 1, 0.55, 3.8, 0, G + 3.45, bz - 1.4, 0x4a5870); for (let x = -n * bw / 2; x < n * bw / 2; x += 0.8) b.box(0.4, 0.56, 0.08, x, G + 3.45, bz + 0.5, 0x23262e); for (const y of [0.45, 0.9]) b.box(n * bw, 0.07, 0.07, 0, G + 4 + y, bz + 0.35, 0xc8ccd2); for (let x = -n * bw / 2; x <= n * bw / 2; x += 2.2) b.box(0.08, 0.95, 0.08, x, G + 4, bz + 0.35, 0xc8ccd2);
      // the pit wall in front: more people, tyre stacks, cones, the white and yellow lines
      b.box(LW + 5, 0.75, 0.35, 0, G, -D - 0.7, 0xffffff, 0, 0.85); for (let x = -w - 2.2; x < w + 2.2; x += 1.6) b.box(0.8, 0.3, 0.37, x, G + 0.25, -D - 0.7, 0xe8503f); b.box(60, 0.03, 0.22, 0, G, D + 0.7, 0xffffff); b.box(60, 0.03, 0.22, 0, G, D + 1.1, 0xf5bd3a);
      const tyre = (x, z, m) => { for (let k = 0; k < m; k++) { const j = (k % 2) * 0.08; b.cyl(0.72, 0.72, 0.42, x + j, G + k * 0.45, z, 0x24262c, 14); b.cyl(0.4, 0.4, 0.44, x + j, G + k * 0.45, z, k === m - 1 ? 0xd8dce0 : 0x3a3d45, 10); b.cyl(0.6, 0.6, 0.435, x + j, G + k * 0.45, z, k % 2 ? 0x2c2e35 : 0x6a2f2a, 14); } };
      tyre(-w - 1.5, -1.4, 4); tyre(-w - 3.1, -1.9, 3); tyre(-w - 2.4, 0, 2); tyre(w + 1.7, -1.8, 4); tyre(w + 3.3, -1.2, 2);
      const cone = (x, z) => { b.box(0.8, 0.09, 0.8, x, G, z, 0xe8612f); b.cyl(0.08, 0.3, 0.9, x, G + 0.09, z, 0xff7a2f, 10); b.cyl(0.17, 0.23, 0.22, x, G + 0.42, z, 0xffffff, 10); }; cone(-w - 1.4, 2.6); cone(w + 1.6, 2.4); cone(w + 3.4, 1.2); cone(-w - 4.2, 1.6);
      root.add(b.mesh()); put('pole', -w - 4.6, -D - 1.2, 8, 0.5); put('pole', w + 4.8, -D - 1.2, 8, -0.5); put('drum', w + 2.7, 0.5, 1.5, 0.4); put('tool-rack', -w - 3.8, -0.2, 1.7, 0.4);
      const seats = []; for (let x = -w - 2; x < w + 2; x += 1.25) { if (rnd() < 0.7) seats.push({ x: x + (rnd() - 0.5) * 0.3, y: G + 4, z: bz - 0.3 - rnd() * 0.4, s: 1.42, ry: (rnd() - 0.5) * 0.3 }); if (rnd() < 0.45) seats.push({ x, y: G, z: -D - 1.7 - rnd() * 0.6, s: 1.42, ry: (rnd() - 0.5) * 0.6 }); }
      return fans(seats); } },

  // LASER LIMBO: the mad laboratory
  lab: { mood: { sky: ['#0e1630', '#16244a', '#1e3260'], hemi: [0xbcd4ff, 0x4a5a9a, 1.3], sun: [0xcfe0ff, 1.5], fog: 0x16244a, spots: true }, sign: [0x24304e, 0x4af0d0], signZ: 3.3,   /* in front of the tanks */
    models: { bench: U('arcade/models/low/lab-bench.glb'), coil: U('arcade/models/low/tesla-coil.glb') },
    build({ T, S, root, D, LW, rnd, ctex, put, fans }) {
      floor(T, root, ctex(128, 128, (x) => { x.fillStyle = '#1c2848'; x.fillRect(0, 0, 128, 128); for (let i = 0; i < 4; i++) { x.fillStyle = ['#2c3b62', '#28365a', '#31416b', '#2a385f'][i]; x.fillRect((i % 2) * 64 + 2, (i >> 1) * 64 + 2, 60, 60); x.fillStyle = '#46588a'; for (const [u, v] of [[6, 6], [54, 6], [6, 54], [54, 54]]) x.fillRect((i % 2) * 64 + u, (i >> 1) * 64 + v, 4, 4); } }), 14, 9.3);
      const b = bag(T), l = bag(T), w = LW / 2, wz = -D - 6;
      // the wall: panels with light strips, big round windows onto coloured tanks
      b.box(60, 14, 0.4, 0, G, wz - 0.2, 0x2a3860); for (let x = -26; x < 27; x += 3.6) { b.box(3.3, 3.2, 0.2, x, G + 0.4, wz + 0.1, 0x3a4c7c, 0, 0.8); b.box(3.3, 3, 0.2, x, G + 4, wz + 0.1, 0x33446f); l.box(0.12, 6.4, 0.1, x + 1.8, G + 0.4, wz + 0.12, 0x3fe0ff); } l.box(60, 0.14, 0.1, 0, G + 7.3, wz + 0.15, 0xff4a9a);
      const tank = (x, z, h, c) => { b.cyl(0.95, 1.1, 0.5, x, G, z, 0x51618e, 16); l.cyl(0.72, 0.72, h, x, G + 0.5, z, c, 16); b.cyl(1, 0.95, 0.45, x, G + 0.5 + h, z, 0x51618e, 16); for (let k = 0; k < 3; k++) { const a = k * 2.1 + 0.5; b.cyl(0.07, 0.07, h, x + Math.cos(a) * 0.86, G + 0.5, z + Math.sin(a) * 0.86, 0x8ea0cc, 6); } b.cyl(0.16, 0.16, 3, x, G + 0.9 + h, z, 0x51618e, 8); };
      [[-w * 0.9, 0x5aff9a], [-w * 0.45, 0xffb03a], [w * 0.45, 0xff5ab0], [w * 0.9, 0x5ac8ff]].forEach(([x, c]) => tank(x, wz + 1.5, 3.4, c));
      const scr = (x, z, ry) => { b.box(2.6, 1.1, 1, x, G, z, 0x44558a, ry, 0.75); b.box(2.4, 1.5, 0.3, x, G + 1.1, z - 0.2, 0x51618e, ry); const s = Math.sin(ry), c = Math.cos(ry); for (let k = 0; k < 5; k++) { const q = -0.9 + k * 0.45; l.box(0.26, 0.3 + rnd() * 0.8, 0.06, x + c * q, G + 1.25, z - 0.02 - s * q, [0x5aff9a, 0xffd23a, 0xff5a7a, 0x5ac8ff][k % 4], ry); l.box(0.14, 0.05, 0.14, x + c * q + s * 0.3, G + 1.12, z + 0.25 - s * q, k % 2 ? 0xff5a3c : 0xffd23a, ry); } };
      scr(-w - 2, 1.6, 0.6); scr(w + 2.3, 1.2, -0.6);
      // a rail with warning stripes, the visitors behind it
      for (let x = -w - 3; x < w + 3; x += 0.8) b.box(0.8, 0.3, 0.2, x, G + 0.75, -D - 1, Math.round((x + w) / 0.8) % 2 ? 0x1c2030 : 0xffc93a); for (let x = -w - 3; x <= w + 3; x += 3.2) b.box(0.2, 0.9, 0.2, x, G, -D - 1.05, 0x8ea0cc);
      root.add(b.mesh(), l.mesh(new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }))); put('coil', -w - 2.4, -D - 1.6, 4.6, 0.3); put('coil', w + 2.6, -D - 1.6, 4.6, -0.3); put('bench', -w - 4.6, 0.4, 2.2, 0.9); put('bench', w + 5, -0.6, 2.2, -0.9);
      const seats = []; for (let x = -w - 0.6; x < w + 0.8; x += 1.2) if (rnd() < 0.74) seats.push({ x: x + (rnd() - 0.5) * 0.3, y: G, z: -D - 1.9 - rnd() * 1, s: 1.42, ry: (rnd() - 0.5) * 0.4 });
      // sparks jump from the coils
      const zap = new T.InstancedMesh(new T.BoxGeometry(0.07, 0.07, 1), new T.MeshBasicMaterial({ color: 0xbfe8ff, toneMapped: false }), 12), o = new T.Object3D(), a = new T.Vector3(), e = new T.Vector3(); zap.frustumCulled = false; root.add(zap);
      const crowd = fans(seats); return (t, dt, cheer) => { crowd(t, dt, cheer); const f = Math.floor(t * 14); for (let i = 0; i < 12; i++) { const s = i < 6 ? -1 : 1, k = i % 6, on = Math.sin(t * 1.7 + s) > 0.1 || cheer > 0, h = (q) => (Math.sin((f + q) * 12.9898 + s * 7) * 43758.5) % 1; a.set(s * (w + 2.5) + k * 0.36 * -s + h(k) * 0.3, 3.9 + h(k + 9) * 0.35 - k * 0.12, -D - 1.6 + h(k + 5) * 0.3); if (k) { o.position.copy(a).add(e).multiplyScalar(0.5); o.lookAt(root.localToWorld(a.clone())); o.scale.set(1, 1, on ? a.distanceTo(e) : 0.001); o.updateMatrix(); zap.setMatrixAt(i, o.matrix); } else { o.scale.setScalar(0.001); o.updateMatrix(); zap.setMatrixAt(i, o.matrix); } e.copy(a); } zap.instanceMatrix.needsUpdate = true; }; } },

  // HOT POTATO HOP: the fireworks yard behind the village fair, at dusk
  fireworks: { mood: { sky: ['#1c1646', '#5c2f78', '#e07850'], hemi: [0xffdcc8, 0x6a4a90, 1.45], sun: [0xffc08a, 1.9], sunPos: [-8, 12, 9], fog: 0x6a3a6a }, sign: [0x7a2f3a, 0xffc23a],
    models: { barrel: U('whomp/models/barrel.glb') },
    build({ T, S, root, D, LW, rnd, ctex, put, fans }) {
      floor(T, root, ctex(256, 256, (x) => { x.fillStyle = '#5c4652'; x.fillRect(0, 0, 256, 256); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { x.fillStyle = ['#8a6a68', '#7e605f', '#947270', '#77595c'][(rnd() * 4) | 0]; x.fillRect(((i * 32 + (j % 2) * 16) % 256) + 1.5, j * 32 + 1.5, 29, 29); } }), 11, 7.3);
      const b = bag(T), l = bag(T), w = LW / 2, hz = -D - 9, C = [0xff5a3c, 0x2f9bff, 0xffd23a, 0x3ddc84, 0xff8ac8];
      // small houses with lit windows
      for (let i = 0, x = -19; x < 20; i++) { const W = 4.4 + rnd() * 1.6, h = 4.2 + rnd() * 1.6; b.box(W, h, 4, x + W / 2, G, hz - 2, [0xd98a5a, 0xc8697a, 0xe0b070, 0x8a78b0][i % 4], 0, 0.7); b.box(W + 0.5, 0.45, 4.6, x + W / 2, G + h, hz - 2, 0x7a3f3a); for (const k of [-0.27, 0.27]) { b.box(1.15, 1.5, 0.12, x + W * (0.5 + k), G + 1.7, hz + 0.04, 0x5a3040); l.box(0.85, 1.2, 0.12, x + W * (0.5 + k), G + 1.85, hz + 0.1, 0xffd27a); } b.box(0.95, 1.55, 0.14, x + W / 2, G, hz + 0.06, 0x5a3040); x += W + 0.25; }
      // boxes and tubs full of rockets
      const rocket = (x, y, z, c, h = 1.3) => { b.cyl(0.13, 0.13, h, x, y, z, c, 8); b.add(new T.ConeGeometry(0.21, 0.36, 8).translate(x, y + h + 0.17, z), 0xfff1d0); b.cyl(0.14, 0.14, 0.12, x, y + h * 0.55, z, 0xfff1d0, 8); };
      const tub = (x, z, s) => { b.box(1.7 * s, 0.95 * s, 1.2 * s, x, G, z, 0x9a6238, 0, 0.7); for (const q of [0.2, 0.62]) b.box(1.76 * s, 0.1, 1.26 * s, x, G + q * s, z, 0x6a3f24); for (let i = 0; i < 6; i++) rocket(x + (i % 3 - 1) * 0.48 * s, G + 0.5 * s, z + (i < 3 ? -0.26 : 0.26) * s, C[(i + (x > 0 ? 2 : 0)) % 5], (0.95 + rnd() * 0.35) * s); };
      tub(-w - 2.6, -D + 0.6, 1.3); tub(w + 2.6, -D + 0.2, 1.3); tub(-w - 3.4, 2.6, 1.2); tub(w + 3.4, 2.2, 1.2); tub(-w - 0.6, -D - 4.9, 1.1); tub(w + 0.4, -D - 4.9, 1.1);
      put('barrel', w + 4.6, -D + 1.4, 1.6, 0.4); put('barrel', -w - 4.7, -D + 2, 1.6, 2);
      // two strings of paper lamps, a rope in front of the crowd
      for (const [z, y] of [[-D - 5.6, 3.7], [-D - 7.6, 4.9]]) { for (let x = -w - 7; x <= w + 7.1; x += 7) b.cyl(0.1, 0.14, y + 0.9, x, G, z, 0x6a3f24, 8); for (let x = -w - 7; x < w + 7; x += 0.95) { const k = ((x + w + 7) % 7) / 7; l.add(new T.SphereGeometry(0.24, 10, 8).scale(1, 1.2, 1).translate(x, y - 0.2 - Math.sin(k * Math.PI) * 0.8, z), C[Math.round((x + w + 7) / 0.95) % 5]); } }
      for (let x = -w - 3; x <= w + 3.1; x += 3) b.cyl(0.11, 0.13, 1.1, x, G, -D - 1.3, 0xffc23a, 8); b.box(2 * w + 6, 0.09, 0.09, 0, G + 0.85, -D - 1.3, 0xd0463c);
      const seats = []; for (const [z, p] of [[-D - 2.2, 0.8], [-D - 3.4, 0.7]]) for (let x = -w - 2.6; x < w + 2.8; x += 1.2) if (rnd() < p) seats.push({ x: x + (rnd() - 0.5) * 0.4, y: G, z: z + (rnd() - 0.5) * 0.3, s: 1.42, ry: (rnd() - 0.5) * 0.5 });
      root.add(b.mesh(), l.mesh(new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false })));
      // four fountains of sparks
      const N = 88, sp = new T.InstancedMesh(new T.BoxGeometry(0.13, 0.13, 0.13), new T.MeshBasicMaterial({ toneMapped: false }), N), o = new T.Object3D(), c = new T.Color(), at = [[-w - 2.3, -D - 3.9], [w + 2.3, -D - 3.9], [-w - 5.2, -D - 0.6], [w + 5.2, -D - 0.6]], q = [...Array(N)].map((_, i) => { sp.setColorAt(i, c.set(i % 3 ? 0xffd87a : C[i % 5])); return [i % 4, rnd() * 1.2, (rnd() - 0.5) * 1.6, (rnd() - 0.5) * 1.2, 5.2 + rnd() * 1.6]; }); sp.frustumCulled = false; root.add(sp);
      const crowd = fans(seats); return (t, dt, cheer) => { crowd(t, dt, cheer); q.forEach(([k, u, vx, vz, vy], i) => { const a = (t + u) % 1.2, on = cheer > 0.4 ? 1.15 : 0.85; o.position.set(at[k][0] + vx * a, G + 0.3 + (vy * a - 4.6 * a * a) * on, at[k][1] + vz * a); o.scale.setScalar(Math.max(0.01, 1.25 - a)); o.rotation.set(a * 5, i, 0); o.updateMatrix(); sp.setMatrixAt(i, o.matrix); }); sp.instanceMatrix.needsUpdate = true; }; } },

  // BALLOON CLIMB: the balloon meeting on an alpine meadow
  alps: { mood: { sky: ['#4f9fe4', '#a6d8f4', '#eaf6f0'], hemi: [0xf4fbff, 0x88b070, 1.55], sun: [0xfff4d4, 2.2], fog: 0xb8dcee }, sign: [0x8a5a34, 0xfaf0d8], signUp: 13.4,   // upright the sign stands above the climbing walls
    models: { pine: U('ogtd/assets/models/low/pine-trees.glb'), rocks: U('ogtd/assets/models/low/maze-rocks.glb') },
    build({ T, S, root, D, LW, rnd, ctex, put, fans }) {
      floor(T, root, ctex(256, 256, (x) => { x.fillStyle = '#74b552'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 900; i++) { x.fillStyle = ['#68a748', '#86c862', '#5d9a42'][i % 3]; x.fillRect(rnd() * 254, rnd() * 252, 2, 4 + rnd() * 3); } for (let i = 0; i < 40; i++) { x.fillStyle = ['#ffffff', '#ffe05a', '#f08ac0'][i % 3]; x.fillRect(rnd() * 252, rnd() * 252, 4, 4); } }), 14, 9.3);
      const b = bag(T), w = LW / 2, C = [0xff5a3c, 0x2f9bff, 0xffd23a, 0x3ddc84, 0xff8ac8, 0xf8f4e8];
      // mountains with snow, two rows, and hills in front
      const peak = (x, z, r, h, c) => { b.add(new T.ConeGeometry(r, h, 7).rotateY(x).translate(x, G + h / 2, z), c, 0.8); b.add(new T.ConeGeometry(r * 0.38, h * 0.38, 7).rotateY(x).translate(x, G + h * 0.815, z + 0.12), 0xffffff); };
      for (const [x, r, h] of [[-24, 9, 13], [-13, 8, 16], [-2, 9, 12], [9, 8, 17], [21, 10, 14]]) peak(x, -D - 24, r, h, 0x7f9cba); for (const [x, r, h] of [[-19, 6, 8], [-7, 6, 9], [4, 5.5, 7], [15, 6.5, 9.5], [26, 6, 8]]) peak(x, -D - 17, r, h, 0x6a87a0);
      for (const [x, s] of [[-16, 7], [-5, 6], [7, 7], [18, 7]]) b.add(new T.SphereGeometry(s, 14, 8).scale(1, 0.32, 0.6).translate(x, G, -D - 11), 0x66a548);
      // striped tents, a fence, a windsock
      const tent = (x, z, s, c) => { for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832; b.add(new T.ConeGeometry(1.7 * s, 1.5 * s, 8, 1, false, a, 0.7854).translate(x, G + 2.05 * s, z), i % 2 ? 0xfaf4e4 : c); b.add(new T.CylinderGeometry(1.45 * s, 1.45 * s, 1.35 * s, 8, 1, false, a, 0.7854).translate(x, G + 0.67 * s, z), i % 2 ? c : 0xfaf4e4, 0.8); } b.box(0.5 * s, 0.24 * s, 0.05, x + 0.25 * s, G + 2.8 * s, z, c); };
      tent(-w - 4.2, -D - 3.6, 1.25, C[0]); tent(w + 4.4, -D - 3.8, 1.25, C[1]); tent(-w - 7.4, -D - 6, 1.2, C[2]); tent(w + 7.6, -D - 6.4, 1.2, C[3]);
      for (let x = -w - 8; x <= w + 8; x += 2) b.box(0.22, 1.1, 0.22, x, G, -D - 1.5, 0xc89a62, 0, 0.8); b.box(2 * w + 16, 0.18, 0.12, 0, G + 0.72, -D - 1.42, 0xd8ac74);
      b.cyl(0.08, 0.12, 4.6, w + 2.6, G, -D + 0.4, 0xffffff, 8); for (let i = 0; i < 4; i++) b.add(new T.CylinderGeometry(0.34 - i * 0.05, 0.38 - i * 0.05, 0.5, 10).rotateZ(1.75).translate(w + 2.95 + i * 0.48, G + 4.4 - i * 0.08, -D + 0.4), i % 2 ? 0xffffff : 0xff5a3c);
      const seats = []; for (const [z, p] of [[-D - 2.4, 0.75], [-D - 3.7, 0.6]]) for (let x = -w - 2.4; x < w + 2.6; x += 1.2) if (rnd() < p) seats.push({ x: x + (rnd() - 0.5) * 0.4, y: G, z: z + (rnd() - 0.5) * 0.3, s: 1.42, ry: (rnd() - 0.5) * 0.5 });
      root.add(b.mesh()); put('pine', -w - 3.2, -D + 0.4, 4, 0.4); put('pine', w + 6, -D - 1.4, 4.6, 2); put('pine', -w - 9, -D - 3, 5, 1); put('rocks', -w - 3.6, 3, 1.3, 0.6); put('rocks', w + 3.6, 2.8, 1.3, 2);
      // other balloons far off
      const far = [[-w - 5.4, 6, -D - 8, 1.5, 0, 2], [w + 5.6, 7.4, -D - 8.5, 1.6, 1, 5], [-w - 9.4, 9.6, -D - 12, 1.4, 3, 2], [w + 10, 4.6, -D - 12, 1.3, 4, 5], [2.2, S.cam.aspect < 1 ? 17 : 10.4, -D - 13, 1.4, 2, 0]].map(([x, y, z, s, c1, c2]) => { const q = bag(T); for (let i = 0; i < 10; i++) q.add(new T.SphereGeometry(1.5, 3, 10, i / 10 * 6.2832, 0.6283).scale(1, 1.12, 1), C[i % 2 ? c1 : c2]); q.add(new T.CylinderGeometry(0.75, 0.32, 0.7, 10).translate(0, -1.75, 0), C[c1]); q.box(0.55, 0.45, 0.55, 0, -2.9, 0, 0x9a6238); for (const k of [-0.22, 0.22]) q.box(0.05, 0.6, 0.05, k, -2.5, 0, 0x5a3a20); const m = q.mesh(); m.receiveShadow = false; m.position.set(x, y, z); m.scale.setScalar(s); root.add(m); return [m, y, rnd() * 6]; });
      const crowd = fans(seats); return (t, dt, cheer) => { crowd(t, dt, cheer); for (const [m, y, k] of far) { m.position.y = y + Math.sin(t * 0.5 + k) * 0.5; m.rotation.y = t * 0.12 + k; } }; } },

  // ROCK PAPER SHOWDOWN: the dojo; a plain paper wall behind the big hand
  dojo: { mood: { sky: ['#f3c9a0', '#f8dfc0', '#fdf0dc'], hemi: [0xfff2e0, 0xa8785a, 1.5], sun: [0xffe8c4, 2], fog: 0xf0d4b0 }, sign: [0x7c2a26, 0xf2c878],
    models: {},
    build({ T, S, root, D, LW, rnd, ctex, put, fans }) {
      floor(T, root, ctex(256, 256, (x) => { x.fillStyle = '#c9b878'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 1100; i++) { x.fillStyle = ['#bfae6c', '#d4c488', '#b8a664'][i % 3]; x.fillRect(rnd() * 250, rnd() * 254, 6 + rnd() * 8, 1.5); } x.fillStyle = '#3f4a35'; for (const k of [0, 128]) { x.fillRect(0, k, 256, 7); x.fillRect(k, 0, 7, 256); } }), 9, 6);
      const b = bag(T), l = bag(T), w = LW / 2, wz = -D - 6.6, W = 0x5a3422;
      // the wall of paper screens, the beams, the red sun in the middle
      l.box(54, 13, 0.2, 0, G, wz, 0xfff4dc); for (let x = -26; x <= 26; x += 1.3) b.box(0.09, 8, 0.12, x, G, wz + 0.14, 0x9a6a48); for (let y = 1.6; y < 8; y += 1.5) b.box(54, 0.09, 0.12, 0, G + y, wz + 0.14, 0x9a6a48);
      l.add(new T.CylinderGeometry(2.5, 2.5, 0.08, 36).rotateX(Math.PI / 2).translate(0, G + 4, wz + 0.26), 0xd8402f);
      b.box(54, 1.3, 0.5, 0, G, wz + 0.2, W); b.box(54, 0.6, 0.7, 0, G + 8, wz + 0.2, W); for (let x = -23.4; x <= 24; x += 7.8) if (Math.abs(x) > 3) b.box(0.6, 12, 0.6, x, G, wz + 0.4, W);
      // steps on both sides where the school kneels; the middle stays free for the big hand
      const seats = []; for (const s of [-1, 1]) for (let r = 0; r < 3; r++) { const z = -D - 1.7 - r * 1.45, h = 0.35 + r * 0.62; b.box(9, h, 1.45, s * (w + 1.4), G, z, r % 2 ? 0x9c6238 : 0xb0743f, 0, 0.7); b.box(9, 0.08, 0.12, s * (w + 1.4), G + h - 0.04, z + 0.7, 0xe0b070); for (let x = -4; x < 4.2; x += 1.15) if (rnd() < 0.72) seats.push({ x: s * (w + 1.4) + x, y: G + h, z, sit: true, s: 1.42, ry: -s * 0.35 + (rnd() - 0.5) * 0.3 }); }
      // drum, gong, lanterns, banners
      { const x = -w - 1.9, z = -D + 1; b.add(new T.CylinderGeometry(1.15, 1.15, 1.5, 20).rotateX(Math.PI / 2).translate(x, G + 1.75, z), 0xb8402c); b.add(new T.CylinderGeometry(1.02, 1.02, 0.1, 20).rotateX(Math.PI / 2).translate(x, G + 1.75, z + 0.78), 0xfdf0d8); b.add(new T.TorusGeometry(1.1, 0.09, 6, 20).translate(x, G + 1.75, z + 0.76), 0xf2c23a); for (const k of [-1, 1]) b.box(0.3, 1.1, 1.4, x + k * 0.8, G, z, W); }
      { const x = w + 1.9, z = -D + 0.9; for (const k of [-1, 1]) b.box(0.26, 3.4, 0.3, x + k * 1.35, G, z, 0xb8302a); b.box(3.5, 0.28, 0.36, x, G + 3.3, z, 0xb8302a); b.box(3.9, 0.2, 0.44, x, G + 3.65, z, W); b.add(new T.CylinderGeometry(1.02, 1.02, 0.14, 24).rotateX(Math.PI / 2).translate(x, G + 1.95, z), 0xe0a83a); b.add(new T.CylinderGeometry(0.34, 0.34, 0.24, 16).rotateX(Math.PI / 2).translate(x, G + 1.95, z), 0xf8d070); b.add(new T.TorusGeometry(0.98, 0.07, 6, 24).translate(x, G + 1.95, z + 0.05), 0xa8742a); }
      const lan = [[-w - 4.6, -D + 1.6], [w + 4.7, -D + 1.6], [-w - 2.6, 3], [w + 2.6, 3]]; for (const [x, z] of lan) { b.box(0.9, 0.35, 0.9, x, G, z, 0x8a8a86); b.box(0.4, 1, 0.4, x, G + 0.35, z, 0x9a9a94); b.box(1, 0.2, 1, x, G + 1.35, z, 0x8a8a86); l.box(0.68, 0.62, 0.68, x, G + 1.55, z, 0xffe0a0); b.add(new T.ConeGeometry(0.95, 0.55, 4).rotateY(0.785).translate(x, G + 2.44, z), 0x7a7a76); }
      for (const [x, c] of [[-w - 5.4, 0x2f6fb8], [-w + 1, 0xc83a34], [w - 1, 0x2f8a58], [w + 5.4, 0xe0a030]]) { b.box(1.5, 0.14, 0.14, x, G + 6.9, wz + 1.4, W); b.box(1.25, 3.6, 0.06, x, G + 3.3, wz + 1.4, c); b.box(0.7, 0.7, 0.08, x, G + 5.6, wz + 1.44, 0xfff0d8, 0); }
      root.add(b.mesh(), l.mesh(new T.MeshBasicMaterial({ vertexColors: true })));
      return fans(seats); } },

  // RED LIGHT RACE: the high street, closed for the race
  street: { mood: { sky: ['#5fb4ee', '#bfe4f6', '#fbf0d8'], hemi: [0xf6faff, 0x9a94a0, 1.5], sun: [0xfff0cc, 2.3], fog: 0xcfe6f0 }, sign: [0x1f6a48, 0xffffff],
    models: { carA: U('party/shared/models/lo/car-import.glb'), carB: U('party/shared/models/lo/car-muscle.glb') },
    build({ T, S, root, D, LW, rnd, ctex, put, fans }) {
      floor(T, root, ctex(256, 256, (x) => { x.fillStyle = '#a8a49c'; x.fillRect(0, 0, 256, 256); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { x.fillStyle = ['#cfc8ba', '#c6bfb0', '#d6cfc2', '#beb8aa'][(rnd() * 4) | 0]; x.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); } }), 12, 8);
      const b = bag(T), w = LW / 2, hz = -D - 7.2, C = [0xe5533c, 0x2f8fd8, 0xf2b83a, 0x3fae6a, 0x9a6ad0, 0xf08a5a];
      // the shops: brick or plaster, window, door, striped awning, windows above
      for (let i = 0, x = -26; x < 26; i++) { const W = 4.6 + rnd() * 1.2, h = 7 + rnd() * 3, c = [0xd8785a, 0xf0dcae, 0x8ab4c8, 0xe8b0a0, 0xa8c498][i % 5], cx = x + W / 2; b.box(W, h, 4, cx, G, hz - 2, c, 0, 0.85); b.box(W + 0.1, 0.4, 4.4, cx, G + h, hz - 2, 0x6a5a58);
        b.box(W * 0.56, 1.9, 0.12, cx - W * 0.14, G + 0.5, hz + 0.05, 0x3a5a70); b.box(W * 0.5, 1.6, 0.14, cx - W * 0.14, G + 0.65, hz + 0.08, 0xbfe6f4); for (let k = -1; k <= 1; k++) b.box(0.42, 0.4 + rnd() * 0.5, 0.1, cx - W * 0.14 + k * 0.75, G + 0.65, hz + 0.14, C[(i + k + 7) % 6]); b.box(1, 2.3, 0.14, cx + W * 0.32, G, hz + 0.05, C[(i + 2) % 6]); b.box(0.6, 1, 0.16, cx + W * 0.32, G + 1.05, hz + 0.08, 0xbfe6f4);
        const n = 8, q = (W - 0.3) / n; for (let k = 0; k < n; k++) { const g = new T.BoxGeometry(q, 0.1, 1.5).rotateX(0.42).translate(x + 0.15 + q * (k + 0.5), G + 2.85, hz + 0.7); b.add(g, k % 2 ? 0xfff6e8 : C[i % 6]); b.box(q, 0.3, 0.07, x + 0.15 + q * (k + 0.5), G + 2.28, hz + 1.38, k % 2 ? 0xfff6e8 : C[i % 6]); }
        for (let r = 0; G + 3.9 + r * 2 < h - 1.4; r++) for (const k of [-0.25, 0.25]) { b.box(1.2, 1.45, 0.12, cx + W * k, G + 3.7 + r * 2, hz + 0.05, 0xffffff); b.box(0.95, 1.2, 0.14, cx + W * k, G + 3.82 + r * 2, hz + 0.08, 0x7ab0cc); b.box(1.3, 0.24, 0.4, cx + W * k, G + 3.5 + r * 2, hz + 0.2, [0x5aa850, 0x5aa850, 0xe86a7a][(i + r) % 3]); } x += W; }
      // the kerb, barriers in front of the crowd, lamps, hydrant, post box, planters
      b.box(60, 0.22, 0.4, 0, G, -D - 1, 0xe8e4da);
      for (let x = -w - 6; x <= w + 6; x += 3) { for (const k of [-1.2, 1.2]) b.box(0.12, 1, 0.12, x + k, G, -D - 1.5, 0xb8bcc4); for (let k = 0; k < 6; k++) b.box(0.45, 0.32, 0.1, x - 1.12 + k * 0.45, G + 0.62, -D - 1.5, k % 2 ? 0xffffff : 0xe5402f); }
      for (const x of [-w - 5.4, -Math.max(w * 0.45, 4), Math.max(w * 0.45, 4)]) { b.cyl(0.09, 0.15, 5.4, x, G, -D - 4.7, 0x2c4a40, 8); b.box(1.5, 0.12, 0.12, x, G + 5.2, -D - 4.7, 0x2c4a40); for (const k of [-0.7, 0.7]) b.add(new T.SphereGeometry(0.3, 10, 8).translate(x + k, G + 4.95, -D - 4.7), 0xfff2c4); for (const k of [-0.45, 0.45]) b.add(new T.SphereGeometry(0.34, 8, 6).translate(x + k, G + 3.9, -D - 4.6), 0xf07a9a); }
      { const x = -w - 1.4, z = -D + 1.2; b.cyl(0.28, 0.34, 0.95, x, G, z, 0xe5402f, 10); b.add(new T.SphereGeometry(0.3, 10, 6).translate(x, G + 0.98, z), 0xe5402f); b.add(new T.CylinderGeometry(0.13, 0.13, 0.95, 8).rotateZ(Math.PI / 2).translate(x, G + 0.6, z), 0xf2c23a); b.cyl(0.38, 0.38, 0.14, x, G, z, 0xb8302a, 10); }
      { const x = -w - 2.8, z = -D + 0.4; b.box(0.9, 1.5, 0.75, x, G + 0.3, z, 0x2f6fb8); b.box(0.6, 0.1, 0.05, x, G + 1.35, z + 0.4, 0x12284a); b.box(1, 0.2, 0.85, x, G + 1.8, z, 0x2a5fa0); b.box(0.16, 0.3, 0.16, x - 0.3, G, z, 0x333842); b.box(0.16, 0.3, 0.16, x + 0.3, G, z, 0x333842); }
      for (const [x, z] of [[w + 2, 1.8], [-w - 2.2, 2.6], [w + 2.4, 4.6]]) { b.box(1.7, 0.75, 0.9, x, G, z, 0xb0683c, 0, 0.8); for (let k = 0; k < 5; k++) b.add(new T.SphereGeometry(0.34, 8, 6).translate(x - 0.62 + k * 0.31, G + 0.95 + (k % 2) * 0.16, z), [0x4f9a44, 0xf2c23a, 0x5aa850, 0xe86a7a, 0x4f9a44][k]); }
      const seats = []; for (const [z, p] of [[-D - 2.3, 0.75], [-D - 3.5, 0.6]]) for (let x = -w - 3; x < w + 3.2; x += 1.2) if (rnd() < p) seats.push({ x: x + (rnd() - 0.5) * 0.4, y: G, z: z + (rnd() - 0.5) * 0.3, s: 1.42, ry: (rnd() - 0.5) * 0.5 });
      root.add(b.mesh()); put('carA', -w - 7.6, -D - 4.3, 1.75, 1.2); put('carB', w + 6.4, -D - 4.2, 1.7, -1.35); return fans(seats); } },

  // BOULDER ALLEY: the red canyon; the stones come down the wooden slides
  canyon: { mood: { sky: ['#5ab0e8', '#f2d8a8', '#f8b070'], hemi: [0xfff0d8, 0xb87850, 1.45], sun: [0xffe2b0, 2.3], sunPos: [8, 13, 9], fog: 0xf0b888 }, sign: [0x7a4a28, 0xf2c878], signUp: 2.4,
    models: { rocks: U('ogtd/assets/models/low/maze-rocks.glb'), barrel: U('whomp/models/barrel.glb') },
    build({ T, S, root, D, LW, rnd, ctex, put, fans }) {
      floor(T, root, ctex(256, 256, (x) => { x.fillStyle = '#d99058'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 500; i++) { x.fillStyle = ['#cc824c', '#e4a06a', '#c47844'][i % 3]; x.fillRect(rnd() * 250, rnd() * 252, 3 + rnd() * 8, 3); } for (let i = 0; i < 30; i++) { x.fillStyle = '#b06a3c'; x.fillRect(rnd() * 250, rnd() * 250, 5, 4); } }), 12, 8);
      const b = bag(T), w = LW / 2, R = [0xc8683c, 0xb85a34, 0xd87c48, 0xa84e30], seats = [];
      // the walls: steps of rock, each one higher and further back; people sit on the lower ones
      for (let r = 0; r < 6; r++) { const z = -D - 2.6 - r * 1.9, h = 0.9 + r * 1.15; for (let x = -23; x < 23;) { const W = 2.2 + rnd() * 2.6, k = h + (rnd() - 0.5) * 0.5; b.box(W, k, 2.6, x + W / 2, G, z - 0.6 + (rnd() - 0.5) * 0.5, R[(r + ((rnd() * 2) | 0)) % 4], 0, 0.72); b.box(W + 0.06, 0.2, 2.66, x + W / 2, G + k - 0.16, z - 0.6, 0xeaa468); if (r < 3 && Math.abs(x + W / 2) < w + 5) for (let u = 0.6; u < W - 0.3; u += 1.2) if (rnd() < 0.62) seats.push({ x: x + u, y: G + k + 0.04, z: z + 0.25, sit: rnd() < 0.7, s: 1.42, ry: (rnd() - 0.5) * 0.4 }); x += W; } }
      // towers of rock left and right, a wooden bridge between them
      const tower = (x, z, s) => { for (let i = 0; i < 6; i++) b.box((3.4 - i * 0.24 + (i % 2) * 0.4) * s, 1.3 * s, (3 - i * 0.2) * s, x + (rnd() - 0.5) * 0.3, G + i * 1.25 * s, z, R[i % 4], rnd() * 0.3, 0.85); }; tower(-w - 5, -D - 0.6, 1); tower(w + 5.2, -D - 1, 1.05);
      // cacti, barrels, a warning sign
      const cactus = (x, z, s) => { b.cyl(0.36 * s, 0.4 * s, 2.7 * s, x, G, z, 0x4f9a4c, 8, 0.75); b.add(new T.SphereGeometry(0.36 * s, 8, 6).translate(x, G + 2.7 * s, z), 0x5aa855); for (const [k, y] of [[-1, 1.1], [1, 1.5]]) { b.box(0.75 * s, 0.36 * s, 0.4 * s, x + k * 0.55 * s, G + y * s, z, 0x4f9a4c); b.cyl(0.22 * s, 0.24 * s, 0.95 * s, x + k * 0.86 * s, G + y * s, z, 0x5aa855, 8); } b.box(0.22 * s, 0.16 * s, 0.22 * s, x, G + 3.02 * s, z, 0xff7ab0); };
      cactus(-w - 2.6, 1.6, 1); cactus(w + 2.7, 0.6, 1.1); cactus(-w - 4.6, 3.4, 0.8); cactus(w + 4.4, 3, 0.8);
      for (const k of [-1, 1]) { const x = k * (w + 1.5), z = -D + 0.7; b.box(0.2, 2, 0.2, x, G, z, 0x7a4a28); b.add(new T.CylinderGeometry(0.85, 0.85, 0.12, 3).rotateX(Math.PI / 2).translate(x, G + 2, z + 0.1), 0xffc23a); b.box(0.16, 0.55, 0.06, x, G + 1.85, z + 0.2, 0x3a2418); b.box(0.16, 0.14, 0.06, x, G + 1.62, z + 0.2, 0x3a2418); }
      root.add(b.mesh()); put('rocks', -w - 3.4, -D + 3, 1.5, 0.5); put('rocks', w + 3.6, -D + 3.4, 1.6, 2.2); put('barrel', w + 3, 4, 1.4, 1);
      return fans(seats); } },

  // QUICK MATHS: the market on the square, fruit and price tags
  market: { mood: { sky: ['#6fc0f0', '#c8e8f0', '#fff0cc'], hemi: [0xfff8e4, 0xb8a080, 1.5], sun: [0xfff0c8, 2.2], fog: 0xd8e4dc }, sign: [0x8a5a30, 0xffe2a0],
    models: { crate: U('bomber/models/crate.glb') },
    build({ T, S, root, D, LW, rnd, ctex, put, fans }) {
      floor(T, root, ctex(256, 256, (x) => { x.fillStyle = '#a89a86'; x.fillRect(0, 0, 256, 256); for (let j = 0; j < 8; j++) for (let i = -1; i < 8; i++) { x.fillStyle = ['#cbbda4', '#c0b198', '#d4c7ae', '#b8aa92'][(rnd() * 4) | 0]; x.fillRect(i * 32 + (j % 2) * 16 + 2, j * 32 + 2, 28, 28); } }), 13, 8.6);
      const b = bag(T), w = LW / 2, seats = [], F = [0xe0452f, 0xf59a2a, 0xf2cf3a, 0x6cb840, 0x8a4ab0, 0xe87a9a], A = [0xd8452f, 0x2f8f9a, 0xe8a02e, 0x4f9a4c];
      // a stall: table with boxes full of fruit, price tags, a striped awning on posts
      const stall = (x, z, L, c, tall = 3.6) => { b.box(L, 1, 1.7, x, G, z, 0xa8703e, 0, 0.7); b.box(L + 0.1, 0.12, 1.85, x, G + 1, z, 0xd8a868); const n = Math.floor(L / 1.25); for (let k = 0; k < n; k++) { const u = x - L / 2 + (k + 0.5) * L / n, hue = F[(rnd() * 6) | 0]; b.box(L / n - 0.12, 0.34, 1.3, u, G + 1.12, z, 0x8a5a30); for (let q = 0; q < 11; q++) b.add(new T.IcosahedronGeometry(0.2, 1).translate(u - 0.32 + (q % 4) * 0.21 + (rnd() - 0.5) * 0.06, G + 1.5 + (q > 7 ? 0.16 : 0), z - 0.42 + Math.floor(q / 4) * 0.4), hue); b.box(0.5, 0.36, 0.06, u, G + 1.32, z + 0.9, 0xfffdf0); b.box(0.3, 0.09, 0.07, u, G + 1.46, z + 0.91, 0x3a2a20); }
        for (const k of [-1, 1]) b.box(0.16, tall, 0.16, x + k * (L / 2), G, z + 0.75, 0x7a4c2a); const m = Math.round(L / 0.7); for (let k = 0; k < m; k++) { const u = x - L / 2 - 0.15 + (k + 0.5) * (L + 0.3) / m, h = k % 2 ? 0xfff6e2 : c; b.add(new T.BoxGeometry((L + 0.3) / m, 0.1, 2.5).rotateX(0.36).translate(u, G + tall + 0.2, z), h); b.box((L + 0.3) / m, 0.4, 0.08, u, G + tall - 0.6, z + 1.2, h); } };
      for (let i = 0, x = -w - 4.5; x < w + 5; i++, x += 5.9) { if (Math.abs(x) > 2) stall(x, -D - 4.4, 4.7, A[i % 4]); }
      stall(-w - 3.9, -D + 1.6, 3.6, A[1], 3.2); stall(w + 4, -D + 1.8, 3.6, A[0], 3.2);
      // houses of the square behind
      for (let i = 0, x = -24; x < 24; i++) { const W = 4.4 + rnd() * 1.6, h = 6.5 + rnd() * 2.2, z = -D - 11.5, c = [0xf2d8a8, 0xe8a888, 0xb8d0b0, 0xf0e8d0, 0xa8c4d8][i % 5]; b.box(W, h, 3, x + W / 2, G, z - 1.5, c, 0, 0.85); b.box(W + 0.3, 0.5, 3.4, x + W / 2, G + h, z - 1.5, 0xa85038); for (let r = 0; r < 2; r++) for (const k of [-0.25, 0.25]) { b.box(1.1, 1.4, 0.12, x + W / 2 + k * W, G + 2.6 + r * 2.1, z + 0.05, 0xffffff); b.box(0.85, 1.15, 0.16, x + W / 2 + k * W, G + 2.72 + r * 2.1, z + 0.05, 0x5f8fae); } x += W; }
      // the customers, bunting, two lamps
      for (let x = -w - 2; x < w + 2; x += 1.25) if (rnd() < 0.72) seats.push({ x: x + (rnd() - 0.5) * 0.4, y: G, z: -D - 1.5 - (rnd() < 0.4 ? 0.9 : 0), s: 1.42, ry: (rnd() - 0.5) * 0.7 });
      for (let i = 0; i < 46; i++) { const x = -w - 6 + i * (2 * w + 12) / 45, k = (i % 15) / 15; b.add(new T.ConeGeometry(0.24, 0.5, 3).rotateX(Math.PI).translate(x, 5.4 - Math.sin(k * Math.PI) * 0.8, -D - 7), [0xff5a3c, 0x2f9bff, 0xffd23a, 0xffffff][i % 4]); }
      root.add(b.mesh()); put('crate', w + 2.8, 3.4, 1.3, 0.7);
      return fans(seats); } },

  // COLOUR CLASH: the paint shop; its colours are soft and not the four of the answers
  paintshop: { mood: { sky: ['#e8d8f0', '#f4e8ea', '#fff4e0'], hemi: [0xfffaf2, 0xc0a8b8, 1.55], sun: [0xfff2dc, 2], fog: 0xece0e6 }, sign: [0x6a4a7a, 0xf4e8ff],
    models: {},
    build({ T, S, root, D, LW, rnd, ctex, put, fans }) {
      const P = [0xf09ab8, 0x9ad4d8, 0xc4a4e4, 0xf6b48a, 0xa8b8ec, 0xe8e0d0], PS = ['#f0a8c0', '#a4d8dc', '#ccb0e8', '#f6c0a0', '#b0bef0'];
      floor(T, root, ctex(512, 512, (x) => { x.fillStyle = '#dccdb8'; x.fillRect(0, 0, 512, 512); for (let j = 0; j < 8; j++) { x.fillStyle = 'rgba(120,96,80,.35)'; x.fillRect(0, j * 64, 512, 2); x.fillRect((j * 197) % 512, j * 64, 2, 64); } for (let i = 0; i < 26; i++) { const u = 40 + rnd() * 432, v = 40 + rnd() * 432, r = 8 + rnd() * 20; x.fillStyle = PS[(rnd() * 5) | 0]; x.beginPath(); x.arc(u, v, r, 0, 7); x.fill(); for (let k = 0; k < 7; k++) { const a = rnd() * 7, d = r * (1.1 + rnd() * 0.7); x.beginPath(); x.arc(u + Math.cos(a) * d, v + Math.sin(a) * d, 2 + rnd() * r * 0.24, 0, 7); x.fill(); } } }), 6, 4);
      const b = bag(T), w = LW / 2, wz = -D - 7, seats = [];
      b.box(60, 15, 0.4, 0, G, wz - 0.3, 0xb99cc6); b.box(60, 1.1, 0.3, 0, G, wz - 0.1, 0x8a6a9a);
      // a tin of paint: silver, a coloured band, paint over the rim
      const tin = (x, y, z, r, c) => { b.cyl(r, r, r * 1.9, x, y, z, 0xd8dce4, 14, 0.75); b.cyl(r * 1.02, r * 1.02, r * 1.1, x, y + r * 0.35, z, c, 14); b.cyl(r * 1.06, r * 1.06, r * 0.14, x, y + r * 1.85, z, 0xf4f6fa, 14); b.cyl(r * 0.9, r * 0.9, r * 0.1, x, y + r * 1.94, z, c, 14); b.box(r * 0.3, r * 0.9, r * 0.12, x + r * 0.3, y + r * 1.05, z + r * 1.0, c); };
      for (const s of [-1, 1]) for (let q = 0; q < 2; q++) { const cx = s * (w - 0.6 + q * 5.2); for (const k of [-1, 1]) b.box(0.22, 6.6, 1.2, cx + k * 2.4, G, wz + 0.7, 0xb8844e); for (let r = 0; r < 4; r++) { b.box(4.9, 0.18, 1.3, cx, G + 0.3 + r * 1.65, wz + 0.7, 0xd8a868); for (let u = -1.85; u < 2; u += 0.92) if (rnd() < 0.9) tin(cx + u, G + 0.48 + r * 1.65, wz + 0.8, 0.38, P[(r + Math.round(u * 1.1) + q + 8) % 6]); } }
      // the chart of colours on the wall in the middle, under the sign
      for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) b.box(0.72, 0.72, 0.1, -2.6 + i * 0.86, G + 1.5 + r * 0.86, wz + 0.05, new T.Color(P[i % 5]).lerp(new T.Color(0xffffff), 0.12 + r * 0.22).getHex());
      // big tins to stand between, giant brushes, a ladder
      tin(-w - 3.2, G, -D + 1, 1.15, P[2]); tin(-w - 5.4, G, 0.4, 0.9, P[0]); tin(w + 3.4, G, -D + 1.2, 1.15, P[1]); tin(w + 5.4, G, 0.6, 0.9, P[3]); tin(-w - 2.9, G, 3, 0.6, P[4]); tin(w + 3, G, 3.2, 0.6, P[2]);
      const brush = (x, z, c, ry) => { const at = (g, dx) => g.rotateZ(Math.PI / 2).translate(dx, 0, 0).rotateY(ry).translate(x, G + 0.32, z); b.add(at(new T.CylinderGeometry(0.16, 0.24, 2.4, 8), 0), 0xd89a58); b.add(at(new T.BoxGeometry(0.9, 0.5, 0.34), -1.4), 0xc8ccd4); b.add(at(new T.BoxGeometry(0.86, 0.9, 0.3), -2.05), c); }; brush(-w - 4.6, 4, P[0], 0.5); brush(w + 5, 4.2, P[1], 2.5);
      for (const k of [-1, 1]) b.box(0.16, 6, 0.16, w + 7.6 + k * 0.6, G, -D - 1.6, 0xe8b45a, 0, 1, 0); for (let r = 0; r < 7; r++) b.box(1.2, 0.12, 0.14, w + 7.6, G + 0.6 + r * 0.8, -D - 1.6, 0xf2c878);
      for (let r = 0; r < 2; r++) { const z = -D - 1.8 - r * 1.5; for (let x = -w - 1.4; x < w + 2; x += 1.35) if (rnd() < 0.74) seats.push({ x: x + (rnd() - 0.5) * 0.3, y: G + r * 0.55, z, s: 1.42, ry: (rnd() - 0.5) * 0.5 }); } b.box(2 * w + 5, 0.55, 1.3, 0, G, -D - 3.4, 0x9a7aac, 0, 0.8);
      root.add(b.mesh()); return fans(seats); } },

  // ECHO TILES: the evening concert; the bars of light behind the band wall move with the round
  concert: { mood: { sky: ['#241a4a', '#4a2a6a', '#8a3a7a'], hemi: [0xffe8ff, 0x6a4a9a, 1.45], sun: [0xffdcc8, 2], sunPos: [6, 13, 9], fog: 0x3a2458 }, sign: [0x2a2040, 0xff9ad0], signUp: 3,
    models: { amp: U('jukebox/models/venue_amp.glb') },
    build({ T, S, root, D, LW, rnd, ctex, put, fans }) {
      floor(T, root, ctex(256, 256, (x) => { for (let j = 0; j < 8; j++) { x.fillStyle = ['#6a4a5e', '#624458', '#725266', '#5c3f52'][j % 4]; x.fillRect(0, j * 32, 256, 32); x.fillStyle = '#3a2438'; x.fillRect(0, j * 32, 256, 2); x.fillRect((j * 97) % 256, j * 32, 2, 32); } }), 10, 6.6);
      const b = bag(T), w = LW / 2, wz = -D - 7.4, seats = [];
      // the curtain, the truss with lamps
      for (let i = 0; i < 40; i++) b.box(1.56, 13, 0.5 + (i % 2) * 0.35, -30 + i * 1.54, G, wz - 1.2, i % 2 ? 0x5a2470 : 0x481c5e, 0, 0.7);
      for (const y of [6.3, 7.1]) b.box(2 * w + 12, 0.14, 0.14, 0, y, wz + 1.6, 0xb8bccc); for (let i = 0; i < 26; i++) { const x = -w - 6 + i * (2 * w + 12) / 25; b.box(0.09, 1, 0.09, x, 6.25, wz + 1.6, 0xa0a4b8, 0, 1, i % 2 ? 0.6 : -0.6); } for (const k of [-1, 1]) for (let i = 0; i < 9; i++) { b.box(0.8, 0.12, 0.12, k * (w + 5.6), G + i * 0.86, wz + 1.6, 0xb8bccc); for (const q of [-1, 1]) if (!i) b.box(0.14, 7.6, 0.14, k * (w + 5.6) + q * 0.4, G, wz + 1.6, 0xb8bccc); }
      const L = [0xff7ab8, 0x7ad0ff, 0xffd87a, 0xa88aff], beams = [];
      for (let i = 0; i < 6; i++) { const x = -w - 3 + i * (2 * w + 6) / 5; if (Math.abs(x) < 2.4) continue; b.cyl(0.34, 0.24, 0.6, x, 5.6, wz + 1.7, 0x22202e, 10); const m = new T.Mesh(new T.ConeGeometry(1.5, 7.2, 20, 1, true).translate(0, -3.6, 0), new T.MeshBasicMaterial({ color: L[i % 4], transparent: true, opacity: 0.13, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending })); m.position.set(x, 5.7, wz + 1.7); root.add(m); beams.push(m); }
      // the wall of light bars
      const n = 26, bars = new T.InstancedMesh(new T.BoxGeometry(0.62, 1, 0.3).translate(0, 0.5, 0), new T.MeshBasicMaterial({ color: 0xffffff }), n), o = new T.Object3D(), c = new T.Color(); bars.frustumCulled = false; for (let i = 0; i < n; i++) bars.setColorAt(i, c.set(L[(i >> 1) % 4]).multiplyScalar(0.8)); root.add(bars);
      const lay = (t, k) => { for (let i = 0; i < n; i++) { o.position.set((i - (n - 1) / 2) * (2 * w + 9) / n, G + 1.3, wz - 0.3); o.scale.set(1, 0.7 + (1.1 + k) * (1 + Math.sin(t * 3.1 + i * 0.9) * 0.6 + Math.sin(t * 5.3 + i * 1.7) * 0.4), 1); o.updateMatrix(); bars.setMatrixAt(i, o.matrix); } bars.instanceMatrix.needsUpdate = true; }; lay(0, 0);
      // steps with the public, records and notes at the sides
      for (let r = 0; r < 2; r++) { const z = -D - 2 - r * 1.7; if (r) b.box(2 * w + 7, 0.7, 1.6, 0, G, z, 0x3a2a5a, 0, 0.8); for (let x = -w - 2; x < w + 2.4; x += 1.3) if (rnd() < 0.78) seats.push({ x: x + (rnd() - 0.5) * 0.4, y: G + r * 0.7, z, s: 1.42, ry: (rnd() - 0.5) * 0.4 }); }
      const note = (x, z, s, hue) => { b.add(new T.SphereGeometry(0.42 * s, 12, 8).scale(1.2, 0.85, 0.6).translate(x, G + 0.45 * s, z), hue); b.box(0.13 * s, 2 * s, 0.13 * s, x + 0.42 * s, G + 0.5 * s, z, hue); b.box(0.85 * s, 0.3 * s, 0.13 * s, x + 0.8 * s, G + 2.2 * s, z, hue, 0, 1, -0.3); }; note(-w - 3.6, 3, 1.1, 0xffd87a); note(w + 3, 3.4, 1, 0xff7ab8);
      for (const [x, z] of [[-w - 5.2, 1.4], [w + 5.2, 1.6]]) { b.cyl(1.2, 1.2, 0.12, x, G, z, 0x1a1622, 24); b.cyl(0.45, 0.45, 0.14, x, G, z, 0xff9ad0, 18); }
      root.add(b.mesh()); put('amp', -w - 3.6, -D - 0.2, 2.6, 0.35); put('amp', w + 3.7, -D - 0.2, 2.6, -0.35); put('amp', -w - 3.7, -D - 0.5, 2.2, 0.35, 2.6); put('amp', w + 3.8, -D - 0.5, 2.2, -0.35, 2.6);
      const crowd = fans(seats); return (t, dt, cheer) => { crowd(t, dt, cheer); lay(t, (cheer || 0) * 0.8); beams.forEach((m, i) => { m.rotation.z = Math.sin(t * 0.7 + i * 1.3) * 0.3; m.rotation.x = -0.15; }); }; } },

  // BALANCE BEAM: the circus
  circus: { mood: { sky: ['#7a2f48', '#c05a4a', '#f0a860'], hemi: [0xfff0dc, 0xb07858, 1.5], sun: [0xffeac0, 2.1], fog: 0xb86850 }, sign: [0x8a2430, 0xffd060], signUp: 3,
    models: { bear: U('arcade/play3d/models/prize-bear.glb'), duck: U('arcade/play3d/models/prize-duck.glb') },
    build({ T, S, root, D, LW, rnd, ctex, put, fans }) {
      floor(T, root, ctex(256, 256, (x) => { x.fillStyle = '#e4bc7c'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 700; i++) { x.fillStyle = ['#d8ae6c', '#eecb90', '#cc9f5e'][i % 3]; x.fillRect(rnd() * 252, rnd() * 252, 2 + rnd() * 5, 2); } }), 11, 7.3);
      const b = bag(T), w = LW / 2, wz = -D - 9, seats = [];
      // the tent: stripes that fall from the top, a scalloped edge
      for (let i = 0; i < 28; i++) { const x = -26 + i * 1.93, h = i % 2 ? 0xfff0d4 : 0xd23a3a; b.box(1.95, 14, 0.3, x, G, wz - 0.5, h, 0, 0.72); b.add(new T.BoxGeometry(1.95, 0.1, 5.4).rotateX(-0.3).translate(x, 8.2, wz + 1.6), h); b.cyl(0.97, 0.97, 0.24, x, 6.4, wz + 4.1, h, 14); }
      // the ring: red and yellow blocks behind the beams, with an entrance of stars at both sides
      const R = 2 * w + 7; for (let i = 0; i < 22; i++) b.box(R / 22 - 0.05, 0.75, 0.75, -R / 2 + (i + 0.5) * R / 22, G, -D - 0.5, i % 2 ? 0xffd060 : 0xd23a3a, 0, 0.85); b.box(R, 0.12, 0.85, 0, G + 0.75, -D - 0.5, 0xfff4dc);
      // three rows of benches full of people
      for (let r = 0; r < 3; r++) { const z = -D - 2.2 - r * 1.75, y = G + 0.35 + r * 0.95; b.box(R + 4, y - G, 1.75, 0, G, z - 0.2, r % 2 ? 0x3a5a9a : 0x34508a, 0, 0.75); b.box(R + 4, 0.14, 0.75, 0, y, z, 0xe8b45a); for (let x = -w - 4; x < w + 4.2; x += 1.25) if (rnd() < 0.8) seats.push({ x: x + (rnd() - 0.5) * 0.3, y: y + 0.12, z, s: 1.42, sit: rnd() < 0.7, ry: (rnd() - 0.5) * 0.4 }); }
      // drums for the animals, big balls, a hoop
      const drum = (x, z, s) => { b.cyl(1.05 * s, 1.25 * s, 1.1 * s, x, G, z, 0x2f6fc0, 18, 0.85); b.cyl(1.15 * s, 1.15 * s, 0.16 * s, x, G + 1.1 * s, z, 0xffd060, 18); b.cyl(1.32 * s, 1.32 * s, 0.16 * s, x, G, z, 0xffd060, 18); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; b.box(0.26 * s, 0.26 * s, 0.1, x + Math.sin(a) * 1.18 * s, G + 0.42 * s, z + Math.cos(a) * 1.18 * s, 0xffffff, a, 1, 0); } }; drum(-w - 3.2, -D + 2.4, 1); drum(w + 3.4, -D + 2.4, 1);
      const ball = (x, z, r, c, d) => { for (let k = 0; k < 8; k++) b.add(new T.SphereGeometry(r, 3, 10, k * Math.PI / 4, Math.PI / 4).rotateZ(0.4).translate(x, G + r, z), k % 2 ? c : d); }; ball(-w - 4.8, 2.6, 0.9, 0x2f9bff, 0xffffff); ball(w + 4.6, 3, 0.8, 0xff7ab0, 0xfff4dc); ball(w + 3, 4.2, 0.5, 0xffd23a, 0xd23a3a);
      b.add(new T.TorusGeometry(1.2, 0.12, 8, 28).translate(-w - 5.4, G + 1.9, -D + 0.6), 0xffb030); b.box(0.16, 0.8, 0.16, -w - 5.4, G, -D + 0.6, 0x8a5a30);
      for (let i = 0; i < 46; i++) { const k = (i % 15) / 15; b.add(new T.ConeGeometry(0.24, 0.5, 3).rotateX(Math.PI).translate(-w - 6 + i * (2 * w + 12) / 45, 5.9 - Math.sin(k * Math.PI) * 0.7, -D - 7.4), [0xffd060, 0x2f9bff, 0xffffff, 0x4fc07a][i % 4]); }
      root.add(b.mesh()); put('bear', -w - 3.2, -D + 2.4, 2, 0.4, 1.26); put('duck', w + 3.4, -D + 2.4, 1.7, -0.4, 1.26);
      return fans(seats); } },

  // NUMBER RUSH: the classroom
  classroom: { mood: { sky: ['#a8d8f0', '#dcefe8', '#fff4d8'], hemi: [0xfff8ea, 0xc0a888, 1.55], sun: [0xfff0cc, 2], fog: 0xe8e0c8 }, sign: [0x9a6636, 0xe0b070],
    models: { chalkboard: U('arcade/models/low/chalkboard.glb') },
    build({ T, S, root, D, LW, rnd, ctex, put, fans }) {
      floor(T, root, ctex(256, 256, (x) => { for (let j = 0; j < 8; j++) { x.fillStyle = ['#c08a58', '#b67f4e', '#c89362', '#bb8553'][j % 4]; x.fillRect(0, j * 32, 256, 32); x.fillStyle = '#8f5f38'; x.fillRect(0, j * 32, 256, 2); x.fillRect((j * 97) % 256, j * 32, 2, 32); } }), 10, 6.6);
      const b = bag(T), w = LW / 2, wz = -D - 7.4, C = [0xe5533c, 0x2f8fd8, 0xf2c23a, 0x3fae6a, 0x9a6ad0, 0xf0f0e8];
      // the wall: cream above, green below, two windows, shelves with books
      b.box(60, 15, 0.4, 0, G, wz - 0.25, 0xf4e6c4); b.box(60, 2.6, 0.2, 0, G, wz, 0x7fb08a); b.box(60, 0.22, 0.35, 0, G + 2.6, wz + 0.05, 0xfaf4e2);
      for (const x of [-w - 5.4, w + 5.4]) { b.box(5, 4.4, 0.3, x, G + 3.3, wz + 0.05, 0xffffff); b.box(4.4, 3.8, 0.3, x, G + 3.6, wz + 0.1, 0x9fd8f4); b.box(4.4, 1.1, 0.32, x, G + 3.6, wz + 0.11, 0x8fc870); b.box(0.2, 3.8, 0.4, x, G + 3.6, wz + 0.12, 0xffffff); b.box(4.4, 0.2, 0.4, x, G + 5.4, wz + 0.12, 0xffffff); for (const k of [-1, 1]) b.box(0.8, 4.8, 0.4, x + k * 2.7, G + 3.1, wz + 0.3, 0xe5533c); }
      for (const x of [-w + 0.4, w - 0.4]) { b.box(4.4, 5.6, 0.9, x, G, wz + 0.6, 0x8a5a34, 0, 0.8); for (let r = 0; r < 4; r++) { b.box(4, 1.12, 0.3, x, G + 0.2 + r * 1.34, wz + 1, 0x5f3c22); let u = -1.9; while (u < 1.7) { const q = 0.2 + rnd() * 0.16, h = 0.72 + rnd() * 0.3; if (rnd() < 0.9) b.box(q, h, 0.4, x + u + q / 2, G + 0.2 + r * 1.34, wz + 1.1, C[(rnd() * 6) | 0]); u += q + 0.03; } } }
      // benches with desks where the class sits
      const seats = []; for (let r = 0; r < 2; r++) for (let x = -w - 1.6; x < w + 2; x += 3.4) { const z = -D - 2.1 - r * 2.1; b.box(2.8, 0.18, 0.95, x, G + 0.86, z + 0.55, 0xe0b070); for (const k of [-1.2, 1.2]) b.box(0.16, 0.86, 0.8, x + k, G, z + 0.55, 0x6a7a86); b.box(2.6, 0.14, 0.6, x, G + 0.5, z - 0.35, 0xc88a4a); if (rnd() < 0.8) b.box(0.6, 0.09, 0.45, x + (rnd() - 0.5), G + 1.04, z + 0.55, C[(rnd() * 5) | 0], rnd()); for (const k of [-0.65, 0.65]) if (rnd() < 0.9) seats.push({ x: x + k, y: G + 0.5, z: z - 0.35, sit: true, s: 1.42, ry: (rnd() - 0.5) * 0.4 }); }
      // the globe, big pencils, letter blocks
      { const x = w + 3.6, z = -D + 0.2; b.cyl(0.9, 1.05, 0.3, x, G, z, 0x7a4a28, 16); b.cyl(0.12, 0.12, 1, x, G + 0.3, z, 0xd8a840, 8); b.add(new T.SphereGeometry(1.25, 20, 14).translate(x, G + 2.4, z), 0x3a94d8); for (const [a, e, s] of [[0.2, 0.3, 0.62], [1, -0.2, 0.7], [-0.9, 0.5, 0.55], [-0.5, -0.5, 0.45], [1.8, 0.5, 0.5]]) b.add(new T.SphereGeometry(s, 10, 8).scale(1, 1, 0.24).translate(0, 0, 1.17).rotateX(-e).rotateY(a).translate(x, G + 2.4, z), 0x6cc05a); b.add(new T.TorusGeometry(1.42, 0.08, 6, 24, 3.3).rotateZ(-1.9).translate(x, G + 2.4, z), 0xd8a840); }
      const pencil = (x, z, c, ry) => { b.add(new T.CylinderGeometry(0.3, 0.3, 3, 6).translate(0, 0, 0).rotateZ(Math.PI / 2).rotateY(ry).translate(x, G + 0.3, z), c, 0.8); const d = new T.Vector3(Math.cos(ry), 0, -Math.sin(ry)); b.add(new T.ConeGeometry(0.3, 0.7, 6).rotateZ(-Math.PI / 2).rotateY(ry).translate(x + d.x * 1.85, G + 0.3, z + d.z * 1.85), 0xf0d0a0); b.add(new T.CylinderGeometry(0.3, 0.3, 0.4, 6).rotateZ(Math.PI / 2).rotateY(ry).translate(x - d.x * 1.7, G + 0.3, z - d.z * 1.7), 0xf08a9a); };
      pencil(-w - 3.6, 2.6, 0xf2c23a, 0.9); pencil(w + 3.4, 3, 0x2f8fd8, 2.2);
      const cubes = [[-w - 3.4, -D + 2.6, 0], [-w - 4.7, -D + 2.4, 1], [-w - 4, -D + 2.5, 2, 1.25], [w + 4.4, -D + 3, 3]]; for (const [x, z, k, y] of cubes) { b.box(1.2, 1.2, 1.2, x, G + (y || 0), z, C[k], (k - 1) * 0.2, 0.85); }
      root.add(b.mesh()); put('chalkboard', -w - 4, -D - 1, 3.8, 0.5);
      const face = (txt, x, y, z, ry, s) => { const m = new T.Mesh(new T.PlaneGeometry(s, s), new T.MeshBasicMaterial({ transparent: true, map: ctex(64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.fillStyle = '#fff8e8'; g.font = '900 54px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 32, 35); }) })); m.position.set(x, y, z); m.rotation.y = ry; root.add(m); };
      cubes.forEach(([x, z, k, y], i) => { const ry = (k - 1) * 0.2; face(['+', '7', '2', '='][i], x + Math.sin(ry) * 0.62, G + (y || 0) + 0.6, z + Math.cos(ry) * 0.62, ry, 1.05); });
      return fans(seats); } },

  // ODD ONE OUT: the picture gallery; the board is the biggest picture
  gallery: { mood: { sky: ['#6a3040', '#8a4450', '#a85c58'], hemi: [0xfff0e0, 0x8a5a50, 1.5], sun: [0xffecd0, 2], fog: 0x8a4a50 }, sign: [0xb8862a, 0xffe08a],
    models: {},
    build({ T, S, root, D, LW, rnd, ctex, put, fans }) {
      floor(T, root, ctex(256, 256, (x) => { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { x.fillStyle = (i + j) % 2 ? '#e8dcc8' : '#5a4a58'; x.fillRect(i * 64, j * 64, 64, 64); x.fillStyle = 'rgba(255,255,255,.16)'; x.fillRect(i * 64 + 6 + rnd() * 20, j * 64 + 8 + rnd() * 40, 24, 2); } }), 12, 8);
      const b = bag(T), w = LW / 2, wz = -D - 7, GOLD = 0xd8a63a, C = [0xe5533c, 0x2f8fd8, 0xf2c23a, 0x3fae6a, 0x9a6ad0, 0xf08ab0];
      b.box(60, 16, 0.4, 0, G, wz - 0.25, 0xa23c46); b.box(60, 2.2, 0.3, 0, G, wz, 0x6a3428); b.box(60, 0.25, 0.5, 0, G + 2.2, wz + 0.05, GOLD); b.box(60, 0.5, 0.7, 0, G + 11, wz + 0.1, GOLD);
      // pictures: a landscape, a face, plain shapes; every frame is gold
      const pic = (x, y, W, H, k) => { b.box(W + 0.6, H + 0.6, 0.24, x, y - 0.3, wz + 0.1, GOLD); b.box(W + 0.24, H + 0.24, 0.26, x, y - 0.12, wz + 0.12, 0x7a5418); const z = wz + 0.26, q = (dx, dy, a, h, c, d = 0.04) => b.box(a, h, d, x + dx, y + dy, z, c); b.box(W, H, 0.06, x, y, z - 0.03, [0x9fd8f4, 0xf6e2b8, 0xfaf4e8, 0x2a3a6a][k % 4]);
        if (k % 4 === 0) { q(0, 0, W, H * 0.35, 0x6cb858); b.add(new T.ConeGeometry(W * 0.24, H * 0.42, 4).scale(1, 1, 0.1).translate(x - W * 0.14, y + H * 0.54, z), 0x8a94ac); q(W * 0.24, H * 0.66, W * 0.13, W * 0.13, 0xffd84a); } else if (k % 4 === 1) { b.add(new T.SphereGeometry(H * 0.29, 14, 10).scale(1, 1.1, 0.14).translate(x, y + H * 0.52, z), C[k % 6]); for (const s of [-1, 1]) q(s * H * 0.1, H * 0.54, H * 0.06, H * 0.1, 0x20123a, 0.24); q(0, H * 0.38, H * 0.2, H * 0.04, 0x20123a, 0.24); q(0, H * 0.82, 0.12, H * 0.1, 0x4f9a44); } else if (k % 4 === 2) { q(-W * 0.2, H * 0.12, W * 0.32, H * 0.5, C[0]); q(W * 0.2, H * 0.42, W * 0.36, H * 0.42, C[1]); q(W * 0.12, H * 0.1, W * 0.5, H * 0.2, C[2]); } else for (let i = 0; i < 9; i++) q((rnd() - 0.5) * W * 0.8, H * (0.35 + rnd() * 0.55), 0.14, 0.14, 0xfff0a0); };
      [[-w - 9, 3.2, 3.4, 2.6, 2], [-w - 4.2, 2.9, 3, 3.6, 1], [-w + 0.6, 3.4, 3.2, 2.5, 0], [w - 0.6, 3.4, 3.2, 2.5, 3], [w + 4.2, 2.9, 3, 3.6, 5], [w + 9, 3.2, 3.4, 2.6, 4]].forEach(([x, y, W, H, k]) => pic(x, y, W, H, k));
      for (const x of [-w - 1.8, w + 1.8]) { b.cyl(0.42, 0.5, 9, x, G + 0.6, wz + 0.9, 0xf0e4d0, 14); b.box(1.5, 0.6, 1.5, x, G, wz + 0.9, 0xd8c8b0); b.box(1.5, 0.5, 1.5, x, G + 9.4, wz + 0.9, 0xd8c8b0); }
      // statues on stands: a vase, a ring, a stone fruit
      const stand = (x, z) => { b.box(1.4, 1.5, 1.4, x, G, z, 0xf4ecdc, 0, 0.85); b.box(1.6, 0.16, 1.6, x, G + 1.5, z, 0xffffff); return G + 1.66; };
      { const x = -w - 2.6, z = -D + 0.6, y = stand(x, z); b.add(new T.LatheGeometry([[0, 0], [0.35, 0], [0.62, 0.5], [0.58, 0.95], [0.24, 1.35], [0.4, 1.6]].map((q) => new T.Vector2(...q)), 16).translate(x, y, z), 0x2f8fd8); b.cyl(0.6, 0.6, 0.12, x, y + 0.62, z, 0xffffff, 16); }
      { const x = w + 2.6, z = -D + 0.6, y = stand(x, z); b.add(new T.TorusGeometry(0.62, 0.2, 10, 22).rotateY(0.5).translate(x, y + 0.82, z), GOLD); }
      { const x = -w - 3.4, z = 2.4, y = stand(x, z); b.add(new T.SphereGeometry(0.62, 14, 10).scale(1.1, 1, 1.1).translate(x, y + 0.6, z), 0xe4dccc); b.box(0.12, 0.4, 0.12, x, y + 1.15, z, 0xd0c8b8); }
      { const x = w + 3.4, z = 2.4, y = stand(x, z); for (let i = 0; i < 3; i++) b.box(0.9 - i * 0.22, 0.5, 0.9 - i * 0.22, x, y + i * 0.5, z, C[i], i * 0.5); }
      // red ropes in front of the visitors
      for (let x = -w - 6; x <= w + 6.1; x += 2.4) { b.cyl(0.08, 0.08, 1.05, x, G, -D - 1.2, GOLD, 8); b.cyl(0.28, 0.32, 0.1, x, G, -D - 1.2, GOLD, 12); b.add(new T.SphereGeometry(0.15, 8, 6).translate(x, G + 1.12, -D - 1.2), GOLD); if (x < w + 5) for (let k = 0; k < 6; k++) { const u = (k + 0.5) / 6; b.box(0.42, 0.13, 0.13, x + 2.4 * u, G + 0.84 - Math.sin(u * Math.PI) * 0.26, -D - 1.2, 0xc8263a); } }
      const seats = []; for (const [z, p] of [[-D - 2.2, 0.75], [-D - 3.5, 0.6]]) for (let x = -w - 3; x < w + 3.2; x += 1.2) if (rnd() < p) seats.push({ x: x + (rnd() - 0.5) * 0.4, y: G, z: z + (rnd() - 0.5) * 0.3, s: 1.42, ry: (rnd() - 0.5) * 0.6 });
      root.add(b.mesh()); return fans(seats); } },

  // HEARTBEAT: the ward of the toy hospital
  clinic: { mood: { sky: ['#a8e0e8', '#d0f0ee', '#f4fbf6'], hemi: [0xf8ffff, 0x90b8b0, 1.55], sun: [0xfffaf0, 1.9], fog: 0xd0ecea }, sign: [0x2f8f8a, 0xffffff],
    models: {},
    build({ T, S, root, D, LW, rnd, ctex, put, fans }) {
      floor(T, root, ctex(256, 256, (x) => { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { x.fillStyle = (i + j) % 2 ? '#dff2ee' : '#a9d8d2'; x.fillRect(i * 64, j * 64, 64, 64); } }), 12, 8);
      const b = bag(T), l = bag(T), w = LW / 2, wz = -D - 7, R = 0xe5403f, W = 0xffffff;
      b.box(60, 15, 0.4, 0, G, wz - 0.25, 0xf2fbf8); b.box(60, 2.8, 0.2, 0, G, wz, 0x7cc4bc); b.box(60, 0.2, 0.35, 0, G + 2.8, wz + 0.05, W);
      const cross = (x, y, z, s) => { b.box(s, s * 0.32, 0.1, x, y - s * 0.16, z, R); b.box(s * 0.32, s, 0.1, x, y - s * 0.5, z, R); };
      for (const s of [-1, 1]) { const x = s * (w + 5.4); b.box(4.6, 3.8, 0.3, x, G + 3.6, wz + 0.05, W); b.box(4, 3.2, 0.3, x, G + 3.9, wz + 0.1, 0x9fd8f4); b.box(4, 0.9, 0.32, x, G + 3.9, wz + 0.11, 0x8fc870); b.box(0.18, 3.2, 0.4, x, G + 3.9, wz + 0.12, W); b.box(1.9, 5.2, 0.24, s * (w + 1), G, wz + 0.1, 0xd8efe9); b.box(1.5, 4.8, 0.26, s * (w + 1), G, wz + 0.12, 0x58aca4); b.box(0.7, 1.2, 0.3, s * (w + 1), G + 3, wz + 0.12, 0xdff6ff); cross(s * (w - 2), G + 5.6, wz + 0.1, 1.5); }
      // beds with teddy bears, screens between them
      const bear = (x, y, z, c, ry) => { const p = (r, dx, dy, dz, k = 0) => b.add(new T.SphereGeometry(r, 10, 8).translate(dx, dy, dz).rotateY(ry).translate(x, y, z), k || c); p(0.42, 0, 0.42, 0); p(0.36, 0, 1.02, 0); for (const s of [-1, 1]) { p(0.14, s * 0.27, 1.32, 0); p(0.15, s * 0.42, 0.56, 0.16); p(0.17, s * 0.24, 0.12, 0.34); p(0.045, s * 0.13, 1.08, 0.33, 0x20123a); } p(0.15, 0, 0.94, 0.27, 0xf6e2c0); };
      const bed = (x, z, c, k) => { b.box(2.4, 0.2, 3.4, x, G + 0.7, z, 0xb8c8cc); b.box(2.3, 0.45, 3.2, x, G + 0.9, z, W, 0, 0.9); b.box(2.36, 0.5, 1.9, x, G + 0.92, z + 0.7, c, 0, 0.9); b.box(1.5, 0.3, 0.7, x, G + 1.33, z - 1.15, 0xeaf6ff); for (const s of [-1, 1]) for (const u of [-1.5, 1.5]) b.box(0.14, 0.75, 0.14, x + s * 1.1, G, z + u, 0x8a9aa0); b.box(2.5, 1.5, 0.14, x, G + 0.7, z - 1.7, 0x8fb0b4); b.box(2.5, 1, 0.14, x, G + 0.7, z + 1.7, 0x8fb0b4); bear(x, G + 1.36, z - 0.5, k, 0.2 * Math.sign(-x)); };
      bed(-w - 2.5, -D - 1.2, 0x6ab0e8, 0xb87a48); bed(w + 2.5, -D - 1.2, 0xf4a0b8, 0xd8a868); bed(-w - 6.2, -D - 1.6, 0xf2d060, 0x9a9aa8); bed(w + 6.2, -D - 1.6, 0x88cc88, 0xe8d8c0);
      // drips, a trolley with bottles, a big medicine bottle and plasters
      for (const s of [-1, 1]) { const x = s * (w + 0.9), z = -D - 0.8; b.cyl(0.05, 0.05, 3.6, x, G, z, 0x9aaab0, 6); b.cyl(0.42, 0.42, 0.08, x, G, z, 0x7a8a90, 10); b.box(0.7, 0.06, 0.06, x, G + 3.55, z, 0x9aaab0); b.box(0.4, 0.75, 0.16, x + 0.28, G + 2.7, z, s > 0 ? 0xf07a8a : 0x9ae0f0); }
      { const x = -w - 2.8, z = 2.4; b.box(2, 0.12, 1.1, x, G + 0.35, z, 0xc8d6da); b.box(2, 0.12, 1.1, x, G + 1.25, z, 0xc8d6da); for (const s of [-1, 1]) for (const u of [-1, 1]) b.box(0.08, 1.3, 0.08, x + s * 0.92, G, z + u * 0.46, 0x8a9aa0); [0xe5533c, 0x3fae6a, 0x2f8fd8, 0xf2c23a].forEach((c, i) => { b.cyl(0.17, 0.17, 0.5, x - 0.66 + i * 0.44, G + 1.37, z, c, 10); b.cyl(0.1, 0.1, 0.16, x - 0.66 + i * 0.44, G + 1.87, z, W, 8); }); }
      { const x = w + 2.9, z = 2.3; b.cyl(0.8, 0.8, 1.7, x, G, z, 0xe88a3a, 16); b.cyl(0.62, 0.62, 0.5, x, G + 1.7, z, W, 16); b.cyl(0.82, 0.82, 0.8, x, G + 0.45, z, W, 16); cross(x, G + 0.85, z + 0.84, 0.6); }
      const seats = []; for (const [z, p] of [[-D - 4, 0.7], [-D - 5.2, 0.55]]) for (let x = -w + 0.4; x < w; x += 1.2) if (rnd() < p) seats.push({ x: x + (rnd() - 0.5) * 0.4, y: G, z, s: 1.42, ry: (rnd() - 0.5) * 0.5 });
      root.add(b.mesh()); return fans(seats); } },
};

// what a place needs before it can be built; loaded once, on the first game that is played there
export function placeLoader(loader, meshOf) { const got = {}, all = []; return { all, meshOf, get: (id) => got[id], load(id) { const p = PLACES[id]; if (!p) return Promise.resolve(); const M = {}; return got[id]?.ready || (got[id] = { M, ready: Promise.all(Object.entries(p.models).map(([n, url]) => loader.loadAsync(url).then((g) => { M[n] = meshOf(g); if (M[n].material.metalness > 0.1) M[n].material.metalness = 0.1;   /* there is no room to mirror here: metal would be black */ all.push(M[n].geo, M[n].material); }, () => null))) }).ready; } }; }

export function buildPlace(T, S, A, id, root, { D, LW, rnd, ctex, makeFans, haze }) { const p = PLACES[id], M = A.places.get(id)?.M || {}, size = new T.Vector3();
  const put = (n, x, z, h, ry = 0, up = 0) => { let m = M[n]; if (!m && S.mod && S.mod[n]) { m = M[n] = A.places.meshOf(S.mod[n]); A.places.all.push(m.geo, m.material); } if (!m) return null;   /* the game's own models may stand around too */ if (!m.geo.boundingBox) m.geo.computeBoundingBox(); const bb = m.geo.boundingBox, k = h / Math.max(0.01, bb.getSize(size).y), o = new T.Mesh(m.geo, m.material); o.scale.setScalar(k); o.position.set(x, G + up - bb.min.y * k, z); o.userData.y0 = o.position.y; o.rotation.y = ry; o.castShadow = o.receiveShadow = true; root.add(o); return o; };
  const fans = (seats) => { const f = makeFans(T, seats.map((q) => ({ row: 0, k: rnd() * 6, hop: 0.6 + rnd() * 0.7, ...q })), { haze }); root.add(f.mesh); return (t, dt, cheer) => f.tick(t, dt, Math.min(1, cheer || 0), { x: Math.sin(t * 0.37) * LW * 0.35, z: 2 }); };
  const f = bag(T); return { tick: p.build({ T, S, root, D, LW, rnd, ctex, put, fans }), frame: (w, h, y, z) => { frame(f, w, h, y, z, ...p.sign, id !== 'bedroom'); root.add(f.mesh()); } }; }
