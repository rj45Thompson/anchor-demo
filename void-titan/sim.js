// Stickman Boss Fight - the fight itself, with no drawing and no network.
// The host runs step(); everyone else only draws the snapshots it sends (net.js).
// Visual and sound effects are pushed onto S.fx as small arrays and played by view.js.

export const ARENA = 11, BOSS_REACH = 7.2, BOSS_Z = -18, BOSS_H = 40, REST = -5, HEAD_Y = BOSS_H * 0.41;
export const MAX_HEROES=5;export const MAX_VS=8;   // team versus (versus.js) seats up to 8
// pacing (RJ 12-10: "slow the action down quite considerably, but make the punches fast"): the WORLD (boss, minions, boss shots, hero walking, jumping and
// knockback) runs at this share of real time; the hero's own attack actions, cooldowns, presses and shots stayed at full speed (until UC-SBF26 below). S.pace overrides it (tests).
// UC-SBF26 1 (RJ 12-11: "slow down the action a bit more by twenty percent except light punch"): 0.6 -> 0.48, the world 20 % slower again
export const WORLD_SPEED = 0.48;
// UC-SBF26 2 (RJ 12-11, same words): every hero action EXCEPT the light punch (medium, heavy, specials, supers, ability delays, hero shots in flight)
// runs on an action clock at this share of real time; cooldowns, mana, buffs, the press buffer and the light combo window stay in real seconds.
// UC-SBF26 3: the light (the 'a' input, act w 0) stays at full speed (isLight). S.actPace overrides this factor (tests, UC-SBF26 3b).
export const ACTION_SPEED = 0.8;
const isLight=a=>!!a&&a.w===0&&(a.k==='atk'||a.k==='shoot');   // UC-SBF26 3: attack(S,h,0) is the only place an act gets w 0 (abilities set no w)
const GRAV = 30;
// UC-FACING-MISS (RJ 12-11): a melee swing or a saw cut lands only on what the hero faces; standing within FACE_FREE of the target's centre, either side is in front
export const FACE_FREE=3;
export const facesAt=(h,x)=>Math.abs(h.x-x)<FACE_FREE||Math.sign(x-h.x)===(h.face||1);
// UC-SBF26 4 (RJ 12-11: "make jumps much longer"): a hero in a jump (h.jumps>0, not flung) takes off as before (JUMP_V, JUMP_V2 for the double
// jump) and rises under JUMP_RISE_G (the old 30, so every dodge that needs the first instants of a jump - the Grab, the floor rings - keeps its
// timing); while its vertical speed is within JUMP_HANG_V it floats under the light JUMP_HANG_G (the floaty top), then falls under JUMP_FALL_G.
// Airtime about 1.6x the 12-10 jump; apex 2.51, a little above its 2.35 but under 2.6, so one jump still reaches only the low platforms
// (2.2-2.4) and the Seraph's 2.6 tops stay a double jump (a try at 2.73 landed heroes there, over the Halo Rings). Knockback, ledges, downed heroes keep GRAV.
export const JUMP_V = 12.2, JUMP_V2 = 10.5, JUMP_RISE_G = 30, JUMP_HANG_V = 1.5, JUMP_HANG_G = 14, JUMP_FALL_G = 48;
// BossRipperPro mods (mods.js): S.mod is a checked, compiled mod or absent; every reader below falls back to the normal game ONLY when no mod is loaded
const gv=S=>GRAV*(S.mod?S.mod.r.gravity:1);
// UC-SBF16: the MOBA layer (levels, mana, talents, gold, shop, buyback); its data lives in moba.js, its rules at the end of this file
import {vsHurt,vsProj,vsShoot,vsTick,vsCpu,vsSnap} from './versus.js';   // TEAM VERSUS: the hero-vs-hero mode lives in versus.js; S.vs is null in a boss fight
import {FINALE_GOLD_PER_HERO,FINALE_WAVES,FINALE_WAVE_GAP,FINALE_COINS_PER_HERO,LV_MAX,MAX_ITEMS,TAL_LV,SUPER_LV,RATE,XPT,lvOf,ITEM_BY,CPU_BUY,talentPair,sumMods,manaCostOf,buybackCostOf,talentsPending,SAW,sawRate,sawStage} from './moba.js';
export * from './moba.js';
import {coinEarn,coinsStep,coinsFlush,surfaceOf} from './coins.js';   // coins: gold made visible (coins.js)
let CUR=null;   // the hero whose ability is running right now: heals and kills are credited to it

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
 // UC-SBF7 step 1: the two stickmen, drawn and animated procedurally rather than from a model
 {n:'Doodle', stick:1, role:'DPS', col:'#f1f5f9', w:'fists', el:'phys', melee:1, ic:'✏️',
  tip:'Tag Team pulls every ally’s specials closer. Scribble Storm shreds a frozen or rooted boss.',
  ab:[{n:'Flip Kick',ic:'🦶',cd:3.5,d:'2 kicks of 40 that launch you up'},
      {n:'Tag Team',ic:'🤝',cd:10,d:'Allies within 6: specials 1.5 s closer'},
      {n:'Scribble Storm',ic:'🌀',cd:26,d:'SUPER: 24 strikes of 14, then 120',sup:1}]},
 {n:'Sketch', stick:1, role:'SUP', col:'#fbbf24', w:'staff', el:'phys', melee:0, ic:'📐',
  tip:'Erase wipes every boss shot off the screen. Redraw brings the whole team back.',
  ab:[{n:'Draw Wall',ic:'🧱',cd:9,d:'A wall that blocks lasers, shards and shock waves 5 s'},
      {n:'Erase',ic:'🧽',cd:12,d:'Every boss shot and shard on screen vanishes'},
      {n:'Redraw',ic:'✍️',cd:28,d:'SUPER: revive every downed ally at 40%, heal everyone 25',sup:1}]},
];

/* ---------------- the bosses: pick them in any order, then the Mega Boss ----------------
   h = height in world units (the void hides the lower half), hp = HP multiplier, spd = attack speed,
   atk = the attacks it knows (basic ones plus its two signature attacks, UC-SBF8), sups = its super moves
   (used from phase 2), laser = laser colour.                                                        */
const ALL=['sweep','volley','shock','starfall','brood'];
export const BOSSES=[
 {id:'champion',n:'Cosmic Champion',wake:'THE CHAMPION AWAKENS',stars:1,h:30,hp:1.1,spd:.85,atk:['sweep','volley','shock','maceslam','rally','brood'],sups:[],laser:'#fde047',glow:.12,tip:'Slow, no super moves. Star Slam and a Rally of homing stars.'},
 {id:'knight',n:'Celestial Knight',wake:'THE KNIGHT AWAKENS',stars:2,h:33,hp:1.82,pause:.5,spd:.95,atk:[...ALL,'lance','shieldwall'],sups:[],laser:'#60a5fa',tip:'Lance Charge (jump the low one) and a Shield Wall that bounces shots back.'},
 {id:'seraph',n:'Gilded Seraph',wake:'THE SERAPH AWAKENS',stars:3,h:34,hp:1.44,dmg:1,dmgBare:2,spd:1,atk:['sweep','volley','starfall','halo','feathers','grab'],sups:['nova'],laser:'#fef08a',tip:'Halo Rings, Judgement Feathers, the Nova Cannon, and a Grab.'},
 {id:'sovereign',n:'Void Sovereign',wake:'THE SOVEREIGN AWAKENS',stars:3,h:36,hp:2.7,dmg:1,spd:1.05,atk:[...ALL,'gravwell','clones','grab'],sups:['blackhole'],laser:'#c084fc',glow:1.5,tip:'Gravity Well, Void Clones, the Black Hole, and a Grab.'},
 {id:'vharaxis',n:'Vharaxis the World Eater',wake:'VHARAXIS AWAKENS',stars:4,h:38,hp:2.3,pause:.25,dmg:1,spd:1.12,atk:[...ALL,'devour','meteors','grab'],sups:['nova','blackhole'],laser:'#ff4d2e',glow:1.6,tip:'Fast. Devours you to heal, calls Meteor Swarms, grabs, both super moves.'},
 {id:'colossus',n:'Void Colossus',wake:'THE COLOSSUS AWAKENS',stars:5,h:40,hp:4.65,pause:.1,dmg:1,big:.3,bigBare:.25,spd:1.2,atk:[...ALL,'collapse','horizon','grab'],sups:['nova','blackhole'],laser:'#ff2d75',mega:1,tip:'MEGA BOSS. Collapse, Event Horizon and a Grab. Beat the other five to face it.'}];
export const bossDef=id=>BOSSES.find(b=>b.id===id)||BOSSES[5];
// Platform-fighter stages (2026-12-10): soft platforms over the walkway, one layout per boss, [x0, x1, top y]. A hero jumps up through
// them from below and lands when falling onto the top; Down drops through. One jump (apex 2.51 since UC-SBF26 4) reaches 2.2-2.4, the double jump (about 4.4)
// reaches the high ones. Floor shockwaves pass under them; the high lance, beams and anything aimed still reach a hero on one.
export const PLATS={
 champion:[[-7.2,-3.6,2.2],[3.6,7.2,2.2]],
 knight:[[-9,-5.6,2.2],[-1.9,1.9,3.6],[5.6,9,2.2]],
 seraph:[[-6.4,-2.4,2.6],[2.4,6.4,2.6]],
 sovereign:[[-8.6,-5,2.4],[-1.4,1.4,3.8],[5,8.6,2.4]],
 vharaxis:[[-3.4,3.4,2.4]],
 colossus:[[-9.6,-6.2,2.2],[-4.2,-1,3.7],[1,4.2,3.7],[6.2,9.6,2.2]]};
export const platsOf=id=>PLATS[id]||[];
// the stage the fight is on: a mod's own platforms for this boss, else the boss's normal set
export const platsFor=S=>{if(S.vs)return platsOf(S.vs.stage);const id=S.boss&&S.boss.id;return S.mod&&S.mod.plats[id]||platsOf(id)};
// a boss's definition in this fight: the mod's merged one (mods.js compileMod) or the normal one
export const defOf=(S,id)=>S.mod&&S.mod.bosses[id]||bossDef(id);
// the platform top a falling hero lands on between y0 (last step) and y1 (this step), or null; the walkway (0) is handled by the caller
function landOn(S,x,y0,y1){let best=null;for(const p of platsFor(S))if(x>=p[0]&&x<=p[1]&&p[2]<=y0+1e-4&&p[2]>=y1&&(best==null||p[2]>best))best=p[2];return best}
export function newState(o={}){return {...(o.pace!=null?{pace:o.pace}:{}),...(o.actPace!=null?{actPace:o.actPace}:{}),t:0,elapsed:0,phase:'select',win:null,boss:newBoss(BOSSES[5],1),bossId:null,done:[],complete:false,heroes:[],projs:[],zones:[],sums:[],fx:[],timers:[],nid:1,loseT:0,coins:[],cid:1,cs:0x2f6e2b1}}
const CBASE=6000, CPER=3000;
function newBoss(def,n){const hp=Math.round((CBASE+CPER*Math.max(0,n-1))*def.hp),rest=REST*def.h/40;
 return {id:def.id,n:def.n,h:def.h,hy:def.h*.41,rest,col:def.laser,def,per:Math.round(CPER*def.hp),hp,max:hp,state:'intro',st:0,phase:1,rise:rest-30,z:-22,lean:0,leanT:0,yaw:0,flash:0,next:1.2,supT:16,last:'',
 stagger:0,spd:1,side:1,dir:1,k:0,fired:0,eye:0,tele:null,beam:null,nova:0,hole:0,fz:{},marks:0,corrode:0,ovCd:0,wall:0,chain:null,opt:{}}}
export function bossOpen(S,id){const d=BOSSES.find(b=>b.id===id);if(!d)return false;if(S.short)return true;   // ?short=1: any boss, beaten or not, can be fought again at once
 if(S.done.includes(id))return false;return d.mega?S.done.length>=BOSSES.length-1:true}
export function pickBoss(S,id){if(S.phase!=='select'||!bossOpen(S,id)||!S.heroes.length)return false;const def=defOf(S,id);
 S.boss=newBoss(def,S.heroes.length);if(def.hpBare&&S.heroes.every(h=>!(h.items&&h.items.length))){S.boss.hp=S.boss.max=Math.round(S.boss.max*def.hpBare)}   // nobody wears an item: the last boss has less health (the geared fight keeps its length)
 if(S.short){S.boss.hp=S.boss.max=Math.max(1,Math.round(S.boss.max*.08))}S.bossId=id;   // ?short=1: a boss with a twelfth of the health, a result in under a minute
S.projs=[];S.zones=[];S.sums=[];S.mobs=[];S.timers=[];S.elapsed=0;S.team=0;S.meter=0;S.surge=0;S.fullT=0;S.loseT=0;S.win=null;S.timeUp=false;S.phase='play';
 S.heroes.forEach((h,i)=>{Object.assign(h,{hp:h.maxHp,down:false,downT:0,revive:0,inv:2,hurtT:0,act:null,sup:null,cd:[0,0,0],bf:{},pull:0,link:0,held:0,fling:0,vx:0,vy:0,y:0,sawR:0,sawT:0,sawC:0,sawN:0,sawG:0,sawSum:0,x:(i-(S.heroes.length-1)/2)*2.6+(S.introX||0)});fresh(S,h)});   // S.introX: a phone on its side stands the heroes in the left third, so the boss is seen whole in its intro
 fx(S,'w',def.n.toUpperCase(),S.mod&&S.mod.text.intro||(def.mega?'THE MEGA BOSS RISES':'rises from the void'),'stage');fx(S,'s','roar');return true}
export function toSelect(S){coinsFlush(S);S.coins=[];if(S.complete){S.done=[];S.complete=false;S.heroes.forEach(h=>newRun(S,h))}S.phase='select';S.win=null;S.projs=[];S.zones=[];S.sums=[];S.mobs=[];S.timers=[];
 S.heroes.forEach(h=>Object.assign(h,{hp:h.maxHp,down:false,act:null,sup:null,bf:{},pull:0,held:0,fling:0}));S.heroes.forEach(h=>{fresh(S,h);if(h.cpu)cpuShop(S,h)})}
export const restart=toSelect;
export function addHero(S,{owner='local',ch=0,name='',cpu=false}={}){
 if(S.heroes.length>=(S.vs?MAX_VS:MAX_HEROES))return null;
 const used=S.heroes.map(h=>h.x);let x=0;for(let tries=0;tries<20;tries++){x=(Math.random()*2-1)*6;if(used.every(u=>Math.abs(u-x)>1.4))break}
 const h={id:S.nid++,owner,ch,name:name||ROSTER[ch].n,cpu,x,y:0,vx:0,vy:0,face:x>0?-1:1,hp:100,maxHp:100,down:false,downT:0,revive:0,inv:2,hurtT:0,
  act:null,combo:0,comboGap:9,ground:true,jumps:0,cd:[0,0,0],bf:{},sup:null,pull:0,hist:[],histT:0,pc:{},held:0,link:0,nextX2:0,sawR:0,sawT:0,sawC:0,sawN:0,sawG:0,sawSum:0,...mobaInit(S,ROSTER[ch].role)};
 kitOf(S,h);if(!name&&h.kit)h.name=h.kit.name;S.heroes.push(h);recalc(S,h,true);
 if(S.phase==='play'&&S.heroes.length>1){S.boss.max+=S.boss.per;S.boss.hp+=S.boss.per}
 fx(S,'b',x,1.2,0,ROSTER[ch].col,40,8,.8);if(S.phase!=='select')fx(S,'tx',h.name+' joined the fight',x,3.4,0,'#fff',16);   // the heroes who start the fight do not 'join' it (the line lay over the boss intro)
 fx(S,'s','join');
 return h}
/* a hero's kit in this fight: a mod's tuned hero (mods.js compileMod: name, multipliers, the three buttons) or null for the normal one.
   Also keeps h.dn (the name to show) and h.cdm (each button's cooldown) for the snapshot. Rebuilt only when the hero changes. */
function kitOf(S,h){if(h._kc!==h.ch){h._kc=h.ch;const k=S.mod&&S.mod.heroes[h.ch]||null;h.kit=k;h.dn=k?k.name:ROSTER[h.ch].n;h.cdm=(k?k.ab:ROSTER[h.ch].ab).map(a=>a.cd)}return h.kit}
// change a hero's pick (room server 'pick', a local CHANGE HERO): the roster index, its name in this fight, fresh cooldowns
export function setHeroCh(S,h,ch){h.ch=ch;kitOf(S,h);h.name=h.dn;h.cd=[0,0,0];recalc(S,h)}
export function removeHero(S,id){const i=S.heroes.findIndex(h=>h.id===id);if(i<0)return;const h=S.heroes[i];
 fx(S,'b',h.x,1.2,0,'#ffffff',20,6,.6);fx(S,'w',h.name+' left','','stage');S.heroes.splice(i,1);
 if(S.phase==='play'&&S.boss&&S.heroes.length){const b=S.boss,f=b.hp/b.max;b.max=Math.max(b.per,b.max-b.per);b.hp=Math.min(b.max,Math.max(b.hp>0?1:0,Math.round(b.max*f)))}
 S.sums=S.sums.filter(s=>s.owner!==id);S.zones=S.zones.filter(z=>z.owner!==id)}

/* ---------------- fx helpers ---------------- */
// fx kinds: b burst, z zap, bm beam, tx text, w warning, s sound, k shake, f flash, r ring pulse
// UC-SBF11: an optional last argument names the pack effect case (b: 'fire.hit', 'hurt', 'heal'...; z: an element; bm: a beam id).
// It only picks the drawing in view.js (fx/fx.json map); an untagged burst draws the generic pack spark in its own colour.
/* clear-view (RJ 12-13): 'tx' and 'w' events end with the acting hero's id (tx[7], w[4]; null = the boss's own doing), so each page can show its player's numbers and
   callouts and leave the rest of the party's off the screen */
export function fx(S,...a){if(a[0]==='tx'){while(a.length<7)a.push(null);a.push(CUR?CUR.id:null)}else if(a[0]==='w'){while(a.length<4)a.push(null);a.push(CUR?CUR.id:null)}else if(a[0]==='s'&&a.length<3)a.push(CUR?CUR.id:null);S.fx.push(a)}   // 's': whose sound it is (takes.js heroChar)
// aaa-banner-lanes: a boss TELL (an attack starting, a grab, a phase change) says how to survive; its banner event carries 'tell' so the view gives it the main lane and lets no team callout cover it
export function tell(S,big,small){fx(S,'w',big,small,'tell')}
const r2=v=>Math.round(v*100)/100;
export function head(S){const b=S.boss,hy=b.hy||HEAD_Y;return {x:0,y:b.rise+hy*Math.cos(b.lean),z:(b.z??BOSS_Z)+hy*Math.sin(b.lean)}}
const later=(S,t,fn)=>{const c=CUR;S.timers.push({t,a:c?1:0,fn:()=>{const o=CUR;CUR=c;try{fn()}finally{CUR=o}}})};   // UC-SBF26 2: a delay a hero's ability set (CUR is that hero) counts on the action clock
const alive=S=>S.heroes.filter(h=>!h.down);
const targetable=S=>{const a=alive(S).filter(h=>!(h.bf.stealth>0));const tt=S.heroes.find(h=>h.bf.taunt>0&&!h.down);return tt?[tt]:a};
const pick=a=>a.length?a[Math.floor(Math.random()*a.length)]:null;
const weakest=S=>{let b=null;for(const h of S.heroes){const v=h.down?-1:h.hp/h.maxHp;if(!b||v<(b.down?-1:b.hp/b.maxHp))b=h}return b};
const near=(S,h,r)=>S.heroes.filter(o=>Math.abs(o.x-h.x)<r&&(!S.vs||o.team===h.team));   // team versus: area buffs reach the caster's own team
const mates=(S,h)=>S.vs?S.heroes.filter(o=>o.team===h.team):S.heroes;
function heal(S,h,a,quiet){if(!h||h.down)return;if(CUR&&CUR.mod)a*=1+CUR.mod.heal;if(CUR&&CUR.kit)a*=CUR.kit.heal;const v=Math.min(a,h.maxHp-h.hp);if(v<=0)return;h.hp+=v;if(CUR&&CUR!==h)credit(S,CUR,v,RATE.xpHeal,RATE.goldHeal);if(!quiet){fx(S,'tx','+'+Math.round(v),h.x,h.y+2.8,0,'#86efac',15);fx(S,'b',h.x,h.y+1.2,0,'#86efac',0,0,0,'heal')}}
function revive(S,h,frac=.5){if(!h.down)return;h.down=false;h.hp=Math.round(h.maxHp*frac);h.inv=2;h.revive=0;fx(S,'b',h.x,1.2,0,'#22d3ee',30,7,.7,'revive');fx(S,'s','revive');fx(S,'tx','BACK UP',h.x,h.y+3,0,'#67e8f9',18)}

/* ---------------- team meter (h-combat 12-10) ----------------
   Every team move (DUO STRIKE, JUGGLE, TEAM REVIVE, GUARD BROKEN) fills the shared meter by one. At TEAM_FULL moves it is full and ANYONE (a player
   press of 'ts', or a CPU once it has stood full for a few seconds) may spend it: TEAM SURGE - every hero's super is off cooldown and paid for
   during TEAM_SURGE_S seconds. The meter does not fill while a surge runs. S.team still counts every team move of the fight. */
export const TEAM_FULL=5,TEAM_SURGE_S=5;
function teamMove(S){S.team=(S.team||0)+1;if(!(S.surge>0)&&(S.meter||0)<TEAM_FULL){S.meter=(S.meter||0)+1;if(S.meter>=TEAM_FULL){S.fullT=0;fx(S,'w','TEAM METER FULL','press TEAM SURGE')}}}
function teamSurge(S,h){if(S.phase!=='play'||h.down||(S.meter||0)<TEAM_FULL||S.surge>0||S.boss.state==='dying')return false;S.meter=0;S.surge=TEAM_SURGE_S;S.fullT=0;
 fx(S,'w','TEAM SURGE!',h.dn||ROSTER[h.ch].n+' calls it');fx(S,'s','combo');fx(S,'k',1.2,.12);return true}
function surgeTick(S,dt){if((S.meter||0)>=TEAM_FULL)S.fullT=(S.fullT||0)+dt;if(S.surge>0){S.surge=Math.max(0,S.surge-dt);for(const h of S.heroes){h.cd[2]=0;h.mana=Math.max(h.mana,manaCost(h,2))}}}

/* ---------------- damage ---------------- */
const STAT_NAMES=['shock','chill','freeze','burn','weaken','root','tstop'];
export function bossEffects(b){const out=[];for(const k of STAT_NAMES)if(b.fz[k]>0)out.push(k);if(b.marks>0)out.push('mark');if(b.corrode>0)out.push('corrode');return out}
function status(S,k,t){const b=S.boss;b.fz[k]=Math.max(b.fz[k]||0,t)}
// UC-SBF28 1 (polish/UC_CRITS.md): critical hits. This block is the whole sim side: the roll, the 1.75x and the 'crit' fx event the view plays.
// The roll is mulberry32 (as coins.js crand) on the state's own counter S.crs, seeded from S.cs, so a room's server decides it, every guest sees it, the
// same seed and the same hits give the same crits, and the coin drops (which draw on S.cs) are not shifted. A dot, a saw tick or a quiet hit never crits; S.noCrit turns it off.
export const CRIT={base:.08,heavy:.12,mul:1.75};   // light/medium 8 %; a heavy, a big hit or a special (no weight) 12 %
export function critRoll(S,h,o={}){if(!h||o.dot||o.saw||o.quiet||S.noCrit)return 1;S.crs=((S.crs??(S.cs^0x5bd1e995))+0x6D2B79F5)|0;let t=S.crs;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296<(o.w===2||o.w==null||o.big?CRIT.heavy:CRIT.base)?CRIT.mul:1}
function hurtBoss(S,h,d,o={}){const ck=critRoll(S,h,o);d*=ck;const critAt=(y)=>fx(S,'crit',h.id,r2(o.x??h.x),r2(y),Math.round(d));
 if(S.vs){const r=vsHurt(S,h,d,o);if(ck>1&&r)critAt(o.y??h.y+1.3);return r}const b=S.boss;if(b.hp<=0||b.state==='intro'||b.state==='dying'||S.phase!=='play')return 0;if(ck>1)critAt(o.y??Math.max(2,head(S).y-6));   // UC-SBF28 1: a crit that lands is announced
 let m=1;
 if(S.mod){m*=S.mod.r.heroDamage;if(h&&h.kit)m*=h.kit.dmg}
 if(h){m*=dmgMul(h);if(h.bf.dmg>0)m*=1.3;if(h.bf.rush>0)m*=1.5;if(h.bf.ramp>0)m*=1.5;if(h.nextX2){m*=2;h.nextX2=0}}
 if(b.fz.shock>0)m*=1.2;if(b.fz.freeze>0||b.fz.tstop>0)m*=1.3;m*=1+.05*b.corrode;
 let crit=false;if(b.marks>0&&!o.dot){b.marks--;m*=2;crit=true}
 // team-roles DUO STRIKE: two different heroes' heavies on the boss within 0.8 s - the second pays 1.5x, staggers and is named
 let duo=false;if(h&&o.w===2){const L=b.lastHeavy;if(L&&L.id!==h.id&&S.t-L.t<=.8){m*=1.5;duo=true;b.lastHeavy=null}else b.lastHeavy={id:h.id,t:S.t}}
 // counter-hit: a heavy that lands while the boss winds up an attack (an attack state that has not fired yet) pays 1.5x, is named and holds the view longer
 let counter=false;if(h&&o.w===2&&ATTACKS[b.state]&&!b.fired){m*=1.5;counter=true}
 if(h&&o.w!=null&&!o.quiet)fx(S,'k',0,0,o.w);   // boss-hitreact: no shake, only the weight of the hit for the view's flinch
 let dmg=Math.round(d*m);
 if(h&&(!o.dot||h.sup))b.lb=[h.id,(o.w===2||o.w==null||o.big||o.fin||h.sup)?1:0];   // review 49: who landed the last blow and was it a heavy or a special (the challenge tracker reads this, not the pose)
 if(duo){teamMove(S);fx(S,'w','DUO STRIKE!','two heavies together');fx(S,'s','combo');fx(S,'k',1,.1);stag(S,.8)}
 if(counter){fx(S,'w','COUNTER!','a heavy into its wind-up');fx(S,'s','combo');fx(S,'k',1.1,.14)}
 // elemental reactions: different heroes' effects combine
 const el=o.el;let react=null;
 if(el==='fire'&&b.fz.chill>0){b.fz.chill=0;dmg+=150;react='SHATTER'}
 else if(b.ovCd<=0&&((el==='fire'&&b.fz.shock>0)||(el==='shock'&&b.fz.burn>0))){dmg+=120;b.ovCd=2;react='OVERLOAD'}
 if(o.st)status(S,o.st[0],o.st[1]);
 {const G=grabHand(S);if(G&&h&&!h.held&&!o.dot&&Math.abs((o.x??h.x)-G.x)<2.6&&Math.abs((o.y??G.y)-G.y)<3.2)b.gdmg+=dmg}   // UC-SBF13: a hit on the hand of a Grab
 if(!o.dot){if(b.state==='devour')b.brk=(b.brk||0)+dmg;if(b.wall>0){b.wallHp-=dmg;if(b.wallHp<=0)breakWall(S)}}   // UC-SBF8 counters: damage breaks Devour; a direct hit chips the Shield Wall
 const real=Math.min(dmg,b.hp);b.hp=Math.max(0,b.hp-dmg);b.flash=o.w===2?.16:.1;const x=o.x??(h?h.x:0),y=o.y??Math.max(2,head(S).y-6);if(h){COINAT={x,y:Math.max(2.5,Math.min(9,y)),k:'hit'};dealt(S,h,real);COINAT=null}
 // impact-sf: a medium hit sparks between a light and a heavy (count, speed); a heavy uses the element's big pack effect
 if(!o.quiet)fx(S,'b',x,y,-.6,o.col||(h?ROSTER[h.ch].col:'#fff'),o.big?24:o.w===1?15:9,o.big?10:o.w===1?8:6,.5,(el||(h?ROSTER[h.ch].el:'phys'))+(o.big?'.big':'.hit'));
 if(!o.dot&&!o.quiet&&h)fx(S,'s','hit_'+(el||ROSTER[h.ch].el));
 if(!o.quiet&&o.w>=1)fx(S,'b',x,y,-.4,'#ffffff',o.w===2?34:18,o.w===2?16:10,.22,'phys.big');   // impact-sf: a white impact burst at contact, bigger for heavy
 if(!o.dot&&!o.quiet&&o.w===1)fx(S,'s','impact_med');if(!o.dot&&!o.quiet&&o.w===2)fx(S,'s','impact_heavy');   // impact-sf: the body thump under the element hit   // UC-SBF11: the hit is heard as the hitter's element
 if(h&&!o.dot&&(o.big||o.w===2)&&Math.abs(x-h.x)<3.5)fx(S,'gb',h.id,o.w===2&&!o.big?.6:1,r2(x),r2(y));   // chainsaw upgrade: a big hit up close bloodies that player's screen (view)
 if(!o.dot&&!o.saw)fx(S,'tx',(crit?'CRIT ':'')+dmg,x+(Math.random()-.5),y+1,-.5,crit?'#fb7185':o.big?'#ffe066':'#fff',o.big||crit?24:17);
 if(react){fx(S,'w',react+'!',el==='fire'&&react==='SHATTER'?'fire on a chilled boss':'shock and fire together');fx(S,'b',0,head(S).y-4,head(S).z+6,'#ffffff',50,14,.9,react==='SHATTER'?'ice.big':'shock.big');fx(S,'k',1,.08);fx(S,'s','big')}
 if(o.big)fx(S,'k',.6,.07);
 if(h&&h.bf.ramp>0)heal(S,h,dmg*.3,true);
 const ph=b.hp/b.max<.3?3:b.hp/b.max<.6?2:1;
 if(ph>b.phase){b.phase=ph;phaseFountain(S);tell(S,ph===2?bossDef(b.id).wake:'IT IS ENRAGED','phase '+ph);fx(S,'s','roar');fx(S,'k',1,.1);b.supT=Math.min(b.supT,3)}
 if(b.hp<=0)bossDie(S);return dmg}
// impact-sf: taking a hit holds the view a beat (fx 'k' hold 0.06). voices-mf: a hurt voice at most every 0.9 s per hero.
// pt-first-boss-phone: in a player's first fight ever (S.rookie, set by learn.js) hits are softer and the boss waits longer between attacks
const ROOKIE_DMG=.6,ROOKIE_PACE=.7;
function hitHero(S,h,d,dir){if(h.down||h.inv>0||h.sup||S.phase!=='play'||S.safe)return false;if(!S.vs&&S.boss.state==='dying')return false;   // review 10: a boss that is already dead hurts nobody, so the win at the end of its death scene cannot turn into a DEFEAT
    // pt-first-boss-phone: S.safe = nothing hurts while MOVE and JUMP are learned
 if(h.bf.stealth>0||h.bf.blink>0)return false;
 if(h.bf.inv>0||h.bf.shield>0){fx(S,'b',h.x,1.3,0,h.bf.inv>0?'#e2e8f0':'#ffd23f',8,5,.3,'block');return false}
 if(!S.vs&&S.boss.def&&S.boss.def.dmg){const D=S.boss.def,bare=!(h.items&&h.items.length),f=d<=12?.09:d<=20?.155:(bare&&D.bigBare?D.bigBare:D.big||.235);d=Math.round(h.maxHp*f*D.dmg*(bare&&D.dmgBare?D.dmgBare:1))}   // no item worn: seraph hits harder (dmgBare), colossus' big hit is 25 % instead of 30 % (bigBare)   // balance: three hit sizes by the move's own size (small jab 9 %, medium 15.5 %, big slam 23.5 %, colossus 30 % of max health), times a per-boss factor; a small warning never costs a big hit
 if(S.rookie)d*=ROOKIE_DMG;if(S.mod)d*=S.mod.r.bossDamage;if(S.boss.fz.weaken>0)d*=.65;if(h.bf.taunt>0)d*=.5;if(h.mod)d*=1-h.mod.arm;
 if(h.link){const v=S.heroes.find(o=>o.id===h.link&&!o.down&&o.bf.guard>0);if(v&&v!==h){d*=.5;v.hp=Math.max(1,v.hp-d);fx(S,'tx','-'+Math.round(d),v.x,v.y+2.8,0,'#fde68a',14)}}
 d=Math.round(d);if(globalThis.__hitProbe)globalThis.__hitProbe(S,h,d,new Error().stack);h.hp-=d;h.inv=S.boss&&S.boss.state==='horizon'?1.2:1;h.hurtT=.32;h.vx=dir*7;h.vy=5;h.act=null;
 fx(S,'s','hurt',h.id);if(!(S.t-(h.voT??-9)<.9)){h.voT=S.t;fx(S,'vo',h.id,'hurt')}fx(S,'b',h.x,h.y+1.3,0,'#ffffff',14,7,.4,'hurt');fx(S,'k',.4,.06);fx(S,'tx','-'+d,h.x,h.y+2.8,0,'#ff6b81',16);
 if(h.hp<=0){h.hp=0;h.down=true;h.downT=10;h.revive=0;h.teamRev=0;h.sup=null;fx(S,'b',h.x,1.3,0,ROSTER[h.ch].col,30,8,.8,ROSTER[h.ch].el+'.big');fx(S,'s','down',h.id);fx(S,'vo',h.id,'down')}return true}
function bossDie(S){const b=S.boss;killBonus(S);finaleFountain(S);   // UC-SBF24 2
 b.state='dying';b.st=0;b.beam=null;b.tele=null;b.nova=0;b.hole=0;b.eye=0;b.body=null;b.gp=0;S.heroes.forEach(h=>release(S,h));
 S.projs.forEach(p=>{if(p.team==='boss')p.dead=1});b.wall=0;S.zones=S.zones.filter(z=>z.k!=='nova'&&z.owner!=='boss');S.heroes.forEach(h=>h.pull=0);
 fx(S,'w',((b.n||(BOSSES.find(d=>d.id===S.bossId)||{}).n||'THE BOSS')+' SHATTERED').toUpperCase(),'','stage');fx(S,'s','roar');fx(S,'s','slam')}

/* ---------------- projectiles fired by heroes fly into the boss ---------------- */
function shoot(S,h,dmg,o={}){if(S.vs)return vsShoot(S,h,dmg,o);const G=grabHand(S);   // UC-SBF13: while a Grab holds someone, every shot flies at the hand
 const tx=G?G.x+(Math.random()-.5)*.6:Math.max(-3,Math.min(3,h.x*.3))+(Math.random()-.5)*2,ty=G?G.y+.3:head(S).y-5-Math.random()*6,tz=G?0:head(S).z+5;
 if(Math.abs(tx-h.x)>.3)h.face=tx>h.x?1:-1;   // facing-only (UC-FACING): a shot flies at the boss, so the hero turns to face the way it goes; else the muzzle, flash and spawn are on one side and the shot leaves through the other (through the hero's body)
 const sx=h.x+h.face*.5,sy=h.y+1.7,sz=0,dx=tx-sx,dy=ty-sy,dz=tz-sz,L=Math.hypot(dx,dy,dz),sp=o.sp||32;
 S.projs.push({k:o.k||'orb',team:'hero',x:sx,y:sy,z:sz,vx:dx/L*sp,vy:dy/L*sp,vz:dz/L*sp,l:L/sp,owner:h.id,dmg,col:o.col||ROSTER[h.ch].col,el:o.el,fe:o.el||ROSTER[h.ch].el,st:o.st,big:o.big,w:o.w,on:o.on,s:o.s||1,str:o.str,fin:o.fin,dv:o.dv})}

/* ---------------- abilities ---------------- */
const stag=(S,t=1.2)=>{const b=S.boss;if(['sweep','volley'].includes(b.state)&&b.st<1.0){b.state='stag';b.stagger=t;b.tele=null;b.beam=null;b.eye=0;fx(S,'w','STAGGERED!','its laser broke','stage');return true}return false};
const AB={
 Storm:[(S,h)=>{h.act={k:'dash',t:0,dur:.32,hit:0};h.bf.blink=.4},
  (S,h)=>{h.act={k:'cast',t:0,dur:.55};stag(S,1.4);for(let k=0;k<3;k++)later(S,.12+k*.17,()=>{const H=head(S);fx(S,'z',H.x+(Math.random()-.5)*6,48,H.z+2,H.x,H.y,H.z,'#93c5fd',.22,2.4);hurtBoss(S,h,55,{el:'shock',st:['shock',5],big:1,x:H.x,y:H.y-2,col:'#93c5fd'});fx(S,'s','thunder');fx(S,'f',.06)})},
  (S,h)=>{h.sup={t:0,dur:2.8,k:0,st:'float'};fx(S,'w','GODSTORM','');status(S,'shock',6)}],
 Blade:[(S,h)=>{h.act={k:'wave',t:0,dur:.3};shoot(S,h,60,{k:'wave',col:'#ffe066',big:1,sp:24,s:2})},
  (S,h)=>{h.act={k:'cast',t:0,dur:.45};near(S,h,4).forEach(o=>{if(!o.down){o.bf.shield=3;heal(S,o,18)}});fx(S,'b',h.x,1.3,0,'#ffd23f',30,6,.6,'light.cast')},
  (S,h)=>{h.sup={t:0,dur:2.6,k:0,st:'cuts',home:h.x};fx(S,'w','THOUSAND CUTS','')}],
 Frost:[(S,h)=>{h.act={k:'shoot',t:0,dur:.3};shoot(S,h,70,{k:'lance',el:'ice',st:['chill',4],big:1,s:1.6})},
  (S,h)=>{h.act={k:'cast',t:0,dur:.5};later(S,.25,()=>{status(S,'freeze',2);fx(S,'w','FROZEN','2 s of free hits');const H=head(S);fx(S,'b',H.x,H.y-4,H.z+5,'#bae6fd',60,12,1,'ice.big')})},
  (S,h)=>{h.sup={t:0,dur:1.2,k:0,st:'float'};status(S,'freeze',4);fx(S,'w','ABSOLUTE ZERO','');later(S,4,()=>{const H=head(S);hurtBoss(S,h,200,{el:'ice',big:1,x:H.x,y:H.y-3,col:'#bae6fd'})})}],
 Ember:[(S,h)=>{h.act={k:'shoot',t:0,dur:.3};shoot(S,h,55,{k:'fire',el:'fire',st:['burn',4],big:1,s:1.6})},
  (S,h)=>{h.act={k:'cast',t:0,dur:.4};S.zones.push({k:'wall',x:h.x+h.face*1.2,w:.8,t:5,dur:5,owner:h.id,col:'#ff7a1a',stopWaves:0})},
  (S,h)=>{h.sup={t:0,dur:1.2,k:0,st:'float'};status(S,'burn',8);S.boss.burnHot=8;fx(S,'w','INFERNO','');later(S,1,()=>{const H=head(S);hurtBoss(S,h,150,{el:'fire',big:1,x:H.x,y:H.y-4,col:'#ff7a1a'})})}],
 Aegis:[(S,h)=>{h.act={k:'atk',v:2,t:0,dur:.4,d:{a0:.1,a1:.25,dmg:60},hit:0,stag:1}},
  (S,h)=>{h.act={k:'cast',t:0,dur:.45};h.bf.taunt=6;fx(S,'w',h.name.toUpperCase()+' TAUNTS','the boss only sees '+h.name)},
  (S,h)=>{h.sup={t:0,dur:.8,k:0,st:'float'};mates(S,h).forEach(o=>{if(!o.down)o.bf.inv=3});fx(S,'w','BASTION','team invulnerable 3 s')}],
 Lumen:[(S,h)=>{h.act={k:'cast',t:0,dur:.35};const w=weakest(S);if(w&&!w.down){heal(S,w,35);fx(S,'z',h.x,h.y+2,0,w.x,w.y+1.3,0,'#86efac',.08,.3)}},
  (S,h)=>{h.act={k:'cast',t:0,dur:.5};near(S,h,5).forEach(o=>{if(o.down)revive(S,o,.5);else heal(S,o,20)});fx(S,'r',h.x,'#86efac',5,.6)},
  (S,h)=>{h.sup={t:0,dur:.8,k:0,st:'float'};S.zones.push({k:'sanct',x:h.x,w:3.5,t:6,dur:6,owner:h.id,col:'#86efac'});fx(S,'w','SANCTUARY','')}],
 Volt:[(S,h)=>{h.act={k:'cast',t:0,dur:.35};const n=bossEffects(S.boss).length;const H=head(S);fx(S,'z',h.x,h.y+1.8,0,H.x,H.y-5,H.z+4,'#22d3ee',.12,1.2);hurtBoss(S,h,40+40*n,{el:'shock',st:['shock',3],big:1,y:H.y-5})},
  (S,h)=>{const nx=Math.max(-ARENA,Math.min(ARENA,h.x+h.face*5));fx(S,'b',h.x,1.2,0,'#22d3ee',14,5,.3,'blink');h.x=nx;h.bf.blink=.5;fx(S,'b',h.x,1.2,0,'#22d3ee',14,5,.3,'blink')},
  (S,h)=>{h.sup={t:0,dur:.8,k:0,st:'float'};mates(S,h).forEach(o=>o.bf.oc=6);fx(S,'w','OVERCHARGE','team cooldowns x2 for 6 s')}],
 Titan:[(S,h)=>{h.act={k:'atk',v:2,t:0,dur:.5,d:{a0:.2,a1:.32,dmg:90},hit:0,pound:1}},
  (S,h)=>{h.act={k:'cast',t:0,dur:.4};S.zones.push({k:'wall',x:h.x+h.face*1.2,w:.9,t:6,dur:6,owner:h.id,col:'#d6a46b',stopWaves:1})},
  (S,h)=>{h.sup={t:0,dur:1.3,k:0,st:'leap'};h.vy=16;fx(S,'w','METEOR HAMMER','')}],
 Shade:[(S,h)=>{h.bf.stealth=2;h.nextX2=1;fx(S,'b',h.x,1.2,0,'#a78bfa',20,4,.5,'blink')},
  (S,h)=>{h.act={k:'cast',t:0,dur:.45};status(S,'weaken',6);fx(S,'w','CURSED','boss deals 35% less')},
  (S,h)=>{h.sup={t:0,dur:1,k:0,st:'float'};later(S,.6,()=>{const b=S.boss,H=head(S);fx(S,'bm',-12,H.y+6,H.z+4,12,H.y-14,H.z+4,'#a78bfa',.8,.3,'laser.dark');hurtBoss(S,h,Math.min(800,150+.15*(b.max-b.hp)),{big:1,x:H.x,y:H.y-4,col:'#a78bfa'})})}],
 Hawk:[(S,h)=>{h.act={k:'shoot',t:0,dur:.3};for(let i=0;i<5;i++)later(S,i*.06,()=>shoot(S,h,20,{k:'arrow',s:1.2}))},
  (S,h)=>{h.act={k:'shoot',t:0,dur:.3};S.boss.marks=6;shoot(S,h,20,{k:'arrow',s:1.6});fx(S,'w','MARKED','next 6 hits crit')},
  (S,h)=>{h.sup={t:0,dur:3,k:0,st:'rain'};fx(S,'w','RAIN OF ARROWS','')}],
 Echo:[(S,h)=>{h.act={k:'shoot',t:0,dur:.35};stag(S,.9);shoot(S,h,50,{k:'note',big:1,s:2});fx(S,'r',h.x,'#f472b6',3,.4)},
  (S,h)=>{h.act={k:'cast',t:0,dur:.45};mates(S,h).forEach(o=>{if(!o.down)o.bf.dmg=6});fx(S,'w','ANTHEM','team +30% damage')},
  (S,h)=>{h.sup={t:0,dur:.8,k:0,st:'float'};mates(S,h).forEach(o=>{if(o!==h){o.cd=o.cd.map(c=>c*.4)}heal(S,o,15)});fx(S,'w','ENCORE','specials 60% closer')}],
 Rivet:[(S,h)=>{h.act={k:'cast',t:0,dur:.35};S.sums.push({k:'turret',x:h.x+h.face*.8,face:h.face||1,t:8,dur:8,owner:h.id,cd:.3})},
  (S,h)=>{h.act={k:'shoot',t:0,dur:.35};shoot(S,h,90,{k:'rocket',big:1,sp:22,s:1.6})},
  (S,h)=>{h.sup={t:0,dur:1.2,k:0,st:'float'};fx(S,'w','ORBITAL STRIKE','');later(S,1,()=>{const H=head(S);fx(S,'bm',H.x,70,H.z+2,H.x,H.y-8,H.z+2,'#fb923c',2.4,.6,'laser.fire');hurtBoss(S,h,400,{big:1,x:H.x,y:H.y-4,col:'#fdba74'});fx(S,'f',.15)})}],
 Zen:[(S,h)=>{h.sup={t:0,dur:.8,k:0,st:'flurry',n:8,per:12}},
  (S,h)=>{h.act={k:'cast',t:0,dur:.4};const w=weakest(S);if(w){if(w.down)revive(S,w,.3);heal(S,w,30);fx(S,'z',h.x,h.y+1.6,0,w.x,w.y+1.3,0,'#fbbf24',.07,.2)}},
  (S,h)=>{h.sup={t:0,dur:2,k:0,st:'flurry',n:20,per:12,fin:100};fx(S,'w','HUNDRED PALMS','')}],
 Thorn:[(S,h)=>{h.act={k:'cast',t:0,dur:.4};status(S,'root',4);fx(S,'w','ROOTED','boss 20% slower')},
  (S,h)=>{h.act={k:'cast',t:0,dur:.4};mates(S,h).forEach(o=>{if(!o.down)o.bf.hot=6});fx(S,'r',h.x,'#a3e635',6,.6)},
  (S,h)=>{h.sup={t:0,dur:.8,k:0,st:'float'};S.sums.push({k:'treant',x:h.x,t:10,dur:10,owner:h.id,cd:.6});fx(S,'w','ANCIENT TREANT','')}],
 Tempo:[(S,h)=>{h.act={k:'cast',t:0,dur:.4};S.zones.push({k:'slow',x:h.x,w:4,t:5,dur:5,owner:h.id,col:'#2dd4bf'})},
  (S,h)=>{h.act={k:'cast',t:0,dur:.4};const w=weakest(S);if(w&&!w.down&&w.hist.length){const old=w.hist[0];if(old>w.hp){fx(S,'tx','REWIND',w.x,w.y+3.2,0,'#5eead4',16);heal(S,w,old-w.hp)}}},
  (S,h)=>{h.sup={t:0,dur:.8,k:0,st:'float'};status(S,'tstop',3.5);fx(S,'w','TIME STOP','the boss and its shots are frozen')}],
 Star:[(S,h)=>{h.act={k:'shoot',t:0,dur:.3};shoot(S,h,75,{k:'comet',big:1,s:1.8})},
  (S,h)=>{h.act={k:'cast',t:0,dur:.4};near(S,h,5).forEach(o=>{if(!o.down){o.bf.lift=3;o.vy=Math.max(o.vy,9);o.ground=false}})},
  (S,h)=>{h.sup={t:0,dur:1.2,k:0,st:'float'};later(S,1,()=>{const b=S.boss,H=head(S);for(const k in b.fz)if(b.fz[k]>0)b.fz[k]+=3;hurtBoss(S,h,350,{big:1,x:H.x,y:H.y-4,col:'#ddd6fe'});fx(S,'b',H.x,H.y-4,H.z+6,'#ffffff',80,16,1.2,'cosmic.big');fx(S,'f',.15)})}],
 Kage:[(S,h)=>{h.act={k:'shoot',t:0,dur:.25};for(let i=0;i<3;i++)shoot(S,h,25,{k:'star',sp:28+i*4,s:1.2})},
  (S,h)=>{near(S,h,4).forEach(o=>{if(!o.down)o.bf.stealth=2});fx(S,'b',h.x,1,0,'#94a3b8',40,5,.8,'blink')},
  (S,h)=>{h.sup={t:0,dur:.5,k:0,st:'float'};for(let i=0;i<3;i++)S.sums.push({k:'clone',x:Math.max(-6,Math.min(6,(i-1)*3)),t:4,dur:4,owner:h.id,cd:.2+i*.1});fx(S,'w','SHADOW CLONES','')}],
 Valor:[(S,h)=>{h.act={k:'atk',v:2,t:0,dur:.4,d:{a0:.12,a1:.26,dmg:55},hit:0,holy:1}},
  (S,h)=>{h.act={k:'cast',t:0,dur:.4};const w=S.heroes.filter(o=>o!==h&&!o.down).sort((a,b)=>a.hp-b.hp)[0];if(w){w.link=h.id;h.bf.guard=6;w.bf.linked=6;fx(S,'z',h.x,h.y+1.6,0,w.x,w.y+1.6,0,'#fde68a',.06,.1);fx(S,'tx','GUARDED',w.x,w.y+3.1,0,'#fde68a',15)}},
  (S,h)=>{h.sup={t:0,dur:1,k:0,st:'float'};later(S,.6,()=>{const n=alive(S).length,H=head(S);fx(S,'bm',H.x,70,H.z+3,H.x,H.y-10,H.z+3,'#fde68a',1.8,.5,'laser.ray');hurtBoss(S,h,120+60*n,{big:1,x:H.x,y:H.y-4,col:'#fde68a'})})}],
 Brew:[(S,h)=>{h.act={k:'shoot',t:0,dur:.3};shoot(S,h,40,{k:'flask',on:'corrode3',sp:20,s:1.4})},
  (S,h)=>{h.act={k:'cast',t:0,dur:.4};near(S,h,5).forEach(o=>{if(!o.down){heal(S,o,20);o.cd=o.cd.map(c=>Math.max(0,c-2))}});fx(S,'r',h.x,'#c084fc',5,.6)},
  (S,h)=>{h.sup={t:0,dur:1,k:0,st:'float'};later(S,.5,()=>{const b=S.boss,n=bossEffects(b).length+b.corrode;for(const k in b.fz)if(b.fz[k]>0)b.fz[k]+=4;const H=head(S);hurtBoss(S,h,40*n+40,{big:1,x:H.x,y:H.y-4,col:'#e9d5ff'});fx(S,'w','CATALYST',n+' effects detonated')})}],
 Rage:[(S,h)=>{h.act={k:'atk',v:2,t:0,dur:.42,d:{a0:.1,a1:.3,dmg:35,multi:2},hit:0}},
  (S,h)=>{h.hp=Math.max(1,h.hp-15);h.bf.rush=6;fx(S,'b',h.x,1.3,0,'#dc2626',30,6,.5,'crit');fx(S,'tx','-15',h.x,h.y+2.8,0,'#ff6b81',15)},
  (S,h)=>{h.bf.ramp=6;fx(S,'w','RAMPAGE','');fx(S,'b',h.x,1.3,0,'#dc2626',40,8,.7,'phys.big')}],
 Doodle:[(S,h)=>{h.act={k:'atk',v:2,t:0,dur:.42,d:{a0:.08,a1:.3,dmg:40,multi:2},hit:0};h.vy=Math.max(h.vy,7);h.ground=false},
  (S,h)=>{h.act={k:'cast',t:0,dur:.35};near(S,h,6).forEach(o=>{if(o!==h&&!o.down)o.cd=o.cd.map(c=>Math.max(0,c-1.5))});fx(S,'r',h.x,'#f1f5f9',6,.5);fx(S,'tx','TAG!',h.x,h.y+3,0,'#f1f5f9',16)},
  (S,h)=>{h.sup={t:0,dur:2.2,k:0,st:'flurry',n:24,per:14,fin:120};fx(S,'w','SCRIBBLE STORM','')}],
 Sketch:[(S,h)=>{h.act={k:'cast',t:0,dur:.4};S.zones.push({k:'wall',x:h.x+h.face*1.2,w:.85,t:5,dur:5,owner:h.id,col:'#fbbf24',stopWaves:1})},
  (S,h)=>{h.act={k:'cast',t:0,dur:.4};let n=0;for(const p of S.projs)if(p.team==='boss'&&!p.dead){p.dead=1;n++;fx(S,'b',p.x,p.y,p.z||0,'#fbbf24',6,4,.3)}fx(S,'w','ERASED',n+' boss shots gone')},
  (S,h)=>{h.sup={t:0,dur:1,k:0,st:'float'};mates(S,h).forEach(o=>{if(o.down)revive(S,o,.4);else heal(S,o,25)});fx(S,'w','REDRAW','the whole team is back')}]};

/* ---------------- boss attacks ---------------- */
function bossShot(S,t,sp=26){const H=head(S);const tx=t.x+t.vx*.25,ty=t.y+1.3;const dx=tx-H.x,dy=ty-H.y,dz=-H.z,L=Math.hypot(dx,dy,dz);
 S.projs.push({k:'bolt',team:'boss',x:H.x,y:H.y,z:H.z,vx:dx/L*sp,vy:dy/L*sp,vz:dz/L*sp,l:3,col:S.boss.col||'#ff4fa8',s:1});fx(S,'s','bolt')}
/* ---------------- minions (AAA backlog minions; RJ 12-10: "minions that fire out ... he'll block heavy attacks ... focus on team work") ----------------
   The boss's Brood attack spits a wave onto the walkway (a genre mechanic of side-scrolling brawlers; our own design). Grunts chase the nearest
   hero and claw after a short wind-up (jump or step back). Shield-bearers hold a guard in front of the boss: while a guarding shield-bearer stands
   within GUARD_R of a hero, that hero's HEAVY on the boss is BLOCKED. Light and medium hits break a guard (a light takes 1, a medium 2 of its 3);
   a broken guard leaves it stunned for 3 s, then the guard comes back. A heavy into a raised guard is blocked too. So the team splits:
   quick hits clear guards while heavies wait for the boss. Ranged basics aim at the nearest minion. */
export const MOB={grunt:{hp:60,spd:3.2,dmg:8,cd:1.3,reach:1.1,wind:.55},shield:{hp:110,spd:2.2,dmg:6,cd:1.8,reach:1.2,wind:.55,guard:3}},GUARD_R=4;
// a mod's minion stats, else the normal ones
const mobDef=(S,k)=>S.mod?S.mod.mobs[k]:MOB[k];
// a mod's wave size: count x the normal wave, at most 12 minions in one wave (the walkway holds about that many)
export const waveOf=(S,grunts,shields)=>{const c=S.mod?S.mod.mobs.count:1;if(c===1)return [grunts,shields];let g=Math.round(grunts*c),s=Math.round(shields*c);while(g+s>12){if(g>=s)g--;else s--}return [g,s]};
function spawnMobs(S,grunts0,shields0){const b=S.boss;S.mobs=S.mobs||[];const [grunts,shields]=waveOf(S,grunts0,shields0);
 for(let i=0;i<grunts+shields;i++){const k=i<shields?'shield':'grunt',d=mobDef(S,k);
  S.mobs.push({id:S.mobN=(S.mobN||0)+1,k,x:r2((Math.random()*2-1)*7),y:7+Math.random()*2,vy:0,vx:0,face:1,hp:d.hp,max:d.hp,cd:.8+Math.random()*.6,wind:0,hurt:0,stun:0,guard:d.guard||0})}
 fx(S,'s','roar')}
const guarding=m=>m.k==='shield'&&m.guard>0&&!(m.stun>0);
export const guardedFor=(S,h)=>(S.mobs||[]).some(m=>guarding(m)&&Math.abs(m.x-h.x)<GUARD_R);
// the minion a hero's swing touches: in front, within reach, on the walkway level
function mobInSwing(S,h,dv){let best=null;for(const m of S.mobs||[]){const dx=(m.x-h.x)*(h.face||1);if(dx>-.3&&dx<1.6&&Math.abs(m.y-h.y)<(dv==='u'?STR_DIR.u.reach:1.4)&&(!best||dx<(best.x-h.x)*(h.face||1)))best=m}return best}
function hurtMob(S,h,m,d,w,fin){
 // UC-SBF31 3a: 'mh' = [id, hit direction, weight, what: 0 hit, 1 launched, 2 killed, 3 guard chipped, 4 blocked] - output only, for the view's ragdolls
 if(guarding(m)){if(fin==='mid'||fin==='end'){m.guard=1;w=0}   // rj-chain-2: these two strings shatter a raised guard
  if(w===2){fx(S,'tx','BLOCKED',m.x,1.9,0,'#93c5fd',18);fx(S,'s','shield');fx(S,'b',m.x-(h?h.face:1)*.3,1.2,0,'#bfdbfe',14,6,.3,'phys.hit');fx(S,'mh',m.id,h?h.face:1,2,4);return}
  m.guard-=w===1?2:1;m.hurt=.15;fx(S,'mh',m.id,h?h.face:1,w||0,3);fx(S,'s','punch');fx(S,'b',m.x,1.2,0,'#bfdbfe',8,5,.3,'phys.hit');
  if(m.guard<=0){teamMove(S);m.stun=3;m.wind=0;fx(S,'tx','GUARD BROKEN',m.x,2.2,0,'#fde047',18);fx(S,'s','combo');fx(S,'b',m.x+(h?h.face:1)*.4,1.2,0,'#e2e8f0',26,10,.5,'phys.big')}return}   // mob-shields: the guard shatters
 // team-roles JUGGLE: a heavy launches the minion; a teammate's hit while it is still in the air pays double
 if(h&&m.y>0&&m.launcher&&m.launcher!==h.id){teamMove(S);d*=2;fx(S,'tx','JUGGLE x2',m.x,2.4,0,'#f0abfc',17);fx(S,'s','combo')}
 if(w===2&&h){m.vy=fin==='up'?STR_RULE.up.vy:9;m.y=Math.max(m.y,.05);m.launcher=h.id}
 m.hp-=d;m.hurt=.2;m.vx=(h?h.face:1)*4;fx(S,'mh',m.id,h?h.face:1,w||0,m.hp<=0?2:w===2&&h?1:0);fx(S,'tx',''+Math.round(d),m.x,1.9,0,'#fff',14);fx(S,'b',m.x,1.1,0,'#b91c1c',w===2?16:8,6,.4,'phys.hit');fx(S,'s','hit_phys');
 if(m.hp<=0){S.mobs=S.mobs.filter(o=>o!==m);fx(S,'b',m.x,1,0,'#7f1d1d',30,9,.7,'dark.big');fx(S,'s','down');if(h){COINAT={x:m.x,y:1.4,k:'mob'};credit(S,h,30,RATE.xpDmg*1.5,RATE.goldDmg*1.5);earn(S,h,RATE.mobGold);COINAT=null}}}
function updMobs(S,dt){if(!S.mobs||!S.mobs.length)return;
 for(const m of S.mobs){const d=mobDef(S,m.k);m.hurt=Math.max(0,m.hurt-dt);m.cd-=dt;
  if(m.y>0||m.vy){m.vy-=gv(S)*dt;m.y+=m.vy*dt;if(m.y<=0){m.y=0;m.vy=0;m.launcher=0;fx(S,'b',m.x,.1,0,'#4c1d95',10,4,.3)}}
  m.x+=m.vx*dt;m.vx*=.85;m.x=Math.max(-ARENA,Math.min(ARENA,m.x));
  if(m.stun>0){m.stun-=dt;if(m.stun<=0){m.guard=d.guard;fx(S,'tx','GUARD UP',m.x,2.2,0,'#93c5fd',15)}continue}
  if(m.y>0)continue;
  const t=alive(S).sort((a,b)=>Math.abs(a.x-m.x)-Math.abs(b.x-m.x))[0];if(!t)continue;
  // a grunt chases; a shield-bearer holds a post between the heroes and the boss (|x| < 5), facing the nearest hero
  const goal=m.k==='shield'?Math.max(-5,Math.min(5,t.x*.55)):t.x-Math.sign(t.x-m.x||1)*.8;m.face=Math.sign(t.x-m.x)||m.face;
  if(m.wind>0){m.wind-=dt;if(m.wind<=0){if(Math.abs(t.x-m.x)<d.reach+.3&&t.y<1.4)hitHero(S,t,d.dmg,m.face);m.cd=d.cd}continue}
  if(Math.abs(goal-m.x)>.25)m.x+=Math.sign(goal-m.x)*d.spd*dt;
  if(m.cd<=0&&Math.abs(t.x-m.x)<d.reach&&t.y<1.4&&!S.mobs.some(o=>o!==m&&o.wind>0)){m.wind=d.wind;fx(S,'s','charge')}}}

const ATTACKS={
 sweep:{w:3,run(S,b,dt){const tele=1.0/b.spd,dur=1.5/b.spd;
  if(b.st===0){const t=pick(targetable(S));b.dir=t?(t.x>0?-1:1):(Math.random()<.5?1:-1);fx(S,'s','beam_charge');b.leanT=-.06}
  const x0=-b.dir*(ARENA+1);
  if(b.st<tele){b.tele=x0;b.eye=b.st/tele}
  else if(b.st<tele+dur){if(!b.fired){b.fired=1;fx(S,'s','beam');fx(S,'k',.3,0)}b.tele=null;const u=(b.st-tele)/dur,x=x0+b.dir*u*(ARENA+1)*2;b.beam=['sweep',x,.45];b.eye=1;
   if(Math.random()<.5)fx(S,'b',x,.1,0,'#ff2d75',3,6,.35);S.heroes.forEach(h=>{if(Math.abs(h.x-x)<.75&&h.y<1.3)hitHero(S,h,18,Math.sign(h.x-x)||1)})}
  else{b.beam=null;b.tele=null;b.eye=0;return true}}},
 // minions: Brood spits a wave (grunts + shield-bearers); skipped while a wave is still standing
 brood:{w:2,run(S,b,dt){if(b.st===0){if((S.mobs||[]).length>=2||(S.mod&&S.mod.mobs.count===0))return true;b.leanT=-.1;tell(S,'BROOD','shield-bearers block heavies: break their guard with light hits')}
  if(b.st>.8&&!b.fired){b.fired=1;const n=S.heroes.length;spawnMobs(S,Math.min(4,1+n),n>=3||b.phase>1?2:1)}
  return b.st>1.6}},
 volley:{w:3,run(S,b,dt){const n=(b.phase>1?6:4)+S.heroes.length-1,gap=.3/b.spd;
  if(b.st===0){b.k=0;b.leanT=.04;fx(S,'s','charge')}b.eye=.6+.4*Math.sin(S.t*30);
  if(b.st>.6/b.spd+b.k*gap&&b.k<n){const t=pick(targetable(S));if(t)bossShot(S,t);b.k++}
  if(b.k>=n&&b.st>.6/b.spd+n*gap+.3){b.eye=0;return true}}},
 // UC-SBF13: a hand slam - the boss rears one arm and brings it down on the walkway at b.tx; the shock rings start at the hand
 shock:{w:2,run(S,b,dt){const tele=.9/b.spd;
  if(b.st===0){b.leanT=-.12;fx(S,'s','roar');const t=pick(targetable(S));b.tx=r2(Math.max(-6,Math.min(6,t?t.x*.6:0)));b.hs=sideOf(b.tx)}
  slamBody(b,tele,.5);
  if(b.st>=tele&&!b.fired){b.fired=1;b.leanT=.22;fx(S,'s','slam');fx(S,'s','shockwave');fx(S,'k',1.2,.06);fx(S,'b',b.tx,.2,0,'#8b5cf6',40,12,.7,'boss.big');fx(S,'r',b.tx,'#8b5cf6',2.6,.4);
   S.heroes.forEach(h=>{if(Math.abs(h.x-b.tx)<1.2&&h.y<1.5)hitHero(S,h,16,fromSide(h,b.tx))});ring(S,b.tx,9*b.spd,'#8b5cf6');
   if(b.phase>2)later(S,.65,()=>ring(S,b.tx,12,'#8b5cf6'))}
  if(b.st>tele+.5){b.leanT=0;b.body=null;return true}}},
 starfall:{w:2,run(S,b,dt){if(b.st===0){b.leanT=-.08;fx(S,'s','roar');const n=(b.phase>1?8:5)+S.heroes.length;
   for(let i=0;i<n;i++)S.projs.push({k:'shard',team:'boss',x:(Math.random()*2-1)*ARENA,y:22,z:0,vx:0,vy:0,vz:0,t:-i*.16,l:9,col:'#c084fc',s:1})}
  if(b.st>2.6)return true}},
 nova:{w:0,sup:1,run(S,b,dt){const tele=1.9,dur=1.3;
  if(b.st===0){const tt=S.heroes.find(h=>h.bf.taunt>0&&!h.down);b.side=tt?Math.sign(tt.x||1):(targetable(S).reduce((s,h)=>s+Math.sign(h.x||1),0)>=0?1:-1);
   tell(S,'⚠ NOVA CANNON','get to the other side');fx(S,'s','nova_charge');b.leanT=-.15}
  if(b.st<tele){b.nova=.15+.25*Math.abs(Math.sin(S.t*12));b.eye=b.st/tele*1.4}
  else if(b.st<tele+dur){if(!b.fired){b.fired=1;fx(S,'s','nova');fx(S,'k',1.6,.08);fx(S,'f',.08)}b.leanT=.1;b.nova=.45;
   b.beam=['nova',b.side*(ARENA+1)/2,1.5];S.heroes.forEach(h=>{if(h.x*b.side>-.2)hitHero(S,h,40,b.side)})}
  else{b.beam=null;b.nova=0;b.eye=0;b.leanT=0;return true}}},
 blackhole:{w:0,sup:1,run(S,b,dt){const dur=4.2;
  if(b.st===0){tell(S,'⚠ BLACK HOLE','run against the pull');fx(S,'s','blackhole');b.leanT=.12}
  const u=b.st/dur;b.hole=Math.min(1,b.st*2)*(1-Math.max(0,u-.9)*10);
  if(b.st>.4&&b.st<dur){S.heroes.forEach(h=>{if(h.down||h.sup)return;const dx=-h.x;h.vx+=Math.sign(dx)*16*dt;h.pull=Math.sign(dx)*5.2;if(Math.abs(h.x)<1.3&&h.y<3.4)hitHero(S,h,12,-Math.sign(dx)||1)});
   if(b.phase>2&&Math.random()<dt*2.5){const t=pick(targetable(S));if(t)bossShot(S,t,22)}}
  if(b.st>=dur){b.hole=0;S.heroes.forEach(h=>h.pull=0);b.leanT=0;return true}}}};

/* ---------------- signature attacks (UC-SBF8): two per boss, and no boss uses another's ----------------
   Every one has a tell (a 'w' banner plus a floor mark, a tele line, a beam outline or a ring) and a counter.
   They are drawn only with what view.js already draws: boss-owned floor zones (a zone kind other than 'wall'
   is a coloured floor strip), projectile kinds from projGeo, fx 'bm' beams, 'r' rings, 'b' bursts, and the
   boss fields b.tele / b.beam / b.hole / b.eye. Everything is timed on b.st inside run(), so a frozen or
   time-stopped boss (updBoss returns early) stops its signature attacks the same way it stops the basic ones.
   Scaling: lvl() = stars + phase - 1, so a 1-star boss in phase 1 is 1 and the Mega Boss in phase 3 is 7.   */
const lvl=b=>((b.def&&b.def.stars)||5)+b.phase-1;
const SIG_W=[0,1,1.3,2,2.5,2.6];   // how often a boss picks a signature attack, by stars (basic attacks weigh 2-3)
const every=(b,dt,p)=>Math.floor(b.st/p)!==Math.floor((b.st-dt)/p);
const fromSide=(h,x)=>Math.sign(h.x-x)||1;
function bossZone(S,k,x,w,col,o={}){const z={k,x:r2(x),w:r2(w),t:99,dur:99,col,owner:'boss',bad:1,...o};S.zones.push(z);return z}
function setZone(z,x,w){z.x=r2(x);z.w=r2(Math.max(.05,w))}
function dropZones(S,k){S.zones=S.zones.filter(z=>!(z.owner==='boss'&&!z.src&&(!k||z.k===k)))}
function shotFrom(S,x,y,z,t,sp,col){const dx=t.x+t.vx*.25-x,dy=t.y+1.3-y,dz=-z,L=Math.hypot(dx,dy,dz)||1;
 S.projs.push({k:'bolt',team:'boss',x,y,z,vx:dx/L*sp,vy:dy/L*sp,vz:dz/L*sp,l:3,col:col||S.boss.col||'#ff4fa8',s:1});fx(S,'s','bolt')}
function ring(S,x,sp,col,young){for(const d of[-1,1])S.projs.push({k:'wave',team:'boss',x:x+d*1.5,y:.55,z:0,vx:d*sp,vy:0,vz:0,l:3,col,s:1,age:young?0:9,wn:young?0:1})}   // young: no slam before it (Event Horizon): the ring is in the picture, pale, for 0.6 s before it can hurt   // wn: the slam's own tell (about a second) already warned of this ring
/* UC-SBF13: the boss attacks with its body. b.body says what an arm does, for view.js to pose: [kind, side, phase, u, x, y]
   kind 'slam' (Shock, Star Slam) or 'grab'; side -1 = the boss's right hand (the -x side of the screen), 1 = its left;
   phase 0 rear / reach, 1 strike / hold, 2 recover / throw, 3 a grab that closed on nothing; u 0..1 through the phase;
   x, y = where on the walkway the hand is (sim units). The sim decides where the hand lands; the view only draws the arm there. */
function sideOf(x){return x<0?-1:1}
function slamBody(b,tele,rec){const s=b.st-tele;
 b.body=s<0?['slam',b.hs,0,r2(b.st/tele),b.tx,0]:s<.25?['slam',b.hs,1,r2(s/.25),b.tx,0]:['slam',b.hs,2,r2(Math.min(1,(s-.25)/Math.max(.05,rec-.25))),b.tx,0]}
// the hand of a Grab that holds someone: allies' hits that land on it count toward freeing them
function grabHand(S){const b=S.boss;return b.state==='grab'&&b.gp===1?{x:b.gx,y:b.gh}:null}
function release(S,h,inv=.8){if(!h||!h.held)return;h.held=0;h.inv=Math.max(h.inv,inv);h.hurtT=0;h.ground=false}
function meteor(S,tx,dmg){const side=Math.random()<.5?-1:1,fall=1.3,x0=tx+side*7,y0=22;
 const p={k:'comet',ai:'meteor',team:'boss',x:x0,y:y0,z:0,vx:(tx-x0)/fall,vy:(.3-y0)/fall,vz:0,l:fall,col:'#ff4d2e',s:2.4,dmg};S.projs.push(p);
 bossZone(S,'meteor',tx,2.6,'#ff4d2e',{src:p});fx(S,'b',tx,.3,0,'#ff4d2e',6,4,.4)}
function sigCleanup(S){const b=S.boss;dropZones(S);b.beam=null;b.tele=null;b.hole=0;b.wall=0;b.eye=0;b.body=null;b.gp=0;S.heroes.forEach(h=>{h.pull=0;release(S,h)})}
function breakWall(S){const b=S.boss,H=head(S);sigCleanup(S);b.state='stag';b.stagger=1.6;b.st=0;
 fx(S,'w','SHIELD BROKEN','hit it while it reels','stage');fx(S,'s','slam');fx(S,'k',.8,.05);fx(S,'b',H.x,H.y-4,H.z+5,b.col,50,12,.8,'boss.big')}
function reflect(S,p,h){const b=S.boss;fx(S,'b',p.x,p.y,p.z,b.col,8,5,.3);if(h&&!h.down){shotFrom(S,p.x,p.y,p.z,h,22,b.col);if(Math.random()<.4)fx(S,'tx','REFLECTED',p.x,p.y+1,p.z,b.col,15)}}
const popHit=h=>h.act&&h.act.k==='atk'||h.sup&&['cuts','flurry'].includes(h.sup.st);
// boss projectiles with a behaviour of their own (p.ai); p.k only picks how view.js draws them. Returns true when gone.
function sigProj(S,p,dt){const b=S.boss;
 const wallHit=(pad,yMax)=>{for(const z of S.zones)if(z.k==='wall'&&Math.abs(p.x-z.x)<z.w+pad&&p.y<yMax&&Math.abs(p.z)<1.5){fx(S,'b',p.x,p.y,p.z,z.col,12,6,.4);return true}return false};
 if(p.ai==='hoop'){p.x+=p.vx*dt;   // Halo Rings: the rim hits low and high, the hollow middle is safe
  for(const z of S.zones)if(z.k==='wall'&&z.stopWaves&&Math.abs(p.x-z.x)<z.w){fx(S,'b',p.x,1.8,0,z.col,16,6,.4);return true}
  for(const h of S.heroes)if(!h.down&&p.age>.5&&Math.abs(h.x-p.x)<.55&&(h.y<.45||h.y>3))hitHero(S,h,p.dmg,Math.sign(p.vx)||1);
  if(Math.random()<.25)fx(S,'b',p.x,.2,0,p.col,1,3,.3);return Math.abs(p.x)>ARENA+2}
 if(p.ai==='home'){p.l-=dt;let t=S.heroes.find(h=>h.id===p.tid&&!h.down);if(!t){t=pick(targetable(S));if(t)p.tid=t.id}   // Champion's Rally
  if(t){const dx=t.x-p.x,dy=t.y+1.3-p.y,dz=-p.z,L=Math.hypot(dx,dy,dz)||1,k=Math.min(1,dt*1.6);p.vx+=(dx/L*p.sp-p.vx)*k;p.vy+=(dy/L*p.sp-p.vy)*k;p.vz+=(dz/L*p.sp-p.vz)*k}
  p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(wallHit(.2,5))return true;
  if(Math.abs(p.z)<1.5)for(const h of S.heroes){if(h.down)continue;const dx=Math.abs(h.x-p.x),dy=Math.abs(h.y+1.3-p.y);
   if(dx<1.5&&dy<1.8&&popHit(h)){fx(S,'b',p.x,p.y,p.z,p.col,18,7,.5,'light.hit');fx(S,'tx','POP',p.x,p.y+1,0,p.col,16);fx(S,'s','punch');return true}
   if(dx<.7&&dy<1.2){hitHero(S,h,p.dmg,Math.sign(p.vx)||1);fx(S,'b',p.x,p.y,p.z,p.col,14,6,.4);return true}}
  return p.l<=0||p.y<-.5}
 if(p.ai==='fall'){p.y+=p.vy*dt;if(wallHit(.3,8))return true;   // Judgement Feathers
  for(const h of S.heroes)if(!h.down&&Math.abs(h.x-p.x)<.55&&p.y<h.y+2.6&&p.y>h.y-.2){hitHero(S,h,p.dmg,fromSide(h,p.x));fx(S,'b',p.x,p.y,0,p.col,6,4,.3);return true}
  if(p.y<=.1){fx(S,'b',p.x,.1,0,p.col,3,3,.3);return true}return false}
 if(p.ai==='meteor'){p.x+=p.vx*dt;p.y+=p.vy*dt;p.l-=dt;if(wallHit(.6,8))return true;   // Meteor Swarm
  if(p.l<=0){fx(S,'b',p.x,.3,0,p.col,30,10,.6,'earth.big');fx(S,'s','meteor_hit');fx(S,'k',.4,0);S.heroes.forEach(h=>{if(Math.abs(h.x-p.x)<1.3&&h.y<2)hitHero(S,h,p.dmg,fromSide(h,p.x))});return true}return false}
 if(p.ai==='clone'){p.l-=dt;p.vy=Math.cos(S.t*3+p.x)*.6;p.y+=p.vy*dt;   // Void Clones: a floating head that shoots; jump into it to pop it
  for(const h of S.heroes)if(!h.down&&Math.abs(h.x-p.x)<1&&Math.abs(h.y+1.3-p.y)<1.5){fx(S,'b',p.x,p.y,0,p.col,30,9,.6,'boss.hit');fx(S,'tx','CLONE POPPED',p.x,p.y+1.2,0,'#e9d5ff',17);fx(S,'s','slash');hurtBoss(S,h,40,{x:p.x,y:p.y,quiet:1});return true}
  if(!(b.fz.freeze>0)){p.cd-=dt;if(p.cd<=0){p.cd=p.rate;const t=pick(targetable(S));if(t){shotFrom(S,p.x,p.y,p.z,t,20,p.col);fx(S,'b',p.x,p.y,0,p.col,6,4,.3)}}}
  if(p.l<=0){fx(S,'b',p.x,p.y,0,p.col,16,6,.5);return true}return false}
 throw new Error('boss projectile with unknown ai '+p.ai)}

const SIG={
 // Cosmic Champion: a gold circle marks where the staff's star lands, then a shock ring runs out of it
 maceslam:{sig:'champion',n:'Star Slam',run(S,b,dt){const tele=1.4/b.spd;
  if(b.st===0){const t=pick(targetable(S));b.tx=Math.max(-9,Math.min(9,t?t.x:0));b.hs=sideOf(b.tx);b.k=0;bossZone(S,'mace',b.tx,4.4,'#fde047');
   tell(S,'STAR SLAM','get out of the gold circle, then jump the shock ring');fx(S,'s','charge');fx(S,'b',b.tx,.3,0,'#fde047',12,5,.5);b.leanT=-.2}
  slamBody(b,tele,1);
  if(b.st<tele){b.tele=b.tx;b.eye=b.st/tele;if(every(b,dt,.35))fx(S,'r',b.tx,'#fde047',2.2,.35)}
  else if(!b.fired){b.fired=1;b.tele=null;b.eye=0;b.leanT=.25;dropZones(S,'mace');fx(S,'s','slam');fx(S,'k',1.2,.06);fx(S,'b',b.tx,.3,0,'#fde047',40,12,.7,'light.big');fx(S,'r',b.tx,'#fde047',2.6,.4);
   S.heroes.forEach(h=>{if(Math.abs(h.x-b.tx)<2.2&&h.y<1.5)hitHero(S,h,28,fromSide(h,b.tx))});ring(S,b.tx,7*b.spd,'#fde047')}
  else if(lvl(b)>=3&&!b.k&&b.st>tele+.5){b.k=1;ring(S,b.tx,9*b.spd,'#fde047');fx(S,'s','shockwave');fx(S,'r',b.tx,'#fde047',2.6,.4)}
  if(b.st>tele+1){b.leanT=0;b.body=null;return true}}},
 // Cosmic Champion: slow homing stars; a melee swing pops them, running outpaces them, walls and Erase stop them
 rally:{sig:'champion',n:"Champion's Rally",run(S,b,dt){
  if(b.st===0){const H=head(S),n=3+(lvl(b)>=3?1:0);tell(S,"CHAMPION'S RALLY",'slow homing stars: smack them or outrun them');fx(S,'s','roar');b.leanT=-.1;
   for(let i=0;i<n;i++){const t=pick(targetable(S)),x=H.x+(i-(n-1)/2)*3,y=H.y-3;
    S.projs.push({k:'star',ai:'home',team:'boss',x,y,z:H.z+2,vx:0,vy:2,vz:0,sp:5.2,l:9,tid:t?t.id:0,col:'#fde047',s:2.4,dmg:14});fx(S,'b',x,y,H.z+2,'#fde047',14,6,.5);fx(S,'s','star_spawn')}}
  b.eye=.5;if(b.st>1.2/b.spd){b.eye=0;b.leanT=0;return true}}},
 // Celestial Knight: a lance across the whole arena at a shown height; low = jump it, high = stay on the ground
 lance:{sig:'knight',n:'Lance Charge',run(S,b,dt){const tele=1.3/b.spd,act=.35,per=tele+act+.25,n=lvl(b)>=3?2:1;
  if(b.st===0){b.k=-1;b.hi=b.opt&&b.opt.hi!=null?b.opt.hi:(Math.random()<.5?1:0)}
  const i=Math.floor(b.st/per),u=b.st-i*per;b.lu=u;b.ltele=tele;
  if(i>=n){b.tele=null;b.eye=0;b.leanT=0;return true}
  if(i!==b.k){b.k=i;if(i>0)b.hi=1-b.hi;b.lside=Math.random()<.5?-1:1;b.fired=0;
   tell(S,'LANCE CHARGE',b.hi?'HIGH - stay on the ground':'LOW - jump over it');fx(S,'s','charge');b.leanT=-.08}
  const y=b.hi?3.1:.55,x0=b.lside*(ARENA+1);
  if(u<tele){b.tele=x0;b.eye=u/tele;if(every(b,dt,.12)){fx(S,'bm',x0,y,0,-x0,y,0,b.col,.05,.14,null,'eyes');fx(S,'b',x0,y,0,b.col,3,4,.3)}}
  else if(u<tele+act){b.tele=null;b.eye=1;if(!b.fired){b.fired=1;fx(S,'s','laser');fx(S,'k',.5,.03);b.leanT=.1}
   if(every(b,dt,.1))fx(S,'bm',x0,y,0,-x0,y,0,b.col,.35,.13,null,'eyes');   // UC-SBF13: 'eyes' - view.js feeds it from the boss's eyes
   S.heroes.forEach(h=>{if(b.hi?h.y>.35:h.y<.9)hitHero(S,h,24,-b.lside)})}
  else{b.eye=0;b.leanT=0}}},
 // Celestial Knight: for 2 s every hero shot bounces back at its shooter; direct hits (melee, zaps) break it
 shieldwall:{sig:'knight',n:'Shield Wall',run(S,b,dt){const up=.5,dur=2+(lvl(b)>=4?.6:0);
  if(b.st===0){tell(S,'SHIELD WALL','shots bounce back - hit it up close to break it');fx(S,'s','shield');b.leanT=-.05;
   b.wallHp=140+50*S.heroes.length;bossZone(S,'aegis',0,BOSS_REACH*2,b.col,{bad:0})}
  if(b.st<up){b.eye=b.st/up}
  else if(b.st<up+dur){if(!b.fired){b.fired=1;b.wall=1;fx(S,'r',0,b.col,BOSS_REACH,.4)}
   b.eye=.7;if(every(b,dt,.3)){const H=head(S);fx(S,'b',H.x,H.y-4,H.z+5,b.col,10,6,.4);fx(S,'r',0,b.col,BOSS_REACH,.3)}}
  else{b.wall=0;b.eye=0;b.leanT=0;dropZones(S,'aegis');return true}}},
 // Gilded Seraph: golden hoops roll out of the boss; their rim hits feet and heads, a single jump goes through the middle
 halo:{sig:'seraph',n:'Halo Rings',run(S,b,dt){const tele=.9/b.spd,gap=.9/b.spd,n=lvl(b)>=4?3:2;
  if(b.st===0){b.k=0;tell(S,'HALO RINGS','jump THROUGH the hoops, not over them');fx(S,'s','charge');b.leanT=-.1}
  if(b.st<tele){b.eye=b.st/tele;if(every(b,dt,.3))fx(S,'r',0,'#fef08a',3,.3)}
  else if(b.k<n&&b.st>=tele+b.k*gap){b.k++;fx(S,'s','shockwave');fx(S,'r',0,'#fef08a',6,.5);
   for(const d of[-1,1])S.projs.push({k:'wave',ai:'hoop',team:'boss',x:d*1.2,y:1.8,z:0,vx:d*Math.min(8,6*b.spd),vy:0,vz:0,l:4,col:'#fef08a',s:2,dmg:18})}
  if(b.k>=n&&b.st>tele+n*gap+.4){b.eye=0;b.leanT=0;return true}}},
 // Gilded Seraph: feathers rain down every lane with a gold mark; the unmarked lanes (and a Draw Wall) are safe
 feathers:{sig:'seraph',n:'Judgement Feathers',run(S,b,dt){const tele=1.5/b.spd,LN=8,lw=ARENA*2/LN;
  if(b.st===0){const safe=new Set(b.opt&&b.opt.safe||[]),ns=lvl(b)>=5?1:2;while(safe.size<ns)safe.add(Math.floor(Math.random()*LN));
   b.lanes=[];for(let i=0;i<LN;i++)if(!safe.has(i)){const x=-ARENA+lw*(i+.5);b.lanes.push(x);bossZone(S,'feather',x,lw-.2,'#fef08a')}
   tell(S,'JUDGEMENT FEATHERS','stand in a lane with no gold mark');fx(S,'s','charge');b.leanT=-.12}
  if(b.st<tele){b.eye=b.st/tele;if(every(b,dt,.15))fx(S,'b',pick(b.lanes),14,0,'#fef08a',3,3,.5)}
  else if(!b.fired){b.fired=1;fx(S,'s','shard_rain');for(const x of b.lanes)for(let j=0;j<3;j++)S.projs.push({k:'arrow',ai:'fall',team:'boss',x:x+(j-1)*lw*.3,y:15+j*2.5,z:0,vx:0,vy:-24,vz:0,col:'#fef08a',s:2.2,dmg:12})}
  if(b.st>tele+1.3){dropZones(S,'feather');b.eye=0;b.leanT=0;return true}}},
 // Void Sovereign: everyone is dragged toward a point at the side, which then implodes; walk against the pull
 gravwell:{sig:'sovereign',n:'Gravity Well',run(S,b,dt){const tele=.7/b.spd,dur=3,pull=lvl(b)>=4?5.4:4.6;
  if(b.st===0){const A=alive(S),avg=A.reduce((s,h)=>s+h.x,0)/Math.max(1,A.length);b.px=b.opt&&b.opt.px!=null?b.opt.px:(avg>0?-1:1)*(5+Math.random()*2.5);
   bossZone(S,'well',b.px,2.4,'#c084fc');tell(S,'GRAVITY WELL','walk against the pull - it implodes');fx(S,'s','roar');b.leanT=.1}
  if(b.st<tele){b.eye=b.st/tele;if(every(b,dt,.25))fx(S,'r',b.px,'#c084fc',2.4,.25)}
  else if(b.st<tele+dur){b.eye=.6;S.heroes.forEach(h=>{if(h.down||h.sup)return;const dx=b.px-h.x;h.vx+=Math.sign(dx)*12*dt;h.pull=Math.sign(dx)*pull;if(Math.abs(dx)<1.1&&h.y<3)hitHero(S,h,10,-Math.sign(dx)||1)});
   if(every(b,dt,.3)){fx(S,'r',b.px,'#c084fc',3,.3);fx(S,'b',b.px,1.5,0,'#c084fc',6,3,.4)}}
  else if(!b.fired){b.fired=1;S.heroes.forEach(h=>{h.pull=0;if(Math.abs(h.x-b.px)<2.6&&h.y<3)hitHero(S,h,26,fromSide(h,b.px))});dropZones(S,'well');
   fx(S,'s','slam');fx(S,'k',1,.06);fx(S,'b',b.px,1.2,0,'#c084fc',50,12,.8,'boss.big');fx(S,'r',b.px,'#c084fc',2.6,.4)}
  if(b.st>tele+dur+.4){b.eye=0;b.leanT=0;return true}}},
 // Void Sovereign: floating heads at the sides fire bolts until popped (jump into one), erased, or they fade
 clones:{sig:'sovereign',n:'Void Clones',run(S,b,dt){
  if(b.st===0){const xs=lvl(b)>=5?[-6.5,0,6.5]:[-6,6];tell(S,'VOID CLONES','jump into the floating heads to pop them');fx(S,'s','roar');b.leanT=-.06;
   xs.forEach((x,i)=>{S.projs.push({k:'comet',ai:'clone',team:'boss',x,y:3.4,z:0,vx:0,vy:0,vz:0,l:7,cd:1+i*.45,rate:1.4/b.spd,col:'#c084fc',s:3});fx(S,'b',x,3.4,0,'#c084fc',24,8,.6);fx(S,'r',x,'#c084fc',1.6,.5)})}
  b.eye=.4;if(b.st>1){b.eye=0;b.leanT=0;return true}}},
 // Vharaxis: a slow beam follows one hero, drains them and heals the boss; outrun it or deal enough damage to break it
 devour:{sig:'vharaxis',n:'Devour',run(S,b,dt){const tele=1/b.spd,dur=3.2,L=lvl(b);
  if(b.st===0){const t=pick(targetable(S));b.tid=t?t.id:0;b.bx=t?t.x:0;b.brk=0;b.need=Math.round((200+70*S.heroes.length)*(1+.1*Math.max(0,L-4)));
   b.dz=bossZone(S,'devour',b.bx,1.8,'#ff4d2e');tell(S,'DEVOUR','it drains you to heal - deal '+b.need+' damage to break it');fx(S,'s','charge');b.leanT=.08}
  if(b.brk>=b.need){fx(S,'w','DEVOUR BROKEN','it reels','stage');fx(S,'s','slam');fx(S,'k',.8,.05);sigCleanup(S);b.state='stag';b.stagger=1.8;b.st=0;return false}
  const t=S.heroes.find(h=>h.id===b.tid&&!h.down)||pick(targetable(S));if(t){b.tid=t.id;const sp=b.st<tele?1.2:2.6+.4*Math.max(0,L-4);b.bx+=Math.max(-sp*dt,Math.min(sp*dt,t.x-b.bx))}
  setZone(b.dz,b.bx,1.8);
  if(b.st<tele){b.tele=b.bx;b.eye=b.st/tele}
  else if(b.st<tele+dur){b.tele=null;b.eye=1;b.beam=['sweep',b.bx,.7];if(!b.fired){b.fired=1;fx(S,'s','beam');fx(S,'k',.4,0)}
   const H=head(S);S.heroes.forEach(h=>{if(Math.abs(h.x-b.bx)<.9&&h.y<2.8){const hp=h.hp;if(hitHero(S,h,10,fromSide(h,b.bx))){const got=Math.round((hp-h.hp)*5);b.hp=Math.min(b.max,b.hp+got);
    fx(S,'z',h.x,h.y+1.3,0,H.x,H.y-3,H.z+3,'#ff4d2e',.1,.6,'boss');fx(S,'tx','+'+got,H.x,H.y-2,H.z+4,'#86efac',20)}}})}
  else{b.beam=null;b.eye=0;b.leanT=0;dropZones(S,'devour');return true}}},
 // Vharaxis: rocks fall at an angle onto red floor marks, half of them aimed at heroes; walls catch them
 meteors:{sig:'vharaxis',n:'Meteor Swarm',run(S,b,dt){const L=lvl(b),n=5+S.heroes.length+2*Math.max(0,L-4),gap=.32/b.spd;
  if(b.st===0){b.k=0;tell(S,'METEOR SWARM','get off the red marks');fx(S,'s','roar');fx(S,'s','meteor');b.leanT=-.1}
  b.eye=.5;
  if(b.k<n&&b.st>=.5+b.k*gap){const t=b.k%2===0?pick(targetable(S)):null;meteor(S,Math.max(-ARENA,Math.min(ARENA,t?t.x+(Math.random()-.5)*1.5:(Math.random()*2-1)*ARENA)),22);b.k++}
  if(b.k>=n&&b.st>.5+n*gap+.3){b.eye=0;b.leanT=0;return true}}},
 // Void Colossus: both edges of the walkway burn inward until only the middle is safe, then open again
 collapse:{sig:'colossus',n:'Collapse',run(S,b,dt){const tele=1.2/b.spd,close=2.2/b.spd,hold=.7,open=.6,L=lvl(b),hw=L>=7?1.3:L>=6?1.7:2.2,E=ARENA+1;
  if(b.st===0){b.zl=bossZone(S,'collapse',-E,.05,'#ff2d75');b.zr=bossZone(S,'collapse',E,.05,'#ff2d75');tell(S,'COLLAPSE','both edges close in - get to the middle');fx(S,'s','roar');b.leanT=.06}
  let e=E,live=false;
  if(b.st<tele){b.eye=b.st/tele;b.tele=(Math.floor(b.st*4)%2?1:-1)*ARENA}
  else if(b.st<tele+close){b.tele=null;b.eye=1;e=E-(b.st-tele)/close*(E-hw);live=true}
  else if(b.st<tele+close+hold){e=hw;live=true}
  else if(b.st<tele+close+hold+open){e=hw+(b.st-tele-close-hold)/open*(E-hw)}
  else{dropZones(S,'collapse');b.eye=0;b.tele=null;b.leanT=0;return true}
  setZone(b.zl,-(E+e)/2,E-e);setZone(b.zr,(E+e)/2,E-e);b.ce=e;
  if(every(b,dt,.12))for(const s of[-1,1])fx(S,'bm',s*e,0,0,s*e,9,0,b.col,live?.3:.08,.15,null,'eyes');
  if(live){if(every(b,dt,.5))fx(S,'s','laser');S.heroes.forEach(h=>{if(Math.abs(h.x)>e&&h.y<1.6)hitHero(S,h,14,-Math.sign(h.x))})}}},
 // Void Colossus: a hole at the centre pulls everyone in and pushes shock rings out; at 6+ meteors land on every hero too
 horizon:{sig:'colossus',n:'Event Horizon',run(S,b,dt){const dur=4.6,L=lvl(b),gap=Math.max(.75,1.15-.15*(L-5))/b.spd*1.2;
  if(b.st===0){b.k=0;bossZone(S,'horizon',0,2.8,'#ff2d75');tell(S,'EVENT HORIZON','stay off the core and jump the rings');fx(S,'s','blackhole');b.leanT=.12}
  b.hole=Math.min(1,b.st*2)*Math.max(0,1-Math.max(0,b.st/dur-.9)*10);
  if(b.st>.5&&b.st<dur){S.heroes.forEach(h=>{if(h.down||h.sup)return;const dx=-h.x;h.vx+=Math.sign(dx)*10*dt;h.pull=Math.sign(dx)*3.4;if(Math.abs(h.x)<1.4&&h.y<3.4)hitHero(S,h,14,-Math.sign(dx)||1)});
   if(b.st>=.9+b.k*gap){b.k++;ring(S,0,8,'#ff2d75',1);fx(S,'r',0,'#ff2d75',5,.4);fx(S,'s','shockwave')}
   if(L>=6&&!b.fired&&b.st>dur/2){b.fired=1;for(const h of alive(S))meteor(S,h.x,18)}}
  if(b.st>=dur){b.hole=0;S.heroes.forEach(h=>h.pull=0);b.leanT=0;dropZones(S,'horizon');return true}}}};
Object.assign(ATTACKS,SIG);
/* UC-SBF13 Grab (3-5 star bosses): a hand reaches over the walkway and its shadow follows one hero (the tell). When it closes on
   someone they are held up in the air and cannot act. Counters: step out of the shadow or jump over it before it closes; a shield,
   blink, stealth or super slips it; while someone is held, allies hit the HAND (melee under it, every shot aims at it) and enough
   damage frees them and staggers the boss; otherwise it throws them (damage and knockback). A frozen or time-stopped boss holds
   still: the grab pauses with its victim in the hand. Fields: b.gid victim, b.gx hand x, b.gh hand height, b.gp phase
   (0 reach, 1 hold, 2 throw, 3 closed on nothing), b.gt time in the phase, b.gdmg / b.gneed damage on the hand / to free. */
ATTACKS.grab={w:2,n:'Grab',run(S,b,dt){const tele=1.25/b.spd,hold=2.6/b.spd,L=lvl(b),body=(ph,u)=>{b.body=['grab',b.hs,ph,r2(Math.min(1,u)),r2(b.gx),r2(b.gh)]};
 if(b.st===0){const t=(b.opt&&b.opt.tid&&S.heroes.find(h=>h.id===b.opt.tid&&!h.down))||pick(targetable(S));b.gid=t?t.id:0;b.gx=t?t.x:0;b.hs=sideOf(b.gx);b.gp=0;b.gt=0;b.gh=7;b.gdmg=0;
  b.gneed=Math.round((90+45*S.heroes.length)*(1+.1*Math.max(0,L-3)));b.gz=bossZone(S,'grab',b.gx,2.2,b.col);
  tell(S,'GRAB',"get out of the hand's shadow - hit the hand to free a friend");fx(S,'s','charge');b.leanT=-.14}
 if(b.gp===0){const t=S.heroes.find(h=>h.id===b.gid&&!h.down);if(t&&b.st<tele-.3)b.gx=Math.max(-ARENA,Math.min(ARENA,b.gx+Math.max(-1.6*dt,Math.min(1.6*dt,t.x-b.gx))));
  setZone(b.gz,b.gx,2.2);b.eye=b.st/tele;b.gh=7-5.4*Math.min(1,b.st/tele);body(0,b.st/tele);
  if(b.st>=tele){dropZones(S,'grab');b.gt=0;b.leanT=.15;b.eye=0;fx(S,'s','slam');fx(S,'k',.6,.04);fx(S,'b',b.gx,.4,0,b.col,24,8,.5,'boss.hit');
   const t=S.heroes.filter(h=>!h.down&&!h.held&&Math.abs(h.x-b.gx)<1.1&&h.y<2).sort((p,q)=>Math.abs(p.x-b.gx)-Math.abs(q.x-b.gx))[0];
   if(t&&(t.sup||t.inv>0||t.bf.stealth>0||t.bf.blink>0||t.bf.shield>0||t.bf.inv>0)){b.gp=3;fx(S,'tx','SLIPPED FREE',t.x,t.y+3,0,'#e2e8f0',18)}
   else if(t){b.gp=1;b.gid=t.id;t.held=1;t.act=null;t.vx=0;t.vy=0;t.pull=0;tell(S,'CAUGHT: '+t.name,'hit the hand to free them - '+b.gneed+' damage');fx(S,'s','hurt')}
   else{b.gp=3;fx(S,'tx','MISSED',b.gx,2.6,0,'#e2e8f0',16)}}
  return false}
 b.gt+=dt;
 if(b.gp===1){const t=S.heroes.find(h=>h.id===b.gid&&h.held);if(!t){b.gp=3;b.gt=0;return false}
  b.gh=Math.min(3.4,1.6+b.gt*6);t.x=b.gx;t.y=b.gh;t.vx=0;t.vy=0;t.inv=Math.max(t.inv,.3);t.ground=false;body(1,b.gt/hold);
  if(b.gdmg>=b.gneed){release(S,t,1.2);t.vy=3;fx(S,'w','FREED: '+t.name,'the hand let go - it reels','stage');fx(S,'s','slam');fx(S,'k',.8,.05);fx(S,'b',b.gx,b.gh,0,'#ffffff',40,10,.7,'boss.big');
   sigCleanup(S);b.state='stag';b.stagger=1.4;b.st=0;return false}
  if(b.gt>=hold){const dir=sideOf(t.x);release(S,t,0);t.inv=0;b.gp=2;b.gt=0;hitHero(S,t,24+3*L,dir);t.vx=dir*16;t.vy=9;t.fling=.5;
   fx(S,'s','slam');fx(S,'k',1,.06);fx(S,'tx','THROWN',t.x,t.y+4.6,0,'#fb7185',20)}
  return false}
 body(b.gp,b.gt/.6);if(b.gt>=.6){b.body=null;b.gp=0;b.leanT=0;return true}return false}};
/* what each boss attack is called and whose signature it is (read-only, for the UI and the tests) */
export const BOSS_ATTACKS=Object.fromEntries(Object.entries(ATTACKS).map(([k,a])=>[k,{n:a.n||k,sig:a.sig||null,sup:!!a.sup}]));
/* start a boss attack now (tests, debugging). opt: lance {hi:0|1}, feathers {safe:[lane..]}, gravwell {px}, grab {tid: the hero id it reaches for} */
// BOSS RUSH (a mod rule): the next boss to rise once one falls - the five in order, then the Mega Boss; null when all are down
export const rushNext=S=>{const o=BOSSES.filter(d=>!d.mega).concat(BOSSES.filter(d=>d.mega));const d=o.find(d=>!S.done.includes(d.id)&&bossOpen(S,d.id));return d?d.id:null};
export function forceAttack(S,k,opt={}){const b=S.boss;if(!ATTACKS[k]||b.state==='dying')return false;sigCleanup(S);b.state=k;b.last=k;b.st=0;b.fired=0;b.opt=opt;b.chain=null;return true}

const BOSS_DEPTH={intro:-22,shock:-12.5,starfall:-13.5,blackhole:-15,stag:-15,sweep:-21,volley:-19.5,nova:-23,dying:null,
 maceslam:-12.5,rally:-17,lance:-19,shieldwall:-15,halo:-17,feathers:-20,gravwell:-16,clones:-19,devour:-15.5,meteors:-20,collapse:-19,horizon:-15,grab:-12.5};
function updBoss(S,dt){const b=S.boss;b.st+=dt;b.flash-=dt;b.ovCd-=dt;
 {const zt=b.state in BOSS_DEPTH?BOSS_DEPTH[b.state]:-17+Math.sin(S.t*.45)*2.5;if(zt!=null&&!(b.fz.freeze>0||b.fz.tstop>0))b.z+=(zt-b.z)*Math.min(1,dt*1.1)}
 for(const k in b.fz)if(b.fz[k]>0)b.fz[k]-=dt;
 if(b.fz.burn>0){b.burnAcc=(b.burnAcc||0)+dt*(b.burnHot>0?60:15);b.burnHot-=dt;if(b.burnAcc>=10){hurtBoss(S,null,Math.floor(b.burnAcc),{dot:1,quiet:1});b.burnAcc%=1}}
 if(b.corrode>0){b.corT=(b.corT||0)+dt;if(b.corT>8){b.corrode=Math.max(0,b.corrode-1);b.corT=0}}
 const tgt=targetable(S)[0];b.yaw+=((tgt?Math.atan2(tgt.x,22)*.55:0)-b.yaw)*Math.min(1,dt*2);
 b.lean+=(b.leanT-b.lean)*Math.min(1,dt*(b.leanT>b.lean?10:3));
 if(b.state==='intro'){const u=Math.min(1,b.st/3.2);b.rise=b.rest-30*Math.pow(1-u,3);if(Math.random()<.3)fx(S,'b',(Math.random()-.5)*16,.2,-10,'#8b5cf6',2,10,.8);if(u>=1){b.state='idle';b.st=0;b.next=1.2;fx(S,'s','roar');fx(S,'k',.8,0)}return}
 if(b.state==='dying'){b.rise-=dt*(b.st<1.7?.7:2+(b.st-1.7)*10);b.lean=Math.sin(b.st*30)*.04;if(Math.random()<.5){const H=head(S);fx(S,'b',H.x+(Math.random()-.5)*12,Math.max(1,H.y-Math.random()*16),H.z+4,Math.random()<.5?'#e879f9':'#38bdf8',6,12,.9)}
  if(b.st>4.2&&S.phase==='play'&&S.mod&&S.mod.r.bossRush){if(!S.done.includes(b.id))S.done.push(b.id);const nx=rushNext(S);if(nx){const cn=S.heroes.map(h=>h.cn||0);S.phase='select';pickBoss(S,nx);S.heroes.forEach((h,i)=>{h.cn=cn[i]});fx(S,'s','victory');return}}
  if(b.st>4.2&&S.phase==='play'){S.phase='end';S.win=true;fx(S,'s','victory');S.heroes.forEach((h,i)=>{if(!h.down)fx(S,'vo',h.id,'win',.6+i*.5)});if(!S.done.includes(b.id))S.done.push(b.id);if(b.def&&b.def.mega)S.complete=true}return}
 if(b.fz.freeze>0||b.fz.tstop>0){b.beam=null;b.tele=null;b.eye=0;b.st-=dt;S.heroes.forEach(h=>h.pull=0);return}   // frozen: no attack moves, no pull
 b.spd=(b.phase>2?1.35:b.phase>1?1.15:1)*(b.def?b.def.spd:1)*(b.fz.chill>0?.75:1)*(b.fz.root>0?.8:1);
 if(b.state==='stag'){b.stagger-=dt;b.lean=-.1+Math.sin(S.t*25)*.03;if(b.stagger<=0){b.state='idle';b.st=0;b.next=.8}return}
 if(b.state==='idle'){b.leanT=0;b.next-=dt*(S.rookie?ROOKIE_PACE:1);b.supT-=dt;if(S.lesson)b.next=Math.max(b.next,.8);   // aaa-tutorial-first-fight: a new player's MOVE and JUMP steps are not attacked (learn.js sets S.lesson)
  if(b.next<=0&&alive(S).length){let p;
   const D=b.def||BOSSES[5];
   if(b.chain&&D.atk.includes(b.chain)){p=b.chain;b.chain=null}
   else if(b.phase>1&&b.supT<=0&&D.sups.length){p=D.sups[Math.floor(Math.random()*D.sups.length)];b.supT=b.phase>2?13:17}
   // colossus-sig-rate: in phases 1-2 a random pick never follows a signature attack with another one; only the deliberate chain (stars 4-5, after the attack ends) does.
   // Measured before (3 seeds x 150 s, Colossus): phase 1 had 7 back-to-back signature pairs in 86 attacks, phase 2 had 11 in 95. Phase 3 is unchanged.
   else{const wt=a=>a.sig?SIG_W[D.stars]||2:a.w;const sigAfterSig=a=>b.phase<3&&a.sig&&ATTACKS[b.last]&&ATTACKS[b.last].sig;const can=Object.entries(ATTACKS).filter(([k,a])=>!a.sup&&D.atk.includes(k)&&(k!==b.last||D.atk.length<2)),spaced=can.filter(([,a])=>!sigAfterSig(a)),pool=spaced.length?spaced:can;/* sig-pool-empty: the sig-after-sig spacing (colossus-sig-rate) only applies while it leaves a choice; a boss whose attacks are all signatures (a mod's) still attacks */let r=Math.random()*pool.reduce((s,[,a])=>s+wt(a),0);p=(pool.find(([,a])=>(r-=wt(a))<0)||pool[pool.length-1])[0]}
   b.state=p;b.last=p;b.st=0;b.fired=0;b.opt={}}return}
 const A=ATTACKS[b.state];if(!A)return;if(b.st===dt)b.st=0;const done=A.run(S,b,dt);if(b.st===0)b.st=1e-6;
 if(done){const D=b.def||BOSSES[5];b.chain=null;
  // stars 4-5 chain their signature attacks: one ends, the other starts at once
  if(A.sig&&D.stars>=4&&Math.random()<.25+.15*(b.phase-1)){const o=D.atk.filter(k=>ATTACKS[k]&&ATTACKS[k].sig&&k!==b.state);if(o.length)b.chain=pick(o)}
  b.state='idle';b.st=0;b.next=(b.chain?.35:(b.phase>2?.7:b.phase>1?1.0:1.5)+Math.random()*.6-.1*(S.heroes.length-1))*(b.def.pause||1)*(b.def.pauseBare&&S.heroes.every(h=>!(h.items&&h.items.length))?b.def.pauseBare:1)}}   // def.pause: the rest between two attacks (tuning with pauses never touches a tell)

/* ---------------- heroes ---------------- */
const STYLE=r=>r.heavy?[{dur:.36,a0:.12,a1:.22,dmg:22},{dur:.38,a0:.12,a1:.24,dmg:24},{dur:.55,a0:.2,a1:.36,dmg:44}]
 :r.fast?[{dur:.2,a0:.05,a1:.12,dmg:10},{dur:.2,a0:.05,a1:.12,dmg:11},{dur:.32,a0:.08,a1:.2,dmg:22}]
 :[{dur:.26,a0:.07,a1:.16,dmg:14},{dur:.28,a0:.08,a1:.18,dmg:15},{dur:.42,a0:.12,a1:.28,dmg:30}];
// lmh-attacks (RJ 12-10: "light medium and heavy attacks. Light attacks are quick"): three weights built from each hero's STYLE rows.
// Light: row 0/1 alternating, 20 % faster startup and recovery, row damage (more damage per second than before, chains fast).
// Medium: row 1, 40 % more damage, a little slower. Heavy: the finisher row 2, 25 % more damage, slower, big hit, stagger, the longest hit-stop.
// A connected hit cancels into a HEAVIER one (light -> medium -> heavy), the genre's target combo. W = [dur, a0, a1, dmg] multipliers.
const WEIGHT=[[.8,.75,.85,1],[1.1,1,1,1.4],[1.15,1.1,1.1,1.25]],KICK=[[.25,.03],[.45,.06],[.9,.1]];
export function attackData(r,w,alt){const row=STYLE(r)[w===0?(alt?1:0):w===1?1:2],m=WEIGHT[w];return {dur:row.dur*m[0],a0:row.a0*m[1],a1:row.a1*m[2],dmg:Math.round(row.dmg*m[3]),multi:row.multi}}
// ranged heroes fire on the press (no startup); the learn screens (learn.js) read these same numbers for their frame data
export const RANGED={dmg:[13,19,34],dur:[.2,.3,.5]};
// rj-chain-1 (RJ 12-16: "3 hard punches in a row does a kind of a move"): input strings. A PRESSED light that connects counts; once two have
// counted, the next pressed light inside STR_WIN is the hero's own finisher: medium timing, its damage times m, a short stagger.
// rj-chain-2 (RJ 12-16: "3 hard punch, middle hard punch does things differently"): heavies are string presses too. STR_KEYS names the four
// strings: LLL the finisher (n), LLH the launcher (up: minions fly higher for a teammate's JUGGLE, the hero hops after them), LHL the heavy in
// the middle (mid: medium timing, breaks a minion's guard, a longer stagger), HHH the heavy ender (end: most damage, breaks a guard).
// A whiff does not count; a medium, a special or a lapsed window starts over (a heavy's own swing does not run the window down); held auto-jabs never count,
// and a CPU ally's heavies never do (it presses on a timer, so it would roll enders by accident and shift every boss's balance).
export const STR_KEYS={LLL:'n',LLH:'up',LHL:'mid',HHH:'end'},STR_RULE={up:{m:1.25,vy:13,hop:7},mid:{m:1.35,stag:.6},end:{m:1.6,stag:.8},n:{stag:.25}};
export const STR_WIN=.6,STRINGS={Storm:{n:'SQUALL BREAKER',m:1.45,up:'THUNDERHEAD',mid:'STATIC KNEE',end:'CLOUDBURST'},Blade:{n:'TRIPLE SEVER',m:1.5,up:'RISING EDGE',mid:'HILT TURN',end:'EXECUTION LINE'},Frost:{n:'HOARFROST LANCE',m:1.4,up:'ICICLE SPIRE',mid:'BLACK ICE',end:'WHITEOUT'},Ember:{n:'CINDER CROWN',m:1.5,up:'CHIMNEY LIFT',mid:'COAL HOOK',end:'SLAG FALL'},Aegis:{n:'BULWARK BELL',m:1.35,up:'RAMPART LIFT',mid:'RIM CHECK',end:'THREE GATES'},Lumen:{n:'DAYBREAK PIN',m:1.3,up:'SUNRISE ARC',mid:'GLARE STEP',end:'HIGH NOON'},
 Volt:{n:'LIVE WIRE',m:1.55,up:'GROUND FAULT',mid:'SHORT CIRCUIT',end:'OVERLOAD'},Titan:{n:'QUARRY DROP',m:1.4,up:'BEDROCK HEAVE',mid:'BOULDER SHOULDER',end:'ROCKSLIDE'},Shade:{n:'LAST HARVEST',m:1.5,up:'GRAVE HOIST',mid:'COLD ELBOW',end:'BURIAL BELL'},Hawk:{n:'KESTREL PIN',m:1.5,up:'THERMAL',mid:'WING SNAP',end:'LONG STOOP'},Echo:{n:'SOUR CHORD',m:1.35,up:'HIGH NOTE',mid:'SNARE RIM',end:'FINAL REFRAIN'},Rivet:{n:'BOILER BURST',m:1.45,up:'PISTON JACK',mid:'WRENCH TURN',end:'PILE DRIVER'},
 Zen:{n:'STILL WATER',m:1.4,up:'CRANE LIFT',mid:'RIVER STONE',end:'MOUNTAIN FALL'},Thorn:{n:'BRIAR KNOT',m:1.4,up:'VINE HOIST',mid:'NETTLE JAB',end:'OLD GROWTH'},Tempo:{n:'LATE BEAT',m:1.45,up:'UPBEAT',mid:'SYNCOPE',end:'DOWNBEAT'},Star:{n:'METEOR STITCH',m:1.55,up:'COMET TAIL',mid:'ORBIT ELBOW',end:'IMPACT CRATER'},Kage:{n:'TWIN ECLIPSE',m:1.6,up:'MOONRISE',mid:'FALSE SHADOW',end:'NEW MOON'},Valor:{n:'OATH BELL',m:1.4,up:'BANNER LIFT',mid:'GAUNTLET CHECK',end:'LAST STAND'},
 Brew:{n:'BAD VINTAGE',m:1.35,up:'CORK POP',mid:'BITTER MASH',end:'BARREL ROLL'},Rage:{n:'TIMBERFALL',m:1.6,up:'STUMP PULL',mid:'KNOT SPLITTER',end:'CLEARCUT'},Doodle:{n:'SCRIBBLE OUT',m:1.45,up:'MARGIN JUMP',mid:'SMUDGE',end:'TORN PAGE'},Sketch:{n:'HARD ERASE',m:1.5,up:'GUIDELINE',mid:'CROSSHATCH',end:'FINAL DRAFT'}};
const strHit=(h,c)=>{let s=(h.str?h.str.s:'')+c;while(s&&!['L','H','LL','LH','HH'].includes(s))s=s.slice(1);h.str={s,t:0,f:h.face||1}};   // keep the longest tail that can still become a string; f: the way the foe is, for rj-chain-3
// rj-chain-3 (RJ 12-16): the direction held on an ender's press picks its variant. f RUSH closes the gap, b FADE hits and backs off, u RISER rises into what is above.
export const STR_DIR={f:{n:'RUSH',v:24,ext:.08},b:{n:'FADE',v:13},u:{n:'RISER',vy:11,reach:4.5}};
const strDir=(h,I,dir)=>I.u?'u':dir?(h.str&&dir!==h.str.f?'b':'f'):0;
const strNear=(S,h,dv)=>!!S.vs||(Math.abs(h.x)<BOSS_REACH&&facesAt(h,0))||!!mobInSwing(S,h,dv);
function strLanded(S,h,k,dv){const r=ROSTER[h.ch],R=STR_RULE[k];fx(S,'tx',STRINGS[r.n][k]+(dv?' \u00b7 '+STR_DIR[dv].n:''),h.x,h.y+3.4,0,r.col,19);fx(S,'k',KICK[2][0],KICK[2][1]);if(R.stag)stag(S,R.stag);if(R.hop&&!h.down){h.vy=R.hop;h.ground=false}}
function attack(S,h,w,pressed,held){const r=ROSTER[h.ch];
 const str=pressed&&w!==1&&!(h.cpu&&w===2)?(w?'H':'L'):0,fin=(str&&h.str&&STR_KEYS[h.str.s+str])||0,mul=!fin?1:fin==='n'?STRINGS[r.n].m:STR_RULE[fin].m,dv=fin&&held||0;if(dv){h.face=h.str.f;if(dv==='u'&&!h.down){h.vy=STR_DIR.u.vy;h.ground=false}}if(w===1||fin||(h.cpu&&w===2))h.str=null;
 if(fin){fx(S,'s','combo');if(str==='L')w=1}
 if(!r.melee){const dmg=Math.round(RANGED.dmg[w]*mul);h.act={k:'shoot',w,t:0,dur:RANGED.dur[w],dv};
  const MT=(S.mobs||[]).filter(m=>m.y<=0&&Math.abs(m.x-h.x)<9).sort((a,b)=>Math.abs(a.x-h.x)-Math.abs(b.x-h.x))[0];
  if(MT){h.face=Math.sign(MT.x-h.x)||h.face;fx(S,'z',h.x+h.face*.5,h.y+1.6,0,MT.x,1.1,0,ROSTER[h.ch].col,.06,.25);const blk=guarding(MT)&&w===2&&fin!=='end';hurtMob(S,h,MT,dmg,w,fin);if(blk){}else if(fin)strLanded(S,h,fin,dv);else if(str)strHit(h,str);fx(S,'s',w===2?'shot_heavy':'shot');return}   // minions: ranged basics clear the walkway first
  const st=r.el==='ice'?['chill',1.5]:r.el==='fire'?['burn',1.5]:r.el==='shock'?['shock',1.5]:null;
  shoot(S,h,dmg,{el:r.el,st,big:w===2||fin,w,str,fin,dv,on:r.n==='Lumen'?'heal3':r.n==='Brew'?'corrode1':null,k:{bow:'arrow',gun:'bullet',lyre:'note',flask:'flask'}[r.w]||'orb'});if(w===2)fx(S,'s','shot_heavy');else fx(S,'s','shot');return}
 const alt=w===0&&h.combo===0&&h.comboGap<.45;h.combo=w===0?(alt?1:0):0;const d=attackData(r,w,alt),v=fin?2:w===0?(alt?1:0):w;if(fin)d.dmg=Math.round(d.dmg*mul);if(dv==='f'){d.a1+=STR_DIR.f.ext;d.dur+=STR_DIR.f.ext}
 h.act={k:'atk',v,w,t:0,dur:d.dur,d,hit:0,str,fin,dv};h.comboGap=9;const edged=r.w==='blade'||r.w==='daggers'||r.w==='scythe'||r.w==='axe'||r.w==='swordshield';if(w===2){fx(S,'s',edged?'slash_heavy':'punch_heavy');if(Math.random()<.6)fx(S,'vo',h.id,'attack')}else fx(S,'s',edged?'slash':'punch');if(!h.ground&&!h.airAtk){h.airAtk=1;h.vy=Math.max(h.vy,2)}}   // UC-PACE 3: one small lift per jump; a jab chain no longer holds the hero up or climbs
function special(S,h,s){if(h.cd[s]>0||h.down||h.sup||(h.act&&h.act.k!=='atk'&&h.act.k!=='shoot'))return;const r=ROSTER[h.ch];const mc=manaCost(h,s);if(h.mana<mc){noMana(S,h);return}h.mana-=mc;h.str=null;if(s===2&&h.lv>=SUPER_LV)h.supx=RATE.supWin;h.cd[s]=h.cdm[s];const f=h.kit?h.kit.ab[s].fn:[r.n,s];fx(S,'s','ab_'+f[0]+'_'+f[1]);if(s===2)fx(S,'vo',h.id,'super');const ab=['ab',h.id,s,r2(h.x),r2(h.y),h.face||1,f[0]+'.'+f[1]];S.fx.push(ab);AB[f[0]][f[1]](S,h);ab[5]=h.face||1}   // UC-FACING: a special's shot may turn the hero toward the boss (shoot), so the event carries the facing the move ENDED with, not the one it was pressed in; its fan, sweep and front anchors read it   // UC-SBF12: which special fired, for its own effect recipe in view.js
/* upright, two or more players: the farther heroes are apart than S.leash (world units), the harder the two outermost are drawn toward each other (the pull grows with the excess (2.4 per unit, up to the 7.2 run speed): soft at first, firm only at the end, so a dodge across it still works) */
function leashCalc(S){const L=S.leash;if(!(L>0)||S.vs){for(const h of S.heroes)h.leash=0;return}let lo=1e9,hi=-1e9,n=0;for(const h of S.heroes)if(!h.down&&!h.cpu){n++;if(h.x<lo)lo=h.x;if(h.x>hi)hi=h.x}
 for(const h of S.heroes){h.leash=0;if(n<2||h.down||h.cpu)continue;const over=hi-lo-L;if(over<=0)continue;const k=Math.min(7.4,over*2.4);if(h.x>=hi-.01)h.leash=-k;else if(h.x<=lo+.01)h.leash=k}}
export function step(S,dt,inputs){leashCalc(S);S.t+=dt;const wdt=dt*(S.pace??WORLD_SPEED),adt=dt*(S.actPace??ACTION_SPEED);   // UC-SBF26 1+2: world clock, hero action clock
 if(S.phase!=='play'){for(const h of S.heroes){const pc=(inputs[h.id]||{}).pc;if(pc)for(const k in pc)h.pc[k]=pc[k]}   // review 1228: a press made on the boss-select or end screen is counted there, so it is not a new press on step 1 of the next fight
  coinsFlush(S);S.fx.length>400&&(S.fx.length=0);return}
 S.elapsed+=dt;surgeTick(S,dt);
 for(let i=S.timers.length-1;i>=0;i--){const t=S.timers[i];t.t-=t.a?adt:dt;if(t.t<=0){S.timers.splice(i,1);t.fn()}}
 if(S.mod&&S.mod.r.timeLimit&&S.elapsed>S.mod.r.timeLimit&&S.boss.state!=='dying'){S.phase='end';S.win=false;S.timeUp=true;fx(S,'w','TIME UP',S.mod.r.timeLimit+' s ran out','stage');fx(S,'s','defeat');return}
 for(const h of S.heroes)updHero(S,h,dt,inputs[h.id]||{},wdt,adt);
 CUR=null;coinsStep(S,dt,surfaceOf(platsFor(S)));if(S.vs){updProjs(S,dt,wdt,adt);updZones(S,dt,wdt);CUR=null;updSums(S,dt);CUR=null;vsTick(S,dt,wdt);return}   // team versus: no boss, minions or boss attacks
 updBoss(S,wdt);updMobs(S,wdt);updProjs(S,dt,wdt,adt);updZones(S,dt,wdt);CUR=null;updSums(S,dt);CUR=null;
 if(S.heroes.length&&S.heroes.every(h=>h.down)&&S.boss.state!=='dying'){S.loseT+=dt;if(S.loseT>(S.heroes.some(canBuyback)?4.5:1.6)){S.phase='end';S.win=false;fx(S,'s','defeat')}}else S.loseT=0}
function updHero(S,h,dt,I,wdt=dt,adt=dt){CUR=h;kitOf(S,h);recalc(S,h);h.mana=Math.min(h.mm,h.mana+(RATE.regen+RATE.regenLv*(h.lv-1)+h.mod.regen)*(S.mod?S.mod.r.manaRegen:1)*dt);if(h.supx>0)h.supx-=dt;for(let k=0;k<MAX_ITEMS;k++)if(h.icd[k]>0)h.icd[k]-=dt;h.inv-=dt;h.hurtT-=dt;h.comboGap+=dt;if(h.str&&!(h.act&&h.act.w===2)&&(h.str.t+=dt)>STR_WIN)h.str=null;
 const cdRate=(h.bf.oc>0?2:1)*(1+h.mod.cdr)*(S.mod?S.mod.r.cooldowns:1);for(let s=0;s<3;s++)h.cd[s]=Math.max(0,h.cd[s]-dt*cdRate);
 for(const k in h.bf)if(h.bf[k]>0)h.bf[k]-=dt;if(!(h.bf.guard>0)&&h.link&&!(h.bf.linked>0))h.link=0;
 if(h.bf.hot>0)heal(S,h,6*dt,true);
 h.histT+=dt;if(h.histT>=.5){h.histT=0;h.hist.push(h.hp);if(h.hist.length>6)h.hist.shift()}
 // presses: a counter that grows on every press, so a tap shorter than a frame is never lost
 const pc=I.pc||{},edge=k=>{const v=pc[k]||0,e=v>(h.pc[k]||0);h.pc[k]=v;return e};
 const eT=edge('ts');if(eT&&!h.down)teamSurge(S,h);   // team meter: a press of TEAM SURGE while it is full
 const eU=edge('u'),eD=edge('d'),eA=edge('a'),eM=edge('m'),eH=edge('hv'),eS=[edge('s0'),edge('s1'),edge('s2')],eI=[edge('i0'),edge('i1'),edge('i2'),edge('i3')];
 const saw=hasSaw(h);if(h.held||h.down||h.sup||!saw){h.sawR=0;h.sawC=0;h.sawT=0}
 if(h.held||h.gone)return;   // UC-SBF13: in the boss's hand - the Grab moves them; presses are used up so nothing fires on release
 if(h.fling>0)h.fling-=wdt;
 if(h.down){h.downT-=dt;h.vx*=.9;h.x+=h.vx*dt;if(h.y>0){h.vy-=gv(S)*dt;h.y=Math.max(0,h.y+h.vy*dt);if(!h.y)h.vy=0}   // a hero downed on a platform falls to the walkway, as its ragdoll does
  const helpers=S.heroes.filter(o=>o!==h&&!o.down&&Math.abs(o.x-h.x)<1.7&&o.ground&&Math.abs(o.y-h.y)<1),helper=helpers[0];   // team-roles: two helpers revive twice as fast
  if(helper){h.revive+=dt*(helpers.length>=2?2:1);if(helpers.length>=2&&!h.teamRev){h.teamRev=1;teamMove(S);fx(S,'tx','TEAM REVIVE',h.x,h.y+3,0,'#67e8f9',17)}if(Math.random()<.3)fx(S,'b',h.x,.8,0,'#22d3ee',1,3,.4)}else h.revive=Math.max(0,h.revive-dt);
  if((h.revive>=1.5||h.downT<=0)&&alive(S).length)revive(S,h,h.revive>=1.5?.55:.35);return}
 if(h.sup){updSuper(S,h,adt);return}   // UC-SBF26 2: a super runs on the action clock
 const dir=(I.r?1:0)-(I.l?1:0),r=ROSTER[h.ch];
 // controls-feel: a press that cannot act yet (mid-swing, mid-cast, in hit-stun) is held 0.35 s (was 0.15: 75 % of a heavy threw presses away) and fires the first step it can, instead of being lost
 const pw=eH?2:eM?1:eA&&!saw?0:-1;   // with the chainsaw, light is the saw's trigger (held), never a jab
if(pw>=0)h.buf={w:pw,t:.35,dv:strDir(h,I,dir)};else if(h.buf){h.buf.t-=dt;if(h.buf.t<=0)h.buf=null}
 if(saw)sawStep(S,h,dt,!!I.a&&!h.act&&h.hurtT<=0);
 if(h.act){const a=h.act;a.t+=isLight(a)?dt:adt;   // UC-SBF26 2+3: the light keeps real time, every other act runs on the action clock
  if(a.k==='atk'){const d=a.d,m=d.multi||1;const idx=a.t<d.a0||a.t>d.a1?-1:Math.min(m-1,Math.floor((a.t-d.a0)/((d.a1-d.a0)/m+1e-6)));
   if(idx>=0&&a.hit<=idx&&!(a.dv==='f'&&a.t<a.d.a1-.05&&!strNear(S,h,a.dv))){a.hit=idx+1;   // rj-chain-3: a rush holds its hit until it has closed the gap
    const VS=!!S.vs;if(VS&&hurtBoss(S,h,d.dmg,{x:h.x+h.face*.8,y:h.y+1.3,w:a.w,big:a.w!=null?a.w===2:a.v===2,el:r.el,st:r.el==='shock'?['shock',1.5]:r.el==='fire'?['burn',1.5]:null}))a.con=1;   // team versus: the swing hits the foe in front (versus.js)
    const G=VS?null:grabHand(S);   // UC-SBF13: while a Grab holds someone, a melee swing under the hand hits the hand
    const MB=G||VS?null:mobInSwing(S,h,a.dv);if(VS){}else if(MB){a.con=1;if(a.w===2&&a.fin!=='end'&&guarding(MB))a.blk=1;hurtMob(S,h,MB,d.dmg,a.w??0,a.fin)}   // minions: the swing hits the minion in front first
    else if(G&&Math.abs(h.x-G.x)<2.4&&facesAt(h,G.x)&&(a.con=1))hurtBoss(S,h,d.dmg,{x:G.x,y:G.y,big:a.v===2,el:r.el,st:r.el==='shock'?['shock',1.5]:r.el==='fire'?['burn',1.5]:null});
    else if(Math.abs(h.x)<BOSS_REACH&&facesAt(h,0)&&a.w===2&&guardedFor(S,h)){a.con=1;a.blk=1;fx(S,'tx','BLOCKED',h.x+h.face,h.y+2.4,0,'#93c5fd',18);fx(S,'s','shield')}   // minions: a raised guard nearby turns the heavy away
    else if(Math.abs(h.x)<BOSS_REACH&&facesAt(h,0)){a.con=1;const H=head(S),hy=Math.max(2,Math.min(H.y-3,(h.y+2)*2.2+3));const st=r.el==='shock'?['shock',1.5]:r.el==='fire'?['burn',1.5]:null;
     hurtBoss(S,h,d.dmg,{x:h.x+h.face*.8,y:hy,big:a.w!=null?a.w===2:a.v===2,w:a.w,el:r.el,st});if(a.w!=null){fx(S,'k',KICK[a.w][0],KICK[a.w][1]);if(a.w===2)stag(S,.35)}
     if(a.stag)stag(S,1);if(a.holy)S.heroes.forEach(o=>{if(Math.abs(o.x-h.x)<4)heal(S,o,10)});
     if(a.pound){S.projs=S.projs.filter(p=>!(p.team==='boss'&&p.k==='wave'&&Math.abs(p.x-h.x)<4));fx(S,'r',h.x,'#d6a46b',4,.4);fx(S,'k',.6,.05)}}
    else if(!h.cpu&&!(S.t-(h.farT??-9)<2)){h.farT=S.t;fx(S,'tx','too far',h.x,h.y+2.6,0,'#a9a3d6',13)}   // one at a time, not a column of them; too-far-cpu-only: the hint is for a player, a CPU ally's whiff stays silent
    if(a.con&&!a.blk&&!a.strDone&&(a.str||a.fin)){a.strDone=1;if(a.fin)strLanded(S,h,a.fin,a.dv);else strHit(h,a.str)}   // rj-chain-1: counted once, on the swing's first contact
    if(r.el==='shock')fx(S,'z',h.x+h.face*.6,h.y+1.6,.35,h.x+h.face*1.8,h.y+1.6,.35,r.col,.05,.4)}
   h.vx=a.dv==='f'?(a.t<a.d.a1&&!a.con&&!strNear(S,h,a.dv)?h.face*STR_DIR.f.v:0):a.dv==='b'?(a.t>a.d.a1?-h.face*STR_DIR.b.v:0):h.face*(a.v===2?5:2.5)*(a.t<a.dur*.5?1:0)}
  if(a.k==='dash'){h.vx=h.face*26;h.vy=0;if(!a.hit&&(S.vs||Math.abs(h.x)<BOSS_REACH)){const r=hurtBoss(S,h,70,S.vs?{el:'shock',st:['shock',3],big:1}:{el:'shock',st:['shock',3],big:1,y:4});if(!S.vs||r)a.hit=1}   // review 61: in versus the dash looks for a foe on every step until it connects
   fx(S,'z',h.x-h.face*1.5,h.y+1.2,0,h.x,h.y+1.2,0,r.col,.06,.5)}
  if(a.k==='cast'||a.k==='wave'||a.k==='shoot')h.vx=a.dv==='f'&&a.t<a.dur*.6?(Math.abs(h.x)<BOSS_REACH-1?0:h.face*STR_DIR.f.v):a.dv==='b'&&a.t<a.dur*.6?-h.face*STR_DIR.b.v:h.vx*.8;
  // lmh-attacks target combo: once this swing has connected, a buffered HEAVIER press cancels straight into it
  if(a.k==='atk'&&a.con&&h.buf&&h.buf.w>(a.w??0)&&a.t>=a.d.a0)   // a.con: the swing touched something (a whiff, 'too far', cannot cancel)
{const {w,dv}=h.buf;h.buf=null;fx(S,'s','combo');attack(S,h,w,true,dv)}
  else if(a.t>=a.dur/(h.bf.ramp>0?2:1)){h.act=null;h.comboGap=0}}
 else{const spd=7.2*(h.bf.rush>0||h.bf.ramp>0?1.35:1)*(1+h.mod.spd)*(S.mod?S.mod.r.heroSpeed*(h.kit?h.kit.spd:1):1)*(saw&&I.a?SAW.move:1);if(!(h.fling>0)){if(!h.ground&&(S.vs||!h.cpu))h.vx+=(dir*spd-h.vx)*Math.min(1,wdt*(S.vs?(dir?6:1.2):(dir?11:5))/.6);else   /* RJ 12-18 (Suds & Thunder feel): in the air a hero steers with momentum in the boss fight too, not an instant turn or stop */ h.vx=dir*spd+(h.pull||0)+(h.leash||0)}if(dir)h.face=dir;   // team versus: in the air a launched hero keeps its momentum and steers back by easing toward its walk speed (UC-SBF26 1: on the world clock; the rates 6 and 1.2 were tuned per real second at world speed .6)

  if(h.jbuf>0)h.jbuf-=dt;if(eU&&!h.cpu)h.jbuf=.15;   /* RJ 12-18 (Suds & Thunder: a jump pressed just before landing is kept for .15 s and goes off the moment the feet touch) */
  if((eU||h.jbuf>0&&h.ground)&&h.jumps<2){h.jbuf=0;h.vy=h.jumps?JUMP_V2:JUMP_V;h.jumps++;h.ground=false;fx(S,'s','jump');if(h.jumps===2)fx(S,'b',h.x,h.y,0,r.col,8,3,.3)}
  if(h.hurtT<=0){if(h.buf){const {w,dv}=h.buf;h.buf=null;attack(S,h,w,true,dv)}else if(I.a&&!saw&&h.comboGap>.04)attack(S,h,0)}}   // held light keeps jabbing (with the chainsaw it revs the saw instead)
 if(h.hurtT>0&&!(h.fling>0))h.vx*=.9;
 for(let s=0;s<3;s++)if(eS[s])special(S,h,s);for(let k=0;k<MAX_ITEMS;k++)if(eI[k])useItem(S,h,k);
 const md=h.act&&(h.act.k==='atk'||h.act.k==='dash')?(isLight(h.act)?dt:adt):dt,vd=h.fling>0?wdt:dt;   // UC-PACE 1+2: a hero walks at real speed, a swing's lunge on its act's clock; height and fall on the steady world clock (the jump keeps its 12-11 length, and a swing no longer changes how fast the hero falls)   // pacing: walking, jumping, knockback and a dash's travel run on world time; a swing's lunge on its act's clock (UC-SBF26 2+3)
 const jg=h.jumps>0&&!h.ground&&!(h.fling>0)?(h.vy>=JUMP_HANG_V?JUMP_RISE_G:h.vy>-JUMP_HANG_V?JUMP_HANG_G:JUMP_FALL_G)*(S.mod?S.mod.r.gravity:1):gv(S);   // UC-SBF26 4: the jump's own gravity, lighter at the top
 const g=h.bf.lift>0?gv(S)*.25:jg;h.vy-=g*vd;if(h.bf.lift>0)h.vy=Math.max(h.vy,-2);
 if(h.dropT>0)h.dropT-=dt;
 if(eD&&h.ground&&h.y>.05){h.dropT=.28;h.ground=false;h.y-=.06;h.vy=Math.min(h.vy,-2);fx(S,'s','drop')}   // Down on a platform: fall through it
 if(S.vs&&h.spawnT>0)h.vy=0;   // team versus: a respawning hero hovers on its pad
 const y0=h.y;h.x+=h.vx*(h.fling>0?wdt:md);h.y+=h.vy*vd;
 const top=h.vy<=0&&!(h.dropT>0)?landOn(S,h.x,y0,h.y):null;
 if(top!=null||(h.y<=0&&(!S.vs||(Math.abs(h.x)<=S.vs.half&&y0>=-.3)))){   // team versus: the floor ends at the ledge
const fy=top??0;if(!h.ground&&h.vy<-6){fx(S,'b',h.x,fy,0,'#ffffff',4,2,.2);fx(S,'s','land')}h.y=fy;h.vy=0;h.ground=true;h.jumps=0;h.airAtk=0}else h.ground=false;
 if(h.ground&&!h.act&&!h.sup&&Math.abs(h.vx-(h.pull||0))>3){h.stepT=(h.stepT||0)+dt;if(h.stepT>=.28){h.stepT=0;fx(S,'s','step')}}else h.stepT=.2;   // UC-SBF11 footsteps
 if(!S.vs)h.x=Math.max(-ARENA,Math.min(ARENA,h.x))}
/* ---------------- the chainsaw upgrade (RJ 12-10): hold light to rev it, the cut ramps up like a gatling ----------------
   h.sawR rev 0..1 (SAW.spin s to full while held, SAW.coast s back down when let go), h.sawT the tick clock, h.sawC 1 while the chain
   touches something. A tick cuts what is in front: a minion first, the boss's hand while a Grab holds a friend, else the boss in reach.
   fx 'saw' [heroId, stage 1-4, x, y] per tick drives the view (sparks, gore.js's blood stream, screenblood.js); the damage number is
   the sum shown every SAW.num s, and the gore sound plays every SAW.gore s of cutting. The ramp lives in moba.js (SAW, sawRate). */
const hasSaw=h=>!!(h.items&&h.items.includes('saw'));
function sawTarget(S,h){const G=grabHand(S);const MB=G?null:mobInSwing(S,h);if(MB)return {m:MB};
 if(G)return Math.abs(h.x-G.x)<2.4&&facesAt(h,G.x)?{g:G}:null;return Math.abs(h.x)<BOSS_REACH&&h.y<4&&facesAt(h,0)?{b:1}:null}
function sawStep(S,h,dt,held){const was=h.sawR;
 h.sawR=held?Math.min(1,was+dt/SAW.spin):Math.max(0,was-dt/SAW.coast);
 if(held&&was===0)fx(S,'s','saw_start');
 const T=held?sawTarget(S,h):null;h.sawC=T?1:0;
 if(!held){h.sawT=0;if(h.sawSum)sawNum(S,h);return}
 h.sawT+=dt;const iv=1/sawRate(h.sawR);
 while(h.sawT>=iv){h.sawT-=iv;if(T)sawTick(S,h,T)}
 if(T){h.sawN+=dt;h.sawG+=dt;if(h.sawN>=SAW.num)sawNum(S,h);if(h.sawG>=SAW.gore){h.sawG=0;fx(S,'s','saw_gore')}}else if(h.sawSum)sawNum(S,h)}
function sawTick(S,h,T){const st=sawStage(h.sawR);let x=h.x+h.face*.9,y=h.y+1.3,d=0;
 if(T.m){hurtMob(S,h,T.m,SAW.dmg,0);x=T.m.x}   // a minion shows its own number per hit
 else if(T.g){x=T.g.x;y=T.g.y;d=hurtBoss(S,h,SAW.dmg,{x,y,quiet:1,saw:1,el:'phys'})}
 else{const H=head(S);y=Math.max(2,Math.min(H.y-3,(h.y+2)*2.2+3));d=hurtBoss(S,h,SAW.dmg,{x,y,quiet:1,saw:1,el:'phys'})}
 h.sawSum+=d||0;fx(S,'saw',h.id,st,r2(x),r2(y));fx(S,'k',.08+.06*st,0)}
function sawNum(S,h){if(h.sawSum>0)fx(S,'tx',String(Math.round(h.sawSum)),h.x+h.face*.9+(Math.random()-.5),h.y+2.6,-.5,'#ff3b4a',15+2*sawStage(h.sawR));h.sawSum=0;h.sawN=0}
function updSuper(S,h,dt){const s=h.sup,r=ROSTER[h.ch];s.t+=dt;h.inv=.3;const H=head(S);
 if(s.st==='float'||s.st==='rain'){h.vx=0;h.vy=0;h.y+=(2.2-h.y)*Math.min(1,dt*4)}
 if(r.n==='Storm'){const tick=.22;while(s.k<Math.floor(s.t/tick)&&s.t<s.dur-.3){s.k++;const tx=H.x+(Math.random()-.5)*10,ty=H.y-Math.random()*14;
   fx(S,'z',h.x,h.y+2.2,0,tx,ty,H.z+3,'#93c5fd',.16,1.6);hurtBoss(S,h,24,{x:tx,y:ty,col:'#93c5fd',el:'shock'});fx(S,'s','zap')}
  if(s.t>=s.dur-.3&&!s.fin){s.fin=1;for(let k=0;k<5;k++)fx(S,'z',(Math.random()-.5)*30,50,H.z,H.x,H.y,H.z,'#93c5fd',.4,3);hurtBoss(S,h,140,{x:H.x,y:H.y,big:1,col:'#fff'});fx(S,'f',.2);fx(S,'k',1.4,.12)}}
 if(s.st==='cuts'){const tick=.16;h.vy=0;h.y+=((s.t<s.dur-.2?3.5:0)-h.y)*Math.min(1,dt*8);while(s.k<Math.floor(s.t/tick)&&s.t<s.dur-.2){s.k++;h.x=(Math.random()-.5)*8;h.face=Math.random()<.5?1:-1;
   const y=H.y-4-Math.random()*12;fx(S,'z',h.x-6,y-2,-6,h.x+6,y+2,-6,'#ffd23f',.12,.2);hurtBoss(S,h,22,{x:h.x,y,col:'#ffd23f'});fx(S,'s','slash')}
  if(s.t>=s.dur-.2&&!s.fin){s.fin=1;h.x=s.home;fx(S,'z',-14,H.y-6,-8,14,H.y-10,-8,'#ffd23f',.6,.3);hurtBoss(S,h,140,{x:H.x,y:H.y-8,big:1,col:'#ffe066'});fx(S,'f',.2);fx(S,'k',1.4,.12)}}
 if(s.st==='rain'){const tick=.1;while(s.k<Math.floor(s.t/tick)&&s.k<30){s.k++;shoot(S,h,15,{k:'arrow',sp:40})}}
 if(s.st==='flurry'){const tick=s.dur/s.n;h.vx=0;if(Math.abs(h.x)>BOSS_REACH-1)h.x+=Math.sign(-h.x)*dt*20;
  while(s.k<Math.floor(s.t/tick)&&s.k<s.n){s.k++;if(Math.abs(h.x)<BOSS_REACH)hurtBoss(S,h,s.per,{x:h.x+h.face,y:3+Math.random()*4});fx(S,'s','punch')}
  if(s.fin&&s.t>=s.dur-.05&&!s.done){s.done=1;hurtBoss(S,h,s.fin,{big:1,y:5})}}
 if(s.st==='leap'){h.vy-=gv(S)*dt;h.y+=h.vy*dt;h.x+=(0-h.x)*Math.min(1,dt*2);if(h.y<=0&&s.t>.3&&!s.fin){s.fin=1;h.y=0;hurtBoss(S,h,300,{big:1,y:4,col:'#fde68a'});fx(S,'k',1.6,.1);fx(S,'b',h.x,.2,0,'#d6a46b',60,12,.8);fx(S,'s','slam');S.projs=S.projs.filter(p=>!(p.team==='boss'&&p.k==='wave'))}}
 if((s.st==='leap'?(s.fin||s.t>=s.dur+3):s.t>=s.dur)){h.sup=null;h.vy=s.st==='leap'?0:-2;h.y=Math.max(0,h.y)}}

function updProjs(S,ldt,dt,adt=ldt){const b=S.boss,stop=b.fz.tstop>0;
 for(let i=S.projs.length-1;i>=0;i--){const p=S.projs[i];if(!p)continue;let gone=!!p.dead;p.age=(p.age||0)+dt;   // fair-warning: a shot is in the picture for 0.6 s before it can hurt (p.age)

  if(gone){S.projs.splice(i,1);continue}
  if(p.team==='hero'){const hdt=p.w===0?ldt:adt;   // UC-SBF26 2+3: a hero's shot flies on the action clock, a light shot (w 0) in real time
   if(S.vs){if(vsProj(S,p,hdt))S.projs.splice(i,1);continue}p.l-=hdt;p.x+=p.vx*hdt;p.y+=p.vy*hdt;p.z+=p.vz*hdt;
   if(p.l<=0){gone=true;const h=S.heroes.find(o=>o.id===p.owner);CUR=h||null;
    if(b.wall>0&&!(b.fz.freeze>0||b.fz.tstop>0)){reflect(S,p,h);S.projs.splice(i,1);continue}   // UC-SBF8 Shield Wall
    hurtBoss(S,h,p.dmg,{x:p.x,y:p.y,el:p.el,st:p.st,big:p.big,w:p.w,col:p.col});if(h&&p.fin)strLanded(S,h,p.fin,p.dv);else if(h&&p.str)strHit(h,p.str);
    if(p.on==='heal3'){const w=weakest(S);if(w)heal(S,w,3,true)}if(p.on==='corrode1')b.corrode=Math.min(10,b.corrode+1);if(p.on==='corrode3')b.corrode=Math.min(10,b.corrode+3)}}
  else if(stop){}
  else if(p.ai)gone=sigProj(S,p,dt);
  else if(p.k==='bolt'){let sp=1;for(const z of S.zones)if(z.k==='slow'&&Math.abs(p.x-z.x)<z.w/2&&p.z>-3)sp=.3;
   p.l-=dt;p.x+=p.vx*dt*sp;p.y+=p.vy*dt*sp;p.z+=p.vz*dt*sp;gone=p.l<=0||p.y<.1;
   if(p.y<.3)fx(S,'b',p.x,.2,p.z,'#ff5ca8',8,6,.35);
   for(const z of S.zones)if(z.k==='wall'&&Math.abs(p.x-z.x)<z.w&&p.z>-1.5){gone=true;fx(S,'b',p.x,p.y,p.z,z.col,8,5,.3)}
   if(!gone&&p.age>.6&&Math.abs(p.z)<1.2)for(const h of S.heroes){if(Math.abs(h.x-p.x)<.6&&Math.abs(h.y+1.3-p.y)<1.2){if(hitHero(S,h,14,Math.sign(p.vx)||1)||h.bf.shield>0||h.bf.inv>0){gone=true;fx(S,'b',p.x,p.y,p.z,'#ff5ca8',10,6,.35,'boss.hit')}}}}
  else if(p.k==='wave'){p.x+=p.vx*dt;S.heroes.forEach(h=>{if(p.age>.6&&Math.abs(h.x-p.x)<.5&&h.y<1.05)hitHero(S,h,16,Math.sign(p.vx))});if(Math.random()<.3)fx(S,'b',p.x,.1,0,'#8b5cf6',1,4,.3);
   for(const z of S.zones)if(z.k==='wall'&&z.stopWaves&&Math.abs(p.x-z.x)<z.w){gone=true;fx(S,'b',p.x,.5,0,z.col,16,6,.4)}
   if(Math.abs(p.x)>ARENA+2)gone=true}
  else if(p.k==='shard'){p.t+=dt;const fall=1.25;if(p.t>fall-.45){const u=Math.min(1,(p.t-(fall-.45))/.45);p.y=22*(1-u)+.5}
   for(const z of S.zones)if(z.k==='wall'&&Math.abs(p.x-z.x)<z.w+.6&&p.t>fall-.45&&p.y<8){gone=true;fx(S,'b',p.x,p.y,0,z.col,14,6,.4)}
   if(!gone&&p.t>=fall){gone=true;fx(S,'b',p.x,.3,0,'#c084fc',22,9,.6);fx(S,'s','shard');fx(S,'k',.35,0);S.heroes.forEach(h=>{if(Math.abs(h.x-p.x)<1.25&&h.y<2)hitHero(S,h,20,Math.sign(h.x-p.x)||1)})}}
  if(gone)S.projs.splice(i,1)}}
function updZones(S,hdt,wdt){for(let i=S.zones.length-1;i>=0;i--){const z=S.zones[i],dt=z.owner!=null?hdt:wdt;z.t-=dt;
 if(z.src&&!S.projs.includes(z.src)){S.zones.splice(i,1);continue}   // a meteor's floor mark goes with its rock
 if(z.k==='sanct'){CUR=S.heroes.find(o=>o.id===z.owner)||null}
 if(z.k==='sanct')S.heroes.forEach(h=>{if(Math.abs(h.x-z.x)<z.w/2){if(h.down&&z.t<z.dur-1)revive(S,h,.3);heal(S,h,15*dt,true)}});
 if(z.t<=0)S.zones.splice(i,1)}}
function updSums(S,dt){for(let i=S.sums.length-1;i>=0;i--){const s=S.sums[i];s.t-=dt;s.cd-=dt;const o=S.heroes.find(h=>h.id===s.owner);
 if(s.k==='turret'&&s.cd<=0&&o){s.cd=.4;const tg={...o,x:s.x,y:.4,face:s.face||1};shoot(S,tg,12,{k:'bullet',col:'#fdba74',sp:40});s.face=tg.face;fx(S,'b',s.x+tg.face*.95,2.1,0,'#fff1d6',12,5,.1);fx(S,'b',s.x+tg.face*.7,2.1,0,'#fb923c',8,3,.16)   /* RJ 12-18: the turret now keeps the way it turned (the throwaway copy took it with it, so it never swung round), and every shot has a muzzle flash */   /* UC-FACING: the turret fires the way it was set down facing (it was always +1: in versus, set down facing left, it shot behind itself); at a boss, shoot turns it to the boss */}
 if(s.k==='treant'){s.x+=(Math.sign(-s.x)*Math.max(0,Math.abs(s.x)-3))*dt;if(s.cd<=0&&o){s.cd=.8;hurtBoss(S,o,40,{x:s.x,y:S.vs?1.2:5,col:'#a3e635'});fx(S,'k',.3,0);fx(S,'s','slam')}}
 if(s.k==='clone'&&s.cd<=0&&o){s.cd=.3;hurtBoss(S,o,20,{x:s.x,y:3+Math.random()*4,col:'#f43f5e'});fx(S,'s','slash')}
 if(s.t<=0)S.sums.splice(i,1)}}

/* ---------------- CPU allies ---------------- */
// per fight state: hero ids restart at 1 in every newState(), so a module-wide table let one fight's CPU press counters and timers leak
// into the next (found 2026-12-10: the same seed gave different boss fights in one process)
const aiStates=new WeakMap();
export function cpuInput(S,h,dt){let T=aiStates.get(S);if(!T)aiStates.set(S,T={});const A=T[h.id]||(T[h.id]={pc:{u:0,d:0,a:0,m:0,hv:0,s0:0,s1:0,s2:0},t:0});const I={pc:A.pc};if(S.vs)return vsCpu(S,h,dt,A,I);
 if(h.down&&h.cpu&&S.phase==='play'&&h.downT<8.5)buyback(S,h.id);
 if(h.down||h.sup||S.phase!=='play')return I;const b=S.boss,r=ROSTER[h.ch];
 const down=S.heroes.find(o=>o.down&&o!==h);
 let goal=r.melee?(Math.abs(h.x)>5?Math.sign(h.x)*3.5:h.x):(Math.abs(h.x)<3||Math.abs(h.x)>7?Math.sign(h.x||1)*5:h.x);
 if(down)goal=down.x;if(b.state==='nova')goal=-b.side*5;if(b.state==='blackhole')goal=Math.sign(h.x||1)*7;
 // signature attacks (UC-SBF8): keep off the boss's floor marks, hug the middle in Collapse, stay off the Event Horizon core
 if(b.state==='horizon')goal=Math.sign(h.x||1)*6;if(b.state==='collapse')goal=Math.max(-1,Math.min(1,h.x));
 // UC-SBF13: a slam's hand comes down at b.body x and hurts anyone under it (1.2): during the rear the CPU keeps off that spot like a floor mark
 // (2026-12-10: after the hand slam landed, 2-CPU Champion runs were lost about 1 in 60-100 by CPUs standing under the Shock hand)
 {const bad=S.zones.filter(z=>z.owner==='boss'&&z.bad);if(b.body&&b.body[0]==='slam'&&b.body[2]===0)bad.push({x:b.body[4],w:8});
  const inBad=x=>bad.some(z=>Math.abs(x-z.x)<z.w/2+.4);
  if(bad.length&&(inBad(goal)||inBad(h.x)))for(let d=0;d<=2*ARENA;d+=.5){const c=[goal-d,goal+d].find(x=>Math.abs(x)<=ARENA&&!inBad(x));if(c!=null){goal=c;break}}}
 const G=grabHand(S);   // UC-SBF13: a friend is in the boss's hand - melee get under it, everyone hits it
 if(G)goal=r.melee?G.x+(h.x<G.x?-1:1)*1.1:h.x;
 // minions: a CPU fights a minion within 3; the first living CPU is the hunter and goes for shield-bearers (then anything) wherever they are,
 // so the rest keep the boss busy - the team split the guards were built for. A grunt winding up next to it is jumped.
 const mobs=(S.mobs||[]).filter(m=>m.y<=0);let mobT=null;
 if(mobs.length&&!G){const hunter=S.heroes.find(o=>o.cpu&&!o.down)===h,near=mobs.filter(m=>Math.abs(m.x-h.x)<3);
  const pool=near.length?near:hunter?(mobs.filter(m=>m.k==='shield').length?mobs.filter(m=>m.k==='shield'):mobs):[];
  mobT=pool.sort((a,b)=>Math.abs(a.x-h.x)-Math.abs(b.x-h.x))[0]||null;if(mobT&&r.melee)goal=mobT.x-Math.sign(mobT.x-h.x||1)*.9}
 if(goal-h.x>.4)I.r=1;else if(goal-h.x<-.4)I.l=1;
 else if(!mobT&&!G&&!facesAt(h,0))I[h.x>0?'l':'r']=1;   // UC-FACING-MISS: standing in its spot, a CPU turns to the boss (one step) so its swings land
let danger=S.projs.some(p=>(p.team==='boss'&&p.k==='wave'&&Math.abs(p.x-h.x)<2.2&&Math.sign(h.x-p.x)===Math.sign(p.vx))||(p.k==='shard'&&Math.abs(p.x-h.x)<1.3&&p.t>.6))||(b.state==='sweep'&&b.beam&&b.beam[0]==='sweep'&&Math.abs(b.beam[1]-h.x)<2.5);
 if(b.state==='lance')danger=!b.hi&&b.lu>b.ltele-.14&&b.lu<b.ltele+.05;   // jump the low lance just before it fires, never the high one
 if(mobs.some(m=>m.wind>0&&Math.abs(m.x-h.x)<1.5))danger=true;   // minions: a grunt's wind-up is jumped
 if(danger&&(h.ground||(h.jumps===1&&h.vy<0&&h.y<1.2)))A.pc.u++;   // UC-SBF26 4: a jump now outlasts the gap between rings/hoops, so a CPU landing into the next one double-jumps
 // on a platform: get down for a high lance, a friend to revive, or a goal off its end (so a CPU that landed up there does not stay stuck)
 if(h.ground&&h.y>.05&&((b.state==='lance'&&b.hi)||down||Math.abs(goal-h.x)>3))A.pc.d++;
 // no parking: after 8 s on a platform without being hit, a CPU drops back to the walkway (and keeps trying every .6 s until it is down), whatever its goal
 if(h.ground&&h.y>.05){A.platT=h.hurtT>0?0:(A.platT||0)+dt;if(A.platT>8&&(A.platDrop=(A.platDrop||0)-dt)<=0){A.platDrop=.6;A.pc.d++}}else A.platT=0;
 if(hasSaw(h)&&!danger&&!G&&Math.abs(h.x)<BOSS_REACH-.5)I.a=1;   // chainsaw upgrade: a CPU with the saw holds the trigger in reach
 // team meter: a CPU spends a full meter once nobody has for 3 s (a player gets the first chance), the first living CPU only
 const staged=b.state==='intro'||b.state==='dying'||!!S.lesson;   // cpu-super-moments: the boss's intro and death are the player's - a CPU starts no special, super or team surge
 if(!staged&&S.meter>=TEAM_FULL&&S.fullT>3&&S.heroes.find(o=>o.cpu&&!o.down)===h)A.pc.ts=(A.pc.ts||0)+1;
 // cpu-duo: a teammate (player or CPU) starts a heavy -> this CPU answers with its own heavy within 0.4 s, so DUO STRIKE (two heavies within 0.8 s) happens in CPU fights
 {const lead=S.heroes.some(o=>o!==h&&!o.down&&o.act&&o.act.w===2&&(o.act.k==='atk'||o.act.k==='shoot')&&o.act.t<.12);
  if(lead&&A.joinAt==null&&!(A.joinCd>S.t))A.joinAt=S.t+.1+Math.random()*.3;
  if(A.joinAt!=null&&S.t>=A.joinAt){A.joinAt=null;A.joinCd=S.t+1.5;const reach=!r.melee||Math.abs(h.x)<6;if(reach&&!danger&&!mobT&&!guardedFor(S,h)&&!(b.wall>0&&!r.melee))A.pc.hv++}}
 A.t-=dt;if(A.t<0){A.t=.15;if(!danger&&(!r.melee||Math.abs(h.x)<6)&&!(b.wall>0&&!r.melee)){I.a=1;   // lmh-attacks: CPUs mix in medium and heavy, heavy on a staggered or frozen boss
   const open=b.state==='stag'||(b.fz&&(b.fz.freeze>0||b.fz.tstop>0));if(!mobT&&!guardedFor(S,h)&&(open?Math.random()<.5:Math.random()<.12))A.pc.hv++;else if(Math.random()<.2)A.pc.m++}if(G&&(!r.melee||Math.abs(h.x-G.x)<2.4))I.a=1;
  for(let s=0;s<3;s++)if(!staged&&h.cd[s]<=0&&h.mana>=manaCost(h,s)&&Math.random()<.35)A.pc['s'+s]++;cpuItems(h,A,danger)}
 return I}

/* ---------------- snapshot for the network ---------------- */
const HF=['dn','cdm','id','ch','name','owner','cpu','x','y','vx','vy','face','hp','maxHp','down','downT','revive','inv','hurtT','ground','jumps','cd','link','held','lv','xp','mana','mm','gold','cn','bbU','tal','items','icd','sawR','sawC'];
export function snapshot(S){const R=v=>typeof v==='number'?r2(v):v;
 return {t:r2(S.t),el:r2(S.elapsed),tm:S.team||0,mt:S.meter||0,sg:r2(S.surge||0),ph:S.phase,   // player-levels: tm = team moves this fight (DUO STRIKE, JUGGLE, TEAM REVIVE, GUARD BROKEN)
 win:S.win,bid:S.bossId,done:S.done,complete:S.complete,
  h:S.heroes.map(h=>{const o={};for(const k of HF)o[k]=Array.isArray(h[k])?h[k].map(R):R(h[k]);
   o.act=h.act?{k:h.act.k,v:h.act.v||0,t:r2(h.act.t),dur:h.act.dur}:null;o.sup=h.sup?{t:r2(h.sup.t),st:h.sup.st}:null;o.mc=[0,1,2].map(s=>manaCost(h,s));o.bbc=buybackCost(h);
   o.bf={};for(const k in h.bf)if(h.bf[k]>0)o.bf[k]=r2(h.bf[k]);return o}),
  b:(()=>{const b=S.boss,o={};for(const k of ['id','n','h','col','hp','max','state','st','phase','rise','z','lean','yaw','flash','eye','tele','nova','hole','marks','corrode','side','wall','gp'])o[k]=R(b[k]);
   o.lb=b.lb||null;o.beam=b.beam?b.beam.map(R):null;o.body=b.body?b.body.map(R):null;/* UC-SBF13: what the boss's arm is doing */o.fz={};for(const k in b.fz)if(b.fz[k]>0)o.fz[k]=r2(b.fz[k]);return o})(),
  p:S.projs.map(p=>[p.k,r2(p.x),r2(p.y),r2(p.z),p.col,r2(p.vx),r2(p.vy),r2(p.vz),r2(p.t||0),p.s||1,p.team==='boss'?'boss':p.fe||'phys',p.ai||'',p.id||(p.id=S.pidN=(S.pidN||0)+1),p.owner??0,r2(p.age||0)]),   // [10] whose element draws it, [11] boss behaviour, [12] a stable id (UC-SBF11), [13] the hero that fired it (0 = the boss; UC-FACING: versus effects follow that hero's shot)
  z:S.zones.map(z=>{const o=z.owner==='boss'?null:S.heroes.find(h=>h.id===z.owner);return [z.k,r2(z.x),z.w,r2(z.t),z.dur,z.col||'',z.owner==='boss'?'boss':o?ROSTER[o.ch].el:'phys']}),
  m:S.sums.map(s=>[s.k,r2(s.x),r2(s.t),s.owner,s.face||0]),
  cc:S.coins.length,...(S.vs?{vs:vsSnap(S)}:{}),pl:S.vs?platsOf(S.vs.stage):S.mod&&S.mod.plats[S.boss.id]||null,   // a mod's own stage for this boss (view.js draws it); null = the boss's normal platforms
  tu:S.timeUp?1:0,
  mb:(S.mobs||[]).map(m=>[m.id,m.k,r2(m.x),r2(m.y),m.face,r2(m.hp/m.max),guarding(m)?m.guard:0,r2(m.wind),r2(m.hurt),m.stun>0?1:0])}}   // minions; [6] = guard points left while guarding (mob-shields), else 0

/* ---------------- UC-SBF16: levels, mana, talents, gold, the shop and buyback ----------------
   Everything is sim state, so the room server runs it and the snapshot carries it. The numbers live in moba.js.
   Hero fields: lv xp (level, experience)  mana mm (now, max)  gold  items (up to 4 ids)  icd (item button cooldowns)
   tal (3 picks, -1 none, 0/1 the side taken)  bbU (buyback used this fight)  supx (level-6 super surge timer)  mod (sums, rebuilt by recalc). */
function mobaInit(S,role){const xs=S.heroes.map(x=>x.xp),xp=Math.max(xs.length?Math.min(...xs):0,startXp(S));   // a drop-in joins at the weakest level of the team
 return {lv:lvOf(xp),xp,gold:S.mod?S.mod.r.startGold:0,cn:0,cp:0,mana:RATE.mana,mm:RATE.mana,items:[],icd:[0,0,0,0],tal:[-1,-1,-1],tr:role,bbU:0,supx:0,mod:null,_k:''}}
// rebuild what level, items and talents give; cheap because it only runs when one of them changed
function recalc(S,h,fill){const role=ROSTER[h.ch].role;
 if(h.tr!==role){h.tr=role;h.tal=[-1,-1,-1];if(h.cpu)autoTalent(h)}   // talents belong to a role: a new role starts the picks again
 const hm=(S.mod?S.mod.r.heroHp:1)*(h.kit?h.kit.hp:1);const key=h.lv+'|'+h.items.join()+'|'+h.tal.join()+'|'+role+'|'+hm;if(key===h._k&&!fill)return;h._k=key;
 const m=h.mod=sumMods(h.items,h.tal,role);
 const mh=Math.max(40,Math.round((100+RATE.hpLv*(h.lv-1)+m.hp)*hm)),mm=Math.round(RATE.mana+RATE.mmLv*(h.lv-1)+m.mana);
 const dh=mh-h.maxHp;h.maxHp=mh;if(fill)h.hp=mh;else if(!h.down&&dh>0)h.hp+=dh;if(h.hp>mh)h.hp=mh;
 const dm=mm-h.mm;h.mm=mm;if(fill)h.mana=mm;else if(dm>0)h.mana+=dm;if(h.mana>mm)h.mana=mm}
function fresh(S,h){h.cn=0;recalc(S,h);h.hp=h.maxHp;h.mana=h.mm;h.icd=[0,0,0,0];h.bbU=0;h.supx=0}
// a mod's start level as experience (XPT[lv-1] is what level lv needs), else 0
const startXp=S=>S.mod?XPT[S.mod.r.startLevel-1]:0;
function newRun(S,h){const xp=startXp(S);Object.assign(h,{lv:lvOf(xp),xp,gold:S.mod?S.mod.r.startGold:0,items:[],icd:[0,0,0,0],tal:[-1,-1,-1],bbU:0,supx:0});recalc(S,h,true)}
export const dmgMul=h=>h.mod?(1+RATE.dmgLv*((h.lv||1)-1))*(1+h.mod.dmg)*(h.supx>0?1+RATE.supBonus+h.mod.sup:1):1;
export const manaCost=(h,s)=>manaCostOf(h.cdm?h.cdm[s]:ROSTER[h.ch].ab[s].cd,h.mod);
export const buybackCost=h=>buybackCostOf(h.lv,h.mod);
const canBuyback=h=>h.down&&!h.bbU&&h.gold>=buybackCost(h);
function noMana(S,h){if(!(h.nmT>S.t-1)){h.nmT=S.t;fx(S,'tx','NO MANA',h.x,h.y+3,0,'#60a5fa',16)}}
let COINAT=null;   // where the coins of the gold being earned right now leave from (set around the earning call), null = from the hero
function earn(S,h,g){coinEarn(S,h,g*(1+(h.mod?h.mod.gold:0))*(S.mod?S.mod.r.gold:1),COINAT,surfaceOf(platsFor(S)))}
// coins: a boss phase break pays every hero RATE.phaseGold, as a fountain from the boss
function phaseFountain(S){const H=head(S);for(const h of S.heroes){COINAT={x:Math.max(-9,Math.min(9,H.x)),y:7,k:'fountain'};earn(S,h,RATE.phaseGold);COINAT=null}}
function gain(S,h,xp){if(h.lv>=LV_MAX||!(xp>0))return;h.xp+=xp;let up=0;while(h.lv<LV_MAX&&h.xp>=XPT[h.lv]){h.lv++;up=1}
 if(up){fx(S,'s','levelup');/* levelup-on-card: the number is shown on the party card, not in the fight lane */fx(S,'b',h.x,1.2,0,'#fde047',24,6,.5,'heal');if(h.cpu)autoTalent(h)}}
function credit(S,h,amount,xr,gr){gain(S,h,amount*xr);earn(S,h,amount*gr)}
function dealt(S,h,dmg){credit(S,h,dmg,RATE.xpDmg,RATE.goldDmg);if(h.mod&&h.mod.ls>0&&!h.down)h.hp=Math.min(h.maxHp,h.hp+dmg*h.mod.ls)}
// UC-SBF24 2: the boss-death finale. Each hero's FINALE_GOLD_PER_HERO gold bursts from the boss in FINALE_WAVES waves (coins.js 'finale' kind: high, wide arcs),
// so the pickup counter keeps climbing while the coins rain onto the deck. Whole gold, split exactly, so the total is the constant (no mods applied: a flat bonus).
// Not in team versus (no boss there: bossDie is never reached, S.vs short-circuits hurtBoss). Unpicked coins bank as every drop does.
function finaleFountain(S){if(S.vs)return;
 const W=FINALE_WAVES,per=FINALE_GOLD_PER_HERO;
 for(let k=0;k<W;k++){const g=Math.floor(per/W)+(k<per%W?1:0);
  const go=()=>{const H=head(S);for(const h of S.heroes)coinEarn(S,h,g,{x:Math.max(-6,Math.min(6,H.x)),y:9,k:'finale',n:FINALE_COINS_PER_HERO/W},surfaceOf(platsFor(S)))};
  if(k===0)go();else later(S,k*FINALE_WAVE_GAP,go)}}
function killBonus(S){const st=(S.boss.def&&S.boss.def.stars)||1,H=head(S);for(const h of S.heroes){COINAT={x:Math.max(-6,Math.min(6,H.x)),y:9,k:'shower'};earn(S,h,RATE.killGold+RATE.killGoldStar*st);COINAT=null;gain(S,h,RATE.killXp*st)}}
function autoTalent(h){for(const t of talentsPending(h.lv,h.tal))h.tal[t]=(h.id+h.ch+t)%2}   // the CPU picks without asking
export function pickTalent(S,id,tier,c){const h=S.heroes.find(o=>o.id===id);
 if(!h||!Number.isInteger(tier)||(c!==0&&c!==1)||!talentsPending(h.lv,h.tal).includes(tier)||!talentPair(ROSTER[h.ch].role,tier))return false;h.tal[tier]=c;recalc(S,h);return true}
export function buyItem(S,id,itemId){const h=S.heroes.find(o=>o.id===id),it=typeof itemId==='string'?ITEM_BY[itemId]:null;
 if(!h||!it||S.phase!=='select'||h.items.includes(itemId)||h.items.length>=MAX_ITEMS||h.gold<it.cost)return false;
 h.gold-=it.cost;h.items.push(itemId);recalc(S,h);return true}
export function sellItem(S,id,slot){const h=S.heroes.find(o=>o.id===id);const it=h&&Number.isInteger(slot)&&ITEM_BY[h.items[slot]];
 if(!it||S.phase!=='select')return false;h.items.splice(slot,1);h.gold+=Math.floor(it.cost*RATE.sell);recalc(S,h);return true}
export function buyback(S,id){const h=S.heroes.find(o=>o.id===id);if(!h||S.phase!=='play'||!canBuyback(h))return false;
 const c=buybackCost(h);h.gold-=c;h.bbU=1;revive(S,h,h.mod.bbf?1:.6);fx(S,'tx','BUYBACK -'+c+'g',h.x,h.y+3.6,0,'#fde047',18);return true}
// one entry for the room server: the shop and talent messages of a player
export function shopAct(S,id,m){if(!S||!m)return false;
 if(m.t==='buy')return buyItem(S,id,String(m.id));if(m.t==='sell')return sellItem(S,id,m.i);
 if(m.t==='talent')return pickTalent(S,id,m.tier,m.c);if(m.t==='buyback')return buyback(S,id);return false}
function useItem(S,h,k){const it=ITEM_BY[h.items[k]];if(!it||!it.act||h.icd[k]>0||h.down||h.sup||S.phase!=='play')return;const a=it.act.k;
 if(a==='blink'){fx(S,'s','blink');fx(S,'b',h.x,1.2,0,'#22d3ee',14,5,.3,'blink');h.x=Math.max(-ARENA,Math.min(ARENA,h.x+h.face*4.5));h.bf.blink=.35;fx(S,'b',h.x,1.2,0,'#22d3ee',14,5,.3,'blink')}
 else if(a==='pop'){fx(S,'s','shield');h.bf.shield=1.8;heal(S,h,h.maxHp*.15);fx(S,'b',h.x,1.3,0,'#ffd23f',30,6,.6,'light.cast')}
 else if(a==='cleave'){if(Math.abs(h.x)>=BOSS_REACH){if(!h.cpu)fx(S,'tx','too far',h.x,h.y+2.6,0,'#a9a3d6',13);return}
  hurtBoss(S,h,160,{x:h.x+h.face*.8,big:1,col:'#fdba74'});stag(S,.8);fx(S,'k',.5,.06);fx(S,'s','slam')}
 else if(a==='burp'){h.mana=Math.min(h.mm,h.mana+45);fx(S,'tx','+45 mana',h.x,h.y+3,0,'#60a5fa',16);fx(S,'b',h.x,1.3,0,'#38bdf8',16,5,.4)}
 h.icd[k]=it.act.cd;fx(S,'s','jump')}
// the CPU shops between bosses: the first item on its role's list it does not own, saving up when it cannot pay yet
function cpuShop(S,h){const list=CPU_BUY[ROSTER[h.ch].role]||CPU_BUY.DPS;
 for(let n=0;n<MAX_ITEMS;n++){const next=list.find(id=>!h.items.includes(id));if(!next||!buyItem(S,h.id,next))break}}
function cpuItems(h,A,danger){h.items.forEach((id,k)=>{const it=ITEM_BY[id];if(!it||!it.act||h.icd[k]>0)return;const a=it.act.k;
 const go=a==='blink'?danger:a==='pop'?h.hp<h.maxHp*.45:a==='cleave'?Math.abs(h.x)<BOSS_REACH-1:a==='burp'?h.mana<h.mm*.3:false;
 if(go)A.pc['i'+k]=(A.pc['i'+k]||0)+1})}
