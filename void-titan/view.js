// Stickman Boss Fight - drawing. Reads a fight state (the host's own, or a snapshot from the host)
// and plays the fx events. Nothing here changes the fight.
import {shake as camShake} from '../camkit/camkit.js';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {SMAAPass} from 'three/addons/postprocessing/SMAAPass.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {sfx,BANK} from './sfx.js';
import {createCoins} from './coins3d.js';   // coins: the gold the sim drops, drawn and picked up
import {VOICE,voiceKey} from './voices.js';   // voices-mf
import {music} from './music.js';   // h-sound: the music bed per stage
import {createRumble} from './rumble.js';   // h-sound: gamepad rumble
import {createSoundtrack} from './soundtrack.js';   // h-sound: music intensity, jump/land efforts, rumble from the frame state
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {createFx} from './fx.js';
import {STAGE_RIM,heroRim,patchRim,STAGE_DARK,heroDark} from './herorim.js';   // dark-hero-on-dark-floor
import {heroLook} from './herolook.js';   // hero-washed-out: solid unless hiding
import {createAtmos} from './atmos.js';   // UC-SBF14: god rays, fog, light rig
import {createCinema} from './cinema.js';   // UC-SBF14: camera director, boss intros, title flight
import {DETAIL,modelUrl} from './detail.js';   // Low / High graphics, picked on the title
import {createPerf} from './perf.js';   // lag: what a slow device sheds
import {findStrikes,strikeTime,airU,AIR,upright} from './strikes.js';   // one strike per move; the jump's airborne part
import {floorTells,dodgeCue,VIEW_TELLS,ORDERS,contactWeight,HOLD,flailFor,flailWeight} from './feel.js';   // h-feel2: warnings, contact hold, flail
import {createProjector} from './projector.js';   // UC-SBF21: the projector disc etches the grid in at the fight start
import {setFinale,finaleRule} from './goremeter.js';   // UC-SBF24: the finale's gore boost
import {createGore,prepareWound,meshHeight,getBlood} from './gore.js';   // UC-SBF17/18: cartoon blood and destructible heroes
import {createSummonFalls} from './summonfall.js';   // rj-ragdoll-summons
import {createMinions} from './minions.js';   // UC-SBF31: the minions you beat up, and their ragdolls
import {createChainsaws} from './chainsaw.js';   // chainsaw upgrade (12-10): the saw on the hero, its chain, smoke and engine loops
import {createScreenBlood} from './screenblood.js';   // chainsaw upgrade (12-10): blood on the lens that runs down the screen
import {ROSTER,ARENA,BOSS_Z,BOSS_H,REST,HEAD_Y,bossDef,BOSSES,MAX_HEROES,MAX_VS,PLATS,MOB,WORLD_SPEED,JUMP_V,STRINGS,STR_DIR} from './sim.js';
import {LEDGES,buildSkinnedLedge,underLedge,ledgeFade} from './ledges.js';

import {BossBody} from './bossbody.js';
import {BossAnim} from './bossanim.js';
import {prepareBossDamage,BossDamage,setBossLeakPoints} from './bossblood.js';   // UC-SBF30: five damage levels on the boss's own surface   // UC-SBF29: the boss is never still; every attack winds up, strikes and recovers   // UC-SBF13: the boss rigs are posed (breath, head, rear, slams, grabs); lasers start at the measured eyes

const coarse=matchMedia('(pointer:coarse)').matches,reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const UP=new THREE.Vector3(0,1,0),_a=new THREE.Vector3(),_b=new THREE.Vector3(),_v=new THREE.Vector3(),_m=new THREE.Matrix4(),_q=new THREE.Quaternion(),_s=new THREE.Vector3(),_c=new THREE.Color(),_e=new THREE.Euler();
const hdr=(hex,k=3)=>new THREE.Color(hex).multiplyScalar(k);
// flat-fx-discs: a shield is a shell you can see through. Only its rim is drawn, the middle stays clear, so nothing behind it is hidden.
// A plain sphere of one see-through colour draws as a flat disc over whoever is inside. .color and .opacity work as on any material.
function rimShell(geo,color,opacity){const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{c:{value:color},op:{value:opacity}},vertexShader:'varying vec3 vN,vV;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-p.xyz;gl_Position=projectionMatrix*p;}',fragmentShader:'uniform vec3 c;uniform float op;varying vec3 vN,vV;void main(){float e=1.-abs(dot(normalize(vN),normalize(vV)));gl_FragColor=vec4(c,op*smoothstep(.35,.92,e));}'});
 m.color=color;m.opacity=opacity;const s=new THREE.Mesh(geo,m);s.onBeforeRender=()=>{m.uniforms.op.value=m.opacity;m.uniformsNeedUpdate=true};return s}

export function createView(canvas,{stage=true}={}){   // stage:false (the arcade hall): no boss and no minions are downloaded
 const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
 // three.js checks every new shader with getProgramInfoLog, which waits for the compile on the main thread (1.9-2.5 s freezes at each screen change, measured). Players skip it; the test tools load with ?shadercheck so a broken shader still fails them.
 renderer.debug.checkShaderErrors=/[?&]shadercheck/.test(location.search);
 renderer.setPixelRatio(Math.min(devicePixelRatio,DETAIL==='low'?1:coarse?1.5:2));renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x05030f);scene.fog=new THREE.Fog(0x070414,46,120);
 const camera=new THREE.PerspectiveCamera(52,1,.1,400);const CAM={y:6.2,z:17,ly:6.4,lz:-6};
 const composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));
 const bloom=new UnrealBloomPass(new THREE.Vector2(512,256),0,.55,.78);composer.addPass(bloom);composer.addPass(new OutputPass());
 // UC-SBF7 step 6: a little contrast and saturation, a soft vignette, then edge smoothing (desktop only, step 2a)
 const grade=new ShaderPass({uniforms:{tDiffuse:{value:null},uDrain:{value:0}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform sampler2D tDiffuse;uniform float uDrain;varying vec2 vUv;void main(){vec4 c=texture2D(tDiffuse,vUv);vec3 x=c.rgb;float l=dot(x,vec3(.2126,.7152,.0722));vec2 d=vUv-.5;float dr=uDrain*smoothstep(.08,.55,length(d));x=mix(vec3(l),x,1.1*(1.-dr));x*=1.-.3*dr;x=(x-.5)*1.06+.5;x*=1.-dot(d,d)*.55;gl_FragColor=vec4(clamp(x,0.,1.),c.a);}'});
 composer.addPass(grade);if(!coarse)composer.addPass(new SMAAPass(innerWidth*renderer.getPixelRatio(),innerHeight*renderer.getPixelRatio()));
 const lens=createScreenBlood({renderer,composer,coarse,reduce,getMode:getBlood});globalThis.__sbfLens=lens;   // screenblood.js: its pass sits after the grade, off while the lens is clean
 renderer.shadowMap.enabled=DETAIL!=='low';renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 {const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;scene.environmentIntensity=.35;pm.dispose();renderer.setPixelRatio(Math.min(devicePixelRatio,DETAIL==='low'?1:coarse?1.5:2))} // the PMREM pass leaves the pixel ratio at 1
 let sidePad=5.2,drain=0;const clamp01=x=>Math.max(0,Math.min(1,x));
 function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);composer.setSize(w,h);bloom.resolution.set(w/2,h/2);camera.aspect=w/h;
  const sm=clamp01((900-Math.min(h,w*.5))/480),half=(ARENA+sidePad-3.8*sm)/camera.aspect;   // readability: the shorter the screen, the closer the camera frames the walkway (heroes stay in: cinema.js eases back for them)
  camera.fov=Math.max(44-9*sm,Math.min(72,2*Math.atan(half/CAM.z)*180/Math.PI));camera.updateProjectionMatrix();for(const l of scene.userData.deckLegs||[])l.visible=camera.aspect>=.9;if(scene.userData.deckFade)scene.userData.deckFade.visible=false;if(scene.userData.deckFront)scene.userData.deckFront.visible=camera.aspect>=.9;if(scene.userData.apron)scene.userData.apron.visible=camera.aspect<.9}
 addEventListener('resize',resize);resize();
 // Automatic resolution (fights only): a machine that cannot hold ~48 fps for a 2 s window drops the pixel ratio a quarter step, down to 1;
 // it never climbs back (no see-saw). A fast machine never trips it and keeps full sharpness. globalThis.__sbfRes is for the polish tools.
 // The MEDIAN frame of the window decides, so a one-off hitch (a shader link, a model arriving) cannot trip it; only sustained slowness does.
 const res=globalThis.__sbfRes={pr:0,drops:0,sum:0,med:0},win=[];
 function adaptRes(rdt){if(rdt>.25||document.hidden)return;res.sum+=rdt;win.push(rdt);if(res.sum<2)return;win.sort((a,b)=>a-b);const med=win[win.length>>1];res.med=+(med*1000).toFixed(1);res.sum=0;win.length=0;
  const pr=renderer.getPixelRatio();res.pr=pr;if(med>1/48&&pr>1){const to=Math.max(1,pr-.25);renderer.setPixelRatio(to);composer.setPixelRatio(to);resize();res.pr=to;res.drops++}}

 /* world */
 const hemi=new THREE.HemisphereLight(0x8a7cff,0x10081f,1.1);scene.add(hemi);
 const key=new THREE.DirectionalLight(0xffffff,2.2);key.position.set(6,20,14);scene.add(key);
 key.castShadow=true;{const sc=key.shadow.camera;sc.left=-18;sc.right=18;sc.top=14;sc.bottom=-10;sc.near=2;sc.far=60;key.shadow.mapSize.set(coarse?1024:2048,coarse?1024:2048);key.shadow.bias=-.0004;key.shadow.normalBias=.03;key.shadow.radius=3}
 const rimL=new THREE.PointLight(0x7c3aed,260,70);rimL.position.set(-16,14,-24);scene.add(rimL);
 const rimR=new THREE.PointLight(0x38bdf8,220,70);rimR.position.set(16,10,-22);scene.add(rimR);
 const fill=new THREE.DirectionalLight(0xffffff,1.6);fill.position.set(0,5,20);fill.target.position.set(0,1,0);scene.add(fill,fill.target); // a soft front light so the hero models read against the deck
 const heroLight=new THREE.PointLight(0xc084fc,30,22);heroLight.position.set(0,6,6);scene.add(heroLight);
 // the stickmen fight on a floating walkway; the colossus rises out of a misty void behind it and leans over its edge
 renderer.localClippingEnabled=true;
 // R9.2 optimisation tree (polish/OPTIMIZATION_TREE.md, nodes D1 D2 D3): fewer objects for three.js to walk and draw. ?nomerge turns all three off (the A/B switch).
 const NM=/[?&]nomerge(?:=([a-z,]+))?/.exec(location.search),OFF=new Set(NM?(NM[1]||'all').split(','):[]),on=k=>!OFF.has('all')&&!OFF.has(k);   // ?nomerge = all off; ?nomerge=faces,static,freeze,root = those off
 // a box's six faces are six draw calls when its material array lists them one by one; faces that share a material are put side by side in the index so they draw as ONE group (same pixels)
 function mergeFaces(geo,mats){if(!on('faces'))return;const idx=geo.index.array,by=new Map();for(const g of geo.groups){const m=mats[g.materialIndex];if(!by.has(m))by.set(m,{mi:g.materialIndex,gs:[]});by.get(m).gs.push(g)}
  const out=new idx.constructor(idx.length);let p=0;geo.clearGroups();for(const {mi,gs} of by.values()){const s0=p;for(const g of gs){out.set(idx.subarray(g.start,g.start+g.count),p);p+=g.count}geo.addGroup(s0,p-s0,mi)}geo.setIndex(new THREE.BufferAttribute(out,1))}
 // static meshes with the same look become one mesh: children of parent (only those in `only`, if given) with equal plain material parameters are baked into one geometry. Animated ones (named in parent.userData or scene.userData.spinners) stay
 function mergeStatic(parent,only,flag,force){if(!force&&!on(flag))return 0;parent.updateMatrixWorld(true);const keep=new Set([...Object.values(parent.userData).flat(),...(scene.userData.spinners||[])]);const buckets=new Map();
  for(const m of parent.children){if(!m.isMesh||m.isInstancedMesh||m.isSkinnedMesh||Array.isArray(m.material)||m.children.length||keep.has(m)||(only&&!only.has(m)))continue;const mt=m.material;
   if((mt.type!=='MeshBasicMaterial'&&mt.type!=='MeshStandardMaterial')||mt.map||mt.emissiveMap||mt.transparent||mt.vertexColors||mt.clippingPlanes||mt.onBeforeCompile!==THREE.Material.prototype.onBeforeCompile)continue;
   const key=[mt.type,mt.color.getHex(),mt.emissive?mt.emissive.getHex():0,mt.emissiveIntensity,mt.metalness,mt.roughness,mt.side,mt.fog,mt.toneMapped,mt.depthWrite,mt.blending,m.castShadow,m.receiveShadow,m.renderOrder,m.layers.mask,trimMats.includes(mt)?mt.uuid:''].join('|');   // a stage-driven trim colour (trimMats) is never merged by value: two can be equal on one stage and differ on the next
   if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(m)}
  let gone=0;for(const list of buckets.values()){if(list.length<2)continue;
   let gs=list.map(m=>{const g=m.geometry.clone();g.applyMatrix4(m.matrix);for(const a of Object.keys(g.attributes))if(a!=='position'&&a!=='normal')g.deleteAttribute(a);return g});
   if(gs.some(g=>!g.index))gs=gs.map(g=>g.index?g.toNonIndexed():g);
   const geo=mergeGeometries(gs,false);if(!geo)throw new Error('mergeStatic: geometries do not match');
   const mm=new THREE.Mesh(geo,list[0].material);mm.castShadow=list[0].castShadow;mm.receiveShadow=list[0].receiveShadow;mm.renderOrder=list[0].renderOrder;mm.layers.mask=list[0].layers.mask;parent.add(mm);
   for(const m of list)parent.remove(m);gone+=list.length-1}return gone}
 // three.js recomputes every matrixWorld each frame because the scene root forces its subtree (matrixWorldAutoUpdate on a group does not stop that): a static object with matrixAutoUpdate off, under a root that does not force, is skipped
 function freezeStatic(root,skip){root.updateMatrixWorld(true);if(!on('freeze'))return;const keep=new Set([...Object.values(root.userData).flat(),...(scene.userData.spinners||[]),...(skip||[])]);root.traverse(o=>{if(!keep.has(o))o.matrixAutoUpdate=false})}
 const W=ARENA*2+3,D_FRONT=3.5,D_BACK=-4.5;
 const deckTex=(()=>{const cv=document.createElement('canvas');cv.width=512;cv.height=160;const g=cv.getContext('2d');g.fillStyle='#120b26';g.fillRect(0,0,512,160);
  g.strokeStyle='rgba(168,85,247,.55)';g.lineWidth=2;for(let x=0;x<=512;x+=32){g.beginPath();g.moveTo(x,0);g.lineTo(x,160);g.stroke()}for(let y=0;y<=160;y+=32){g.beginPath();g.moveTo(0,y);g.lineTo(512,y);g.stroke()}
  g.strokeStyle='rgba(56,189,248,.35)';g.lineWidth=1;for(let i=0;i<14;i++){g.beginPath();let x=Math.random()*512,y=Math.random()*160;g.moveTo(x,y);for(let k=0;k<4;k++){x+=(Math.random()-.5)*40;y+=(Math.random()-.5)*30;g.lineTo(x,y)}g.stroke()}
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t})();
 // floor-glare-wedge: the walkway gloss; a stage whose rim light is white (Heaven) sets deckRough higher so it does not lay a grey band on the floor
 const DECK_ROUGH=.45;
 const deckSide=new THREE.MeshStandardMaterial({color:0x0d0820,metalness:.7,roughness:.5});
 const deckFront=deckSide.clone();   // the face toward the camera: hidden on an upright screen, where the haze quad below replaces it (no hard black band)   // one material for the five side faces (it was five identical copies)
 const deck=new THREE.Mesh(new THREE.BoxGeometry(W,1.2,D_FRONT-D_BACK),[0,0,new THREE.MeshStandardMaterial({map:deckTex,emissiveMap:deckTex,emissive:0xffffff,emissiveIntensity:.15,metalness:.6,roughness:DECK_ROUGH}),0,deckFront,0].map(m=>m||deckSide));mergeFaces(deck.geometry,deck.material);
 deck.position.set(0,-.6,(D_FRONT+D_BACK)/2);deck.receiveShadow=true;scene.add(deck);
 // upright: below the floor's front edge the deck's dark face ended in a hard-edged flat band; a haze quad hangs from it, the deck's own dark at the edge and clear a few metres down
 {const cv=document.createElement('canvas');cv.width=4;cv.height=64;const g=cv.getContext('2d'),gr=g.createLinearGradient(0,0,0,64);gr.addColorStop(0,'rgba(8,5,22,.92)');gr.addColorStop(.25,'rgba(8,5,22,.7)');gr.addColorStop(.6,'rgba(8,5,22,.25)');gr.addColorStop(1,'rgba(8,5,22,0)');g.fillStyle=gr;g.fillRect(0,0,4,64);
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;const fade=new THREE.Mesh(new THREE.PlaneGeometry(W*1.6,4.6),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,depthTest:false,toneMapped:false,fog:false}));
  fade.position.set(0,-.1-2.3,D_FRONT+.03);fade.renderOrder=2;fade.visible=false;deckFront.visible=camera.aspect>=.9;scene.userData.deckFront=deckFront;scene.add(fade);(scene.userData.deckFade=globalThis.__sbfDeckFade=fade)}
 // upright: the floor goes on toward the camera (an apron of the same grid, darker the nearer it is), so the lower quarter of the picture is arena, not an empty dark band
 {const AD=44,t=deckTex.clone();t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(1,AD/(D_FRONT-D_BACK));t.needsUpdate=true;
  const cv=document.createElement('canvas');cv.width=4;cv.height=64;const g=cv.getContext('2d'),gr=g.createLinearGradient(0,0,0,64);gr.addColorStop(0,'rgba(8,5,22,.35)');gr.addColorStop(.5,'rgba(8,5,22,.62)');gr.addColorStop(1,'rgba(8,5,22,.9)');g.fillStyle=gr;g.fillRect(0,0,4,64);
  const apron=new THREE.Mesh(new THREE.PlaneGeometry(W,AD),new THREE.MeshStandardMaterial({map:t,emissiveMap:t,emissive:0xffffff,emissiveIntensity:.15,metalness:.6,roughness:DECK_ROUGH}));apron.rotation.x=-Math.PI/2;apron.position.set(0,-.005,D_FRONT+AD/2);apron.receiveShadow=true;apron.visible=camera.aspect<.9;
  const gt=new THREE.CanvasTexture(cv);gt.colorSpace=THREE.SRGBColorSpace;const shade=new THREE.Mesh(new THREE.PlaneGeometry(W,AD),new THREE.MeshBasicMaterial({map:gt,transparent:true,depthWrite:false,toneMapped:false,fog:false}));shade.rotation.x=-Math.PI/2;shade.position.set(0,.004,D_FRONT+AD/2);shade.renderOrder=1;apron.add(shade);shade.position.set(0,0,.01);shade.rotation.x=0;
  scene.add(apron);scene.userData.apron=apron}
 const trimMats=[],glowMat=c=>{const m=new THREE.MeshBasicMaterial({color:hdr(c,1.1),toneMapped:false});trimMats.push(m);return m};
 const trim=(z,c)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(W,.07,.07),glowMat(c));m.position.set(0,.02,z);scene.add(m)};trim(D_FRONT,'#7c3aed');trim(D_BACK+.15,'#c084fc');
 // ledge-posts-too-thin: the rail post and its glowing cap, shared by the walkway and the per-stage inner posts
 const arenaGlow=glowMat('#38bdf8');
 // inner-rail-posts-black: the rail posts take the end pylons' mid-tone stone instead of near-black metal, so no post is the darkest mark in the frame
 const railPostMat=new THREE.MeshStandardMaterial({color:0x6a5a96,metalness:.2,roughness:.65});function railPost(x,parent=scene){const post=new THREE.Mesh(new THREE.CylinderGeometry(.09,.12,1.4,8),railPostMat);post.position.set(x,.7,D_BACK);parent.add(post);const cap=new THREE.Mesh(new THREE.OctahedronGeometry(.16,0),arenaGlow);cap.position.set(x,1.5,D_BACK);parent.add(cap)}
 // the platform-fighter stages (sim.js PLATS): a slab per platform, built for every boss up front so the warm-up compiles them; the fight shows its
 // boss's set. The tops reuse the walkway's grid at the walkway's scale (a cloned texture, repeat by size) and its stage colours; a glowing front edge.
 const platGlow=glowMat('#c084fc'),platTops=[],platSlabs=[],platSets={},platFace=new THREE.MeshStandardMaterial({color:0x2a1c52,emissive:0x5b3fa8,emissiveIntensity:.55,metalness:.5,roughness:.5});
 // knight-side-tables: the Starlit Citadel's platforms are stone ledges - blue-grey blocks, a pale coping on top, a corbel under it, and on the low
 // side ones two piers standing on the walkway behind the fight line, so they read as part of the citadel and not as tables left on the set.
 const stoneTex=(base,joint)=>{const cv=document.createElement('canvas');cv.width=256;cv.height=128;const c=cv.getContext('2d');c.fillStyle=joint;c.fillRect(0,0,256,128);
  for(let r=0;r<4;r++)for(let i=-1;i<4;i++){const x=i*85+(r%2?42:0),k=((r*7+i*13+29)%9)-4;c.fillStyle=base;c.fillRect(x+2,r*32+2,81,28);c.fillStyle=k>0?`rgba(255,255,255,${k*.025})`:`rgba(0,0,20,${-k*.05})`;c.fillRect(x+2,r*32+2,81,28)}
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t};
 // a box whose texture keeps one block size on every face, whatever the box measures
 const stoneUV=b=>{const p=b.attributes.position,n=b.attributes.normal,uv=b.attributes.uv;
  for(let i=0;i<p.count;i++){const sx=Math.abs(n.getX(i))>.5,sy=Math.abs(n.getY(i))>.5;uv.setXY(i,(sx?p.getZ(i):p.getX(i))/2.1,(sy?p.getZ(i):p.getY(i))/1.05)}return b};
 const stoneBox=(w,h,d,x,y,z)=>stoneUV(new THREE.BoxGeometry(w,h,d).translate(x,y,z));
 function buildLedge(g,x0,x1,y){const w=x1-x0,cx=(x0+x1)/2,dz=2.2,T=.34,map=stoneTex('#67719c','#2b3054'),cap=stoneTex('#94a3cd','#525d88');
  const rock=new THREE.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.14,metalness:.1,roughness:.85}),coping=new THREE.MeshStandardMaterial({map:cap,emissiveMap:cap,emissive:0xffffff,emissiveIntensity:.18,metalness:.1,roughness:.75});
  for(const q of [rock,coping])q.transparent=true;
  const parts=[stoneBox(w,T,dz,cx,y-.1-T/2,0),stoneBox(w*.82,.2,dz*.7,cx,y-.1-T-.1,-.2)];
  // one round arch from the walkway to the ledge, open in the middle so the boss shows through it
  if(y<3){const top=y-.1-T-.2,l=x0+.3,r=x1-.3,half=(r-l)/2-.5,ring=.3,spring=top-ring-half,R=half+ring/2,N=11;
   for(const px of [l+.25,r-.25])parts.push(stoneBox(.5,top,.44,px,top/2,-.75),stoneBox(.66,.2,.62,px,.1,-.75),stoneBox(.62,.14,.56,px,spring,-.75));
   // the arch stones, one box each, turned to the curve
   for(let i=0;i<N;i++){const a=Math.PI*(i+.5)/N;parts.push(stoneUV(new THREE.BoxGeometry(Math.PI*R/N-.015,ring,.4).rotateZ(a-Math.PI/2).translate(cx+Math.cos(a)*R,spring+Math.sin(a)*R,-.75)))}}
  const body=new THREE.Mesh(mergeGeometries(parts,false),rock),lid=new THREE.Mesh(stoneBox(w+.18,.14,dz+.12,cx,y-.05,0),coping);
  for(const m of [body,lid]){m.castShadow=m.receiveShadow=true;g.add(m)}
  platSlabs.push({g,x0,x1,y,mats:[rock],lip:coping,trim:null,stone:true,a:1})}
 function buildPlats(list,id){const g=new THREE.Group();g.visible=false;scene.add(g);
  for(const [x0,x1,y] of list){if(id==='knight'){buildLedge(g,x0,x1,y);continue}if(LEDGES[id]){platSlabs.push({...buildSkinnedLedge(THREE,mergeGeometries,g,LEDGES[id],x0,x1,y),skin:LEDGES[id]});continue}const w=x1-x0,dz=2.2,t=deckTex.clone();t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(w/W,dz/(D_FRONT-D_BACK));
   const top=new THREE.MeshStandardMaterial({map:t,emissiveMap:t,emissive:0xffffff,emissiveIntensity:.15,metalness:.6,roughness:.45});platTops.push(top);
   const side=deck.material[0].clone(),face=platFace.clone(),T=.5;for(const q of [side,face,top])q.transparent=true;const m=new THREE.Mesh(new THREE.BoxGeometry(w,T,dz),[side,side,top,side,face,side]);mergeFaces(m.geometry,m.material);m.position.set((x0+x1)/2,y-T/2,0);m.castShadow=m.receiveShadow=true;g.add(m);
   // a bright lip along the front and both ends so the standing surface reads at a glance against a busy boss (first look: too dark and thin)
   // intro-orange-arrows: each platform owns its trim materials so the trim fades with its slab; solid trim round a see-through slab read as two double-headed arrows
   const lip=platGlow.clone(),trim=platGlow.clone();for(const q of [lip,trim])q.transparent=true;platSlabs.push({g,x0,x1,y,mats:[side,face,top],lip,trim,a:1});
   const edge=new THREE.Mesh(new THREE.BoxGeometry(w+.1,.1,.1),lip);edge.position.set((x0+x1)/2,y+.02,dz/2);g.add(edge);
   // both end lips and the under strip are one mesh (one draw per platform)
   const parts=[x0,x1].map(ex=>new THREE.BoxGeometry(.1,.1,dz).translate(ex,y+.02,0));parts.push(new THREE.BoxGeometry(w*.8,.05,.05).translate((x0+x1)/2,y-T-.03,dz/2-.15));g.add(new THREE.Mesh(mergeGeometries(parts,false),trim))}// ledge-posts-too-thin: the inner rail posts stand only where no ledge of this stage is within .9 of them
  for(const x of [-ARENA/3,ARENA/3])if(!list.some(([x0,x1])=>x>x0-.9&&x<x1+.9))railPost(x,g);freezeStatic(g);return g}
 for(const id in PLATS)platSets[id]=buildPlats(PLATS[id],id);
 // a BossRipperPro mod's own stage (snapshot pl, mods.js): built the first time it is seen, keyed by its layout, then shown like a boss's set
 let platId=null;function showPlats(id,list){if(list){id='mod:'+JSON.stringify(list);if(!platSets[id])platSets[id]=buildPlats(list)}if(id===platId)return;platId=id;for(const k in platSets)platSets[k].visible=k===id}
 // a slab turns see-through (down to .22) while a hero stands under it, so a hero is never lost behind scenery; it eases back when the hero walks out
 // knight-platform-face: a slab also turns see-through (to .35) while on screen it lies across the boss's head or chest, the part you watch for
 // tells; its front lip stays solid then, so a hero on top still stands on something. Both boxes are compared in screen space (last frame's camera).
 const fadeV=new THREE.Vector3(),screenBox=pts=>{const r=[9,9,-9,-9];for(const [x,y,z] of pts){fadeV.set(x,y,z).project(camera);r[0]=Math.min(r[0],fadeV.x);r[1]=Math.min(r[1],fadeV.y);r[2]=Math.max(r[2],fadeV.x);r[3]=Math.max(r[3],fadeV.y)}return r};
 const bossCore=S=>{if(!S.b||S.vs||!boss.pivot.visible)return null;const H=headW();return screenBox([[H.x-4.5,H.y+2,H.z],[H.x+4.5,H.y+2,H.z],[H.x-4.5,H.y-10,H.z],[H.x+4.5,H.y-10,H.z]])};
 function fadePlats(S,dt,myIds){const core=bossCore(S);for(const p of platSlabs){if(!p.g.visible)continue;const under=underLedge(p,S);
  let over=false;if(core){const b=screenBox([[p.x0,p.y,1.1],[p.x1,p.y,1.1],[p.x0,p.y-.5,1.1],[p.x1,p.y-.5,1.1],[p.x0,p.y,-1.1],[p.x1,p.y,-1.1]]);over=b[0]<core[2]&&b[2]>core[0]&&b[1]<core[3]&&b[3]>core[1]}
  const [to,cap]=ledgeFade(p,S,myIds,over),ek=Math.min(1,dt*10);p.a+=(to-p.a)*ek;p.m=(p.m??1)+(cap-(p.m??1))*ek;for(const q of p.mats){q.opacity=p.a;q.depthWrite=p.a>.95}
  const f=Math.max(0,(p.a-.22)/.78);p.lip.opacity=(over&&!under?1:.5+.5*f)*p.m;p.lip.depthWrite=p.a>.95;
  // a stone ledge keeps its own colours; only the plain platforms take the stage's trim colour
  if(p.stone)continue;p.lip.color.copy(platGlow.color);p.trim.color.copy(platGlow.color);p.trim.opacity=f;p.trim.depthWrite=p.a>.95}}
 const arena0=scene.children.length;   // one glow material for the rail top and the post caps (stage colours reach every trim after the first two alike)
 const parapet=new THREE.Mesh(new THREE.BoxGeometry(W,.45,.3),new THREE.MeshStandardMaterial({color:0x1a1036,metalness:.7,roughness:.4}));parapet.position.set(0,.22,D_BACK);scene.add(parapet);
 const ptop=new THREE.Mesh(new THREE.BoxGeometry(W,.05,.05),arenaGlow);ptop.position.set(0,.47,D_BACK);scene.add(ptop);
  // ledge-posts-too-thin: only the two end posts are shared by every stage; the two inner ones are built per stage (buildPlats) so none ends under a ledge
 for(const x of [-ARENA,ARENA])railPost(x);
 // vharaxis-end-pylon-dark: shorter, mid-tone stone instead of near-black metal, so the eye goes to the boss first.  knight-end-posts: the two end pylons stand on the back rail, never on the fight line, so they cannot cover a hero at the walkway's end
  // rj-tripo-1: the two end pylons are props/end-pylon.glb, placed by propLoad below
 for(const x of [-ARENA*.6,ARENA*.6]){const sup=new THREE.Mesh(new THREE.CylinderGeometry(.9,1.6,40,10),new THREE.MeshStandardMaterial({color:0x0f0a20,metalness:.6,roughness:.6}));sup.position.set(x,-21,-.5);sup.visible=camera.aspect>=.9;(scene.userData.deckLegs||(scene.userData.deckLegs=[])).push(sup);scene.add(sup)}   // upright: no table legs hanging into the black below the deck
 {const arena=new Set(scene.children.slice(arena0));mergeStatic(scene,arena,'arena');for(const o of scene.children.slice(arena0))if(arena.has(o)||o.isMesh)freezeStatic(o)}   // D1 + D3: the rail, posts, caps and supports are one mesh per look and never move
 scene.matrixAutoUpdate=!on('root');   // D3: the root no longer forces every object's matrix every frame; anything that moves still has matrixAutoUpdate on
 // the void: layers of moving mist hide where the colossus's body ends
 const mistTex=(()=>{const cv=document.createElement('canvas');cv.width=cv.height=256;const g=cv.getContext('2d');for(let i=0;i<40;i++){const x=Math.random()*256,y=Math.random()*256,r=30+Math.random()*70,gr=g.createRadialGradient(x,y,0,x,y,r);
   gr.addColorStop(0,`rgba(${120+Math.random()*60|0},${60+Math.random()*40|0},255,.35)`);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,256,256)}const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(3,2);return t})();
 const mists=[];for(const [y,o] of [[-1.6,.22],[-3.2,.3],[-5.2,.4],[-7.5,.5]]){const t=mistTex.clone();t.needsUpdate=true;const m=new THREE.Mesh(new THREE.PlaneGeometry(220,90),new THREE.MeshBasicMaterial({map:t,transparent:true,opacity:o,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));
  m.rotation.x=-Math.PI/2;m.position.set(0,y,-48);scene.add(m);mists.push({m,t,sp:.004+Math.random()*.006})}
 const abyss=new THREE.Mesh(new THREE.PlaneGeometry(400,300),new THREE.MeshBasicMaterial({color:0x07041a,fog:false}));abyss.rotation.x=-Math.PI/2;abyss.position.set(0,-9,-60);scene.add(abyss);
 const voidGlow=new THREE.PointLight(0x7c3aed,120,60);voidGlow.position.set(0,-4,-14);scene.add(voidGlow);
 // Nothing of a boss below y = -8.5 is drawn. A shader patch, not three.js clipping planes: the plane count is part of every program's key
 // and compile() does not set it per material, so a warmed boss shader never matched the one drawn (a 1 s freeze entering a fight, measured).
 // A patch that comes later (gore's wound) chains onto this one rather than replacing it.
 const VOID_Y=-8.5;
 function voidClip(m){m.onBeforeCompile=(sh)=>{
   sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying float vVoidY;')
    .replace('#include <project_vertex>','#include <project_vertex>\n{vec4 vw=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nvw=instanceMatrix*vw;\n#endif\nvVoidY=(modelMatrix*vw).y;}');
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vVoidY;')
    .replace('#include <clipping_planes_fragment>','if(vVoidY<'+VOID_Y.toFixed(2)+')discard;\n#include <clipping_planes_fragment>')};
  m.customProgramCacheKey=()=>'sbf-void';m.needsUpdate=true;return m}
 {const n=1800,g=new THREE.BufferGeometry(),p=new Float32Array(n*3),c=new Float32Array(n*3);
  for(let i=0;i<n;i++){const th=Math.random()*Math.PI*2,ph=Math.random()*Math.PI*.48,r=150+Math.random()*60;
   p[i*3]=Math.cos(th)*Math.sin(ph)*r;p[i*3+1]=Math.cos(ph)*r*.9-10;p[i*3+2]=-Math.abs(Math.sin(th)*Math.sin(ph)*r)-20;const b=.5+Math.random()*1.5;c[i*3]=b*.9;c[i*3+1]=b*.8;c[i*3+2]=b}
  g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('color',new THREE.BufferAttribute(c,3));
  var stars=new THREE.Points(g,new THREE.PointsMaterial({size:1.8,sizeAttenuation:false,vertexColors:true,toneMapped:false,fog:false,transparent:true}));scene.add(stars)}
 const nebula=(x,y,z,s,col)=>{const cv=document.createElement('canvas');cv.width=cv.height=128;const g=cv.getContext('2d'),gr=g.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,col);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,128,128);
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv),blending:THREE.AdditiveBlending,depthWrite:false,fog:false,transparent:true}));sp.position.set(x,y,z);sp.scale.set(s,s*.6,1);nebulae.push(sp);scene.add(sp)};const nebulae=[];

 /* stages: every boss fights in its own place (UC-SBF6 step 8); title and boss select use the void (step 8a) */
 const sky=new THREE.Mesh(new THREE.SphereGeometry(300,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{top:{value:new THREE.Color()},hor:{value:new THREE.Color()},low:{value:new THREE.Color()},back:{value:new THREE.Color()},backAmt:{value:0},backW:{value:.62},skyMap:{value:null},skyAmt:{value:0}},
  vertexShader:'varying vec3 vp;void main(){vp=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform vec3 top,hor,low,back;uniform float backAmt,backW,skyAmt;uniform sampler2D skyMap;varying vec3 vp;void main(){float y=vp.y;vec3 c=y>0.?mix(hor,top,pow(clamp(y*1.6,0.,1.),.7)):mix(hor,low,clamp(-y*4.,0.,1.));if(skyAmt>0.){vec2 q=vec2(atan(vp.x,-vp.z)*.477465+.5,clamp((y+.06)/.62,0.,1.));c=mix(c,texture2D(skyMap,q).rgb,skyAmt*(1.-smoothstep(.72,1.,q.y))*smoothstep(-.14,-.04,y));}c=mix(c,back,backAmt*(1.-smoothstep(.55,1.,length(vec2(vp.x/backW,(y-.03)/.4)))));gl_FragColor=vec4(c,1.);}'}));
 sky.renderOrder=-10;scene.add(sky);scene.background=null;
 new THREE.TextureLoader().load(new URL('./art/sky-dome.webp',import.meta.url).href,t=>{t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;const U=sky.material.uniforms;U.skyMap.value=t;U.skyAmt.value=stageId==='void'?1:0;markDirty()});   // the void's painted storm sky (art/SOURCES.txt)
 const canvasTex=(w,h,draw)=>{const cv=document.createElement('canvas');cv.width=w;cv.height=h;draw(cv.getContext('2d'),w,h);const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;return t};
 // forceSinglePass on every see-through double-sided material in this game (all glows or flat cards: one pass draws the same picture): three.js
 // otherwise draws them back-then-front, flagging the material for a rebuild twice per draw, every frame (measured 2026-12-10)
 const flat=(col,o=1)=>new THREE.MeshBasicMaterial({color:col,fog:false,transparent:o<1,opacity:o,depthWrite:o>=1});
  /* sovereign-flat-purple-squares: a crystal whose eight faces each carry a baked shade, so it reads as a gem and not a flat quad (unlit, no glow) */ /* sovereign-black-shard-at-edge: lo is the shade of the face turned from the light; the dark crystals keep it high so none reads as a black hole in the sky */ const crystal=(r,col,lo=.14)=>{const geo=new THREE.OctahedronGeometry(r,0),p=geo.attributes.position,c=new Float32Array(p.count*3),L=new THREE.Vector3(-.55,.75,.6).normalize(),n=new THREE.Vector3();for(let i=0;i<p.count;i+=3){n.set(p.getX(i)+p.getX(i+1)+p.getX(i+2),p.getY(i)+p.getY(i+1)+p.getY(i+2),p.getZ(i)+p.getZ(i+1)+p.getZ(i+2)).normalize();const k=lo+(1-lo)*Math.pow(.5+.5*n.dot(L),1.6);c.fill(k,i*3,i*3+9)}geo.setAttribute('color',new THREE.BufferAttribute(c,3));return new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:col,fog:false,vertexColors:true}))};
 const disc=(r,tex,col)=>new THREE.Mesh(new THREE.CircleGeometry(r,48),new THREE.MeshBasicMaterial({map:tex,color:col||0xffffff,fog:false,transparent:true,depthWrite:false}));
 const radial=(stops)=>canvasTex(256,256,(g,w)=>{const gr=g.createRadialGradient(128,128,0,128,128,128);stops.forEach(([u,c])=>gr.addColorStop(u,c));g.fillStyle=gr;g.fillRect(0,0,w,w)});
 const BUILD={
  sunset(){const g=new THREE.Group();const sun=disc(34,radial([[0,'#ffcf8a'],[.35,'#ffa940'],[.6,'rgba(255,110,40,.55)'],[1,'rgba(255,80,40,0)']]));sun.position.set(0,6,-200);g.add(sun);
   // br-placeholder-geometry: a ruined colosseum painted in three depths (far is paler and hazier, near is darker), arches cut through, tops broken
   const skyLayer=({z,top,base,h,arch,seed})=>{const t=canvasTex(1024,256,(c,w,H)=>{let r=seed;const rnd=()=>(r=(r*16807)%2147483647)/2147483647;
     const gr=c.createLinearGradient(0,0,0,H);gr.addColorStop(0,top);gr.addColorStop(1,base);c.fillStyle=gr;c.beginPath();c.moveTo(0,H);
     let x=0,y=H*.4;c.lineTo(0,y);while(x<w){x+=arch*(.6+rnd()*1.4);y=H*(.08+rnd()*.5);c.lineTo(x-arch*.25*rnd(),y);c.lineTo(x,y+H*.07*rnd())}c.lineTo(w,H);c.fill();
     c.globalCompositeOperation='destination-out';for(let row=0;row<3;row++)for(let ax=arch*(.3+rnd()*.3);ax<w;ax+=arch){if(rnd()<.2)continue;const aw=arch*.27,ay=H*(.5+row*.19);
      c.beginPath();c.moveTo(ax-aw,ay+H*.12);c.lineTo(ax-aw,ay);c.arc(ax,ay,aw,Math.PI,0);c.lineTo(ax+aw,ay+H*.12);c.fill()}
     c.globalCompositeOperation='source-atop';for(let k=0;k<500;k++){c.fillStyle=rnd()<.5?'rgba(255,190,140,.07)':'rgba(20,4,12,.09)';c.fillRect(rnd()*w,rnd()*H,4+rnd()*14,2+rnd()*5)}});
    const m=new THREE.Mesh(new THREE.PlaneGeometry(h*4*1.6,h),new THREE.MeshBasicMaterial({map:t,fog:false,transparent:true,depthWrite:false}));m.position.set(0,h/2-14,z);g.add(m)};
   skyLayer({z:-192,top:'#a85848',base:'#d98055',h:46,arch:44,seed:11});
   skyLayer({z:-172,top:'#6e3036',base:'#a9563f',h:36,arch:58,seed:23});
   skyLayer({z:-150,top:'#321620',base:'#6a3130',h:25,arch:80,seed:5});
    /* rj-tripo-7-stage: two ruined arches, props/arch.glb, stand in front of the painted skyline */ propLoad('arch',1,(p,m)=>{scenery(m,0x9a5a4a);for(const [x,z,h,r] of [[-78,-126,44,.35],[84,-134,50,-.35]]){const q=p.clone();q.scale.multiplyScalar(h);q.position.set(x,-12,z);q.rotation.y=r-Math.PI/2;g.add(q);q.updateMatrixWorld(true)}});
   return g},
  citadel(){const g=new THREE.Group();/* knight-moon-pulls-eye: a dimmer, smaller moon with no soft halo (nothing glows), pushed toward the edge so the boss head is the focal point */ const moon=disc(12,radial([[0,'#aebbd0'],[.9,'#8d9bb3'],[.96,'rgba(141,155,179,.5)'],[1,'rgba(141,155,179,0)']]));moon.position.set(88,74,-210);g.add(moon);
   /* rj-tripo-7-stage: the skyline is props/city-backdrop-tower.glb and props/city-backdrop-wall.glb, flat-lit and tinted night blue so it stays behind the fight */
    propLoad('city-backdrop-tower',1,(p,m)=>{scenery(m,0x3d5288);for(const [x,z,h,w] of [[-90,-150,60,9],[-60,-170,85,11],[-30,-185,50,8],[25,-180,70,10],[70,-160,95,12],[105,-140,55,9],[-120,-130,40,8]]){const q=p.clone();q.scale.multiplyScalar(h+w*1.6);q.position.set(x,-14,z);g.add(q);q.updateMatrixWorld(true)}});
    propLoad('city-backdrop-wall',1,(p,m)=>{scenery(m,0x2b3c6c);const n=new THREE.Box3().setFromObject(p).getSize(new THREE.Vector3()),turn=n.z>n.x,len=Math.max(n.x,n.z),H=22,N=Math.ceil(320/(len*H));for(let i=0;i<N;i++){const q=p.clone(),r=new THREE.Group();if(turn)q.rotation.y=Math.PI/2;r.add(q);r.scale.set(320/N/len,H,H);r.position.set(-160+(i+.5)*320/N,-15,-146);g.add(r);r.updateMatrixWorld(true)}});
    return g},
   heaven(){const g=new THREE.Group();   // rj-tripo-7-stage: the gate behind the Seraph is props/heaven-gate.glb
   propLoad('heaven-gate',118,(p,m)=>{scenery(m,0xcfc3a0);p.position.set(0,-12,-178);p.rotation.y=-Math.PI/2;g.add(p);p.updateMatrixWorld(true);p.position.x-=new THREE.Box3().setFromObject(p).getCenter(new THREE.Vector3()).x;p.updateMatrixWorld(true)});
   const glow=disc(60,radial([[0,'rgba(255,250,220,.25)'],[.5,'rgba(255,236,170,.1)'],[1,'rgba(255,236,170,0)']]));glow.position.set(0,52,-195);g.add(glow);
   for(let i=-4;i<=4;i++){const p=new THREE.Mesh(new THREE.CylinderGeometry(2.2,2.8,140,12,1,true),new THREE.MeshBasicMaterial({color:0xfff3c4,transparent:true,opacity:Math.abs(i)<2?.03:.12,fog:false,depthWrite:false,blending:THREE.AdditiveBlending,forceSinglePass:true,side:THREE.DoubleSide}));p.position.set(i*34,40,-170-Math.abs(i)*6);g.add(p)}
   const cloud=radial([[0,'rgba(196,182,224,.9)'],[.6,'rgba(186,170,216,.45)'],[1,'rgba(180,164,212,0)']]);
   for(let i=0;i<26;i++){const c=disc(14+Math.random()*16,cloud);c.position.set((Math.random()-.5)*360,-6-Math.random()*10,-90-Math.random()*110);c.scale.y=.38;g.add(c)}return g},
   throne(){const g=new THREE.Group();   // rj-tripo-1: the throne behind the last boss is props/throne.glb
    propLoad('throne',44,(p,m)=>{p.position.set(-24,-6,-85);p.rotation.y=.35;m.traverse(o=>{if(o.isMesh){o.material.fog=false;o.material.color.multiplyScalar(.62)}});g.add(p);p.updateMatrixWorld(true)});
   const shards=[];for(let i=0;i<18;i++){const s=crystal(2+Math.random()*4,i%3?0x43208f:0x7c3aed,i%3?.6:.14);s.position.set((Math.random()-.5)*260,Math.random()*70-5,-110-Math.random()*80);s.userData.r=Math.random()*2;g.add(s);shards.push(s)}
   g.userData.shards=shards;return g},
  doom(){const g=new THREE.Group();const tex=new THREE.TextureLoader().load(new URL('./art/planet-backdrop.webp',import.meta.url).href,()=>markDirty());tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=THREE.RepeatWrapping;
   const planet=new THREE.Mesh(new THREE.SphereGeometry(60,48,32),new THREE.MeshBasicMaterial({map:tex,fog:false}));planet.position.set(70,10,-230);g.add(planet);g.userData.spin=planet;
   const rim=disc(78,radial([[0,'rgba(0,0,0,0)'],[.74,'rgba(0,0,0,0)'],[.78,'rgba(255,90,30,.7)'],[1,'rgba(255,60,20,0)']]));rim.position.set(70,10,-235);g.add(rim);
   /* rj-tripo-7-stage: the drifting rock is props/rubble-chunk.glb */ propLoad('rubble-chunk',1,(p,m)=>{scenery(m,0x6e2a22);for(let i=0;i<14;i++){const q=p.clone();q.scale.multiplyScalar(4+Math.random()*9);q.position.set(-140+Math.random()*120,Math.random()*60,-120-Math.random()*60);q.rotation.set(Math.random()*6,Math.random()*6,Math.random()*6);g.add(q);q.updateMatrixWorld(true)}});return g},
   hole(){const g=new THREE.Group();const core=new THREE.Mesh(new THREE.SphereGeometry(18,32,16),flat(0x000000));core.position.set(0,45,-210);g.add(core);
   const disk=new THREE.Mesh(new THREE.RingGeometry(22,62,96),new THREE.MeshBasicMaterial({map:radial([[0,'rgba(0,0,0,0)'],[.33,'rgba(0,0,0,0)'],[.36,'#fff3c4'],[.5,'#ff9a3c'],[.75,'rgba(200,40,120,.6)'],[1,'rgba(80,20,120,0)']]),fog:false,transparent:true,forceSinglePass:true,side:THREE.DoubleSide,depthWrite:false}));
   disk.position.copy(core.position);disk.rotation.x=-1.25;g.add(disk);g.userData.spin=disk;
   const lens=disc(30,radial([[0,'rgba(0,0,0,0)'],[.58,'rgba(0,0,0,0)'],[.62,'rgba(255,220,160,.9)'],[.7,'rgba(255,160,80,.2)'],[1,'rgba(0,0,0,0)']]));lens.position.set(0,45,-205);g.add(lens);return g}};
 const STAGES={
  void:     {top:'#0a0420',hor:'#1a0b3d',low:'#05030f',fog:'#070414',hemi:['#8a7cff','#10081f'],rim:['#7c3aed','#38bdf8'],mist:'#ffffff',abyss:'#07041a',trim:null,stars:1,neb:1,deco:null},
  champion: {top:'#1e1240',hor:'#f2703a',low:'#3a1424',fog:'#3a1a2a',hemi:['#ffd3a0','#2a1020'],rim:['#ff8a3d','#ff5d8f'],mist:'#ffb27a',abyss:'#2a0f1c',trim:'#ffb347',stars:.25,neb:0,deco:'sunset',name:'Sunset Colosseum',bloomCap:.15},
  knight:   {top:'#020617',hor:'#1e3a8a',low:'#020617',fog:'#071433',hemi:['#9ec5ff','#050b1e'],rim:['#60a5fa','#e2e8f0'],mist:'#7fb2ff',abyss:'#030a1e',trim:'#93c5fd',stars:1,neb:0,deco:'citadel',name:'Starlit Citadel'},
  seraph:   {top:'#3b82f6',hor:'#fde7b0',low:'#fff4d6',fog:'#e9d9b4',hemi:['#fff4d6','#7a6a9a'],rim:['#fde68a','#ffffff'],mist:'#9d8fc0',abyss:'#6e5d8c',trim:'#fbbf24',stars:0,neb:0,deco:'heaven',name:"Heaven's Gate",bloomCap:.15,back:['#2c3a7e',.92],backW:.85,deckRough:.8},
  sovereign:{top:'#12002b',hor:'#4c1d95',low:'#0a0018',fog:'#1a0638',hemi:['#c4a7ff','#12062a'],rim:['#a855f7','#ec4899'],mist:'#3a1c70',abyss:'#0b0220',trim:'#e879f9',stars:.8,neb:.25,deco:'throne',name:'Throne of the Void',grid:.35,bloomCap:.15,back:['#0d0320',.92]}   /* sov-sky-pale: a dark sky behind the last boss */,
  vharaxis: {top:'#120202',hor:'#7f1d1d',low:'#1a0303',fog:'#2a0806',hemi:['#ff9a7a','#1a0505'],rim:['#ef4444','#f97316'],mist:'#ff6a3d',abyss:'#1a0402',trim:'#f97316',stars:.5,neb:0,deco:'doom',name:'The Dying World'},
  colossus: {top:'#000000',hor:'#170a24',low:'#000000',fog:'#05020a',hemi:['#b9a7ff','#05020a'],rim:['#f59e0b','#7c3aed'],mist:'#a78bfa',abyss:'#020104',trim:'#f59e0b',stars:1,neb:.6,deco:'hole',name:'Event Horizon'}};
 const decos={};let stageId=null;
 function setStage(id){if(id===stageId)return;const T=STAGES[id];if(!T)throw new Error('no stage for '+id);stageId=id;STAGE_RIM.value=heroRim(id);STAGE_DARK.value=heroDark(id);markDirty();
  const U=sky.material.uniforms;U.skyAmt.value=id==='void'&&U.skyMap.value?1:0;U.top.value.set(T.top);U.hor.value.set(T.hor);U.low.value.set(T.low);
  // seraph-silhouette: a stage whose boss is as pale as its sky (STAGES back) darkens the sky directly behind the boss
  U.back.value.set(T.back?T.back[0]:T.hor);U.backAmt.value=T.back?T.back[1]:0;U.backW.value=T.backW??.62;scene.fog.color.set(T.fog);   // seraph-pale-on-pale: backW is how wide the dark sky behind the boss reaches, so a wide boss's wing tips stand on it
  hemi.color.set(T.hemi[0]);hemi.groundColor.set(T.hemi[1]);rimL.color.set(T.rim[0]);rimR.color.set(T.rim[1]);voidGlow.color.set(T.rim[0]);
  for(const q of mists)q.m.material.color.set(T.mist);const gridK=T.grid??1;   /* sov-grid-loud: how strongly the walkway and platform grid shine in the stage colour */
  deck.material[2].emissive.set(T.trim||'#ffffff').multiplyScalar(gridK);deck.material[2].color.setScalar(gridK);deck.material[2].roughness=T.deckRough??DECK_ROUGH;for(const m of platTops){m.emissive.set(T.trim||'#ffffff').multiplyScalar(gridK);m.color.setScalar(gridK)}abyss.material.color.set(T.abyss);
  const trims=['#7c3aed','#c084fc','#38bdf8'];trimMats.forEach((m,i)=>m.color.copy(hdr(T.trim||trims[Math.min(i,2)],1.1)));
  stars.material.opacity=T.stars;stars.visible=T.stars>0;nebulae.forEach(n=>{n.material.opacity=T.neb;n.visible=T.neb>0});
  for(const k in decos){decos[k].visible=false;decos[k].matrixWorldAutoUpdate=false}if(T.deco){decos[T.deco]=decos[T.deco]||(()=>{const g=BUILD[T.deco]();mergeStatic(g,null,'deco');freezeStatic(g);scene.add(g);return g})();decos[T.deco].visible=true;decos[T.deco].matrixWorldAutoUpdate=true}}   // a hidden stage set is skipped by the per-frame matrix walk
 function tickStage(dt){const d=STAGES[stageId]&&decos[STAGES[stageId].deco];if(!d)return;if(d.userData.spin)d.userData.spin.rotation.z+=dt*.05;
  if(d.userData.shards)for(const s of d.userData.shards){s.rotation.x+=dt*.3;s.rotation.y+=dt*.2;s.position.y+=Math.sin(clock*.5+s.userData.r*3)*dt*.6}}
 setStage('void');
 nebula(-50,40,-120,150,'rgba(124,58,237,.55)');nebula(55,25,-110,130,'rgba(56,189,248,.35)');nebula(0,70,-140,170,'rgba(236,72,153,.25)');

 /* particles: every effect is a pack effect (UC-SBF11, fx.js) */
 const fx=createFx(scene,camera,{coarse,kernel:/[?&]fxobj/.test(location.search)?null:'js'});globalThis.__sbfFx=fx;   // flat-array particles by default; ?fxobj: the one-object-per-particle path (PERF_WASM_WEBGPU.md)
 const elOfCol=c=>{const r=ROSTER.find(r=>r.col===c);return r?r.el:null};
 const MAXP=800,pMesh=new THREE.InstancedMesh(new THREE.OctahedronGeometry(.09,0),new THREE.MeshBasicMaterial({toneMapped:false,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true}),MAXP);
 pMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);pMesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(MAXP*3),3);pMesh.frustumCulled=false;scene.add(pMesh);const parts=[];
 const burstLast={};
 // a burst: the tagged pack effect when the sim names one, else the pack spark (Vefects Impact Sparks) in the event's colour
 function burst(x,y,z,col,n,sp=8,life=.6,size=1,grav=-6,tag){const M=fx.doc&&fx.doc.map;if(!M)return;
  if(tag){const id=/\.(hit|big|cast|proj)$/.test(tag)?tag:M.tags[tag];if(!id)throw new Error('no fx for burst tag '+tag);
   const now=performance.now();if(!/\.big$/.test(tag)&&now-(burstLast[tag]||0)<80)return;burstLast[tag]=now;   // fx_map.json "throttle"
   const big=/\.big$/.test(tag),onBoss=z<-1||y>6,K=M.scale;const sc=big?(onBoss?K.bossBig:K.heroBig):onBoss?K.boss:K.hero;fx.spawn(id,x,y,z,{scale:sc});if(/\.(hit|big)$/.test(id)&&!/^(hurt|heal|block|crit|revive)/.test(id))hitSpark(x,y,z,col,n,id);for(const [also,mul] of (M.hitAlso&&M.hitAlso[id])||[])fx.spawn(also,x,y,z,{scale:sc*mul});return}
  if(n<=0)return;const onBoss=z<-1||y>6;fx.spawn('spark',x,y,z,{tint:col,scale:(onBoss?M.scale.boss:M.scale.hero)*Math.min(1.4,.6+n/30),density:Math.min(1,n/12)})}
 // our own crisp hit sparks (spark-shapes): a sharp starburst (4 / 6 / 8 points for light / medium / heavy) with a white core and speed lines between the points,
 // flat colour (no glow), drawn over everything for ~0.1 s (5 frames at 50 fps) so the hit reads as a shape; the pack bursts stay for the soft part of the hit.
 // green-star-burst: the middle is see-through and the tips fade out, and the size is a share of the screen's height (never a fixed world size), so no hit hides the fight
 const sparkGeo=[4,6,8].map(N=>{const star=[],lines=[],sa=[],la=[],P=(a,r)=>[Math.cos(a)*r,Math.sin(a)*r],tri=(o,al,...v)=>{for(const [p,a] of v){o.push(p[0],p[1],0);al.push(1,1,1,a)}};
  for(let i=0;i<2*N;i++){const a0=i/(2*N)*6.2832,a1=(i+1)/(2*N)*6.2832,r0=i%2?.3:1,r1=i%2?1:.3,o0=[P(a0,r0),r0<1?.9:.2],o1=[P(a1,r1),r1<1?.9:.2],i0=[P(a0,.2),0],i1=[P(a1,.2),0];tri(star,sa,i0,o0,o1);tri(star,sa,i0,o1,i1)}
  for(let i=0;i<N;i++){const a=(i+.5)/N*6.2832,tip=1.3+(i%3)*.2;tri(lines,la,[P(a-.05,1.05),.85],[P(a+.05,1.05),.85],[P(a,tip),0])}
  const mk=(arr,al)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(arr,3));g.setAttribute('color',new THREE.Float32BufferAttribute(al,4));return g};return {star:mk(star,sa),lines:mk(lines,la)}});
 const sparkMat=c=>new THREE.MeshBasicMaterial({color:c,vertexColors:true,side:THREE.DoubleSide,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,forceSinglePass:true});
 const sparkPool=[];for(let i=0;i<10;i++){const g=new THREE.Group(),om=sparkMat(0xffffff),cm=sparkMat(0xffffff),st=new THREE.Mesh(sparkGeo[0].star,om),ln=new THREE.Mesh(sparkGeo[0].lines,om),co=new THREE.Mesh(sparkGeo[0].star,cm);
  st.renderOrder=ln.renderOrder=40;co.renderOrder=41;co.scale.setScalar(.42);g.add(st,ln,co);g.visible=false;g.frustumCulled=false;scene.add(g);sparkPool.push({g,st,ln,co,om,cm,age:9,life:.1,r:1,rot:0})}
 const SPARK_SHARE=[.15,.2,.26],sparkSeen=[];   // the whole spark, speed lines included, at its widest: light / medium / heavy, as a share of the screen's height
 function hitSpark(x,y,z,col,n,tag){const now=performance.now();for(let i=sparkSeen.length-1;i>=0;i--){const q=sparkSeen[i];if(now-q.t>40)sparkSeen.splice(i,1);else if(Math.hypot(q.x-x,q.y-y)<1.2)return}   // the white impact burst and the element burst of one hit make one spark
  sparkSeen.push({t:now,x,y});const w=n>=22?2:n>=12?1:0,onBoss=z<-1||y>6,sp=sparkPool.find(q=>q.age>=q.life);if(!sp)return;
  sp.age=0;sp.life=.1;sp.r=Math.min(.29,SPARK_SHARE[w]*(/^ice\./.test(tag)?1.1:1)*(onBoss?1.15:1));sp.rot=Math.random()*6.28;sp.om.color.set(col||'#ffffff');sp.cm.color.set('#ffffff');
  sp.st.geometry=sparkGeo[w].star;sp.co.geometry=sparkGeo[w].star;sp.ln.geometry=sparkGeo[w].lines;sp.g.position.set(x,y,Math.max(z,-.4)+.5);sp.g.scale.setScalar(0);sp.g.visible=true}
 const sparkWorld=(share,p)=>share*2*p.distanceTo(camera.position)*Math.tan(camera.fov*Math.PI/360)/camera.zoom/(2*1.7*1.15);   // green-star-burst: world size of a spark that covers that share of the screen (1.7 = longest speed line, 1.15 = the peak of the pop)
 function updSparks(dt){for(const sp of sparkPool){if(!sp.g.visible)continue;sp.age+=dt;const u=sp.age/sp.life;if(u>=1){sp.g.visible=false;sp.age=9;continue}
  const k=u<.3?.55+.45*u/.3:u<.7?1+.15*(u-.3)/.4:1.15-.45*(u-.7)/.3;sp.g.quaternion.copy(camera.quaternion);sp.g.rotateZ(sp.rot);sp.g.scale.setScalar(sparkWorld(sp.r,sp.g.position)*k);sp.om.opacity=sp.cm.opacity=u>.7?1-(u-.7)/.3:1}}
 function updParts(dt){let k=0;for(let i=parts.length-1;i>=0;i--){const p=parts[i];p.l-=dt;if(p.l<=0){parts.splice(i,1);continue}p.vy+=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.y<.05&&p.g<0){p.y=.05;p.vy*=-.3}}
  for(const p of parts){const f=p.l/p.L;_s.setScalar(p.size*(.4+f));_q.setFromEuler(_e.set(p.l*9,p.l*7,0));_m.compose(_v.set(p.x,p.y,p.z),_q,_s);pMesh.setMatrixAt(k,_m);_c.copy(p.c).multiplyScalar(2.2*f+.2);pMesh.setColorAt(k,_c);k++}
  pMesh.count=k;pMesh.instanceMatrix.needsUpdate=true;pMesh.instanceColor.needsUpdate=true;
  // dust puffs: lit, not glowing; they swell and thin out
  k=0;for(let i=puffs.length-1;i>=0;i--){const p=puffs[i];p.l-=dt;if(p.l<=0){puffs.splice(i,1);continue}p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vx*=.94;p.vy*=.94}
  for(const p of puffs){const u=1-p.l/p.L;_s.setScalar(p.size*(.5+u*1.4));_m.compose(_v.set(p.x,p.y,p.z),_q.identity(),_s);dMesh.setMatrixAt(k,_m);_c.setScalar(.75*(1-u)+.05);dMesh.setColorAt(k,_c);k++}
  dMesh.count=k;dMesh.instanceMatrix.needsUpdate=true;if(dMesh.instanceColor)dMesh.instanceColor.needsUpdate=true}
 const MAXD=240,dMesh=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.16,1),new THREE.MeshStandardMaterial({color:0x9a93a8,roughness:1,transparent:true,opacity:.5,depthWrite:false}),MAXD);
 dMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);dMesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(MAXD*3),3);dMesh.frustumCulled=false;dMesh.count=0;scene.add(dMesh);const puffs=[];
 function puff(x,y,z,n,sp=1.6){fx.spawn('dust',x,y,z,{scale:(fx.doc?fx.doc.map.scale.hero:2)*(.5+Math.min(1,n/8)*.5),density:Math.min(1,n/6)})}   // Vefects Dust (UC-SBF11)
 /* beams and bolts: the LineRenderer bodies of Hovl's lasers (UC-SBF11; fx.js, fx/fx.json "beams") */
 function makeBeam(col,core=1,id='laser.red'){const o=fx.beam();fx.ready.then(()=>o.use(id));o.setColor(col);const g={userData:{},core,o,
  get visible(){return o.mesh.visible},set visible(v){o.mesh.visible=v},
  setAB(a,b,w,op=1){o.setAB(a,b,w,op*core)},setColor(c){o.setColor(c)},use(bid){o.use(bid);return g}};return g}
 // a zap: a pack lightning beam (Hovl Laser beam 2 electro) with the event's colour, and the element's hit at its far end
 const bolts=[...Array(10)].map(()=>{const b=makeBeam('#ffffff',1,'laser.electro');b.userData={t:0};return b});let boltI=0;
 function zap(a,b,col,w=.09,jit=.7,tag){if(tag==='boss'&&bodyRig.cur)b=bodyRig.beamPoints(_eyes)[0].clone();   // UC-SBF13: a drain flows into the beam source
  const bl=bolts[boltI++%bolts.length];bl.use(tag==='boss'?'laser.red':'laser.electro');bl.setColor(col);bl.setAB(a,b,Math.max(.07,w*1.25));bl.userData.t=.14;/* clear-view: thinner, so a super's lightning does not web over the fighters */
  const el=tag&&tag!=='boss'?tag:elOfCol(col);fx.spawn((el||'shock')+'.hit',b.x,b.y,b.z,{scale:fx.doc?fx.doc.map.scale.hero:2})}
 const fxBeams=[...Array(10)].map(()=>{const b=makeBeam('#ffffff');b.userData={t:0};return b});let fbI=0;
 function ringMesh(col,r){const m=new THREE.Mesh(new THREE.RingGeometry(r*.82,r,40),new THREE.MeshBasicMaterial({color:hdr(col,2.5),transparent:true,opacity:.8,forceSinglePass:true,side:THREE.DoubleSide,toneMapped:false,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.y=.04;scene.add(m);return m}
 const pulses=[];

 /* floating text, warnings, sound */
 const dmgPool=[];let dmgSerial=0;
 /* clear-view (RJ 12-13 "fix things covering that gameplay area"): a player's own numbers and words, what lands on their hero, and the two revive calls; the rest of the
    party's stay off the screen. who = the hero that caused it (sim.js fx), null = the boss's own doing; nobody local (a spectator) = everything */
 const TX_ALL=new Set(['BACK UP','TEAM REVIVE']),mine=who=>who==null||!mineNow.length||mineNow.includes(who);
 function shownTx(a){if(mine(a[6])||TX_ALL.has(a[0]))return true;const me=lastS&&lastS.h.find(o=>mineNow.includes(o.id));return !!me&&Math.abs(me.x-a[1])<.05&&/^[+-]/.test(a[0])}
 // lag (RJ 12-13): measuring an element makes the browser lay the page out again; the HUD barely moves, so each box is measured 5 times a second
 const rects=new Map();function rectOf(el){const now=performance.now();let c=rects.get(el);if(!c||now-c.t>200){c={t:now,r:el.getBoundingClientRect()};rects.set(el,c)}return c.r}
 function floatText(txt,x,y,z,col='#fff',size=18,cls=''){let e=dmgPool.find(d=>!d._on);if(!e){if(dmgPool.length>40)return;e=document.createElement('div');e.className='dmg';document.body.appendChild(e);dmgPool.push(e)}
  e._on=true;e._m=0;e._t=0;e._n=++dmgSerial;e._p=new THREE.Vector3(x,y,z);e._sz=size;e._w=.62*size*String(txt).length;e.textContent=txt;e.style.color=col;e.style.fontSize=size+'px';e.style.display='block';e.style.opacity=0;e._side=0;e._hid=null;e.classList.toggle('crit',cls==='crit');if(cls){e.style.animation='none';void e.offsetWidth;e.style.animation=''}return e}
 // numbers-stack: two numbers on one spot in the same moment printed over each other ("6838" was 68 and 38): each, oldest first, is lifted above any earlier one it would cover.
 // tag-numbers: a number that reaches a hero's name tag is drawn just above it, so the tag stays readable. Both are screen-space and redone every frame.
 const partyEl=document.getElementById('party'),bossbarEl=document.getElementById('bossbar');   // aaa-numbers-lane
 function critDx(e,v){/* crit-word-over-own-body: clear of the body's projected half width and of the pop's 1.35x; the other side when the screen edge would push it back onto the hero */const q=e._p.clone();q.x+=.8;q.project(camera);const d=Math.abs(q.x-v.x)/2*innerWidth+e._w*(e._t<.42?.68:.5)+4,cx=(v.x+1)/2*innerWidth,at=cx+e._side*d,m=e._w/2+4;return(at<m||at>innerWidth-m?-e._side:e._side)*d}function updText(dt){const live=[];
  for(const e of dmgPool){if(!e._on)continue;e._t+=dt;e._p.y+=dt*2.2;if(e._side){/* crit-word-over-own-body: the word rides with its hero, or a hero who runs walks under it */const o=lastS&&lastS.h.find(q=>q.id===e._hid);if(o){e._p.x=o.x;e._p.y=(o.y||0)+1.2+e._t*2.2}}const v=e._p.clone().project(camera);
   if(e._t>.9){e._on=false;e.style.display='none';continue}
   e._x=(v.x+1)/2*innerWidth+(e._side?critDx(e,v):0)/* critical-word-on-boss-chest: the word hangs beside the hero */;e._y=(1-v.y)/2*innerHeight;e._h=e._sz*(e.classList.contains('crit')?1.9:1.3);if(!e._m){e._m=1;e._w=e.offsetWidth||e._w}live.push(e)}
  live.sort((a,b)=>a._n-b._n);
  const tags=[];for(const h of heroes.values()){const T=h.tag;if(T._sx===undefined)continue;if(!T._w)T._w=T.offsetWidth;tags.push(T)}
  for(let i=0;i<live.length;i++){const e=live[i];
   for(let pass=0;pass<8;pass++){let moved=false;
    for(const T of tags){const th=T.offsetHeight||15;if(Math.abs(e._x-T._sx)<(T._w+e._w)/2&&Math.abs(e._y-T._sy)<(th+e._h)/2){e._y=T._sy-(th+e._h)/2;moved=true}}
    for(let j=0;j<i;j++){const o=live[j];if(Math.abs(e._x-o._x)<(e._w+o._w)/2&&Math.abs(e._y-o._y)<(e._h+o._h)/2){e._y=o._y-(e._h+o._h)/2;moved=true}}
    if(!moved)break}}
  const pr=rectOf(partyEl),br=rectOf(bossbarEl);   // aaa-numbers-lane: the lane is under the boss bar and right of the party cards, measured each frame
  const laneTop=Math.max(100,br.height?br.bottom+4:0);
  for(const e of live){e._y=Math.max(e._h/2+laneTop,e._y);e._x=Math.max(e._w/2+4,Math.min(innerWidth-e._w/2-4,e._x));
   if(pr.width&&e._y-e._h/2<pr.bottom&&e._y+e._h/2>pr.top&&e._x-e._w*(e._cr=e.classList.contains('crit')?.75:.5)<pr.right+4)e._x=Math.min(innerWidth-e._w/2-4,pr.right+4+e._w*e._cr);e.style.left=e._x+'px';e.style.top=e._y+'px';e.style.opacity=Math.max(0,1-e._t/.9)}}   // UC-SBF27: the closer dynamic frame lifts hits near the top edge; a number (or a stack of them) stays on screen and below the boss bar (100 px)
 const warnEl=document.getElementById('warn'),warn2El=document.getElementById('warn2');let warnT=0;
 // aaa-banner-lanes: a boss tell (sim tell(), kind 'tell') owns the main lane (#warn) and wins every tie; every other banner (team callouts,
 // hero specials, menu notes) goes to the team lane (#warn2) under it: queued so each shows at least W2MIN s, a repeat merges into xN
 const W2MIN=.8,w2Q=[];let w2T=0,w2Age=9,w2Big='',w2N=1;
 function setBanner(el,big,small){el.innerHTML=big+(small?'<small>'+small+'</small>':'')}
 // clear-view: the banners sit on the boss bar's name line, which already covers that spot, instead of across the middle of the fight; a tell's hint is shown the first two times only
 const nameEl=document.getElementById('bossname'),hintSeen=new Map();
 function onName(el){if(innerWidth/innerHeight<.75){const lane=Math.max(...['bossbar','party','coinhud'].map(i=>{const e=document.getElementById(i);return e&&e.offsetParent?e.getBoundingClientRect().bottom:0}));el.style.top=Math.round(lane+4)+'px';return}   /* upright: the tell is its own plate under the boss bar, the hero plate and the coins */const r=rectOf(nameEl);el.style.top=r.height?Math.max(2,Math.round(r.top+r.height/2-el.offsetHeight/2))+'px':''}
 function warn(big,small,kind){
  if(kind==='tell'){const n=(hintSeen.get(big)||0)+1;hintSeen.set(big,n);const order=innerHeight<500&&ORDERS[big];warnEl.style.minWidth=order?'250px':'';   /* h-feel2: a phone reads the order, every time, not a 9 px sentence; wide enough to hide the name under it */setBanner(warnEl,big,order?'<b style="color:#ffd166;font-size:14px">'+order+'</b>':n>2?'':small);warnEl.style.opacity=1;warnT=2.2;onName(warnEl);return}
  if(w2T>0&&big===w2Big){w2N++;setBanner(warn2El,big+' ×'+w2N,small);w2T=1.8;return}
  const q=w2Q.find(o=>o.big===big);if(q){q.n++;q.small=small;return}
  w2Q.push({big,small,n:1});if(w2Q.length>2)w2Q.shift()}   // a callout that waited behind two newer ones is stale: drop it
 // rj-chain-4 (RJ 12-16): a landed string's name. It was floating hero-colour text across the boss's chest; it is a callout on the name line
 // now, white with the hero's colour either side, at once (it does not wait in the callout queue). shownTx has already kept it to your own hero.
 const MOVE_NAMES=new Map(Object.entries(STRINGS).flatMap(([hero,s])=>['n','up','mid','end'].flatMap(k=>[s[k],...Object.values(STR_DIR).map(d=>s[k]+' \u00b7 '+d.n)].map(n=>[n,[hero,k]]))));   // a landed string's name -> whose it is and which ender (rj-chain-5)
 function moveCall(txt,col){const m='<i style="font-style:normal;color:'+col+'">\u25c6</i>';w2Big=txt;w2N=1;setBanner(warn2El,m+' <b style="color:#fff">'+txt+'</b> '+m,'');warn2El.style.opacity=1;w2T=1.3;w2Age=0}
 const bossClipPlane=new THREE.Plane(new THREE.Vector3(0,1,0),.2);
 let coinLaneT=0;function coinLane(dt){coinLaneT-=dt;if(coinLaneT>0)return;coinLaneT=.25;if(innerWidth/innerHeight>=.75)return;const p=document.getElementById('party'),c=document.getElementById('coinhud');if(p&&c&&!c.hidden){const r=p.getBoundingClientRect();if(r.height)c.style.top=Math.round(r.bottom+4)+'px'}}   // upright: the coins sit under however many hero cards there are
 function updWarn(dt){coinLane(dt);if(warnT>0){warnT-=dt;if(warnT<=0)warnEl.style.opacity=0}
  w2Age+=dt;if(w2T>0){w2T-=dt;if(w2T<=0){warn2El.style.opacity=0;w2Big=''}}
  if(w2Q.length&&w2Age>=W2MIN){const o=w2Q.shift();w2Big=o.big;w2N=o.n;setBanner(warn2El,o.big+(o.n>1?' ×'+o.n:''),o.small);warn2El.style.opacity=1;w2T=1.8;w2Age=0}
  if(warnT>0)onName(warnEl);
  nameEl.style.visibility=warnT>0||w2T>0?'hidden':'';   // a banner on the name line must not print over the name
  if(w2T>0){const upr=innerWidth/innerHeight<.75,b=warnT>0?(upr?rectOf(warnEl):rectOf(bossbarEl)):null;if(b&&b.height)warn2El.style.top=Math.round(b.bottom+2)+'px';else onName(warn2El)}}   // under the boss bar while a tell has the name line
 // sound: sampled effects from sfx.js (UC-SBF11); the fx 's' events name a BANK entry
 const audio={muted:false};sfx.useMuteFlag(audio);
 const coins=createCoins(THREE,scene,camera,{sfx,plats:PLATS,coarse});globalThis.__sbfCoins=coins;   // one InstancedMesh, in the scene from the start so the warm-up compiles its shader
 const AC=()=>sfx.ctx();
 const rumble=createRumble({reduce:()=>matchMedia('(prefers-reduced-motion: reduce)').matches});
 const snd=createSoundtrack({sfx,music,rumble,VOICE,ROSTER,voiceKey,BANK,pausedEl:()=>!!document.querySelector('#pausemenu:not([hidden]),#settings:not([hidden])')});
 const sndLast={};

 /* camera effects */
 let shake=0,flashT=0;
 /* boss */
 const boss={pivot:new THREE.Group(),mats:[],ready:false,headLocal:new THREE.Vector3(0,HEAD_Y,0)};
 // arena-props: in the training room the pivot holds the practice dummy instead of the boss model
 let dummy=null;function showDummy(on,b){if(!on&&!dummy)return;if(!dummy){dummy=new THREE.Group();boss.pivot.add(dummy);/* rj-tripo-3b-dummy-clone: the practice dummy is props/training-dummy.glb, its crown where the old sack head was */const head=bossDef(b.id).h*.41;propLoad('training-dummy',17.5,(p,m)=>{p.position.set(0,head+1.6-17.5,0);p.rotation.y=-Math.PI/2;m.traverse(o=>{if(o.isMesh){o.castShadow=true;o.material.emissive.set(0xffffff);o.material.emissiveMap=o.material.map;o.material.emissiveIntensity=.12}});dummy.add(p)})}
  const M=models[curId];if(M&&M.m)M.m.visible=!on;dummy.visible=on;if(on)dummy.rotation.z=Math.sin(clock*34)*(b.flash||0)*.06}
 const bossRoot=new THREE.Group();bossRoot.position.set(0,0,BOSS_Z);bossRoot.renderOrder=0;bossRoot.add(boss.pivot);scene.add(bossRoot);
 const aura=new THREE.PointLight(0xa855f7,0,40);aura.position.set(0,10,-12);scene.add(aura);
 const eyeGlow=new THREE.Mesh(new THREE.SphereGeometry(1,20,16),new THREE.MeshBasicMaterial({color:new THREE.Color(2,1,4),toneMapped:false,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false}));scene.add(eyeGlow);
 const wallShell=new THREE.Mesh(new THREE.IcosahedronGeometry(1,2),new THREE.MeshBasicMaterial({color:0x7dd3fc,wireframe:true,transparent:true,opacity:.25,depthWrite:false}));wallShell.scale.set(12,13,5);wallShell.visible=false;scene.add(wallShell);
 const frostShell=rimShell(new THREE.SphereGeometry(1,48,32),new THREE.Color(.5,.85,1),0);frostShell.scale.set(14,12,6);scene.add(frostShell);
 // one model per boss, loaded the first time it is picked; the void clips everything below y = -8.5
 const models={},loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);let curId=null,curGlow=1;
  // rj-tripo-1: a still prop from props/, scaled to height h and standing on its own base; a load failure is an error in the console
  /* rj-tripo-7-stage: far scenery is drawn unlit and without fog, its own texture times the stage tint */ const scenery=(m,tint)=>m.traverse(o=>{if(o.isMesh)o.material=new THREE.MeshBasicMaterial({map:o.material.map,color:tint,fog:false})});
  const propLoad=(name,h,done)=>!stage?0:loader.load('props/'+name+'.glb',gl=>{const m=gl.scene,box=new THREE.Box3().setFromObject(m),p=new THREE.Group();m.position.y-=box.min.y;p.add(m);p.scale.setScalar(h/(box.max.y-box.min.y));done(p,m);markDirty()},undefined,e=>console.error('prop '+name+' failed to load',e));
  // rj-tripo-2-ledges: the rock under each stage ledge is props/floating-ledge.glb, tinted by the stage's cap colour. The walking cap and
  // sim.js PLATS stay as they were; each ledge owns its material so it still goes see-through with anyone under it.
  propLoad('floating-ledge',1,(p,m)=>{const b=new THREE.Box3().setFromObject(m),n=b.getSize(new THREE.Vector3());
   for(const L of platSlabs){if(!L.skin)continue;const w=L.x1-L.x0,h=Math.min(1.02,w*.27),q=p.clone(),r=new THREE.Group();let mat=null;
    q.traverse(o=>{if(!o.isMesh)return;if(!mat){mat=o.material.clone();mat.transparent=true;mat.color.lerp(new THREE.Color(L.skin.cap[0]),.68);mat.emissive.set(L.skin.cap[0]);mat.emissiveMap=mat.map;mat.emissiveIntensity=.12}o.material=mat;o.castShadow=o.receiveShadow=true});
    q.rotation.y=Math.PI/2;r.add(q);r.scale.set((w+.3)/n.z,h/n.y,2.3/n.x);r.position.set((L.x0+L.x1)/2,L.y-.09-h,0);
    for(const o of L.g.children)if(o.material===L.mats[0])o.visible=false;L.mats=[mat];L.a=1;L.g.add(r);r.updateMatrixWorld(true)}});
  // rj-tripo-2-ledges: the back rail is props/parapet-section.glb, one instanced draw, deep enough to enclose the old box rail and its top line
  propLoad('parapet-section',1,(p,m)=>{p.updateMatrixWorld(true);let src=null;m.traverse(o=>{if(o.isMesh)src=o});
   const n=new THREE.Box3().setFromObject(p).getSize(new THREE.Vector3()),N=Math.round(W/2.6),len=W/N,im=new THREE.InstancedMesh(src.geometry,src.material.clone(),N);
   im.material.color.lerp(new THREE.Color(0x6a5a96),.45);im.receiveShadow=true;const fit=new THREE.Matrix4();
   for(let i=0;i<N;i++){fit.makeTranslation(-W/2+(i+.5)*len,0,D_BACK).multiply(new THREE.Matrix4().makeScale(len/n.z,.62/n.y,.42/n.x)).multiply(new THREE.Matrix4().makeRotationY(Math.PI/2)).multiply(src.matrixWorld);im.setMatrixAt(i,fit)}
   im.instanceMatrix.needsUpdate=true;im.computeBoundingSphere();scene.add(im);im.updateMatrixWorld(true)});
  propLoad('end-pylon',3.3,g=>{for(const x of [-ARENA-.9,ARENA+.9]){const p=g.clone();p.position.set(x,0,D_BACK);scene.add(p);p.updateMatrixWorld(true)}});
 const bodyRig=new BossBody(),bossAnim=globalThis.__sbfBossAnim=new BossAnim(),bossDmg=globalThis.__sbfBossDmg=new BossDamage(),_eyes=[];
 // UC-SBF29: how far the layer moved the boss's head this frame; a sim effect spawned in the boss's space (z < -6, behind the walkway) moves with it
 setBossLeakPoints(()=>{const c=bodyRig.cur;return c?['mouth','handL','handR'].filter(k=>c.anchors.has(k)).map(k=>bodyRig.point(k,new THREE.Vector3())):[]});   // UC-SBF30 2: it leaks from its mouth and hands too
 const bossShift=bossAnim.shift=new THREE.Vector3(),bossAt=(x,y,z)=>z<-6?V(x+bossShift.x,y+bossShift.y,z+bossShift.z):V(x,y,z);   // __sbfBossAnim: read by polish/tools/shot_bossanim.py   // UC-SBF13 (bossbody.js); a model is ready only once its anchors (bosses/anchors.json) are
 // preload-order: boss models download one at a time, and none starts while a hero model the next screen needs is downloading
 // (holdFetch); a boss the player picks jumps the queue (urgent). Five 2 MB rigs at once left the hero card empty on a slow link.
  const bossQ=[];let bossBusy=false,fetchHold=0;
 function pumpBoss(){if(bossBusy||fetchHold||!bossQ.length)return;bossBusy=true;bossQ.shift()().then(()=>{bossBusy=false;pumpBoss()})}
 function holdFetch(p){fetchHold++;const go=()=>{fetchHold--;pumpBoss()};Promise.resolve(p).then(go,go);return p}
 const bossFail={};   // review 69: a failed download is forgotten (not kept as a dead entry), and asked for again after 3 s
 function loadBoss(id,urgent=false){const M0=models[id];if(!M0&&bossFail[id]&&Date.now()-bossFail[id]<3000)return new Promise(()=>{});if(M0){if(urgent&&M0.job){const i=bossQ.indexOf(M0.job);if(i>0){bossQ.splice(i,1);bossQ.unshift(M0.job)}}return M0.p}const def=bossDef(id),H=def.h,M=models[id]={};
  M.p=new Promise((res,rej)=>{const job=()=>new Promise(done=>loader.load(modelUrl('bosses/'+id+'.glb'),gl=>{done();const m=gl.scene,box=new THREE.Box3().setFromObject(m),sz=box.getSize(new THREE.Vector3()),c=box.getCenter(new THREE.Vector3()),s=H/sz.y,mats=[];
   m.scale.setScalar(s);m.position.set(-c.x*s,-box.min.y*s-H*.47,-c.z*s);m.traverse(o=>{if(o.isMesh){o.material.emissiveIntensity=1.4;voidClip(o.material);prepareWound(o.material,40);prepareBossDamage(o);mats.push(o.material);o.frustumCulled=false}});
   bodyRig.ready.then(()=>{models[id].m=m;models[id].mats=mats;res(models[id])},e=>{if(models[id]===M)delete models[id];bossFail[id]=Date.now();rej(e)})},undefined,e=>{done();if(models[id]===M)delete models[id];bossFail[id]=Date.now();rej(e)}));M.job=job;if(urgent)bossQ.unshift(job);else bossQ.push(job);pumpBoss()});return M.p}
 function setBoss(id){if(id===curId)return;const M=models[id];if(!M||!M.m){loadBoss(id,true).catch(()=>{});return}
  if(curId&&models[curId]&&models[curId].m)boss.pivot.remove(models[curId].m);boss.pivot.add(M.m);boss.mats=M.mats;curId=id;markDirty();bodyRig.bind(id,M.m);const def=bossDef(id);curGlow=def.glow??1;boss.headLocal.set(0,def.h*.41,0);boss.ready=true}
 const loaded=stage?loadBoss('colossus').then(()=>setBoss('colossus')):Promise.resolve();
 // Shader warm-up. three.js links a material's shader the first time it is drawn and waits for it on the main thread (getProgramParameter):
 // 15 new programs at boss select -> fight cost 2 s, 7 at hero -> boss select 2.5 s (measured, d3d11). compile() gathers every mesh in a
 // tree, hidden ones too, and compileAsync() lets the driver link them in parallel without blocking, so a screen's first frame finds them ready.
 // Lights are read from what is visible, so lights keep a fixed count (select3d's spot sits at intensity 0 rather than hidden).
 var sceneDirty=true;   // var: setStage() marks the scene dirty during start-up, before this line runs
 // A fight frame waits (the canvas keeps the last one) while new shaders link in parallel, instead of freezing the page while three.js
 // links them one by one on the first draw. The sim and the UI keep running; it is marked dirty whenever new materials can appear.
 function markDirty(){sceneDirty=true}
 const gateStats=globalThis.__sbfGate={holds:0,ms:0,max:0,last:0,t0:0};   // how long objects waited off-frame for their shaders (read by the polish tools)
 // a visible material that has never been drawn (an effect, a blood drop, a severed limb made mid-fight), or one changed since its last
 // draw (gore's wound patch lands on the heroes and the boss in their first fight frame), would link on its next draw
 const props=renderer.properties,staleObjs=[];
 // __version is only stamped on a DRAW: an object compiled but never drawn (scenery the camera never frames: the champion's columns) keeps it
 // undefined, and reading that as stale recompiled every frame (2.2 ms a frame in a fight, measured 2026-12-10). No program = new; a stamp that
 // no longer matches = changed since its last draw.
 const stale=x=>{const p=props.get(x);return !p.currentProgram||p.__version!==undefined&&p.__version!==x.version};
 function seeNew(o){if(!o.material)return;const m=o.material;if(Array.isArray(m)?m.some(stale):stale(m))staleObjs.push(o)}
 function findStale(){staleObjs.length=0;scene.traverseVisible(seeNew);return staleObjs.length>0}
 // An object whose shader is still linking is left out of the frame (its first draw would wait for the link) and drawn once the driver
 // says the program is ready; everything else keeps drawing. Without KHR_parallel_shader_compile isReady() is true at once, as before.
 const linking=new Set(),_tmpHide=[];
 const ready=x=>{const p=props.get(x).currentProgram;return !!p&&p.isReady()};
 function linked(o){const m=o.material;if(Array.isArray(m)){for(const x of m)if(!ready(x))return false;return true}return ready(m)}
 // lag: perf.js watches the frame time in a fight; each step it takes sheds one layer of effects. None of them links a new shader, so shedding never stalls
 const perf=createPerf();let shedAt=0,quality=0;
 function shed(q){if(q<1)return;const now=performance.now();if(q===quality&&now-shedAt<2000)return;quality=q;shedAt=now;
  renderer.setPixelRatio(q>1?.75:1);composer.setPixelRatio(q>1?.75:1);resize();
  if(q>1)scene.traverse(o=>{if(o.isMesh&&o.castShadow)o.castShadow=false});}
 function gatedRender(){
  // D4 (OPTIMIZATION_TREE.md): with strength ~0 the bloom pass adds nothing (the fight runs it at 0 except supers, novas, holes and burns) but still draws 13 passes; after warm-up it sits out. ?nomerge=bloom keeps it on.
  bloom.enabled=!globalThis.__sbfWarm||!on('bloom')||bloom.strength>=.001;
  const whole=sceneDirty;if(whole||findStale()){sceneDirty=false;const n=renderer.info.programs.length;prewarm(whole?[]:staleObjs,whole).catch(e=>console.error('shader warm-up failed',e));
   // compile() runs at once: only if it made programs is there anything to wait for (a material changed back to a known shader draws now)
   if(renderer.info.programs.length!==n)scene.traverse(o=>{if(o.material&&!linked(o))linking.add(o)})}
  const G=gateStats;
  if(linking.size){if(!G.t0)G.t0=performance.now();
   for(const o of linking){if(!o.parent||linked(o))linking.delete(o);else if(o.visible){o.visible=false;_tmpHide.push(o)}}
   if(!linking.size){const d=performance.now()-G.t0;G.t0=0;G.holds++;G.ms+=d;G.max=Math.max(G.max,d);G.last=d}}
  // low-hp-red-stages: main.js asks for the drain each frame it wants it; consumed here, so menus and the title are never left grey
  grade.uniforms.uDrain.value=drain;drain=0;
  composer.render();
  for(const o of _tmpHide)o.visible=true;_tmpHide.length=0}
 // renderer.compileAsync() polls its materials from a timer and reads currentProgram.isReady() with no guard. A material disposed while it polls
 // (a gore chunk's own material, freed when the chunk expires - the defeat screen on a slow phone link) has no program any more, so the timer
 // threw a page error out of three.js. Same wait, but a material that lost its program is simply done: nothing is left to link.
 function compileLive(obj,cam,tgt){const mats=renderer.compile(obj,cam,tgt);
  return new Promise(res=>{const tick=()=>{for(const m of mats){const p=props.get(m).currentProgram;if(!p||p.isReady())mats.delete(m)}
   if(!mats.size)res(obj);else setTimeout(tick,10)};tick()})}
 // The scene is drawn into the composer's linear target, not the screen, and the program key carries the output colour space and tone
 // mapping, so the compile must see that target too (compiled for the screen, every warmed program was a variant nothing drew).
 // whole=false compiles only the objects given (a model that just arrived), not the whole scene again (0.5 s of key building per call, measured)
 function prewarm(objs=[],whole=true){const prev=renderer.getRenderTarget();renderer.setRenderTarget(composer.readBuffer);const jobs=[];
  try{if(whole)jobs.push(compileLive(scene,camera));
   if(whole)for(const id in models){const m=models[id].m;if(m&&!m.parent)jobs.push(compileLive(m,camera,scene))}   // the unshown bosses: only with a whole warm-up, not with each new object
   for(const o of objs)jobs.push(compileLive(o,camera,scene))}finally{renderer.setRenderTarget(prev)}
  if(atm&&whole)jobs.push(...atm.warm());
  if(whole)lens.warm();   // UC-SBF24: the screen blood's own shaders, so the first splat of the finale does not link them
  return Promise.all(jobs)}   // each call compiles what is new now; a model that arrives while an earlier one is still linking is not skipped
 // every boss model is needed by boss select anyway; load them behind the title and warm their shaders while it is idle
 if(stage)loaded.then(()=>Promise.all(BOSSES.map(b=>loadBoss(b.id)))).then(()=>new Promise(r=>(globalThis.requestIdleCallback||setTimeout)(r,{timeout:2000}))).then(()=>prewarm()).then(()=>{globalThis.__sbfWarm=performance.now()}).catch(e=>console.error('boss preload / shader warm-up failed',e));
 let beamCol=null;const sweepBeam=makeBeam('#ff2d75',1,'laser.red'),teleLine=makeBeam('#ff2d75',.2,'laser.red'),novaBeam=makeBeam('#c026d3',1,'laser.magic');
 // UC-SBF13: a second beam of each kind for the second eye, and a second eye glow (bosses with one source hide them)
 const sweep2=makeBeam('#ff2d75',1,'laser.red'),tele2=makeBeam('#ff2d75',.2,'laser.red'),nova2=makeBeam('#c026d3',1,'laser.magic'),eyeBeams2=[sweep2,tele2,nova2];
 const eyeGlow2=eyeGlow.clone();scene.add(eyeGlow2);
 const novaZone=new THREE.Mesh(new THREE.PlaneGeometry(ARENA+1,3.4),new THREE.MeshBasicMaterial({color:new THREE.Color(3,.3,.9),transparent:true,opacity:0,toneMapped:false,depthWrite:false,blending:THREE.AdditiveBlending}));novaZone.rotation.x=-Math.PI/2;novaZone.position.y=.05;scene.add(novaZone);
 const hole=new THREE.Mesh(new THREE.TorusGeometry(1.2,.18,12,48),new THREE.MeshBasicMaterial({color:new THREE.Color(2.5,.6,4),toneMapped:false}));hole.add(new THREE.Mesh(new THREE.SphereGeometry(.9,24,16),new THREE.MeshBasicMaterial({color:0})));hole.visible=false;hole.position.set(0,2.2,0);scene.add(hole);
 const headW=()=>boss.pivot.localToWorld(boss.headLocal.clone());
 // the boss's real size for the camera: its body's left and right edge and its top in the world, measured once per model (the rest pose) and moved with the pivot
 const spanCache={},_sb=new THREE.Box3(),_sp=new THREE.Vector3();
 const bossSpan=()=>{const M=curId&&models[curId];if(!M||!M.m||!boss.pivot.visible)return null;
  boss.pivot.getWorldPosition(_sp);let c=spanCache[curId];
  if(!c){boss.pivot.updateMatrixWorld(true);_sb.setFromObject(M.m);if(_sb.isEmpty())return null;c=spanCache[curId]={dx0:_sb.min.x-_sp.x,dx1:_sb.max.x-_sp.x,top:_sb.max.y-_sp.y}}
  return {x0:_sp.x+c.dx0,x1:_sp.x+c.dx1,top:_sp.y+c.top,z:_sp.z}};

 /* weapons, held by the hero models */
 /* rj-tripo-4-weapons: the scythe and the staff are props/scythe.glb and props/staff.glb, stood along +Y from the hand like the parts below:
    h = length, y = where the butt sits under the grip, ry = the turn that puts the scythe's blade in the screen plane. One load per kind. */
 const WPN_GLB={scythe:{h:1.75,y:-.25,ry:0},staff:{h:1.9,y:-.5,ry:0}},wpnSrc=new Map();
 const wpnModel=kind=>{if(!wpnSrc.has(kind))wpnSrc.set(kind,loader.loadAsync('props/'+kind+'.glb').then(gl=>{const d=WPN_GLB[kind],m=gl.scene,box=new THREE.Box3().setFromObject(m),p=new THREE.Group();m.position.y-=box.min.y;p.add(m);p.scale.setScalar(d.h/(box.max.y-box.min.y));p.position.y=d.y;p.rotation.y=d.ry;m.traverse(n=>{if(n.isMesh)n.castShadow=true});return p}));return wpnSrc.get(kind)};
 if(stage)for(const k in WPN_GLB)wpnModel(k);   // the hall's heroes ask for their weapon when they are made (line below)
 function weapon(kind,mat){const g=new THREE.Group(),M=(geo,pos,rot)=>{const m=new THREE.Mesh(geo,mat);if(pos)m.position.set(...pos);if(rot)m.rotation.set(...rot);g.add(m);return m};
  // built along +Y from the hand
  if(WPN_GLB[kind]){wpnModel(kind).then(p=>{g.add(p.clone());markDirty()});return g}
  if(kind==='blade'||kind==='swordshield')M(new THREE.BoxGeometry(.06,1.25,.02),[0,.62,0]);
  if(kind==='hammer'){M(new THREE.CylinderGeometry(.04,.04,1.1,6),[0,.5,0]);M(new THREE.BoxGeometry(.5,.28,.28),[0,1.05,0])}
  if(kind==='axe'){M(new THREE.CylinderGeometry(.035,.035,1,6),[0,.45,0]);M(new THREE.BoxGeometry(.38,.42,.04),[.16,.85,0])}
  if(kind==='bow')M(new THREE.TorusGeometry(.6,.03,6,20,Math.PI),[0,0,0],[0,0,-Math.PI/2]);
  if(kind==='gun'){M(new THREE.BoxGeometry(.16,.75,.16),[0,.3,0]);M(new THREE.BoxGeometry(.12,.25,.12),[0,.72,0])}
  if(kind==='lyre'){M(new THREE.TorusGeometry(.28,.03,6,16,Math.PI*1.4),[0,.35,0]);M(new THREE.CylinderGeometry(.01,.01,.5,4),[0,.35,0])}
  if(kind==='flask')M(new THREE.SphereGeometry(.17,10,8),[0,.12,0]);
  if(kind==='daggers')M(new THREE.BoxGeometry(.05,.55,.02),[0,.3,0]);
  return g}
 /* heroes (UC-SBF6 step 3, UC-SBF7 steps 2-5): rigged character models (Quaternius, CC0) for most heroes,
    procedural stickmen for Doodle and Sketch; both share springs for follow-through and a Verlet ragdoll for falling down */
 const heroes=new Map();globalThis.__sbfHeroes=heroes;const heroSrc={},HERO_H=2.9,ARMED=new Set(['blade','daggers','hammer','axe','scythe','swordshield']);
 const gore=createGore({scene,camera,heroes,boss,ROSTER,coarse,reduce,headW,puff,onSever:(id,x,y)=>{const me=mineNow.find(m=>m===id),near=!me&&lastS&&lastS.h.some(h=>mineNow.includes(h.id)&&Math.abs(h.x-x)<3);if(me||near)lensAt(x,y,-.3,me?1.3:.8,me?.35:.2,me?3:2)}});globalThis.__sbfGore=gore;
 const saws=createChainsaws({scene,heroes,ROSTER,coarse,puff,loader,markDirty});globalThis.__sbfSaws=saws;   // gore.js: blood spray, splats, wounds, severed limbs
 // the pack stores one placeholder skin (#1f1f1f) for every character; each hero gets its own tone (the goblin keeps its green)
 const SKIN={Storm:'#c68642',Blade:'#e0ac69',Frost:'#ffdbac',Ember:'#8d5524',Aegis:'#f1c27d',Lumen:'#5c3a1e',Volt:'#e0ac69',Titan:'#a0663a',Shade:'#f5d0b5',Hawk:'#ffe0bd',Echo:'#7a4a2a',Rivet:'#d29c6b',Zen:'#e8b98f',Tempo:'#f1c27d',Star:'#c68642',Kage:'#ffdbac',Valor:'#8d5524',Brew:'#e0ac69',Rage:'#f3c9a0'};
 function skinTone(m,r){m.traverse(n=>{if(n.isMesh&&n.material.name==='Skin'&&SKIN[r.n]){n.material=n.material.clone();n.material.color.set(SKIN[r.n])}})}
 /* UC-SBF10: HeroArt says, per model, which file to load, which of its bones play each part of the body (for the ragdoll and
    the hands), which clip plays each action, and whether the model already holds its own weapon. Quaternius heroes share QUAT;
    a Meshy hero (Mixamo skeleton from Meshy's rig) gets its own entry. */
 const QUAT_BONES=Object.fromEntries(['Hips','Abdomen','Torso','Neck','Head','Shoulder.L','UpperArm.L','LowerArm.L','Fist.L','Shoulder.R','UpperArm.R','LowerArm.R','Fist.R','UpperLeg.L','LowerLeg.L','Foot.L','UpperLeg.R','LowerLeg.R','Foot.R'].map(n=>[n,n]));
 const MIXAMO_BONES={Hips:'mixamorig:Hips',Abdomen:'mixamorig:Spine',Torso:'mixamorig:Spine2',Neck:'mixamorig:Neck',Head:'mixamorig:Head',
  'Shoulder.L':'mixamorig:LeftShoulder','UpperArm.L':'mixamorig:LeftArm','LowerArm.L':'mixamorig:LeftForeArm','Fist.L':'mixamorig:LeftHand',
  'Shoulder.R':'mixamorig:RightShoulder','UpperArm.R':'mixamorig:RightArm','LowerArm.R':'mixamorig:RightForeArm','Fist.R':'mixamorig:RightHand',
  'UpperLeg.L':'mixamorig:LeftUpLeg','LowerLeg.L':'mixamorig:LeftLeg','Foot.L':'mixamorig:LeftFoot','UpperLeg.R':'mixamorig:RightUpLeg','LowerLeg.R':'mixamorig:RightLeg','Foot.R':'mixamorig:RightFoot'};
 const QUAT_CLIPS={idle:'Idle',run:'Run',jump:'Jump',slash:'SwordSlash',punch:'Punch',shoot:'Shoot_OneHanded',cast:'Victory',hit:'RecieveHit',roll:'Roll',super:'Victory'};
 const HERO_ART={
  // Blade: "Fantasy Warrior Knight" by chris.velevski on Meshy (CC0), remeshed to 30k triangles and rigged + animated in Meshy, 2026-12-09
  Blade:{file:'heroes/blade.meshy.glb',bones:MIXAMO_BONES,ownWeapon:true,stripRoot:true,
   clips:{idle:'Combat_Stance',run:'Running',jump:'Regular_Jump',slash:'Right_Hand_Sword_Slash',punch:'Right_Hand_Sword_Slash',shoot:'Sword_Shout',cast:'Sword_Shout',hit:'Hit_Reaction',roll:'Running',super:'Sword_Judgment'}},
  // Aegis: a white sun knight from the Meshy community (CC0, rashil0422), remeshed to 30k, rigged + animated in Meshy, 2026-12-09
  Aegis:{file:'heroes/aegis.meshy.glb',bones:MIXAMO_BONES,ownWeapon:true,stripRoot:true,
   clips:{idle:'Combat_Stance',run:'Running',jump:'Regular_Jump',slash:'Right_Hand_Sword_Slash',punch:'Shield_Push_Left',shoot:'Sword_Shout',cast:'Sword_Shout',hit:'Hit_Reaction',roll:'Running',super:'Sword_Judgment'}},
  // Frost: "Frost Mage" by adriano.henriquegt on Meshy (CC0), 19.7k triangles, rigged + animated in Meshy, 2026-12-09 (clip names are Meshy's own, typo included)
  Frost:{file:'heroes/frost.meshy.glb',bones:MIXAMO_BONES,ownWeapon:true,stripRoot:true,
   clips:{idle:'Idle',run:'Running',jump:'Regular_Jump',slash:'mage_soell_cast',punch:'mage_soell_cast',shoot:'mage_soell_cast',cast:'Charged_Spell_Cast',hit:'Hit_Reaction',roll:'Running',super:'mage_soell_cast_3'}},
  // Ember: a stylized fire sorceress on Meshy (CC0, xvjtbknxgzurrofefz), remeshed to 30k, rigged + animated in Meshy, 2026-12-09
  Ember:{file:'heroes/ember.meshy.glb',bones:MIXAMO_BONES,ownWeapon:true,stripRoot:true,
   clips:{idle:'Combat_Stance',run:'Running',jump:'Regular_Jump',slash:'Punch_Combo',punch:'Punch_Combo',shoot:'mage_soell_cast',cast:'Charged_Spell_Cast',hit:'Hit_Reaction',roll:'Running',super:'Punch_Forward_with_Both_Fists'}},
  // Zen: "Flowing Sunset Shaolin Monk" on Meshy (CC0), remeshed to 30k, rigged + animated in Meshy, 2026-12-09
  Zen:{file:'heroes/zen.meshy.glb',bones:MIXAMO_BONES,ownWeapon:true,stripRoot:true,
   clips:{idle:'Combat_Stance',run:'Running',jump:'Regular_Jump',slash:'Punch_Combo',punch:'Kung_Fu_Punch',shoot:'Charged_Spell_Cast',cast:'Charged_Spell_Cast',hit:'Hit_Reaction',roll:'Running',super:'Punch_Combo'}},
  // Hawk: "Elves Archer" by Nilux on Meshy (CC0), remeshed to 30k, rigged + animated in Meshy, 2026-12-09
  Hawk:{file:'heroes/hawk.meshy.glb',bones:MIXAMO_BONES,ownWeapon:true,stripRoot:true,
   clips:{idle:'Idle',run:'Running',jump:'Regular_Jump',slash:'Archery_Shot',punch:'Archery_Shot',shoot:'Archery_Shot',cast:'Archery_Aim_with_Lateral_Scan',hit:'Hit_Reaction_with_Bow',roll:'Running',super:'Archery_Shot_2'}},
  // rj-tripo-5-heroes: Shade, a hooded rogue in a purple leather coat made in Tripo and rigged there (30k, 16k on low), playing the library clips; holds the game's scythe
  Shade:{file:'heroes/shade.tripo.glb',bones:MIXAMO_BONES,
   clipFiles:{idle:'combat_stance-v6',run:'running',jump:'regular_jump-v6',slash:'right_hand_sword_slash-v6',punch:'right_hand_sword_slash-v6',shoot:'charged_spell_cast-v6',cast:'charged_spell_cast-v6',hit:'hit_reaction-v6',roll:'running',super:'mage_soell_cast_3-v6'}},
  // Titan: "Dwarf Hammer Warrior" on Meshy (CC0), remeshed to 30k, rigged + animated in Meshy, 2026-12-09
  Titan:{file:'heroes/titan.meshy.glb',bones:MIXAMO_BONES,ownWeapon:true,stripRoot:true,
   clips:{idle:'Combat_Stance',run:'Running',jump:'Regular_Jump',slash:'Right_Hand_Sword_Slash',punch:'Right_Hand_Sword_Slash',shoot:'Sword_Shout',cast:'Sword_Shout',hit:'Hit_Reaction',roll:'Running',super:'Basic_Jump'}},
  // Storm: "Shaolin man" on Meshy (CC0), remeshed to 30k, rigged + animated in Meshy, 2026-12-09
  Storm:{file:'heroes/storm.meshy.glb',bones:MIXAMO_BONES,ownWeapon:true,stripRoot:true,unweld:true,
   clips:{idle:'Combat_Stance',run:'Running',jump:'Regular_Jump',slash:'Punch_Combo',punch:'Punch_Combo',shoot:'Punch_Forward_with_Both_Fists',cast:'Charged_Spell_Cast',hit:'Hit_Reaction',roll:'Jumping_Punch',super:'Charged_Spell_Cast'}},
  // Volt: "Dark Hooded Assassin Figure" on Meshy (CC0), remeshed to 30k, rigged + animated in Meshy, 2026-12-09 (glowing cyan daggers are part of the model)
  Volt:{file:'heroes/volt.meshy.glb',bones:MIXAMO_BONES,ownWeapon:true,stripRoot:true,
   clips:{idle:'Combat_Stance',run:'Running',jump:'Regular_Jump',slash:'Right_Hand_Sword_Slash',punch:'Right_Hand_Sword_Slash',shoot:'mage_soell_cast',cast:'mage_soell_cast',hit:'Hit_Reaction',roll:'Running',super:'Sword_Judgment'}},
  // Kage: "Female Assassin in Dark Armor" on Meshy (CC0), remeshed to 30k, rigged + animated in Meshy, 2026-12-09
  Kage:{file:'heroes/kage.meshy.glb',bones:MIXAMO_BONES,ownWeapon:true,stripRoot:true,
   clips:{idle:'Combat_Stance',run:'Running',jump:'Regular_Jump',slash:'Thrust_Slash',punch:'Thrust_Slash',shoot:'Female_Throwing_Stance_Charge',cast:'Female_Throwing_Stance_Charge',hit:'Hit_Reaction',roll:'Running',super:'Sword_Judgment'}},
  // Valor: "Paladin Male" by hollowthicket227 on Meshy (CC0), remeshed to 30k, rigged + animated in Meshy, 2026-12-09
  Valor:{file:'heroes/valor.meshy.glb',bones:MIXAMO_BONES,ownWeapon:true,stripRoot:true,
   clips:{idle:'Combat_Stance',run:'Running',jump:'Regular_Jump',slash:'Right_Hand_Sword_Slash',punch:'Shield_Push_Left',shoot:'Sword_Shout',cast:'Sword_Shout',hit:'Hit_Reaction',roll:'Running',super:'Sword_Judgment'}},
  // From here on: rigged in Meshy (rig only, 2026-12-09), clips from Meshy's public clip library retargeted in retargetClip
  // Rage: "Full-body Viking warrior" (bald berserker with axe) on Meshy (CC0), remeshed to 30k; its rig has no toe bones
  Rage:{file:'heroes/rage.meshy.glb',bones:MIXAMO_BONES,ownWeapon:true,
   clipFiles:{idle:'combat_stance-v6',run:'running',jump:'regular_jump-v6',slash:'right_hand_sword_slash-v6',punch:'charged_slash-v6',shoot:'sword_shout-v6',cast:'sword_shout-v6',hit:'hit_reaction-v6',roll:'running',super:'sword_judgment-v6'}},
  // Echo: "Medieval Bard Playing Lute" on Meshy (CC0), remeshed to 30k; its rig has no Spine bone (Hips -> Spine1)
  Echo:{file:'heroes/echo.meshy.glb',bones:{...MIXAMO_BONES,Abdomen:'mixamorig:Spine1'},ownWeapon:true,
   keepRest:['LeftShoulder','LeftArm','LeftForeArm','LeftHand','RightShoulder','RightArm','RightForeArm','RightHand'],
   clipFiles:{idle:'idle',run:'running',jump:'regular_jump-v6',slash:'mage_soell_cast-v6',punch:'mage_soell_cast-v6',shoot:'mage_soell_cast-v6',cast:'charged_spell_cast-v6',hit:'hit_reaction-v6',roll:'running',super:'mage_soell_cast_3-v6'}},
  // Star: "Astral Starbound Sorcerer" on Meshy (CC0), remeshed to 30k
  Star:{file:'heroes/star.meshy.glb',bones:MIXAMO_BONES,ownWeapon:true,
   clipFiles:{idle:'idle',run:'running',jump:'regular_jump-v6',slash:'mage_soell_cast-v6',punch:'mage_soell_cast-v6',shoot:'mage_soell_cast-v6',cast:'charged_spell_cast-v6',hit:'hit_reaction-v6',roll:'running',super:'mage_soell_cast_3-v6'}},
  // Tempo: a clockwork time god (teal, orb) on Meshy (CC0), remeshed to 30k; its rig has no Spine1 bone
  Tempo:{file:'heroes/tempo.meshy.glb',bones:MIXAMO_BONES,ownWeapon:true,
   clipFiles:{idle:'idle',run:'running',jump:'regular_jump-v6',slash:'mage_soell_cast-v6',punch:'mage_soell_cast-v6',shoot:'mage_soell_cast-v6',cast:'charged_spell_cast-v6',hit:'hit_reaction-v6',roll:'running',super:'mage_soell_cast_3-v6'}},
  // Thorn: "Forest Druid" on Meshy (CC0), remeshed to 30k
  Thorn:{file:'heroes/thorn.meshy.glb',bones:MIXAMO_BONES,ownWeapon:true,keepRest:['RightArm','RightForeArm','RightHand'],
   clipFiles:{idle:'idle',run:'running',jump:'regular_jump-v6',slash:'mage_soell_cast-v6',punch:'mage_soell_cast-v6',shoot:'mage_soell_cast-v6',cast:'charged_spell_cast-v6',hit:'hit_reaction-v6',roll:'running',super:'mage_soell_cast_3-v6'}},
  // Brew: "The Emerald Alchemist" on Meshy (CC0), remeshed to 30k; throws its flasks
  Brew:{file:'heroes/brew.meshy.glb',bones:MIXAMO_BONES,ownWeapon:true,
   clipFiles:{idle:'idle',run:'running',jump:'regular_jump-v6',slash:'over_shoulder_throw-v6',punch:'over_shoulder_throw-v6',shoot:'over_shoulder_throw-v6',cast:'charged_spell_cast-v6',hit:'hit_reaction-v6',roll:'running',super:'mage_soell_cast_3-v6'}},
  // Rivet: "Veteran Steambound Engineer" (big gun) on Meshy (CC0), remeshed to 30k; its rig has no Head bone
  Rivet:{file:'heroes/rivet.meshy.glb',bones:MIXAMO_BONES,ownWeapon:true,
   keepRest:['LeftShoulder','LeftArm','LeftForeArm','LeftHand','RightShoulder','RightArm','RightForeArm','RightHand'],   // the gun is skinned to both hands
   clipFiles:{idle:'combat_stance-v6',run:'running',jump:'regular_jump-v6',slash:'walk_forward_while_shooting_inplace-v6',punch:'walk_forward_while_shooting_inplace-v6',shoot:'walk_forward_while_shooting_inplace-v6',cast:'charged_spell_cast-v6',hit:'hit_reaction-v6',roll:'running',super:'rifle_charge_inplace-v6'}},
  // Lumen: "Emberstaff Luminarch" by Furio on Meshy (CC0), remeshed to 30k; its rig has no Spine bone (Hips -> Spine1).
  // Third try: both "Winged Flame Priestess" models were rejected (the first's rig had no toes; the second's floor-length staff
  // is skinned to her legs and bends like a bow in every clip)
  Lumen:{file:'heroes/lumen.meshy.glb',bones:{...MIXAMO_BONES,Abdomen:'mixamorig:Spine1'},ownWeapon:true,
   clipFiles:{idle:'idle',run:'running',jump:'regular_jump-v6',slash:'mage_soell_cast-v6',punch:'mage_soell_cast-v6',shoot:'mage_soell_cast-v6',cast:'charged_spell_cast-v6',hit:'hit_reaction-v6',roll:'running',super:'mage_soell_cast_3-v6'}}};
 // a hero with clipFiles plays library clips retargeted onto it (retargetClip below), each named by its action key
 for(const a of Object.values(HERO_ART))if(a.clipFiles)a.clips=Object.fromEntries(Object.keys(a.clipFiles).map(k=>[k,k]));
 const artOf=ch=>HERO_ART[ROSTER[ch].n]||{file:'heroes/'+ROSTER[ch].n.toLowerCase()+'.glb',bones:QUAT_BONES,clips:QUAT_CLIPS};
 const heroFile=ch=>modelUrl(artOf(ch).file);
 function loadHero(ch){return heroSrc[ch]||(heroSrc[ch]=new Promise((res,rej)=>{
  const fail=e=>{console.error('Hero model failed to load: '+heroFile(ch)+' ('+(e&&e.message||e)+')');delete heroSrc[ch];setTimeout(()=>delete portraits[ch],5000);showError(ROSTER[ch].n+' could not load. Check your connection and try again.');rej(e)};
  loader.load(heroFile(ch),g=>{const art=artOf(ch);if(art.unweld)unweldHands(g.scene);if(art.stripRoot){stripRootMotion(g,art.bones.Hips);stanceArms(g,art.clips.idle);faceForward(g,art.bones.Hips,['punch','slash','shoot','cast'].map(k=>art.clips[k]))}const box=new THREE.Box3().setFromObject(g.scene);g.k=HERO_H/(box.max.y-box.min.y);
   if(!art.clipFiles)return res(g);
   Promise.all(Object.entries(art.clipFiles).map(([act,f])=>loadClip(f).then(S=>retargetClip(g.scene,S,act,art.keepRest)))).then(cs=>{g.animations.push(...cs);res(g)},fail)},undefined,fail)}))}
 function showError(m){let el=document.getElementById('err');if(!el){el=document.createElement('div');el.id='err';document.body.appendChild(el)}el.textContent=m;el.hidden=false;clearTimeout(el._t);el._t=setTimeout(()=>{el.hidden=true},7000)}
 // the mesh was made in a pose with a hand against the chest, so hand and vest share triangles; any clip that moves the hand away stretches them into a slab (Storm "held a gun"). Drop the triangles that join a hand or forearm to the body
function unweldHands(scene){scene.traverse(m=>{if(!m.isSkinnedMesh)return;const g=m.geometry,I=g.index,W=g.attributes.skinWeight,J=g.attributes.skinIndex,side=new Int8Array(W.count);
 for(let i=0;i<W.count;i++){let arm=0,body=0;for(let j=0;j<4;j++){const n=m.skeleton.bones[J.getComponent(i,j)].name,w=W.getComponent(i,j);if(/ForeArm|Hand/.test(n))arm+=w;else if(!/Arm/.test(n))body+=w}side[i]=arm>.5?1:body>.5?-1:0}
 const keep=[];for(let t=0;t<I.count;t+=3){const a=I.getX(t),b=I.getX(t+1),c=I.getX(t+2),s=[side[a],side[b],side[c]];if(!(s.includes(1)&&s.includes(-1)))keep.push(a,b,c)}
 g.setIndex(keep)})}
 // an airborne clip keeps its hips and legs; spine, head and arms come from the idle stance. The library jump throws the arms out, which stretched Storm's vest into a cone
function stanceArms(g,idleName){const idle=g.animations.find(c=>c.name===idleName),LEGS=/(Hips|UpLeg|Leg|Foot|ToeBase(_End)?)\./;
  for(const c of g.animations)if(AIR[c.name]){if(!idle)throw new Error('hero model has no idle clip '+idleName+' to hold its arms in a jump');c.tracks=[...c.tracks.filter(t=>LEGS.test(t.name)),...idle.tracks.filter(t=>!LEGS.test(t.name))]}}
// an attack clip keeps its lean and its arm swing but not the hips' turn: several library clips spin the body round, and mid-strike the camera saw only a back or a cape.
// Each hips key's rotation about the up axis (the twist) is replaced by the first key's; the rest of the rotation (the swing) stays
function faceForward(g,hips,names){const key=THREE.PropertyBinding.sanitizeNodeName(hips)+'.quaternion',q=new THREE.Quaternion(),tw=new THREE.Quaternion(),tw0=new THREE.Quaternion();
  for(const c of g.animations)if(names.includes(c.name))for(const t of c.tracks)if(t.name===key){const v=t.values;tw0.set(0,v[1],0,v[3]).normalize();for(let i=0;i<v.length;i+=4){q.fromArray(v,i);tw.set(0,q.y,0,q.w).normalize();q.multiply(tw.invert()).multiply(tw0).toArray(v,i)}}}
function stripRootMotion(g,hips){const name=THREE.PropertyBinding.sanitizeNodeName(hips),key=name+'.position',rest=g.scene.getObjectByName(name);
  if(!rest)throw new Error('hero model has no hips node '+name);
  // ring-under-feet: the hips are held at the MODEL'S rest spot, not at each clip's first frame. Meshy's Combat_Stance starts ~0.8 m to one side, so a hero standing still was drawn off its own floor ring
  // an airborne clip (strikes.js AIR) also lifts the hips by itself: held at rest height, so the sim alone decides how high the hero is and the clip only shapes the pose
  for(const c of g.animations)for(const t of c.tracks)if(t.name===key){const v=t.values;for(let i=0;i<v.length;i+=3){v[i]=rest.position.x;v[i+2]=rest.position.z;if(AIR[c.name])v[i+1]=rest.position.y}}}
 /* UC-SBF10: a hero whose clips come from Meshy's public clip library (void-titan/clips/, Mixamo-named skeleton in a T-pose) instead
    of its own GLB. Meshy's Animate step refuses rigs its auto-rigger made with a bone missing (2026-12-09), so the clip is
    retargeted here: each body bone gets the clip bone's WORLD rotation relative to the clip's rest, applied to the hero's rest
    after turning the hero bone onto the clip's rest direction (the clip is a T-pose, Meshy's rigs are A-poses). Working in world
    space folds a bone the hero lacks (Echo has no Spine) into its child; a bone the clip lacks keeps its rest. Fingers keep the
    hero's rest grip. The hips keep the hero's rest x/z (in place) and take the clip's height scaled to the hero's hips. */
 const RT_SIDES=['Left','Right'],RT_BODY=['Hips','Spine','Spine1','Spine2','Neck','Head',...RT_SIDES.flatMap(s=>['Shoulder','Arm','ForeArm','Hand','UpLeg','Leg','Foot','ToeBase'].map(p=>s+p))];
 const RT_NEXT={Hips:['Spine','Spine1','Spine2'],Spine:['Spine1','Spine2','Neck'],Spine1:['Spine2','Neck'],Spine2:['Neck'],Neck:['Head']};
 for(const s of RT_SIDES)Object.assign(RT_NEXT,{[s+'Shoulder']:[s+'Arm',s+'ForeArm'],[s+'Arm']:[s+'ForeArm',s+'Hand'],[s+'ForeArm']:[s+'Hand'],[s+'Hand']:[s+'HandMiddle1'],[s+'UpLeg']:[s+'Leg',s+'Foot'],[s+'Leg']:[s+'Foot'],[s+'Foot']:[s+'ToeBase']});
 const clipSrc={},_rq=new THREE.Quaternion(),_rv=new THREE.Vector3();
 function loadClip(file){return clipSrc[file]||(clipSrc[file]=new Promise((res,rej)=>loader.load('clips/'+file+'.glb',c=>{try{res(sampleClip(c,file))}catch(e){rej(e)}},undefined,e=>{delete clipSrc[file];rej(new Error('clip failed to load: clips/'+file+'.glb ('+(e&&e.message||e)+')'))})))}
 // sample the clip once at 30 fps into world rotations of each body bone (shared by every hero that uses it)
 function sampleClip(c,file){const clip=c.animations[0];if(!clip)throw new Error('clip file has no animation: '+file);const root=c.scene,node=b=>root.getObjectByName('mixamorig'+b);
  if(!node('Hips'))throw new Error('clip file has no mixamorig:Hips: '+file);
  root.updateMatrixWorld(true);const rest={},restPos={};
  for(const b of [...RT_BODY,'LeftHandMiddle1','RightHandMiddle1']){const o=node(b);if(o){rest[b]=o.getWorldQuaternion(new THREE.Quaternion());restPos[b]=o.getWorldPosition(new THREE.Vector3())}}
  const mx=new THREE.AnimationMixer(root);mx.clipAction(clip).play();const n=Math.max(2,Math.round(clip.duration*30)+1),times=new Float32Array(n),q={},hipY=new Float32Array(n);
  for(const b of RT_BODY)if(rest[b])q[b]=new Float32Array(n*4);
  for(let i=0;i<n;i++){const t=clip.duration*i/(n-1);times[i]=t;mx.setTime(t);root.updateMatrixWorld(true);
   for(const b in q)node(b).getWorldQuaternion(_rq).toArray(q[b],i*4);hipY[i]=node('Hips').getWorldPosition(_rv).y}
  mx.stopAllAction();mx.uncacheRoot(root);return {file,duration:clip.duration,times,rest,restPos,q,hipY}}
 // keepRest: bones that keep the model's own rest pose (Echo's arms: they cradle a lute that is skinned to both of them)
 function retargetClip(scene,S,name,keepRest=[]){scene.updateMatrixWorld(true);const T={},TR={},TP={};
  for(const b of [...RT_BODY,'LeftHandMiddle1','RightHandMiddle1']){const o=scene.getObjectByName('mixamorig'+b);if(o){T[b]=o;TR[b]=o.getWorldQuaternion(new THREE.Quaternion());TP[b]=o.getWorldPosition(new THREE.Vector3())}}
  if(!T.Hips)throw new Error('hero model has no mixamorig:Hips to retarget '+S.file+' onto');
  const live=RT_BODY.filter(b=>T[b]&&S.q[b]&&!keepRest.includes(b)),off={};
  for(const b of live){const c=(RT_NEXT[b]||[]).find(c=>TP[c]&&S.restPos[c]),A=new THREE.Quaternion();
   if(c)A.setFromUnitVectors(TP[c].clone().sub(TP[b]).normalize(),S.restPos[c].clone().sub(S.restPos[b]).normalize());
   off[b]=S.rest[b].clone().invert().multiply(A).multiply(TR[b])}
  // each live bone's parent rotation = the nearest live ancestor's (animated) world rotation times the rest locals in between
  const anc={},between={},set=new Set(live.map(b=>T[b]));
  for(const b of live){let p=T[b].parent;const m=new THREE.Quaternion();while(p&&!set.has(p)){m.premultiply(p.quaternion);p=p.parent}
   anc[b]=p?live.find(x=>T[x]===p):null;between[b]=anc[b]?m:T[b].parent.getWorldQuaternion(new THREE.Quaternion())}
  const n=S.times.length,vals={},W={},pw=new THREE.Quaternion(),loc=new THREE.Quaternion();for(const b of live){vals[b]=new Float32Array(n*4);W[b]=new THREE.Quaternion()}
  const hp=new Float32Array(n*3),pinv=T.Hips.parent.matrixWorld.clone().invert(),ky=TP.Hips.y/S.restPos.Hips.y;
  for(let i=0;i<n;i++)for(const b of live){W[b].fromArray(S.q[b],i*4).multiply(off[b]);
   pw.copy(anc[b]?W[anc[b]]:new THREE.Quaternion()).multiply(between[b]);loc.copy(pw).invert().multiply(W[b]);
   if(i&&loc.x*vals[b][i*4-4]+loc.y*vals[b][i*4-3]+loc.z*vals[b][i*4-2]+loc.w*vals[b][i*4-1]<0)loc.set(-loc.x,-loc.y,-loc.z,-loc.w);loc.toArray(vals[b],i*4)}
  for(let i=0;i<n;i++)_rv.set(TP.Hips.x,S.hipY[i]*ky,TP.Hips.z).applyMatrix4(pinv).toArray(hp,i*3);
  const tracks=live.map(b=>new THREE.QuaternionKeyframeTrack(T[b].name+'.quaternion',S.times,vals[b]));tracks.push(new THREE.VectorKeyframeTrack(T.Hips.name+'.position',S.times,hp));
  return new THREE.AnimationClip(name,S.duration,tracks)}
 function boneOf(m,n){const b=m.getObjectByName(n)||m.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(n));if(!b)throw new Error('hero model has no bone '+n);return b}
 function hold(bone,obj,rx,rz){const g=new THREE.Group();bone.add(g);const ws=bone.getWorldScale(new THREE.Vector3());g.scale.setScalar(1/ws.x);g.rotation.set(rx,0,rz);g.add(obj);return g}
 const WLEN={blade:1.25,swordshield:1.25,hammer:1.15,axe:1.05,scythe:1.6,staff:1.3,daggers:.6,gun:.8,bow:.6,lyre:.6,flask:.3};

 /* a damped spring: x follows a target with overshoot, so motion carries through instead of stopping dead */
 // sub-stepped (<= 1/120 s) and clamped, so a long frame (a hitch, a background tab) can never make it blow up
 const spring=(o,target,k,dt,damp=.7,lim=4)=>{const c=2*Math.sqrt(k)*damp;let t=Math.min(dt,.1);while(t>0){const h=Math.min(t,1/120);t-=h;o.v+=(k*(target-o.x)-c*o.v)*h;o.x+=o.v*h}
  if(!(Math.abs(o.x)<lim)){o.x=Math.max(-lim,Math.min(lim,o.x||0));o.v=0}return o.x};

 /* Verlet ragdoll: points joined by fixed-length links, pulled by gravity, resting on the walkway (UC-SBF7 step 4) */
 // the floor under a ragdoll point: a platform top of the current stage when the point came down onto it from above (its depth is z -1.1..1.1), else the walkway
 function ragFloor(x,yPrev,z){let f=0;const L=platId&&PLATS[platId];if(L&&Math.abs(z)<1.1)for(const [x0,x1,y] of L)if(x>=x0&&x<=x1&&yPrev>=y-.05&&y>f)f=y;return f}
 // the push of the killing hit: the sim leaves the hit's knock-back in h.vx (dir * 7); the body is thrown that way and up, else it falls back from where it faced
 function deathKick(h,f){const vx=h.vx||0;return Math.abs(vx)>1?[vx*.5+(Math.random()-.5)*.5,3.6,(Math.random()-.5)*.8]:[-f*1.6+(Math.random()-.5)*.6,3.2,(Math.random()-.5)*.8]}
 class Ragdoll{
  // real-ragdoll (RJ 12-10 "implement the actual ragdoll"): reach = [a, c, via b]: a knee or elbow may bend, but a and c stay at least 55 % of the
  // a-b-c chain apart, so limbs never fold through themselves; floors = the walkway and the platform tops of the stage being fought on
  constructor(pts,links,reach=[]){this.n=Object.keys(pts);this.p={};this.q={};for(const k of this.n){this.p[k]=pts[k].clone();this.q[k]=pts[k].clone()}
   this.l=links.map(([a,b])=>[a,b,this.p[a].distanceTo(this.p[b])]);this.t=0;
   this.m=reach.filter(([a,c,b])=>this.p[a]&&this.p[b]&&this.p[c]).map(([a,c,b])=>[a,c,.55*(this.p[a].distanceTo(this.p[b])+this.p[b].distanceTo(this.p[c]))])}
  kick(v,dt,extra={}){for(const k of this.n){const e=extra[k]||[0,0,0];this.q[k].set(this.p[k].x-(v[0]+e[0])*dt,this.p[k].y-(v[1]+e[1])*dt,this.p[k].z-(v[2]+e[2])*dt)}}
  step(dt){this.t+=dt;const h=Math.min(dt,1/30)/2;
   for(let s=0;s<2;s++){for(const k of this.n){const p=this.p[k],q=this.q[k],vx=(p.x-q.x)*.995,vy=(p.y-q.y)*.995,vz=(p.z-q.z)*.995;q.copy(p);p.x+=vx;p.y+=vy-22*h*h;p.z+=vz}
    for(let it=0;it<8;it++){for(const [a,b,L] of this.l){const A=this.p[a],B=this.p[b];_a.subVectors(B,A);const d=_a.length()||1e-6,f=(d-L)/d*.5;A.addScaledVector(_a,f);B.addScaledVector(_a,-f)}
     for(const [a,c,M] of this.m){const A=this.p[a],C=this.p[c];_a.subVectors(C,A);const d=_a.length()||1e-6;if(d<M){const f=(d-M)/d*.5;A.addScaledVector(_a,f);C.addScaledVector(_a,-f)}}
     for(const k of this.n){const p=this.p[k],r=k==='head'||k==='Head'||k==='hd'?.22:.07,fl=ragFloor(p.x,this.q[k].y,p.z);
      if(p.y<fl+r){p.y=fl+r;const q=this.q[k];q.x+=(p.x-q.x)*.6;q.z+=(p.z-q.z)*.6}   // floor with friction (walkway or a platform top)
      p.z=Math.max(-3.8,Math.min(3,p.z));p.x=Math.max(-ARENA-1,Math.min(ARENA+1,p.x))}}}}}

 /* model heroes */
 const IDLE_CHEST=.7;   // hero-face-camera: a standing hero's chest, radians off the camera toward the side they face (view only; the sim's facing is untouched)
 const RAG_BONES=['Hips','Abdomen','Torso','Neck','Head','Shoulder.L','UpperArm.L','LowerArm.L','Fist.L','Shoulder.R','UpperArm.R','LowerArm.R','Fist.R','UpperLeg.L','LowerLeg.L','Foot.L','UpperLeg.R','LowerLeg.R','Foot.R'];
 const RAG_AIM=[['Hips','Abdomen'],['Abdomen','Torso'],['Torso','Neck'],['Neck','Head'],['Shoulder.L','UpperArm.L'],['UpperArm.L','LowerArm.L'],['LowerArm.L','Fist.L'],['Shoulder.R','UpperArm.R'],['UpperArm.R','LowerArm.R'],['LowerArm.R','Fist.R'],['UpperLeg.L','LowerLeg.L'],['LowerLeg.L','Foot.L'],['UpperLeg.R','LowerLeg.R'],['LowerLeg.R','Foot.R']];
 const RAG_LINKS=[...RAG_AIM,['Torso','Shoulder.L'],['Torso','Shoulder.R'],['Hips','UpperLeg.L'],['Hips','UpperLeg.R'],['Shoulder.L','Shoulder.R'],['UpperLeg.L','UpperLeg.R'],['Torso','UpperLeg.L'],['Torso','UpperLeg.R'],['Hips','Neck'],['Shoulder.L','Hips'],['Shoulder.R','Hips'],['Head','Torso']];
 function dressHero(o,src,r){const m=SkeletonUtils.clone(src.scene);m.scale.setScalar(src.k);skinTone(m,r);const mats=[];
  m.traverse(n=>{if(n.isMesh){n.material=n.material.clone();mats.push(n.material);n.frustumCulled=false;n.castShadow=true}});
  o.body=new THREE.Group();o.g.add(o.body);o.body.add(m);o.g.updateMatrixWorld(true);o.model=m;o.mats=mats;{const hh=meshHeight(m);for(const x of mats){prepareWound(x,hh);patchRim(x,o.rim||{value:0})}}o.mixer=new THREE.AnimationMixer(m);o.acts={};for(const c of src.animations)o.acts[c.name]=o.mixer.clipAction(c);
  // a skeleton may lack a body part (Meshy's dwarf has no head bone: the head hangs off the neck). The hips and both hands are
  // required (position, weapons); any other part that is absent is left out of the ragdoll, and the links through it with it.
  o.art=artOf(o.ch);o.bones={};for(const n of RAG_BONES){const b=m.getObjectByName(o.art.bones[n])||m.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(o.art.bones[n]));
   if(b)o.bones[n]=b;else if(RAG_REQUIRED.includes(n))throw new Error(r.n+' model has no '+n+' bone ('+o.art.bones[n]+')')}
  // ring-under-feet: some models' rest hips are not over the model's own origin, so the model is moved until they are (the ring, shadow and hit spot are drawn at the origin)
  {o.g.updateMatrixWorld(true);const hp=o.g.worldToLocal(o.bones.Hips.getWorldPosition(new THREE.Vector3()));m.position.x-=hp.x;m.position.z-=hp.z}
  // hero-face-camera: how far this model's idle clip turns the chest from the model's front, READ from the clip (its upper arms, 16 moments). Meshy's Combat_Stance twists it ~50 deg, so a hero facing left showed the camera their back
  {const act=o.acts[o.art.clips.idle],L=o.bones['UpperArm.L'],R=o.bones['UpperArm.R'];if(!act||!L||!R)throw new Error(r.n+' cannot be turned to the camera: no idle clip or upper arms');let sx=0,sz=0;const d=act.getClip().duration;act.play();
   for(let i=0;i<16;i++){act.time=d*i/16;o.mixer.update(0);o.g.updateMatrixWorld(true);const a=o.g.worldToLocal(L.getWorldPosition(new THREE.Vector3())),b=o.g.worldToLocal(R.getWorldPosition(new THREE.Vector3())),x=a.x-b.x,z=a.z-b.z,n=Math.hypot(x,z);sx-=z/n;sz+=x/n}
   o.mixer.stopAllAction();o.twist=Math.atan2(sx,sz)}
  // strikes.js: where each attack clip's hits are, READ from the clip (hand speed against the hips, 61 moments)
  o.strikes={};{const H=o.bones.Hips,hands=[o.bones['Fist.L'],o.bones['Fist.R']];
   for(const name of new Set(['punch','slash','shoot','cast'].map(k=>o.art.clips[k]))){const act=o.acts[name];if(!act||!hands[0]||!hands[1])continue;const d=act.getClip().duration,speed=[0],hy=[];let prev=null;act.play();
    for(let i=0;i<=60;i++){act.time=d*i/60*.999;o.mixer.update(0);o.g.updateMatrixWorld(true);const h=H.getWorldPosition(new THREE.Vector3());hy.push(h.y-o.g.getWorldPosition(new THREE.Vector3()).y);const p=hands.map(b=>b.getWorldPosition(new THREE.Vector3()).sub(h));if(prev)speed.push(Math.max(p[0].distanceTo(prev[0]),p[1].distanceTo(prev[1])));prev=p}
    o.mixer.stopAllAction();o.strikes[name]=upright(findStrikes(speed,d),hy,d)}}
  const wmat=new THREE.MeshStandardMaterial({color:new THREE.Color(r.col).lerp(new THREE.Color('#dfe6f0'),.45),metalness:.75,roughness:.3});
  const fr=o.bones['Fist.R'],fl=o.bones['Fist.L'];let tipHolder=fr;
  if(o.art.ownWeapon){/* UC-SBF10 alternate 3a: the model holds its own weapon */}
  else if(r.w!=='fists'&&r.w!=='shield'){const w=weapon(r.w,wmat);w.traverse(n=>{if(n.isMesh)n.castShadow=true});tipHolder=hold(fr,w,Math.PI/2,0);o.wpnR=tipHolder}
  if(!o.art.ownWeapon&&r.w==='daggers')hold(fl,weapon('daggers',wmat),Math.PI/2,0);
  if(!o.art.ownWeapon&&(r.w==='shield'||r.w==='swordshield')){const sh=new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,.06,16),wmat);sh.castShadow=true;hold(fl,sh,0,Math.PI/2)}
  o.tip=new THREE.Object3D();o.tip.position.set(0,tipHolder===fr?(o.art.ownWeapon?.9/fr.getWorldScale(new THREE.Vector3()).x:0):(WLEN[r.w]||.8),0);tipHolder.add(o.tip);o.tipBase=fr;
  o.ready=true}
 const RAG_REQUIRED=['Hips','Fist.L','Fist.R'];
 function modelRagdoll(o,h){const P={},has=([a,b])=>o.bones[a]&&o.bones[b];for(const n of RAG_BONES)if(o.bones[n])P[n]=o.bones[n].getWorldPosition(new THREE.Vector3());
  if(!o.bones.Head&&o.bones.Neck&&o.bones.Torso){P.Head=P.Neck.clone().addScaledVector(P.Neck.clone().sub(P.Torso).normalize(),.3)}   // a head point for the ragdoll even without a head bone
  const links=RAG_LINKS.filter(l=>P[l[0]]&&P[l[1]]),rd=new Ragdoll(P,links,[['UpperLeg.L','Foot.L','LowerLeg.L'],['UpperLeg.R','Foot.R','LowerLeg.R'],['UpperArm.L','Fist.L','LowerArm.L'],['UpperArm.R','Fist.R','LowerArm.R']]);rd.aim=RAG_AIM.filter(has).map(([b,c])=>({b:o.bones[b],c,bn:b,d0:P[c].clone().sub(P[b]).normalize(),q0:o.bones[b].getWorldQuaternion(new THREE.Quaternion())}));
  const f=h.face||1,v=deathKick(h,f),s=Math.sign(v[0]);rd.kick(v,1/60,{Head:[s*1.4,1.6,0],Torso:[s*.8,.8,0]});return rd}
 const _q2=new THREE.Quaternion(),_q3=new THREE.Quaternion(),_d=new THREE.Vector3();
 function poseFromRagdoll(o,rd){const hips=o.bones.Hips;hips.position.copy(hips.parent.worldToLocal(rd.p.Hips.clone()));hips.updateMatrixWorld(true);
  for(const a of rd.aim){_d.subVectors(rd.p[a.c],rd.p[a.bn]).normalize();_q2.setFromUnitVectors(a.d0,_d).multiply(a.q0);
   a.b.parent.getWorldQuaternion(_q3);a.b.quaternion.copy(_q3.invert().multiply(_q2));a.b.updateMatrixWorld(true)}}

 /* stickmen: a pose is a set of joint angles; springs chase it, then the joints are built from the angles */
 const LEN={th:.64,sh:.62,to:.9,ne:.13,hr:.28,ua:.5,fa:.48};
 const STICK_PTS=['hip','k1','f1','k2','f2','ch','hd','e1','n1','e2','n2'];
 const STICK_REACH=[['hip','f1','k1'],['hip','f2','k2'],['ch','n1','e1'],['ch','n2','e2']];   // real-ragdoll: knees and elbows keep a minimum reach
 const STICK_LINKS=[['hip','k1'],['k1','f1'],['hip','k2'],['k2','f2'],['hip','ch'],['ch','hd'],['ch','e1'],['e1','n1'],['ch','e2'],['e2','n2'],['hd','hip'],['k1','k2']];
 const cyl=new THREE.CylinderGeometry(1,1,1,10),sph=new THREE.SphereGeometry(1,14,10);
 function makeStick(r){const mat=new THREE.MeshStandardMaterial({color:new THREE.Color(r.col).multiplyScalar(new THREE.Color(r.col).getHSL({}).l>.8?.45:1),roughness:.55,metalness:.08}),g=new THREE.Group();   // bloom: a near-white stickman keeps its shading
  const seg={};for(const n of ['to','ne','ua1','fa1','ua2','fa2','th1','sh1','th2','sh2']){const m=new THREE.Mesh(cyl,mat);m.castShadow=true;g.add(m);seg[n]=m}
  const joints=[];for(let k=0;k<8;k++){const s=new THREE.Mesh(sph,mat);s.castShadow=true;g.add(s);joints.push(s)}
  const head=new THREE.Group(),hm=new THREE.Mesh(new THREE.SphereGeometry(LEN.hr,20,14),mat);hm.castShadow=true;head.add(hm);
  const eyeM=new THREE.MeshStandardMaterial({color:0x111827,roughness:.3});for(const s of [-1,1]){const e=new THREE.Mesh(new THREE.SphereGeometry(.045,8,6),eyeM);e.position.set(.2,.05,s*.09);e.scale.set(.6,1.5,1);head.add(e)}
  g.add(head);
  const wmat=new THREE.MeshStandardMaterial({color:new THREE.Color(r.col).lerp(new THREE.Color('#ffffff'),.3),metalness:.6,roughness:.3});
  const wpn=r.w!=='fists'&&r.w!=='shield'?weapon(r.w,wmat):null;if(wpn)g.add(wpn);
  return {g,seg,joints,head,wpn,mat}}
 function stickPose(h,o){const t=o.t,r=ROSTER[h.ch],P={lean:.06,u1:.55,e1:1.5,u2:.2,e2:1.2,t1:.22,k1:.2,t2:-.18,k2:.15,wp:.9,roll:0,float:0};
  const a=h.act,u=a?a.t/a.dur:0;
  if(h.hurtT>0)return Object.assign(P,{lean:-.45,u1:2.2,e1:.6,u2:-.6,e2:.6,t1:.6,k1:.9,t2:-.3,k2:.2});
  if(h.sup){const st=h.sup.st;if(st==='cuts'||st==='flurry'){const f=(h.sup.t*12)%1;return Object.assign(P,{lean:.5,u1:f<.5?2.7-f*5:.4,e1:.2,u2:f>=.5?2.7-(f-.5)*5:.4,e2:.4,t1:f<.5?1.6:.9,k1:f<.5?.1:.6,t2:f>=.5?1.4:-.7,k2:.2,wp:.2})}
   if(st==='leap')return Object.assign(P,{lean:-.2,u1:3,e1:.1,u2:3,e2:.1,t1:1,k1:1.5,t2:.4,k2:1.2,wp:0});
   return Object.assign(P,{float:1,lean:-.1,u1:2.3+Math.sin(t*20)*.2,e1:.1,u2:2.3+Math.cos(t*20)*.2,e2:.1,t1:.4,k1:.9,t2:-.1,k2:.9,wp:.2})}
  if(a){const ph=Math.sin(Math.min(1,u*2.2)*Math.PI),sw=Math.min(1,u*2.4);
   if(a.k==='atk'){const armed=r.w!=='fists'&&r.w!=='shield';
    if(!armed){if(a.v===0)Object.assign(P,{lean:.25,u1:.5+ph*1.15,e1:1.5*(1-ph),t1:.55,k1:.3,t2:-.45,k2:.1});
     else if(a.v===1)Object.assign(P,{lean:.35,u2:.4+ph*1.2,e2:1.4*(1-ph),u1:.3,e1:1.6,t1:.6,k1:.3,t2:-.5,k2:.1});
     else Object.assign(P,{lean:-.35,t1:.4+ph*1.6,k1:.8*(1-ph),t2:-.25,k2:.15,u1:1.2,e1:1,u2:-.7,e2:.4,roll:r.n==='Doodle'?sw*Math.PI*2:0})}
    else{if(a.v===0)Object.assign(P,{lean:.25,u1:2.7-sw*2.4,e1:.15,wp:.2,t1:.6,k1:.3,t2:-.5,k2:.1});
     else if(a.v===1)Object.assign(P,{lean:.3,u1:.2+sw*2.4,e1:.15,wp:-.1,t1:.6,k1:.3,t2:-.5,k2:.1});
     else Object.assign(P,{lean:.45,u1:1.6,e1:0,wp:1.57,t1:.9,k1:.4,t2:-.8,k2:.1,roll:sw*Math.PI*2})}}
   else if(a.k==='dash')Object.assign(P,{lean:1.05,u1:1.6,e1:0,u2:-1.3,e2:.2,t1:.3,k1:1.2,t2:-1.1,k2:.2,wp:1.4});
   else if(a.k==='cast')Object.assign(P,{lean:-.15,u1:3.0,e1:.1,u2:2.8,e2:.1,t1:.3,k1:.1,t2:-.3,k2:.1,wp:0});
   else if(a.k==='shoot')Object.assign(P,{lean:.1,u1:2.1,e1:0,u2:.4,e2:1.2,t1:.4,k1:.2,t2:-.35,k2:.1,wp:1.4});
   else if(a.k==='wave')Object.assign(P,{lean:.35,u1:2.6-sw*2.3,e1:.1,wp:.3,t1:.7,k1:.4,t2:-.5,k2:.1});
   return P}
  if(!h.ground)return Object.assign(P,{lean:.1,u1:2.4,e1:.6,u2:2.0,e2:.8,t1:1.0,k1:1.7,t2:.35,k2:1.3,wp:1.2,roll:h.jumps>1?(t*14)%(Math.PI*2):0});
  if(Math.abs(h.vx)>1){const s=Math.sin(o.ph),c=Math.cos(o.ph);return Object.assign(P,{lean:.32,t1:.8*s,k1:.25+1.1*Math.max(0,-c),t2:-.8*s,k2:.25+1.1*Math.max(0,c),u1:.5-.9*s,e1:1.6,u2:.5+.9*s,e2:1.4,wp:1.2})}
  P.u1+=Math.sin(t*3)*.06;P.lean+=Math.sin(t*2.2)*.03;return P}
 // joint positions (world) from angles
 function stickPoints(P,x,y,z,f,ft){const S=Math.sin,C=Math.cos,out={};
  const kn1=[S(P.t1)*LEN.th,-C(P.t1)*LEN.th],ft1=[kn1[0]+S(P.t1-P.k1)*LEN.sh,kn1[1]-C(P.t1-P.k1)*LEN.sh];
  const kn2=[S(P.t2)*LEN.th,-C(P.t2)*LEN.th],ft2=[kn2[0]+S(P.t2-P.k2)*LEN.sh,kn2[1]-C(P.t2-P.k2)*LEN.sh];
  const ch=[S(P.lean)*LEN.to,C(P.lean)*LEN.to],hd=[ch[0]+S(P.lean)*(LEN.ne+LEN.hr),ch[1]+C(P.lean)*(LEN.ne+LEN.hr)];
  const el1=[ch[0]+S(P.u1)*LEN.ua,ch[1]-C(P.u1)*LEN.ua],hn1=[el1[0]+S(P.u1+P.e1)*LEN.fa,el1[1]-C(P.u1+P.e1)*LEN.fa];
  const el2=[ch[0]+S(P.u2)*LEN.ua,ch[1]-C(P.u2)*LEN.ua],hn2=[el2[0]+S(P.u2+P.e2)*LEN.fa,el2[1]-C(P.u2+P.e2)*LEN.fa];
  const base=-Math.min(ft1[1],ft2[1])+(ft||0);
  const cx=x,cy=y+base+.45,r=-f*(P.roll||0),cr=C(r),sr=S(r);
  const put=(k,p,dz)=>{let X=x+f*p[0],Y=y+base+p[1];if(P.roll){const dx=X-cx,dy=Y-cy;X=cx+dx*cr-dy*sr;Y=cy+dx*sr+dy*cr}out[k]=new THREE.Vector3(X,Y,z+(dz||0))};
  put('hip',[0,0]);put('k1',kn1,.08);put('f1',ft1,.08);put('k2',kn2,-.08);put('f2',ft2,-.08);put('ch',ch);put('hd',hd);put('e1',el1,.12);put('n1',hn1,.12);put('e2',el2,-.12);put('n2',hn2,-.12);return out}
 function limb(m,A,B,r=.085){_b.subVectors(B,A);const L=_b.length()||1e-4;m.position.copy(A).addScaledVector(_b,.5);m.quaternion.setFromUnitVectors(UP,_b.multiplyScalar(1/L));m.scale.set(r,L,r)}
 function drawStick(k,P,f,wpAng){const s=k.seg;limb(s.to,P.hip,P.ch,.1);limb(s.th1,P.hip,P.k1);limb(s.sh1,P.k1,P.f1,.08);limb(s.th2,P.hip,P.k2);limb(s.sh2,P.k2,P.f2,.08);
  limb(s.ua1,P.ch,P.e1,.075);limb(s.fa1,P.e1,P.n1,.07);limb(s.ua2,P.ch,P.e2,.075);limb(s.fa2,P.e2,P.n2,.07);
  _a.subVectors(P.hd,P.ch).normalize();const nk=P.ch.clone().addScaledVector(_a,LEN.ne+.04);limb(s.ne,P.ch,nk,.065);
  k.head.position.copy(P.hd);k.head.quaternion.setFromUnitVectors(UP,_a);if(f<0)k.head.rotateY(Math.PI);
  ['hip','k1','k2','ch','e1','e2','n1','n2'].forEach((n,j)=>{const m=k.joints[j];m.position.copy(P[n]);m.scale.setScalar(j>5?.1:.09)});
  if(k.wpn){k.wpn.position.copy(P.n1);_a.subVectors(P.n1,P.e1).normalize();const ang=Math.atan2(_a.x,-_a.y)+f*(wpAng||0);k.wpn.quaternion.setFromUnitVectors(UP,_b.set(Math.sin(ang),-Math.cos(ang),0).normalize())}}

 /* swing trails: a ribbon between hand and weapon tip that fades as it ages (UC-SBF7 step 2) */
 const TRN=9;   // clear-view: short, faint ribbons; at 14 long they made see-through wedges across the other heroes
 function makeTrail(col){const geo=new THREE.BufferGeometry(),pos=new Float32Array(TRN*2*3),cl=new Float32Array(TRN*2*3),idx=[];
  for(let i=0;i<TRN-1;i++){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}geo.setIndex(idx);geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('color',new THREE.BufferAttribute(cl,3));
  const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,forceSinglePass:true,side:THREE.DoubleSide,toneMapped:false}));m.frustumCulled=false;scene.add(m);
  return {m,pts:[],col:new THREE.Color(col).multiplyScalar(.9)}}
 // sovereign-straight-cyan-line: a thrust moves the tip along its own blade and the ribbon collapses into a straight line, so a sample is lit by how much its tip moved across the blade
 function trailSweep(p,i){if(p.length<2)return 0;const j=Math.min(i,p.length-2),a=p[j],b=p[j+1],mx=a[1].x-b[1].x,my=a[1].y-b[1].y,bx=a[1].x-a[0].x+b[1].x-b[0].x,by=a[1].y-a[0].y+b[1].y-b[0].y,L=Math.hypot(mx,my)*Math.hypot(bx,by);
  if(L<1e-9)return 0;const t=Math.min(1,Math.max(0,(Math.abs(mx*by-my*bx)/L-.3)/.35));return t*t*(3-2*t)}
 function updTrail(T,base,tip,on){if(on)T.pts.unshift([base.clone(),tip.clone()]);else if(T.pts.length)T.pts.pop();if(T.pts.length>TRN)T.pts.length=TRN;
  const P=T.m.geometry.attributes.position,Cc=T.m.geometry.attributes.color;T.m.visible=T.pts.length>1;
  for(let i=0;i<TRN;i++){const e=T.pts[Math.min(i,T.pts.length-1)];if(!e)break;const fade=Math.max(0,1-i/(TRN-1))*trailSweep(T.pts,i);
   P.setXYZ(i*2,e[0].x,e[0].y,e[0].z);P.setXYZ(i*2+1,e[1].x,e[1].y,e[1].z);Cc.setXYZ(i*2,T.col.r*fade*.15,T.col.g*fade*.15,T.col.b*fade*.15);Cc.setXYZ(i*2+1,T.col.r*fade,T.col.g*fade,T.col.b*fade)}
  P.needsUpdate=true;Cc.needsUpdate=true}

 /* level rings (progress.js RINGS): painted MeshBasic bands and tongues in the floor plane under your own hero, no lights, no glow */
let ringStyle='plain';
function ringTris(n,r0,r1,w,tw){const p=[];for(let i=0;i<n;i++){const a=i/n*Math.PI*2;p.push(Math.cos(a-w)*r0,Math.sin(a-w)*r0,0,Math.cos(a+w)*r0,Math.sin(a+w)*r0,0,Math.cos(a+tw)*r1,Math.sin(a+tw)*r1,0)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));return g}
function ringStyles(col){
 const mat=(c,op)=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:op,depthWrite:false,side:THREE.DoubleSide});
 const band=(a,b,c,op,ord)=>{const m=new THREE.Mesh(new THREE.RingGeometry(a,b,48),mat(c,op));m.renderOrder=ord||1;return m};
 const spk=(n,a,b,w,tw,c,op,ord)=>{const m=new THREE.Mesh(ringTris(n,a,b,w,tw),mat(c,op));m.renderOrder=ord||1;return m};
 const mk=(...parts)=>{const g=new THREE.Group();g.visible=false;g.scale.setScalar(1.3);for(const p of parts)g.add(p);return g};
 return {
  double:mk(band(1.04,1.34,0x000000,.55),band(1.08,1.18,col,1),band(1.2,1.28,col,1)),
  spiked:mk(spk(12,.96,1.42,.14,0,0x000000,.55),spk(12,.98,1.34,.1,0,col,.95,2),spk(12,.98,1.18,.04,0,0xffffff,.9,3)),
  flame:mk(spk(14,.94,1.62,.15,.16,0x7a1500,.8),spk(14,.94,1.5,.12,.14,0xff6a00,.95,2),spk(14,.94,1.26,.07,.1,0xffd23a,.95,3)),
  void:mk(band(1.04,1.34,0x1a0033,.95),band(1.08,1.24,0xd9a6ff,1,2),band(1.3,1.38,0x9b30ff,1,2),spk(8,1.38,1.9,.16,-.3,0x9b30ff,1,2),spk(8,1.38,1.7,.07,-.3,0xf0d6ff,1,3)),
  gold:mk(band(1.04,1.26,0x7a5200,.8),band(1.08,1.22,0xffc933,1),band(1.13,1.17,0xfff3b0,1,2),spk(16,1.26,1.4,.05,0,0xffd24a,1,2))}}
function makeHero(h){const r=ROSTER[h.ch],g=new THREE.Group();scene.add(g);
  /* the 5 scene lights are the boss fight's pool (a light added mid-game recompiles every shader); a 6th-8th fighter in a team versus match is drawn without its coloured glow */
  let glow=heroGlows.find(l=>!l.userData.used);if(!glow){if(heroes.size>=MAX_VS)throw new Error('more heroes than MAX_VS ('+MAX_VS+')');glow=new THREE.PointLight(0xffffff,0,6);glow.userData.detached=1}glow.userData.used=true;glow.color.set(r.col);glow.intensity=0;
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(.55,20),new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:.22,depthWrite:false}));shadow.rotation.x=-Math.PI/2;scene.add(shadow);
  const bubble=rimShell(new THREE.SphereGeometry(1.45,32,24),hdr('#ffd23f',.8),.85);bubble.visible=false;scene.add(bubble);
  const rr=ringMesh('#22d3ee',1.4);rr.visible=false;
  // own-hero-read: a ring in the hero's colour on the floor under each LOCAL player's hero (painted, not lit: no glow rule), so you find yourself in a crowded fight
  // three bands: a dark outline, the hero's colour, a white inner line - the colour alone vanished on a stage of the same hue (Storm red on Vharaxis red, seen)
  const me=new THREE.Group();me.rotation.x=-Math.PI/2;me.visible=false;scene.add(me);
  for(const [a,b,c,op] of [[.6,1.0,0x000000,.55],[.68,.92,r.col,.95],[.64,.68,0xffffff,.9]]){const m=new THREE.Mesh(new THREE.RingGeometry(a,b,44),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:op,depthWrite:false}));m.renderOrder=1;me.add(m)}
  me.userData.ex=ringStyles(r.col);for(const k in me.userData.ex)me.add(me.userData.ex[k]);   // the ring styles levels unlock (progress.js RINGS); only the one you own shows
  const tag=document.createElement('div');tag.className='tag';tag.textContent=h.name;tag.dataset.full=h.name;tag.style.color=r.col;tag.style.setProperty('--hc',r.col);/* own-name-tag-red-on-navy: the hero colour for the edge of your own plate */document.body.appendChild(tag);
  const o={g,glow,shadow,bubble,rr,me,tag,ready:false,ch:h.ch,x:h.x,y:h.y,t:0,ph:0,yaw:Math.PI/2-.45,key:null,cur:null,n:0,lastAT:null,lastHurt:0,
   lean:{x:0,v:0},jolt:{x:0,v:0},squash:{x:0,v:0},vx:0,wasGround:true,rag:null,blend:0,trail:makeTrail(r.col),dustT:0};heroes.set(h.id,o);
  if(r.stick){o.stick=makeStick(r);g.add(o.stick.g);o.ang=null;o.av={};o.ready=true}
  else loadHero(h.ch).then(src=>{if(heroes.get(h.id)===o){o.rim=STAGE_RIM;dressHero(o,src,r)}});
  return o}
 // A super's hero light comes from a fixed pool made at start: three.js keys every material's shader on the light count, so a light
 // made per hero rebuilt every shader in the scene when a fight started or a friend dropped in (7 -> 10 point lights, 2 s, measured).
 const heroGlows=Array.from({length:MAX_HEROES},()=>{const l=new THREE.PointLight(0xffffff,0,6);scene.add(l);return l});
 function dropHero(id){const o=heroes.get(id);if(!o)return;for(const m of [o.g,o.shadow,o.bubble,o.rr,o.me,o.trail.m])scene.remove(m);o.glow.intensity=0;o.glow.userData.used=false;if(o.mixer)o.mixer.stopAllAction();o.tag.remove();heroes.delete(id)}
 // which clip a model hero plays: [clip, play once, speed]; speed 0 fits the clip to the action's length
 // which action a model hero plays: [action, play once, speed]; speed 0 fits the clip to the action's length. HeroArt maps the action to a clip
 function clipFor(h,r){const melee=ARMED.has(r.w)?'slash':'punch';
  if(h.hurtT>0)return['hit',1,1.5];
  if(h.sup){const st=h.sup.st;if(st==='cuts'||st==='flurry')return[melee,0,2.6];if(st==='leap')return['jump',1,1];return['super',0,1]}
  const a=h.act;if(a){if(a.k==='atk'||a.k==='wave')return[melee,1,0];if(a.k==='dash')return['roll',1,0];if(a.k==='shoot')return['shoot',1,0];if(a.k==='cast')return['cast',1,0]}
  if(!h.ground)return['jump',1,1];
  if(Math.abs(h.vx)>1)return['run',0,1];
  return['idle',0,1]}
 function animate(o,h,r,dt){const [act,once,sp]=clipFor(h,r),a=h.act,name=o.art.clips[act];if(!name)throw new Error(r.n+' has no clip for '+act);
  const key=name+'|'+(once?o.n:0)+'|'+(h.jumps||0);
  if(key!==o.key){const next=o.acts[name];if(!next)throw new Error('hero model has no clip '+name);
   const fade=once?.045:.1;next.reset();   // controls-feel: run/idle blend .18 -> .1 s so a run starts as you press
   next.setLoop(once?THREE.LoopOnce:THREE.LoopRepeat,Infinity);next.clampWhenFinished=true;
   next.timeScale=sp||Math.max(1,Math.min(5,next.getClip().duration/((a?a.dur:.3)*1.6)));
   next.setEffectiveWeight(1).fadeIn(fade).play();if(o.cur&&o.cur!==next)o.cur.fadeOut(fade);o.cur=next;o.key=key}
  if(act==='run')o.cur.timeScale=Math.max(.3,Math.abs(h.vx)/7.2)*1.15;   // feet keep pace with the ground: h.vx is the nominal speed and the world runs at WORLD_SPEED of real time, so the cycle ran about twice too fast for the ground covered (RJ 12-11: the animation felt off)
  // UC-JUMP animation (prior art: velocity-driven jump states in Unreal's and Unity's locomotion graphs, and the pose-by-vertical-speed trick platformers use):
  // the jump clip is not played on a clock, it is POSED by the hero's vertical speed, so take-off, apex and fall always match the arc and the pose never freezes
  // at the clip's last frame mid-air. vy +12 -> clip start, 0 -> its middle, -15 -> its end.
  if(act==='jump'&&!h.sup&&o.cur){const d=o.cur.getClip().duration,u=airU(name,h.vy,JUMP_V,15);o.cur.paused=false;o.cur.timeScale=0;o.cur.time=u*d*.98}
  // UC-JUMP 5 (the jump's siblings): every other one-shot clip is posed by its action's progress the same way, so a swing, roll, shot, cast or flinch lands its
  // strike frame when the sim does and never finishes early and freezes (the action clock runs at ACTION_SPEED, the mixer at real time)
  {const prog=a&&a.dur>0&&(act==='slash'||act==='punch'||act==='roll'||act==='shoot'||act==='cast')?a.t/a.dur:act==='hit'?1-h.hurtT/.32:-1;
   const S=act!=='roll'&&act!=='hit'&&o.strikes[name];
   if(prog>=0&&o.cur){o.cur.paused=false;o.cur.timeScale=0;o.cur.time=S&&S.length?strikeTime(S[(a.v||0)%S.length],a.t,a.dur,a.d?a.d.a0:a.dur*.35,a.d?a.d.a1:a.dur*.65):Math.min(1,prog)*o.cur.getClip().duration*.98}}
  o.mixer.update(dt)}
 const _tp=new THREE.Vector3(),_bp=new THREE.Vector3();
 /* minions (AAA backlog; UC-SBF31): minions.js draws them as armoured bodies on the ragdoll's skeleton, with their own clips, a hit
    reaction the way the hit went, and a real ragdoll (ragdoll.js) on a heavy, a launch or the kill; the shield-bearer drops its shield */
 const MOB_Z=-.45,mobs=createMinions({scene,MOB,floor:ragFloor,coarse,reduce,puff,Z:MOB_Z,arena:ARENA,dirty:markDirty});globalThis.__sbfMinions=mobs;
 // the minions' real bodies: each model keeps its own walk and run; stance, swing and flinch are retargeted from the clip library
  if(stage)for(const k of ['grunt','shield'])loader.load(modelUrl('minions/'+k+'.glb'),g=>{/* rj-tripo-3-minions: the bodies carry no clips; walk and run are each kind's own earlier clips, kept in clips/ and retargeted like the rest */
   Promise.all(['combat_stance-v6','right_hand_sword_slash-v6','hit_reaction-v6','minion_'+k+'_run-v1','minion_'+k+'_walk-v1'].map(loadClip)).then(([st,sl,hi,ru,wa])=>mobs.setSkin(k,{scene:g.scene,clips:{run:retargetClip(g.scene,ru,'run'),walk:retargetClip(g.scene,wa,'walk'),
     idle:retargetClip(g.scene,st,'idle'),strike:retargetClip(g.scene,sl,'strike'),hit:retargetClip(g.scene,hi,'hit')}})).catch(e=>console.error('minion clips failed',e))},
   undefined,e=>console.error('minion model failed to load: '+k,e));
 function drawMobs(list,dt,hs){if(!dt&&!(list&&list.length)){mobs.clear();return}mobs.draw(list,dt,hs)}
 let asClient=false;
 // tags-clutter: tags sorted left to right; a tag whose box meets an earlier one steps up by one line until clear (a CPU tag steps, a local player's never does)
 // cpu-tags-on-bossbar (also cpu-tag-on-card, tags-over-party): a tag is never drawn on the HUD. The blocks are measured each frame: a tag that
 // would land on the party cards or the tutorial card under them moves right, one on the boss bar block (team row and effects included) or the
 // coin pill moves under it, and a tag stepping clear of another goes down instead where up would put it back on the HUD
 const TAG_HUD=['party','tutor','bossbar','team','coinhud','gore'];/* tags-hud-probe-all-ids: gore meter strip added (a tag lay on it at 390x844); it is tall, so a tag steps LEFT of it, never below *//* tags-vs-team-row: the TEAM pips row hangs under the boss bar outside its rect */
 // stacked-tag-lands-on-boss-face: the face as a screen box: the head point +-R world units, R = .09 of the boss height
  let faceNow=null;   // the face box placeTags used this frame (the probe compares tags with exactly this)
  function bossFaceRect(){if(!bodyRig.cur||!curId)return null;const P=bodyRig.beamPoints([]);if(!P.length)return null;const d=bossDef(curId),R=(d&&d.h||0)*.05;if(!R)return null;let l=1e9,r=-1e9,tp=1e9,bt=-1e9;for(const q of P){const a=_v.copy(q).project(camera),e=_s.set(q.x+R,q.y+R,q.z).project(camera),x=(a.x+1)/2*innerWidth,y=(1-a.y)/2*innerHeight,rx=Math.abs(e.x-a.x)/2*innerWidth,ry=Math.abs(e.y-a.y)/2*innerHeight;l=Math.min(l,x-rx);r=Math.max(r,x+rx);tp=Math.min(tp,y-ry);bt=Math.max(bt,y+ry)}return {left:l,right:r,top:tp,bottom:bt,width:r-l,height:bt-tp}}   // the eyes are READ from the rig (bodyRig.beamPoints); the pad around them is .05 of the boss height each way
 function placeTags(){const L=[];for(const o of heroes.values())if(o.tx!==undefined)L.push(o);L.sort((a,b)=>(b.tag.classList.contains('me')-a.tag.classList.contains('me'))||a.tx-b.tx);
  const hud=[];for(const id of TAG_HUD){const el=document.getElementById(id),r=el&&rectOf(el);if(r&&r.width&&r.height)hud.push({id,r})}
  const fr=faceNow=bossFaceRect();if(fr){const cx=(fr.left+fr.right)/2,cw=fr.width*.4;hud.push({id:'face',r:fr},{id:'chest',r:{left:cx-cw,right:cx+cw,top:fr.bottom,bottom:fr.bottom+fr.height*1.6,width:2*cw,height:fr.height*1.6}})}   /* cpu-tag-sits-on-boss-chest: a tag on the torso reads as the boss's label, so it steps to the nearer side */   // stacked-tag-lands-on-boss-face: the boss's face is read for tells, so a tag steps under it
  const placed=[];   // cpu-tag-prefix-mixed: a CPU tag's text is the hero's name alone, crowded or not; the CPU mark is the .tag.cpu::before chip in index.html, the same on every one
   const cpuL=L.filter(o=>o.tag.classList.contains('cpu'));for(const o of cpuL){const full=o.tag.dataset.full||o.tag.textContent,want=full.replace(/^CPU /,'');if(o.tag.textContent!==want){o.tag.textContent=want;o.tag._w=0}}
   for(const o of L){const hh=innerHeight<500?11:14;if(!o.tag._w)o.tag._w=o.tag.offsetWidth;if(!o.tag._th)o.tag._th=o.tag.offsetHeight;const th=Math.max(hh,o.tag._th),w=Math.max(o.tag.textContent.length*(innerHeight<500?5.2:6)+8,o.tag._w+4);let x=o.tx,y=o.ty;
   const on=(px,py)=>hud.find(({r})=>px+w/2>r.left&&px-w/2<r.right&&py+th/2>r.top&&py-th/2<r.bottom);
   for(let n=0;n<6;n++){const h=on(x,y);if(!h)break;if(h.id==='party'||h.id==='tutor')x=h.r.right+w/2+2;else if(h.id==='gore')x=h.r.left-w/2-2;else if(h.id==='chest')x=x<(h.r.left+h.r.right)/2?h.r.left-w/2-2:h.r.right+w/2+2;else y=h.r.bottom+th/2+1}
   /* ally-tags-stack-in-fight: two allies on one spot wear their plates side by side on the higher plate's line, left body's plate on the left; while the two are within 28 px the order they took is kept. No free room beside: the step below */
    if(!o.tag.classList.contains('me')){const q=placed.find(p=>!p.me&&!p.paired&&Math.abs(p.o.ty-o.ty)<40&&Math.abs(p.x-x)<(p.w+w)/2&&Math.abs(p.y-y)<p.th+th+6);
     if(q){const T=o.tag,U=q.o.tag,left=T._pw===U&&U._pw===T&&Math.abs(o.tx-q.o.tx)<28?T._pl:o.tx<q.o.tx,c=(o.tx+q.o.tx)/2,W=w+q.w+3,d=left?-1:1,ox=c+d*(W-w)/2,qx=c-d*(W-q.w)/2,ly=Math.min(y,q.y);
      const free=(px,pw,ph)=>px-pw/2>2&&px+pw/2<innerWidth-2&&!hud.some(({r})=>px+pw/2>r.left&&px-pw/2<r.right&&ly+ph/2>r.top&&ly-ph/2<r.bottom)&&!placed.some(p=>p!==q&&Math.abs(p.x-px)<(p.w+pw)/2&&Math.abs(p.y-ly)<(p.th+ph)/2);
      if(free(ox,w,th)&&free(qx,q.w,q.th)){T._pw=U;U._pw=T;T._pl=left;U._pl=!left;q.x=qx;q.y=ly;q.paired=true;U._sy=ly;U._sx=qx;U.style.transform=`translate(${qx}px,${q.y}px) translate(-50%,-50%)`;
       placed.push({x:ox,y:q.y,w,th,o,me:false,paired:true});T._sx=ox;T._sy=q.y;T.style.transform=`translate(${ox}px,${q.y}px) translate(-50%,-50%)`;continue}}}
    let step=-1;for(let n=0;n<10;n++){const hit=placed.find(p=>Math.abs(p.x-x)<(p.w+w)/2&&Math.abs(p.y-y)<(p.th+th)/2);if(!hit)break;const gap=(hit.th+th)/2+1;const up=on(x,hit.y-gap);if(up&&(up.id==='face'||up.id==='chest')){x=x<(up.r.left+up.r.right)/2?up.r.left-w/2-2:up.r.right+w/2+2;continue}if(step<0&&up)step=1;y=hit.y+step*gap;const b=on(x,y);if(b&&(b.id==='face'||b.id==='chest'))x=x<(b.r.left+b.r.right)/2?b.r.left-w/2-2:b.r.right+w/2+2}   // tags-overlap-800: the step is the two tags' own heights, not a fixed line (a 17 px own tag over a 12 px CPU tag overlapped by 4 px)
   placed.push({x,y,w,th,o,me:o.tag.classList.contains('me')});o.tag._sx=x;o.tag._sy=y;o.tag.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%)`}}
 // TEAM VERSUS (versus.js): hero ids that are out of play right now are hidden (the hero keeps its model for the respawn); a glowing pad under each respawning hero
 const vsPads=[];let vsHid=new Set(),vsPerch=null;
  // rj-tripo-8: the perch body is props/versus-respawn-perch.glb; fetched on the first versus frame, well before anyone is rung out
  const loadPerch=()=>{vsPerch={m:null};loader.load('props/versus-respawn-perch.glb',gl=>{const m=gl.scene,b=new THREE.Box3().setFromObject(m),n=b.getSize(new THREE.Vector3()),c=b.getCenter(new THREE.Vector3()),p=new THREE.Group();m.position.set(-c.x,-b.min.y,-c.z);p.add(m);p.scale.setScalar(2.05/n.x);m.traverse(q=>{if(q.isMesh){q.material.emissive.set(0xffffff);q.material.emissiveMap=q.material.map;q.material.emissiveIntensity=.3}});p.position.y=-.93*n.y*2.05/n.x;vsPerch.m=p;for(const g of vsPads)g.add(p.clone());markDirty()},undefined,e=>console.error('prop versus-respawn-perch failed to load',e))};
 function vsFrame(S){const V=S.vs;if(V&&!vsPerch)loadPerch();const gone=new Set(V?V.h.filter(v=>v[7]||v[9]).map(v=>v[0]):[]);
  for(const id of vsHid)if(!gone.has(id)){const o=heroes.get(id);if(o){o.g.visible=true;o.shadow.visible=true;o.tag.style.display=''}}
  for(const id of gone){const o=heroes.get(id);if(o){o.g.visible=false;o.shadow.visible=false;o.tag.style.display='none'}}
  vsHid=gone;
  // versus-ghost: the respawn perch is a piece of broken stone like the ledges, with a thin ring in the team's colour - not a flat blue disc
  const pads=V?V.pads:[];while(vsPads.length<pads.length){const g=new THREE.Group(),ring=new THREE.MeshBasicMaterial({toneMapped:false,transparent:true,opacity:.9});
   const rim=new THREE.Mesh(new THREE.TorusGeometry(1.05,.035,6,36),ring);if(vsPerch.m)g.add(vsPerch.m.clone());
   rim.rotation.x=Math.PI/2;rim.position.y=-.06;g.add(rim);g.userData.ring=ring;scene.add(g);vsPads.push(g)}
  vsPads.forEach((g,i)=>{g.visible=i<pads.length;if(!g.visible)return;const [x,y]=pads[i];g.position.set(x,y,0);
   const h=S.h.reduce((a,b)=>Math.abs(b.x-x)<Math.abs(a.x-x)?b:a),t=V.h.find(v=>v[0]===h.id);if(t)g.userData.ring.color.set(t[1]?'#38bdf8':'#ff4d5e')})}
 const liveFlash=new Set();
 function drawHero(h,o,dt,clock,mine,all,ids){o.t+=dt;const r=ROSTER[h.ch];
  // safe time after a hit: the hero blinks for as long as it lasts (1 s)
  // (RJ/lobby 12-26: the hero was GONE every other few frames, ring left behind: he stays visible and glows light blue while the safe time runs out)
  if(!h.down&&!vsHid.has(h.id)){const bl=h.inv>0&&h.inv<=1.001;o.g.visible=true;
   if(bl!==!!o.blinkOn){o.blinkOn=bl;for(const m of o.mats||[]){if(!m.emissive)continue;if(bl)m.userData.bk=[m.emissive.getHex(),m.emissiveIntensity];else if(m.userData.bk){m.emissive.setHex(m.userData.bk[0]);m.emissiveIntensity=m.userData.bk[1];m.userData.bk=null}}}
   if(bl){const g=.22+.2*Math.sin(clock*28);for(const m of o.mats||[])if(m.emissive&&m.userData.bk){m.emissive.setHex(0xbfe9ff);m.emissiveIntensity=g}}}
  // while someone is held, everybody else is a faint ghost (allies standing in one spot made the held hero impossible to tell apart)
  {const ghost=!!all&&all.some(x=>x.held)&&!h.held;if(ghost){o.g.visible=false;o.shadow.visible=false}}   // while someone is held the other fighters step out of the picture (ghosts at 28 % still muddied it)
  // colossus hold: a held hero is drawn on top of everything with a bright rim, so the player always sees who to free and where
  {const held=!!h.held;if(held!==!!o.top){o.top=held;o.g.traverse(m=>{if(!m.isMesh)return;m.renderOrder=held?60:0;for(const mt of [].concat(m.material)){if(held){mt.userData.hold=[mt.depthTest,mt.emissive?mt.emissive.getHex():null,mt.emissiveIntensity];mt.depthTest=false;if(mt.emissive){mt.emissive.set('#9fe8ff');mt.emissiveIntensity=.45}}else if(mt.userData.hold){mt.depthTest=mt.userData.hold[0];if(mt.emissive&&mt.userData.hold[1]!=null){mt.emissive.setHex(mt.userData.hold[1]);mt.emissiveIntensity=mt.userData.hold[2]}}mt.needsUpdate=true}})}}
  // smooth toward the latest known position (snapshots arrive 20 times a second)
  // controls-feel: your own hero on your own machine is drawn exactly where the sim has it (the smoothing chase cost ~30-60 ms of visible lag on every
  // move); online guests and everyone else keep the smoothing that hides network and step jitter
  const k=mine&&!asClient?1:1-Math.exp(-dt*(mine?30:18)),px=o.x;o.x+=(h.x-o.x)*k;o.y+=(h.y-o.y)*k;if(Math.abs(h.x-o.x)>3)o.x=h.x;
  const vx=(o.x-px)/Math.max(dt,1e-3),acc=(vx-o.vx)/Math.max(dt,1e-3);o.vx+=(vx-o.vx)*Math.min(1,dt*12);
  /* allies-stack-one-body: allies standing on one spot are drawn side by side (around your hero when you are on it); view only, taken off o.x again at the end */let st=0;if(!mine&&h.ground&&!h.down&&!h.sup&&Math.abs(h.vx)<1){const near=all.filter(b=>!b.down&&Math.abs(b.x-h.x)<.6&&Math.abs(b.y-h.y)<.6).sort((a,b)=>ids.includes(b.id)-ids.includes(a.id)||a.id-b.id);if(near.length>1){const i=near.findIndex(b=>b.id===h.id),slot=ids.includes(near[0].id)?(i%2?-1:1)*Math.ceil(i/2):i-(near.length-1)/2;st=near[0].x+slot*.95-h.x}}o.sx=(o.sx||0)+(st-(o.sx||0))*(1-Math.exp(-dt*8));o.x+=o.sx;
  const f=h.face||1,zt=mine&&!h.down?1.2+(h.id%5)*.06:((h.id%5)-2)*.22,z=o.z=o.z==null?zt:o.z+(zt-o.z)*(1-Math.exp(-dt*10)),/* own-hero-behind-ally: a standing hero of yours is drawn in front of every ally's lane, so a body on your spot never hides it */floating=h.sup&&!['cuts','flurry','leap'].includes(h.sup.st);
  // new action / new hit: counters the animation keys and the hit jolt read
  const a=h.act,na=!!a&&(o.lastAT==null||a.t<o.lastAT-1e-4);if(na)o.n++;o.lastAT=a?a.t:null;
  if((h.hurtT||0)>o.lastHurt+1e-4){o.n++;o.jolt.v+=9}o.lastHurt=h.hurtT||0;
  // h-feel2 flail: every hit limps the body for a moment; any press, a swing, a jump or a special ends it that frame
  if(o.hp!=null&&h.hp<o.hp&&!h.down){const f=flailFor(o.fl&&o.fl.f,(o.hp-h.hp)/h.maxHp,o.t,!!o.stick);if(f)o.fl={f,on:true,rd:null,press:presses[h.id],jumps:h.jumps,dir:Math.sign(h.vx)||-(h.face||1)}}o.hp=h.hp;
  if(o.fl&&o.fl.on&&(h.down||h.sup||na||h.jumps>o.fl.jumps||presses[h.id]!==o.fl.press))o.fl.on=false;
  // h-feel2 hit-stop: your swing that connected holds its struck pose for a few frames; the hero still travels and takes presses
  const struck=mine&&contact>=0&&a&&a.k==='atk'&&!(h.hurtT>0)?contact:-1;
  if(struck>=0){o.stop=HOLD[struck];o.held={...a}}else if(o.stop>0){o.stop-=realDt;if(na||!a||h.jumps>o.heldJumps)o.stop=0}
  o.heldJumps=h.jumps;const hs=o.stop>0?{...h,act:o.held}:h,pdt=o.stop>0?0:dt;
  // springs: lean into speed and acceleration, a backward jolt when hit, a squash on landing
  const lean=spring(o.lean,Math.max(-.25,Math.min(.35,Math.abs(o.vx)*.03+Math.sign(o.vx)*f*Math.max(-.15,Math.min(.15,acc*.004)))),90,dt,.6,.6);
  const jolt=spring(o.jolt,0,160,dt,.45,.7);
  if(h.ground&&!o.wasGround){o.squash.v-=5;dust(o.x,z,8)}o.wasGround=h.ground;const sq=spring(o.squash,0,260,dt,.5,.25);
  if(h.ground&&Math.abs(h.vx)>1&&!h.down){o.dustT-=dt;if(o.dustT<=0){o.dustT=.22;dust(o.x-f*.2,z,2)}}
  // falling down starts a ragdoll; getting up blends back out of it
  if(h.down&&!o.rag&&o.ready){unlimp(o);o.rag=o.stick?stickRagdoll(o,h,z):modelRagdoll(o,h);o.blend=1}
  if(!h.down&&o.rag){o.rag=null;o.blend=1;if(o.mixer)o.key=null}
  if(o.rag)o.rag.step(dt);
  o.idleT=!o.stick&&o.ready&&!a&&!h.sup&&!h.down&&clipFor(h,r)[0]==='idle'?(o.idleT||0)+dt:0;   // hero-face-camera: standing (not a gap between two swings)
  const want=o.idleT>.25?f*IDLE_CHEST-o.twist:f>0?Math.PI/2-.45:-Math.PI/2+.45;if(na)o.yaw=want;else o.yaw+=(want-o.yaw)*(1-Math.exp(-dt*14));   // UC-FACING: a move starts facing its way at once (a shot turns the hero to the boss); eased, the swing trail and hand began on the old side
  const bf=h.bf||{},look=heroLook(h,clock),fl=look.flash;
  let swing=!!(a&&(a.k==='atk'||a.k==='wave'))||!!(h.sup&&['cuts','flurry'].includes(h.sup.st));
  if(o.stick){const K=o.stick;o.ph+=dt*(2+Math.abs(o.vx)*1.75);
   // the stickman's springs: every joint angle chases its target with a little overshoot
   const T=stickPose(hs,o);if(!o.ang){o.ang={...T};for(const n in T)o.av[n]=0}
   const stiff=a||h.sup||h.hurtT>0?620:240;for(const n in T){if(n==='roll'||n==='float'){o.ang[n]=T[n];continue}const s={x:o.ang[n],v:o.av[n]};spring(s,T[n],stiff,pdt,.62);o.ang[n]=s.x;o.av[n]=s.v}
   const P=Object.assign({},o.ang);P.lean+=lean*.6-jolt;
   const y=o.y+(floating?.3+Math.sin(o.t*3)*.15:0);let pts=stickPoints(P,o.x,y,z,f,0);
   for(const n of STICK_PTS)pts[n].y+=(pts[n].y-o.y)*sq*.4;
   if(o.rag)pts=o.rag.p;else if(o.blend>0){o.blend=Math.max(0,o.blend-dt*2.5);const rp=o.lastRag;if(rp)for(const n of STICK_PTS)pts[n].lerp(rp[n],o.blend)}
   if(o.rag)o.lastRag=Object.fromEntries(STICK_PTS.map(n=>[n,o.rag.p[n].clone()]));
   if(struck>=0)contactStar([pts.n1,pts.n2,pts.f1,pts.f2],f,struck);
   if(o.fl&&o.fl.on&&!o.rag)pts=limp(o,pts,LIMP.stick,dt)||pts;
   drawStick(K,pts,f,P.wp);
   K.mat.emissive.setRGB(...fl);K.mat.transparent=look.transparent;K.mat.opacity=look.opacity;K.mat.color.set(r.col).multiplyScalar(h.down?.5:1);K.mat.color.r*=look.shade[0];K.mat.color.g*=look.shade[1];K.mat.color.b*=look.shade[2];
   _bp.copy(r.w==='fists'&&a&&a.v===2?pts.k1:pts.e1);_tp.copy(r.w==='fists'&&a&&a.v===2?pts.f1:pts.n1);if(K.wpn){K.wpn.updateMatrixWorld();_tp.set(0,WLEN[r.w]||1,0);K.wpn.localToWorld(_tp)}}
  else{o.g.position.set(o.x,o.y+(floating?.3+Math.sin(o.t*3)*.15:0),z);o.g.rotation.y=o.yaw;
   if(o.ready){
    if(o.rag){o.fin=null;unlimp(o);poseFromRagdoll(o,o.rag);o.body.rotation.set(0,0,0);o.body.scale.set(1,1,1)}
    else{unlimp(o);animate(o,hs,r,pdt);o.body.rotation.x=lean-jolt;o.body.scale.set(1-sq*.3,1+sq,1-sq*.3);if(o.fin)finPose(o,pdt);if(o.fl&&o.fl.on)limpModel(o,dt);
     if(struck>=0)contactStar(['Fist.L','Fist.R','Foot.L','Foot.R'].map(n=>o.bones[n]&&o.bones[n].getWorldPosition(new THREE.Vector3())),f,struck)}
    for(const m of o.mats){m.emissive.setRGB(...fl);const own=m.userData.own||(m.userData.own=m.color.clone());m.color.setRGB(own.r*look.shade[0],own.g*look.shade[1],own.b*look.shade[2]);m.transparent=look.transparent;m.opacity=look.opacity}
    o.tipBase.getWorldPosition(_bp);o.tip.getWorldPosition(_tp)}else swing=false}
  o.trail.m.material.opacity=mine?.6:.28;updTrail(o.trail,_bp,_tp,swing&&o.ready&&!h.down);
  o.glow.position.set(o.x,o.y+1.3,z+.6);o.glow.intensity=h.sup?8:0;
  o.me.visible=!!mine&&!h.down&&!o.rag;if(o.me.visible){o.me.position.set(o.x,(h.ground?o.y:0)+.05,z);o.me.scale.setScalar(1+.06*Math.sin(clock*5));const ex=o.me.userData.ex;for(const k in ex){ex[k].visible=k===ringStyle;if(k===ringStyle)ex[k].rotation.z+=dt*(k==='void'?-.9:k==='gold'?.5:.35)}}   // on the floor it stands on; on the walkway below while in the air
  o.shadow.position.set(o.x,.03,z);o.shadow.scale.setScalar(Math.max(.3,1-Math.max(0,o.y)*.08));o.shadow.visible=!o.rag;
  const shielded=bf.shield>0||bf.inv>0;o.bubble.visible=shielded&&!h.down;if(o.bubble.visible){o.bubble.position.set(o.x,1.35+o.y,z);const bw=1+.04*Math.sin(clock*12);o.bubble.scale.set(.62*bw,1.02*bw,.62*bw);o.bubble.material.opacity=mine?.45:.18;/* clear-view: a close faint outline, fainter on the party */o.bubble.material.color.copy(hdr(bf.inv>0?'#e2e8f0':'#ffd23f',.8))}
  if(all&&all.some(x=>x.held)&&!h.held)o.me.visible=false;   // held by the boss: the ring is only under the held one
  o.rr.visible=!!h.down;if(h.down){o.rr.position.x=o.x;o.rr.scale.setScalar(1+.1*Math.sin(clock*6));o.rr.material.opacity=.4+.5*(h.revive||0)/1.5}
  /* name-tags-float-on-boss: the tag sits just over this hero's own head bone (heads are 2.0-2.5 up); a fixed 3.5 hung it on the boss. A stickman has no bones and keeps 3.5. */let top=3.5;const hb=o.bones&&(o.bones.Head||o.bones.Neck);if(hb){hb.updateWorldMatrix(true,false);const raw=hb.matrixWorld.elements[13]-o.y+(o.bones.Head?.58:.88);o.hh=o.hh==null?raw:o.hh+(raw-o.hh)*(1-Math.exp(-dt*12));top=o.hh}const tp=_v.set(o.x,o.y+top+(h.held?.7:0),z).project(camera);o.tx=(tp.x+1)/2*innerWidth;o.ty=(1-tp.y)/2*innerHeight;o.tag.classList.toggle('cpu',!!h.cpu);o.tag.classList.toggle('me',!!mine);o.x-=o.sx}
 function stickRagdoll(o,h,z){if(!o.ang){const T=stickPose(h,o);o.ang={...T};for(const n in T)o.av[n]=0}   // a stickman first drawn already down (hero change on the defeat screen, a join) has no pose yet
  const P=stickPoints(o.ang,o.x,o.y,z,h.face||1,0),rd=new Ragdoll(P,STICK_LINKS,STICK_REACH),f=h.face||1,v=deathKick(h,f),s=Math.sign(v[0]);
  rd.kick(v,1/60,{hd:[s*1.6,2,0],ch:[s*.9,.8,0]});return rd}
 /* h-feel2: floor marks for slams and the eye beam (painted on the walkway, no glow), the order under your own hero while you stand in harm,
    a small star where your swing lands, and the flail a hit puts on any hero */
 const floorQuad=(col,op,w=1,d=1,map=null)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshBasicMaterial({color:col,map,transparent:true,opacity:op,depthWrite:false,toneMapped:false,forceSinglePass:true,side:THREE.DoubleSide}));m.rotation.x=-Math.PI/2;return m};
 const chev=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');g.strokeStyle='#fff';g.lineWidth=13;g.beginPath();g.moveTo(16,6);g.lineTo(44,32);g.lineTo(16,58);g.stroke();const t=new THREE.CanvasTexture(c);t.wrapS=THREE.RepeatWrapping;t.repeat.x=10;return t})();
 const mark={base:floorQuad('#24000a',.5),fill:floorQuad('#ff2030',.72),edgeL:floorQuad('#ffe2a0',.95),edgeR:floorQuad('#ffe2a0',.95),arrows:floorQuad('#ffe2a0',.9,ARENA*2,1.1,chev)};
 for(const k in mark){mark[k].visible=false;mark[k].renderOrder=1;scene.add(mark[k])}
 const put=(m,x,y,z,w,d=1)=>{m.visible=true;m.position.set(x,y,z);m.scale.set(w,d,1)};
 const cueEl=document.body.appendChild(document.createElement('div'));cueEl.style.cssText='position:fixed;left:0;top:0;z-index:2;pointer-events:none;display:none;font:800 16px var(--disp);letter-spacing:.08em;color:#1c0900;background:#ffd166;border:2px solid #1c0900;border-radius:5px;padding:0 9px';
 let bossWas='',sweepDir=0;
 function drawTells(S,myIds){for(const k in mark)mark[k].visible=false;const b=S.b,on=S.ph==='play'&&!S.vs,state=on?b.state:'';
  if(state!==bossWas){bossWas=state;if(state!=='sweep')sweepDir=0;const t=VIEW_TELLS[state];if(t)warn(t[0],t[1],'tell')}
  for(const t of on?floorTells(b):[]){
   if(t.kind==='sweep'){sweepDir=t.dir;const w=ARENA*2,u=Math.max(.02,Math.min(1,t.u));put(mark.base,0,.05,1,w,1.3);put(mark.fill,-t.dir*(ARENA-u*ARENA),.06,1,w*u,1.3);put(mark.arrows,0,.07,1,t.dir)}
   else{const w=t.half*2,u=t.kind==='slam'?Math.max(.05,Math.min(1,t.u)):1;put(mark.base,t.x,.05,0,w,2.4);put(mark.fill,t.x,.06,0,w*u,2.4);put(mark.edgeL,t.x-t.half,.07,0,.14,2.4);put(mark.edgeR,t.x+t.half,.07,0,.14,2.4)}}
  const me=on&&S.h.find(h=>h.id===myIds[0]),cue=me?dodgeCue(S,me,sweepDir):'',o=cue&&heroes.get(me.id);
  cueEl.style.display=o?'block':'none';
  if(o){const p=_v.set(o.x,o.y-.45,0).project(camera);cueEl.textContent=cue;cueEl.style.transform=`translate(${(p.x+1)/2*innerWidth}px,${(1-p.y)/2*innerHeight}px) translate(-50%,0)`}}
 const star=(r,col)=>{const s=new THREE.Shape();for(let i=0;i<16;i++){const a=i*Math.PI/8,q=i%2?r*.34:r*(i%4?.66:1);s[i?'lineTo':'moveTo'](Math.cos(a)*q,Math.sin(a)*q)}const m=new THREE.Mesh(new THREE.ShapeGeometry(s),new THREE.MeshBasicMaterial({color:col,transparent:true,depthTest:false,depthWrite:false,toneMapped:false}));m.renderOrder=20;return m};
 const cStar=new THREE.Group();cStar.add(star(1,'#ffb020'),star(.6,'#ffffff'));cStar.visible=false;scene.add(cStar);let cStarT=0,cStarS=1,contact=-1,realDt=0,presses={};
 function contactStar(pts,f,w){let best=null;for(const p of pts)if(p&&(!best||p.x*f>best.x*f))best=p;if(!best)return;cStar.position.copy(best);cStar.position.z+=.5;cStarS=[.24,.34,.48][w];cStarT=.12;cStar.rotation.z=Math.random()*3}
 function updContactStar(dt){cStarT-=dt;cStar.visible=cStarT>0;if(cStar.visible)cStar.scale.setScalar(cStarS*(1.35-cStarT*2.9))}
 // the flail: the ragdoll starts from the pose the hero is in, rides with the hips the sim moves, and is mixed back into the animation
 const LIMP={model:{hip:'Hips',links:RAG_LINKS,head:'Head',chest:'Torso',hands:['Fist.L','Fist.R'],feet:['Foot.L','Foot.R']},stick:{hip:'hip',links:STICK_LINKS,head:'hd',chest:'ch',hands:['n1','n2'],feet:['f1','f2']}};
 function limp(o,tgt,S,dt){const F=o.fl,f=F.f,w=flailWeight(f,o.t-f.at),hip=tgt[S.hip];if(!w){F.on=false;return null}
  if(!F.rd){const links=S.links.filter(l=>tgt[l[0]]&&tgt[l[1]]),rd=F.rd=new Ragdoll(tgt,links),s=F.dir,k=f.kick,r=()=>Math.random()-.5,extra={[S.chest]:[s*k*.6,0,0],[S.head]:[s*k*1.2,k*.4,r()*k]};
   for(const n of S.hands)extra[n]=[s*k*.5+r()*k,k*(.5+Math.random()*.6),r()*k];for(const n of S.feet)extra[n]=[s*k*.4,k*.45,r()*k*.5];
   rd.kick([0,0,0],1/120,extra);F.hip=hip.clone()}
  const rd=F.rd;_d.subVectors(hip,F.hip);F.hip.copy(hip);for(const n of rd.n){rd.p[n].add(_d);rd.q[n].add(_d)}   // travels with the hero
  if(dt>0){rd.step(dt);if(rd.p[S.hip]){rd.p[S.hip].lerp(hip,f.pin);rd.q[S.hip].copy(rd.p[S.hip])}}
  const out={};for(const n in tgt)out[n]=tgt[n].clone().lerp(rd.p[n],w);return out}
 function unlimp(o){if(!o.saved)return;for(const [b,q,p] of o.saved){b.quaternion.copy(q);if(p)b.position.copy(p)}o.saved=null}
 function limpModel(o,dt){const tgt={};for(const n of RAG_BONES)if(o.bones[n])tgt[n]=o.bones[n].getWorldPosition(new THREE.Vector3());
  const out=limp(o,tgt,LIMP.model,dt);if(!out)return;
  const aim=RAG_AIM.filter(([b,c])=>tgt[b]&&tgt[c]),was=aim.map(([b])=>o.bones[b].getWorldQuaternion(new THREE.Quaternion())),hips=o.bones.Hips;
  o.saved=aim.map(([b])=>[o.bones[b],o.bones[b].quaternion.clone(),b==='Hips'?hips.position.clone():null]);
  hips.position.copy(hips.parent.worldToLocal(out.Hips.clone()));hips.updateMatrixWorld(true);
  aim.forEach(([b,c],i)=>{const B=o.bones[b];_q2.setFromUnitVectors(_a.subVectors(tgt[c],tgt[b]).normalize(),_b.subVectors(out[c],out[b]).normalize()).multiply(was[i]);
   B.parent.getWorldQuaternion(_q3);B.quaternion.copy(_q3.invert().multiply(_q2));B.updateMatrixWorld(true)})}
 // dust: small grey puffs at the feet (running, landing)
 function dust(x,z,n){puff(x,.1,z,n)}

 // hero-select portraits: each hero rendered once, in its idle pose, by a small second renderer
 let pr=null;const portraits={};
 function portraitRig(){if(!pr){pr={r:new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true}),s:new THREE.Scene(),c:new THREE.PerspectiveCamera(28,1,.1,50)};pr.r.setSize(128,128);pr.r.outputColorSpace=THREE.SRGBColorSpace;
   pr.s.add(new THREE.HemisphereLight(0xffffff,0x332255,1.6));const d=new THREE.DirectionalLight(0xffffff,2.2);d.position.set(2,4,5);pr.s.add(d);pr.c.position.set(0,1.7,6.6);pr.c.lookAt(0,1.45,0)}return pr}
 function heroPortrait(ch){if(portraits[ch])return portraits[ch];const r=ROSTER[ch];
  if(r.stick)return portraits[ch]=Promise.resolve().then(()=>{const R=portraitRig(),k=makeStick(r),h={ch,ground:true,vx:0,face:1,hurtT:0},P=stickPose(h,{t:.3,ph:0});
   const pts=stickPoints(P,0,0,0,1,0);drawStick(k,pts,1,P.wp);k.g.rotation.y=-.5;R.s.add(k.g);R.r.render(R.s,R.c);const url=R.r.domElement.toDataURL('image/png');R.s.remove(k.g);return url});
  return portraits[ch]=loadHero(ch).then(src=>{const R=portraitRig();
  const m=SkeletonUtils.clone(src.scene);m.scale.setScalar(src.k);skinTone(m,r);m.rotation.y=.45;const mx=new THREE.AnimationMixer(m),idle=src.animations.find(c=>c.name===artOf(ch).clips.idle);if(!idle)throw new Error('no Idle clip in '+heroFile(ch));
  mx.clipAction(idle).play();mx.update(.4);R.s.add(m);R.r.render(R.s,R.c);const url=R.r.domElement.toDataURL('image/png');R.s.remove(m);return url})}


 /* projectiles, zones, summons: pooled meshes rebuilt from the state each frame */
 const pools={};
 const projGeo={orb:new THREE.SphereGeometry(.16,10,8),bolt:new THREE.SphereGeometry(.32,12,10),lance:new THREE.ConeGeometry(.12,.9,6),fire:new THREE.SphereGeometry(.26,12,10),arrow:new THREE.BoxGeometry(.04,.7,.04),
  bullet:new THREE.SphereGeometry(.09,6,6),note:new THREE.OctahedronGeometry(.2,0),flask:new THREE.SphereGeometry(.18,10,8),rocket:new THREE.CylinderGeometry(.09,.09,.6,8),comet:new THREE.IcosahedronGeometry(.28,0),
  star:new THREE.OctahedronGeometry(.18,0),wave:new THREE.TorusGeometry(.9,.09,6,24,Math.PI),shock:new THREE.BoxGeometry(.35,1.1,2.2),shard:new THREE.OctahedronGeometry(.55,0)};
 // rj-tripo-3b-dummy-clone: a Void Clone's head is props/clone-head.glb, about .8 of the projectile's units tall and centred on the hit point
 const cloneHead=new Promise(ok=>propLoad('clone-head',.8,(p,m)=>{p.position.y=-.4;p.rotation.y=-Math.PI/2;m.traverse(o=>{if(o.isMesh){o.material.emissive.set(0xffffff);o.material.emissiveMap=o.material.map;o.material.emissiveIntensity=.12}});ok(p)}));
 /* rj-tripo-6-summons: the three summons are props/summoned-turret.glb, summoned-tree.glb and shadow-clone.glb, at the height of the shapes they
    replaced. The clone arrives as a T-pose rig and never animates, so its arms are lowered once and the pose is baked into still geometry. */
 function bakeClone(p,m){p.updateMatrixWorld(true);const skins=[];m.traverse(o=>{if(o.isSkinnedMesh)skins.push(o)});if(!skins.length)throw new Error('shadow-clone.glb has no skin');
  const bones=skins[0].skeleton.bones,bone=re=>{const b=bones.find(o=>re.test(o.name));if(!b)throw new Error('shadow-clone.glb has no bone '+re);return b};
  for(const s of ['Left','Right']){const a=bone(new RegExp(s+'Arm$')),f=bone(new RegExp(s+'ForeArm$')),d=f.getWorldPosition(new THREE.Vector3()).sub(a.getWorldPosition(new THREE.Vector3())).normalize();
   const to=new THREE.Vector3(d.x,0,d.z).normalize().multiplyScalar(.42);to.y=-.91;const q=new THREE.Quaternion().setFromUnitVectors(d,to.normalize()).multiply(a.getWorldQuaternion(new THREE.Quaternion()));
   a.quaternion.copy(a.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q));p.updateMatrixWorld(true)}
  const out=new THREE.Group(),v=new THREE.Vector3();
  for(const o of skins){o.skeleton.update();const src=o.geometry.attributes.position,pos=new Float32Array(src.count*3);
   for(let i=0;i<src.count;i++){v.fromBufferAttribute(src,i);o.applyBoneTransform(i,v);v.applyMatrix4(o.matrixWorld);v.toArray(pos,i*3)}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));if(o.geometry.attributes.uv)g.setAttribute('uv',o.geometry.attributes.uv);g.setIndex(o.geometry.index);g.computeVertexNormals();
   const mt=o.material.clone();mt.color.lerp(new THREE.Color('#f43f5e'),.6);mt.emissive.set('#f43f5e');mt.emissiveMap=null;mt.emissiveIntensity=.28;mt.transparent=true;mt.opacity=.84;out.add(new THREE.Mesh(g,mt))}
  const box=new THREE.Box3().setFromObject(out),k=2.5/(box.max.y-box.min.y),c=box.getCenter(new THREE.Vector3());out.scale.setScalar(k);out.position.set(-c.x*k,-box.min.y*k,-c.z*k);return out}
 const summonSrc={},summonReady={};
 function summonModel(k){const g=new THREE.Group(),name={turret:'summoned-turret',treant:'summoned-tree',clone:'shadow-clone'}[k];
  summonSrc[k]||=new Promise(ok=>propLoad(name,{turret:1.15,treant:2.7,clone:2.5}[k],(p,m)=>{if(k==='clone')return ok(bakeClone(p,m));m.traverse(o=>{if(o.isMesh){o.castShadow=true;o.material.emissive.set(0xffffff);o.material.emissiveMap=o.material.map;o.material.emissiveIntensity=.12}});summonReady[k]=p;ok(p)}));
  summonSrc[k].then(p=>{const q=p.clone();if(k==='turret')g.userData.body=q;g.add(q);markDirty()});return g}
 /* rj-tripo-9-projectiles: an arrow or a rocket in flight is props/arrow.glb or props/rocket.glb, centred on the hit point and nosed along +Y
    (the arrow file is modelled point down, so it is turned over; props/flask.glb is not nosed, it tumbles). The pack effect stays round it as the trail. */
 const shotSrc={};for(const [k,len,flip] of [['arrow',1.15,1],['rocket',.95,0],['flask',.72,0]])shotSrc[k]=new Promise(ok=>propLoad(k,len,(p,m)=>{p.position.y=-len/2;const q=new THREE.Group();q.add(p);if(flip)q.rotation.x=Math.PI;
  m.traverse(o=>{if(o.isMesh){o.material.emissive.set(0xffffff);o.material.emissiveMap=o.material.map;o.material.emissiveIntensity=.2}});ok(q)}));
 function shotModel(k){const g=new THREE.Group();shotSrc[k].then(p=>{g.add(p.clone());markDirty()});return g}
 function voidHead(){const g=new THREE.Group();cloneHead.then(p=>{g.add(p.clone());markDirty()});return g}
function pooled(kind,make){const P=pools[kind]||(pools[kind]={list:[],n:0});if(P.n<P.list.length)return P.list[P.n++];const m=make();scene.add(m);P.list.push(m);P.n++;return m}
 const shardMat=new THREE.MeshStandardMaterial({color:0x6d28d9,emissive:0x7c3aed,emissiveIntensity:3,metalness:.3,roughness:.2});
 const summonFalls=createSummonFalls({scene,loader:stage?loader:{load(){}},ready:summonReady,floor:ragFloor,box:[-ARENA-1,ARENA+1,-3.8,3],puff,coarse,dirty:markDirty,
  tint:mt=>{mt.color.lerp(new THREE.Color('#f43f5e'),.6);mt.emissive.set('#f43f5e');mt.emissiveMap=null;mt.emissiveIntensity=.28;mt.transparent=true;mt.opacity=.84}});globalThis.__sbfFalls=summonFalls;
 function drawProjs(S,dt,client){const summonsNow=[];
  for(const k in pools)pools[k].n=0;
  for(const p of S.p){let [k,x,y,z,col,vx,vy,vz,t,sc]=p;
   // fair-warning: a boss shot cannot hurt in its first half second, so it looks harmless then: small, pale, growing; a short flash when it goes live
   const young=p[10]==='boss'&&p[14]!=null&&p[14]<.6?.3+.7*(p[14]/.6):1;if(p[10]==='boss'&&p[14]>=.6&&p[14]<.72&&!liveFlash.has(p[12])){liveFlash.add(p[12]);fx.spawn('flare',x,y,z,{scale:1.4})}
   if(client){p[1]+=vx*dt;p[2]+=vy*dt;p[3]+=vz*dt;if(k==='shard'){p[8]+=dt;const fall=1.25;if(p[8]>fall-.45)p[2]=22*(1-Math.min(1,(p[8]-(fall-.45))/.45))+.5}x=p[1];y=p[2];z=p[3];t=p[8]}
   if(k==='shard'){const r=pooled('shardRing',()=>ringMesh('#ff7a1a',1.15));r.position.set(x,.04,0);r.visible=t>-.05;r.material.opacity=.4+.4*Math.sin(S.t*25);
    if(t>-.05)fx.attach('pr'+p[12],'circle.fire',x,.1,0,{scale:2.2});if(t>1.25-.45)fx.attach('p'+p[12],projFx(p),x,y,0,{scale:3,noDecals:1});continue}   // UC-SBF11: Hovl Meteor falling onto a Hovl fire circle
   if(k==='wave'&&vy===0&&y<1){const m=pooled('shock',()=>new THREE.Mesh(projGeo.shock,new THREE.MeshBasicMaterial({color:new THREE.Color(1.4,.8,4),toneMapped:false,transparent:true,opacity:.85,blending:THREE.AdditiveBlending})));m.position.set(x,.55,0);m.scale.y=(1+.15*Math.sin(S.t*30))*young;m.material.opacity=young<1?.25:.85;m.visible=true;
    // polish shockring-colour: a ring wears the colour its attack sends (Star Slam gold, Event Horizon orange); purple stays the default shock wave
    if(col&&m.userData.col!==col){m.userData.col=col;m.material.color.copy(hdr(col,1.6))}fx.attach('p'+p[12],projFx(p),x,.3,0,{scale:2.4*young});continue}
   // UC-SBF11: a projectile IS its pack effect; the boss's hoops and clone heads keep their shape too, because the shape is the tell
   fx.attach('p'+p[12],projFx(p),x,y,z,{scale:(sc||1)*(p[10]==='boss'?3:2.2)*young,noDecals:1,dir:[vx,vy,vz]});
   if(k==='arrow'||k==='rocket'){const m=pooled('shot_'+k,()=>shotModel(k));m.position.set(x,y,z);m.scale.setScalar(sc||1);if(vx||vy||vz)m.quaternion.setFromUnitVectors(UP,_a.set(vx,vy,vz).normalize());m.visible=true;continue}   // rj-tripo-9-projectiles
   if(k==='flask'&&p[10]!=='boss'){const m=pooled('shot_flask',()=>shotModel('flask'));m.position.set(x,y,z);m.scale.setScalar(sc||1);m.rotation.z=-1.4*x;m.visible=true;continue}   // rj-tripo-10-leftovers: Brew's flask turns end over end as it flies
   if(p[10]!=='boss'&&k!=='shard'){   // RJ 12-18: "hard to see his projectile": every hero shot gets a hot white core, a coloured halo and a streak, drawn over the boss
     const c=pooled('hcore'+col,()=>{const g=new THREE.Group(),mk=(geo,col2,op,add)=>{const q=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:col2,toneMapped:false,transparent:true,opacity:op,depthTest:false,depthWrite:false,blending:add?THREE.AdditiveBlending:THREE.NormalBlending}));q.renderOrder=40;return q};
      g.add(mk(new THREE.SphereGeometry(.2,12,10),hdr('#ffffff',5),1,false));g.add(mk(new THREE.SphereGeometry(.45,12,10),hdr(col,3),.5,true));
      const tail=mk(new THREE.CylinderGeometry(.3,0,2.4,10,1,true),hdr(col,3),.55,true);tail.position.y=-1.2;g.add(tail);return g});
     c.position.set(x,y,z);c.scale.setScalar(sc||1);c.visible=true;if(vx||vy||vz)c.quaternion.setFromUnitVectors(UP,_a.set(vx,vy,vz).normalize())}
    if(!(p[11]==='hoop'||p[11]==='clone'))continue;
   // clone-heads: a Void Clone is a shaded horned head that stays upright and faces the player (it was a flat pale hexagon)
   if(p[11]==='clone'){const h=pooled('voidhead',voidHead);h.position.set(x,y,z);h.scale.setScalar(sc||1);h.rotation.set(0,.3*Math.sin(S.t*1.7+x),.08*Math.sin(S.t*2.3+x));h.visible=true;continue}
   const m=pooled('p_'+k+col,()=>new THREE.Mesh(projGeo[k]||projGeo.orb,new THREE.MeshBasicMaterial({color:hdr(col,k==='bolt'?4:3),toneMapped:false})));
   m.position.set(x,y,z);m.scale.setScalar((sc||1)*young);m.visible=true;if(!m.material.userData.pl){m.material.userData.pl=1;m.material.transparent=true}m.material.opacity=young<1?.25:1;   // one rule for every shot: pale until it can hurt
   if(k==='wave')m.rotation.set(0,0,vx>0?-Math.PI/2:Math.PI/2);else m.quaternion.setFromUnitVectors(UP,_a.set(vx,vy,vz).normalize())}
  for(const z of S.z){const [k,x,w,t,dur,col]=z;
   if(k==='wall'){const m=pooled('wall'+col,()=>new THREE.Mesh(new THREE.BoxGeometry(1,4,2.4),new THREE.MeshBasicMaterial({color:hdr(col,1.6),transparent:true,opacity:.14,toneMapped:false,depthWrite:false,blending:THREE.AdditiveBlending})));
    m.position.set(x,2,0);m.scale.set(w*.6,1+.05*Math.sin(S.t*14),1);m.material.opacity=.14*Math.min(1,t);m.visible=true}
   else{const m=pooled('zone'+k,()=>{const q=new THREE.Mesh(new THREE.PlaneGeometry(1,3),new THREE.MeshBasicMaterial({color:hdr(col||'#86efac',1.4),transparent:true,opacity:.3,toneMapped:false,depthWrite:false,blending:THREE.AdditiveBlending}));q.rotation.x=-Math.PI/2;return q});
    m.position.set(x,.06,0);m.scale.set(w,1,1);m.material.opacity=(.2+.12*Math.sin(S.t*6))*Math.min(1,t);m.visible=true}}
  for(const s of S.m){const [k,x,t,own,sface]=s;const owner=S.h.find(h=>h.id===own),col=owner?ROSTER[owner.ch].col:'#fff',seen={k,x,t,own,px:x,py:0,pz:.6,ry:0};summonsNow.push(seen);
   if(k==='turret'){const m=pooled('turret',()=>summonModel('turret'));if(owner&&m.userData.at!==own+':'+x){m.userData.at=own+':'+x;m.userData.face=Math.sign(x-owner.x)||owner.face||1}if(sface)m.userData.face=sface;   /* the turret turns to whatever it is shooting at */if(m.userData.body)m.userData.body.rotation.y=(m.userData.face||1)*Math.PI/2;m.position.set(x,0,.5);m.visible=true;seen.ry=(m.userData.face||1)*Math.PI/2}
   if(k==='treant'){const m=pooled('treant',()=>summonModel('treant'));
    m.position.set(x,0,-1.2);m.rotation.z=Math.sin(S.t*5)*.12;m.visible=true}
   if(k==='clone'){const m=pooled('clone',()=>summonModel('clone'));
    m.position.set(x+Math.sin(S.t*9+x)*.4,Math.abs(Math.sin(S.t*7+x))*.8,.6);m.rotation.y=S.t*12;m.visible=true;seen.px=m.position.x;seen.py=m.position.y}}
  summonFalls.frame(summonsNow,dt,S.ph==='play');
  for(const k in pools){const P=pools[k];for(let i=P.n;i<P.list.length;i++)P.list[i].visible=false}}

 /* UC-SBF11: the pack effects that live with the fight's state (fx/fx.json "map" names each one) */
 const fxT={},fxAct={};let lastS=null;
 const every=(k,p,dt)=>{fxT[k]=(fxT[k]??0)-dt;if(fxT[k]<=0){fxT[k]=p;return true}return false};
 function projFx(p){const M=fx.doc&&fx.doc.map;if(!M)return null;const boss=p[10]==='boss',id=boss?(M.proj['boss:'+p[0]+(p[11]?':'+p[11]:'')]||M.proj['boss:'+p[0]]):M.proj['hero:'+p[0]];
  if(!id)throw new Error('no fx for projectile '+p[0]+' '+p[10]+' '+p[11]);return id.replace('<el>',p[10])}
 const handOf=(h,o)=>{if(o&&o.tip&&o.ready){o.tip.getWorldPosition(_tp);return _tp.clone()}return new THREE.Vector3(h.x+(h.face||1)*.7,h.y+1.6,.3)};
 function packFrame(S,dt){lastS=S;const M=fx.doc&&fx.doc.map;if(!M){fx.update(dt);return}
  const b=S.b,H=headW(),hp=new THREE.Vector3(H.x,H.y-4,H.z+5),rs=r=>(Math.random()*2-1)*r;
  if(S.ph==='play'){
   // statuses on the boss tick as their element's pack hit (map.status)
   const st=Object.keys(b.fz||{}).filter(k=>b.fz[k]>0);if(b.marks>0)st.push('mark');if(b.corrode>0)st.push('corrode');
   for(const k of st){const id=M.status[k];if(!id)throw new Error('no fx for status '+k);if(every('st'+k,.4,dt))fx.spawn(id,hp.x+rs(5),hp.y+rs(5),hp.z,{scale:M.scale.status})}
   if((b.hole||0)>0)fx.attach('hole',M.boss.blackHole,hole.position.x,hole.position.y,hole.position.z,{scale:M.scale.hero*b.hole});
   if((b.wall||0)>0&&every('wall',.45,dt))fx.spawn(M.boss.shieldWall,rs(5),H.y-8+rs(4),(b.z??BOSS_Z)+7,{scale:M.scale.boss});
   if((b.nova||0)>0&&every('nova',.25,dt))fx.spawn(M.boss.novaZone,novaZone.position.x+rs(4),.12,0,{scale:M.scale.zone*1.4});
   if(b.beam&&every('bf',.12,dt))fx.spawn(M.boss.beamFloor,b.beam[1],.2,0,{scale:M.scale.hero});
   if((b.eye||0)>.5&&every('eye',.3,dt))fx.spawn(M.boss.eyeGlow,eyeGlow.position.x,eyeGlow.position.y,eyeGlow.position.z,{scale:M.scale.boss});
   if(b.state==='intro'&&every('intro',.25,dt))fx.spawn(M.boss.intro,rs(8),.2,-10,{scale:M.scale.boss});
   if(b.state==='dying'&&every('die',.3,dt))fx.spawn(M.boss.death,rs(6),H.y-6+rs(6),H.z+4,{scale:M.scale.bossBig});
   // zones and summons (map.zones / map.summons): their pack effect replays while they last
   for(const z of S.z){const [k,x,w,t,dur,col,el]=z,id=M.zones[k];if(!id)throw new Error('no fx for zone '+k);
    if(every('z'+k+x,k==='wall'?.22:.55,dt))fx.spawn(id.replace('<el>',el||'phys'),x+rs(w*.4),k==='wall'?.4+Math.random()*3.2:.12,0,{scale:M.scale.zone*(k==='wall'?.8:Math.max(1,Math.min(3,w/3)))})}
   for(const m of S.m){const [k,x]=m,id=M.summons[k];if(!id)throw new Error('no fx for summon '+k);if(every('m'+k+x,.6,dt))fx.spawn(id,x,k==='treant'?2.4:k==='turret'?.8:1.4,k==='treant'?-1.2:.5,{scale:M.scale.hero*(k==='treant'?.9:.8)})}
   // heroes: a shot or spell starts at the hand; a super keeps its element around the hero
   for(const h of S.h){const r=ROSTER[h.ch],a=h.act,prev=fxAct[h.id];
    if(a&&(a.k==='shoot'||a.k==='cast'||a.k==='wave')&&!(a.k==='shoot'&&r.el==='phys')/* hawk-pale-slab-on-back: phys.cast is a sword slash, not drawn for a shot */&&(prev==null||a.t<prev-1e-4)){const p=handOf(h,heroes.get(h.id));fx.spawn(M.hero.castStart.replace('<el>',r.el),p.x,p.y,p.z,{scale:M.scale.hero*.8,axis:[h.face||1,0,0]})}
    fxAct[h.id]=a?a.t:null;
    if(h.sup&&every('sup'+h.id,.35,dt))fx.spawn(M.hero.superAura.replace('<el>',r.el),h.x+rs(.6),h.y+1+Math.random()*1.2,.3,{scale:M.scale.hero*.8})}}
  fx.update(dt)}
 /* UC-SBF12: a special's own recipe (map.specials), its anchors resolved from the latest fight state */
 /* rj-chain-5: a landed string plays its hero's own effect and follow-through (fx.json map.finishers). A hero with no entry yet is one not authored yet. */
 function finisher(a){const M=fx.doc&&fx.doc.map;if(!M||!lastS)return;const [hero,k]=MOVE_NAMES.get(a[0]),F=M.finishers[hero];if(!F)return;
  const h=lastS.h.find(h=>h.id===a[6]),o=heroes.get(a[6]);if(!h||!o||ROSTER[h.ch].n!==hero)return;
  o.fin={b:F[k].body,t:0};special(h.id,null,hero+' '+k,h.face,F[k].fx)}
 function finPose(o,dt){const b=o.fin.b,u=(o.fin.t+=dt)/b.d;if(u>=1){o.fin=null;o.body.rotation.y=0;return}
  const w=Math.sin(Math.PI*u),e=u*u*(3-2*u);o.body.rotation.x+=(b.lean||0)*w;o.body.rotation.y=(b.spin||0)*Math.PI*2*e;
  o.body.scale.x*=1+(b.wide||0)*w;o.body.scale.z*=1+(b.wide||0)*w;o.body.scale.y*=1+(b.tall||0)*w}
 function special(id,s,src,face,own){const M=fx.doc&&fx.doc.map;if(!M||!lastS)return;const h0=lastS.h.find(h=>h.id===id);if(!h0)return;const r=ROSTER[h0.ch],key=src||r.n+'.'+s,rec=own||M.specials[key];   // src: the ability that really fired, when a mod moved it onto another hero
  if(!rec)throw new Error('no effect recipe for special '+key);
  const me=()=>lastS.h.find(h=>h.id===id)||h0,chest=h=>new THREE.Vector3(h.x,h.y+1.3,.2);
  const cast=face<0?-1:face>0?1:(h0.face||1);   // the facing the sim cast it with (event arg 4): its direction is committed there, so the fan, sweep and 'front' read this, not the live facing
  fx.recipe(rec.map(st=>({...st,s:(st.s||1)*(String(st.at).startsWith('boss')?(lastS.vs?M.scale.hero*.4:M.scale.boss):M.scale.hero)})),(at,k)=>{const h=me(),f=cast,H=headW(),up=lastS.h.filter(o=>!o.down);
   if(lastS.vs&&String(at).startsWith('boss')){const T=new Map(lastS.vs.h.map(v=>[v[0],v[1]])),mine=T.get(id),shot=(lastS.p||[]).some(p=>p[13]===id),foe=lastS.h.filter(o=>o.id!==id&&T.get(o.id)!==mine&&!(lastS.vs.h.find(v=>v[0]===o.id)||[])[7]&&(!shot||((o.x-h.x)*f>0&&Math.abs(o.x-h.x)<14))).sort((a,b)=>Math.abs(a.x-h.x)-Math.abs(b.x-h.x))[0];   // team versus: what aimed at the boss lands on the nearest foe (a homing hit reaches either side, versus.js vsHurt); while this hero has a shot in flight it lands where the shot goes, on the nearest foe AHEAD in its 14 of range (vsShoot flies straight along the facing), never on one behind the hero
    const x=foe?foe.x:h.x+f*5,y=foe?foe.y:h.y;return[new THREE.Vector3(x,at==='bossTop'?y+4:at==='bossGround'?.1:y+1.3,0)]}
   switch(at){case 'hero':return[chest(h)];case 'tip':return[handOf(h,heroes.get(id))];case 'front':return[new THREE.Vector3(Math.max(-ARENA,Math.min(ARENA,h.x+f*(k??5))),1.2,0)];
    case 'ground':return[new THREE.Vector3(h.x,.1,0)];case 'boss':return[new THREE.Vector3(H.x,H.y-4,H.z+5)];case 'bossTop':return[H.clone()];case 'bossGround':return[new THREE.Vector3(0,.1,-2.5)];
    case 'ally':{const o=lastS.h.filter(o=>o.id!==id&&!o.down).sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)[0]||h;return[chest(o)]}
    case 'team':return(up.length?up:[h]).map(chest);case 'clones':return[-3,0,3].map(x=>new THREE.Vector3(x,1.3,.6));case 'sky':return[new THREE.Vector3(h.x,30,0)];
    default:throw new Error('unknown fx anchor '+at)}},cast)}

 /* fx events */
 const V=(x,y,z)=>new THREE.Vector3(x,y,z);
 // screen blood (chainsaw upgrade): YOUR hero's big close hits put blood on the lens at the hit's screen point, spread around it
 let mineNow=[],sawSparkT=0;const lensP=new THREE.Vector3();
 function lensAt(x,y,z,power,spread,n=1,o){lensP.set(x,y,z).project(camera);const u=(lensP.x+1)/2,v=(lensP.y+1)/2;
  for(let i=0;i<n;i++){const s=i?spread:spread*.25;lens.splat(Math.min(.97,Math.max(.03,u+(Math.random()-.5)*s*2)),Math.min(.97,Math.max(.03,v+(Math.random()-.5)*s*2)),i?power*.7:power,o)}}
 function lensMist(x,y,z,power,spread){lensP.set(x,y,z).project(camera);lens.mist(Math.min(.98,Math.max(.02,(lensP.x+1)/2+(Math.random()-.5)*spread)),Math.min(.98,Math.max(.02,(lensP.y+1)/2+(Math.random()-.5)*spread)),power)}
 // UC-SBF24 (finale hitch): the boss decal of a hit (a ray cast on the boss, ~10 ms measured on the kill frame) is taken one hit per frame instead of all in the frame the event arrives, so the kill's own
 // blood, shower and death effects do not land in one frame. A queue longer than 6 is drained at once so a crowded fight never lags behind.
 const goreQ=[];let goreFr=0;function goreEv(ev){if(ev[0]==='tx')goreQ.push([goreFr,ev]);else gore.play(ev)}
 function goreDrain(){goreFr++;let n=goreQ.length>6?goreQ.length:1;while(n-->0&&goreQ.length&&goreQ[0][0]<goreFr)gore.play(goreQ.shift()[1])}   // an event is taken the frame AFTER it arrived
 let holdOn=false;
 function play(ev){if(holdOn&&(ev[0]==='b'||ev[0]==='z'||ev[0]==='f'))return;if(ev[0]==='cs'||ev[0]==='cp'||ev[0]==='cf'){coins.event(ev);return}if(ev[0]==='mh'){mobs.event(ev);return}if(ev[0]==='k')contact=Math.max(contact,contactWeight(ev[1],ev[2]));goreEv(ev);cin.event(ev);bossAnim.event(ev);proj.event(ev);snd.event(ev);const [k,...a]=ev;
  if(k==='saw'){const [id,st,x,y]=a,h=lastS&&lastS.h.find(o=>o.id===id),now=performance.now();
   if(now-sawSparkT>70){sawSparkT=now;fx.spawn('spark',x,y,-.4,{tint:h?ROSTER[h.ch].col:'#ffd27a'})}
   if(mineNow.includes(id)){lensMist(x,y,-.6,.3+.18*st,.18+.12*st);const p=[0,.05,.1,.22,.4][st]||0;if(Math.random()<p)lensAt(x,y+3,-.6,.55+.15*st,.3+.12*st,st>=4?2:1,{grace:false,avoid:true})}   // aimed above the cut: the spray flies up at the lens
   return}
  if(k==='gb'){if(mineNow.includes(a[0]))lensAt(a[2],a[3],-.6,a[1]>=1?1.2:.85,a[1]>=1?.45:.3,a[1]>=1?3:2);return}
  if(k==='ab'&&a[1]===2&&mineNow.includes(a[0]))setTimeout(()=>{const H=headW();lensAt(H.x,H.y-5,H.z+6,1.3,.5,4)},750);   // a super's finisher lands ~0.75 s after the cast
  if(k==='b'){const p=bossAt(a[0],a[1],a[2]);burst(p.x,p.y,p.z,a[3],a[4],a[5],a[6],1,-6,a[7])}
  else if(k==='z')zap(bossAt(a[0],a[1],a[2]),bossAt(a[3],a[4],a[5]),a[6],a[7],a[8],a[9]);
  else if(k==='ab')special(a[0],a[1],a[5],a[4]);
  else if(k==='bm'){const b=fxBeams[fbI++%fxBeams.length];b.use(a[9]||'laser.red');b.setColor(a[6]);b.setAB(V(a[0],a[1],a[2]),V(a[3],a[4],a[5]),a[7]);b.userData.t=a[8]||.4;b.userData.w=a[7];
   // UC-SBF13: a boss beam marked 'eyes' (Lance Charge, Collapse) is fed from the boss's eyes / beam source to its start
   if(a[10]==='eyes'&&bodyRig.cur)for(const p of bodyRig.beamPoints(_eyes)){const f=fxBeams[fbI++%fxBeams.length];f.use(a[9]||'laser.red');f.setColor(a[6]);f.setAB(p.clone(),V(a[0],a[1],a[2]),a[7]*.6);f.userData.t=a[8]||.4;f.userData.w=a[7]*.6}}
  else if(k==='tx'){if(MOVE_NAMES.has(a[0]))finisher(a);if(/ joined the fight$/.test(a[0])&&(document.body.classList.contains('cin-intro')||document.body.classList.contains('cin-fly'))){}else if(shownTx(a)){if(MOVE_NAMES.has(a[0]))moveCall(a[0],a[4]);else floatText(a[0],a[1],a[2],a[3],a[4],a[5])}}
  else if(k==='crit'){if(!mine(a[0]))return;const h=lastS&&lastS.h.find(o=>o.id===a[0]);if(!dmgPool.some(d=>d._on&&d.textContent==='CRITICAL!'))/* crit-word-once: allies critting together stacked up to six words; one at a time, every number still shows */{/* critical-word-on-boss-chest: smaller, at body height, on the side away from the boss (the boss stands at x 0) */const hx=h?h.x:a[1],e=floatText('CRITICAL!',hx,h?(h.y||0)+1.2:a[2],0,'#ff3d6e',coarse?15:19,'crit');if(e){e._side=hx>0?1:-1;e._hid=a[0]}}flashT=Math.max(flashT,.07)}   // UC-SBF28 2: every crit: the big number with a pop and a flash (cinema.js adds the beat, at most one per 3 s)
  else if(k==='w'){if(a[1]==='rises from the void'||a[1]==='THE MEGA BOSS RISES')return;if(a[2]==='tell'||a[2]==='stage'||mine(a[3]))warn(a[0],a[1],a[2])}   // the boss intro's own name card (cinema.js) says this; drawn twice they stacked over the projector disc
  else if(k==='s'){const n=a[0],now=performance.now();if(!sndLast[n]||now-sndLast[n]>40){sndLast[n]=now;const h=lastS&&lastS.h.find(o=>o.id===a[1]);sfx.play(n,{who:h&&ROSTER[h.ch].n,boss:lastS&&lastS.b&&lastS.b.id})}}
  // voices-mf: ['vo', heroId, kind, delay s] -> that hero's gendered recording at its own pitch; a kind its gender has no recording for stays silent
  else if(k==='vo'){const h=lastS&&lastS.h.find(o=>o.id===a[0]);if(!h)return;const n=ROSTER[h.ch].n,v=VOICE[n];if(!v)throw new Error('voices.js has no voice for '+n);
   const key=voiceKey(v.g,a[1]);if(!BANK[key])return;const go=()=>sfx.play(key,{rate:v.p,who:n});if(a[2])setTimeout(go,a[2]*1000);else go()}
  else if(k==='k'){shake=Math.max(shake,(reduce?.3:1)*a[0]);if(a[2]!=null)bodyRig.flinch(a[2])}   // boss-hitreact: a third arg is the weight of a hit on the boss
  else if(k==='f'){flashT=Math.max(flashT,a[0]);const H=headW();fx.spawn('flare',H.x,H.y-4,H.z+5,{scale:fx.doc?fx.doc.map.scale.boss:5})}
  else if(k==='r')fx.spawn('ring',a[0],.15,0,{tint:a[1],scale:Math.max(1,a[2])})}   // Hovl Hit 19 circle bomb, in the attack's colour

 /* frame */
 const atm=createAtmos({renderer,scene,camera,composer,grade,sky,coarse,reduce,STAGES,mists,key,hemi,rimL,rimR,fill,heroLight,voidGlow,voidClip,ROSTER});
 // intro-disc-vs-hud: the pixel height the intro's top lane takes (boss bar, then the name card under it, cinema.js placeCard), so the disc hangs under it
 const introLane=()=>{const bar=document.getElementById('bossbar'),card=document.querySelector('#cinema .cinCard');let y=bar?bar.getBoundingClientRect().bottom:0;if(card&&card.textContent){y+=6+card.offsetHeight;if(document.getElementById('cinema').classList.contains('showName'))y=Math.max(y,card.getBoundingClientRect().bottom)}return y};   // intro-disc-name-overlap-vharaxis-800: the card can sit lower than the bar (index.html pins it at top:106px on short screens), so the lane ends at the card's real bottom
 const proj=createProjector({scene,camera,lane:introLane,deck,W,D_FRONT,D_BACK,coarse,reduce,loader:stage?loader:{load(){}},prewarm:()=>markDirty()});globalThis.__sbfProjector=proj;
 // the title flight's hero crew (cinema.js beat 'crew'): showcase heroes made once when the flight asks, prewarmed, dropped when it ends
 let crew=null;
 function loadCrew(ids){return Promise.all(ids.map(ch=>showcaseHero(ch))).then(list=>{crew=list.map((h,k)=>{const holder=new THREE.Group();holder.add(h.group);holder.visible=false;scene.add(holder);return {ch:ids[k],h,holder}});
  return prewarm(crew.map(m=>m.holder),false)})}
 function dropCrew(){if(!crew)return;for(const m of crew){scene.remove(m.holder);if(m.h.dispose)m.h.dispose()}crew=null}
 const cin=createCinema({camera,CAM,reduce,coarse,headW,bossSpan,atm,loadBoss,loadCrew,mine:id=>!mineNow.length||mineNow.includes(id)});globalThis.__sbfCinema=cin;globalThis.__sbfAtmos=atm;
 let clock=0,hook=null;   // hook: select3d.js draws its own frame in this scene while a select screen is up
 // UC-SBF24 1: while the boss dies (snapshot b.state 'dying', never in team versus) gore runs at FULL: the boost goes on for the whole sequence and off when the fight leaves 'play'
 // (results). It rides the snapshot, so every client of a room does it. At Options 0 the boost is inert (goremeter.getGore keeps 0): nothing to splat, no sound.
 // The screen blood of the finale (coordinator 12-11: "the coins are the payoff and must read"): a few BIG bursts on the left and right edges and along the top, never in the
 // band where the hero and the coins are (FIN_BAND: the middle half across, the lower middle up the screen). A top splat over that band sheds no drips, so nothing runs down
 // into it. World gore (sprays, wounds, gore sounds) stays full. shot_finale.py measures the band's lens coverage (must stay under 15 %).
 const FIN_BAND=[.25,.75,.12,.62];   // u0,u1,v0,v1 of the screen (v up) kept mostly clear
 const FIN_BURSTS=[[.08,'L'],[.45,'R'],[.9,'T'],[1.45,'L'],[2.05,'R'],[2.75,'T']];   // [s after the death, where]
 let finT=-1;
 function finBurst(where){const r=Math.random;
  for(let i=0;i<3;i++){let u,v;
   if(where==='L'){u=.02+r()*.12;v=.2+r()*.75}else if(where==='R'){u=.86+r()*.12;v=.2+r()*.75}else{u=.05+r()*.9;v=.87+r()*.1}
   const overBand=u>FIN_BAND[0]-.05&&u<FIN_BAND[1]+.05;
   lens.splat(u,v,1.5,{grace:false,drips:where==='T'&&overBand?0:1})}}
 function finaleStep(S,dt,myIds){const on=finaleRule(S);setFinale(on);
  if(!on){finT=-1;return}
  if(finT<0){finT=0;for(const t of FIN_SOUNDS)t[2]=0;for(const b of FIN_BURSTS)b[2]=0}finT+=dt;
  if(myIds.length)for(const b of FIN_BURSTS)if(finT>=b[0]&&!b[2]){b[2]=1;finBurst(b[1])}
  for(const t of FIN_SOUNDS)if(finT>=t[0]&&!t[2]){t[2]=1;sfx.play(t[1])}}
 globalThis.__sbfFinBand=FIN_BAND;
 const FIN_SOUNDS=[[0,'saw_gore'],[.5,'down'],[1.1,'saw_gore'],[1.9,'hurt'],[2.6,'saw_gore']];
 function render(S,dt,{myIds=[],client=false,press={}}={}){const rdt=dt;asClient=client;realDt=rdt;presses=press;shed(perf.frame(rdt,document.hidden));if(crew)dropCrew();showPlats(S.ph!=='select'&&(S.vs?S.vs.st:S.b&&S.b.id)||null,S.ph!=='select'&&!S.vs&&S.pl||null);fadePlats(S,dt,myIds);if(!hook&&S.ph==='play')adaptRes(rdt);if(!hook)dt=cin.scale(S,dt);clock+=dt;const wdt=dt*WORLD_SPEED;   // pacing: effects, particles and scenery follow the world's speed; heroes (drawn from sim positions, their own swings at full speed) keep dt
  finaleStep(S,rdt,myIds);   // UC-SBF24
  if(hook){if(lens.on)lens.clear();hook(dt,clock);return}
  // heroes
  const seen=new Set();
  for(const h of S.h){seen.add(h.id);let o=heroes.get(h.id);if(o&&o.ch!==h.ch){dropHero(h.id);o=null}o=o||makeHero(h);drawHero(h,o,dt,clock,myIds.includes(h.id),S.h,myIds)}
  contact=-1;updContactStar(rdt);
  vsFrame(S);   // team versus: a ring-out hero is hidden until it respawns; the respawn pads
  for(const id of [...heroes.keys()])if(!seen.has(id))dropHero(id);
  mineNow=myIds;coins.frame(S,rdt,myIds);saws.frame(S,dt,myIds);   // chainsaw upgrade
  snd.frame(S,myIds);   // h-sound: music bed, jump/land efforts, pad rumble
  drawMobs(S.mb,dt,S.h);
  // boss
  const b=S.b;if(client&&S.ph==='play')b.st+=rdt;
  drawTells(S,myIds);
  const br=Math.sin(clock*1.3);
  {const want=b.state==='intro'&&!S.vs,m0=boss.mats&&boss.mats[0];if(m0&&want!==!!m0.clippingPlanes){for(const m of boss.mats){m.clippingPlanes=want?[bossClipPlane]:null;m.needsUpdate=true}}}   // the intro: the boss rises out of the floor, whatever is below the deck is cut off (it hung upside down under the floor edge)
  bossRoot.position.z=b.z??BOSS_Z;boss.pivot.position.y=(b.rise??REST)+br*.25;for(const q of mists){q.t.offset.x+=q.sp*wdt*6;q.t.offset.y+=q.sp*wdt*2}(scene.userData.spinners||[]).forEach(c=>c.rotation.y+=wdt*1.5);boss.pivot.rotation.set((b.lean||0)+(b.flash>0?.02:0),b.yaw||0,Math.sin(clock*.7)*.02);boss.pivot.scale.set(1,1+br*.006,1);boss.pivot.position.x=0;boss.pivot.position.z=0;
  {const held=!S.vs&&S.h.some(x=>x.held);if(held!==holdOn){holdOn=held;if(held)gore.hold()}}   // colossus hold: the boss stays solid; for the length of the hold no new bursts/decals/shards, the old ones are cleared, the held hero is drawn on top
  if(b.id&&!S.vs){bossAnim.update(b,bossDef(b.id),S.h,dt);const h0=headW();bossAnim.applyRoot(boss.pivot);bossShift.copy(headW()).sub(h0)}else bossShift.set(0,0,0)   // UC-SBF29 (bossanim.js): offsets on top of the sim's rise / lean / yaw
  if(S.ph==='end'&&S.win){boss.pivot.position.set(innerWidth>innerHeight?-15:0,REST-2,0);boss.pivot.rotation.set(.3,.3,.14)}   // br-victory-next: the beaten boss, slumped, stays in the picture behind the victory card
  if(b.id&&curId===b.id&&!S.vs)bossDmg.frame(b,boss.mats,dt);   // UC-SBF30 1: the damage levels, drawn at every gore level
  const frozen=(b.fz&&(b.fz.freeze>0||b.fz.tstop>0));
  // UC-SBF6 step 6-7: no glow while fighting; it shows only while something is burning or a super fires
  const burning=!!(b.fz&&b.fz.burn>0);
  // final pass 2026-12-10: an 8 s burn (Ember's Inferno) at glow 2-2.5 under bloom .8 washed the whole boss orange-white for its length
  // (polish/out/final/inferno_before); the burn reads from its fire effects and the ember light (atmos.js), so the body glows less and blooms little
  const glow=burning?1.1+Math.sin(clock*8)*.25:b.state==='nova'?Math.min(2.5,b.st*1.2):.3;
  // aaa-super-whiteout: the Sunset Colosseum takes the same cap (.15) and its sun core is gold, not white, so the boss is never a silhouette on a white disc
  // seraph-washout: a stage whose sky already sits above the bloom threshold caps it (STAGES bloomCap); at .8 a super bloomed Heaven's Gate to 21-27 % white pixels
  // for its whole length (polish/tools/seraph_probe.py; cap .15 -> max 3.7 %, .3 -> 7.8 %)
  const bloomTo=Math.min(b.state==='nova'||(b.hole||0)>0||S.h.some(h=>h.sup)?.4:burning?.15:0,(STAGES[b.id]&&STAGES[b.id].bloomCap)??1);
  bloom.strength+=(bloomTo-bloom.strength)*Math.min(1,dt*4);
  if(b.id)setBoss(b.id);setStage(S.ph==='select'||!b.id?'void':b.id);tickStage(dt);boss.pivot.visible=S.ph!=='select'&&curId===b.id&&!S.vs;
  showDummy(b.n==='TRAINING DUMMY',b);
  for(const m of boss.mats){m.emissiveIntensity=b.flash>0?1.5:frozen?.4:glow*Math.min(1,curGlow);m.color.setScalar(b.flash>0?1:frozen?1.6:1)}
  if(b.col&&b.col!==beamCol){beamCol=b.col;sweepBeam.setColor(b.col);teleLine.setColor(b.col);novaBeam.setColor(b.col);eyeBeams2.forEach(x=>x.setColor(b.col))}
  aura.intensity=(b.phase>2?110:b.phase>1?70:40)*(1+.2*br);
  // UC-SBF13: pose the rig from the sim (bossbody.js), then every boss laser starts at the measured eyes / beam source
  bodyRig.pose(b,S.h,dt,clock,bossAnim);const E=bodyRig.beamPoints(_eyes);
  const H=headW();if(E[0])eyeGlow.position.copy(E[0]);eyeGlow2.visible=E.length>1;if(E[1])eyeGlow2.position.copy(E[1]);eyeGlow.material.opacity=E.length?Math.min(1,b.eye||0):0;   // no model bound yet: nothing to glow
  eyeGlow.scale.setScalar(.45*(b.state==='nova'?1+Math.min(2.6,b.st*1.4):1));eyeGlow2.scale.copy(eyeGlow.scale);
  // UC-SBF8: the Knight's Shield Wall shows as a shimmering hex barrier in front of the boss
  wallShell.visible=(b.wall||0)>0;if(wallShell.visible){wallShell.position.set(0,H.y-8,(b.z??BOSS_Z)+6);wallShell.material.opacity=.22+.1*Math.sin(clock*9);wallShell.rotation.y+=dt*.4}
  frostShell.position.set(0,H.y-5,(b.z??BOSS_Z)+3);frostShell.material.opacity=frozen?.18+.05*Math.sin(clock*4):0;frostShell.material.color.setRGB(b.fz&&b.fz.tstop>0?.95:.5,b.fz&&b.fz.tstop>0?.95:.85,1);
  [[teleLine,tele2],[sweepBeam,sweep2],[novaBeam,nova2]].forEach(([one,two])=>{one.visible=false;two.visible=false});
  E.forEach((e,i)=>{const n=E.length;   // two eyes share the beam's width; the sim still decides where it lands
   if(b.tele!=null)(i?tele2:teleLine).setAB(e,_b.set(b.tele,0,0),.06,.5+.5*Math.sin(clock*40));
   if(b.beam&&b.beam[0]==='sweep')(i?sweep2:sweepBeam).setAB(e,_b.set(b.beam[1],0,0),b.beam[2]/Math.sqrt(n));
   if(b.beam&&b.beam[0]==='nova')(i?nova2:novaBeam).setAB(e,_b.set(b.beam[1],0,0),(b.beam[2]+Math.sin(clock*50)*.15)/Math.sqrt(n),.55)});
  novaZone.material.opacity=b.nova||0;novaZone.position.x=(b.side||1)*(ARENA+1)/2;
  hole.visible=(b.hole||0)>0;if(hole.visible){hole.rotation.z+=dt*6;hole.scale.setScalar(Math.max(.01,b.hole));}
  if(b.state==='intro'&&Math.random()<.4)shake=Math.max(shake,.25);
  placeTags();   // tags-clutter: after every hero has its screen spot, no two name tags overlap; stacked-tag-lands-on-boss-face: and after the boss is posed, so the face box is this frame's
  drawProjs(S,dt,client);goreDrain();gore.frame(S,wdt);
  updParts(wdt);updSparks(dt);packFrame(S,wdt);bolts.forEach(x=>{if(x.visible){x.userData.t-=wdt;if(x.userData.t<=0)x.visible=false}});
  fxBeams.forEach(x=>{if(x.visible){x.userData.t-=wdt;if(x.userData.t<=0)x.visible=false}});
  for(let i=pulses.length-1;i>=0;i--){const p=pulses[i];p.t+=wdt;const u=p.t/p.dur;p.m.scale.setScalar(.2+u*p.r);p.m.material.opacity=.8*(1-u);if(u>=1){scene.remove(p.m);pulses.splice(i,1)}}
  updText(wdt);updWarn(dt)
  // camera follows the team a little and shakes on impacts
  let mx=0;if(S.h.length)mx=S.h.reduce((s,h)=>s+h.x,0)/S.h.length*.25;
  shake*=Math.pow(.004,dt);const [sx,sy]=camShake(shake/2,.35);
  cin.frame(S,dt,rdt,{mx,sx,sy,client,sidePad});proj.frame(S,rdt);heroLight.position.x=mx;if(quality||DETAIL==='low')atm.off();else atm.update(S,rdt,cin.state);   // UC-SBF27 5: the director frames inside the side padding the HUD reserves
  {const me=S.h.find(h=>myIds.includes(h.id)),o=me&&heroes.get(me.id);let hp=null;if(o){lensP.set(o.x,(o.y||0)+1.3,0).project(camera);hp=[(lensP.x+1)/2,(lensP.y+1)/2]}lens.frame(rdt,hp)}   // the lens dries; your hero's window first
  renderer.toneMappingExposure=1.05+(flashT>0?.18:0);flashT-=dt;gatedRender()}
// UC-SBF25 5: the screen blood's three shaders link the first time the lens is used, and that was the first cut in a fight (~130 ms, measured
// 2026-12-11). Behind the title they link once: an off-screen mist (no pixel lands), drawn this frame, cleared by the next title frame.
 let lensWarm=false;
 function titleSpin(dt){clock+=dt;if(lens.on)lens.clear();if(hook){if(lens.on)lens.clear();hook(dt,clock);return}if(!lensWarm){lens.mist(-5,-5,1);if(lens.on){lens.frame(0,null);lensWarm=gateStats.lensWarm=true}}const fl=cin.flightPlan(dt);setStage(fl?fl.stage:'void');showPlats(fl&&fl.beat==='boss'?fl.boss:null);
  const showB=!fl||!!fl.boss;if(!fl||fl.boss)setBoss(fl?fl.boss:'colossus');boss.pivot.visible=showB;bossRoot.position.z=BOSS_Z;
  if(showB){bossDmg.rest(boss.mats);boss.pivot.position.set(0,fl?fl.rise:REST+Math.sin(clock*1.3)*.25,0);boss.pivot.scale.set(1,1,1);boss.pivot.rotation.set(0,fl?fl.yaw:Math.sin(clock*.3)*.2,0);for(const m of boss.mats){m.emissiveIntensity=fl?.12:.3;m.color.setScalar(1)}}
  if(crew){if(!cin.state.flight||!cin.state.flight.on)dropCrew();else for(const m of crew){const c=fl&&fl.crew&&fl.crew.find(q=>q.ch===m.ch);m.holder.visible=!!c;if(c){m.holder.position.set(c.x,c.y,c.z);m.holder.rotation.y=c.yaw;m.h.update(dt,clock)}}}
  for(const id of [...heroes.keys()])dropHero(id);for(const k in pools)pools[k].list.forEach(m=>m.visible=false);[teleLine,sweepBeam,novaBeam,...eyeBeams2].forEach(x=>x.visible=false);hole.visible=false;novaZone.material.opacity=0;frostShell.material.opacity=0;eyeGlow.material.opacity=0;
  cin.titleCamera(dt,fl)||(camera.position.set(0,CAM.y,CAM.z),camera.lookAt(0,CAM.ly,CAM.lz),cin.titleAtmos(dt));updParts(dt);updSparks(dt);fx.update(dt);gatedRender()}
 /* select3d.js (UC-SBF15): the hero and boss carousels are drawn inside this scene, with this stage, boss, hero builder and post stack.
    setHook(f) hands the frame to f(dt,clock); setHook(null) gives it back to the fight. */
 function showcaseHero(ch){const r=ROSTER[ch];
  // lobby.js walks these too: update(dt,t,run) blends idle and run, emote() plays the hero's cast once (a stick figure floats up for it)
  if(r.stick){const k=makeStick(r),h={ch,ground:true,vx:0,face:1,hurtT:0};let emT=0;return Promise.resolve({group:k.g,emote(){emT=1.4},strike(){emT=.5},flinch(){emT=.4},update(dt,t,run){h.vx=run?7:0;emT=Math.max(0,emT-(dt||0));h.sup=emT>0?{st:'emote',t}:null;const P=stickPose(h,{t,ph:0});drawStick(k,stickPoints(P,0,0,0,1,0),1,P.wp)}})}
  return loadHero(ch).then(src=>{const o={g:new THREE.Group(),ch},C=artOf(ch).clips;dressHero(o,src,r);const idle=o.acts[C.idle];if(!idle)throw new Error('no Idle clip in '+heroFile(ch));idle.play();
   const runA=o.acts[C.run],emA=o.acts[C.cast]||o.acts[C.super],atkA=o.acts[ARMED.has(r.w)?C.slash:C.punch]||emA,hitA=o.acts[C.hit]||emA;if(!runA)throw new Error('no run clip in '+heroFile(ch));let cur=idle,emT=0;
   const to=a=>{if(a===cur)return;a.reset().setEffectiveWeight(1).fadeIn(.15).play();cur.fadeOut(.15);cur=a};
   const once=a=>{if(!a)return;a.setLoop(THREE.LoopOnce,1);a.clampWhenFinished=true;if(a===cur)a.stop();to(a);a.reset().play();emT=Math.min(1.1,a.getClip().duration)};
   return {group:o.g,update(dt,t,run){if(emT>0)emT-=dt;else to(run?runA:idle);o.mixer.update(dt)},
    emote(){if(!emA)return;emA.setLoop(THREE.LoopOnce,1);emA.clampWhenFinished=true;to(emA);emA.reset().play();emT=Math.min(2.5,emA.getClip().duration)},
    strike(){once(atkA)},flinch(){once(hitA)},dispose(){o.mixer.stopAllAction()}}})}
 const showcase={THREE,scene,camera,composer,tree:{mergeStatic:(p,o)=>mergeStatic(p,o,null,true),freezeStatic},   // tree: polish/tools/tree_look.py applies the merges to a ?nomerge scene mid-page, to compare the same frame before and after
  draw:()=>gatedRender(),   // select3d/shop3d draw through the shader gate too
  bloom,STAGES,CAM,heroLight,hemi,key,
  setHook(f){hook=f;if(!f)return;dropCrew();drawMobs([],0);showPlats(null);atm.off();for(const id of [...heroes.keys()])dropHero(id);for(const k in pools)pools[k].list.forEach(m=>m.visible=false);
   [teleLine,sweepBeam,novaBeam,...eyeBeams2,wallShell,hole].forEach(x=>x.visible=false);novaZone.material.opacity=0;frostShell.material.opacity=0;eyeGlow.material.opacity=0;warnEl.style.opacity=0;for(const k in mark)mark[k].visible=false;cStar.visible=false;cueEl.style.display='none';bossWas='';cin.endIntro()},   // a boss intro's name card and captions do not outlive the fight (they showed over the lobby)
  setStage,tickStage,setBoss,loadBoss,boss,bossRoot,showcaseHero,loader,loadClip,retargetClip,get hook(){return hook},tickFx(dt){updParts(dt);updSparks(dt);fx.update(dt);updText(dt)},get bossId(){return curId},get bossGlow(){return curGlow}};
 return {platNow:()=>platId,faceRect:()=>faceNow,lens,limp:id=>!!heroes.get(id)?.fl?.on,setDrain:v=>{drain=v},mobScreen:(x,y)=>{_v.set(x,y,MOB_Z).project(camera);return [(_v.x+1)/2*innerWidth,(1-_v.y)/2*innerHeight]},guardScreen:id=>{const a=mobs.pipTop(id);if(!a)return null;_v.set(...a).project(camera);return [(_v.x+1)/2*innerWidth,(1-_v.y)/2*innerHeight]},showcase,render,play,titleSpin,loaded,loadBoss,holdFetch,loadHero,prewarm,heroPortrait,audio,AC,music,rumble,warn,replayIntro:()=>cin.replayIntro(),endIntro:()=>cin.endIntro(),introDue:()=>cin.introDue(),setSidePad:v=>{sidePad=v;resize()},setRing:k=>{ringStyle=k},sparks:sparkPool,cam:camera}}   /* sparks, cam: read by polish/tools/spark_probe.py (green-star-burst) */
