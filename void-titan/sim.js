// Stickman Boss Fight - the fight itself, with no drawing and no network.
// The host runs step(); everyone else only draws the snapshots it sends (net.js).
// Visual and sound effects are pushed onto S.fx as small arrays and played by view.js.

export const ARENA = 11, BOSS_REACH = 7.2, BOSS_Z = -18, BOSS_H = 40, REST = -5, HEAD_Y = BOSS_H * 0.41;
export const MAX_HEROES = 5;
const GRAV = 30;

/* ---------------- the 20 heroes ----------------
   role: TANK holds the boss, HEAL keeps people up, SUP buffs the team or debuffs the boss,
   DPS deals the damage. Every kit has one ability that helps someone else.            */
export const ROSTER = [
 {n:'Storm', role:'DPS', col:'#ff4d5e', w:'fists', el:'shock', melee:1, ic:'⚡',
  tip:'Shocks the boss so the whole team hits 20% harder. Sky Bolt cancels its lasers.',
  ab:[{n:'Thunder Dash',ic:'⚡',cd:4,d:'Dash through the boss, 70 damage, shock'},
      {n:'Sky Bolt',ic:'🌩️',cd:9,d:'3 bolts of 55, shock; stops a charging laser'},
      {n:'Godstorm',ic:'☄️',cd:26,d:'SUPER: float and call 10 bolts, then a 140 finale',sup:1}]},
 {n:'Blade', role:'DPS', col:'#ffd23f', w:'blade', el:'light', melee:1, ic:'🗡️',
  tip:'Sun Shield blocks every hit on allies close to you.',
  ab:[{n:'Moon Wave',ic:'🌙',cd:3.2,d:'Crescent of 60 from anywhere'},
      {n:'Sun Shield',ic:'🛡️',cd:13,d:'Allies within 4 are shielded 3 s and heal 18'},
      {n:'Thousand Cuts',ic:'✴️',cd:26,d:'SUPER: 14 slashes on the boss, then 140',sup:1}]},
 {n:'Frost', role:'SUP', col:'#7dd3fc', w:'staff', el:'ice', melee:0, ic:'❄️',
  tip:'Chill slows the boss; Frost Nova freezes it so everyone gets free hits. Fire on chill = SHATTER.',
  ab:[{n:'Ice Lance',ic:'🧊',cd:4,d:'70 damage, chills 4 s'},
      {n:'Frost Nova',ic:'❄️',cd:16,d:'Freezes the boss 2 s (it takes +30%)'},
      {n:'Absolute Zero',ic:'🌨️',cd:28,d:'SUPER: freeze 4 s, then 200',sup:1}]},
 {n:'Ember', role:'DPS', col:'#ff7a1a', w:'fists', el:'fire', melee:1, ic:'🔥',
  tip:'Burns the boss. Fire on a chilled boss SHATTERS it for 150; on a shocked one it OVERLOADS.',
  ab:[{n:'Fireball',ic:'🔥',cd:3.5,d:'55 damage, burns 4 s'},
      {n:'Flame Wall',ic:'🧱',cd:12,d:'A wall that burns away lasers and shards for 5 s'},
      {n:'Inferno',ic:'🌋',cd:26,d:'SUPER: burn 8 s at 60 a second, then 150',sup:1}]},
 {n:'Aegis', role:'TANK', col:'#e2e8f0', w:'shield', el:'phys', melee:1, ic:'🛡️',
  tip:'Taunt pulls every laser onto you at half damage. Bastion makes the team untouchable.',
  ab:[{n:'Shield Bash',ic:'🛡️',cd:5,d:'60 damage, staggers a charging boss'},
      {n:'Taunt',ic:'📣',cd:14,d:'Boss targets only you for 6 s; you take half'},
      {n:'Bastion',ic:'🏰',cd:30,d:'SUPER: the whole team is invulnerable 3 s',sup:1}]},
 {n:'Lumen', role:'HEAL', col:'#86efac', w:'staff', el:'light', melee:0, ic:'✨',
  tip:'Every shot also heals the weakest ally. Revive Pulse brings back everyone near you.',
  ab:[{n:'Heal Bolt',ic:'💚',cd:3,d:'Heals the weakest ally 35'},
      {n:'Revive Pulse',ic:'💫',cd:15,d:'Revives downed allies within 5, heals all 20'},
      {n:'Sanctuary',ic:'⛪',cd:26,d:'SUPER: a zone that heals 15 a second for 6 s',sup:1}]},
 {n:'Volt', role:'DPS', col:'#22d3ee', w:'daggers', el:'shock', melee:1, fast:1, ic:'🌀',
  tip:'Chain Lightning grows with every effect your team has on the boss. Overcharge doubles team cooldowns.',
  ab:[{n:'Chain Lightning',ic:'🔗',cd:5,d:'40 + 40 for each effect on the boss'},
      {n:'Blink',ic:'💨',cd:4,d:'Teleport 5 forward, dodge everything'},
      {n:'Overcharge',ic:'🔋',cd:28,d:'SUPER: team cooldowns tick twice as fast 6 s',sup:1}]},
 {n:'Titan', role:'TANK', col:'#d6a46b', w:'hammer', el:'earth', melee:1, heavy:1, ic:'🔨',
  tip:'Earth Wall blocks shockwaves and lasers for everyone behind it.',
  ab:[{n:'Ground Pound',ic:'💥',cd:6,d:'90 damage, smashes shockwaves near you'},
      {n:'Earth Wall',ic:'🪨',cd:14,d:'A wall that stops shots and shockwaves 6 s'},
      {n:'Meteor Hammer',ic:'☄️',cd:26,d:'SUPER: leap and slam for 300',sup:1}]},
 {n:'Shade', role:'DPS', col:'#a78bfa', w:'scythe', el:'dark', melee:1, ic:'🌑',
  tip:'Curse makes the boss hit the whole team 35% softer.',
  ab:[{n:'Shadow Step',ic:'👤',cd:7,d:'Vanish 2 s; next hit does double'},
      {n:'Curse',ic:'💀',cd:14,d:'WEAKEN: boss deals 35% less for 6 s'},
      {n:'Reaper',ic:'⚰️',cd:28,d:'SUPER: 150 + 15% of the boss\'s missing HP',sup:1}]},
 {n:'Hawk', role:'SUP', col:'#4ade80', w:'bow', el:'phys', melee:0, ic:'🏹',
  tip:'Mark gives the next 6 hits from ANYONE double damage.',
  ab:[{n:'Volley',ic:'🏹',cd:4,d:'5 arrows of 20'},
      {n:'Mark',ic:'🎯',cd:12,d:'Next 6 team hits crit for double'},
      {n:'Rain of Arrows',ic:'🌧️',cd:26,d:'SUPER: 30 arrows over 3 s',sup:1}]},
 {n:'Echo', lock:1, role:'SUP', col:'#f472b6', w:'lyre', el:'sound', melee:0, ic:'🎵',
  tip:'Anthem: team deals 30% more. Encore cuts every ally\'s cooldowns by 60%.',
  ab:[{n:'Power Chord',ic:'🎸',cd:5,d:'50 damage, staggers a charging boss'},
      {n:'Anthem',ic:'🎶',cd:14,d:'Team deals +30% for 6 s'},
      {n:'Encore',ic:'🔁',cd:30,d:'SUPER: all ally specials 60% closer to ready, heal 15',sup:1}]},
 {n:'Rivet', role:'DPS', col:'#fb923c', w:'gun', el:'phys', melee:0, ic:'🔧',
  tip:'Turret keeps shooting while you dodge; Orbital Strike is the biggest single hit.',
  ab:[{n:'Turret',ic:'🗼',cd:10,d:'A turret that shoots for 8 s'},
      {n:'Rocket',ic:'🚀',cd:5,d:'90 damage'},
      {n:'Orbital Strike',ic:'🛰️',cd:28,d:'SUPER: a beam from orbit for 400',sup:1}]},
 {n:'Zen', role:'HEAL', col:'#fbbf24', w:'fists', el:'phys', melee:1, fast:1, ic:'☯️',
  tip:'Chi Transfer gives 30 HP to an ally and gets them up if they are down.',
  ab:[{n:'Flurry',ic:'👊',cd:4,d:'8 rapid hits of 12'},
      {n:'Chi Transfer',ic:'🤝',cd:9,d:'Weakest ally +30 HP, revives if down'},
      {n:'Hundred Palms',ic:'🙏',cd:26,d:'SUPER: 20 hits then 100',sup:1}]},
 {n:'Thorn', role:'HEAL', col:'#a3e635', w:'staff', el:'nature', melee:0, ic:'🌿',
  tip:'Root slows every boss attack; Regrowth heals the whole team over time.',
  ab:[{n:'Vine Root',ic:'🌱',cd:10,d:'ROOT: boss attacks 20% slower 4 s'},
      {n:'Regrowth',ic:'🍃',cd:12,d:'Whole team heals 6 a second for 6 s'},
      {n:'Ancient Treant',ic:'🌳',cd:28,d:'SUPER: a giant ally that slams 10 s',sup:1}]},
 {n:'Tempo', lock:1, role:'SUP', col:'#2dd4bf', w:'staff', el:'time', melee:0, ic:'⏳',
  tip:'Time Stop freezes the boss AND its lasers mid-air. Rewind undoes an ally\'s last 3 s of damage.',
  ab:[{n:'Slow Field',ic:'🐌',cd:10,d:'Boss shots crawl through a zone for 5 s'},
      {n:'Rewind',ic:'⏪',cd:12,d:'Weakest ally back to its HP 3 s ago'},
      {n:'Time Stop',ic:'⏱️',cd:30,d:'SUPER: boss and its shots frozen 3.5 s',sup:1}]},
 {n:'Star', lock:1, role:'DPS', col:'#c4b5fd', w:'staff', el:'cosmic', melee:0, ic:'⭐',
  tip:'Gravity Lift floats the team over shockwaves and sweeps. Supernova makes every effect last longer.',
  ab:[{n:'Comet',ic:'☄️',cd:4,d:'75 damage'},
      {n:'Gravity Lift',ic:'🎈',cd:12,d:'Allies within 5 float 3 s'},
      {n:'Supernova',ic:'🌟',cd:28,d:'SUPER: 350 and boss effects last 3 s longer',sup:1}]},
 {n:'Kage', lock:1, role:'DPS', col:'#f43f5e', w:'daggers', el:'phys', melee:1, fast:1, ic:'🥷',
  tip:'Smoke Bomb makes every ally near you vanish for 2 s.',
  ab:[{n:'Shuriken Fan',ic:'✳️',cd:3,d:'3 shuriken of 25'},
      {n:'Smoke Bomb',ic:'💨',cd:13,d:'Allies within 4 vanish 2 s'},
      {n:'Shadow Clones',ic:'👥',cd:26,d:'SUPER: 3 clones attack for 4 s',sup:1}]},
 {n:'Valor', lock:1, role:'TANK', col:'#fde68a', w:'swordshield', el:'light', melee:1, ic:'⚜️',
  tip:'Guardian Link takes half of an ally\'s damage for them. Judgment grows with every ally standing.',
  ab:[{n:'Holy Strike',ic:'✝️',cd:5,d:'55 damage, heals you and allies near you 10'},
      {n:'Guardian Link',ic:'🔗',cd:12,d:'Take half of the weakest ally\'s damage 6 s'},
      {n:'Judgment',ic:'⚖️',cd:26,d:'SUPER: 120 + 60 per ally standing',sup:1}]},
 {n:'Brew', role:'SUP', col:'#c084fc', w:'flask', el:'acid', melee:0, ic:'🧪',
  tip:'Corrode stacks: each stack makes the boss take 5% more from everyone. Elixir speeds up team cooldowns.',
  ab:[{n:'Acid Flask',ic:'🧪',cd:4,d:'40 damage, 3 corrode stacks'},
      {n:'Elixir',ic:'⚗️',cd:13,d:'Allies within 5 heal 20, specials 2 s closer'},
      {n:'Catalyst',ic:'💥',cd:28,d:'SUPER: 40 per effect and stack on the boss, effects +4 s',sup:1}]},
 {n:'Rage', lock:1, role:'DPS', col:'#dc2626', w:'axe', el:'phys', melee:1, heavy:1, ic:'🪓',
  tip:'Blood Rush trades HP for damage; pair with a healer.',
  ab:[{n:'Cleave',ic:'🪓',cd:3.5,d:'2 hits of 35'},
      {n:'Blood Rush',ic:'🩸',cd:12,d:'Lose 15 HP: +50% damage and speed 6 s'},
      {n:'Rampage',ic:'😡',cd:26,d:'SUPER: 6 s of double speed, +50% damage, heal 30% of it',sup:1}]},
];

/* ---------------- the bosses: pick them in any order, then the Mega Boss ----------------
   h = height in world units (the void hides the lower half), hp = HP multiplier, spd = attack speed,
   atk = the attacks it knows, sups = its super moves (used from phase 2), laser = laser colour.     */
const ALL=['sweep','volley','shock','starfall'];
export const BOSSES=[
 {id:'champion',n:'Cosmic Champion',stars:1,h:30,hp:.55,spd:.85,atk:['sweep','volley','shock'],sups:[],laser:'#fde047',glow:.12,tip:'Slow, no super moves. A good first fight.'},
 {id:'knight',n:'Celestial Knight',stars:2,h:33,hp:.7,spd:.95,atk:ALL,sups:[],laser:'#60a5fa',tip:'Knows every basic attack, no super moves.'},
 {id:'seraph',n:'Gilded Seraph',stars:3,h:34,hp:.8,spd:1,atk:['sweep','volley','starfall'],sups:['nova'],laser:'#fef08a',tip:'Rains shards; fires the Nova Cannon.'},
 {id:'sovereign',n:'Void Sovereign',stars:3,h:36,hp:.9,spd:1.05,atk:ALL,sups:['blackhole'],laser:'#c084fc',glow:1.5,tip:'Pulls you in with a Black Hole.'},
 {id:'vharaxis',n:'Vharaxis the World Eater',stars:4,h:38,hp:1,spd:1.12,atk:ALL,sups:['nova','blackhole'],laser:'#ff4d2e',glow:1.6,tip:'Fast, both super moves.'},
 {id:'colossus',n:'Void Colossus',stars:5,h:40,hp:1.5,spd:1.2,atk:ALL,sups:['nova','blackhole'],laser:'#ff2d75',mega:1,tip:'MEGA BOSS. Beat the other five to face it.'}];
export const bossDef=id=>BOSSES.find(b=>b.id===id)||BOSSES[5];
export function newState(){return {t:0,elapsed:0,phase:'select',win:null,boss:newBoss(BOSSES[5],1),bossId:null,done:[],complete:false,heroes:[],projs:[],zones:[],sums:[],fx:[],timers:[],nid:1,loseT:0}}
const CBASE=6000, CPER=3000;
function newBoss(def,n){const hp=Math.round((CBASE+CPER*Math.max(0,n-1))*def.hp),rest=REST*def.h/40;
 return {id:def.id,h:def.h,hy:def.h*.41,rest,col:def.laser,def,per:Math.round(CPER*def.hp),hp,max:hp,state:'intro',st:0,phase:1,rise:rest-30,z:-22,lean:0,leanT:0,yaw:0,flash:0,next:1.2,supT:16,last:'',
 stagger:0,spd:1,side:1,dir:1,k:0,fired:0,eye:0,tele:null,beam:null,nova:0,hole:0,fz:{},marks:0,corrode:0,ovCd:0}}
export function bossOpen(S,id){const d=BOSSES.find(b=>b.id===id);if(!d||S.done.includes(id))return false;return d.mega?S.done.length>=BOSSES.length-1:true}
export function pickBoss(S,id){if(S.phase!=='select'||!bossOpen(S,id)||!S.heroes.length)return false;const def=bossDef(id);
 S.boss=newBoss(def,S.heroes.length);S.bossId=id;S.projs=[];S.zones=[];S.sums=[];S.timers=[];S.elapsed=0;S.loseT=0;S.win=null;S.phase='play';
 S.heroes.forEach((h,i)=>{Object.assign(h,{hp:h.maxHp,down:false,downT:0,revive:0,inv:2,hurtT:0,act:null,sup:null,cd:[0,0,0],bf:{},pull:0,link:0,vx:0,vy:0,y:0,x:(i-(S.heroes.length-1)/2)*2.6})});
 fx(S,'w',def.n.toUpperCase(),def.mega?'THE MEGA BOSS RISES':'rises from the void');fx(S,'s','roar');return true}
export function toSelect(S){if(S.complete){S.done=[];S.complete=false}S.phase='select';S.win=null;S.projs=[];S.zones=[];S.sums=[];S.timers=[];
 S.heroes.forEach(h=>Object.assign(h,{hp:h.maxHp,down:false,act:null,sup:null,bf:{},pull:0}))}
export const restart=toSelect;
export function addHero(S,{owner='local',ch=0,name='',cpu=false}={}){
 if(S.heroes.length>=MAX_HEROES)return null;
 const used=S.heroes.map(h=>h.x);let x=0;for(let tries=0;tries<20;tries++){x=(Math.random()*2-1)*6;if(used.every(u=>Math.abs(u-x)>1.4))break}
 const h={id:S.nid++,owner,ch,name:name||ROSTER[ch].n,cpu,x,y:0,vx:0,vy:0,face:x>0?-1:1,hp:100,maxHp:100,down:false,downT:0,revive:0,inv:2,hurtT:0,
  act:null,combo:0,comboGap:9,ground:true,jumps:0,cd:[0,0,0],bf:{},sup:null,pull:0,hist:[],histT:0,pc:{},held:{},link:0,nextX2:0};
 S.heroes.push(h);
 if(S.phase==='play'&&S.heroes.length>1){S.boss.max+=S.boss.per;S.boss.hp+=S.boss.per}
 fx(S,'b',x,1.2,0,ROSTER[ch].col,40,8,.8);fx(S,'tx',h.name+' joined the fight',x,3.4,0,'#fff',16);fx(S,'s','join');
 return h}
export function removeHero(S,id){const i=S.heroes.findIndex(h=>h.id===id);if(i<0)return;const h=S.heroes[i];
 fx(S,'b',h.x,1.2,0,'#ffffff',20,6,.6);fx(S,'w',h.name+' left','');S.heroes.splice(i,1);
 S.sums=S.sums.filter(s=>s.owner!==id);S.zones=S.zones.filter(z=>z.owner!==id)}

/* ---------------- fx helpers ---------------- */
// fx kinds: b burst, z zap, bm beam, tx text, w warning, s sound, k shake, f flash, r ring pulse
export function fx(S,...a){S.fx.push(a)}
const r2=v=>Math.round(v*100)/100;
export function head(S){const b=S.boss,hy=b.hy||HEAD_Y;return {x:0,y:b.rise+hy*Math.cos(b.lean),z:(b.z??BOSS_Z)+hy*Math.sin(b.lean)}}
const later=(S,t,fn)=>S.timers.push({t,fn});
const alive=S=>S.heroes.filter(h=>!h.down);
const targetable=S=>{const a=alive(S).filter(h=>!(h.bf.stealth>0));const tt=S.heroes.find(h=>h.bf.taunt>0&&!h.down);return tt?[tt]:a};
const pick=a=>a.length?a[Math.floor(Math.random()*a.length)]:null;
const weakest=S=>{let b=null;for(const h of S.heroes){const v=h.down?-1:h.hp/h.maxHp;if(!b||v<(b.down?-1:b.hp/b.maxHp))b=h}return b};
const near=(S,h,r)=>S.heroes.filter(o=>Math.abs(o.x-h.x)<r);
function heal(S,h,a,quiet){if(!h||h.down)return;const v=Math.min(a,h.maxHp-h.hp);if(v<=0)return;h.hp+=v;if(!quiet)fx(S,'tx','+'+Math.round(v),h.x,h.y+2.8,0,'#86efac',15)}
function revive(S,h,frac=.5){if(!h.down)return;h.down=false;h.hp=Math.round(h.maxHp*frac);h.inv=2;h.revive=0;fx(S,'b',h.x,1.2,0,'#22d3ee',30,7,.7);fx(S,'tx','BACK UP',h.x,h.y+3,0,'#67e8f9',18)}

/* ---------------- damage ---------------- */
const STAT_NAMES=['shock','chill','freeze','burn','weaken','root','tstop'];
export function bossEffects(b){const out=[];for(const k of STAT_NAMES)if(b.fz[k]>0)out.push(k);if(b.marks>0)out.push('mark');if(b.corrode>0)out.push('corrode');return out}
function status(S,k,t){const b=S.boss;b.fz[k]=Math.max(b.fz[k]||0,t)}
function hurtBoss(S,h,d,o={}){const b=S.boss;if(b.hp<=0||b.state==='intro'||b.state==='dying'||S.phase!=='play')return 0;
 let m=1;
 if(h){if(h.bf.dmg>0)m*=1.3;if(h.bf.rush>0)m*=1.5;if(h.bf.ramp>0)m*=1.5;if(h.nextX2){m*=2;h.nextX2=0}}
 if(b.fz.shock>0)m*=1.2;if(b.fz.freeze>0||b.fz.tstop>0)m*=1.3;m*=1+.05*b.corrode;
 let crit=false;if(b.marks>0&&!o.dot){b.marks--;m*=2;crit=true}
 let dmg=Math.round(d*m);
 // elemental reactions: different heroes' effects combine
 const el=o.el;let react=null;
 if(el==='fire'&&b.fz.chill>0){b.fz.chill=0;dmg+=150;react='SHATTER'}
 else if(b.ovCd<=0&&((el==='fire'&&b.fz.shock>0)||(el==='shock'&&b.fz.burn>0))){dmg+=120;b.ovCd=2;react='OVERLOAD'}
 if(o.st)status(S,o.st[0],o.st[1]);
 b.hp=Math.max(0,b.hp-dmg);b.flash=.1;
 const x=o.x??(h?h.x:0),y=o.y??Math.max(2,head(S).y-6);
 if(!o.quiet)fx(S,'b',x,y,-.6,o.col||(h?ROSTER[h.ch].col:'#fff'),o.big?24:9,o.big?10:6,.5);
 if(!o.dot)fx(S,'tx',(crit?'CRIT ':'')+dmg,x+(Math.random()-.5),y+1,-.5,crit?'#fb7185':o.big?'#ffe066':'#fff',o.big||crit?24:17);
 if(react){fx(S,'w',react+'!',el==='fire'&&react==='SHATTER'?'fire on a chilled boss':'shock and fire together');fx(S,'b',0,head(S).y-4,head(S).z+6,'#ffffff',50,14,.9);fx(S,'k',1,.08);fx(S,'s','big')}
 if(o.big)fx(S,'k',.6,.07);
 if(h&&h.bf.ramp>0)heal(S,h,dmg*.3,true);
 const ph=b.hp/b.max<.3?3:b.hp/b.max<.6?2:1;
 if(ph>b.phase){b.phase=ph;fx(S,'w',ph===2?'THE COLOSSUS AWAKENS':'IT IS ENRAGED','phase '+ph);fx(S,'s','roar');fx(S,'k',1,.1);b.supT=Math.min(b.supT,3)}
 if(b.hp<=0)bossDie(S);return dmg}
function hitHero(S,h,d,dir){if(h.down||h.inv>0||h.sup||S.phase!=='play')return false;
 if(h.bf.stealth>0||h.bf.blink>0)return false;
 if(h.bf.inv>0||h.bf.shield>0){fx(S,'b',h.x,1.3,0,h.bf.inv>0?'#e2e8f0':'#ffd23f',8,5,.3);return false}
 if(S.boss.fz.weaken>0)d*=.65;if(h.bf.taunt>0)d*=.5;
 if(h.link){const v=S.heroes.find(o=>o.id===h.link&&!o.down&&o.bf.guard>0);if(v&&v!==h){d*=.5;v.hp=Math.max(1,v.hp-d);fx(S,'tx','-'+Math.round(d),v.x,v.y+2.8,0,'#fde68a',14)}}
 d=Math.round(d);h.hp-=d;h.inv=.9;h.hurtT=.32;h.vx=dir*7;h.vy=5;h.act=null;
 fx(S,'s','hurt');fx(S,'b',h.x,h.y+1.3,0,'#ffffff',14,7,.4);fx(S,'k',.35,.05);fx(S,'tx','-'+d,h.x,h.y+2.8,0,'#ff6b81',16);
 if(h.hp<=0){h.hp=0;h.down=true;h.downT=10;h.revive=0;h.sup=null;fx(S,'b',h.x,1.3,0,ROSTER[h.ch].col,30,8,.8)}return true}
function bossDie(S){const b=S.boss;b.state='dying';b.st=0;b.beam=null;b.tele=null;b.nova=0;b.hole=0;b.eye=0;
 S.projs.forEach(p=>{if(p.team==='boss')p.dead=1});S.zones=S.zones.filter(z=>z.k!=='nova');S.heroes.forEach(h=>h.pull=0);
 fx(S,'w','VOID COLOSSUS SHATTERED','');fx(S,'s','roar');fx(S,'s','slam')}

/* ---------------- projectiles fired by heroes fly into the boss ---------------- */
function shoot(S,h,dmg,o={}){const tx=Math.max(-3,Math.min(3,h.x*.3))+(Math.random()-.5)*2,ty=head(S).y-5-Math.random()*6,tz=head(S).z+5;
 const sx=h.x+h.face*.5,sy=h.y+1.7,sz=0,dx=tx-sx,dy=ty-sy,dz=tz-sz,L=Math.hypot(dx,dy,dz),sp=o.sp||32;
 S.projs.push({k:o.k||'orb',team:'hero',x:sx,y:sy,z:sz,vx:dx/L*sp,vy:dy/L*sp,vz:dz/L*sp,l:L/sp,owner:h.id,dmg,col:o.col||ROSTER[h.ch].col,el:o.el,st:o.st,big:o.big,on:o.on,s:o.s||1})}

/* ---------------- abilities ---------------- */
const stag=(S,t=1.2)=>{const b=S.boss;if(['sweep','volley'].includes(b.state)&&b.st<1.0){b.state='stag';b.stagger=t;b.tele=null;b.beam=null;b.eye=0;fx(S,'w','STAGGERED!','its laser broke');return true}return false};
const AB={
 Storm:[(S,h)=>{h.act={k:'dash',t:0,dur:.32,hit:0};h.bf.blink=.4;fx(S,'s','zap')},
  (S,h)=>{h.act={k:'cast',t:0,dur:.55};stag(S,1.4);for(let k=0;k<3;k++)later(S,.12+k*.17,()=>{const H=head(S);fx(S,'z',H.x+(Math.random()-.5)*6,48,H.z+2,H.x,H.y,H.z,'#93c5fd',.22,2.4);hurtBoss(S,h,55,{el:'shock',st:['shock',5],big:1,x:H.x,y:H.y-2,col:'#93c5fd'});fx(S,'s','zap');fx(S,'f',.06)})},
  (S,h)=>{h.sup={t:0,dur:2.8,k:0,st:'float'};fx(S,'w','GODSTORM','');fx(S,'s','super');status(S,'shock',6)}],
 Blade:[(S,h)=>{h.act={k:'wave',t:0,dur:.3};shoot(S,h,60,{k:'wave',col:'#ffe066',big:1,sp:24,s:2});fx(S,'s','slash')},
  (S,h)=>{h.act={k:'cast',t:0,dur:.45};near(S,h,4).forEach(o=>{if(!o.down){o.bf.shield=3;heal(S,o,18)}});fx(S,'s','shield');fx(S,'b',h.x,1.3,0,'#ffd23f',30,6,.6)},
  (S,h)=>{h.sup={t:0,dur:2.6,k:0,st:'cuts',home:h.x};fx(S,'w','THOUSAND CUTS','');fx(S,'s','super')}],
 Frost:[(S,h)=>{h.act={k:'shoot',t:0,dur:.3};shoot(S,h,70,{k:'lance',el:'ice',st:['chill',4],big:1,s:1.6})},
  (S,h)=>{h.act={k:'cast',t:0,dur:.5};later(S,.25,()=>{status(S,'freeze',2);fx(S,'w','FROZEN','2 s of free hits');fx(S,'s','shield');const H=head(S);fx(S,'b',H.x,H.y-4,H.z+5,'#bae6fd',60,12,1)})},
  (S,h)=>{h.sup={t:0,dur:1.2,k:0,st:'float'};status(S,'freeze',4);fx(S,'w','ABSOLUTE ZERO','');fx(S,'s','super');later(S,4,()=>{const H=head(S);hurtBoss(S,h,200,{el:'ice',big:1,x:H.x,y:H.y-3,col:'#bae6fd'})})}],
 Ember:[(S,h)=>{h.act={k:'shoot',t:0,dur:.3};shoot(S,h,55,{k:'fire',el:'fire',st:['burn',4],big:1,s:1.6})},
  (S,h)=>{h.act={k:'cast',t:0,dur:.4};S.zones.push({k:'wall',x:h.x+h.face*1.2,w:.8,t:5,dur:5,owner:h.id,col:'#ff7a1a',stopWaves:0})},
  (S,h)=>{h.sup={t:0,dur:1.2,k:0,st:'float'};status(S,'burn',8);S.boss.burnHot=8;fx(S,'w','INFERNO','');fx(S,'s','super');later(S,1,()=>{const H=head(S);hurtBoss(S,h,150,{el:'fire',big:1,x:H.x,y:H.y-4,col:'#ff7a1a'})})}],
 Aegis:[(S,h)=>{h.act={k:'atk',v:2,t:0,dur:.4,d:{a0:.1,a1:.25,dmg:60},hit:0,stag:1}},
  (S,h)=>{h.act={k:'cast',t:0,dur:.45};h.bf.taunt=6;fx(S,'w',h.name.toUpperCase()+' TAUNTS','the boss only sees '+h.name);fx(S,'s','roar')},
  (S,h)=>{h.sup={t:0,dur:.8,k:0,st:'float'};S.heroes.forEach(o=>{if(!o.down)o.bf.inv=3});fx(S,'w','BASTION','team invulnerable 3 s');fx(S,'s','shield')}],
 Lumen:[(S,h)=>{h.act={k:'cast',t:0,dur:.35};const w=weakest(S);if(w&&!w.down){heal(S,w,35);fx(S,'z',h.x,h.y+2,0,w.x,w.y+1.3,0,'#86efac',.08,.3)}},
  (S,h)=>{h.act={k:'cast',t:0,dur:.5};near(S,h,5).forEach(o=>{if(o.down)revive(S,o,.5);else heal(S,o,20)});fx(S,'r',h.x,'#86efac',5,.6);fx(S,'s','shield')},
  (S,h)=>{h.sup={t:0,dur:.8,k:0,st:'float'};S.zones.push({k:'sanct',x:h.x,w:3.5,t:6,dur:6,owner:h.id,col:'#86efac'});fx(S,'w','SANCTUARY','');fx(S,'s','shield')}],
 Volt:[(S,h)=>{h.act={k:'cast',t:0,dur:.35};const n=bossEffects(S.boss).length;const H=head(S);fx(S,'z',h.x,h.y+1.8,0,H.x,H.y-5,H.z+4,'#22d3ee',.12,1.2);hurtBoss(S,h,40+40*n,{el:'shock',st:['shock',3],big:1,y:H.y-5});fx(S,'s','zap')},
  (S,h)=>{const nx=Math.max(-ARENA,Math.min(ARENA,h.x+h.face*5));fx(S,'b',h.x,1.2,0,'#22d3ee',14,5,.3);h.x=nx;h.bf.blink=.5;fx(S,'b',h.x,1.2,0,'#22d3ee',14,5,.3);fx(S,'s','zap')},
  (S,h)=>{h.sup={t:0,dur:.8,k:0,st:'float'};S.heroes.forEach(o=>o.bf.oc=6);fx(S,'w','OVERCHARGE','team cooldowns x2 for 6 s');fx(S,'s','super')}],
 Titan:[(S,h)=>{h.act={k:'atk',v:2,t:0,dur:.5,d:{a0:.2,a1:.32,dmg:90},hit:0,pound:1}},
  (S,h)=>{h.act={k:'cast',t:0,dur:.4};S.zones.push({k:'wall',x:h.x+h.face*1.2,w:.9,t:6,dur:6,owner:h.id,col:'#d6a46b',stopWaves:1})},
  (S,h)=>{h.sup={t:0,dur:1.3,k:0,st:'leap'};h.vy=16;fx(S,'w','METEOR HAMMER','');fx(S,'s','super')}],
 Shade:[(S,h)=>{h.bf.stealth=2;h.nextX2=1;fx(S,'b',h.x,1.2,0,'#a78bfa',20,4,.5)},
  (S,h)=>{h.act={k:'cast',t:0,dur:.45};status(S,'weaken',6);fx(S,'w','CURSED','boss deals 35% less');fx(S,'s','roar')},
  (S,h)=>{h.sup={t:0,dur:1,k:0,st:'float'};later(S,.6,()=>{const b=S.boss,H=head(S);fx(S,'bm',-12,H.y+6,H.z+4,12,H.y-14,H.z+4,'#a78bfa',.8,.3);hurtBoss(S,h,Math.min(800,150+.15*(b.max-b.hp)),{big:1,x:H.x,y:H.y-4,col:'#a78bfa'});fx(S,'s','big')})}],
 Hawk:[(S,h)=>{h.act={k:'shoot',t:0,dur:.3};for(let i=0;i<5;i++)later(S,i*.06,()=>shoot(S,h,20,{k:'arrow',s:1.2}))},
  (S,h)=>{h.act={k:'shoot',t:0,dur:.3};S.boss.marks=6;shoot(S,h,20,{k:'arrow',s:1.6});fx(S,'w','MARKED','next 6 hits crit');fx(S,'s','zap')},
  (S,h)=>{h.sup={t:0,dur:3,k:0,st:'rain'};fx(S,'w','RAIN OF ARROWS','');fx(S,'s','super')}],
 Echo:[(S,h)=>{h.act={k:'shoot',t:0,dur:.35};stag(S,.9);shoot(S,h,50,{k:'note',big:1,s:2});fx(S,'r',h.x,'#f472b6',3,.4);fx(S,'s','chord')},
  (S,h)=>{h.act={k:'cast',t:0,dur:.45};S.heroes.forEach(o=>{if(!o.down)o.bf.dmg=6});fx(S,'w','ANTHEM','team +30% damage');fx(S,'s','chord')},
  (S,h)=>{h.sup={t:0,dur:.8,k:0,st:'float'};S.heroes.forEach(o=>{if(o!==h){o.cd=o.cd.map(c=>c*.4)}heal(S,o,15)});fx(S,'w','ENCORE','specials 60% closer');fx(S,'s','chord')}],
 Rivet:[(S,h)=>{h.act={k:'cast',t:0,dur:.35};S.sums.push({k:'turret',x:h.x+h.face*.8,t:8,dur:8,owner:h.id,cd:.3})},
  (S,h)=>{h.act={k:'shoot',t:0,dur:.35};shoot(S,h,90,{k:'rocket',big:1,sp:22,s:1.6});fx(S,'s','zap')},
  (S,h)=>{h.sup={t:0,dur:1.2,k:0,st:'float'};fx(S,'w','ORBITAL STRIKE','');fx(S,'s','charge');later(S,1,()=>{const H=head(S);fx(S,'bm',H.x,70,H.z+2,H.x,H.y-8,H.z+2,'#fb923c',2.4,.6);hurtBoss(S,h,400,{big:1,x:H.x,y:H.y-4,col:'#fdba74'});fx(S,'f',.15);fx(S,'s','big')})}],
 Zen:[(S,h)=>{h.sup={t:0,dur:.8,k:0,st:'flurry',n:8,per:12}},
  (S,h)=>{h.act={k:'cast',t:0,dur:.4};const w=weakest(S);if(w){if(w.down)revive(S,w,.3);heal(S,w,30);fx(S,'z',h.x,h.y+1.6,0,w.x,w.y+1.3,0,'#fbbf24',.07,.2)}},
  (S,h)=>{h.sup={t:0,dur:2,k:0,st:'flurry',n:20,per:12,fin:100};fx(S,'w','HUNDRED PALMS','');fx(S,'s','super')}],
 Thorn:[(S,h)=>{h.act={k:'cast',t:0,dur:.4};status(S,'root',4);fx(S,'w','ROOTED','boss 20% slower');fx(S,'s','shield')},
  (S,h)=>{h.act={k:'cast',t:0,dur:.4};S.heroes.forEach(o=>{if(!o.down)o.bf.hot=6});fx(S,'s','shield');fx(S,'r',h.x,'#a3e635',6,.6)},
  (S,h)=>{h.sup={t:0,dur:.8,k:0,st:'float'};S.sums.push({k:'treant',x:h.x,t:10,dur:10,owner:h.id,cd:.6});fx(S,'w','ANCIENT TREANT','');fx(S,'s','roar')}],
 Tempo:[(S,h)=>{h.act={k:'cast',t:0,dur:.4};S.zones.push({k:'slow',x:h.x,w:4,t:5,dur:5,owner:h.id,col:'#2dd4bf'})},
  (S,h)=>{h.act={k:'cast',t:0,dur:.4};const w=weakest(S);if(w&&!w.down&&w.hist.length){const old=w.hist[0];if(old>w.hp){fx(S,'tx','REWIND',w.x,w.y+3.2,0,'#5eead4',16);heal(S,w,old-w.hp)}}},
  (S,h)=>{h.sup={t:0,dur:.8,k:0,st:'float'};status(S,'tstop',3.5);fx(S,'w','TIME STOP','the boss and its shots are frozen');fx(S,'s','super')}],
 Star:[(S,h)=>{h.act={k:'shoot',t:0,dur:.3};shoot(S,h,75,{k:'comet',big:1,s:1.8})},
  (S,h)=>{h.act={k:'cast',t:0,dur:.4};near(S,h,5).forEach(o=>{if(!o.down){o.bf.lift=3;o.vy=Math.max(o.vy,9);o.ground=false}});fx(S,'s','jump')},
  (S,h)=>{h.sup={t:0,dur:1.2,k:0,st:'float'};later(S,1,()=>{const b=S.boss,H=head(S);for(const k in b.fz)if(b.fz[k]>0)b.fz[k]+=3;hurtBoss(S,h,350,{big:1,x:H.x,y:H.y-4,col:'#ddd6fe'});fx(S,'b',H.x,H.y-4,H.z+6,'#ffffff',80,16,1.2);fx(S,'f',.15);fx(S,'s','big')})}],
 Kage:[(S,h)=>{h.act={k:'shoot',t:0,dur:.25};for(let i=0;i<3;i++)shoot(S,h,25,{k:'star',sp:28+i*4,s:1.2})},
  (S,h)=>{near(S,h,4).forEach(o=>{if(!o.down)o.bf.stealth=2});fx(S,'b',h.x,1,0,'#94a3b8',40,5,.8)},
  (S,h)=>{h.sup={t:0,dur:.5,k:0,st:'float'};for(let i=0;i<3;i++)S.sums.push({k:'clone',x:Math.max(-6,Math.min(6,(i-1)*3)),t:4,dur:4,owner:h.id,cd:.2+i*.1});fx(S,'w','SHADOW CLONES','');fx(S,'s','super')}],
 Valor:[(S,h)=>{h.act={k:'atk',v:2,t:0,dur:.4,d:{a0:.12,a1:.26,dmg:55},hit:0,holy:1}},
  (S,h)=>{h.act={k:'cast',t:0,dur:.4};const w=S.heroes.filter(o=>o!==h&&!o.down).sort((a,b)=>a.hp-b.hp)[0];if(w){w.link=h.id;h.bf.guard=6;w.bf.linked=6;fx(S,'z',h.x,h.y+1.6,0,w.x,w.y+1.6,0,'#fde68a',.06,.1);fx(S,'tx','GUARDED',w.x,w.y+3.1,0,'#fde68a',15)}},
  (S,h)=>{h.sup={t:0,dur:1,k:0,st:'float'};later(S,.6,()=>{const n=alive(S).length,H=head(S);fx(S,'bm',H.x,70,H.z+3,H.x,H.y-10,H.z+3,'#fde68a',1.8,.5);hurtBoss(S,h,120+60*n,{big:1,x:H.x,y:H.y-4,col:'#fde68a'});fx(S,'s','big')})}],
 Brew:[(S,h)=>{h.act={k:'shoot',t:0,dur:.3};shoot(S,h,40,{k:'flask',on:'corrode3',sp:20,s:1.4})},
  (S,h)=>{h.act={k:'cast',t:0,dur:.4};near(S,h,5).forEach(o=>{if(!o.down){heal(S,o,20);o.cd=o.cd.map(c=>Math.max(0,c-2))}});fx(S,'r',h.x,'#c084fc',5,.6);fx(S,'s','shield')},
  (S,h)=>{h.sup={t:0,dur:1,k:0,st:'float'};later(S,.5,()=>{const b=S.boss,n=bossEffects(b).length+b.corrode;for(const k in b.fz)if(b.fz[k]>0)b.fz[k]+=4;const H=head(S);hurtBoss(S,h,40*n+40,{big:1,x:H.x,y:H.y-4,col:'#e9d5ff'});fx(S,'w','CATALYST',n+' effects detonated')})}],
 Rage:[(S,h)=>{h.act={k:'atk',v:2,t:0,dur:.42,d:{a0:.1,a1:.3,dmg:35,multi:2},hit:0}},
  (S,h)=>{h.hp=Math.max(1,h.hp-15);h.bf.rush=6;fx(S,'b',h.x,1.3,0,'#dc2626',30,6,.5);fx(S,'tx','-15',h.x,h.y+2.8,0,'#ff6b81',15)},
  (S,h)=>{h.bf.ramp=6;fx(S,'w','RAMPAGE','');fx(S,'s','roar');fx(S,'b',h.x,1.3,0,'#dc2626',40,8,.7)}]};

/* ---------------- boss attacks ---------------- */
function bossShot(S,t,sp=26){const H=head(S);const tx=t.x+t.vx*.25,ty=t.y+1.3;const dx=tx-H.x,dy=ty-H.y,dz=-H.z,L=Math.hypot(dx,dy,dz);
 S.projs.push({k:'bolt',team:'boss',x:H.x,y:H.y,z:H.z,vx:dx/L*sp,vy:dy/L*sp,vz:dz/L*sp,l:3,col:S.boss.col||'#ff4fa8',s:1});fx(S,'s','laser')}
const ATTACKS={
 sweep:{w:3,run(S,b,dt){const tele=1.0/b.spd,dur=1.5/b.spd;
  if(b.st===0){const t=pick(targetable(S));b.dir=t?(t.x>0?-1:1):(Math.random()<.5?1:-1);fx(S,'s','charge');b.leanT=-.06}
  const x0=-b.dir*(ARENA+1);
  if(b.st<tele){b.tele=x0;b.eye=b.st/tele}
  else if(b.st<tele+dur){if(!b.fired){b.fired=1;fx(S,'s','laser');fx(S,'k',.3,0)}b.tele=null;const u=(b.st-tele)/dur,x=x0+b.dir*u*(ARENA+1)*2;b.beam=['sweep',x,.45];b.eye=1;
   if(Math.random()<.5)fx(S,'b',x,.1,0,'#ff2d75',3,6,.35);S.heroes.forEach(h=>{if(Math.abs(h.x-x)<.75&&h.y<1.3)hitHero(S,h,18,Math.sign(h.x-x)||1)})}
  else{b.beam=null;b.tele=null;b.eye=0;return true}}},
 volley:{w:3,run(S,b,dt){const n=(b.phase>1?6:4)+S.heroes.length-1,gap=.3/b.spd;
  if(b.st===0){b.k=0;b.leanT=.04;fx(S,'s','charge')}b.eye=.6+.4*Math.sin(S.t*30);
  if(b.st>.6/b.spd+b.k*gap&&b.k<n){const t=pick(targetable(S));if(t)bossShot(S,t);b.k++}
  if(b.k>=n&&b.st>.6/b.spd+n*gap+.3){b.eye=0;return true}}},
 shock:{w:2,run(S,b,dt){const tele=.9/b.spd;
  if(b.st===0){b.leanT=-.12;fx(S,'s','roar')}
  if(b.st>=tele&&!b.fired){b.fired=1;b.leanT=.22;fx(S,'s','slam');fx(S,'k',1.2,.06);fx(S,'b',0,.2,-1,'#8b5cf6',40,12,.7);
   for(const d of[-1,1])S.projs.push({k:'wave',team:'boss',x:d*1.5,y:.55,z:0,vx:d*9*b.spd,vy:0,vz:0,l:3,col:'#8b5cf6',s:1});
   if(b.phase>2)later(S,.65,()=>{for(const d of[-1,1])S.projs.push({k:'wave',team:'boss',x:d*1.5,y:.55,z:0,vx:d*12,vy:0,vz:0,l:3,col:'#8b5cf6',s:1})})}
  if(b.st>tele+.5){b.leanT=0;return true}}},
 starfall:{w:2,run(S,b,dt){if(b.st===0){b.leanT=-.08;fx(S,'s','roar');const n=(b.phase>1?8:5)+S.heroes.length;
   for(let i=0;i<n;i++)S.projs.push({k:'shard',team:'boss',x:(Math.random()*2-1)*ARENA,y:22,z:0,vx:0,vy:0,vz:0,t:-i*.16,l:9,col:'#c084fc',s:1})}
  if(b.st>2.6)return true}},
 nova:{w:0,sup:1,run(S,b,dt){const tele=1.9,dur=1.3;
  if(b.st===0){const tt=S.heroes.find(h=>h.bf.taunt>0&&!h.down);b.side=tt?Math.sign(tt.x||1):(targetable(S).reduce((s,h)=>s+Math.sign(h.x||1),0)>=0?1:-1);
   fx(S,'w','⚠ NOVA CANNON','get to the other side');fx(S,'s','super');b.leanT=-.15}
  if(b.st<tele){b.nova=.15+.25*Math.abs(Math.sin(S.t*12));b.eye=b.st/tele*1.4}
  else if(b.st<tele+dur){if(!b.fired){b.fired=1;fx(S,'s','slam');fx(S,'s','laser');fx(S,'k',1.6,.08);fx(S,'f',.08)}b.leanT=.1;b.nova=.45;
   b.beam=['nova',b.side*(ARENA+1)/2,1.5];S.heroes.forEach(h=>{if(h.x*b.side>-.2)hitHero(S,h,40,b.side)})}
  else{b.beam=null;b.nova=0;b.eye=0;b.leanT=0;return true}}},
 blackhole:{w:0,sup:1,run(S,b,dt){const dur=4.2;
  if(b.st===0){fx(S,'w','⚠ BLACK HOLE','run against the pull');fx(S,'s','super');b.leanT=.12}
  const u=b.st/dur;b.hole=Math.min(1,b.st*2)*(1-Math.max(0,u-.9)*10);
  if(b.st>.4&&b.st<dur){S.heroes.forEach(h=>{if(h.down||h.sup)return;const dx=-h.x;h.vx+=Math.sign(dx)*16*dt;h.pull=Math.sign(dx)*5.2;if(Math.abs(h.x)<1.3&&h.y<3.4)hitHero(S,h,12,-Math.sign(dx)||1)});
   if(b.phase>2&&Math.random()<dt*2.5){const t=pick(targetable(S));if(t)bossShot(S,t,22)}}
  if(b.st>=dur){b.hole=0;S.heroes.forEach(h=>h.pull=0);b.leanT=0;return true}}}};

const BOSS_DEPTH={intro:-22,shock:-12.5,starfall:-13.5,blackhole:-15,stag:-15,sweep:-21,volley:-19.5,nova:-23,dying:null};
function updBoss(S,dt){const b=S.boss;b.st+=dt;b.flash-=dt;b.ovCd-=dt;
 {const zt=b.state in BOSS_DEPTH?BOSS_DEPTH[b.state]:-17+Math.sin(S.t*.45)*2.5;if(zt!=null&&!(b.fz.freeze>0||b.fz.tstop>0))b.z+=(zt-b.z)*Math.min(1,dt*1.1)}
 for(const k in b.fz)if(b.fz[k]>0)b.fz[k]-=dt;
 if(b.fz.burn>0){b.burnAcc=(b.burnAcc||0)+dt*(b.burnHot>0?60:15);b.burnHot-=dt;if(b.burnAcc>=10){hurtBoss(S,null,Math.floor(b.burnAcc),{dot:1,quiet:1});b.burnAcc%=1}}
 if(b.corrode>0){b.corT=(b.corT||0)+dt;if(b.corT>8){b.corrode=Math.max(0,b.corrode-1);b.corT=0}}
 const tgt=targetable(S)[0];b.yaw+=((tgt?Math.atan2(tgt.x,22)*.55:0)-b.yaw)*Math.min(1,dt*2);
 b.lean+=(b.leanT-b.lean)*Math.min(1,dt*(b.leanT>b.lean?10:3));
 if(b.state==='intro'){const u=Math.min(1,b.st/3.2);b.rise=b.rest-30*Math.pow(1-u,3);if(Math.random()<.3)fx(S,'b',(Math.random()-.5)*16,.2,-10,'#8b5cf6',2,10,.8);if(u>=1){b.state='idle';b.st=0;b.next=1.2;fx(S,'s','roar');fx(S,'k',.8,0)}return}
 if(b.state==='dying'){b.rise-=dt*(2+b.st*6);b.lean=Math.sin(b.st*30)*.04;if(Math.random()<.5){const H=head(S);fx(S,'b',H.x+(Math.random()-.5)*12,Math.max(1,H.y-Math.random()*16),H.z+4,Math.random()<.5?'#e879f9':'#38bdf8',6,12,.9)}
  if(b.st>4.2&&S.phase==='play'){S.phase='end';S.win=true;if(!S.done.includes(b.id))S.done.push(b.id);if(b.def&&b.def.mega)S.complete=true}return}
 if(b.fz.freeze>0||b.fz.tstop>0){b.beam=null;b.tele=null;b.eye=0;b.st-=dt;return}
 b.spd=(b.phase>2?1.35:b.phase>1?1.15:1)*(b.def?b.def.spd:1)*(b.fz.chill>0?.75:1)*(b.fz.root>0?.8:1);
 if(b.state==='stag'){b.stagger-=dt;b.lean=-.1+Math.sin(S.t*25)*.03;if(b.stagger<=0){b.state='idle';b.st=0;b.next=.8}return}
 if(b.state==='idle'){b.leanT=0;b.next-=dt;b.supT-=dt;
  if(b.next<=0&&alive(S).length){let p;
   const D=b.def||BOSSES[5];
   if(b.phase>1&&b.supT<=0&&D.sups.length){p=D.sups[Math.floor(Math.random()*D.sups.length)];b.supT=b.phase>2?13:17}
   else{const pool=Object.entries(ATTACKS).filter(([k,a])=>!a.sup&&D.atk.includes(k)&&(k!==b.last||D.atk.length<2));let r=Math.random()*pool.reduce((s,[,a])=>s+a.w,0);p=pool.find(([,a])=>(r-=a.w)<0)[0]}
   b.state=p;b.last=p;b.st=0;b.fired=0}return}
 const A=ATTACKS[b.state];if(!A)return;if(b.st===dt)b.st=0;const done=A.run(S,b,dt);if(b.st===0)b.st=1e-6;
 if(done){b.state='idle';b.st=0;b.next=(b.phase>2?.7:b.phase>1?1.0:1.5)+Math.random()*.6-.1*(S.heroes.length-1)}}

/* ---------------- heroes ---------------- */
const STYLE=r=>r.heavy?[{dur:.36,a0:.12,a1:.22,dmg:22},{dur:.38,a0:.12,a1:.24,dmg:24},{dur:.55,a0:.2,a1:.36,dmg:44}]
 :r.fast?[{dur:.2,a0:.05,a1:.12,dmg:10},{dur:.2,a0:.05,a1:.12,dmg:11},{dur:.32,a0:.08,a1:.2,dmg:22}]
 :[{dur:.26,a0:.07,a1:.16,dmg:14},{dur:.28,a0:.08,a1:.18,dmg:15},{dur:.42,a0:.12,a1:.28,dmg:30}];
function basic(S,h){const r=ROSTER[h.ch];
 if(!r.melee){h.act={k:'shoot',t:0,dur:.28};const st=r.el==='ice'?['chill',1.5]:r.el==='fire'?['burn',1.5]:r.el==='shock'?['shock',1.5]:null;
  shoot(S,h,16,{el:r.el,st,on:r.n==='Lumen'?'heal3':r.n==='Brew'?'corrode1':null,k:{bow:'arrow',gun:'bullet',lyre:'note',flask:'flask'}[r.w]||'orb'});fx(S,'s','shot');return}
 const v=h.comboGap<.45?(h.combo+1)%3:0;h.combo=v;const d=STYLE(r)[v];h.act={k:'atk',v,t:0,dur:d.dur,d,hit:0};h.comboGap=9;fx(S,'s',r.w==='blade'||r.w==='daggers'||r.w==='scythe'||r.w==='axe'||r.w==='swordshield'?'slash':'punch');if(!h.ground)h.vy=Math.max(h.vy,2)}
function special(S,h,s){if(h.cd[s]>0||h.down||h.sup||(h.act&&h.act.k!=='atk'&&h.act.k!=='shoot'))return;const r=ROSTER[h.ch];h.cd[s]=r.ab[s].cd;AB[r.n][s](S,h)}
export function step(S,dt,inputs){S.t+=dt;if(S.phase!=='play'){S.fx.length>400&&(S.fx.length=0);return}
 S.elapsed+=dt;
 for(let i=S.timers.length-1;i>=0;i--){const t=S.timers[i];t.t-=dt;if(t.t<=0){S.timers.splice(i,1);t.fn()}}
 for(const h of S.heroes)updHero(S,h,dt,inputs[h.id]||{});
 updBoss(S,dt);updProjs(S,dt);updZones(S,dt);updSums(S,dt);
 if(S.heroes.length&&S.heroes.every(h=>h.down)){S.loseT+=dt;if(S.loseT>1.6){S.phase='end';S.win=false}}else S.loseT=0}
function updHero(S,h,dt,I){h.inv-=dt;h.hurtT-=dt;h.comboGap+=dt;
 const cdRate=h.bf.oc>0?2:1;for(let s=0;s<3;s++)h.cd[s]=Math.max(0,h.cd[s]-dt*cdRate);
 for(const k in h.bf)if(h.bf[k]>0)h.bf[k]-=dt;if(!(h.bf.guard>0)&&h.link&&!(h.bf.linked>0))h.link=0;
 if(h.bf.hot>0)heal(S,h,6*dt,true);
 h.histT+=dt;if(h.histT>=.5){h.histT=0;h.hist.push(h.hp);if(h.hist.length>6)h.hist.shift()}
 // presses: a counter that grows on every press, so a tap shorter than a frame is never lost
 const pc=I.pc||{},edge=k=>{const v=pc[k]||0,e=v>(h.pc[k]||0);h.pc[k]=v;return e};
 const eU=edge('u'),eA=edge('a'),eS=[edge('s0'),edge('s1'),edge('s2')];
 if(h.down){h.downT-=dt;h.vx*=.9;h.x+=h.vx*dt;
  const helper=S.heroes.find(o=>o!==h&&!o.down&&Math.abs(o.x-h.x)<1.7&&o.ground);
  if(helper){h.revive+=dt;if(Math.random()<.3)fx(S,'b',h.x,.8,0,'#22d3ee',1,3,.4)}else h.revive=Math.max(0,h.revive-dt);
  if((h.revive>=1.5||h.downT<=0)&&alive(S).length)revive(S,h,h.revive>=1.5?.55:.35);return}
 if(h.sup){updSuper(S,h,dt);return}
 const dir=(I.r?1:0)-(I.l?1:0),r=ROSTER[h.ch];
 if(h.act){const a=h.act;a.t+=dt;
  if(a.k==='atk'){const d=a.d,m=d.multi||1;const idx=a.t<d.a0||a.t>d.a1?-1:Math.min(m-1,Math.floor((a.t-d.a0)/((d.a1-d.a0)/m+1e-6)));
   if(idx>=0&&a.hit<=idx){a.hit=idx+1;
    if(Math.abs(h.x)<BOSS_REACH){const H=head(S),hy=Math.max(2,Math.min(H.y-3,(h.y+2)*2.2+3));const st=r.el==='shock'?['shock',1.5]:r.el==='fire'?['burn',1.5]:null;
     hurtBoss(S,h,d.dmg,{x:h.x+h.face*.8,y:hy,big:a.v===2,el:r.el,st});
     if(a.stag)stag(S,1);if(a.holy)S.heroes.forEach(o=>{if(Math.abs(o.x-h.x)<4)heal(S,o,10)});
     if(a.pound){S.projs=S.projs.filter(p=>!(p.team==='boss'&&p.k==='wave'&&Math.abs(p.x-h.x)<4));fx(S,'r',h.x,'#d6a46b',4,.4);fx(S,'k',.6,.05)}}
    else fx(S,'tx','too far',h.x,h.y+2.6,0,'#a9a3d6',13);
    if(r.el==='shock')fx(S,'z',h.x+h.face*.6,h.y+1.6,.35,h.x+h.face*1.8,h.y+1.6,.35,r.col,.05,.4)}
   h.vx=h.face*(a.v===2?5:2.5)*(a.t<a.dur*.5?1:0)}
  if(a.k==='dash'){h.vx=h.face*26;h.vy=0;if(!a.hit&&Math.abs(h.x)<BOSS_REACH){a.hit=1;hurtBoss(S,h,70,{el:'shock',st:['shock',3],big:1,y:4})}
   fx(S,'z',h.x-h.face*1.5,h.y+1.2,0,h.x,h.y+1.2,0,r.col,.06,.5)}
  if(a.k==='cast'||a.k==='wave'||a.k==='shoot')h.vx*=.8;
  if(a.t>=a.dur/(h.bf.ramp>0?2:1)){h.act=null;h.comboGap=0}}
 else{const spd=7.2*(h.bf.rush>0||h.bf.ramp>0?1.35:1);h.vx=dir*spd+(h.pull||0);if(dir)h.face=dir;
  if(eU&&h.jumps<2){h.vy=h.jumps?10.5:12;h.jumps++;h.ground=false;fx(S,'s','jump');if(h.jumps===2)fx(S,'b',h.x,h.y,0,r.col,8,3,.3)}
  if(h.hurtT<=0&&(eA||(I.a&&h.comboGap>.04)))basic(S,h)}
 if(h.hurtT>0)h.vx*=.9;
 for(let s=0;s<3;s++)if(eS[s])special(S,h,s);
 const g=h.bf.lift>0?GRAV*.25:GRAV;h.vy-=g*dt;if(h.bf.lift>0)h.vy=Math.max(h.vy,-2);
 h.x+=h.vx*dt;h.y+=h.vy*dt;if(h.y<=0){if(!h.ground&&h.vy<-6)fx(S,'b',h.x,0,0,'#ffffff',4,2,.2);h.y=0;h.vy=0;h.ground=true;h.jumps=0}else h.ground=false;
 h.x=Math.max(-ARENA,Math.min(ARENA,h.x))}
function updSuper(S,h,dt){const s=h.sup,r=ROSTER[h.ch];s.t+=dt;h.inv=.3;const H=head(S);
 if(s.st==='float'||s.st==='rain'){h.vx=0;h.vy=0;h.y+=(2.2-h.y)*Math.min(1,dt*4)}
 if(r.n==='Storm'){const tick=.22;while(s.k<Math.floor(s.t/tick)&&s.t<s.dur-.3){s.k++;const tx=H.x+(Math.random()-.5)*10,ty=H.y-Math.random()*14;
   fx(S,'z',h.x,h.y+2.2,0,tx,ty,H.z+3,'#93c5fd',.16,1.6);hurtBoss(S,h,24,{x:tx,y:ty,col:'#93c5fd',el:'shock'});fx(S,'s','zap')}
  if(s.t>=s.dur-.3&&!s.fin){s.fin=1;for(let k=0;k<5;k++)fx(S,'z',(Math.random()-.5)*30,50,H.z,H.x,H.y,H.z,'#93c5fd',.4,3);hurtBoss(S,h,140,{x:H.x,y:H.y,big:1,col:'#fff'});fx(S,'f',.2);fx(S,'k',1.4,.12);fx(S,'s','big')}}
 if(s.st==='cuts'){const tick=.16;h.vy=0;h.y+=((s.t<s.dur-.2?3.5:0)-h.y)*Math.min(1,dt*8);while(s.k<Math.floor(s.t/tick)&&s.t<s.dur-.2){s.k++;h.x=(Math.random()-.5)*8;h.face=Math.random()<.5?1:-1;
   const y=H.y-4-Math.random()*12;fx(S,'z',h.x-6,y-2,-6,h.x+6,y+2,-6,'#ffd23f',.12,.2);hurtBoss(S,h,22,{x:h.x,y,col:'#ffd23f'});fx(S,'s','slash')}
  if(s.t>=s.dur-.2&&!s.fin){s.fin=1;h.x=s.home;fx(S,'z',-14,H.y-6,-8,14,H.y-10,-8,'#ffd23f',.6,.3);hurtBoss(S,h,140,{x:H.x,y:H.y-8,big:1,col:'#ffe066'});fx(S,'f',.2);fx(S,'k',1.4,.12);fx(S,'s','big')}}
 if(s.st==='rain'){const tick=.1;while(s.k<Math.floor(s.t/tick)&&s.k<30){s.k++;shoot(S,h,15,{k:'arrow',sp:40})}}
 if(s.st==='flurry'){const tick=s.dur/s.n;h.vx=0;if(Math.abs(h.x)>BOSS_REACH-1)h.x+=Math.sign(-h.x)*dt*20;
  while(s.k<Math.floor(s.t/tick)&&s.k<s.n){s.k++;if(Math.abs(h.x)<BOSS_REACH)hurtBoss(S,h,s.per,{x:h.x+h.face,y:3+Math.random()*4});fx(S,'s','punch')}
  if(s.fin&&s.t>=s.dur-.05&&!s.done){s.done=1;hurtBoss(S,h,s.fin,{big:1,y:5})}}
 if(s.st==='leap'){h.vy-=GRAV*dt;h.y+=h.vy*dt;h.x+=(0-h.x)*Math.min(1,dt*2);if(h.y<=0&&s.t>.3&&!s.fin){s.fin=1;h.y=0;hurtBoss(S,h,300,{big:1,y:4,col:'#fde68a'});fx(S,'k',1.6,.1);fx(S,'b',h.x,.2,0,'#d6a46b',60,12,.8);fx(S,'s','slam');S.projs=S.projs.filter(p=>!(p.team==='boss'&&p.k==='wave'))}}
 if(s.t>=s.dur||(s.st==='leap'&&s.fin)){h.sup=null;h.vy=s.st==='leap'?0:-2;h.y=Math.max(0,h.y)}}

function updProjs(S,dt){const b=S.boss,stop=b.fz.tstop>0;
 for(let i=S.projs.length-1;i>=0;i--){const p=S.projs[i];if(!p)continue;let gone=!!p.dead;
  if(gone){S.projs.splice(i,1);continue}
  if(p.team==='hero'){p.l-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
   if(p.l<=0){gone=true;const h=S.heroes.find(o=>o.id===p.owner);hurtBoss(S,h,p.dmg,{x:p.x,y:p.y,el:p.el,st:p.st,big:p.big,col:p.col});
    if(p.on==='heal3'){const w=weakest(S);if(w)heal(S,w,3,true)}if(p.on==='corrode1')b.corrode=Math.min(10,b.corrode+1);if(p.on==='corrode3')b.corrode=Math.min(10,b.corrode+3)}}
  else if(stop){}
  else if(p.k==='bolt'){let sp=1;for(const z of S.zones)if(z.k==='slow'&&Math.abs(p.x-z.x)<z.w/2&&p.z>-3)sp=.3;
   p.l-=dt;p.x+=p.vx*dt*sp;p.y+=p.vy*dt*sp;p.z+=p.vz*dt*sp;gone=p.l<=0||p.y<.1;
   if(p.y<.3)fx(S,'b',p.x,.2,p.z,'#ff5ca8',8,6,.35);
   for(const z of S.zones)if(z.k==='wall'&&Math.abs(p.x-z.x)<z.w&&p.z>-1.5){gone=true;fx(S,'b',p.x,p.y,p.z,z.col,8,5,.3)}
   if(!gone&&Math.abs(p.z)<1.2)for(const h of S.heroes){if(Math.abs(h.x-p.x)<.6&&Math.abs(h.y+1.3-p.y)<1.2){if(hitHero(S,h,14,Math.sign(p.vx)||1)||h.bf.shield>0||h.bf.inv>0){gone=true;fx(S,'b',p.x,p.y,p.z,'#ff5ca8',10,6,.35)}}}}
  else if(p.k==='wave'){p.x+=p.vx*dt;S.heroes.forEach(h=>{if(Math.abs(h.x-p.x)<.5&&h.y<1.05)hitHero(S,h,16,Math.sign(p.vx))});if(Math.random()<.3)fx(S,'b',p.x,.1,0,'#8b5cf6',1,4,.3);
   for(const z of S.zones)if(z.k==='wall'&&z.stopWaves&&Math.abs(p.x-z.x)<z.w){gone=true;fx(S,'b',p.x,.5,0,z.col,16,6,.4)}
   if(Math.abs(p.x)>ARENA+2)gone=true}
  else if(p.k==='shard'){p.t+=dt;const fall=1.25;if(p.t>fall-.45){const u=Math.min(1,(p.t-(fall-.45))/.45);p.y=22*(1-u)+.5}
   for(const z of S.zones)if(z.k==='wall'&&Math.abs(p.x-z.x)<z.w+.6&&p.t>fall-.45&&p.y<8){gone=true;fx(S,'b',p.x,p.y,0,z.col,14,6,.4)}
   if(!gone&&p.t>=fall){gone=true;fx(S,'b',p.x,.3,0,'#c084fc',22,9,.6);fx(S,'s','slam');fx(S,'k',.35,0);S.heroes.forEach(h=>{if(Math.abs(h.x-p.x)<1.25&&h.y<2)hitHero(S,h,20,Math.sign(h.x-p.x)||1)})}}
  if(gone)S.projs.splice(i,1)}}
function updZones(S,dt){for(let i=S.zones.length-1;i>=0;i--){const z=S.zones[i];z.t-=dt;
 if(z.k==='sanct')S.heroes.forEach(h=>{if(Math.abs(h.x-z.x)<z.w/2){if(h.down&&z.t<z.dur-1)revive(S,h,.3);heal(S,h,15*dt,true)}});
 if(z.t<=0)S.zones.splice(i,1)}}
function updSums(S,dt){for(let i=S.sums.length-1;i>=0;i--){const s=S.sums[i];s.t-=dt;s.cd-=dt;const o=S.heroes.find(h=>h.id===s.owner);
 if(s.k==='turret'&&s.cd<=0&&o){s.cd=.4;shoot(S,{...o,x:s.x,y:.4,face:1},12,{k:'bullet',col:'#fdba74'})}
 if(s.k==='treant'){s.x+=(Math.sign(-s.x)*Math.max(0,Math.abs(s.x)-3))*dt;if(s.cd<=0&&o){s.cd=.8;hurtBoss(S,o,40,{x:s.x,y:5,col:'#a3e635'});fx(S,'k',.3,0);fx(S,'s','slam')}}
 if(s.k==='clone'&&s.cd<=0&&o){s.cd=.3;hurtBoss(S,o,20,{x:s.x,y:3+Math.random()*4,col:'#f43f5e'});fx(S,'s','slash')}
 if(s.t<=0)S.sums.splice(i,1)}}

/* ---------------- CPU allies ---------------- */
const aiState={};
export function cpuInput(S,h,dt){const A=aiState[h.id]||(aiState[h.id]={pc:{u:0,a:0,s0:0,s1:0,s2:0},t:0});const I={pc:A.pc};
 if(h.down||h.sup||S.phase!=='play')return I;const b=S.boss,r=ROSTER[h.ch];
 const down=S.heroes.find(o=>o.down&&o!==h);
 let goal=r.melee?(Math.abs(h.x)>5?Math.sign(h.x)*3.5:h.x):(Math.abs(h.x)<3||Math.abs(h.x)>7?Math.sign(h.x||1)*5:h.x);
 if(down)goal=down.x;if(b.state==='nova')goal=-b.side*5;if(b.state==='blackhole')goal=Math.sign(h.x||1)*7;
 if(goal-h.x>.4)I.r=1;else if(goal-h.x<-.4)I.l=1;
 const danger=S.projs.some(p=>(p.team==='boss'&&p.k==='wave'&&Math.abs(p.x-h.x)<2.2&&Math.sign(h.x-p.x)===Math.sign(p.vx))||(p.k==='shard'&&Math.abs(p.x-h.x)<1.3&&p.t>.6))||(b.beam&&b.beam[0]==='sweep'&&Math.abs(b.beam[1]-h.x)<2.5);
 if(danger&&h.ground)A.pc.u++;
 A.t-=dt;if(A.t<0){A.t=.15;if(!danger&&(!r.melee||Math.abs(h.x)<6))I.a=1;
  for(let s=0;s<3;s++)if(h.cd[s]<=0&&Math.random()<.35)A.pc['s'+s]++}
 return I}

/* ---------------- snapshot for the network ---------------- */
const HF=['id','ch','name','owner','cpu','x','y','vx','face','hp','maxHp','down','downT','revive','inv','hurtT','ground','jumps','cd','link'];
export function snapshot(S){const R=v=>typeof v==='number'?r2(v):v;
 return {t:r2(S.t),el:r2(S.elapsed),ph:S.phase,win:S.win,bid:S.bossId,done:S.done,complete:S.complete,
  h:S.heroes.map(h=>{const o={};for(const k of HF)o[k]=Array.isArray(h[k])?h[k].map(R):R(h[k]);
   o.act=h.act?{k:h.act.k,v:h.act.v||0,t:r2(h.act.t),dur:h.act.dur}:null;o.sup=h.sup?{t:r2(h.sup.t),st:h.sup.st}:null;
   o.bf={};for(const k in h.bf)if(h.bf[k]>0)o.bf[k]=r2(h.bf[k]);return o}),
  b:(()=>{const b=S.boss,o={};for(const k of ['id','h','col','hp','max','state','st','phase','rise','z','lean','yaw','flash','eye','tele','nova','hole','marks','corrode','side'])o[k]=R(b[k]);
   o.beam=b.beam?b.beam.map(R):null;o.fz={};for(const k in b.fz)if(b.fz[k]>0)o.fz[k]=r2(b.fz[k]);return o})(),
  p:S.projs.map(p=>[p.k,r2(p.x),r2(p.y),r2(p.z),p.col,r2(p.vx),r2(p.vy),r2(p.vz),r2(p.t||0),p.s||1]),
  z:S.zones.map(z=>[z.k,r2(z.x),z.w,r2(z.t),z.dur,z.col||'']),
  m:S.sums.map(s=>[s.k,r2(s.x),r2(s.t),s.owner])}}
