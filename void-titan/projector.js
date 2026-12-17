// BossRipperPro - the projector disc (UC-SBF21): the arena opening.
// Own code, written for this game from the idea only ("a flying disc projects the battleground grid onto the walkway").
// view.js builds it once (createProjector) and calls frame() every fight frame and event() for every fx event; nothing here
// touches the fight: it only reads the state it is handed, so the sim never waits for it and online play stays in step.
//  - at the start of a boss intro a bronze disc with a glowing cyan circuit underside flies in from the left, spins up and lights
//    a cone; a bright laser line (a fan of light from the disc's lens to a line on the deck) sweeps across the walkway.
//  - the grid is ETCHED in behind the line: the deck material (view.js) is patched so its grid is hidden ahead of the line, white-hot
//    at the line and cooling to the stage's grid colour behind it (one shader, driven by the line's position; no mask texture).
//  - then the disc flies out the way it came. During the fight the grid glows faintly and pulses outward from big impacts and supers.
//  - phones: no cone shadow, fewer cone segments. prefers-reduced-motion: no disc, no sweep, the grid just fades in.
import * as THREE from 'three';

const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
// the timeline, in seconds of the boss intro (the sim's own intro timer, 3.2 s) and then on its own clock
const T_DESC=1.0,T_SW0=.85,T_SW1=3.1,T_RISE0=3.3,T_RISE1=4.7,FADE=1.4;
const SK=.32,ZC=-.5;   // the line is slanted: x + SK*(z-ZC) = sweep position
const CAP_W=.24;   // portal-ring-fills-third-of-screen-800: the disc's widest share of the screen width
const DISC_Z=1.6,R=2.3,RIM=2.66;   // RIM: the radius of the outermost lugs, for the screen box
const BIG=.6;          // an impact counts as big from this 'k' strength (sim.js: big hits .6, slams 1.2, the grab throw 1)

// ---- the disc's circuit art: drawn here, polar, cyan traces on brushed bronze. Two canvases: the colour and the emissive mask ----
function circuitTex(kind){
 const S=512,cv=document.createElement('canvas');cv.width=cv.height=S;const g=cv.getContext('2d'),c=S/2;
 let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
 if(kind==='color'){const gr=g.createRadialGradient(c,c,c*.2,c,c,c);gr.addColorStop(0,'#3a2412');gr.addColorStop(.6,'#2a190c');gr.addColorStop(1,'#5a3a1a');g.fillStyle=gr;g.fillRect(0,0,S,S);
  g.strokeStyle='rgba(255,200,130,.07)';g.lineWidth=1;for(let i=0;i<120;i++){g.beginPath();g.arc(c,c,20+i*2,0,Math.PI*2);g.stroke()}}
 else{g.fillStyle='#000';g.fillRect(0,0,S,S)}
 const col=kind==='color'?'#0b3a44':'#6df2ff';g.strokeStyle=col;g.fillStyle=col;g.lineCap='round';
 const polar=(r,a)=>[c+Math.cos(a)*r,c+Math.sin(a)*r];
 for(const r of [.5,.62,.74,.88,.96]){g.lineWidth=kind==='color'?5:3;g.beginPath();g.arc(c,c,r*c,0,Math.PI*2);if(r===.74)g.setLineDash([22,10,4,10]);g.stroke();g.setLineDash([])}
 for(let i=0;i<36;i++){const a=i/36*Math.PI*2+rnd()*.05;let r=.5*c;g.lineWidth=kind==='color'?4:2.5;g.beginPath();g.moveTo(...polar(r,a));
  for(let k=0;k<4;k++){r+=(.1+rnd()*.07)*c;const a2=a+(rnd()-.5)*.09;g.lineTo(...polar(r,a));g.lineTo(...polar(r,a2));if(r>.9*c)break}g.stroke();
  const [x,y]=polar(r,a);g.beginPath();g.arc(x,y,kind==='color'?6:4.5,0,Math.PI*2);g.fill()}
 for(let i=0;i<8;i++){const a=i/8*Math.PI*2;g.lineWidth=kind==='color'?11:7;g.beginPath();g.moveTo(...polar(.5*c,a));g.lineTo(...polar(.96*c,a));g.stroke()}
 const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}

// ---- the glow shaders: the cone, the fan and the line on the deck. Additive, no fog, never depth-written ----
const GLOW_V='varying vec3 vN,vV;varying float vH;varying vec2 vU;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=-mv.xyz;vH=uv.y;vU=uv;gl_Position=projectionMatrix*mv;}';
const CONE_F='uniform float uAmt,uT;uniform vec3 uCol;varying vec3 vN,vV;varying float vH;varying vec2 vU;void main(){float f=abs(dot(normalize(vN),normalize(vV)));f=pow(f,1.6);float a=pow(vH,.8)*f;'+
 'float b=.72+.28*sin(vU.x*60.+uT*2.2);gl_FragColor=vec4(uCol*a*b*uAmt,1.);}';
const FAN_F='uniform float uAmt,uT;uniform vec3 uCol;varying vec2 vU;void main(){float a=pow(vU.y,2.6);float e=smoothstep(0.,.06,vU.x)*smoothstep(1.,.94,vU.x);gl_FragColor=vec4(uCol*(a*.2+pow(vU.y,14.)*1.0)*e*uAmt,1.);}';
const LINE_F='uniform float uAmt;varying vec2 vU;void main(){float c=vU.x*2.-1.;float core=exp(-c*c*38.),halo=exp(-c*c*5.);float e=smoothstep(0.,.04,vU.y)*smoothstep(1.,.96,vU.y);gl_FragColor=vec4((vec3(1.4,3.,3.4)*core*1.8+vec3(.2,.9,1.2)*halo*.7)*e*uAmt,1.);}';
const glowMat=(frag,u)=>new THREE.ShaderMaterial({uniforms:u,vertexShader:GLOW_V,fragmentShader:frag,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,forceSinglePass:true,side:THREE.DoubleSide,fog:false});

export function createProjector(c){
 const {scene,camera,lane,deck,W,D_FRONT,D_BACK,coarse,reduce,loader,prewarm}=c;
 const mat=deck.material[2];   // the walkway's top face: view.js gives it the grid as map + emissiveMap
 const baseTex=(()=>{const cv=document.createElement('canvas');cv.width=cv.height=4;const g=cv.getContext('2d');g.fillStyle='#120b26';g.fillRect(0,0,4,4);const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;return t})();   // the deck's plain fill, no grid

 /* ---- the deck: the grid is hidden ahead of the sweep line, hot at it, cooling behind it; pulses ride outward from impacts ---- */
 const U={tBase:{value:baseTex},uS:{value:1e4},uSk:{value:SK},uZc:{value:ZC},uFade:{value:1},uCool:{value:3.4},uLine:{value:0},uGlow:{value:0},uGridCol:{value:new THREE.Color(1,1,1)},
  uP:{value:[new THREE.Vector4(0,0,0,0),new THREE.Vector4(0,0,0,0),new THREE.Vector4(0,0,0,0),new THREE.Vector4(0,0,0,0)]},uPW:{value:.9}};
 mat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
  sh.vertexShader=sh.vertexShader.replace('#include <common>','varying vec3 vPW;\n#include <common>').replace('#include <begin_vertex>','#include <begin_vertex>\n vPW=(modelMatrix*vec4(transformed,1.)).xyz;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','varying vec3 vPW;uniform sampler2D tBase;uniform float uS,uSk,uZc,uFade,uCool,uLine,uGlow,uPW;uniform vec3 uGridCol;uniform vec4 uP[4];\n#include <common>')
   .replace('#include <map_fragment>',`
    float dd=uS-(vPW.x+uSk*(vPW.z-uZc));
    float rv=smoothstep(-.02,.3,dd)*uFade;
    float heat=exp(-max(dd,0.)/uCool)*smoothstep(-.02,.15,dd);
    float band=exp(-dd*dd*60.);
    diffuseColor*=mix(texture2D(tBase,vMapUv),texture2D(map,vMapUv),rv);`)
   .replace('#include <emissivemap_fragment>',`
    vec4 eBase=texture2D(tBase,vEmissiveMapUv),eFull=texture2D(emissiveMap,vEmissiveMapUv);
    totalEmissiveRadiance*=mix(eBase.rgb,eFull.rgb,rv);
    float gl=clamp(length(eFull.rgb-eBase.rgb)*4.,0.,1.);
    vec3 hotC=mix(uGridCol*2.2,vec3(1.1,2.5,2.9)*1.7,heat);
    totalEmissiveRadiance+=gl*rv*(hotC*heat*1.6+uGridCol*uGlow*.9);
    totalEmissiveRadiance+=vec3(.35,1.1,1.4)*band*uLine;
    for(int i=0;i<4;i++){float dr=(distance(vPW.xz,uP[i].xy)-uP[i].z)/uPW;float ring=exp(-dr*dr)*uP[i].w;
     totalEmissiveRadiance+=uGridCol*(gl*11.+.6)*ring;}`);};
 mat.customProgramCacheKey=()=>'sbf-projector-deck';
 mat.needsUpdate=true;

 /* ---- the disc ---- */
 const disc=new THREE.Group(),spinOuter=new THREE.Group(),spinInner=new THREE.Group();disc.add(spinOuter);disc.add(spinInner);
 const bronze=new THREE.MeshStandardMaterial({color:0x9a6a33,metalness:.95,roughness:.34}),dark=new THREE.MeshStandardMaterial({color:0x2a1c10,metalness:.9,roughness:.45});
 const colTex=circuitTex('color'),emTex=circuitTex('mask');
 const plateMat=new THREE.MeshStandardMaterial({map:colTex,emissiveMap:emTex,emissive:0xffffff,emissiveIntensity:0,metalness:.85,roughness:.42});
 const under=new THREE.Mesh(new THREE.RingGeometry(R*.3,R*1.02,72),plateMat);under.rotation.x=Math.PI/2;under.position.y=-.1;spinOuter.add(under);
 const topP=new THREE.Mesh(new THREE.CircleGeometry(R*1.02,56),dark);topP.rotation.x=-Math.PI/2;topP.position.y=.16;spinOuter.add(topP);
 const rim=new THREE.Mesh(new THREE.TorusGeometry(R,.27,14,72),bronze);rim.rotation.x=Math.PI/2;spinOuter.add(rim);
 const hub=new THREE.Mesh(new THREE.CylinderGeometry(R*.34,R*.46,.5,40),dark);hub.position.y=.02;spinOuter.add(hub);
 const body=[topP,rim,hub];for(let i=0;i<8;i++){const a=i/8*Math.PI*2,l=new THREE.Mesh(new THREE.BoxGeometry(.34,.34,.62),bronze);l.position.set(Math.cos(a)*(R+.16),0,Math.sin(a)*(R+.16));l.rotation.y=-a+Math.PI/2;spinOuter.add(l);body.push(l)}
 // rj-tripo-8b: the disc's body is props/projector-ring.glb; the circuit underside, the lens and the light stay. Fetched with the view, long before a fight starts.
 loader.load('props/projector-ring.glb',gl=>{const m=gl.scene,b=new THREE.Box3().setFromObject(m),n=b.getSize(new THREE.Vector3()),ct=b.getCenter(new THREE.Vector3()),p=new THREE.Group();m.position.copy(ct).negate();p.add(m);p.scale.setScalar(2*RIM/Math.max(n.x,n.z));p.position.y=-.05+n.y*p.scale.x/2;m.traverse(q=>{if(q.isMesh){q.material.emissive.set(0xffffff);q.material.emissiveMap=q.material.map;q.material.emissiveIntensity=.55}});   // its underside sits just above the circuit plate, which stays in view
  spinOuter.add(p);for(const o of body)spinOuter.remove(o);prewarm(rig)},undefined,e=>console.error('prop projector-ring failed to load',e));
 const glowCol=new THREE.Color(.45,2.2,2.7);
 const lensMat=new THREE.MeshBasicMaterial({color:glowCol.clone().multiplyScalar(.1),toneMapped:false});
 const lens=new THREE.Mesh(new THREE.CircleGeometry(R*.27,40),lensMat);lens.rotation.x=Math.PI/2;lens.position.y=-.28;spinInner.add(lens);
 const innerRing=new THREE.Mesh(new THREE.TorusGeometry(R*.38,.05,8,56),new THREE.MeshBasicMaterial({color:glowCol.clone().multiplyScalar(.1),toneMapped:false}));innerRing.rotation.x=Math.PI/2;innerRing.position.y=-.2;spinInner.add(innerRing);
 const tilt=new THREE.Group();tilt.rotation.x=-.5;tilt.add(disc);const rig=new THREE.Group();rig.add(tilt);rig.position.set(0,10,DISC_Z);rig.visible=false;scene.add(rig);

 /* ---- the light: a spot (made now so no shader recompiles later), a cone, the fan to the line and the line on the deck ---- */
 const spot=new THREE.SpotLight(0x8feeff,0,0,.62,1,2);spot.castShadow=!coarse;
 if(spot.castShadow){spot.shadow.mapSize.set(512,512);spot.shadow.camera.near=3;spot.shadow.camera.far=40;spot.shadow.bias=-.0006;spot.shadow.normalBias=.03;spot.shadow.autoUpdate=false}
 scene.add(spot,spot.target);
 const gu=()=>({uAmt:{value:0},uT:{value:0},uCol:{value:new THREE.Color(.35,1.25,1.5)}});
 const coneU=gu(),cone=new THREE.Mesh(new THREE.CylinderGeometry(.4,4.6,1,coarse?24:48,1,true),glowMat(CONE_F,coneU));cone.frustumCulled=false;cone.visible=false;cone.renderOrder=2;scene.add(cone);
 const fanGeo=new THREE.BufferGeometry();fanGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(9),3));fanGeo.setAttribute('uv',new THREE.BufferAttribute(new Float32Array([.5,0,0,1,1,1]),2));
 const fanU=gu(),fan=new THREE.Mesh(fanGeo,glowMat(FAN_F,fanU));fan.frustumCulled=false;fan.visible=false;fan.renderOrder=3;scene.add(fan);
 const lineGeo=new THREE.BufferGeometry();lineGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(12),3));lineGeo.setAttribute('uv',new THREE.BufferAttribute(new Float32Array([0,0,1,0,0,1,1,1]),2));lineGeo.setIndex([0,1,2,2,1,3]);
 const lineU={uAmt:{value:0}},line=new THREE.Mesh(lineGeo,glowMat(LINE_F,lineU));line.frustumCulled=false;line.visible=false;line.renderOrder=4;scene.add(line);
 const lens3=new THREE.Vector3(),zB=D_BACK-.3,zF=D_FRONT+.3,xAt=(s,z)=>s-SK*(z-ZC);

 /* ---- state ---- */
 let run=false,t=0,lastT=0,wasIntro=false,clock=0,glow=0,pw=0,bigK=0,bigX=null,bigZ=null,held=null;
 const pulses=[],spinA={o:0,i:0},stageCol=new THREE.Color();
 const doneLook=()=>{U.uS.value=1e4;U.uFade.value=1;U.uLine.value=0;rig.visible=false;cone.visible=fan.visible=line.visible=false;spot.intensity=0;run=false};
 function start(){run=true;size=0;t=0;lastT=0;U.uFade.value=reduce?0:1;U.uS.value=reduce?1e4:-W/2-6;U.uLine.value=0;rig.visible=false}
 function pulse(x,z,amp){if(pulses.length>=4)pulses.shift();pulses.push({x,z,t:0,a:amp})}
 const S0=-W/2-6,S1=W/2+6;
 function sweepPos(u){const e=u*u*(3-2*u);return S0+(S1-S0)*(.55*u+.45*e)}

 /* ---- where the disc hangs (intro-disc-vs-hud): placed by SCREEN position, so every aspect works. It sits at the left side, its top edge under
    the boss bar and the name card (lane(), pixels) and beside the boss, not over it; it flies in and out by the left edge, never through the HUD.
     intro-disc-hides-hero: it also never hangs over a hero. It takes the largest size that fits over every head, or else left of the leftmost hero. ---- */
 const vw=new THREE.Vector3(),vc=new THREE.Vector3();
  let heroes=[],size=0;   // the snapshot's heroes this frame; the disc's size now (0 = not set yet, so the first frame takes it at once)
 function hang(inK,rise,up,drift,dt){
  const outK=rise*rise,away=1-.65*up;   // intro-disc-low: leaving, it shrinks away up to the line under the boss bar (above the platforms), then drifts off left
  camera.updateMatrixWorld();rig.updateMatrixWorld(true);vc.copy(rig.position).project(camera);let halfW=0,halfH=0;   // the disc's half size on screen, from where it was last frame
  for(let i=0;i<12;i++){const a=i/12*Math.PI*2;vw.set(Math.cos(a)*RIM,0,Math.sin(a)*RIM);disc.localToWorld(vw);vw.project(camera);halfW=Math.max(halfW,Math.abs(vw.x-vc.x));halfH=Math.max(halfH,Math.abs(vw.y-vc.y))}
   halfW/=rig.scale.x;halfH/=rig.scale.x;   // at full size
  const top=1-2*(lane()+30)/innerHeight;   // +30: the name's glyphs overhang its line box, and the disc bobs
  let headTop=-1,left=1;
   for(const h of heroes){vw.set(h.x,h.y+2.6,0).project(camera);headTop=Math.max(headTop,vw.y);   // 2.6: the head and the name tag over it
    vw.set(h.x-.8,h.y+1,0).project(camera);left=Math.min(left,vw.x)}
   // portal-ring-fills-third-of-screen-800: the disc is a landmark, never the biggest object - at most CAP_W of the screen width (halfW is a share of it)
   const over=(top-headTop-.08)/(2*halfH),beside=(left+1-.1)/(2*halfW),want=Math.min(clamp(Math.max(over,beside),.4,1),Math.max(.3,CAP_W/halfW));
   size=size?size+(want-size)*Math.min(1,dt*8):want;rig.scale.setScalar(size*away);halfW*=size*away;halfH*=size*away;
   const cy=Math.max(-.2,top-halfH),parkX=-1+halfW+.02+drift,offX=-1-halfW-.15;
  let cx=offX+(parkX-offX)*inK*(1-Math.max(outK,.7*up));
   if(cy-halfH<headTop+.05)cx=Math.min(cx,left-halfW-.03);   // not clear over the heads (flying out, or a hero dashed left): stay left of them
  vw.set(cx,cy,.5).unproject(camera).sub(camera.position);const k=(DISC_Z-camera.position.z)/vw.z;
  rig.position.copy(camera.position).addScaledVector(vw,k);
  return cx>offX+.05}

 // the disc and the light for time tt of the opening
 function pose(tt,dt){
  const desc=sstep(0,T_DESC,tt),rise=sstep(T_RISE0,T_RISE1,tt),u=clamp((tt-T_SW0)/(T_SW1-T_SW0));
  const s=tt<T_SW0?S0:tt>T_SW1?S1:sweepPos(u);U.uS.value=s;
  const power=sstep(.2,1.4,tt)*(1-sstep(T_SW1,T_RISE1,tt)*.7),spin=sstep(0,1.6,tt);
  const onScreen=hang(1-Math.pow(1-desc,3),rise,1-Math.pow(1-clamp((tt-T_SW1)/.7),2),.06*u,dt);rig.position.y+=Math.sin(tt*2.1)*.12*(1-rise);   // up: it starts to leave as the etch ends
  tilt.rotation.z=-clamp(rig.position.x,-W*.3,W*.3)*.012;
  spinA.o+=dt*(.5+9*spin*(1-rise*.4));spinA.i-=dt*(1.2+16*spin);spinOuter.rotation.y=spinA.o;spinInner.rotation.y=spinA.i;
  rig.visible=onScreen&&!reduce;
  plateMat.emissiveIntensity=.12+1.9*power;lensMat.color.copy(glowCol).multiplyScalar(.1+.9*power);innerRing.material.color.copy(glowCol).multiplyScalar(.1+.9*power);
  // the lens in world space, the cone straight down from it, the fan to the line, the line on the deck
  rig.updateMatrixWorld(true);lens3.set(0,-.34,0);lens.localToWorld(lens3);
  const lit=sstep(.55,1.05,tt)*(1-sstep(T_SW1+.1,T_RISE0+.5,tt)),lineOn=(tt>T_SW0-.15&&tt<T_SW1+.35)?sstep(T_SW0-.15,T_SW0+.1,tt)*(1-sstep(T_SW1,T_SW1+.35,tt)):0;
  const thin=1-.85*sstep(1.5,2.6,tt);   // intro-beam-on-hero: the light opens the fight, then thins as the boss rises so the boss and the heroes keep their colours
  coneU.uAmt.value=lit*.32*thin;coneU.uT.value=clock;cone.visible=lit>.01&&!reduce;
  if(cone.visible){const H=Math.max(.5,lens3.y);cone.scale.set(1,H,1);cone.position.set(lens3.x,lens3.y-H/2,lens3.z)}
  fanU.uAmt.value=lineOn*.8;fanU.uT.value=clock;fan.visible=lineOn>.01&&!reduce;lineU.uAmt.value=lineOn;line.visible=fan.visible;U.uLine.value=lineOn*.9;
  if(fan.visible){const p=fanGeo.attributes.position.array,xa=xAt(s,zB),xb=xAt(s,zF);
   p[0]=lens3.x;p[1]=lens3.y;p[2]=lens3.z;p[3]=xa;p[4]=.05;p[5]=zB;p[6]=xb;p[7]=.05;p[8]=zF;fanGeo.attributes.position.needsUpdate=true;
   const q=lineGeo.attributes.position.array,hw=.55,pts=[[xa-hw,zB],[xa+hw,zB],[xb-hw,zF],[xb+hw,zF]];pts.forEach((v,i)=>{q[i*3]=v[0];q[i*3+1]=.06;q[i*3+2]=v[1]});lineGeo.attributes.position.needsUpdate=true}
  spot.intensity=lit*thin*(reduce?0:420);spot.position.copy(lens3);spot.target.position.set(clamp(xAt(s,ZC),-W/2,W/2),0,ZC);spot.target.updateMatrixWorld();
  if(spot.castShadow&&spot.intensity>1)spot.shadow.needsUpdate=true}

 function frame(S,rdt){
  clock+=rdt;heroes=S.h||[];const b=S.b,isIntro=S.ph==='play'&&b&&b.state==='intro';
  if(isIntro&&!wasIntro&&!(S.ph!=='play'))start();wasIntro=isIntro;
  if(S.ph!=='play'&&run){doneLook()}   // back to a menu mid-opening: the deck is simply the finished deck
  if(run){
   if(held!=null)t=held;else if(isIntro){t=Math.max(t,b.st)}else t+=rdt;   // the sim's intro timer while it runs, then on its own clock
   if(reduce){U.uFade.value=sstep(0,FADE,t);if(t>FADE+.1)doneLook()}
   else if(t>T_RISE1+.1)doneLook();else pose(t,rdt)}
  // after the opening: the grid glows faintly in a fight; impacts ride outward from where they landed
  const wantG=S.ph==='play'&&!run?1:(S.ph==='play'&&run&&t>T_SW1?1:0);glow+=(wantG-glow)*Math.min(1,rdt*2.5);
  U.uGlow.value=glow*(reduce?.5:.55+.12*Math.sin(clock*1.7));
  const col=mat.emissive;U.uGridCol.value.copy(col).multiplyScalar(1);if(col.r+col.g+col.b<.01)U.uGridCol.value.set(.6,.9,1)   // the stage's grid colour (view.js setStage sets the deck's emissive)
  ;if(bigK>0){pulse(bigX??0,bigZ??D_BACK,bigK);bigK=0;bigX=bigZ=null}
  for(let i=0;i<4;i++){const p=pulses[i],v=U.uP.value[i];if(!p){v.set(0,0,0,0);continue}
   p.t+=rdt;const rr=reduce?0:p.t*15;v.set(p.x,p.z,rr,p.a*Math.exp(-p.t*(reduce?3.2:1.7))*(reduce?.5:1));if(p.t>1.8){pulses.splice(i,1);i--}}
  U.uPW.value=reduce?40:.9+Math.min(2.2,pulses[0]?pulses[0].t*1.4:0)}

 // fx events from the fight: a big impact pulses from where it landed (a ground burst follows its 'k' in the same batch), a super pulses from its caster
 function event(ev){const k=ev[0],a=ev[1];
  if(k==='k'&&a>=BIG){bigK=Math.min(1.6,.5+a*.55);bigX=null}
  else if(k==='b'&&bigK>0&&bigX==null&&ev[2]!=null&&ev[2]<=.6&&ev[3]===0){bigX=a;bigZ=0}
  else if(k==='ab'&&ev[2]===2){bigK=Math.max(bigK,1.5);bigX=null}}

 return {frame,event,start,hold(v){held=v;if(v!=null&&!run)start()},release(){held=null},get running(){return run},get t(){return t},mat,U,rig,spot,cone,fan,line,pulses,
  state(){return {run,t,glow,pulses:pulses.length,sweep:U.uS.value}}}}
