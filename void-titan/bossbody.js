// UC-SBF13: a boss fights with its body. The six boss models are Meshy rigs (Mixamo bone names, rigged 2026-12-09 from the
// static models; polish/NIGHT_2026-12-09.md), and this file poses them every frame from what the sim says the boss is doing:
//   - BossAnchors: where the eyes / beam source / hands / mouth are (bosses/anchors.json, every point measured on the model, see
//     polish/tools/boss_anchor_shot.py). An anchor rides the skinned vertex nearest to it, so it moves exactly as the surface does.
//   - BossBody: the procedural pose - breathing, the head tracking the heroes, an anticipation rear before every attack, and the
//     arms: a hand slam (rear, strike the walkway where the sim's b.body says, recover) and the Grab (reach, hold the victim, throw).
//     Arms are placed with a two-bone IK in world space (axis-free: Meshy's bone axes differ per rig); the hips lunge forward when
//     the walkway is out of reach. The sim decides where a hand lands; this file only draws the arm going there.
import * as THREE from 'three';

const V=()=>new THREE.Vector3(),_q=new THREE.Quaternion(),_q2=new THREE.Quaternion(),_a=V(),_b=V(),_c=V(),_d=V(),_e=V();
const BONES=['Hips','Spine','Spine1','Spine2','Neck','Head','RightShoulder','LeftShoulder','RightArm','RightForeArm','RightHand','LeftArm','LeftForeArm','LeftHand'];
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
/* Per-rig limits on the procedural arm pose (final pass 2026-12-10, from looking at out/bossbody frames). Side keys: '-1' = the model's
   Right arm, '1' = its Left arm (BossBody.bind side()). open = how far the arm swings outward in the rear (x the 0.5 rad default);
   rear = how high the hand is raised before a slam (x 0.85 arm length up; the rest of the reach goes forward instead);
   reach = how far the acting hand travels toward its goal (1 = all the way).
   - champion '1': its cape is skinned to the left arm, so a wide or high left arm lifts the cape like a sheet: the left arm stays low.
   - sovereign '-1': the sword fist; at full opening the blade swung out past the stage edge: half the opening, a lower rear. */
// - champion slam: the cape is skinned to BOTH arms (seen: raising either arm lifts it, a forward reach stands it up like a wall), so its
//   Star Slam is struck with the staff arm ('-1') whichever side the sim picks, and that arm only goes 35 % of the way: the long staff
//   carries the mace head down to the walkway while the shoulder barely moves. The sim still says where the blow lands (b.body x).
const POSE={champion:{slamArm:'-1','-1':{reach:.35},'1':{open:.15,rear:.25}},sovereign:{'-1':{open:0,rear:.6}}};
const lim=(id,s,k)=>{const p=POSE[id]&&POSE[id][s];return p&&p[k]!=null?p[k]:1};
const armOf=(id,body)=>{const p=POSE[id];return String(p&&p.slamArm&&body[0]==='slam'?p.slamArm:body[1])};

/* The measured points of one boss model. Each point rides the triangle of the skinned mesh nearest to it (three vertex indices and
   barycentric weights) plus the small rest offset from that triangle, so it follows the surface under it in any pose. */
export class BossAnchors{
 constructor(def,root){const mesh=[];root.traverse(o=>{if(o.isSkinnedMesh)mesh.push(o)});
  if(mesh.length!==1)throw new Error('boss model should have one skinned mesh, found '+mesh.length);
  this.mesh=mesh[0];this.def=def;this.root=root;this.pts={};
  // measure in the model's own space: lift it out of the scene for a moment (the pivot it hangs from may be mid-flight or squashed)
  const parent=root.parent,keep=[root.position.clone(),root.quaternion.clone(),root.scale.clone()];if(parent)parent.remove(root);
  root.position.set(0,0,0);root.quaternion.identity();root.scale.set(1,1,1);root.updateMatrixWorld(true);
  const g=this.mesh.geometry,pos=g.attributes.position,n=pos.count,rest=[];
  for(let i=0;i<n;i++){this.mesh.getVertexPosition(i,_a);rest.push(this.mesh.localToWorld(_a).clone())}
  root.position.copy(keep[0]);root.quaternion.copy(keep[1]);root.scale.copy(keep[2]);if(parent)parent.add(root);root.updateMatrixWorld(true);
  const idx=g.index?g.index.array:[...Array(n).keys()],tri=new THREE.Triangle(),cp=V(),bary=V();
  for(const [k,v] of Object.entries(def.points)){const P=V().fromArray(v.p);let best=null,bd=1e9;
   for(let t=0;t<idx.length;t+=3){tri.set(rest[idx[t]],rest[idx[t+1]],rest[idx[t+2]]);tri.closestPointToPoint(P,cp);const d=cp.distanceToSquared(P);if(d<bd){bd=d;best=t}}
   const d=Math.sqrt(bd);if(d>.08)throw new Error(`anchor ${k} is ${d.toFixed(3)} from the model surface: anchors.json does not match the model`);
   tri.set(rest[idx[best]],rest[idx[best+1]],rest[idx[best+2]]);tri.closestPointToPoint(P,cp);tri.getBarycoord(cp,bary);
   this.pts[k]={v:[idx[best],idx[best+1],idx[best+2]],w:bary.toArray(),off:P.clone().sub(cp)}}
  this.beam=def.beam.map(k=>{if(!this.pts[k])throw new Error('beam source '+k+' is not an anchor');return k})}
 has(k){return !!this.pts[k]}
 // world position of an anchor in the current pose (bones must be up to date)
 world(k,out=V()){const p=this.pts[k];if(!p)throw new Error('no anchor '+k);out.set(0,0,0);
  for(let j=0;j<3;j++){this.mesh.getVertexPosition(p.v[j],_d);out.addScaledVector(_d,p.w[j])}this.mesh.localToWorld(out);
  _e.copy(p.off).applyMatrix4(_m3.copy(this.root.matrixWorld).setPosition(0,0,0));return out.add(_e)}}
const _m3=new THREE.Matrix4();

/* The procedural pose of the current boss. bind() once per model, pose() every frame after the pivot is placed. */
export class BossBody{
 constructor(url='bosses/anchors.json'){this.doc=null;this.ready=fetch(url).then(r=>{if(!r.ok)throw new Error('anchors.json: HTTP '+r.status);return r.json()}).then(d=>{this.doc=d;return d});
  this.cur=null;this.state={hit:0,hitSide:1,yaw:0,pitch:0,ant:0,lastState:'',stT:0,arm:{'-1':0,'1':0},lunge:0}}
 bind(id,root){if(!this.doc)throw new Error('BossBody.bind before anchors.json loaded');const def=this.doc.bosses[id];if(!def)throw new Error('no anchors for boss '+id);
  const b=root.userData.body;if(b){this.cur=b;return b}
  const bones={};root.traverse(o=>{if(o.isBone){const k=o.name.replace(/^mixamorig:?/,'');if(BONES.includes(k))bones[k]=o}});
  for(const k of ['Hips','Head','RightArm','RightForeArm','RightHand','LeftArm','LeftForeArm','LeftHand'])if(!bones[k])throw new Error(id+' rig has no '+k+' bone');
  // the rigs differ in spine bones (Vharaxis has only Spine1): the lowest one bends, the highest one breathes
  const sp=['Spine','Spine1','Spine2'].filter(k=>bones[k]);if(!sp.length)throw new Error(id+' rig has no spine bone');
  bones.Low=bones[sp[0]];bones.Chest=bones[sp[sp.length-1]];
  const rest={};for(const [k,o] of Object.entries(bones))rest[k]={q:o.quaternion.clone(),p:o.position.clone()};
  // UC-SBF29 1a: the secondary chains (Meshy's Bone_NNN: capes, wings, tails, hair) and how deep each bone sits in its chain
  const extra=[];root.traverse(o=>{if(!o.isBone||!/^Bone_\d+$/.test(o.name))return;let d=0,p=o.parent;while(p&&p.isBone&&/^Bone_\d+$/.test(p.name)){d++;p=p.parent}extra.push([o,d,o.quaternion.clone()])});
  const anchors=new BossAnchors(def,root);
  const side=s=>{const n=s<0?'Right':'Left';return {s,arm:bones[n+'Arm'],fore:bones[n+'ForeArm'],hand:bones[n+'Hand'],anchor:'hand'+(s<0?'R':'L')}};
  this.cur=root.userData.body={id,root,bones,rest,anchors,extra,arms:{'-1':side(-1),'1':side(1)}};return this.cur}
 beamPoints(out=[]){const c=this.cur;out.length=0;if(!c)return out;for(const k of c.anchors.beam)out.push(c.anchors.world(k));return out}
 point(k,out){return this.cur.anchors.world(k,out)}

 /* b: the boss in the snapshot; heroes: S.h; pivot: the group the model hangs from (its world frame is the boss's frame) */
 flinch(w){const st=this.state,a=[.3,.55,1][w]??.3;if(a>st.hit){st.hit=a;st.hitSide=-st.hitSide}}   // w: 0 light, 1 medium, 2 heavy
 pose(b,heroes,dt,clock,anim=null){const c=this.cur;if(!c)return;const B=c.bones,st=this.state,R=c.root;   // anim: bossanim.js BossAnim (UC-SBF29)
  for(const [k,o] of Object.entries(B))if(c.rest[k]){o.quaternion.copy(c.rest[k].q);o.position.copy(c.rest[k].p)}
  for(const [o,,q] of c.extra)o.quaternion.copy(q);
  R.updateWorldMatrix(true,true);
  // the boss's own frame in the world: right (lateral), up, forward (toward the walkway)
  const q=R.getWorldQuaternion(_q2),right=V().set(1,0,0).applyQuaternion(q),up=V().set(0,1,0).applyQuaternion(q),fwd=V().set(0,0,1).applyQuaternion(q),scale=R.getWorldScale(V()).x;
  // anticipation: every attack opens with a rear (chest back, arms open) for half a second; a lean back from the sim adds to it
  if(b.state!==st.lastState){st.lastState=b.state;st.stT=0}st.stT+=dt;
  const attacking=b.state&&!['idle','intro','dying','stag'].includes(b.state);
  const antT=attacking?Math.max(1-smooth(.35,.75,st.stT),0):0,antL=Math.max(0,-(b.lean||0))/.15,antA=anim?anim.B.ant:0;   // UC-SBF29 2: the rear lasts the whole telegraph
  st.ant+=(Math.min(1,Math.max(antT,antL,antA))-st.ant)*Math.min(1,dt*8);
  if(anim)anim.bones(B,right,up,fwd,rot,c.extra);   // UC-SBF29: before the arm IK, so a hand still lands where the sim says
  const body=b.body||null,stag=b.state==='stag',dying=b.state==='dying';
  // breathing: the chest rises and falls; faster and deeper in a later phase
  const br=Math.sin(clock*(b.phase>2?2.1:1.4));
  rot(B.Chest,right,-.03*br-.22*st.ant+(stag?.12*Math.sin(clock*18):0));
  // a slam or a grab bends the spine toward the hand; the hips lunge when the walkway is out of reach
  let bend=0,lunge=0;
  if(body){const [k,,ph,u]=body;bend=k==='slam'?(ph===0?-.18*smooth(0,.5,u)+.48*smooth(.82,1,u):ph===1?.3:.3*(1-u)):(ph===0?.35*smooth(0,.6,u):ph===1?.3:.3*(1-u))}
  rot(B.Low,right,bend);
  // boss-hitreact (view only, additive, never touches the sim): a hit snaps the head back and recoils the chest and shoulders, then eases out
  st.hit*=Math.exp(-dt*7);const hit=st.hit>.01?st.hit:0;if(hit){rot(B.Chest,right,-.2*hit);rot(B.Head,right,-.5*hit);rot(B.Head,up,st.hitSide*.3*hit);for(const s of ['-1','1'])rot(c.arms[s].arm,fwd,c.arms[s].s*-.22*hit)}
  // head: track the hand's target while an arm acts, else the team; nod with the breath
  let tx=0,ty=0;if(body){tx=body[4];ty=body[5]}else{const up2=(heroes||[]).filter(h=>!h.down),rx=R.getWorldPosition(_c).x;   // UC-SBF29 1: the head tracks the NEAREST hero
   if(up2.length){tx=up2.reduce((a,h)=>Math.abs(h.x-rx)<Math.abs(a.x-rx)?h:a).x;ty=1+(up2.find(h=>h.x===tx).y||0)}}
  const hp=B.Head.getWorldPosition(_a),to=_b.set(tx,ty,0).sub(hp),lx=to.dot(right),ly=to.dot(up),lz=Math.max(.1,to.dot(fwd));
  const yaw=Math.max(-.6,Math.min(.6,Math.atan2(lx,lz))),pitch=Math.max(-.2,Math.min(.55,Math.atan2(-ly,Math.hypot(lx,lz))-.35));
  st.yaw+=(yaw-st.yaw)*Math.min(1,dt*4);st.pitch+=(pitch-st.pitch)*Math.min(1,dt*4);
  if(B.Neck)rot(B.Neck,up,st.yaw*.4);rot(B.Head,up,dying?0:st.yaw*.6);rot(B.Head,right,(dying?-.4:st.pitch*.45-.25*st.ant)+.015*br);
  // arms
  for(const s of ['-1','1']){const A=c.arms[s],acting=body&&armOf(c.id,body)===s;st.arm[s]+=((acting?1:0)-st.arm[s])*Math.min(1,dt*(acting?14:5));
   // idle and anticipation: the arms open outward a little with the breath and a lot in the rear
   rot(A.arm,fwd,A.s*(.06+.03*br+.5*lim(c.id,s,'open')*st.ant*(acting?0:1)));}
  if(body){const s=armOf(c.id,body),A=c.arms[s],w=st.arm[s];
   const S0=A.arm.getWorldPosition(V()),reach=S0.distanceTo(A.fore.getWorldPosition(_a))+A.fore.getWorldPosition(_a).distanceTo(A.hand.getWorldPosition(_b));
   const goal=this.armGoal(body,S0,reach,right,up,fwd,A.s,clock,lim(c.id,s,'rear'));
   // lunge: how far the shoulder must come forward so the hand reaches the walkway
   const need=Math.max(0,S0.distanceTo(goal)-.97*reach);lunge=Math.min(need,.3*reach)*w;
   if(lunge>1e-4){const hp0=B.Hips.parent.worldToLocal(B.Hips.getWorldPosition(_c).addScaledVector(fwd,lunge));B.Hips.position.copy(hp0);B.Hips.updateMatrixWorld(true)}
   const S1=A.arm.getWorldPosition(V()),handRest=A.hand.getWorldPosition(V()),T=handRest.lerp(goal,w*lim(c.id,s,'reach'));ik(A,S1,T,_d.copy(right).multiplyScalar(A.s).addScaledVector(up,-.6).addScaledVector(fwd,-.8))}
  if(dying)this.limp(c,dt,up,fwd);else c.rag=0;
  st.lunge=lunge;R.updateWorldMatrix(false,true)}

 /* burn-down 12-17, the boss ragdolls when it is beaten: every joint from the spine out is a damped pendulum that lets go a beat after
    the one before it, so the body folds, the head drops and the arms fall and swing before they hang. View only; the sim still sinks it. */
 limp(c,dt,up,fwd){const B=c.bones,t=c.rag=(c.rag||0)+Math.min(dt,.05),down=V().set(0,-1,0);
  const bow=V().copy(up).multiplyScalar(.45).addScaledVector(fwd,.9).normalize(),nod=V().copy(down).multiplyScalar(.55).addScaledVector(fwd,.85).normalize();
  const fall=(bone,child,to,amount,delay,freq,damp)=>{if(!bone)return;const u=t-delay;if(u<=0)return;
   const w=amount*(1-Math.exp(-damp*u)*(Math.cos(freq*u)+damp/freq*Math.sin(freq*u)));
   bone.updateWorldMatrix(true,true);
   const d=child?child.getWorldPosition(V()).sub(bone.getWorldPosition(V())).normalize():V().set(0,1,0).applyQuaternion(bone.getWorldQuaternion(new THREE.Quaternion()));
   const turn=new THREE.Quaternion().setFromUnitVectors(d,to),part=new THREE.Quaternion().slerp(turn,Math.min(1.12,w));
   const world=bone.getWorldQuaternion(new THREE.Quaternion()).premultiply(part),par=bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
   bone.quaternion.copy(par.multiply(world));bone.updateWorldMatrix(false,true)};
  fall(B.Low,B.Head,bow,.42,0,3.2,1.5);
  fall(B.Chest,B.Head,bow,.4,.12,3.6,1.5);
  fall(B.Head,null,nod,.62,.28,4.6,1.3);
  for(const [s,a] of [['-1',.05],['1',.2]]){const A=c.arms[s];
   fall(A.arm,A.fore,down,.97,a,4.4,1.25);fall(A.fore,A.hand,down,.93,a+.16,5.6,1.15)}}

 /* where the acting hand goes, in world units, from the sim's [kind, side, phase, u, x, y] */
 armGoal(body,S0,reach,right,up,fwd,side,clock,rear=1){const [k,,ph,u,x,y]=body,floor=V().set(x,.4,0);
  if(k==='slam'){const high=V().copy(S0).addScaledVector(up,reach*.85*rear).addScaledVector(right,side*reach*.25*rear).addScaledVector(fwd,-reach*.3*rear+reach*.5*(1-rear));
   if(ph===0)return u<.82?high:high.lerp(floor,smooth(.82,1,u));   // rear and hold high, then strike in the last part of the tell
   return floor}   // phase 1 impact, phase 2 recover (the arm weight falls back to rest)
  const hold=V().set(x,y+1.1,-.5);
  if(ph===0){const over=V().set(x,y+2,-.8);return over}   // reaching over the walkway, palm above the shadow
  if(ph===1)return hold.add(_e.set(Math.sin(clock*9)*.15,Math.sin(clock*13)*.1,0));   // holding: the victim struggles
  if(ph===2)return hold.add(_e.set(Math.sign(x||1)*4*u,3*u,0));   // throw: swing outward and up
  return floor}}   // closed on nothing: the hand hits the walkway

/* rotate a bone about a WORLD axis by angle, keeping its children attached */
function rot(bone,axis,angle){if(!bone||!angle)return;bone.getWorldQuaternion(_q);const pq=bone.parent.getWorldQuaternion(new THREE.Quaternion());
 _q.premultiply(new THREE.Quaternion().setFromAxisAngle(axis,angle));bone.quaternion.copy(pq.invert().multiply(_q));bone.updateMatrixWorld(true)}
/* turn a bone so the direction from it to `from` points to `to` (world) */
function aim(bone,from,to){const p=bone.getWorldPosition(_c),d0=_a.copy(from).sub(p).normalize(),d1=_b.copy(to).sub(p).normalize();if(d0.lengthSq()<1e-8||d1.lengthSq()<1e-8)return;
 bone.getWorldQuaternion(_q);_q.premultiply(new THREE.Quaternion().setFromUnitVectors(d0,d1));const pq=bone.parent.getWorldQuaternion(new THREE.Quaternion());bone.quaternion.copy(pq.invert().multiply(_q));bone.updateMatrixWorld(true)}
/* two-bone IK in world space: shoulder S, target T, the elbow bends toward `pole` */
function ik(A,S,T,pole){const E=A.fore.getWorldPosition(V()),H=A.hand.getWorldPosition(V()),a=S.distanceTo(E),c=E.distanceTo(H);
 const dir=V().copy(T).sub(S),d=Math.max(Math.abs(a-c)+1e-3,Math.min(dir.length(),(a+c)*.999));dir.normalize();
 const cosA=Math.max(-1,Math.min(1,(a*a+d*d-c*c)/(2*a*d))),perp=V().copy(pole).addScaledVector(dir,-pole.dot(dir));if(perp.lengthSq()<1e-8)perp.set(0,-1,0);perp.normalize();
 const elbow=V().copy(S).addScaledVector(dir,cosA*a).addScaledVector(perp,Math.sqrt(1-cosA*cosA)*a),Tc=V().copy(S).addScaledVector(dir,d);
 aim(A.arm,E,elbow);aim(A.fore,A.hand.getWorldPosition(V()),Tc)}
