// UC-SBF23: the shared 3D backdrop for the shop-family screens (hall3d.js, bets3d.js, trainer3d.js). It is shop3d.js's recipe made reusable:
// a Meshy diorama (decimated to ~30k triangles, packed with meshopt + webp 1024) plus an optional rigged character who idles and reacts,
// drawn inside view.js's own renderer, scene and post stack through view.showcase.setHook, far from the fight deck (ORG).
//   - one call mounts it: scene.show(el) with el the DOM screen (its `.in` card is what the picture makes room for), scene.hide() puts the
//     previous hook (boss select) back
//   - framing: a wide window centres the scene in the part the card leaves free; a tall or square window (aspect <= 5:4, index.html's
//     @media (max-aspect-ratio:5/4)) fits the whole diorama in the band ABOVE the card, the way shop3d.js and select3d.js do
//   - shaders are warmed once, right after the models arrive (view.prewarm), so opening a screen draws its first frame without a compile
// Models come from Meshy (this account's own generations, text -> concept image -> image-to-3D -> remesh 30k; the character rigged Humanoid).
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const STACK_ASPECT = 1.25;
// UC-SBF32 4/6: one download and one parse per file, shared with the hub's booth and yard (hub3d.js clones what it shows; this file uses the original)
const glbs = new Map();
export function loadGlbOnce(V, url) { if (!glbs.has(url)) glbs.set(url, V.loader.loadAsync(url)); return glbs.get(url); }

export function createDiorama3d({ view, name, org, files, P, clips, lights, extras }) {
  const V = view.showcase, T = V.THREE, scene = V.scene, cam = V.camera;
  const root = new T.Group(); root.visible = false; scene.add(root);
  let ready = null, open = false, prevHook = null, t = 0, opened = 0, dio = null, keeper = null, mixer = null, acts = {}, cur = null, lamps = [], panelEl = null, ex = null, bg = null, dust = null;
  const stats = { frames: 0, ms: 0, worst: 0 };

  function load() {
    if (ready) return ready;
    ready = (async () => {
      const jobs = [loadGlbOnce(V, files.scene)]; if (files.keeper) jobs.push(loadGlbOnce(V, files.keeper));
      const [a, k] = await Promise.all(jobs);
      dio = a.scene; dio.traverse(n => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; n.frustumCulled = false; } });
      root.add(dio);
      if (k) {
        keeper = SkeletonUtils.clone(k.scene); keeper.traverse(n => { if (n.isMesh) { n.castShadow = true; n.frustumCulled = false; } });
        const holder = new T.Group(); holder.add(keeper); root.add(holder); keeper.userData.holder = holder;
        keeper.updateMatrixWorld(true); const box = new T.Box3().setFromObject(keeper);
        keeper.userData.k = 1 / (box.max.y - box.min.y); keeper.userData.floor = box.min.y; keeper.userData.cx = (box.max.x + box.min.x) / 2;
        mixer = new T.AnimationMixer(keeper);
        const cs = await Promise.all(Object.entries(clips).map(([act, f]) => V.loadClip(f).then(S => V.retargetClip(keeper, S, act))));
        for (const c of cs) acts[c.name] = mixer.clipAction(c);
        acts.idle.play(); cur = acts.idle;
        mixer.addEventListener('finished', () => back());
      }
      // the backdrop: a warm glow that falls to black behind the diorama (so it does not float in a void), and a few dust motes in the lamplight
      const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
      P.bg.forEach((c, i) => gr.addColorStop(i / (P.bg.length - 1), c)); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
      const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
      bg = new T.Mesh(new T.PlaneGeometry(110, 70), new T.MeshBasicMaterial({ map: tex, depthWrite: false, toneMapped: false })); bg.position.set(0, P.bgY, -P.bgZ); bg.renderOrder = -1; root.add(bg);
      const N = 70, pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * P.w * 1.4; pos[i * 3 + 1] = Math.random() * 8; pos[i * 3 + 2] = (Math.random() - 0.3) * 9; }
      const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pos, 3));
      dust = new T.Points(pg, new T.PointsMaterial({ color: 0xffd9a0, size: 0.07, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false })); dust.frustumCulled = false; root.add(dust);
      lamps = lights.map(l => { const L = new T.PointLight(l.color, l.i, l.d, 1.6); L.position.set(...l.p); root.add(L); L.userData.i = l.i; L.userData.f = l.f; return L; });
      if (extras) ex = extras({ T, V, view, root, dio, P, org });
      layout();
      // warm the shaders now, while the screen is opening (show() warms it if it was closed again before the models arrived)
      if (open) await warm(); else cold = true;
    })();
    return ready;
  }
  // UC-SBF32 4/6: the first time the screen opens it must draw without a compile hitch, so the shaders are warmed for the exact light set frame() draws
  // with: the 'void' stage, and (the caller's part) nothing else of the scene that frame() hides (the hub's ring is hidden by main.js before the mount).
  // Warmed DETACHED from the scene: three's compile(obj, cam, scene) gathers the lights of obj AND of scene, so a root that is already in the scene had
  // its lamps counted twice, every warmed program was a variant nothing draws, and the real ones were linked on the spot at the first frame
  // (measured: a 4.7 to 9 s main-thread stall the first time the coin games or the bet card opened).
  let cold = false;
  async function warm() {
    cold = false; scene.remove(root); root.visible = true; V.setStage('void'); V.boss.pivot.visible = false;
    try { await view.prewarm([root], false); } catch (e) { throw new Error(name + ': shader warm-up failed: ' + e.message); } finally { scene.add(root); root.visible = open; }
  }
  function layout() {
    if (!dio) return;
    root.position.set(0, 0, 0); root.updateMatrixWorld(true);
    dio.rotation.set(0, P.rotY || 0, 0); dio.scale.setScalar(1); dio.position.set(0, 0, 0); dio.updateMatrixWorld(true);
    const b = new T.Box3().setFromObject(dio), s = P.w / (b.max.x - b.min.x);
    dio.scale.setScalar(s); dio.updateMatrixWorld(true);
    const b2 = new T.Box3().setFromObject(dio);
    dio.position.set(-(b2.max.x + b2.min.x) / 2, -b2.min.y, -(b2.max.z + b2.min.z) / 2);
    if (keeper) {
      const K = P.keeper, kh = keeper.userData.holder, k = K.h * keeper.userData.k;
      keeper.scale.setScalar(k); keeper.position.set(-keeper.userData.cx * k, -keeper.userData.floor * k, 0);
      kh.position.set(K.x, K.y, K.z); kh.rotation.y = K.rotY;
    }
    root.position.set(...org); root.updateMatrixWorld(true);
  }
  function play(n, once) {
    const a = acts[n]; if (!a) throw new Error(name + ' character has no clip ' + n);
    a.reset(); a.setLoop(once ? T.LoopOnce : T.LoopRepeat, Infinity); a.clampWhenFinished = true;
    if (cur && cur !== a) a.crossFadeFrom(cur, 0.25, false);
    a.play(); cur = a;
  }
  function back() { if (acts.idle && cur !== acts.idle) play('idle', false); }
  function react(kind) { if (!open || !acts[kind]) return; play(kind, true); }

  const eye = new T.Vector3(), look = new T.Vector3();
  function frame(dt, clock) {
    const t0 = performance.now();
    dt = Math.min(dt, 0.1); t += dt; opened = Math.min(1, opened + dt * 1.2);
    V.setStage('void'); V.boss.pivot.visible = false;
    if (mixer) mixer.update(dt);
    const w = innerWidth, h = innerHeight, asp = w / h;
    const inner = panelEl && panelEl.isConnected ? panelEl : null;
    const C = P.cam, intro = 1 - (1 - opened) ** 3, narrow = Math.max(0, Math.min(1, (1.7 - asp) / 0.9));
    if (asp <= STACK_ASPECT && inner) {
      // tall window: the card is a scrolling sheet along the bottom; fit the whole diorama in the band above it
      const top = Math.max(60, inner.getBoundingClientRect().top - 6), cy = top / 2;
      cam.aspect = asp; cam.setViewOffset(w, h, 0, h / 2 - cy, w, h); cam.fov = 40;
      const ppu = Math.min(0.9 * top / P.fitH, w / (P.w * (P.stackMargin || 1.1))), d = (h / ppu) / (2 * Math.tan(cam.fov * Math.PI / 360)) * (1 + (1 - intro) * 0.3);
      eye.set(org[0] + Math.sin(t * 0.25) * 0.5 * intro, P.stackEyeY + (1 - intro) * 1.2, org[2] + d);
      look.set(org[0], P.stackLookY, org[2] + C.lz);
    } else {
      const left = inner ? Math.max(0, inner.getBoundingClientRect().left) : w;
      const share = left > w * 0.2 && w > 600 ? left / w : 1;
      cam.aspect = asp; cam.setViewOffset(w, h, w * (1 - share) / 2, 0, w, h);
      cam.fov = C.fov + narrow * 10;
      // fit: the whole diorama (P.w wide, P.fitH tall) inside the part of the window the card leaves free, from whichever of the two limits is tighter
      const tanH = Math.tan(cam.fov * Math.PI / 360), dW = (P.w * (P.margin || 1.1)) / (2 * tanH * asp * share), dH = (P.fitH * (P.margin || 1.1)) / (2 * tanH), d = Math.max(dW, dH) + P.depth;
      eye.set(org[0] + C.x + Math.sin(t * 0.25) * 0.5 * intro, C.y + (1 - intro) * 1.6, org[2] + (d + (1 - intro) * 4) * 1);
      look.set(org[0] + C.x * 0.5, C.ly, org[2] + C.lz);
    }
    cam.position.copy(eye); cam.lookAt(look); cam.updateProjectionMatrix();
    lamps.forEach((l, i) => { l.intensity = l.userData.i * (1 + Math.sin(t * l.userData.f + i * 2.1) * 0.08 + Math.sin(t * l.userData.f * 3.7) * 0.03); });
    if (dust) { const a = dust.geometry.attributes.position; for (let i = 0; i < a.count; i++) { let y = a.getY(i) + dt * (0.12 + (i % 7) * 0.02); if (y > 8) y = 0; a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(t * 0.4 + i) * dt * 0.08); } a.needsUpdate = true; }
    if (ex && ex.tick) ex.tick(dt, t, { share: panelEl ? 1 : 0 });
    V.bloom.strength += (P.bloom - V.bloom.strength) * Math.min(1, dt * 4);
    V.tickFx(dt);
    V.draw();
    const ms = performance.now() - t0; stats.frames++; stats.ms += ms; stats.worst = Math.max(stats.worst, ms);
  }

  // el: the DOM screen this backdrop sits behind (its `.in` card, if it has one, is what the picture makes room for)
  async function show(el, opts = {}) {
    if (open) return; open = true; panelEl = el ? (el.querySelector('.in') || el) : null;
    await load(); if (open && cold) await warm(); if (!open) return;
    root.visible = true; opened = 0; t = 0; layout(); if (ex && ex.open) ex.open(opts);
    prevHook = V.hook; V.setHook(frame); if (acts.greet) play('greet', true);
  }
  function hide() {
    if (!open) return; open = false; root.visible = false; panelEl = null;
    if (ex && ex.close) ex.close();
    if (V.hook === frame) { cam.clearViewOffset(); V.setHook(prevHook); }
    prevHook = null; if (mixer) { mixer.stopAllAction(); acts.idle && acts.idle.reset().play(); cur = acts.idle; }
  }
  function probe() {
    if (!open || !dio) return null;   // still loading: nothing to measure yet
    const c = new T.Vector3(), r = { l: 1e9, t: 1e9, r: -1e9, b: -1e9 }, obj = keeper || dio, b = new T.Box3().setFromObject(obj, true);
    for (let i = 0; i < 8; i++) {
      c.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(cam);
      const x = (c.x * 0.5 + 0.5) * innerWidth, y = (0.5 - c.y * 0.5) * innerHeight;
      r.l = Math.min(r.l, x); r.r = Math.max(r.r, x); r.t = Math.min(r.t, y); r.b = Math.max(r.b, y);
    }
    return { subject: r, settled: opened >= 1 && !!dio };
  }
  return { show, hide, react, P, layout, probe, stats, load, get ready() { return ready; }, get open() { return open; }, get root() { return root; }, get keeper() { return keeper; }, get dio() { return dio; } };
}
