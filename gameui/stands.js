// Real 3D stands, one block for every arena: rows of blocky fans (the two spectators of Saltwater Slam, volley/models) in team colours on wooden
// steps, a back wall with pillars and banners, low advertising boards with a rail, roof lights with beams, and the wall and lights mirrored under the floor
// (so give the floor an opacity of about 0.84). The stands look towards +z; `front` is the z of the boards.
//   const make = await standsKit(gltfLoader, {base: '../', front: -4.6}), st = make(scene, x);   every frame   st.tick(now, {on, jump, sad, slim})
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const tex = (w, h, fn, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...rep); } return t; };
export async function standsKit(loader, { base = '../', front: FRONT = -4.6 } = {}) {
const poleMat = new T.MeshStandardMaterial({ color: 0x1c1f2c, roughness: 0.5, metalness: 0.5 });
const flashT = tex(64, 64, (x) => { const g2 = x.createRadialGradient(32, 32, 1, 32, 32, 31); g2.addColorStop(0, '#fff'); g2.addColorStop(0.25, 'rgba(255,250,230,.8)'); g2.addColorStop(1, 'rgba(255,250,230,0)'); x.fillStyle = g2; x.fillRect(0, 0, 64, 64); });
const wallTex = tex(256, 256, (x, w, h) => { x.fillStyle = '#3a2f5c'; x.fillRect(0, 0, w, h); for (let r = 0; r < 8; r++) for (let c = 0; c < 5; c++) { x.fillStyle = (r + c) % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.10)'; x.fillRect(c * 64 - (r % 2) * 32 + 2, r * 32 + 2, 60, 28); } }, [12, 3]);
const coneG = new T.CylinderGeometry(1.5, 0.16, 7, 20, 1, true); coneG.translate(0, 3.5, 0); coneG.rotateX(Math.PI / 2);
const coneT = tex(4, 128, (x) => { const g = x.createLinearGradient(0, 128, 0, 0); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 4, 128); });
const bannerG = (() => { const s = new T.Shape(); s.moveTo(-0.6, 1); s.lineTo(0.6, 1); s.lineTo(0.6, -0.7); s.lineTo(0, -1.15); s.lineTo(-0.6, -0.7); return new T.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false }); })();
const FANS = await Promise.all(['man', 'woman'].map(async (nm) => { let g2, mt; const sc = (await loader.loadAsync(`${base}volley/models/spectator-${nm}.glb`)).scene; sc.updateMatrixWorld(true); sc.traverse((o) => { if (o.isMesh) { const src = o.geometry, f = new T.BufferGeometry(); for (const [k, a] of Object.entries(src.attributes)) { const out = new Float32Array(a.count * a.itemSize); for (let v = 0; v < a.count; v++) for (let c = 0; c < a.itemSize; c++) out[v * a.itemSize + c] = a.getComponent(v, c); f.setAttribute(k, new T.BufferAttribute(out, a.itemSize)); } f.setIndex(src.index); f.applyMatrix4(o.matrixWorld); g2 = f; mt = o.material; } });
  g2.rotateY(-Math.PI / 2); g2.computeBoundingBox(); const b = g2.boundingBox, k = 1 / (b.max.y - b.min.y); g2.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); g2.scale(k, k, k); return { g2, mt }; }));
const CLOTH = ['smoothstep(1.15, 1.5, max(c.g, c.b) / max(c.r, 0.004))', 'smoothstep(0.55, 0.65, c.g / max(c.r, 0.004)) * (1.0 - smoothstep(0.25, 0.4, c.b / max(c.g, 0.004)))'];   // which part of the picture is shirt and trousers
const TEAM = [0xff7a24, 0xff7a24, 0xffa53a, 0xf4ead2, 0x2f49c8, 0xe2402a, 0x3f9c4c, 0x8a4cc0, 0xe86a9c, 0x25a3a0].map((c) => new T.Color(c)), ROWS = 7, PER = 17, STEP = { z: 0.88, y: 0.72, y0: 0.45 }, TALL = [1.02, 1.22, 1.22, 1.42];
let cs = 5; const cr = () => (cs = (cs * 16807) % 2147483647) / 2147483647;
const woodT = tex(256, 64, (x, w, h) => { x.fillStyle = '#8a5a34'; x.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { x.strokeStyle = cr() < 0.5 ? 'rgba(40,20,8,.35)' : 'rgba(255,205,140,.16)'; x.beginPath(); const y = cr() * h; x.moveTo(0, y); x.lineTo(w, y + cr() * 6 - 3); x.stroke(); } x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(0, h - 5, w, 5); }, [9, 1]);
const ADS = [['ZIP COLA', '#c8321e', '#fff3d6'], ['BIG FIN SHOES', '#1f3f9c', '#ffd35a'], ['MOLE ST. PIZZA', '#f0b429', '#4a1608'], ['STAR HOP', '#2b1a4a', '#7fe6ff'], ['CLUCK BUCKET', '#f4ead2', '#c8321e']];   // made-up names
const adT = tex(2048, 128, (x, w, h) => ADS.forEach(([t2, a, b], i) => { const q = w / ADS.length; x.fillStyle = a; x.fillRect(i * q, 0, q, h); x.fillStyle = b; x.fillRect(i * q + 10, 10, q - 20, 5); x.fillRect(i * q + 10, h - 15, q - 20, 5); x.font = '700 74px Impact,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t2, (i + 0.5) * q, h / 2 + 4, q - 40); x.fillStyle = '#14100c'; x.fillRect(i * q - 3, 0, 6, h); }), [3, 1]);
const adM = new T.MeshStandardMaterial({ map: adT, roughness: 0.6 });
// what some of them bring, in the space of one fan (1 high, feet at 0): a foam finger, a scarf, a painted sign
const put = (g, x, y, z) => { g.translate(x, y, z); return g; }, GEAR = [
  mergeGeometries([put(new T.BoxGeometry(0.15, 0.17, 0.06), 0.35, 1.0, 0.02), put(new T.CapsuleGeometry(0.036, 0.17, 3, 8), 0.325, 1.16, 0.02), put(new T.CapsuleGeometry(0.028, 0.05, 3, 8).rotateZ(1.1), 0.45, 1.0, 0.02)]),
  mergeGeometries([put(new T.TorusGeometry(0.115, 0.036, 6, 14).rotateX(Math.PI / 2), 0, 0.755, 0), put(new T.BoxGeometry(0.07, 0.27, 0.03), 0.06, 0.62, 0.13)]),
  put(new T.BoxGeometry(0.66, 0.36, 0.02), 0, 1.13, 0.02)];
const signT = tex(256, 512, (x) => ['GO GO!', 'SWISH', 'NO. 1', 'HOOP!'].forEach((t2, i) => { x.fillStyle = '#fff'; x.fillRect(0, i * 128, 256, 128); x.fillStyle = '#1b1430'; x.font = '700 78px Impact,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t2, 128, i * 128 + 68, 230); }));
const railM = new T.MeshStandardMaterial({ color: 0xe0a82e, roughness: 0.3, metalness: 0.6 });
const footT = tex(8, 64, (x) => { const g3 = x.createLinearGradient(0, 0, 0, 64); g3.addColorStop(0, 'rgba(10,6,16,.75)'); g3.addColorStop(1, 'rgba(10,6,16,0)'); x.fillStyle = g3; x.fillRect(0, 0, 8, 64); });
return function stands(scene, X = 0) {
  const u = { uT: { value: 0 }, uJ: { value: 0 }, uS: { value: 0 }, uC: { value: 1 } }, mats = [], grp = new T.Group(), mir = new T.Group(); grp.position.x = mir.position.x = X; mir.scale.y = -1; scene.add(grp, mir);
  const spots = [[], []]; for (let row = 0; row < ROWS; row++) for (let j = 0; j < PER; j++) spots[cr() < 0.5 ? 0 : 1].push({ x: (j - (PER - 1) / 2) * 0.84 + (row % 2) * 0.42 + (cr() - 0.5) * 0.14, y: STEP.y0 + row * STEP.y, z: FRONT - 0.62 - row * STEP.z, s: TALL[Math.floor(cr() * 4)] + cr() * 0.08, r: (cr() - 0.5) * 0.7, c: TEAM[Math.floor(cr() * TEAM.length)], c2: TEAM[Math.floor(cr() * TEAM.length)], p: cr() * 6.28, up: cr() < 0.28 ? 0 : 0.85 + cr() * 0.15, gear: Math.floor(cr() * 9) });
  for (const q2 of spots.flat()) if (Math.abs(q2.x) < 1.5) { q2.up = 1; q2.gear = 9; } else if (q2.gear === 0 || q2.gear === 2) q2.up = 0;   // a finger or a sign is held up; right behind the hoop they keep still and hold nothing, so the board stands out
  // the same moves for a fan and for what the fan holds: hop, sway, fold up after a miss
  const MOVE = 'vDim = 1.0 - 0.72 * uC * (1.0 - smoothstep(1.3, 3.4, abs(instanceMatrix[3].x)));   /* round the hoop the seats are dark while you aim */ float hop = abs(sin(uT * 8.0 + aP)); transformed.y *= 1.0 - 0.36 * uS; transformed.z += transformed.y * transformed.y * 0.3 * uS; transformed.x += transformed.y * 0.05 * sin(uT * 2.0 + aP); transformed.y += 0.02 * abs(sin(uT * 2.6 + aP)) + uJ * 0.4 * hop;';
  const o3 = new T.Object3D(), crowd = (geo, m, list, col) => {   // sorted from the middle out: narrow lanes just draw fewer
    const im = new T.InstancedMesh(geo, m, list.length), aC = new T.InstancedBufferAttribute(new Float32Array(list.length * 3), 3), aP = new T.InstancedBufferAttribute(new Float32Array(list.length), 1), aD = new T.InstancedBufferAttribute(new Float32Array(list.length), 1); geo.setAttribute('aCol', aC); geo.setAttribute('aP', aP); geo.setAttribute('aD', aD);
    const seat = (l2) => { l2.forEach((q2, i) => { o3.position.set(q2.x, q2.y, q2.z); o3.rotation.y = q2.r; o3.scale.setScalar(q2.s); o3.updateMatrix(); im.setMatrixAt(i, o3.matrix); aC.setXYZ(i, q2[col].r, q2[col].g, q2[col].b); aP.setX(i, q2.p); aD.setX(i, q2.up); }); im.instanceMatrix.needsUpdate = aC.needsUpdate = aP.needsUpdate = aD.needsUpdate = true; im.userData.wide = l2.length; im.userData.slim = l2.filter((q2) => Math.abs(q2.x) < 3.3).length; };
    seat(list); im.computeBoundingSphere(); im.userData.halve = () => seat(list.filter((q2) => q2.p < 3.14)); grp.add(im); return im; };
  for (const l2 of spots) l2.sort((a, b) => Math.abs(a.x) - Math.abs(b.x));
  const HEAD = 'uniform float uT, uJ, uS, uC; attribute float aP, aD; attribute vec3 aCol; varying vec3 vCol; varying float vDim;\n';
  const fans = FANS.map(({ g2, mt }, k) => { const m = mt.clone(); mats.push(m); m.envMapIntensity = 0.6;
    m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, u); sh.vertexShader = HEAD + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vCol = aCol; { float side = sign(transformed.x), w = smoothstep(0.145, 0.19, abs(transformed.x)) * smoothstep(0.56, 0.62, transformed.y);   // arms: down at the side until there is something to cheer
          float an = -side * ${k ? '2.45' : '2.1'} * w * max(aD * (1.0 - min(1.0, uJ * 2.5)), uS); vec2 sh0 = vec2(side * 0.15, 0.7), d = transformed.xy - sh0; transformed.xy = sh0 + vec2(d.x * cos(an) - d.y * sin(an), d.x * sin(an) + d.y * cos(an)); } ${MOVE}`);
      sh.fragmentShader = 'varying vec3 vCol; varying float vDim;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        { vec3 c = diffuseColor.rgb; float cloth = clamp(${CLOTH[k]}, 0.0, 1.0); diffuseColor.rgb = mix(c, vCol * (0.35 + 1.1 * max(c.r, max(c.g, c.b))), cloth) * vDim; }`); };
    m.customProgramCacheKey = () => 'stand-fan-d' + k; return crowd(g2.clone(), m, spots[k], 'c'); });
  const all = spots.flat().sort((a, b) => Math.abs(a.x) - Math.abs(b.x)), gear = GEAR.map((g2, k) => { const sign = k === 2, m = new T.MeshStandardMaterial({ roughness: 0.85, map: sign ? signT : null }); mats.push(m);
    m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, u); sh.vertexShader = HEAD + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCol = aCol; ' + MOVE + (sign ? ' vMapUv.y = (vMapUv.y + floor(aP * 0.636)) * 0.25;' : '')); sh.fragmentShader = 'varying vec3 vCol; varying float vDim;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= vCol * vDim;'); };
    m.customProgramCacheKey = () => 'stand-gear-d' + (sign ? 1 : 0); return crowd(g2.clone(), m, all.filter((q2) => q2.gear === k), 'c2'); });
  const woodM = new T.MeshStandardMaterial({ map: woodT, roughness: 0.85 }), W2 = 30; mats.push(woodM);
  for (let row = 0; row < ROWS; row++) { const h2 = STEP.y0 + row * STEP.y, st = new T.Mesh(new T.BoxGeometry(W2, h2, STEP.z), woodM); st.position.set(0, h2 / 2, FRONT - 0.62 - row * STEP.z); grp.add(st); }
  const wallM = new T.MeshStandardMaterial({ map: wallTex, roughness: 1 }); mats.push(wallM); const bw = new T.Mesh(new T.PlaneGeometry(W2, 7), wallM); bw.position.set(0, 6.4, FRONT - 0.9 - ROWS * STEP.z); grp.add(bw);
  // the back wall has depth: pillars, a beam, and hanging team banners in front of it
  const bz = FRONT - 0.9 - ROWS * STEP.z, bannerM = [0xd9482a, 0x3247b4, 0xe0a82e].map((c) => { const m = new T.MeshStandardMaterial({ color: c, roughness: 0.9 }); m.userData.c = m.color.clone(); mats.push(m); return m; });
  for (let i = -4; i <= 4; i++) { const pl = new T.Mesh(new T.BoxGeometry(0.42, 5, 0.6), woodM); pl.position.set(i * 3.1, 6.2, bz + 0.3); grp.add(pl); const bn = new T.Mesh(bannerG, bannerM[(i + 6) % 3]); bn.position.set(i * 3.1 + 1.55, 6.35, bz + 0.45); grp.add(bn); }
  for (const [y, z] of [[7.9, bz + 0.9], [7.2, -3.4]]) { const be = new T.Mesh(new T.BoxGeometry(W2, 0.22, 0.22), poleMat); be.position.set(0, y, z); grp.add(be); }
  // low advertising boards round the court, a gold rail, and their shadow on the floor
  const PH = 0.62; { const bd = new T.Mesh(new T.PlaneGeometry(W2, PH), adM), bk = new T.Mesh(new T.BoxGeometry(W2, PH, 0.12), poleMat); bd.position.set(0, PH / 2, FRONT + 0.065); bk.position.set(0, PH / 2, FRONT); const m2 = bd.clone(); m2.material = adM.clone(); m2.material.side = T.DoubleSide; grp.add(bd, bk); mir.add(m2, bk.clone()); }
  const rail = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, W2, 10), railM); rail.rotation.z = Math.PI / 2; rail.position.set(0, PH + 0.05, FRONT + 0.04); grp.add(rail); mir.add(rail.clone());
  const sh = new T.Mesh(new T.PlaneGeometry(W2, 1.3), new T.MeshBasicMaterial({ map: footT, transparent: true, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.set(0, 0.016, FRONT + 0.85); grp.add(sh);
  // roof lights: dim while you aim, on for a make
  const lamps = [-4.6, -2.3, 2.3, 4.6].map((x) => { const c = new T.Mesh(new T.CylinderGeometry(0.2, 0.28, 0.3, 14), poleMat); c.position.set(x, 6.1, -3.6); c.rotation.x = 0.5; grp.add(c); const g3 = new T.Mesh(new T.PlaneGeometry(2.6, 2.6), new T.MeshBasicMaterial({ map: flashT, color: 0xffe2a8, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); g3.position.set(x, 5.95, -3.4); grp.add(g3); mir.add(g3.clone());
    const cone = new T.Mesh(coneG, new T.MeshBasicMaterial({ map: coneT, color: 0xffe6b4, transparent: true, opacity: 0.1, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); cone.position.set(x, 6.0, -3.5); cone.lookAt(new T.Vector3(X + x * 0.35, 0.4, -3.3)); cone.renderOrder = 3; grp.add(cone); g3.userData.cone = cone; return g3; });   // the beam you see in the haze
  const lit = new T.Mesh(new T.PlaneGeometry(7.5, 6.5), new T.MeshBasicMaterial({ map: flashT, color: 0xffd9a0, transparent: true, opacity: 0.3, blending: T.AdditiveBlending, depthWrite: false })); lit.rotation.x = -Math.PI / 2; lit.position.set(0, 0.02, -0.4); grp.add(lit);   // the lit part of the court, under the hoop
  // on 0..1: house lights up; jump: how high they hop; sad 0 or 1: fold up in the dark; slim: a narrow lane draws only the middle seats
  return { rows: [{ u }, { u }], u, fans, halve() { for (const f of [...fans, ...gear]) f.userData.halve(); }, tick(now, { on = 0, jump = 0, sad = 0, slim = false }) {
    u.uT.value = now / 1000; u.uJ.value = jump; u.uC.value = 1 - on; u.uS.value += (sad - u.uS.value) * 0.12; const s = u.uS.value, b = (0.42 + 0.46 * on) * (1 - 0.75 * s);
    for (const m of mats) m.userData.c ? m.color.copy(m.userData.c).multiplyScalar(b) : m.color.setScalar(b);
    for (const l of lamps) { l.material.opacity = 0.14 + 0.75 * on - 0.1 * s; l.userData.cone.material.opacity = (0.09 + 0.16 * on) * (1 - 0.6 * s); } lit.material.opacity = 0.1 + 0.16 * on; for (const f of [...fans, ...gear]) f.count = slim ? f.userData.slim : f.userData.wide;
  } };
}
}
