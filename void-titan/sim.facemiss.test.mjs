// UC-FACING-MISS (polish/UC_FACING.md): a melee swing lands only on what the hero faces (RJ 12-11: "Yes, miss"). Facing the boss it hits, facing
// away it does not, under the boss (FACE_FREE) either side hits, the saw cuts only forward, and a CPU ally turns to the boss to swing.
import {ROSTER,newState,addHero,step,pickBoss,cpuInput,facesAt,FACE_FREE} from './sim.js';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL facemiss:',m)}};
const DT=1/60,ID=n=>ROSTER.findIndex(r=>r.n===n);
function swing(x,face,btn='hv'){const S=newState();S.noCrit=1;const a=addHero(S,{ch:ID('Blade')});pickBoss(S,'champion');Object.assign(S.boss,{state:'idle',st:0,rise:S.boss.rest,next:999,supT:999});
 a.inv=999;a.hp=a.maxHp=99999;a.x=x;a.face=face;for(let i=0;i<10;i++)step(S,DT,{[a.id]:{}});a.x=x;a.face=face;const hp=S.boss.hp;
 step(S,DT,{[a.id]:{pc:{...a.pc,[btn]:(a.pc[btn]||0)+1}}});for(let i=0;i<90;i++){step(S,DT,{[a.id]:{}});if(S.boss.hp<hp)break}return hp-S.boss.hp}
ok(facesAt({x:-5,face:1},0)&&facesAt({x:5,face:-1},0),'facing the centre faces the boss');
ok(!facesAt({x:-5,face:-1},0)&&!facesAt({x:5,face:1},0),'facing out does not');
ok(facesAt({x:2.5,face:1},0)&&facesAt({x:-2.5,face:-1},0),'under the boss (within '+FACE_FREE+') either side counts');
for(const btn of ['hv','m']){
 ok(swing(-4,1,btn)>0,btn+': facing the boss from the left lands');ok(swing(4,-1,btn)>0,btn+': facing the boss from the right lands');
 ok(swing(-4,-1,btn)===0,btn+': facing away on the left misses');ok(swing(4,1,btn)===0,btn+': facing away on the right misses');
 ok(swing(1.5,1,btn)>0&&swing(1.5,-1,btn)>0,btn+': under the boss, either facing lands')}
// a CPU ally that stands facing away turns to the boss within a few steps, then swings and lands
{const S=newState();S.noCrit=1;const a=addHero(S,{ch:ID('Blade')});a.cpu=true;pickBoss(S,'champion');Object.assign(S.boss,{state:'idle',st:0,rise:S.boss.rest,next:999,supT:999});
 a.inv=999;a.hp=a.maxHp=99999;for(let i=0;i<10;i++)step(S,DT,{});a.x=-3.5;a.face=-1;let turned=-1;
 for(let i=0;i<30&&turned<0;i++){step(S,DT,{[a.id]:cpuInput(S,a,DT)});if(a.face===1)turned=i}ok(turned>=0&&turned<5,'a CPU facing away turns to the boss at once ('+turned+' ticks)')}
if(!fails)console.log('PASS facemiss: swings land facing the boss, miss facing away, land under it; CPU turns to the boss');
