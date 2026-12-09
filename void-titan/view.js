// Stickman Boss Fight - drawing. Reads a fight state (the host's own, or a snapshot from the host)
// and plays the fx events. Nothing here changes the fight.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {ROSTER,ARENA,BOSS_Z,BOSS_H,REST,HEAD_Y,bossDef,BOSSES} from './sim.js';

const coarse=matchMedia('(pointer:coarse)').matches,reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const UP=new THREE.Vector3(0,1,0),_a=new THREE.Vector3(),_b=new THREE.Vector3(),_v=new THREE.Vector3(),_m=new THREE.Matrix4(),_q=new THREE.Quaternion(),_s=new THREE.Vector3(),_c=new THREE.Color(),_e=new THREE.Euler();
const hdr=(hex,k=3)=>new THREE.Color(hex).multiplyScalar(k);

export function createView(canvas){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(devicePixelRatio,coarse?1.5:2));renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x05030f);scene.fog=new THREE.Fog(0x070414,46,120);
 const camera=new THREE.PerspectiveCamera(52,1,.1,400);const CAM={y:6.2,z:17,ly:6.4,lz:-6};
 const composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));
 const bloom=new UnrealBloomPass(new THREE.Vector2(512,256),.85,.55,.78);composer.addPass(bloom);composer.addPass(new OutputPass());
 let sidePad=5.2;
 function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);composer.setSize(w,h);bloom.resolution.set(w/2,h/2);camera.aspect=w/h;
  const half=(ARENA+sidePad)/camera.aspect;camera.fov=Math.max(44,Math.min(72,2*Math.atan(half/CAM.z)*180/Math.PI));camera.updateProjectionMatrix()}
 addEventListener('resize',resize);resize();

 /* world */
 scene.add(new THREE.HemisphereLight(0x8a7cff,0x10081f,1.1));
 const key=new THREE.DirectionalLight(0xffffff,2.2);key.position.set(6,20,14);scene.add(key);
 const rimL=new THREE.PointLight(0x7c3aed,260,70);rimL.position.set(-16,14,-24);scene.add(rimL);
 const rimR=new THREE.PointLight(0x38bdf8,220,70);rimR.position.set(16,10,-22);scene.add(rimR);
 const heroLight=new THREE.PointLight(0xc084fc,30,22);heroLight.position.set(0,6,6);scene.add(heroLight);
 // the stickmen fight on a floating walkway; the colossus rises out of a misty void behind it and leans over its edge
 renderer.localClippingEnabled=true;
 const W=ARENA*2+3,D_FRONT=3.5,D_BACK=-4.5;
 const deckTex=(()=>{const cv=document.createElement('canvas');cv.width=512;cv.height=160;const g=cv.getContext('2d');g.fillStyle='#120b26';g.fillRect(0,0,512,160);
  g.strokeStyle='rgba(168,85,247,.55)';g.lineWidth=2;for(let x=0;x<=512;x+=32){g.beginPath();g.moveTo(x,0);g.lineTo(x,160);g.stroke()}for(let y=0;y<=160;y+=32){g.beginPath();g.moveTo(0,y);g.lineTo(512,y);g.stroke()}
  g.strokeStyle='rgba(56,189,248,.35)';g.lineWidth=1;for(let i=0;i<14;i++){g.beginPath();let x=Math.random()*512,y=Math.random()*160;g.moveTo(x,y);for(let k=0;k<4;k++){x+=(Math.random()-.5)*40;y+=(Math.random()-.5)*30;g.lineTo(x,y)}g.stroke()}
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t})();
 const deck=new THREE.Mesh(new THREE.BoxGeometry(W,1.2,D_FRONT-D_BACK),[0,0,new THREE.MeshStandardMaterial({map:deckTex,emissiveMap:deckTex,emissive:0xffffff,emissiveIntensity:.4,metalness:.6,roughness:.45}),0,0,0].map(m=>m||new THREE.MeshStandardMaterial({color:0x0d0820,metalness:.7,roughness:.5})));
 deck.position.set(0,-.6,(D_FRONT+D_BACK)/2);scene.add(deck);
 const glowMat=c=>new THREE.MeshBasicMaterial({color:hdr(c,2.6),toneMapped:false});
 const trim=(z,c)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(W,.07,.07),glowMat(c));m.position.set(0,.02,z);scene.add(m)};trim(D_FRONT,'#7c3aed');trim(D_BACK+.15,'#c084fc');
 const parapet=new THREE.Mesh(new THREE.BoxGeometry(W,.45,.3),new THREE.MeshStandardMaterial({color:0x1a1036,metalness:.7,roughness:.4}));parapet.position.set(0,.22,D_BACK);scene.add(parapet);
 const ptop=new THREE.Mesh(new THREE.BoxGeometry(W,.05,.05),glowMat('#38bdf8'));ptop.position.set(0,.47,D_BACK);scene.add(ptop);
 for(let x=-ARENA;x<=ARENA+.01;x+=ARENA/3){const post=new THREE.Mesh(new THREE.CylinderGeometry(.09,.12,1.4,8),new THREE.MeshStandardMaterial({color:0x221544,metalness:.8,roughness:.3}));post.position.set(x,.7,D_BACK);scene.add(post);
  const cap=new THREE.Mesh(new THREE.OctahedronGeometry(.16,0),glowMat('#a855f7'));cap.position.set(x,1.5,D_BACK);scene.add(cap)}
 for(const [x,c] of [[-ARENA-.9,'#ff4d5e'],[ARENA+.9,'#ffd23f']]){const py=new THREE.Mesh(new THREE.CylinderGeometry(.22,.32,3.4,8),new THREE.MeshStandardMaterial({color:0x221544,metalness:.8,roughness:.3}));py.position.set(x,1.7,0);scene.add(py);
  const cr=new THREE.Mesh(new THREE.OctahedronGeometry(.4,0),glowMat(c));cr.position.set(x,3.8,0);cr.scale.y=1.6;scene.add(cr);cr.userData.spin=1;scene.userData.spinners=(scene.userData.spinners||[]).concat(cr)}
 for(const x of [-ARENA*.6,ARENA*.6]){const sup=new THREE.Mesh(new THREE.CylinderGeometry(.9,1.6,40,10),new THREE.MeshStandardMaterial({color:0x0f0a20,metalness:.6,roughness:.6}));sup.position.set(x,-21,-.5);scene.add(sup)}
 // the void: layers of moving mist hide where the colossus's body ends
 const mistTex=(()=>{const cv=document.createElement('canvas');cv.width=cv.height=256;const g=cv.getContext('2d');for(let i=0;i<40;i++){const x=Math.random()*256,y=Math.random()*256,r=30+Math.random()*70,gr=g.createRadialGradient(x,y,0,x,y,r);
   gr.addColorStop(0,`rgba(${120+Math.random()*60|0},${60+Math.random()*40|0},255,.35)`);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,256,256)}const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(3,2);return t})();
 const mists=[];for(const [y,o] of [[-1.6,.22],[-3.2,.3],[-5.2,.4],[-7.5,.5]]){const t=mistTex.clone();t.needsUpdate=true;const m=new THREE.Mesh(new THREE.PlaneGeometry(220,90),new THREE.MeshBasicMaterial({map:t,transparent:true,opacity:o,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));
  m.rotation.x=-Math.PI/2;m.position.set(0,y,-48);scene.add(m);mists.push({m,t,sp:.004+Math.random()*.006})}
 const abyss=new THREE.Mesh(new THREE.PlaneGeometry(400,300),new THREE.MeshBasicMaterial({color:0x07041a,fog:false}));abyss.rotation.x=-Math.PI/2;abyss.position.set(0,-9,-60);scene.add(abyss);
 const voidGlow=new THREE.PointLight(0x7c3aed,120,60);voidGlow.position.set(0,-4,-14);scene.add(voidGlow);
 const CLIP=[new THREE.Plane(new THREE.Vector3(0,1,0),8.5)]; // nothing of a boss below y = -8.5 is drawn
 {const n=1800,g=new THREE.BufferGeometry(),p=new Float32Array(n*3),c=new Float32Array(n*3);
  for(let i=0;i<n;i++){const th=Math.random()*Math.PI*2,ph=Math.random()*Math.PI*.48,r=150+Math.random()*60;
   p[i*3]=Math.cos(th)*Math.sin(ph)*r;p[i*3+1]=Math.cos(ph)*r*.9-10;p[i*3+2]=-Math.abs(Math.sin(th)*Math.sin(ph)*r)-20;const b=.5+Math.random()*1.5;c[i*3]=b*.9;c[i*3+1]=b*.8;c[i*3+2]=b}
  g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('color',new THREE.BufferAttribute(c,3));
  scene.add(new THREE.Points(g,new THREE.PointsMaterial({size:1.8,sizeAttenuation:false,vertexColors:true,toneMapped:false,fog:false})))}
 const nebula=(x,y,z,s,col)=>{const cv=document.createElement('canvas');cv.width=cv.height=128;const g=cv.getContext('2d'),gr=g.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,col);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,128,128);
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv),blending:THREE.AdditiveBlending,depthWrite:false,fog:false,transparent:true}));sp.position.set(x,y,z);sp.scale.set(s,s*.6,1);scene.add(sp)};
 nebula(-50,40,-120,150,'rgba(124,58,237,.55)');nebula(55,25,-110,130,'rgba(56,189,248,.35)');nebula(0,70,-140,170,'rgba(236,72,153,.25)');

 /* particles */
 const MAXP=800,pMesh=new THREE.InstancedMesh(new THREE.OctahedronGeometry(.09,0),new THREE.MeshBasicMaterial({toneMapped:false,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true}),MAXP);
 pMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);pMesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(MAXP*3),3);pMesh.frustumCulled=false;scene.add(pMesh);const parts=[];
 function burst(x,y,z,col,n,sp=8,life=.6,size=1,grav=-6){const c=new THREE.Color(col);for(let i=0;i<n&&parts.length<MAXP;i++){const a=Math.random()*Math.PI*2,b=Math.random()*Math.PI-Math.PI/2,s=sp*(.3+Math.random()*.7);
  parts.push({x,y,z,vx:Math.cos(a)*Math.cos(b)*s,vy:Math.sin(b)*s+sp*.3,vz:Math.sin(a)*Math.cos(b)*s*.5,l:life*(.6+Math.random()*.6),L:life,c,size:size*(.6+Math.random()*.8),g:grav})}}
 function updParts(dt){let k=0;for(let i=parts.length-1;i>=0;i--){const p=parts[i];p.l-=dt;if(p.l<=0){parts.splice(i,1);continue}p.vy+=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.y<.05&&p.g<0){p.y=.05;p.vy*=-.3}}
  for(const p of parts){const f=p.l/p.L;_s.setScalar(p.size*(.4+f));_q.setFromEuler(_e.set(p.l*9,p.l*7,0));_m.compose(_v.set(p.x,p.y,p.z),_q,_s);pMesh.setMatrixAt(k,_m);_c.copy(p.c).multiplyScalar(2.2*f+.2);pMesh.setColorAt(k,_c);k++}
  pMesh.count=k;pMesh.instanceMatrix.needsUpdate=true;pMesh.instanceColor.needsUpdate=true}
 /* beams and bolts */
 function makeBeam(col,core=1){const g=new THREE.Group();
  const outer=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,12,1,true),new THREE.MeshBasicMaterial({color:hdr(col,2.5),transparent:true,opacity:.55,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}));
  const inner=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,8,1,true),new THREE.MeshBasicMaterial({color:new THREE.Color(4,4,4),transparent:true,opacity:.9*core,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}));
  g.add(outer,inner);g.visible=false;scene.add(g);
  g.setAB=(a,b,w,o=1)=>{const d=_v.subVectors(b,a),L=d.length();g.position.copy(a).addScaledVector(d,.5);g.quaternion.setFromUnitVectors(UP,d.normalize());outer.scale.set(w,L,w);inner.scale.set(w*.35,L,w*.35);outer.material.opacity=.55*o;inner.material.opacity=.9*core*o;g.visible=true};
  g.setColor=c=>outer.material.color.copy(hdr(c,2.5));return g}
 const BN=10,bolts=[];let boltI=0;
 for(let i=0;i<10;i++){const g=new THREE.Group(),segs=[],mat=new THREE.MeshBasicMaterial({color:new THREE.Color(3,3,3),toneMapped:false,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false});
  for(let j=0;j<BN;j++){const m=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,5,1,true),mat);g.add(m);segs.push(m)}g.visible=false;g.userData={t:0,mat,segs};scene.add(g);bolts.push(g)}
 function zap(a,b,col,w=.09,jit=.7){const bl=bolts[boltI++%bolts.length];bl.userData.mat.color.copy(hdr(col));let prev=a.clone();
  for(let i=0;i<BN;i++){const u=(i+1)/BN,p=a.clone().lerp(b,u);if(i<BN-1){p.x+=(Math.random()-.5)*jit*2;p.y+=(Math.random()-.5)*jit;p.z+=(Math.random()-.5)*jit*.5}
   const s=bl.userData.segs[i],d=new THREE.Vector3().subVectors(p,prev),L=d.length();s.position.copy(prev).addScaledVector(d,.5);s.quaternion.setFromUnitVectors(UP,d.normalize());s.scale.set(w,L,w);prev=p}
  bl.visible=true;bl.userData.t=.12}
 const fxBeams=[...Array(4)].map(()=>{const b=makeBeam('#ffffff');b.userData={t:0};return b});let fbI=0;
 function ringMesh(col,r){const m=new THREE.Mesh(new THREE.RingGeometry(r*.82,r,40),new THREE.MeshBasicMaterial({color:hdr(col,2.5),transparent:true,opacity:.8,side:THREE.DoubleSide,toneMapped:false,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.y=.04;scene.add(m);return m}
 const pulses=[];

 /* floating text, warnings, sound */
 const dmgPool=[];
 function floatText(txt,x,y,z,col='#fff',size=18){let e=dmgPool.find(d=>!d._on);if(!e){if(dmgPool.length>40)return;e=document.createElement('div');e.className='dmg';document.body.appendChild(e);dmgPool.push(e)}
  e._on=true;e._t=0;e._p=new THREE.Vector3(x,y,z);e.textContent=txt;e.style.color=col;e.style.fontSize=size+'px';e.style.display='block'}
 function updText(dt){for(const e of dmgPool){if(!e._on)continue;e._t+=dt;e._p.y+=dt*2.2;const v=e._p.clone().project(camera);e.style.left=((v.x+1)/2*innerWidth)+'px';e.style.top=((1-v.y)/2*innerHeight)+'px';e.style.opacity=Math.max(0,1-e._t/.9);if(e._t>.9){e._on=false;e.style.display='none'}}}
 const warnEl=document.getElementById('warn');let warnT=0;
 function warn(big,small){warnEl.innerHTML=big+(small?'<small>'+small+'</small>':'');warnEl.style.opacity=1;warnT=1.8}
 let ac=null;const audio={muted:false};
 const AC=()=>{if(!ac){try{ac=new (window.AudioContext||window.webkitAudioContext)()}catch(e){}}if(ac&&ac.state==='suspended')ac.resume();return ac};
 function tone(f0,f1,d,type,g){const a=AC();if(!a||audio.muted)return;const o=a.createOscillator(),n=a.createGain(),t=a.currentTime;o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+d);n.gain.setValueAtTime(g,t);n.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(n);n.connect(a.destination);o.start(t);o.stop(t+d)}
 function noise(d,g,hp=200){const a=AC();if(!a||audio.muted)return;const n=Math.floor(a.sampleRate*d),b=a.createBuffer(1,n,a.sampleRate),c=b.getChannelData(0);for(let i=0;i<n;i++)c[i]=(Math.random()*2-1)*(1-i/n);const s=a.createBufferSource(),gn=a.createGain(),f=a.createBiquadFilter();f.type='highpass';f.frequency.value=hp;s.buffer=b;gn.gain.value=g;s.connect(f);f.connect(gn);gn.connect(a.destination);s.start()}
 const SND={punch:()=>{tone(200,90,.1,'triangle',.2);noise(.05,.15,2500)},slash:()=>{tone(2000,700,.15,'triangle',.18);noise(.08,.12,5000)},shot:()=>tone(900,500,.08,'square',.05),
  big:()=>{tone(120,30,.5,'sine',.9);noise(.35,.4,300)},jump:()=>tone(300,600,.12,'triangle',.15),zap:()=>{noise(.25,.3,4000);tone(900,120,.25,'sawtooth',.1)},
  hurt:()=>tone(320,90,.25,'sawtooth',.22),charge:()=>tone(80,600,1.4,'sawtooth',.1),laser:()=>{tone(1400,300,.5,'square',.06);noise(.4,.1,3000)},
  slam:()=>{tone(70,25,.9,'sine',1);noise(.6,.45,80)},shield:()=>{tone(500,900,.4,'sine',.22);tone(750,1350,.4,'sine',.12)},chord:()=>{tone(220,220,.5,'sawtooth',.1);tone(277,277,.5,'sawtooth',.08);tone(330,330,.5,'sawtooth',.08)},
  super:()=>{tone(110,880,1,'sawtooth',.14);tone(55,440,1,'square',.07)},roar:()=>{tone(60,40,1.6,'sawtooth',.3);noise(1.4,.22,120)},join:()=>{tone(440,880,.25,'triangle',.2);tone(660,1320,.3,'sine',.12)}};
 const sndLast={};

 /* camera effects */
 let shake=0,flashT=0;
 /* boss */
 const boss={pivot:new THREE.Group(),mats:[],ready:false,headLocal:new THREE.Vector3(0,HEAD_Y,0)};
 const bossRoot=new THREE.Group();bossRoot.position.set(0,0,BOSS_Z);bossRoot.renderOrder=0;bossRoot.add(boss.pivot);scene.add(bossRoot);
 const aura=new THREE.PointLight(0xa855f7,0,40);aura.position.set(0,10,-12);scene.add(aura);
 const eyeGlow=new THREE.Mesh(new THREE.SphereGeometry(1,20,16),new THREE.MeshBasicMaterial({color:new THREE.Color(2,1,4),toneMapped:false,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false}));scene.add(eyeGlow);
 const frostShell=new THREE.Mesh(new THREE.SphereGeometry(1,24,16),new THREE.MeshBasicMaterial({color:new THREE.Color(.8,1.6,2.4),transparent:true,opacity:0,toneMapped:false,depthWrite:false,blending:THREE.AdditiveBlending}));frostShell.scale.set(14,12,6);scene.add(frostShell);
 // one model per boss, loaded the first time it is picked; the void clips everything below y = -8.5
 const models={},loader=new GLTFLoader();let curId=null,curGlow=1;
 function loadBoss(id){if(models[id])return models[id].p;const def=bossDef(id),H=def.h;
  const p=new Promise((res,rej)=>loader.load('bosses/'+id+'.glb',gl=>{const m=gl.scene,box=new THREE.Box3().setFromObject(m),sz=box.getSize(new THREE.Vector3()),c=box.getCenter(new THREE.Vector3()),s=H/sz.y,mats=[];
   m.scale.setScalar(s);m.position.set(-c.x*s,-box.min.y*s-H*.47,-c.z*s);m.traverse(o=>{if(o.isMesh){o.material.emissiveIntensity=1.4;o.material.clippingPlanes=CLIP;mats.push(o.material);o.frustumCulled=false}});
   models[id].m=m;models[id].mats=mats;res(models[id])},undefined,rej));models[id]={p};return p}
 function setBoss(id){if(id===curId)return;const M=models[id];if(!M||!M.m){loadBoss(id);return}
  if(curId&&models[curId]&&models[curId].m)boss.pivot.remove(models[curId].m);boss.pivot.add(M.m);boss.mats=M.mats;curId=id;const def=bossDef(id);curGlow=def.glow??1;boss.headLocal.set(0,def.h*.41,0);boss.ready=true}
 const loaded=loadBoss('colossus').then(()=>setBoss('colossus'));
 let beamCol=null;const sweepBeam=makeBeam('#ff2d75'),teleLine=makeBeam('#ff2d75',.2),novaBeam=makeBeam('#c026d3');
 const novaZone=new THREE.Mesh(new THREE.PlaneGeometry(ARENA+1,3.4),new THREE.MeshBasicMaterial({color:new THREE.Color(3,.3,.9),transparent:true,opacity:0,toneMapped:false,depthWrite:false,blending:THREE.AdditiveBlending}));novaZone.rotation.x=-Math.PI/2;novaZone.position.y=.05;scene.add(novaZone);
 const hole=new THREE.Mesh(new THREE.TorusGeometry(1.2,.18,12,48),new THREE.MeshBasicMaterial({color:new THREE.Color(2.5,.6,4),toneMapped:false}));hole.add(new THREE.Mesh(new THREE.SphereGeometry(.9,24,16),new THREE.MeshBasicMaterial({color:0})));hole.visible=false;hole.position.set(0,2.2,0);scene.add(hole);
 const headW=()=>boss.pivot.localToWorld(boss.headLocal.clone());

 /* stickmen */
 const LEN={th:.58,sh:.56,to:.82,ne:.12,hr:.25,ua:.46,fa:.44};
 const cyl=new THREE.CylinderGeometry(1,1,1,8),sph=new THREE.SphereGeometry(1,8,6);
 function weapon(kind,mat){const g=new THREE.Group(),M=(geo,pos,rot)=>{const m=new THREE.Mesh(geo,mat);if(pos)m.position.set(...pos);if(rot)m.rotation.set(...rot);g.add(m);return m};
  // built along +Y from the hand
  if(kind==='blade'||kind==='swordshield')M(new THREE.BoxGeometry(.06,1.25,.02),[0,.62,0]);
  if(kind==='staff'){M(new THREE.CylinderGeometry(.035,.035,1.7,6),[0,.35,0]);M(new THREE.SphereGeometry(.13,10,8),[0,1.22,0])}
  if(kind==='hammer'){M(new THREE.CylinderGeometry(.04,.04,1.1,6),[0,.5,0]);M(new THREE.BoxGeometry(.5,.28,.28),[0,1.05,0])}
  if(kind==='axe'){M(new THREE.CylinderGeometry(.035,.035,1,6),[0,.45,0]);M(new THREE.BoxGeometry(.38,.42,.04),[.16,.85,0])}
  if(kind==='scythe'){M(new THREE.CylinderGeometry(.03,.03,1.6,6),[0,.6,0]);M(new THREE.TorusGeometry(.45,.035,6,16,Math.PI*.8),[-.42,1.35,0],[0,0,Math.PI*.15])}
  if(kind==='bow')M(new THREE.TorusGeometry(.6,.03,6,20,Math.PI),[0,0,0],[0,0,-Math.PI/2]);
  if(kind==='gun'){M(new THREE.BoxGeometry(.16,.75,.16),[0,.3,0]);M(new THREE.BoxGeometry(.12,.25,.12),[0,.72,0])}
  if(kind==='lyre'){M(new THREE.TorusGeometry(.28,.03,6,16,Math.PI*1.4),[0,.35,0]);M(new THREE.CylinderGeometry(.01,.01,.5,4),[0,.35,0])}
  if(kind==='flask')M(new THREE.SphereGeometry(.17,10,8),[0,.12,0]);
  if(kind==='daggers')M(new THREE.BoxGeometry(.05,.55,.02),[0,.3,0]);
  return g}
 const heroes=new Map();
 function makeHero(h){const r=ROSTER[h.ch],col=hdr(r.col,3),mat=new THREE.MeshBasicMaterial({color:col.clone(),toneMapped:false}),g=new THREE.Group();scene.add(g);
  const seg={};for(const n of ['to','ne','ua1','fa1','ua2','fa2','th1','sh1','th2','sh2']){const m=new THREE.Mesh(cyl,mat);g.add(m);seg[n]=m}
  const joints=[];for(let k=0;k<8;k++){const s=new THREE.Mesh(sph,mat);g.add(s);joints.push(s)}
  const headM=new THREE.Mesh(new THREE.SphereGeometry(LEN.hr,16,12),mat);g.add(headM);
  const wmat=new THREE.MeshBasicMaterial({color:hdr(r.col,1.6).lerp(new THREE.Color(3,3,3.2),.5),toneMapped:false});
  const wpn=r.w!=='fists'&&r.w!=='shield'?weapon(r.w,wmat):null;if(wpn)g.add(wpn);
  const off=(r.w==='daggers')?weapon('daggers',wmat):null;if(off)g.add(off);
  const shield=(r.w==='shield'||r.w==='swordshield')?new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,.06,16),wmat):null;if(shield)g.add(shield);
  const glow=new THREE.PointLight(new THREE.Color(r.col),0,6);g.add(glow);
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(.55,20),new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:.45,depthWrite:false}));shadow.rotation.x=-Math.PI/2;scene.add(shadow);
  const bubble=new THREE.Mesh(new THREE.SphereGeometry(1.6,24,16),new THREE.MeshBasicMaterial({color:hdr('#ffd23f',.8),transparent:true,opacity:.2,toneMapped:false,depthWrite:false,blending:THREE.AdditiveBlending}));bubble.visible=false;scene.add(bubble);
  const rr=ringMesh('#22d3ee',1.4);rr.visible=false;
  const tag=document.createElement('div');tag.className='tag';tag.textContent=h.name;tag.style.color=r.col;document.body.appendChild(tag);
  const o={g,seg,joints,headM,wpn,off,shield,glow,shadow,bubble,rr,tag,mat,col,ang:null,x:h.x,y:h.y,t:Math.random()*9,ch:h.ch};heroes.set(h.id,o);return o}
 function dropHero(id){const o=heroes.get(id);if(!o)return;for(const m of [o.g,o.shadow,o.bubble,o.rr])scene.remove(m);o.tag.remove();heroes.delete(id)}
 function pose(h,o){const t=o.t,r=ROSTER[h.ch],P={lean:.06,u1:.55,e1:1.5,u2:.2,e2:1.2,t1:.22,k1:.2,t2:-.18,k2:.15,wp:.9,roll:0,float:0};
  const a=h.act,u=a?a.t/a.dur:0;
  if(h.down)return Object.assign(P,{lean:-1.5,u1:2.6,e1:.3,u2:2.4,e2:.2,t1:1.7,k1:.2,t2:1.5,k2:.4});
  if(h.hurtT>0)return Object.assign(P,{lean:-.45,u1:2.2,e1:.6,u2:-.6,e2:.6,t1:.6,k1:.9,t2:-.3,k2:.2});
  if(h.sup){const st=h.sup.st;if(st==='cuts'||st==='flurry'){const f=(h.sup.t*12)%1;return Object.assign(P,{lean:.5,u1:f<.5?2.7-f*5:0.4,e1:.2,u2:f>=.5?2.7-(f-.5)*5:.4,e2:.4,t1:.9,k1:.6,t2:-.7,k2:.2,wp:.2})}
   if(st==='leap')return Object.assign(P,{lean:-.2,u1:3,e1:.1,u2:3,e2:.1,t1:1,k1:1.5,t2:.4,k2:1.2,wp:0});
   return Object.assign(P,{float:1,lean:-.1,u1:2.3+Math.sin(t*20)*.2,e1:.1,u2:2.3+Math.cos(t*20)*.2,e2:.1,t1:.4,k1:.9,t2:-.1,k2:.9,wp:.2})}
  if(a){const ph=Math.sin(Math.min(1,u*2.2)*Math.PI),sw=Math.min(1,u*2.4);
   if(a.k==='atk'){const armed=r.w!=='fists'&&r.w!=='shield';
    if(!armed){if(a.v===0)Object.assign(P,{lean:.25,u1:.5+ph*1.15,e1:1.5*(1-ph),t1:.55,k1:.3,t2:-.45,k2:.1});
     else if(a.v===1)Object.assign(P,{lean:.35,u2:.4+ph*1.2,e2:1.4*(1-ph),u1:.3,e1:1.6,t1:.6,k1:.3,t2:-.5,k2:.1});
     else Object.assign(P,{lean:-.25,t1:.4+ph*1.25,k1:.8*(1-ph),t2:-.25,k2:.15,u1:1.2,e1:1,u2:-.7,e2:.4})}
    else{if(a.v===0)Object.assign(P,{lean:.25,u1:2.7-sw*2.4,e1:.15,wp:.2,t1:.6,k1:.3,t2:-.5,k2:.1});
     else if(a.v===1)Object.assign(P,{lean:.3,u1:.2+sw*2.4,e1:.15,wp:-.1,t1:.6,k1:.3,t2:-.5,k2:.1});
     else Object.assign(P,{lean:.45,u1:1.6,e1:0,wp:1.57,t1:.9,k1:.4,t2:-.8,k2:.1,roll:sw*Math.PI*2})}}
   else if(a.k==='dash')Object.assign(P,{lean:1.05,u1:1.6,e1:0,u2:-1.3,e2:.2,t1:.3,k1:1.2,t2:-1.1,k2:.2,wp:1.4});
   else if(a.k==='cast')Object.assign(P,{lean:-.15,u1:3.0,e1:.1,u2:2.8,e2:.1,t1:.3,k1:.1,t2:-.3,k2:.1,wp:0});
   else if(a.k==='shoot')Object.assign(P,{lean:.1,u1:2.1,e1:0,u2:r.w==='bow'?2.1:.4,e2:r.w==='bow'?.9:1.2,t1:.4,k1:.2,t2:-.35,k2:.1,wp:r.w==='bow'?0:1.4});
   else if(a.k==='wave')Object.assign(P,{lean:.35,u1:2.6-sw*2.3,e1:.1,wp:.3,t1:.7,k1:.4,t2:-.5,k2:.1});
   return P}
  if(!h.ground)return Object.assign(P,{lean:.1,u1:2.4,e1:.6,u2:2.0,e2:.8,t1:1.0,k1:1.7,t2:.35,k2:1.3,wp:1.2,roll:h.jumps>1?(t*14)%(Math.PI*2):0});
  if(Math.abs(h.vx)>1){const s=Math.sin(t*13);return Object.assign(P,{lean:.28,t1:.75*s,k1:.25+.9*Math.max(0,-s),t2:-.75*s,k2:.25+.9*Math.max(0,s),u1:.5-.8*s,e1:1.5,u2:.5+.8*s,e2:1.3,wp:1.2})}
  P.u1+=Math.sin(t*3)*.06;P.lean+=Math.sin(t*2.2)*.03;return P}
 function limb(m,ax,ay,bx,by,z,r=.075){_a.set(ax,ay,z);_b.set(bx,by,z);const d=_b.clone().sub(_a),L=d.length()||1e-4;m.position.copy(_a).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(UP,d.normalize());m.scale.set(r,L,r)}
 function drawHero(h,o,dt,clock,mine){o.t+=dt;
  // smooth toward the latest known position (snapshots arrive 20 times a second)
  const k=1-Math.exp(-dt*(mine?30:18));o.x+=(h.x-o.x)*k;o.y+=(h.y-o.y)*k;if(Math.abs(h.x-o.x)>3)o.x=h.x;
  const T=pose(h,o);if(!o.ang)o.ang={...T};const kk=1-Math.exp(-dt*22);for(const n in T){if(n==='roll'){o.ang.roll=T.roll;continue}o.ang[n]+=(T[n]-o.ang[n])*kk}
  const P=o.ang,f=h.face||1,z=((h.id%5)-2)*.22,S=Math.sin,C=Math.cos;
  const kn1=[S(P.t1)*LEN.th,-C(P.t1)*LEN.th],ft1=[kn1[0]+S(P.t1-P.k1)*LEN.sh,kn1[1]-C(P.t1-P.k1)*LEN.sh];
  const kn2=[S(P.t2)*LEN.th,-C(P.t2)*LEN.th],ft2=[kn2[0]+S(P.t2-P.k2)*LEN.sh,kn2[1]-C(P.t2-P.k2)*LEN.sh];
  const ch=[S(P.lean)*LEN.to,C(P.lean)*LEN.to],hd=[ch[0]+S(P.lean)*(LEN.ne+LEN.hr),ch[1]+C(P.lean)*(LEN.ne+LEN.hr)];
  const el1=[ch[0]+S(P.u1)*LEN.ua,ch[1]-C(P.u1)*LEN.ua],hn1=[el1[0]+S(P.u1+P.e1)*LEN.fa,el1[1]-C(P.u1+P.e1)*LEN.fa];
  const el2=[ch[0]+S(P.u2)*LEN.ua,ch[1]-C(P.u2)*LEN.ua],hn2=[el2[0]+S(P.u2+P.e2)*LEN.fa,el2[1]-C(P.u2+P.e2)*LEN.fa];
  let base=-Math.min(ft1[1],ft2[1]);if(h.down)base=.25;if(P.float)base+=Math.sin(o.t*3)*.15;
  const X=p=>o.x+f*p[0],Y=p=>o.y+base+p[1];
  const rp=p=>{if(!P.roll)return[X(p),Y(p)];const cx=o.x,cy=o.y+base+.4,dx=X(p)-cx,dy=Y(p)-cy,r=-f*P.roll;return[cx+dx*C(r)-dy*S(r),cy+dx*S(r)+dy*C(r)]};
  const hip=rp([0,0]),K1=rp(kn1),F1=rp(ft1),K2=rp(kn2),F2=rp(ft2),CH=rp(ch),HD=rp(hd),E1=rp(el1),H1=rp(hn1),E2=rp(el2),H2=rp(hn2),s=o.seg;
  limb(s.to,...hip,...CH,z,.09);limb(s.th1,...hip,...K1,z);limb(s.sh1,...K1,...F1,z);limb(s.th2,...hip,...K2,z);limb(s.sh2,...K2,...F2,z);
  limb(s.ua1,...CH,...E1,z);limb(s.fa1,...E1,...H1,z);limb(s.ua2,...CH,...E2,z);limb(s.fa2,...E2,...H2,z);
  const nk=rp([ch[0]+S(P.lean)*LEN.ne,ch[1]+C(P.lean)*LEN.ne]);limb(s.ne,...CH,...nk,z,.06);o.headM.position.set(HD[0],HD[1],z);
  [hip,K1,K2,CH,E1,E2,H1,H2].forEach((p,j)=>{const m=o.joints[j];m.position.set(p[0],p[1],z);m.scale.setScalar(j>5?.11:.085)});
  const aim=(w,H,ang)=>{if(!w)return;w.position.set(H[0],H[1],z);w.quaternion.setFromUnitVectors(UP,_a.set(f*S(ang),-C(ang),0).normalize())};
  aim(o.wpn,H1,P.u1+P.e1+P.wp);aim(o.off,H2,P.u2+P.e2+P.wp);
  if(o.shield){o.shield.position.set(H2[0]+f*.1,H2[1],z+.05);o.shield.rotation.set(0,0,Math.PI/2)}
  o.hand=H1;o.glow.position.set(H1[0],H1[1],z+.3);o.glow.intensity=h.act||h.sup?8:0;
  const bf=h.bf||{},stealth=bf.stealth>0||bf.blink>0;
  const fl=h.hurtT>0?(Math.floor(clock*30)%2?2:1):1;o.mat.color.copy(o.col).multiplyScalar(h.down?.35:stealth?.25:fl*(h.inv>0&&Math.floor(clock*16)%2?.55:1));
  o.shadow.position.set(o.x,.03,z);o.shadow.scale.setScalar(Math.max(.3,1-Math.max(0,o.y)*.08));
  const shielded=bf.shield>0||bf.inv>0;o.bubble.visible=shielded;if(shielded){o.bubble.position.set(o.x,1.3+o.y,z);o.bubble.scale.setScalar(1+.04*Math.sin(clock*12));o.bubble.material.color.copy(hdr(bf.inv>0?'#e2e8f0':'#ffd23f',.8))}
  o.rr.visible=!!h.down;if(h.down){o.rr.position.x=o.x;o.rr.scale.setScalar(1+.1*Math.sin(clock*6));o.rr.material.opacity=.4+.5*(h.revive||0)/1.5}
  const tp=_v.set(o.x,o.y+3.3,z).project(camera);o.tag.style.transform=`translate(${(tp.x+1)/2*innerWidth}px,${(1-tp.y)/2*innerHeight}px) translate(-50%,-50%)`;o.tag.classList.toggle('me',!!mine)}

 /* projectiles, zones, summons: pooled meshes rebuilt from the state each frame */
 const pools={};
 const projGeo={orb:new THREE.SphereGeometry(.16,10,8),bolt:new THREE.SphereGeometry(.32,12,10),lance:new THREE.ConeGeometry(.12,.9,6),fire:new THREE.SphereGeometry(.26,12,10),arrow:new THREE.BoxGeometry(.04,.7,.04),
  bullet:new THREE.SphereGeometry(.09,6,6),note:new THREE.OctahedronGeometry(.2,0),flask:new THREE.SphereGeometry(.18,10,8),rocket:new THREE.CylinderGeometry(.09,.09,.6,8),comet:new THREE.IcosahedronGeometry(.28,0),
  star:new THREE.OctahedronGeometry(.18,0),wave:new THREE.TorusGeometry(.9,.09,6,24,Math.PI),shock:new THREE.BoxGeometry(.35,1.1,2.2),shard:new THREE.OctahedronGeometry(.55,0)};
 function pooled(kind,make){const P=pools[kind]||(pools[kind]={list:[],n:0});if(P.n<P.list.length)return P.list[P.n++];const m=make();scene.add(m);P.list.push(m);P.n++;return m}
 const shardMat=new THREE.MeshStandardMaterial({color:0x6d28d9,emissive:0x7c3aed,emissiveIntensity:3,metalness:.3,roughness:.2});
 function drawProjs(S,dt,client){
  for(const k in pools)pools[k].n=0;
  for(const p of S.p){let [k,x,y,z,col,vx,vy,vz,t,sc]=p;
   if(client){p[1]+=vx*dt;p[2]+=vy*dt;p[3]+=vz*dt;if(k==='shard'){p[8]+=dt;const fall=1.25;if(p[8]>fall-.45)p[2]=22*(1-Math.min(1,(p[8]-(fall-.45))/.45))+.5}x=p[1];y=p[2];z=p[3];t=p[8]}
   if(k==='shard'){const r=pooled('shardRing',()=>ringMesh('#ff7a1a',1.15));r.position.set(x,.04,0);r.visible=t>-.05;r.material.opacity=.4+.4*Math.sin(S.t*25);
    if(t>1.25-.45){const m=pooled('shard',()=>new THREE.Mesh(projGeo.shard,shardMat));m.position.set(x,y,0);m.rotation.y=S.t*8;m.scale.set(1,1.8,1);m.visible=true}continue}
   if(k==='wave'&&vy===0&&y<1){const m=pooled('shock',()=>new THREE.Mesh(projGeo.shock,new THREE.MeshBasicMaterial({color:new THREE.Color(1.4,.8,4),toneMapped:false,transparent:true,opacity:.85,blending:THREE.AdditiveBlending})));m.position.set(x,.55,0);m.scale.y=1+.15*Math.sin(S.t*30);m.visible=true;continue}
   const m=pooled('p_'+k+col,()=>new THREE.Mesh(projGeo[k]||projGeo.orb,new THREE.MeshBasicMaterial({color:hdr(col,k==='bolt'?4:3),toneMapped:false})));
   m.position.set(x,y,z);m.scale.setScalar(sc||1);m.visible=true;
   if(k==='wave')m.rotation.set(0,0,vx>0?-Math.PI/2:Math.PI/2);else m.quaternion.setFromUnitVectors(UP,_a.set(vx,vy,vz).normalize())}
  for(const z of S.z){const [k,x,w,t,dur,col]=z;
   if(k==='wall'){const m=pooled('wall'+col,()=>new THREE.Mesh(new THREE.BoxGeometry(1,4,2.4),new THREE.MeshBasicMaterial({color:hdr(col,1.6),transparent:true,opacity:.35,toneMapped:false,depthWrite:false,blending:THREE.AdditiveBlending})));
    m.position.set(x,2,0);m.scale.set(w*.6,1+.05*Math.sin(S.t*14),1);m.material.opacity=.35*Math.min(1,t);m.visible=true}
   else{const m=pooled('zone'+k,()=>{const q=new THREE.Mesh(new THREE.PlaneGeometry(1,3),new THREE.MeshBasicMaterial({color:hdr(col||'#86efac',1.4),transparent:true,opacity:.3,toneMapped:false,depthWrite:false,blending:THREE.AdditiveBlending}));q.rotation.x=-Math.PI/2;return q});
    m.position.set(x,.06,0);m.scale.set(w,1,1);m.material.opacity=(.2+.12*Math.sin(S.t*6))*Math.min(1,t);m.visible=true;if(Math.random()<.25)burst(x+(Math.random()-.5)*w,.2,0,col||'#86efac',1,2,.8,1,3)}}
  for(const s of S.m){const [k,x,t,own]=s;const owner=S.h.find(h=>h.id===own),col=owner?ROSTER[owner.ch].col:'#fff';
   if(k==='turret'){const m=pooled('turret',()=>{const g=new THREE.Group();g.add(new THREE.Mesh(new THREE.CylinderGeometry(.35,.45,.5,8),new THREE.MeshStandardMaterial({color:0x444455,metalness:.8})));const b=new THREE.Mesh(new THREE.BoxGeometry(.14,.7,.14),new THREE.MeshBasicMaterial({color:hdr('#fb923c'),toneMapped:false}));b.position.y=.45;b.rotation.x=-.6;g.add(b);return g});m.position.set(x,.25,.5);m.visible=true}
   if(k==='treant'){const m=pooled('treant',()=>{const g=new THREE.Group(),mt=new THREE.MeshBasicMaterial({color:hdr('#a3e635',2),toneMapped:false});const tr=new THREE.Mesh(new THREE.CylinderGeometry(.35,.6,4,8),mt);tr.position.y=2;g.add(tr);
     const cr=new THREE.Mesh(new THREE.IcosahedronGeometry(1.4,0),mt);cr.position.y=4.6;g.add(cr);for(const s of[-1,1]){const a=new THREE.Mesh(new THREE.CylinderGeometry(.15,.2,2.2,6),mt);a.position.set(s*.9,3,0);a.rotation.z=s*.8;g.add(a)}return g});
    m.position.set(x,0,-1.2);m.rotation.z=Math.sin(S.t*5)*.12;m.visible=true}
   if(k==='clone'){const m=pooled('clone',()=>{const g=new THREE.Group(),mt=new THREE.MeshBasicMaterial({color:hdr('#f43f5e',1.2),toneMapped:false,transparent:true,opacity:.6});const b=new THREE.Mesh(new THREE.CylinderGeometry(.08,.08,1.6,6),mt);b.position.y=1.2;g.add(b);const hd=new THREE.Mesh(new THREE.SphereGeometry(.24,10,8),mt);hd.position.y=2.25;g.add(hd);
     for(const s of[-1,1]){const l=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,1.1,6),mt);l.position.set(s*.2,.5,0);l.rotation.z=s*.3;g.add(l);const a=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,1,6),mt);a.position.set(s*.35,1.6,0);a.rotation.z=s*1.2;g.add(a)}return g});
    m.position.set(x+Math.sin(S.t*9+x)*.4,Math.abs(Math.sin(S.t*7+x))*.8,.6);m.rotation.y=S.t*12;m.visible=true}}
  for(const k in pools){const P=pools[k];for(let i=P.n;i<P.list.length;i++)P.list[i].visible=false}}

 /* fx events */
 const V=(x,y,z)=>new THREE.Vector3(x,y,z);
 function play(ev){const [k,...a]=ev;
  if(k==='b')burst(a[0],a[1],a[2],a[3],a[4],a[5],a[6]);
  else if(k==='z')zap(V(a[0],a[1],a[2]),V(a[3],a[4],a[5]),a[6],a[7],a[8]);
  else if(k==='bm'){const b=fxBeams[fbI++%fxBeams.length];b.setColor(a[6]);b.setAB(V(a[0],a[1],a[2]),V(a[3],a[4],a[5]),a[7]);b.userData.t=a[8]||.4;b.userData.w=a[7]}
  else if(k==='tx')floatText(a[0],a[1],a[2],a[3],a[4],a[5]);
  else if(k==='w')warn(a[0],a[1]);
  else if(k==='s'){const n=a[0],now=performance.now();if(SND[n]&&(!sndLast[n]||now-sndLast[n]>40)){sndLast[n]=now;SND[n]()}}
  else if(k==='k'){shake=Math.max(shake,(reduce?.3:1)*a[0])}
  else if(k==='f')flashT=Math.max(flashT,a[0]);
  else if(k==='r'){const m=ringMesh(a[1],1);m.position.x=a[0];pulses.push({m,t:0,dur:a[3]||.5,r:a[2]})}}

 /* frame */
 let clock=0;
 function render(S,dt,{myIds=[],client=false}={}){clock+=dt;
  // heroes
  const seen=new Set();
  for(const h of S.h){seen.add(h.id);let o=heroes.get(h.id);if(o&&o.ch!==h.ch){dropHero(h.id);o=null}o=o||makeHero(h);drawHero(h,o,dt,clock,myIds.includes(h.id))}
  for(const id of [...heroes.keys()])if(!seen.has(id))dropHero(id);
  // boss
  const b=S.b;if(client&&S.ph==='play')b.st+=dt;
  const br=Math.sin(clock*1.3);
  bossRoot.position.z=b.z??BOSS_Z;boss.pivot.position.y=(b.rise??REST)+br*.25;for(const q of mists){q.t.offset.x+=q.sp*dt*6;q.t.offset.y+=q.sp*dt*2}(scene.userData.spinners||[]).forEach(c=>c.rotation.y+=dt*1.5);boss.pivot.rotation.set((b.lean||0)+(b.flash>0?.02:0),b.yaw||0,Math.sin(clock*.7)*.02);boss.pivot.scale.set(1,1+br*.006,1);
  const frozen=(b.fz&&(b.fz.freeze>0||b.fz.tstop>0));
  const glow=(b.phase>2?2.6:b.phase>1?2:1.4)+Math.sin(clock*3)*.4+(b.state==='nova'?Math.min(3,b.st*1.5):0);
  if(b.id)setBoss(b.id);boss.pivot.visible=S.ph!=='select'&&curId===b.id;
  for(const m of boss.mats){m.emissiveIntensity=b.flash>0?6:frozen?.6:glow*curGlow;m.color.setScalar(b.flash>0?2:frozen?1.6:1)}
  if(b.col&&b.col!==beamCol){beamCol=b.col;sweepBeam.setColor(b.col);teleLine.setColor(b.col);novaBeam.setColor(b.col)}
  aura.intensity=(b.phase>2?260:b.phase>1?140:60)*(1+.2*br);
  const H=headW();eyeGlow.position.copy(H).add(_v.set(0,0,2));eyeGlow.material.opacity=Math.min(1,b.eye||0);eyeGlow.scale.setScalar(b.state==='nova'?1+Math.min(2.6,b.st*1.4):1);
  frostShell.position.set(0,H.y-5,(b.z??BOSS_Z)+3);frostShell.material.opacity=frozen?.18+.05*Math.sin(clock*4):0;frostShell.material.color.setRGB(b.fz&&b.fz.tstop>0?2:.8,b.fz&&b.fz.tstop>0?2:1.6,2.4);
  if(b.tele!=null){teleLine.setAB(H,_b.set(b.tele,0,0),.06,.5+.5*Math.sin(clock*40))}else teleLine.visible=false;
  if(b.beam&&b.beam[0]==='sweep')sweepBeam.setAB(H,_b.set(b.beam[1],0,0),b.beam[2]);else sweepBeam.visible=false;
  if(b.beam&&b.beam[0]==='nova')novaBeam.setAB(H,_b.set(b.beam[1],0,0),b.beam[2]+Math.sin(clock*50)*.15,.55);else novaBeam.visible=false;
  novaZone.material.opacity=b.nova||0;novaZone.position.x=(b.side||1)*(ARENA+1)/2;
  hole.visible=(b.hole||0)>0;if(hole.visible){hole.rotation.z+=dt*6;hole.scale.setScalar(Math.max(.01,b.hole));if(Math.random()<.6){const a=Math.random()*6.28;burst(Math.cos(a)*5,2.2+Math.sin(a)*3,0,'#a855f7',1,1,.4,1,0)}}
  if(b.state==='intro'&&Math.random()<.4)shake=Math.max(shake,.25);
  drawProjs(S,dt,client);
  updParts(dt);bolts.forEach(x=>{if(x.visible){x.userData.t-=dt;if(x.userData.t<=0)x.visible=false}});
  fxBeams.forEach(x=>{if(x.visible){x.userData.t-=dt;if(x.userData.t<=0)x.visible=false}});
  for(let i=pulses.length-1;i>=0;i--){const p=pulses[i];p.t+=dt;const u=p.t/p.dur;p.m.scale.setScalar(.2+u*p.r);p.m.material.opacity=.8*(1-u);if(u>=1){scene.remove(p.m);pulses.splice(i,1)}}
  updText(dt);if(warnT>0){warnT-=dt;if(warnT<=0)warnEl.style.opacity=0}
  // camera follows the team a little and shakes on impacts
  let mx=0;if(S.h.length)mx=S.h.reduce((s,h)=>s+h.x,0)/S.h.length*.25;
  shake*=Math.pow(.004,dt);const sx=(Math.random()-.5)*shake,sy=(Math.random()-.5)*shake;
  camera.position.set(mx+sx,CAM.y+sy,CAM.z);camera.lookAt(mx*.6,CAM.ly,CAM.lz);heroLight.position.x=mx;
  renderer.toneMappingExposure=1.05+(flashT>0?.7:0);flashT-=dt;composer.render()}
 function titleSpin(dt){clock+=dt;setBoss('colossus');boss.pivot.visible=true;bossRoot.position.z=BOSS_Z;boss.pivot.position.y=REST+Math.sin(clock*1.3)*.25;boss.pivot.rotation.set(0,Math.sin(clock*.3)*.2,0);for(const m of boss.mats)m.emissiveIntensity=1.6+Math.sin(clock*3)*.4;
  for(const id of [...heroes.keys()])dropHero(id);for(const k in pools)pools[k].list.forEach(m=>m.visible=false);[teleLine,sweepBeam,novaBeam].forEach(x=>x.visible=false);hole.visible=false;novaZone.material.opacity=0;frostShell.material.opacity=0;eyeGlow.material.opacity=0;
  camera.position.set(0,CAM.y,CAM.z);camera.lookAt(0,CAM.ly,CAM.lz);updParts(dt);composer.render()}
 return {render,play,titleSpin,loaded,loadBoss,audio,AC,warn,setSidePad:v=>{sidePad=v;resize()}}}
