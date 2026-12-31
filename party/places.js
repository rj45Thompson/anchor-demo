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
};

// what a place needs before it can be built; loaded once, on the first game that is played there
export function placeLoader(loader, meshOf) { const got = {}, all = []; return { all, get: (id) => got[id], load(id) { const p = PLACES[id]; if (!p) return Promise.resolve(); const M = {}; return got[id]?.ready || (got[id] = { M, ready: Promise.all(Object.entries(p.models).map(([n, url]) => loader.loadAsync(url).then((g) => { M[n] = meshOf(g); all.push(M[n].geo, M[n].material); }, () => null))) }).ready; } }; }

export function buildPlace(T, S, A, id, root, { D, LW, rnd, ctex, makeFans, haze }) { const p = PLACES[id], M = A.places.get(id)?.M || {}, size = new T.Vector3();
  const put = (n, x, z, h, ry = 0, up = 0) => { const m = M[n]; if (!m) return null; if (!m.geo.boundingBox) m.geo.computeBoundingBox(); const bb = m.geo.boundingBox, k = h / Math.max(0.01, bb.getSize(size).y), o = new T.Mesh(m.geo, m.material); o.scale.setScalar(k); o.position.set(x, G + up - bb.min.y * k, z); o.userData.y0 = o.position.y; o.rotation.y = ry; o.castShadow = o.receiveShadow = true; root.add(o); return o; };
  const fans = (seats) => { const f = makeFans(T, seats.map((q) => ({ row: 0, k: rnd() * 6, hop: 0.6 + rnd() * 0.7, ...q })), { haze }); root.add(f.mesh); return (t, dt, cheer) => f.tick(t, dt, Math.min(1, cheer || 0), { x: Math.sin(t * 0.37) * LW * 0.35, z: 2 }); };
  const f = bag(T); return { tick: p.build({ T, S, root, D, LW, rnd, ctex, put, fans }), frame: (w, h, y, z) => { frame(f, w, h, y, z, ...p.sign, id !== 'bedroom'); root.add(f.mesh()); } }; }
