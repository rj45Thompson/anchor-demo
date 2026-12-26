// The rim light, drawn the old way (strength and colour written into the shader text) and the new way (uniforms), on the same body in the same pose and light,
// into an offscreen picture, compared pixel by pixel. The only difference should be none.
// node severance/tests/rim-equivalence.browser.mjs <base url>
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || require('node:fs').globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0]);
const base = process.argv[2] || 'http://127.0.0.1:8897/severance/';
const b = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })).newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
await p.goto(base + '?dev'); await p.waitForFunction(() => window.__sev && window.__sev.loaded, null, { timeout: 120000 });
const res = await p.evaluate(async () => {
  const THREE = await import('three'), M = await import('./js/monsters.js'), SP = await import('./js/spiders.js'), F = await import('./js/floors.js');
  const sev = window.__sev, R = sev.renderer, scene = sev.scene, cam = sev.camera, KINDS = F.KINDS, out = [];
  const W = 422, H = 195, rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.UnsignedByteType }); cam.updateMatrixWorld(true);
  const oldRim = (k, red) => (sh) => { sh.uniforms.uRim = M.rimBoost; const col = red ? 'vec3(0.95, 0.18, 0.12)' : 'vec3(0.50, 0.60, 0.74)';
    sh.fragmentShader = 'uniform float uRim;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
      #ifndef FLAT_SHADED
      float rimK = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), 2.2);
      outgoingLight += diffuseColor.rgb * ${(0.32 * k).toFixed(2)} * uRim + ${col} * rimK * ${(0.8 * k).toFixed(2)} * uRim;
      #endif
      #include <opaque_fragment>`); };
  const grab = () => { R.setRenderTarget(rt); R.clear(); R.render(scene, cam); const px = new Uint8Array(W * H * 4); R.readRenderTargetPixels(rt, 0, 0, W, H, px); R.setRenderTarget(null); return px; };
  const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
  const frame = { room: 9, s: 0, at: () => ({ pos: cam.position.clone(), fwd: fwd.clone(), right: new THREE.Vector3(1, 0, 0) }) };
  const cases = [['flayed'], ['bloated'], ['hollow'], ['gaunt'], ['cantor'], ['warden'], ['scuttler'], ['armoured'], ['blind'], ['spider', 0], ['spider', 1], ['spider', 2]];
  for (const [kind, sid] of cases) {
    const def = KINDS[kind], isSp = kind === 'spider', view = new (isSp ? SP.SpiderView : M.MonsterView)(scene, { id: isSp ? 9000 + sid : -77, kind, from: 'floor', lane: 0 }, frame, sev.gore);
    view.root.visible = true; view.root.traverse((o) => { o.visible = true; o.frustumCulled = false; });
    view.root.position.copy(cam.position).addScaledVector(fwd, isSp ? 1.6 : 3.0); view.root.position.y = isSp ? 0.1 : 0; view.root.updateMatrixWorld(true);
    const k = def.boss ? 1.6 : def.armoured ? 0.08 : def.tint ? 0.3 : 1, red = !!def.boss, kk = isSp ? 3.4 : k;
    const hide = []; scene.traverse((o) => { if (o.isMesh && o.visible && !view.root.getObjectById(o.id) && o.material && o.material.userData && o.material.userData.rim) hide.push(o); });
    const A = grab();   // the new way (as built)
    const cmp = (X, Y) => { let c = 0; for (let i = 0; i < X.length; i += 4) if (Math.max(Math.abs(X[i] - Y[i]), Math.abs(X[i + 1] - Y[i + 1]), Math.abs(X[i + 2] - Y[i + 2])) > 8) c++; return +(100 * c / (X.length / 4)).toFixed(3); };
    view.root.visible = false; const C = grab(); view.root.visible = true;   // the same picture without the creature: how much of it the creature covers
    const old = M.rimBoost.value; M.rimBoost.value = 0; const D = grab(); M.rimBoost.value = old;   // and with the rim light switched off: how much of it the rim light makes
    const mats = []; view.root.traverse((o) => { if (o.isMesh && o.material) mats.push(o.material); });
    for (const m of mats) { m.onBeforeCompile = oldRim(kk, isSp ? false : red); m.customProgramCacheKey = () => 'old' + kk + (red ? 'r' : ''); m.needsUpdate = true; }
    const B = grab();   // the old way
    let n = 0, big = 0, sum = 0, covered = 0; for (let i = 0; i < A.length; i += 4) { const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])); n++; sum += d; if (d > 0) big++; if (d > 8) covered++; }
    out.push({ kind: kind + (isSp ? '#' + sid : ''), covers: cmp(A, C), rimMakes: cmp(A, D), meshes: mats.length, pixelsDifferent: +(100 * big / n).toFixed(3), pixelsOver8: +(100 * covered / n).toFixed(3), mean: +(sum / n).toFixed(4) });
    view.dispose();
  }
  return out;
});
for (const r of res) console.log(`${r.kind.padEnd(10)} (the creature covers ${r.covers} % of the picture, the rim light changes ${r.rimMakes} % of it) old vs new: ${r.pixelsDifferent} % of pixels differ at all, ${r.pixelsOver8} % by more than 8/255, mean difference ${r.mean}`);
console.log('errors', errs.join('|') || 'none'); await b.close();
