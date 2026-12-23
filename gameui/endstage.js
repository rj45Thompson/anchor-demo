// The end of a round as a scene, for the camera games: a podium with one blocky player per lane in the lane's colour, the winner highest and in front with the ball,
// and the kit's wooden sign with its falling stars (puzzle/shared/endscene.js) over the buttons. No veil: the game's own place stays in full light behind it.
//   const end = await endStage(scene, gltfLoader, {base: '../', ball: () => mesh});      // mesh: about 0.3 high, centre at 0
//   end.open($('menu'), {players: [{color, score}], stars, text, line, tone})   every frame while end.on: end.tick(cam, now, g, W, H)   end.close() when a round starts
import * as T from 'three';
import { endSign, clearEnd, ndcPoint, fitScale, ease } from '../puzzle/shared/endscene.js';
const CLOTH = ['smoothstep(1.15, 1.5, max(c.g, c.b) / max(c.r, 0.004))', 'smoothstep(0.55, 0.65, c.g / max(c.r, 0.004)) * (1.0 - smoothstep(0.25, 0.4, c.b / max(c.g, 0.004)))'];   // which part of the picture is shirt and trousers (the same as in stands.js)
const CSS = `#menu.scene{background:none!important}#menu.scene h1,#menu.scene #best,#menu.scene>p{display:none}#menu.scene #cam,#menu.scene #cnt,#menu.scene #rival,#menu.scene #arow{opacity:0;animation:endbtn .35s 1.5s forwards}
#menu.scene .endsign{max-width:min(86vw,430px);font-family:Impact,sans-serif;font-weight:400;font-size:28px;letter-spacing:.04em}#menu.scene .endsign small{display:block;font-size:17px;letter-spacing:.03em;color:#ffdf9a;white-space:pre-wrap;margin-top:2px}
#menu.scene #cnt span{color:#fff2c8;padding:4px 8px;background:#3a2314}
@media (min-aspect-ratio:11/10){#menu.scene{gap:8px!important}#menu.scene .st{width:48px;height:46px}}`;
export async function endStage(scene, loader, { base = '../', ball = null } = {}) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const FOLK = await Promise.all(['man', 'woman'].map(async (n) => (await loader.loadAsync(`${base}volley/models/spectator-${n}.glb`)).scene));
  const all = new T.Group(); all.visible = false; scene.add(all); let list = [], t0 = 0, on = false, el = null, sad = false; const bits = Array.from({ length: 60 }, (_, k) => ({ x: Math.random(), v: 0.16 + Math.random() * 0.2, p: Math.random(), c: ['#ffd24a', '#ff7a3d', '#fff2a0', '#5fd0ff', '#ff6fae'][k % 5], s: 5 + Math.random() * 6 }));
  const person = (k, col) => { const src = FOLK[k % 2].clone(true), o = new T.Group(); src.rotation.y = -Math.PI / 2; o.add(src); const b = new T.Box3().setFromObject(o), h = b.max.y - b.min.y; src.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); o.scale.setScalar(1 / h); const c = new T.Color(col);
    src.traverse((m) => { if (!m.isMesh) return; m.frustumCulled = false; m.material = m.material.clone(); m.material.envMapIntensity = 0.9; m.material.onBeforeCompile = (sh) => { sh.uniforms.uTeam = { value: c }; sh.fragmentShader = 'uniform vec3 uTeam;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n { vec3 c = diffuseColor.rgb; diffuseColor.rgb = mix(c, uTeam * (0.35 + 1.1 * max(c.r, max(c.g, c.b))), clamp(${CLOTH[k % 2]}, 0.0, 1.0)); }`); }; m.material.customProgramCacheKey = () => 'end-folk-' + k % 2; }); const w = new T.Group(); w.add(o); return w; };
  const step = (rank, col, h) => { const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#a56a3a'; x.fillRect(0, 0, 256, 256); for (let k = 0; k < 5; k++) { x.fillStyle = k % 2 ? 'rgba(255,220,150,.12)' : 'rgba(60,25,5,.16)'; x.fillRect(0, k * 52, 256, 52); x.fillStyle = 'rgba(50,20,5,.55)'; x.fillRect(0, k * 52, 256, 3); } x.fillStyle = '#' + new T.Color(col).getHexString(); x.fillRect(0, 0, 256, 34); x.fillStyle = '#4e2a12'; x.fillRect(0, 34, 256, 6);
    x.font = '700 150px Impact,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 16; x.strokeStyle = '#3a1c08'; x.strokeText(rank, 128, 140); x.fillStyle = '#ffe9b0'; x.fillText(rank, 128, 140); const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4;
    const wood = new T.MeshStandardMaterial({ color: 0x8a5530, roughness: 0.8 }), m = new T.Mesh(new T.BoxGeometry(0.74, h, 0.5), [wood, wood, new T.MeshStandardMaterial({ color: col, roughness: 0.7 }), wood, new T.MeshStandardMaterial({ map: tx, roughness: 0.75 }), wood]); m.position.y = -h / 2; m.userData.tx = tx; return m; };
  const planks = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#7d4a26'; x.fillRect(0, 0, 64, 256); for (let k = 0; k < 6; k++) { x.fillStyle = k % 2 ? 'rgba(255,220,150,.10)' : 'rgba(40,15,3,.18)'; x.fillRect(0, k * 43, 64, 43); x.fillStyle = 'rgba(35,14,3,.7)'; x.fillRect(0, k * 43, 64, 3); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
  const drop = () => { for (const q of list) { all.remove(q.g); q.g.traverse((m) => { if (m.userData.tx) { m.userData.tx.dispose(); m.geometry.dispose(); } }); } list = []; };
  return {
    get on() { return on; }, get folk() { return list; },
    open(parent, { players, stars, text, line = '', tone = null }) {
      drop(); el = parent; on = true; t0 = performance.now(); all.visible = true; const best = Math.max(...players.map((p) => p.score)), order = players.map((p, i) => ({ ...p, i })).sort((a, b) => b.score - a.score); sad = best <= 0;
      const slot = [0, -1, 1, -2], xs = slot.slice(0, order.length), mid = (Math.min(...xs) + Math.max(...xs)) / 2;
      order.forEach((p, k) => { const rank = 1 + players.filter((q) => q.score > p.score).length, top = rank === 1, g = new T.Group(), body = person(p.i, p.color), h = top ? 0.62 : rank === 2 ? 0.46 : 0.34; g.add(step(players.length > 1 ? rank : '\u2605', p.color, h), body); g.position.set((slot[k] - mid) * 0.8, h, top ? 0.12 : -0.1); let b = null; if (top && ball) { b = ball(); b.position.y = 1.16; body.add(b); } all.add(g); list.push({ g, body, b, top, k }); });
      const pw = 0.8 * order.length + 0.12, base = new T.Mesh(new T.BoxGeometry(pw, 1.6, 0.62), new T.MeshStandardMaterial({ map: planks, roughness: 0.8 })); base.position.y = -0.8; base.userData.tx = { dispose() {} }; { const g = new T.Group(); g.add(base); all.add(g); list.push({ g, body: new T.Group(), b: null, top: false, k: 0 }); }   // the stage they stand on; upright its lower part is behind the sign
      endSign(parent, { stars, text: text + (line ? `<small>${line}</small>` : ''), tone });
    },
    tick(cam, now, g, W, H) {
      if (!on) return; const u = (performance.now() - t0) / 1000, wide = W / H > 1.1, D = 2.6; cam.updateMatrixWorld();
      const n = list.length - 1, w = 0.8 * n, room = wide ? 1.16 : 0.92 * W / H, tall = 2.12, sign = wide ? null : document.getElementById('endsign'), floor = sign ? sign.getBoundingClientRect().top / H - 0.012 : 0.45, fill = Math.min(wide ? 0.93 : Math.max(0.16, (floor - 0.015) * 0.95), room / w * tall), s = fitScale(cam, tall, fill, D);   // the group fills its part of the picture: left of the sign, or above it
      const base = list[n].g.children[0], deep = wide ? 1.6 : 0.14; base.scale.y = deep / 1.6; base.position.y = -deep / 2;   // upright: a low step above the sign, no wall
      all.position.copy(ndcPoint(cam, wide ? -0.4 : 0, wide ? -0.92 : 1 - 2 * floor, D)); all.quaternion.copy(cam.quaternion); all.scale.setScalar(s);
      for (const q of list) { const e = ease((u - 0.12 * q.k) / 0.45); q.g.scale.setScalar(Math.max(0.001, e * (1 + 0.12 * Math.sin(Math.min(1, e) * Math.PI)))); const hop = sad ? 0 : Math.abs(Math.sin(u * (q.top ? 5.2 : 2.4) + q.k)) * (q.top ? 0.13 : 0.02); q.body.position.y = hop; q.body.rotation.y = Math.sin(u * 1.6 + q.k) * 0.16; if (q.b) q.b.rotation.y = u * 2.4; }
      if (!sad && g) for (const b of bits) { const a = u * b.v + b.p, y = a % 1; if (a < 1 && b.p > 0.5) continue; g.save(); g.globalAlpha = Math.min(1, u * 2); g.translate((b.x + Math.sin(a * 9 + b.p * 6) * 0.02) * W, (y * 1.1 - 0.05) * H); g.rotate(a * 8); g.fillStyle = b.c; g.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2); g.restore(); }   // paper from the roof
    },
    close() { if (!on) return; on = false; all.visible = false; drop(); if (el) clearEnd(el); },
  };
}
