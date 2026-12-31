// Word Wheel's 3D world: the same sky, islands and fighters as Pop Stack behind the board, and the letter wheel as a real toy:
// a chunky disc with a gold rim, letters as bevelled tiles that lift when you swipe them, soft shadows. The game itself (rules,
// hit tests, trail, flying tiles, texts) stays on the 2D canvas above; this only draws what is behind and under it.
import { createToyWorld } from '../../gameui/toyworld.js';
import { T, createStage, roundedBox, faceTex, fighter, poseFighter, upgradeFighter, models, onModels, preloadStageFighters } from '../shared/stage.js';
const PALC = [0xff7a8a, 0x5fd8a8, 0x66b6ff, 0xffd166];
export function createWorld(canvas) {
  const st = createStage(canvas), { ren, scene, cam } = st; ren.autoClear = false; scene.traverse(o => { if (o.isLight) o.castShadow = false; });   // the sky world needs no shadows here (they cost start-up time on slow phones)
  const toyBg = new URLSearchParams(location.search).get('bg') === 'old' ? null : createToyWorld(T, scene, { kind: 'hillside', renderer: ren });   // the toy hillside behind everything; ?bg=old brings the painted sky back
  const faceMats = [faceTex(false), faceTex(true)].map(t => new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  let lastN = 1, W = 1, H = 1, stage = 0, fighters = [], tiles = [], wheel = null, geoKey = '';
  // second pass: the toys, in a pixel-for-pixel orthographic view (y down, like the 2D canvas) so touch positions match
  const toy = new T.Scene(), ortho = new T.OrthographicCamera(0, 1, 0, 1, -2000, 2000); ortho.position.z = 1000;
  toy.add(new T.HemisphereLight(0xfff4ee, 0xd9b8ff, 1.0)); const sun = new T.DirectionalLight(0xfff0dd, 2.1); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0006; toy.add(sun, sun.target);
  const letterTex = {}; const INK = '#2a1840';
  const letter = (ch) => letterTex[ch] || (letterTex[ch] = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.font = '700 92px "PuzzleSans",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK; g.fillText(ch, 64, 70); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })());
  function resize(w, h, dpr) { W = w; H = h; ren.setPixelRatio(Math.min(2, dpr)); ren.setSize(w, h, false); cam.aspect = w / h; cam.fov = 32; cam.position.set(0, 7, 38); cam.lookAt(0, 7, 0); cam.updateProjectionMatrix(); toyBg && toyBg.fit(cam); ortho.left = 0; ortho.right = w; ortho.top = h; ortho.bottom = 0; ortho.updateProjectionMatrix(); }
  // where a screen point lands on the z = 0 plane of the 3D world (for placing fighters), and how many world units one pixel is there
  const ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 0, 1), 0);
  function toWorld(px, py) { ray.setFromCamera(new T.Vector2(px / W * 2 - 1, -(py / H * 2 - 1)), cam); const p = new T.Vector3(); ray.ray.intersectPlane(plane, p); return p; }
  const wpp = () => 2 * Math.tan(cam.fov * Math.PI / 360) * cam.position.z / H;
  function setBackdrop(i) { stage = i % 4; if (toyBg) { toyBg.setMood(i % 6); toyBg.fit(cam); return; } st.backdrop(stage); deepSky(); }
  function deepSky() { const tx = scene.background; const cv = tx && tx.image; if (!cv || !cv.getContext) return; const g = cv.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, cv.height * .55); gr.addColorStop(0, 'rgba(24,70,170,.78)'); gr.addColorStop(1, 'rgba(24,70,170,0)'); g.fillStyle = gr; g.fillRect(0, 0, cv.width, cv.height * .55); tx.needsUpdate = true; }
  function ensureFighters(n) { while (fighters.length < n) { const k = fighters.length, ch = fighter(k, faceMats); scene.add(ch); fighters.push(ch); if (models.fighters[k]) upgradeFighter(ch, k); } while (fighters.length > n) scene.remove(fighters.pop()); }
  onModels(() => { fighters.forEach((ch, k) => { if (!ch.userData.model && models.fighters[k]) upgradeFighter(ch, k); }); if (fighters.length && !toyBg) { st.backdrop(stage); deepSky(); } });
  const keyOf = (g) => [g.cx | 0, g.cy | 0, g.R | 0, g.lr.toFixed(1), W, H].join();
  function buildWheel(g) {
    if (wheel) { toy.remove(wheel); wheel.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
    toy.children.filter(c => c.userData.isWheel).forEach(c => toy.remove(c)); wheel = new T.Group(); wheel.userData.isWheel = true; const R = g.R, cream = new T.MeshStandardMaterial({ color: 0xfff1da, roughness: .55 }), gold = new T.MeshStandardMaterial({ color: 0xffc83a, roughness: .35, metalness: .15 }), floor = new T.MeshStandardMaterial({ color: 0x5a3480, roughness: .7 });
    const base = new T.Mesh(new T.CylinderGeometry(R * 1.06, R * 1.1, 26, 64), cream); base.rotation.x = Math.PI / 2; base.position.z = -13; base.receiveShadow = true; base.castShadow = true;
    const rim = new T.Mesh(new T.TorusGeometry(R * 1.02, R * .055, 16, 80), gold); rim.position.z = 2; rim.castShadow = true;
    const inner = new T.Mesh(new T.CylinderGeometry(R * .93, R * .93, 6, 64), floor); inner.rotation.x = Math.PI / 2; inner.position.z = 0; inner.receiveShadow = true;
    const hub = new T.Mesh(new T.CylinderGeometry(R * .34, R * .36, 8, 40), new T.MeshStandardMaterial({ color: 0x7a4aa8, roughness: .6 })); hub.rotation.x = Math.PI / 2; hub.position.z = 4; hub.receiveShadow = true;
    wheel.add(base, rim, inner, hub); wheel.position.set(g.cx, H - g.cy, 0); toy.add(wheel);
    sun.position.set(g.cx - R * 1.5, H - g.cy + R * 1.9, 900); sun.target.position.set(g.cx, H - g.cy, 0); Object.assign(sun.shadow.camera, { left: -R * 1.4, right: R * 1.4, top: R * 1.4, bottom: -R * 1.4, near: 100, far: 1800 }); sun.shadow.camera.updateProjectionMatrix();
  }
  function clearTiles() { for (const t of tiles) { toy.remove(t.m); t.m.geometry.dispose(); t.mat.dispose(); t.lt.geometry.dispose(); t.lt.material.dispose(); } tiles = []; }   // the only way tiles go: out of the scene too, or the old ones stay lying under the new ones
  function setTiles(g, nodes) { clearTiles();
    const s = g.lr * 2, geom = roundedBox(s * .94, s * .94, g.lr * .9, g.lr * .3, 3);
    nodes.forEach((nd, i) => { const mat = new T.MeshStandardMaterial({ color: PALC[i % 4], roughness: .42 }), m = new T.Mesh(geom, mat); m.castShadow = true; m.receiveShadow = true; const lt = new T.Mesh(new T.PlaneGeometry(s * .62, s * .62), new T.MeshBasicMaterial({ map: letter(nd.ch.toUpperCase()), transparent: true, depthWrite: false })); lt.position.z = g.lr * .45 + .8; m.add(lt); toy.add(m); tiles.push({ m, mat, lt, ch: nd.ch, geom }); }); }
  const darkMat = new T.MeshStandardMaterial({ color: 0x1c1236, roughness: .3, metalness: .35, emissive: 0x0e0720 });   // lit, so the sun puts a light edge round the silhouette
  function darken(ch, on) { if (!!ch.userData.dark === on) return; ch.userData.dark = on; ch.traverse(o => { if (!o.isMesh) return; if (on) { o.userData.om = o.material; o.material = darkMat; } else if (o.userData.om) { o.material = o.userData.om; o.userData.om = null; } }); }
  // one call per frame
  function frame(t, o) { const { G, geo, nodes, nodePos, nodeFace, path, moodT, levelNo, n, scene: es } = o;
    if (!G || !geo) {   // the start screen: the bunny stands beside the title and waves now and then
      const mb = o.menuBunny; fighters.forEach((ch, k) => { ch.visible = !!mb && k === 0; });
      if (mb) { ensureFighters(1); const ch = fighters[0], sc = mb.h * wpp() / 3.6, w = toWorld(mb.x, mb.y); ch.visible = true; ch.scale.setScalar(sc); ch.position.set(w.x, w.y, -2); ch.rotation.y = mb.turn || 0; poseFighter(ch, (t / 1000) % 3.2 < 1.5 ? 1 : 0, t, 0, faceMats, w.y); }
      toyBg && toyBg.update(performance.now() / 1000); st.step(); ren.clear(); ren.render(scene, cam); return; }
    fighters.forEach((ch) => { ch.visible = true; });
    const key = keyOf(geo); if (key !== geoKey) { geoKey = key; buildWheel(geo); clearTiles(); }
    if (tiles.length !== nodes.length) setTiles(geo, nodes);
    const endS = es && !es.dur, sink = endS ? Math.min(1, Math.max(0, (es.t - .25) / .8)) : 0, sunk = sink * sink * (3 - 2 * sink) * (H - geo.cy + geo.R * 1.7); /* all the way off the bottom, so no letter peeks out beside the result card */ wheel.position.y = H - geo.cy - sunk; toy.children.forEach(c => { if (c.userData.isWheel) c.visible = sink < 1; }); tiles.forEach(q => { q.m.visible = sink < 1; });
    nodes.forEach((nd, i) => { const q = tiles[i], p = nodePos(nd), face = nodeFace(nd), on = path.includes(i); if (q.ch !== face.ch) { q.ch = face.ch; q.lt.material.map = letter(face.ch.toUpperCase()); q.lt.material.needsUpdate = true; } q.m.position.set(p.x, H - p.y - sunk, 10 + (on ? 16 : 0) + (nd.sc - 1) * 30); q.m.scale.set(nd.sc * face.w, nd.sc, nd.sc); q.mat.color.set(on ? 0xffd24a : PALC[i % 4]); q.mat.emissive.set(on ? 0x553300 : 0x000000); });
    // fighters stand behind the wheel at its two shoulders (the wheel covers their feet), cheering when their player scores
    lastN = G.n; const FR = o.friends || { n: 0, arrive: 0, from: 0, sil: 0 }, total = G.n === 1 ? Math.max(FR.n, FR.from + FR.arrive) : 0, silK = G.n === 1 ? FR.sil : 0; ensureFighters(Math.min(4, Math.max(G.n, 1 + total, silK + 1))); const port = H >= W * .95, hpx = Math.max(70, geo.R * (port ? .52 : .72)), sc = hpx * wpp() / 3.6;
    fighters.forEach((ch, k) => { if (k >= G.n) return; const side = k % 2 ? 1 : -1; if (!port && side > 0) { ch.visible = false; return; }   /* sideways the rival's face is at the top already: its fighter would stand half behind the wheel */ ch.visible = true; const row = k >> 1, px = geo.cx + side * (geo.R * (port ? .68 : 1.2) + row * hpx * .55), py = geo.cy - geo.R * (port ? .98 : .05) - row * hpx * .15, e = es ? Math.min(1, es.t * 2.5) : 0, winner = es && (k === 0 ? es.win : es.rival && !es.win), hop = winner ? (es.dur ? Math.abs(Math.sin(es.t * 7)) * hpx * .3 : (es.t > 1.6 && es.t < 2.5 ? Math.sin((es.t - 1.6) / .9 * Math.PI) * hpx * (port ? .4 : .15) : 0)) : 0,   // one clear cheer when the result card comes up
      up = 1, ty = port ? geo.cy - geo.R * .3 - 58 : Math.min(H * .85, Math.max(geo.cy - geo.R * .3, hpx * 2.6 + 12)), mid = endS && k === 0 ? Math.min(1, es.t * 1.1) : 0, w = toWorld(Math.max(hpx * .38, Math.min(W - hpx * .38, px + (geo.cx - px) * mid)), py + (ty - py) * mid - hop); ch.scale.setScalar(sc * up * (1 + (es && !es.dur ? .35 : .12) * e + mid * 1.1)); ch.position.set(w.x, w.y, -2 - row * .5); ch.rotation.y = -side * .35; poseFighter(ch, es ? (winner ? 1 : es.rival && k < 2 ? 2 : 0) : (moodT[k] || 0) > 0 ? 1 : 0, t, k, faceMats, w.y); });
    // chapter friends: fighters beyond the players. In play they stand small at the wheel's shoulders and hop with the bunny; on the result card they stand beside it (two) or behind (third), and new ones hop in from the side
    { let jj = 0; const ty = port ? geo.cy - geo.R * .3 - 58 : Math.min(H * .85, Math.max(geo.cy - geo.R * .3, hpx * 2.6 + 12)); for (let k = G.n; k < fighters.length; k++) { const ch = fighters[k], j = k - 1, isSil = k === silK, shown = G.n === 1 && (j < total || isSil); ch.visible = shown; if (!shown) { darken(ch, false); continue; }
        const arriving = endS && j >= FR.from && j < FR.from + FR.arrive, idx = j - FR.from; let x, y, z = -2.5, fscale = sc * .8, pose = (moodT[0] || 0) > 0 ? 1 : 0, hop = 0;
        if (!endS) { const side = k % 2 ? 1 : -1, row = k >> 1; if (port) { x = geo.cx + side * (geo.R * .68 + row * hpx * .55); y = geo.cy - geo.R * .98 - row * hpx * .15; } else { x = geo.cx + (j - 1) * hpx * 1.0; y = geo.cy - geo.R * .9; }   /* sideways: on top of the wheel, in the free sky */ if ((moodT[0] || 0) > 0) hop = Math.abs(Math.sin(performance.now() / 140)) * hpx * (port ? .22 : .08); }
        else { const slot = jj++, side = slot === 0 ? 1 : -1, behind = slot >= 2; fscale = sc * (behind ? 1.0 : 1.35); x = geo.cx + (behind ? hpx * .55 : side * hpx * 1.1); y = ty - (behind ? hpx * .3 : 0); z = behind ? -5 : -3; pose = 0;
          if (arriving) { const t = es.t - 1.6 - .15 * idx, u = Math.max(0, Math.min(1, t / .7)); if (t < 0) { ch.visible = false; continue; } const x0 = side > 0 || behind ? W + hpx : -hpx; x = x0 + (x - x0) * (1 - (1 - u) * (1 - u)); hop = Math.abs(Math.sin(u * Math.PI * 2)) * hpx * .35 * (1 - u); pose = t < 1.2 ? 1 : 0; }
          else if (isSil) pose = 0; }
        darken(ch, isSil && endS); const w2 = toWorld(Math.max(hpx * .3, Math.min(W - hpx * .3, x)), y - hop); ch.scale.setScalar(fscale); ch.position.set(w2.x, w2.y, z - (endS ? 0 : (k >> 1) * .5)); ch.rotation.y = -(k % 2 ? 1 : -1) * .35; poseFighter(ch, pose, t, k, faceMats, w2.y); } }
    toyBg && toyBg.update(performance.now() / 1000); st.step(); ren.clear(); ren.render(scene, cam); ren.clearDepth(); ren.render(toy, ortho); }
  // while the menu is on screen: build the toys once and compile their shaders, so the first round starts without a hitch
  function warm(g) { if (!g || wheel) return; geoKey = keyOf(g); buildWheel(g); setTiles(g, [...'warmup'].map(ch => ({ ch }))); ren.compile(scene, cam); ren.compile(toy, ortho); }
  return { friendBoxes: () => fighters.slice(lastN).filter(c => c.visible).map(ch => { const bx = new T.Box3().setFromObject(ch), pts = []; for (const x of [bx.min.x, bx.max.x]) for (const y of [bx.min.y, bx.max.y]) for (const z of [bx.min.z, bx.max.z]) { const v = new T.Vector3(x, y, z).project(cam); pts.push([(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]); } return { x0: Math.min(...pts.map(p => p[0])), x1: Math.max(...pts.map(p => p[0])), y0: Math.min(...pts.map(p => p[1])), y1: Math.max(...pts.map(p => p[1])), sil: !!ch.userData.dark }; }), warm, resize, setBackdrop, frame, st, preload: (i, n) => preloadStageFighters(i, n) };
}
