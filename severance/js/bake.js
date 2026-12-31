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
  const into = (target, root) => {
    const old = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    try { return renderer.compileAsync(root, camera, scene); } finally { renderer.setRenderTarget(old); }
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
    if (!back.length) return Promise.resolve();
    try { return into(small, root); } finally { for (const [o, m] of back) o.material = m; }
  }
  async function textures(root) {
    const list = new Set();
    root.traverse((o) => { if (o.isMesh) for (const m of each(o.material)) for (const v of Object.values(m || {})) if (v?.isTexture && !v.isRenderTargetTexture && v.image && !sent.has(v)) list.add(v); });
    for (const t of list) { sent.add(t); renderer.initTexture(t); await frame(); }
  }
  return async function bake(root = scene) {
    try {
      await textures(root);
      await renderer.compileAsync(root, camera, scene);
      await into(small, root);
      if (renderer.shadowMap.enabled) await shadows(root);
      // three.js waits for one program a material; a two-sided skin has three. wait for every one
      for (let i = 0; i < 400 && renderer.info.programs.some((p) => !p.isReady()); i++) await new Promise((r) => setTimeout(r, 12));
    } catch (e) { console.warn('bake', e); }   // then it is drawn as before: late, but drawn
  };
}

// three.js measures a skinned body vertex by vertex the first time it is drawn (35 ms a creature). It only sorts by it: the resting shape will do.
export function sphereFor(mesh) {
  const g = mesh.geometry;
  if (!g.boundingSphere) g.computeBoundingSphere();
  mesh.boundingSphere = g.boundingSphere.clone();
}
