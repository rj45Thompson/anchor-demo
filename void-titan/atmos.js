// BossRipperPro - atmosphere (UC-SBF14): god rays, stage fog and mist, the per-stage light rig and attack light.
// Own code, built for this game. view.js builds it once (createAtmos) and calls update() every fight frame; nothing here changes a fight.
//  - god rays: an occlusion render at half resolution (quarter on phones) where the boss, the heroes and the walkway are black and
//    everything else white, a radial blur of the stage's light source through that picture, composited in front of the grade pass.
//    Rays over a silhouette are cut to a third so the boss and the heroes stay readable.
//  - fog: stage-tinted distance fog, vertical gradient cards that fade the backdrop with depth, soft mist cards drifting round the boss.
//  - light rig: key, rim, fill and bounce tuned per stage and eased in; boss lasers tint the walkway, supers flash the scene,
//    fire flickers.
import * as THREE from 'three';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {ARENA} from './sim.js';

// where each stage's light source really is (the sun, moon, halo, gem, planet and black-hole disk in view.js BUILD), its ray colour
// (sRGB, as drawn), strength and the radius of its glow in screen heights
// sov-sky-pale: the sovereign's gem rays (.9) and fog cards (.55) washed the Throne of the Void to a pale lilac daylight; both stay low there
export const SOURCES={
 void:{pos:[0,45,-210],col:'#b9a7ff',I:0,R:.5},
 champion:{pos:[0,6,-200],col:'#ffb060',I:.95,R:.8},
 knight:{pos:[60,70,-210],col:'#a9c8ff',I:.8,R:.8},
 seraph:{pos:[0,52,-195],col:'#ffe9a8',I:.09,R:.95},
 sovereign:{pos:[0,50,-205],col:'#d08cff',I:.2,R:.7},
 vharaxis:{pos:[70,10,-230],col:'#ff6a3a',I:.95,R:.85},
 colossus:{pos:[0,45,-210],col:'#ffc27a',I:.9,R:.7}};
// fog distance (near, far), the strength of the depth-fade cards and the mist cards
const FOG={void:[46,120,.2,.1],champion:[50,125,.55,.5],knight:[40,115,.5,.45],seraph:[62,150,.05,.08],sovereign:[42,110,.18,.2],vharaxis:[36,100,.6,.65],colossus:[44,115,.55,.5]};
// key colour + strength, rim strengths (left, right), hemisphere strength, front fill, bounce (the hemisphere's ground colour)
const RIG={
 void:{key:['#ffffff',2.2],rim:[260,220],hemi:1.1,fill:1.6,bounce:null},
 champion:{key:['#ffc690',2.5],rim:[340,200],hemi:1.15,fill:1.4,bounce:'#7a3622'},
 knight:{key:['#d4e4ff',1.9],rim:[300,320],hemi:.95,fill:1.5,bounce:'#1c2f66'},
 seraph:{key:['#fff3d2',2.2],rim:[240,220],hemi:1.1,fill:1.6,bounce:'#8a7650'},
 sovereign:{key:['#e6d2ff',2.0],rim:[330,330],hemi:1.0,fill:1.5,bounce:'#4a1d80'},
 vharaxis:{key:['#ffb08a',2.3],rim:[400,300],hemi:1.0,fill:1.3,bounce:'#7a1c10'},
 colossus:{key:['#ffe2b8',2.1],rim:[330,330],hemi:1.0,fill:1.5,bounce:'#3a1a5a'}};
const sRGB=hex=>new THREE.Color().setStyle(hex,THREE.LinearSRGBColorSpace);   // the colour as written, no conversion (the post passes work on display values)
const ease=(a,b,k)=>a+(b-a)*k;

const BLUR_FS=n=>`
uniform sampler2D tOcc;uniform vec2 lightUV;uniform float aspect,radius,decay,density,gain;varying vec2 vUv;
void main(){const int N=${n};vec2 delta=(vUv-lightUV)*density/float(N);vec2 uv=vUv;float illum=1.,acc=0.;
 for(int i=0;i<N;i++){uv-=delta;float m=texture2D(tOcc,uv).r;vec2 d=(uv-lightUV)*vec2(aspect,1.);float src=1.-clamp(length(d)/radius,0.,1.);acc+=m*src*src*illum;illum*=decay;}
 gl_FragColor=vec4(vec3(acc/float(N)*gain),1.);}`;
const FS_VERT='varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';

export function createAtmos(c){
 const {renderer,scene,camera,composer,grade,coarse,STAGES,mists,key,hemi,rimL,rimR,fill,heroLight,voidGlow,voidClip}=c;
 const size=new THREE.Vector2();
 /* ---- god rays ---- */
 const scale=coarse?.25:.5,N=coarse?24:40;
 const occRT=new THREE.WebGLRenderTarget(4,4,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:true});
 const rayRT=new THREE.WebGLRenderTarget(4,4,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false});
 const blackMat=new THREE.MeshBasicMaterial({color:0x000000,fog:false});if(voidClip)voidClip(blackMat);   // the boss below the void casts no shaft either
 const blurMat=new THREE.ShaderMaterial({uniforms:{tOcc:{value:occRT.texture},lightUV:{value:new THREE.Vector2(.5,.5)},aspect:{value:1},radius:{value:.8},decay:{value:.965},density:{value:.96},gain:{value:1.25}},vertexShader:FS_VERT,fragmentShader:BLUR_FS(N),depthTest:false,depthWrite:false});
 const quad=new FullScreenQuad(blurMat);
 const pass=new ShaderPass({uniforms:{tDiffuse:{value:null},tRay:{value:null},tOcc:{value:null},rayCol:{value:new THREE.Color()},amount:{value:0},dbg:{value:0}},vertexShader:FS_VERT,
  fragmentShader:'uniform sampler2D tDiffuse,tRay,tOcc;uniform vec3 rayCol;uniform float amount,dbg;varying vec2 vUv;void main(){if(dbg>1.5){gl_FragColor=vec4(vec3(texture2D(tOcc,vUv).r),1.);return;}if(dbg>.5){gl_FragColor=vec4(vec3(texture2D(tRay,vUv).r),1.);return;}vec4 c=texture2D(tDiffuse,vUv);float r=texture2D(tRay,vUv).r;float occ=texture2D(tOcc,vUv).r;'+
   'r*=mix(.08,1.,occ);gl_FragColor=vec4(c.rgb+rayCol*r*amount,c.a);}'});
 pass.uniforms.tRay.value=rayRT.texture;pass.uniforms.tOcc.value=occRT.texture;   // ShaderPass clones its uniforms and a render-target texture cannot be cloned: set them after
 composer.insertPass(pass,composer.passes.indexOf(grade));
 pass.enabled=false;
 const hidden=[];
 function renderOcclusion(){
  scene.traverse(o=>{if(!o.visible||!(o.isMesh||o.isPoints||o.isSprite||o.isLine))return;
   const m=Array.isArray(o.material)?o.material[0]:o.material;
   const occluder=o.isMesh&&o!==c.sky&&m&&!m.transparent&&m.blending!==THREE.AdditiveBlending&&!o.isInstancedMesh&&!(m.map&&m.fog===false);   // the backdrop's towers and columns cut shafts; the sky, glows and sprites do not
   if(!occluder){o.visible=false;hidden.push(o)}});
  const bg=scene.background,ov=scene.overrideMaterial,sh=renderer.shadowMap.autoUpdate,cc=renderer.getClearColor(new THREE.Color()),ca=renderer.getClearAlpha(),prev=renderer.getRenderTarget();
  const mw=scene.matrixWorldAutoUpdate;scene.matrixWorldAutoUpdate=false;   // the main pass already updated every matrix this frame (1 ms a frame to do it twice, measured)
  scene.background=null;scene.overrideMaterial=blackMat;renderer.shadowMap.autoUpdate=false;renderer.setClearColor(0xffffff,1);renderer.setRenderTarget(occRT);renderer.clear();renderer.render(scene,camera);
  scene.matrixWorldAutoUpdate=mw;scene.background=bg;scene.overrideMaterial=ov;renderer.shadowMap.autoUpdate=sh;renderer.setClearColor(cc,ca);renderer.setRenderTarget(prev);
  for(const o of hidden)o.visible=true;hidden.length=0}
 let occN=0,amountWas=false;
 const baseRender=pass.render.bind(pass);
 pass.render=function(r,w,rd,dt,mask){
  renderer.getDrawingBufferSize(size);const W=Math.max(2,Math.round(size.x*scale)),H=Math.max(2,Math.round(size.y*scale));
  let fresh=false;if(occRT.width!==W||occRT.height!==H){occRT.setSize(W,H);rayRT.setSize(W,H);fresh=true}
  // the shafts are a soft blur: redrawn every other frame they look the same, and the occlusion pass is a second walk of the whole scene (2 ms a frame in a fight, measured)
  if(fresh||!amountWas||(occN++&1)===0){renderOcclusion();const prev=renderer.getRenderTarget();renderer.setRenderTarget(rayRT);quad.render(renderer);renderer.setRenderTarget(prev)}
  amountWas=true;
  baseRender(r,w,rd,dt,mask)};
 /* ---- fog cards: a vertical gradient that fades the backdrop with depth, and soft mist cards round the boss ---- */
 const gradTex=(()=>{const cv=document.createElement('canvas');cv.width=4;cv.height=128;const g=cv.getContext('2d'),gr=g.createLinearGradient(0,0,0,128);gr.addColorStop(0,'rgba(255,255,255,0)');gr.addColorStop(.55,'rgba(255,255,255,.55)');gr.addColorStop(1,'rgba(255,255,255,.95)');g.fillStyle=gr;g.fillRect(0,0,4,128);const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;return t})();
 const puffTex=(()=>{const cv=document.createElement('canvas');cv.width=cv.height=128;const g=cv.getContext('2d');for(let i=0;i<6;i++){const x=34+Math.random()*60,y=44+Math.random()*40,r=26+Math.random()*26,gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(255,255,255,.55)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,128,128)}const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;return t})();
 const cards=[[-48,30,.5],[-90,46,.42],[-150,64,.34]].map(([z,h,o])=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(420,h),new THREE.MeshBasicMaterial({map:gradTex,color:0x000000,transparent:true,opacity:0,depthWrite:false,fog:false}));
  m.position.set(0,h/2-6,z);m.renderOrder=-5;m.userData.o=o;scene.add(m);return m});
 const puffs=[];for(let i=0;i<(coarse?5:10);i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:puffTex,color:0xffffff,transparent:true,opacity:0,depthWrite:false,fog:false}));
  const a=i/(coarse?5:10)*Math.PI*2;s.userData={a,r:12+(i%3)*5,y:-1+(i%4)*2.6,z:-24+Math.sin(a)*7,sp:.05+(i%5)*.012,sc:20+(i%3)*8};scene.add(s);puffs.push(s)}
 /* ---- attack light: one point light made at start (so no shader recompile later) ---- */
 const atk=new THREE.PointLight(0xff2d75,0,38,2);atk.position.set(0,2.6,1.5);scene.add(atk);
 const ember=new THREE.PointLight(0xff7a2a,0,30,2);ember.position.set(0,3,-14);scene.add(ember);
 let stage='void',flash=0,flashCol=new THREE.Color(1,1,1),pendingFlash=null,t=0,rays=0,fogK=0,lightK=1;
 const tgtKey=new THREE.Color(),tgtGround=new THREE.Color(),srcCol=new THREE.Color(),tmpC=new THREE.Color(),P=new THREE.Vector3(),V4=new THREE.Vector3();
 function setStageTargets(id){stage=id;const T=STAGES[id];if(!T)return;srcCol.copy(sRGB((SOURCES[id]||SOURCES.void).col));const cc=sRGB(T.fog).lerp(sRGB(T.mist),.45);for(const m of cards)m.material.color.copy(cc);for(const s of puffs)s.material.color.copy(sRGB(T.mist))}
 function update(S,dt,sw,forceStage){
  t+=dt;const b=S&&S.b;const id=forceStage||(!S||S.ph==='select'||!b||!b.id?'void':b.id);if(id!==stage)setStageTargets(id);
  const src=SOURCES[id]||SOURCES.void,F=FOG[id]||FOG.void,R=RIG[id]||RIG.void,swell=sw?sw.swell:0;
  const k=Math.min(1,dt*3);
  // rays: strength eases to the stage's; a boss intro swells them, a super lights them a moment
  const want=src.I*(1+swell*(src.I>.5?1.1:.4)+flash*.35);rays+=(want-rays)*Math.min(1,dt*4);
  pass.enabled=rays>.02&&!document.hidden;if(!pass.enabled)amountWas=false;   // the first frame back draws fresh shafts
  if(pass.enabled){P.set(...src.pos).project(camera);const u=Math.max(-.35,Math.min(1.35,(P.x+1)/2)),v=Math.max(-.35,Math.min(1.35,(P.y+1)/2));
   blurMat.uniforms.lightUV.value.set(u,v);blurMat.uniforms.aspect.value=camera.aspect;blurMat.uniforms.radius.value=src.R;
   pass.uniforms.rayCol.value.copy(srcCol);pass.uniforms.amount.value=rays*(c.reduce?.8:1)}
  // fog: distance fog, depth-fade cards, mist cards (the old mist layers get the same stage strength)
  scene.fog.near+=(F[0]-scene.fog.near)*k;scene.fog.far+=(F[1]-scene.fog.far)*k;fogK+=(F[2]*(1+swell*.5)-fogK)*k;
  for(const m of cards)m.material.opacity=m.userData.o*fogK*1.6;
  const pk=F[3]*(1+swell*1.2);const bz=b&&b.z!=null?b.z:-22;
  for(const s of puffs){const u=s.userData;u.a+=u.sp*dt;s.position.set(Math.cos(u.a)*u.r*1.5,u.y+Math.sin(t*.4+u.a*3)*.5,bz+Math.sin(u.a)*7-2);s.scale.set(u.sc,u.sc*.55,1);s.material.opacity+=(.2*pk-s.material.opacity)*k}
  for(const q of mists){q.o0??=q.m.material.opacity;q.m.material.opacity=q.o0*(.7+.6*F[3])}
  // light rig: the stage's key / rim / bounce, eased in; fire flickers, supers flash, boss lasers tint the walkway
  const fire=id==='vharaxis'||(b&&b.fz&&b.fz.burn>0),fl=fire?1+.1*Math.sin(t*23)+.07*Math.sin(t*37.3)+.05*Math.sin(t*61):1;
  if(pendingFlash!=null){const h=S&&S.h.find(o=>o.id===pendingFlash);flashCol.set(h&&c.ROSTER?c.ROSTER[h.ch].col:'#ffffff');flash=1;pendingFlash=null}
  flash=Math.max(0,flash-dt*2.8);const f=flash*flash;
  key.color.lerp(tgtKey.set(R.key[0]).lerp(flashCol,f*.5),k);key.intensity=ease(key.intensity,R.key[1]*(1+f*.45)*(fire&&id!=='vharaxis'?fl:1),k);
  rimL.intensity=ease(rimL.intensity,R.rim[0]*fl*(1+swell*.4),k);rimR.intensity=ease(rimR.intensity,R.rim[1]*(1+swell*.4),k);
  hemi.intensity=ease(hemi.intensity,R.hemi*(1+f*.35),k);fill.intensity=ease(fill.intensity,R.fill,k);
  if(R.bounce)hemi.groundColor.lerp(tgtGround.set(R.bounce),k);
  let ax=null,ac=b&&b.col;if(b&&b.state!=='dying'){if(b.beam&&b.beam[0]==='sweep')ax=b.beam[1];else if(b.beam&&b.beam[0]==='nova')ax=b.beam[1];else if(b.tele!=null)ax=b.tele;else if(b.state==='nova')ax=(b.side||1)*(ARENA+1)/2}
  if(ax!=null){atk.position.x=ax;atk.color.set(ac||'#ff2d75');atk.intensity=ease(atk.intensity,(b.beam?170:80)*(.85+.15*Math.sin(t*30)),Math.min(1,dt*14))}else atk.intensity=ease(atk.intensity,0,Math.min(1,dt*8));
  ember.intensity=fire?ease(ember.intensity,(id==='vharaxis'?60:90)*fl,k):ease(ember.intensity,0,k);ember.position.x=Math.sin(t*.9)*6;
  // the voidGlow and the hero light follow the stage's rim colour already (view.js setStage); the flash adds to the hero light
  heroLight.intensity=30*(1+f*1.2)}
 function event(ev){if(ev[0]==='ab'&&ev[2]===2)pendingFlash=ev[1]}
 function off(){pass.enabled=false;amountWas=false;atk.intensity=0;ember.intensity=0}
 // Shader warm-up for the ray pass, which first runs when the rays come up after a boss intro (a 1.4 s freeze there, measured): its blur and
 // composite shaders on a stand-in quad, and the black occluder over the scene's meshes, each compiled for the target it draws into.
 // compile() is synchronous, so the materials are swapped back before anything draws. Returns the compileAsync promises.
 const warmGeo=new THREE.PlaneGeometry(2,2);
 function warm(){const jobs=[],prev=renderer.getRenderTarget();
  try{renderer.setRenderTarget(rayRT);jobs.push(renderer.compileAsync(new THREE.Mesh(warmGeo,blurMat),camera));
   renderer.setRenderTarget(composer.readBuffer);jobs.push(renderer.compileAsync(new THREE.Mesh(warmGeo,pass.material),camera));
   renderer.setRenderTarget(occRT);const swapped=[];
   scene.traverse(o=>{if(o.isMesh&&!Array.isArray(o.material)){swapped.push([o,o.material]);o.material=blackMat}});
   try{jobs.push(renderer.compileAsync(scene,camera))}finally{for(const [o,m] of swapped)o.material=m}}
  finally{renderer.setRenderTarget(prev)}
  return jobs}
 function probe(){const b=new Uint8Array(4*occRT.width*occRT.height);renderer.readRenderTargetPixels(occRT,0,0,occRT.width,occRT.height,b);let w=0;for(let i=0;i<b.length;i+=4)if(b[i]>128)w++;return {w:occRT.width,h:occRT.height,white:w,of:b.length/4,first:[...b.slice(0,4)]}}
 return {update,event,off,warm,pass,blurMat,probe,get rays(){return rays},get stage(){return stage},occRT,rayRT,SOURCES}}
