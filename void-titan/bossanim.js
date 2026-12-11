// UC-SBF29: the boss reads as alive and dangerous (polish/UC_BOSSANIM.md). The six bosses are Meshy rigs with no fight clips, so
// every beat here is procedural, layered on top of bossbody.js (which already breathes, tracks heads, rears and drives the arms):
//   - BossAnim.update() + applyRoot(): offsets for the boss pivot (lateral repositioning, rise and dip, pitch / yaw / roll, squash and stretch),
//     added by view.js after it places the pivot from the sim (b.rise, b.lean, b.yaw);
//   - BossAnim.bones(): extra bone turns applied inside BossBody.pose() BEFORE the arm IK, so a slam or grab hand still lands
//     exactly where the sim says (spine twist, hip weight shift, shoulders, head, the secondary Bone_* chains: capes, wings, tails).
// Everything reads the snapshot's boss (state, st, phase, hp, fz, body, tele, beam) and the fx events, which guests also have
// (UC-SBF29 2a): there is no sim change. No three.js import, so the timing table can be tested against the sim in node.

/* how far the extra arm swing goes per rig: the champion's cape is skinned to both arms (bossbody.js POSE), so its arms barely move */
const ARM={champion:.3};
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};

/* The boss's speed exactly as sim.js updBoss computes it (b.spd is not in the snapshot): phase, the boss's def.spd, chill, root. */
export function spdOf(b,def){const f=b.fz||{};return (b.phase>2?1.35:b.phase>1?1.15:1)*((def&&def.spd)||1)*(f.chill>0?.75:1)*(f.root>0?.8:1)}
const lvlOf=(b,def)=>((def&&def.stars)||5)+(b.phase||1)-1;

/* UC-SBF29 2: when each attack strikes, in sim seconds of b.st, read from sim.js ATTACKS / SIG (the line is named per entry).
   t0: the first strike (the end of the telegraph); gap: later pulses (volley shots, hoops, meteors, rings); sus: how long a
   sustained strike is held (beams, pulls, the wall); t2: a second big strike (the Gravity Well implodes); cyc: the strike repeats
   every cyc seconds (Lance Charge). sim:false = the sim has NO telegraph before this attack's first effect (it spawns at st 0), so
   the view's wind-up is a short summon gesture and the strike is that gesture's release; bossanim.test.mjs checks every sim:true
   entry against the sim's own strike moment.                                                                                  */
export const TIMING={
 sweep:    {t0:(s)=>1.0/s, sus:(s)=>1.5/s},                    // sweep: tele 1.0/b.spd, dur 1.5/b.spd
 brood:    {t0:()=>.8},                                         // brood: spawnMobs at st > .8
 volley:   {t0:(s)=>.6/s, gap:(s)=>.3/s},                       // volley: a shot at .6/b.spd + k*gap, gap .3/b.spd
 shock:    {t0:(s)=>.9/s},                                      // shock: tele .9/b.spd
 starfall: {t0:()=>.35, sim:false},                             // starfall: shards spawn at st 0 and fall
 nova:     {t0:()=>1.9, sus:()=>1.3},                           // nova: tele 1.9, dur 1.3 (not scaled by spd)
 blackhole:{t0:()=>.4, sus:()=>3.8, sim:false},                 // blackhole: the pull starts at .4, the hole grows from st 0
 maceslam: {t0:(s)=>1.4/s},                                     // maceslam: tele 1.4/b.spd
 rally:    {t0:()=>.35, sim:false},                             // rally: the stars spawn at st 0
 lance:    {t0:(s)=>1.3/s, cyc:(s)=>1.3/s+.6, sus:()=>.35},     // lance: tele 1.3/b.spd, act .35, then .25; n = 1 or 2
 shieldwall:{t0:()=>.5, sus:(s,L)=>2+(L>=4?.6:0)},              // shieldwall: up .5, dur 2 (+.6 at lvl 4)
 halo:     {t0:(s)=>.9/s, gap:(s)=>.9/s},                       // halo: tele .9/b.spd, a hoop pair every .9/b.spd
 feathers: {t0:(s)=>1.5/s},                                     // feathers: tele 1.5/b.spd
 gravwell: {t0:(s)=>.7/s, sus:()=>3, t2:(s)=>.7/s+3},           // gravwell: tele .7/b.spd, pull 3 s, then it implodes
 clones:   {t0:()=>.35, sim:false},                             // clones: the heads spawn at st 0
 devour:   {t0:(s)=>1/s, sus:()=>3.2},                          // devour: tele 1/b.spd, beam 3.2 s
 meteors:  {t0:()=>.5, gap:(s)=>.32/s},                         // meteors: a rock at .5 + k*.32/b.spd
 collapse: {t0:(s)=>1.2/s, sus:(s)=>2.2/s+.7},                  // collapse: tele 1.2/b.spd, close 2.2/b.spd, hold .7
 horizon:  {t0:()=>.9, gap:(s,L)=>Math.max(.75,1.15-.15*(L-5))/s*1.2},   // horizon: a ring at .9 + k*gap
 grab:     {t0:(s)=>1.25/s, sus:(s)=>2.6/s}};                   // grab: tele 1.25/b.spd, hold 2.6/b.spd (bossbody.js draws the arm)

/* the strike moments of an attack, in b.st seconds, up to `upto` (pulses are capped at 40) */
export function strikes(k,spd,L,upto){const T=TIMING[k];if(!T)return [];const out=[],t0=T.t0(spd,L);
 if(T.cyc){const c=T.cyc(spd,L);for(let t=t0;t<=upto&&out.length<4;t+=c)out.push(t);return out}
 if(t0<=upto)out.push(t0);
 if(T.gap){const g=T.gap(spd,L);for(let t=t0+g;t<=upto&&out.length<40;t+=g)out.push(t)}
 if(T.t2){const t=T.t2(spd,L);if(t<=upto)out.push(t)}
 return out}

/* a critically damped spring toward a target, and a kickable damped spring (an impulse that overshoots a little and settles) */
class Spring{constructor(w=6,z=.55){this.x=0;this.v=0;this.w=w;this.z=z}
 kick(v){this.v+=v}
 step(dt,to=0){const w=this.w,n=Math.ceil(dt*120);dt/=n||1;   // sub-steps: a slow frame (dt .1) must not blow the spring up
  for(let i=0;i<n;i++){this.v+=(-2*this.z*w*this.v-w*w*(this.x-to))*dt;this.x+=this.v*dt}return this.x}}

export class BossAnim{
 constructor(){this.reset()}
 reset(){this.id=null;this.t=0;this.lastSt=0;this.lastState='';this.lastPhase=1;this.lastHp=null;
  this.posX=new Spring(2.2,1);this.tgtX=0;this.moveT=.8;   // UC-SBF29 1: repositions along its plane between attacks
  this.snap=new Spring(14,.45);this.flinch=new Spring(10,.45);this.flinchL=new Spring(8,.5);this.flinchSide=1;this.hitW=0;this.roar=0;this.roarT=0;this.ant=0;this.strain=0;
  this.twitch=new Spring(16,.3);this.twitchT=2;this.dir=1;this.live=0;this.pending=[];
  this.R={x:0,y:0,z:0,rx:0,ry:0,rz:0,sx:1,sy:1};this.B={ant:0,snap:0,strain:0,roar:0,wound:0,flinch:0,dir:1,sway:0,t:0,breath:0}}

 /* fx events (view.js play): the weight of a hit on the boss, a crit, a hero super (its finisher lands about .75 s later) */
 event(ev){const [k,...a]=ev;
  if(k==='k'&&a[2]!=null)this.hit([.25,.45,.8][a[2]]??.25);   // UC-SBF29 3: heavies stagger more
  else if(k==='tx'&&typeof a[0]==='string'&&a[0].startsWith('CRIT '))this.hit(.75);   // a crit (sim hurtBoss: 'CRIT '+dmg)
  else if(k==='ab'&&a[1]===2)this.pending.push(.75)}   // a special's finisher
 hit(w){this.hitW=Math.max(this.hitW,w)}   // one flinch per frame: the hp drop and the hit's own event are the same blow

 /* b: the snapshot boss; def: its BOSSES entry; heroes: S.h; dt: the view's dt; returns this.R (pivot offsets) */
 update(b,def,heroes,dt){const R=this.R,B=this.B;
  if(b.id!==this.id){this.reset();this.id=b.id;this.lastHp=b.hp;this.lastPhase=b.phase||1}
  const frozen=!!(b.fz&&(b.fz.freeze>0||b.fz.tstop>0));   // a frozen or time-stopped boss holds still (sim.js updBoss)
  if(frozen)dt=0;this.t+=dt;const t=this.t,k=(def&&def.h||40)/40,hpF=b.max?b.hp/b.max:1;
  // the live weight: nothing during the intro rise (cinema.js frames it) and the layer lets go while dying (that sequence is unchanged)
  const on=b.state!=='intro'&&b.state!=='dying'?1:0;this.live+=(on-this.live)*Math.min(1,dt*(on?2:6));const L=this.live;
  // UC-SBF29 3: a flinch proportional to the damage (hp lost since the last frame), a bigger stagger on a heavy / crit / special
  // a burn tick (under 0.2 % of health) does not flinch
  if(this.lastHp!=null&&b.hp<this.lastHp&&b.state!=='dying'){const d=(this.lastHp-b.hp)/(b.max||1);if(d>.002)this.hit(clamp(d*14,.08,.6))}
  this.lastHp=b.hp;
  for(let i=this.pending.length-1;i>=0;i--){this.pending[i]-=dt;if(this.pending[i]<=0){this.pending.splice(i,1);this.hit(.9)}}
  // UC-SBF29 3: a phase change roars
  if((b.phase||1)>this.lastPhase)this.roarT=1.8;this.lastPhase=b.phase||1;
  if(this.hitW>0&&dt>0){this.flinchSide=-this.flinchSide;this.flinch.kick(this.hitW*11);this.flinchL.kick(this.flinchSide*this.hitW*9);this.hitW=0}
  this.roarT=Math.max(0,this.roarT-dt);const ru=1-this.roarT/1.8;this.roar=this.roarT>0?smooth(0,.25,ru)*(1-smooth(.75,1,ru)):0;
  // UC-SBF29 4: wounded below 45 % health, heaviest at 15 %
  const wound=smooth(.45,.15,hpF);
  // UC-SBF29 2: anticipation, strike and recovery, from the attack's own timing
  const T=TIMING[b.state],st=b.st||0;let ant=0,strain=0;
  if(b.state!==this.lastState){this.lastState=b.state;this.lastSt=0}
  if(T){const spd=spdOf(b,def),lv=lvlOf(b,def),hits=strikes(b.state,spd,lv,st),before=strikes(b.state,spd,lv,this.lastSt).length;
   const tx=b.body?b.body[4]:b.tele!=null?b.tele:b.beam?b.beam[1]:nearest(heroes,R.x);this.dir=tx>R.x+.5?1:tx<R.x-.5?-1:this.dir;
   if(hits.length>before&&dt>0){const big=hits.length===1||(T.t2&&hits.length>=2&&st>=T.t2(spd,lv)-1e-6);this.snap.kick((big?1:.45)*19)}
   const t0=T.t0(spd,lv);
   if(T.cyc){const c=T.cyc(spd,lv),u=st%c;ant=u<t0?smooth(0,t0,u):0}
   else if(st<t0)ant=smooth(0,t0,st);
   else if(T.gap){const g=T.gap(spd,lv),u=(st-t0)%g;ant=.35*smooth(g*.5,g,u)}   // a small wind-up before every pulse
   if(T.sus){const s0=T.cyc?st%T.cyc(spd,lv):st;if(s0>=t0&&s0<t0+T.sus(spd,lv))strain=1}
   if(T.t2){const t2=T.t2(spd,lv);if(st<t2&&st>t2-.6)ant=Math.max(ant,smooth(t2-.6,t2,st))}}   // the implosion gets its own wind-up
  if(b.state==='stag')strain=0;
  this.lastSt=st;this.ant+=(ant-this.ant)*Math.min(1,dt*12);this.strain+=(strain-this.strain)*Math.min(1,dt*5);
  const s=this.snap.step(dt),f=this.flinch.step(dt),fl=this.flinchL.step(dt);
  // UC-SBF29 1: between attacks the boss picks a new spot along its plane every few seconds (slower when wounded)
  if(b.state==='idle'){this.moveT-=dt;if(this.moveT<=0){this.moveT=(2.4+Math.random()*1.8)*(1+wound);const n=nearest(heroes,0);
    this.tgtX=clamp((n*.25)+(Math.random()*2-1)*2.2,-2.4,2.4)*k*(1-.5*wound)}}
  else if(b.state!=='stag')this.tgtX=this.posX.x*.9+this.dir*.6*k;   // drifts a little toward what it is attacking
  const px=this.posX.step(dt,this.tgtX),vx=this.posX.v;
  // twitches while wounded
  if(wound>0){this.twitchT-=dt;if(this.twitchT<=0){this.twitchT=1.2+Math.random()*2.5*(1-wound*.6);this.twitch.kick((Math.random()<.5?-1:1)*6*wound)}}
  const tw=this.twitch.step(dt);
  // breath (deeper and slower when wounded, faster in a later phase), weight shift, an idle sway
  const bf=(b.phase>2?1.6:1.15)*(1-.35*wound),breath=Math.sin(t*bf),shift=Math.sin(t*.55),sway=Math.sin(t*.37+1.3);
  const trem=Math.sin(t*41)*(smooth(.7,1,this.ant)*.6+this.strain*.35+this.roar*.8);   // a shake as the wind-up peaks, under strain, roaring
  const stag=b.state==='stag'?1:0;
  // f (how hard) and fl (which way, signed) peak near .3 for a heavy, .1 for a light
  const wander=Math.sin(t*.43)*.75+Math.sin(t*.91+2)*.3;   // a slow wander on top of the chosen spot, so it is never parked
  R.x=L*(px+wander*k*(1-.5*wound)+trem*.12*k-fl*2*k+tw*.15*k);
  R.y=L*k*(1.0*breath-.3*Math.abs(vx)/(k||1)+1.0*this.ant-.85*s-1.4*f+1.3*this.roar-.9*wound-.6*stag);
  R.z=L*k*(1.4*s-.6*this.ant-1.2*f);
  R.rx=L*(.03*breath-.11*this.ant+.17*s+.05*this.strain-.4*f-.2*this.roar+.06*wound+.025*tw-.06*stag);
  R.ry=L*(.12*sway+.18*Math.atan2(nearest(heroes,px),22)+.12*this.dir*s-.08*this.dir*this.ant);
  R.rz=L*(.05*shift-.06*vx/(k||1)+.25*fl+.012*trem+.035*wound*Math.sin(t*.8)+.06*stag*Math.sin(t*7)+.04*tw);
  R.sy=1+L*(.018*breath+.04*this.ant-.06*s+.05*this.roar-.08*f);R.sx=1+L*(-.015*this.ant+.04*s+.05*f);
  Object.assign(B,{ant:this.ant*L,snap:s*L,strain:this.strain*L,roar:this.roar*L,wound:wound*L,flinch:f*L,dir:this.dir,sway:sway*L,shift:shift*L,t,breath,trem:trem*L,live:L});
  return R}

 /* add the pivot offsets to what view.js placed from the sim */
 applyRoot(pivot){const R=this.R;pivot.position.x+=R.x;pivot.position.y+=R.y;pivot.position.z+=R.z;
  pivot.rotation.x+=R.rx;pivot.rotation.y+=R.ry;pivot.rotation.z+=R.rz;pivot.scale.x*=R.sx;pivot.scale.y*=R.sy;pivot.scale.z*=R.sx}

 /* UC-SBF29 1-4, alternate 1a: bone turns, called by BossBody.pose() after the rest pose and before its own turns and the arm IK.
    rot(bone, axis, angle) turns about a WORLD axis; right / up / fwd are the boss's own frame; extra: the secondary Bone_* chains */
 bones(B,right,up,fwd,rot,extra){const P=this.B;if(!P.live)return;const d=P.dir;
  // the hips carry the weight shift; the spine turns back against it so the head stays level
  rot(B.Hips,fwd,.06*P.shift+.05*P.wound*Math.sin(P.t*.8));rot(B.Low,fwd,-.045*P.shift);
  // the chest twists away from the target in the wind-up and through it on the strike; a slow idle twist
  rot(B.Chest,up,.07*P.sway-.28*d*P.ant+.38*d*P.snap+.04*P.trem);
  rot(B.Low,right,-.12*P.roar+.1*P.wound+.08*P.strain);
  rot(B.Chest,right,-.14*P.roar+.05*P.wound+.06*P.snap);
  // shoulders rise with the breath, square up in the wind-up and roar, sag when wounded
  for(const [S,s] of [[B.RightShoulder,-1],[B.LeftShoulder,1]])if(S)rot(S,fwd,s*(.04*P.breath+.12*P.ant+.2*P.roar-.08*P.wound));
  // upper arms: thrown forward on a strike (an arm the IK drives is placed again after this)
  // (an arm that rests sideways only twists about `right`: the throw swings about `up`, the raise about `fwd`, both signed by the side)
  const aw=ARM[this.id]??1;
  for(const [A,s] of [[B.RightArm,-1],[B.LeftArm,1]]){rot(A,up,aw*s*(.3*P.ant-.75*P.snap));rot(A,fwd,aw*s*(.28*P.roar+.3*P.ant-.3*P.snap));rot(A,right,aw*(-.3*P.snap+.15*P.ant))}
  rot(B.Head,right,-.35*P.roar+.18*P.wound-.08*P.snap);
  // secondary chains (capes, wings, tails, hair): a slow wave down the chain, whipped by strikes and flinches
  if(extra)for(const [o,depth] of extra){const a=(.035+.02*depth)*Math.sin(P.t*1.6-depth*.7)+(.06*P.snap+.05*P.flinch)*Math.min(3,depth);rot(o,right,a)}}}

function nearest(heroes,x){let best=null,bd=1e9;for(const h of heroes||[])if(!h.down){const d=Math.abs(h.x-x);if(d<bd){bd=d;best=h.x}}return best==null?0:best}
export {nearest};
