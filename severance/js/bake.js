// Nothing is drawn before the graphics card is ready for it. three.js compiles a material the first time it is drawn and then waits for the
// result: that was 0.3 to 2.3 s of a dead page each time walls, furniture or a new kind of creature arrived. Here every material of a new piece
// is compiled first, in the browser's own time, for all three pictures it will be in (the screen, the puddles' mirror, the lamp's shadow),
// and its textures go up one a frame. When bake() resolves, drawing the piece costs nothing new.
import * as THREE from 'three';

const SIDE = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };   // what three.js draws into a shadow map
const each = (m) => (Array.isArray(m) ? m : [m]);
const frame = () => new Promise((r) => { let done = false; const go = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(go); setTimeout(go, 60); });   // a hidden page has no frames

export function createBake(renderer, scene, camera) {
  renderer.debug.checkShaderErrors = false;   // asking for the logs is one more wait on the card, per program
  const small = new THREE.WebGLRenderTarget(4, 4), depth = new Map(), sent = new WeakSet();
  // a shadow map is drawn without a scene, so without its fog, and fog is part of a program's name: compiled against the scene, every shadow
  // program was built twice, the second time in the middle of a frame. the same lights, and no fog
  const unlit = { traverseVisible: (f) => scene.traverseVisible(f) };
  const into = (target, root, where = scene) => {
    const old = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    try { renderer.compile(root, camera, where); } finally { renderer.setRenderTarget(old); }
  };
  // the shadow pass draws with depth materials of its own: the same ones, compiled ahead, and kept so their programs stay
  function shadows(root) {
    const back = [];
    root.traverse((o) => {
      if (!o.isMesh || !o.castShadow || Array.isArray(o.material) || o.customDepthMaterial) return;
      const m = o.material;
      let d = depth.get(m.uuid);
      if (!d) {
        d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: m.shadowSide ?? SIDE[m.side], map: m.map || null, alphaMap: m.alphaMap || null, alphaTest: m.alphaTest, displacementMap: m.displacementMap || null, displacementScale: m.displacementScale ?? 1 });
        depth.set(m.uuid, d);
      }
      back.push([o, m]); o.material = d;
    });
    try { if (back.length) into(small, root, unlit); } finally { for (const [o, m] of back) o.material = m; }
  }
  async function textures(root) {
    const list = new Set();
    root.traverse((o) => { if (o.isMesh) for (const m of each(o.material)) for (const v of Object.values(m || {})) if (v?.isTexture && !v.isRenderTargetTexture && v.image && !sent.has(v)) list.add(v); });
    for (const t of list) await send(t);
  }
  // a picture sent while the card is still busy waits for it, and the page with it (0.4 s on the title): ask, without waiting, until it is free
  const gl = renderer.getContext();
  async function free() {
    const f = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); if (!f) return;
    for (let i = 0; i < 250; i++) { await new Promise((r) => setTimeout(r, 4)); if (gl.getSyncParameter(f, gl.SYNC_STATUS) === gl.SIGNALED) break; }
    gl.deleteSync(f);
  }
  // a picture from an <img> is unpacked on the page's own thread the moment it is sent; unpacked beforehand it is only copied
  async function unpack(t) {
    if (!t.isTexture || t.isCompressedTexture || typeof HTMLImageElement === 'undefined' || !(t.image instanceof HTMLImageElement) || !t.flipY) return;
    try { const b = await createImageBitmap(t.image, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); t.image = b; t.flipY = false; t.needsUpdate = true; } catch { /* sent as it is */ }
  }
  async function send(t) { if (sent.has(t)) return; sent.add(t); await unpack(t); await free(); renderer.initTexture(t); await frame(); }
  bake.send = send; bake.fresh = fresh;
  // new walls, a door, a body: whatever wears something nobody has seen yet stays out of the picture until it is ready, the rest is there at once
  const seen = new Set();
  const kind = (o, m) => [m.type, m.customProgramCacheKey(), ...Object.keys(m).filter((k) => m[k]?.isTexture), m.transparent, m.side, m.fog, m.flatShading, m.vertexColors, m.alphaTest > 0, !!o.isSkinnedMesh, !!o.isInstancedMesh, !!o.castShadow].join();
  const known = (o) => each(o.material).every((m) => seen.has(kind(o, m)) && Object.values(m).every((v) => !v?.isTexture || !v.image || v.isRenderTargetTexture || sent.has(v)));
  const learn = (root) => root.traverse((o) => { if (o.isMesh) for (const m of each(o.material)) if (m) seen.add(kind(o, m)); });
  function fresh(root) {
    const list = []; root.traverse((o) => { if (o.isMesh && o.visible && o.material && !known(o)) list.push(o); });
    if (!list.length) return Promise.resolve();
    for (const o of list) o.visible = false;
    return bake({ traverse: (f) => list.forEach(f), traverseVisible() {} }).then(() => { for (const o of list) o.visible = true; });
  }
  return bake;
  async function bake(root = scene) {
    try {
      await textures(root);
      renderer.compile(root, camera, scene);   // (not compileAsync: it waits for ever if a wall is taken down meanwhile)
      await frame(); into(small, root); await frame();
      if (renderer.shadowMap.enabled) shadows(root);
      // three.js waits for one program a material; a two-sided skin has three. wait for every one
      for (let i = 0; i < 400 && renderer.info.programs.some((p) => !p.isReady()); i++) await new Promise((r) => setTimeout(r, 12));
      learn(root);
    } catch (e) { console.warn('bake', e); }   // then it is drawn as before: late, but drawn
  };
}

// three.js measures a skinned body vertex by vertex the first time it is drawn (35 ms a creature). It only sorts by it: the resting shape will do.
export function sphereFor(mesh) {
  const g = mesh.geometry;
  if (!g.boundingSphere) g.computeBoundingSphere();
  mesh.boundingSphere = g.boundingSphere.clone();
}
