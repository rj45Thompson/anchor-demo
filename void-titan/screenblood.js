// Screen blood (RJ 12-10: "super blood spray that covers the screen and drops down the user's view port"). Blood that lands ON THE LENS
// when YOUR hero deals a big hit up close (chainsaw, heavy, super finisher, a severed limb next to you), runs down the screen in drips and
// fades. View only: nothing here touches the fight or the network; a guest bloodies its own screen from the same fx events.
//
// How (prior art in polish/BLOOD_PRIOR_ART.md):
//   thickness map   a small float render target (about a sixth of the screen) holds blood THICKNESS (R) and WETNESS (G). Splats are
//                   stamped into it additively from a procedural atlas (a big splat, a medium one, fine spatter, a drop head), the way a
//                   screen-space fluid renderer accumulates particle thickness (van der Laan et al. 2009).
//   drips           a few dozen CPU drips per screen (Kaneda et al. 1993's droplet on glass, Bebber 2015's canvas drops): each starts in
//                   a splat with a mass, stick-slips down the glass (it stops and goes), loses mass to the trail it leaves (the trail is
//                   just the head stamped every frame into the map, which is never cleared), wobbles sideways and dies as a bead.
//   fresh centre    the map's blue channel holds how much of the thickness is FRESH (stamped within about FRESH s). The composite reads old = 1 - fresh/thickness
//                   and clears the INSIDE of a splat (thick, flat: no rim gradient) as it ages, so within ~0.4 s the game behind shows through the middle
//                   of every splat while its thick rim and its drips stay (RJ 12-10: "make the inside of it fade much quicker so that you can see through").
//   fade            one multiply pass a frame: thickness dries on a time constant, wetness faster (fresh blood glossy, old blood dull),
//                   and much faster over your own hero (a grace of HERO_GRACE s, then HERO_TAU), so the hero is never hidden for long.
//   composite       a post pass after the colour grade: normals from the thickness gradient refract the scene behind it (Bebber's lens
//                   trick), the thickness absorbs green and blue far more than red (Beer-Lambert, as screen-space fluid rendering colours
//                   by thickness), the rim of each splat darkens (a meniscus) and wet blood gets a specular glint. Off while the map is
//                   empty, so a fight with no blood on the lens costs nothing.
//   budget          a CPU model of the covered area (stamped area x amount, decayed with the same time constant) refuses or shrinks new
//                   splats over CAP of the screen; Normal halves amounts, caps lower and dries faster; Off draws nothing and clears.
import * as THREE from 'three';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {lerp3, inWipe, WIPE_PIVOT, lensLevel} from './goremeter.js';

const SET = {
  extra: {amt: 1, tau: 3.4, wet: 1.6, cap: .42, drips: 1},
  normal: {amt: .5, tau: 2, wet: 1, cap: .22, drips: .5},
};
// UC-SBF23b (RJ 12-10: "make it appear then quickly go transparent", "increase fade out speed 70 percent"): every lens fade runs FADE_SPEED times faster
export const FADE_SPEED = 1.7, ANIM_SPEED = 1.7;
const FRESH = {extra: .17, normal: .14};                  // seconds for a splat's fresh part to fall to a third: the middle is clear after about 2.4 of these
const HERO_GRACE = .35, HERO_TAU = .45, HERO_R = .085;   // the hero window: radius in screen heights around your hero's chest
const MAXI = 192;                                         // stamps per frame (splats + drip heads and their sub-steps)

// a deterministic little random, so the atlas and the evidence frames are the same on every run
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// four 256 px cells: 0 big splat, 1 medium splat, 2 fine spatter, 3 a drop head. White = thick.
function makeAtlas() {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N * 2;
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, N * 2, N * 2);
  const blob = (x, y, r, a, R) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(.7, `rgba(255,255,255,${a * .8})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr;
    g.beginPath(); const k = 18; for (let i = 0; i <= k; i++) { const t = i / k * Math.PI * 2, rr = r * (.78 + R() * .3); g.lineTo(x + Math.cos(t) * rr, y + Math.sin(t) * rr); } g.fill(); };
  const splat = (ox, oy, R, big) => {
    const cx = ox + N / 2, cy = oy + N / 2;
    g.save(); g.beginPath(); g.rect(ox, oy, N, N); g.clip();
    blob(cx, cy, N * (big ? .2 : .15), 1, R);
    for (let i = 0; i < (big ? 9 : 6); i++) { const t = R() * 6.283, d = N * R() * .12; blob(cx + Math.cos(t) * d, cy + Math.sin(t) * d, N * (.06 + R() * .07), .9, R); }
    // spikes: thin tapered streaks flung outward, each ending in a droplet
    for (let i = 0; i < (big ? 16 : 10); i++) { const t = R() * 6.283, L = N * (.18 + R() * (big ? .26 : .18)), w = 2 + R() * (big ? 7 : 5);
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineCap = 'round';
      for (let s = 0; s < 6; s++) { const u0 = s / 6, u1 = (s + 1) / 6; g.lineWidth = w * (1 - u0 * .8); g.beginPath(); g.moveTo(cx + Math.cos(t) * L * u0, cy + Math.sin(t) * L * u0); g.lineTo(cx + Math.cos(t) * L * u1, cy + Math.sin(t) * L * u1); g.stroke(); }
      blob(cx + Math.cos(t) * L, cy + Math.sin(t) * L, w * (1 + R()), .9, R); }
    for (let i = 0; i < (big ? 40 : 24); i++) { const t = R() * 6.283, d = N * (.12 + R() * .36); blob(cx + Math.cos(t) * d, cy + Math.sin(t) * d, 1.5 + R() * (big ? 6 : 4), .85, R); }
    g.restore();
  };
  const R = rng(1210);
  splat(0, 0, R, true); splat(N, 0, R, false);
  g.save(); g.beginPath(); g.rect(0, N, N, N); g.clip();
  for (let i = 0; i < 90; i++) { const t = R() * 6.283, d = N * Math.sqrt(R()) * .45; blob(N / 2 + Math.cos(t) * d, N * 1.5 + Math.sin(t) * d, 1.2 + R() * 4.5, .8, R); }
  g.restore();
  { const gr = g.createRadialGradient(N * 1.5, N * 1.5, 0, N * 1.5, N * 1.5, N * .45); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.6, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(N, N, N, N); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

export function createScreenBlood({renderer, composer, coarse, reduce, getMode}) {
  const W = coarse ? 144 : 240;
  let H = Math.round(W * innerHeight / Math.max(1, innerWidth));
  const rt = new THREE.WebGLRenderTarget(W, H, {type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter});
  const cam = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);
  const quad = new THREE.PlaneGeometry(1, 1);
  const atlas = makeAtlas();

  // the fade: dst *= (fR, fG) - computed per pixel so the hero window dries faster
  const fadeMat = new THREE.ShaderMaterial({
    uniforms: {uF: {value: new THREE.Vector2(1, 1)}, uFB: {value: 1}, uFH: {value: 1}, uHero: {value: new THREE.Vector3(-9, -9, 0)}, uAsp: {value: 1}},
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy*2.,0.,1.);}',
    fragmentShader: `varying vec2 vUv;uniform vec2 uF;uniform float uFB;uniform float uFH;uniform vec3 uHero;uniform float uAsp;
void main(){vec2 d=vUv-uHero.xy;d.x*=uAsp;float m=(1.-smoothstep(uHero.z*.6,uHero.z,length(d)));float f=mix(uF.x,uFH,m);gl_FragColor=vec4(f,min(uF.y,f),min(uFB,f),1.);}`,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, depthTest: false, depthWrite: false,
  });
  // the WIPER (goremeter.js): zero every texel whose angle round the pivot lies between the blade's old and new angle. Same maths as goremeter.inWipe.
  const wipeMat = new THREE.ShaderMaterial({
    uniforms: {uAsp: {value: 1}, uA: {value: new THREE.Vector2(0, 0)}, uPivot: {value: new THREE.Vector2(WIPE_PIVOT[0], WIPE_PIVOT[1])}},
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy*2.,0.,1.);}',
    fragmentShader: `varying vec2 vUv;uniform float uAsp;uniform vec2 uA;uniform vec2 uPivot;
void main(){vec2 p=vec2((vUv.x-uPivot.x)*uAsp,vUv.y-uPivot.y);float a=atan(p.y,p.x);if(a>uA.x||a<uA.y)discard;gl_FragColor=vec4(0.);}`,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.ZeroFactor, depthTest: false, depthWrite: false,
  });
  const wipeScene = new THREE.Scene(); { const m = new THREE.Mesh(quad, wipeMat); m.frustumCulled = false; wipeScene.add(m); }
  const wipes = [];   // [a0, a1] sectors the blade has passed since the last frame
  function wipe(a0, a1) { if (a0 > a1) wipes.push([a0, a1]); }
  const fadeScene = new THREE.Scene(); { const m = new THREE.Mesh(quad, fadeMat); m.frustumCulled = false; fadeScene.add(m); }

  // the stamps: one instanced quad, per instance centre/size/rotation (aP) and cell/amount/stretch (aK)
  const geo = new THREE.InstancedBufferGeometry(); geo.index = quad.index; geo.setAttribute('position', quad.attributes.position); geo.setAttribute('uv', quad.attributes.uv);
  const aP = new THREE.InstancedBufferAttribute(new Float32Array(MAXI * 4), 4), aK = new THREE.InstancedBufferAttribute(new Float32Array(MAXI * 4), 4);
  aP.setUsage(THREE.DynamicDrawUsage); aK.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aP', aP); geo.setAttribute('aK', aK); geo.instanceCount = 0;
  const stampMat = new THREE.ShaderMaterial({
    uniforms: {tAtlas: {value: atlas}, uAsp: {value: 1}},
    vertexShader: `attribute vec4 aP;attribute vec4 aK;uniform float uAsp;varying vec2 vUv;varying vec2 vK;
void main(){vec2 p=position.xy;p.y*=aK.z;float c=cos(aP.w),s=sin(aP.w);p=vec2(c*p.x-s*p.y,s*p.x+c*p.y)*aP.z;p.x/=uAsp;
 float cell=aK.x;vUv=(uv+vec2(mod(cell,2.),floor(cell/2.)))*.5;vUv.y=1.-vUv.y;vK=aK.yw;gl_Position=vec4((aP.xy+p)*2.-1.,0.,1.);}`,
    fragmentShader: 'uniform sampler2D tAtlas;varying vec2 vUv;varying vec2 vK;void main(){float m=texture2D(tAtlas,vUv).r;gl_FragColor=vec4(m*vK.x,m*vK.y,m*vK.x,1.);}',
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, transparent: true,
  });
  const stamps = new THREE.Mesh(geo, stampMat); stamps.frustumCulled = false; const stampScene = new THREE.Scene(); stampScene.add(stamps);
  let n = 0;
  function stamp(x, y, size, rot, cell, amt, stretch = 1, wet = 1) {
    if (n >= MAXI) return;
    aP.setXYZW(n, x, y, size, rot); aK.setXYZW(n, cell, amt, stretch, amt * wet); n++;
  }

  // the composite, after the colour grade
  const pass = new ShaderPass({
    uniforms: {tDiffuse: {value: null}, tBlood: {value: rt.texture}, uTexel: {value: new THREE.Vector2(1 / W, 1 / H)}, uTime: {value: 0}},
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D tDiffuse;uniform sampler2D tBlood;uniform vec2 uTexel;varying vec2 vUv;
void main(){vec4 b=texture2D(tBlood,vUv);float h=b.r;
 if(h<.004){gl_FragColor=texture2D(tDiffuse,vUv);return;}
 float hx=texture2D(tBlood,vUv+vec2(uTexel.x,0.)).r-texture2D(tBlood,vUv-vec2(uTexel.x,0.)).r;
 float hy=texture2D(tBlood,vUv+vec2(0.,uTexel.y)).r-texture2D(tBlood,vUv-vec2(0.,uTexel.y)).r;
 vec2 g=vec2(hx,hy);vec3 n=normalize(vec3(-g*2.2,1.));
 // the inside clears with age: thick and flat (no rim gradient) and no longer fresh
 float old=1.-clamp(b.b/max(h,.001),0.,1.);
 float inner=smoothstep(.22,.6,h)*(1.-smoothstep(.03,.14,length(g)));
 float body=smoothstep(.004,.06,h)*(1.-.97*inner*smoothstep(.3,.9,old));
 body*=max(smoothstep(.38,.48,abs(vUv.x-.5)),smoothstep(.40,.48,vUv.y-.5));   // clear-view (RJ: more blood, never over the fight): the lens shows on the frame only
 vec3 sc=texture2D(tDiffuse,vUv+n.xy*.045*body).rgb;                 // the lens refracts what is behind it
 vec3 tr=exp(-vec3(.55,6.,5.2)*min(h,1.6));                          // Beer-Lambert: blood eats green and blue, passes red
 vec3 col=sc*tr+vec3(.30,.006,.01)*(1.-tr.g)*(.55+.45*b.g);          // plus its own deep red where thick, brighter while wet
 col*=1.-clamp(length(g)*2.2,0.,.55);                                 // the meniscus: each rim darker
 vec3 L=normalize(vec3(-.45,.65,.6));float sp=pow(max(dot(reflect(-L,n),vec3(0.,0.,1.)),0.),36.)*clamp(b.g,0.,1.);
 col+=vec3(1.,.82,.8)*sp*.85*body;                                    // fresh blood glints
 vec3 base=texture2D(tDiffuse,vUv).rgb;gl_FragColor=vec4(mix(base,col,body),1.);}`,
  });
  pass.uniforms.tBlood.value = rt.texture;   // ShaderPass clones its uniforms, and a cloned texture is not the render target's
  pass.enabled = false; pass.material.toneMapped = false;
  // goes after the grade, before SMAA (if any)
  { const i = composer.passes.findIndex((p) => p.constructor && p.constructor.name === 'SMAAPass'); if (i >= 0) composer.insertPass(pass, i); else composer.addPass(pass); }

  const drips = [], R = Math.random;
  let cov = 0, live = false, heroT = 9, clearOnce = true, stampsTotal = 0;
  let mute = false;   // the frame-cost tool switches the lens off alone to price it (phone_fps.py); the game never sets it
  // the gore level (0..1) -> the lens numbers: a curve through the old Off (nothing), Normal and Extra rows, so 1 is exactly what Extra was
  const S = () => {
    const L = lensLevel(getMode()); if (mute || !(L > 0)) return null;   // UC-SBF23b: no screen blood up to LENS_FROM, the old Extra at 1
    const e = SET.extra, n = SET.normal; return {amt: lerp3(L, 0, n.amt, e.amt), tau: lerp3(L, n.tau, n.tau, e.tau), wet: lerp3(L, n.wet, n.wet, e.wet), cap: lerp3(L, 0, n.cap, e.cap), drips: lerp3(L, 0, n.drips, e.drips)};
  };

  function clear() {
    const prev = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(true, false, false); renderer.setRenderTarget(prev);
    drips.length = 0; cov = 0; live = false; pass.enabled = false;
  }
  // a splat at screen point (u, v) in 0..1 (v up). power 0..1.5 scales size, amount, spread and the drips it sheds.
  function splat(u, v, power = 1, o = {}) {
    const s = S(); if (!s || reduce && power < .5) return;
    const allow = Math.max(0, 1 - cov / s.cap); if (allow <= .02) return;
    if (o.avoid && heroUV && inHero(u, v)) {   // a stream splat that would land on your hero is thrown just outside its window
      let dx = (u - heroUV[0]) * aspect, dy = v - heroUV[1]; const l = Math.hypot(dx, dy) || 1e-3; if (l < 1e-3) { dx = R() - .5; dy = .5; }
      const r = HERO_R * 2.6 / Math.hypot(dx, dy); u = heroUV[0] + dx * r / aspect; v = heroUV[1] + dy * r;
    }
    const k = Math.sqrt(allow), big = power >= .8;
    const size = (big ? .34 : .2) * (.75 + .5 * R()) * Math.min(1.5, .6 + power * .6) * k;
    const amt = s.amt * (big ? 1.6 : 1.1) * (.8 + .4 * R());
    stamp(u, v, size, R() * 6.283, big ? 0 : 1, amt, .85 + .3 * R());
    cov += Math.PI * (size * .42) ** 2 * Math.min(1, amt);
    // satellites and fine spatter around it
    const sat = Math.round((big ? 4 : 2) * power);
    for (let i = 0; i < sat; i++) { const t = R() * 6.283, d = size * (.45 + R() * .7), sz = size * (.25 + R() * .3); stamp(u + Math.cos(t) * d / (asp()), v + Math.sin(t) * d, sz, R() * 6.283, R() < .5 ? 1 : 2, amt * .8); cov += Math.PI * (sz * .35) ** 2 * .7; }
    // drips: each starts low in the splat with a mass
    const nd = Math.round((big ? 5 : 2) * power * s.drips * (o.drips ?? 1) * (coarse ? .6 : 1));
    for (let i = 0; i < nd && drips.length < (coarse ? 24 : 48); i++) {
      drips.push({x: u + (R() - .5) * size * .7 / asp(), y: v - R() * size * .3, m: (.5 + R()) * (big ? 1 : .7), v: 0, stop: R() * .4, ph: R() * 6.283, w: .006 + R() * .006});
    }
    live = true; pass.enabled = true; if (power >= .8 && o.grace !== false) heroT = 0;   // a stream (the saw) never restarts the grace: only a single big hit does
    stampsTotal++;
  }
  // fine spatter only (the chainsaw stream between its big splats)
  function mist(u, v, power = .5) {
    const s = S(); if (!s) return; const allow = Math.max(0, 1 - cov / s.cap); if (allow <= .02) return;
    const size = (.1 + .12 * power) * Math.sqrt(allow);
    stamp(u, v, size, R() * 6.283, 2, s.amt * (.6 + .6 * power) * (inHero(u, v) ? .25 : 1)); cov += Math.PI * (size * .3) ** 2 * .5;
    live = true; pass.enabled = true;
  }
  let aspect = 1, heroUV = null; const asp = () => aspect;
  const inHero = (x, y) => { if (!heroUV) return false; const dx = (x - heroUV[0]) * aspect, dy = y - heroUV[1]; return dx * dx + dy * dy < (HERO_R * 2) ** 2; };

  // per frame: hero = [u, v] of your hero's chest on screen (or null)
  function frame(dt, hero) {
    const s = S();
    if (!s) { if (live || clearOnce) { clear(); clearOnce = false; } n = 0; return; }
    clearOnce = true;
    if (!live) { n = 0; return; }
    aspect = innerWidth / Math.max(1, innerHeight);
    const h2 = Math.round(W / aspect); if (h2 !== H) { H = h2; rt.setSize(W, H); pass.uniforms.uTexel.value.set(1 / W, 1 / H); }
    heroT += dt; heroUV = hero;
    // drips: stick-slip down the glass, mass into the trail, a sideways wobble, a bead at the end
    const ddt = dt * ANIM_SPEED;   // UC-SBF23b (RJ 12-10 "and animation speed"): drips run 70 % faster too
    for (let i = drips.length - 1; i >= 0; i--) {
      const d = drips[i];
      if (d.stop > 0) { d.stop -= ddt; d.v = 0; continue; }
      d.v = Math.min(.09 + d.m * .16, d.v + ddt * (.05 + d.m * .25));
      const dy = d.v * ddt, steps = Math.max(1, Math.ceil(dy / (d.w * .5)));
      const thin = inHero(d.x, d.y) ? .35 : 1;   // a drip crossing your hero's window runs thin
      for (let k = 1; k <= steps; k++) stamp(d.x + Math.sin(d.ph + (d.y - dy * k / steps) * 40) * .0015, d.y - dy * k / steps, d.w * (.7 + d.m * .5), 0, 3, s.amt * .5 * Math.min(1, d.m + .2) * thin, 1.6);
      d.y -= dy; d.m -= dy * .9;
      if (R() < ddt * (d.m < .4 ? 2.5 : .8)) d.stop = .08 + R() * .5;      // stick-slip: a thin drip catches more often
      if (d.m <= .05 || d.y < -.05) { stamp(d.x, d.y, d.w * 1.4, 0, 3, s.amt * .6, 1.1); drips.splice(i, 1); }
    }
    // dry: thickness on tau, wetness faster; your hero's window after its grace much faster
    const fR = Math.exp(-dt * FADE_SPEED / s.tau), fG = Math.exp(-dt * FADE_SPEED / s.wet), fH = heroT > HERO_GRACE ? Math.exp(-dt * FADE_SPEED / HERO_TAU) : fR;
    fadeMat.uniforms.uF.value.set(fR, fG); fadeMat.uniforms.uFB.value = Math.exp(-dt * FADE_SPEED / lerp3(getMode(), FRESH.normal, FRESH.normal, FRESH.extra)); fadeMat.uniforms.uFH.value = fH; fadeMat.uniforms.uAsp.value = aspect;
    if (hero) fadeMat.uniforms.uHero.value.set(hero[0], hero[1], HERO_R * 2); else fadeMat.uniforms.uHero.value.set(-9, -9, 0);
    cov *= fR;
    stampMat.uniforms.uAsp.value = aspect;
    aP.needsUpdate = true; aK.needsUpdate = true; geo.instanceCount = n;
    const prev = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(rt);
    for (const [a0, a1] of wipes) {   // the blade passed: clear its sector, its drips and its share of the budget
      wipeMat.uniforms.uAsp.value = aspect; wipeMat.uniforms.uA.value.set(a0, a1); renderer.render(wipeScene, cam);
      for (let i = drips.length - 1; i >= 0; i--) if (inWipe(drips[i].x, drips[i].y, aspect, a0, a1)) drips.splice(i, 1);
      cov *= 1 - (a0 - a1) / Math.PI;
    }
    wipes.length = 0;
    renderer.render(fadeScene, cam); if (n) renderer.render(stampScene, cam);
    renderer.setRenderTarget(prev); renderer.autoClear = ac; n = 0;
    // nothing left on the lens: switch the pass off
    if (!drips.length && cov < .0015) { live = false; clear(); }
  }

  // UC-SBF24 (finale hitch): the lens's four shaders, its atlas and its buffers are first used at the first splat, i.e. the kill frame of a fight at the default level (measured:
  // 3 programs + 4 geometries + 2 textures = 66-80 ms inside one render). warm() draws one off-screen stamp, the fade and the composite once into scratch targets so the first real
  // splat finds them linked and uploaded. view.js calls it with the shader warm-up; it leaves the lens clear and the pass off.
  let warmed = false;
  function warm() {
    if (warmed) return; warmed = true;
    const prev = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(rt);
    aspect = innerWidth / Math.max(1, innerHeight);
    aP.setXYZW(0, -2, -2, .001, 0); aK.setXYZW(0, 0, 0, 1, 0); aP.needsUpdate = true; aK.needsUpdate = true; geo.instanceCount = 1; stampMat.uniforms.uAsp.value = aspect;
    renderer.render(fadeScene, cam); renderer.render(stampScene, cam); renderer.render(wipeScene, cam);
    geo.instanceCount = 0; renderer.setRenderTarget(prev); renderer.autoClear = ac;
    pass.render(renderer, composer.writeBuffer, composer.readBuffer, 0, false);   // the composite, into the composer's scratch buffer (the next frame overwrites it)
    renderer.setRenderTarget(prev); clear();
  }

  // evidence: the polish tools read what is on the lens (the game never calls these)
  function measure(hero, band) {   // band: [u0,u1,v0,v1] -> the share of that screen box under blood (UC-SBF24: the finale keeps the hero/coin band clear)
    const buf = new Uint16Array(W * H * 4); renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf);
    let c = 0, hc = 0, hn = 0, mx = 0, bc = 0, bn = 0; const asp2 = W / H;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = THREE.DataUtils.fromHalfFloat(buf[(y * W + x) * 4]); if (v > mx) mx = v; const on = v > .06; if (on) c++;
      if (band) { const u = (x + .5) / W, w = (y + .5) / H; if (u >= band[0] && u <= band[1] && w >= band[2] && w <= band[3]) { bn++; if (on) bc++; } }
      if (hero) { const dx = (x / W - hero[0]) * asp2, dy = y / H - hero[1]; if (dx * dx + dy * dy < HERO_R * HERO_R) { hn++; if (on) hc++; } }
    }
    return {band: bn ? +(bc / bn).toFixed(3) : null, coverage: +(c / (W * H)).toFixed(3), hero: hn ? +(hc / hn).toFixed(3) : null, max: +mx.toFixed(2), drips: drips.length, budget: +cov.toFixed(3), on: pass.enabled};
  }
  return {splat, mist, frame, clear, measure, wipe, warm, get on() { return pass.enabled; }, set mute(v) { mute = !!v; }, get drips() { return drips.length; }, get cov() { return cov; }, pass, rt, SET, HERO_R};
}
