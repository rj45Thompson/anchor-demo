// Boss Bitches 4 - the MOBA layer's DATA: levels, items, talents and the rates every rule uses.
// Pure data and pure helpers, no fight state: sim.js applies them (and runs on the room server), shop.js draws them.
// Genre mechanics only (levels, mana, talents, gold, a shop, buyback). Every name, joke and icon here is original.

export const LV_MAX=10, MAX_ITEMS=4, TAL_LV=[3,6,9], SUPER_LV=6;
// XPT[lv] = experience needed to go from level lv to lv+1
export const XPT=[0,120,300,540,840,1200,1640,2160,2760,3440];
export const RATE={
 hpLv:7, mmLv:6, dmgLv:.035,            // each level: +7 health, +6 mana, +3.5% damage
 mana:100, regen:4, regenLv:.3,         // base mana pool, mana per second, per level bonus
 mcost:1.7, costFloor:.4,               // an ability costs round(cooldown*1.7) mana; talents/items cut at most 60%
 supWin:6, supBonus:.3,                 // level 6: for 6 s after casting the super, damage +30%
 xpDmg:.09, xpHeal:.09, goldDmg:.06, goldHeal:.08,   // per point of damage dealt / health healed
 killGold:80, killGoldStar:40, killXp:40,            // per hero when a boss falls, plus per star of the boss
 mobGold:6, phaseGold:40,                          // coins (RJ 12-10): extra gold per minion kill, and per hero at each boss phase break - they make the burst and the fountain
 buyback:160, buybackLv:50, sell:.7};   // buyback = 160 + 50*level gold; a sold item refunds 70%

// UC-SBF24 2: the boss-death finale fountain. Per hero, in total, over FINALE_COINS_PER_HERO coins (FINALE_WAVES bursts).
// 3 x a phase break's reward (phaseGold 40 = 120). PLACEHOLDER VALUE: the owner has NOT signed off coin values yet; change it here, nowhere else.
export const FINALE_GOLD_PER_HERO=3*RATE.phaseGold;
export const FINALE_WAVES=3, FINALE_WAVE_GAP=.45;      // three bursts, 0.45 s apart, all inside the 4.2 s dying sequence
export const FINALE_COINS_PER_HERO=48;                 // coins drawn per hero (16 per wave); more than any other drop kind (fountain max 80 gold, kill shower is 1 gold each but is one event)

export const lvOf=xp=>{let l=1;while(l<LV_MAX&&xp>=XPT[l])l++;return l};

const Z={hp:0,mana:0,regen:0,dmg:0,cdr:0,spd:0,heal:0,arm:0,ls:0,gold:0,cost:0,sup:0,bb:0,bbf:0};

/* ---------------- items: 16 stat items, 4 with a button, and the chainsaw upgrade ---------------- */
// act: {k,cd} - the item has a button (i0..i3 = the item's slot); cd in seconds
export const ITEMS=[
 {id:'trophy',  n:"Iron Charm",ic:'🔰',cost:80,d:"+25 health.",mod:{hp:25}},
 {id:'kettle',  n:"Stone Heart",ic:'🪨',cost:180,d:"+50 health. Heavy, and worth it.",mod:{hp:50}},
 {id:'vest',  n:"Warden's Plate",ic:'🛡️',cost:330,d:"+90 health.",mod:{hp:90}},
 {id:'gaunt',  n:"Duelist's Gauntlets",ic:'🧤',cost:140,d:"+8% damage.",mod:{dmg:.08}},
 {id:'sword',  n:"Twinblade",ic:'⚔️',cost:290,d:"+15% damage.",mod:{dmg:.15}},
 {id:'sheet',  n:"Bloodpact Ring",ic:'💍',cost:450,d:"+24% damage, -15 health. Power at a price.",mod:{dmg:.24,hp:-15}},
 {id:'thermos',  n:"Mana Vial",ic:'🧪',cost:100,d:"+40 mana.",mod:{mana:40}},
 {id:'latte',  n:"Wellspring Flask",ic:'☕',cost:250,d:"+70 mana, +1.5 mana per second.",mod:{mana:70,regen:1.5}},
 {id:'app',  n:"Focus Sigil",ic:'🔮',cost:130,d:"+2.2 mana per second.",mod:{regen:2.2}},
 {id:'coupon',  n:"Swiftness Rune",ic:'⏳',cost:170,d:"Abilities recharge 10% faster.",mod:{cdr:.10}},
 {id:'lanyard',  n:"Commander's Seal",ic:'🎖️',cost:360,d:"Abilities recharge 20% faster, +20 health.",mod:{cdr:.20,hp:20}},
 {id:'spinner',  n:"Windrunner Anklets",ic:'👟',cost:110,d:"+10% move speed.",mod:{spd:.10}},
 {id:'helmet',  n:"Guard Helm",ic:'⛑️',cost:150,d:"Take 8% less damage.",mod:{arm:.08}},
 {id:'hug',  n:"Healer's Mantle",ic:'🧥',cost:160,d:"Your healing is 20% stronger.",mod:{heal:.20}},
 {id:'vamp',  n:"Vampire Fang",ic:'🧛',cost:240,d:"Heal 5% of the damage you deal to bosses.",mod:{ls:.05}},
 {id:'calc',  n:"Prospector's Charm",ic:'💰',cost:200,d:"+25% gold from everything.",mod:{gold:.25}},
 {id:'tele',  n:"Blink Bracelet",ic:'✨',cost:220,d:"ACTIVE: blink 4.5 forward, untargetable for a moment. 11 s.",mod:{},act:{k:'blink',cd:11}},
 {id:'panic',  n:"Ward Stone",ic:'🔰',cost:300,d:"ACTIVE: pop a shield for 1.8 s and heal 15%. 24 s.",mod:{},act:{k:'pop',cd:24}},
 {id:'chair',  n:"Executioner's Axe",ic:'🪓',cost:260,d:"ACTIVE: cleave the boss for 160 and stagger it. 13 s.",mod:{},act:{k:'cleave',cd:13}},
 {id:'burp',  n:"Mana Draught",ic:'🍶',cost:190,d:"ACTIVE: gulp 45 mana at once. 28 s.",mod:{},act:{k:'burp',cd:28}},
 // chainsaw upgrade (RJ 12-10): HOLD light attack to rev it; the cut speeds up the longer it runs (SAW below). Any hero, ranged ones too.
 {id:'saw',  n:"Chainsaw",ic:'🪚',cost:420,d:"HOLD light attack: rev a chainsaw. Cuts faster the longer it runs, up to 4x.",mod:{},saw:1}];
/* ---------------- the chainsaw upgrade: a gatling-style spin-up ----------------
   rev 0..1 climbs while light attack is HELD (spin s to full) and coasts down when let go (coast s from full), so a quick re-grip keeps
   the spin. The cut ticks at rate(rev) per second, linear from r0 to r1, dmg per tick before the hero's multipliers. While the trigger
   is held the hero walks at move x speed. Stage 1..4 names the rev band for sound, view and the shop text (4 = full spin).          */
export const SAW={spin:2.4,coast:1.2,r0:3.5,r1:14,dmg:9,move:.45,num:.35,gore:.3};
export const sawRate=rev=>SAW.r0+(SAW.r1-SAW.r0)*Math.max(0,Math.min(1,rev));
export const sawDps=rev=>SAW.dmg*sawRate(rev);
export const sawStage=rev=>rev<=0?0:rev<1/3?1:rev<2/3?2:rev<1?3:4;
export const ITEM_BY=Object.assign(Object.create(null),Object.fromEntries(ITEMS.map(i=>[i.id,i])));   // no prototype: a message naming '__proto__' finds nothing

/* ---------------- talents: pick one of two at levels 3, 6 and 9 ---------------- */
// levels 3 and 6: one pair per role (8 pairs). Level 9: one pair for everybody. 9 pairs, 18 talents.
export const TALENTS={
 TANK:[[{id:'skull',n:'Thick Skull',d:'+40 health. Thinking was never the plan.',mod:{hp:40}},
        {id:'aura',n:'Passive-Aggressive Aura',d:'Take 10% less damage. Nobody knows why.',mod:{arm:.10}}],
       [{id:'bond',n:'Trauma Bonding',d:'+30 health, take 6% less damage.',mod:{hp:30,arm:.06}},
        {id:'beer',n:'Hold My Beer',d:'+18% damage, +15 health.',mod:{dmg:.18,hp:15}}]],
 HEAL:[[{id:'bedside',n:'Bedside Manner',d:'Your healing is 25% stronger.',mod:{heal:.25}},
        {id:'samples',n:'Free Samples',d:'Abilities cost 25% less mana.',mod:{cost:.25}}],
       [{id:'opinion',n:'Second Opinion',d:'Your healing is 35% stronger.',mod:{heal:.35}},
        {id:'malprac',n:'Malpractice Insurance',d:'+50 health, +1.5 mana per second.',mod:{hp:50,regen:1.5}}]],
 SUP:[[{id:'hottake',n:'Hot Take',d:'+15% damage. Mostly wrong, always loud.',mod:{dmg:.15}},
       {id:'email',n:'This Could Have Been an Email',d:'Abilities recharge 15% faster.',mod:{cdr:.15}}],
      [{id:'synergy',n:'Synergy',d:'+30 mana, +3 mana per second. Leverage it.',mod:{mana:30,regen:3}},
       {id:'buyout',n:'Leveraged Buyout',d:'+20% gold, abilities recharge 10% faster.',mod:{gold:.20,cdr:.10}}]],
 DPS:[[{id:'main',n:'Main Character Energy',d:'+15% damage. The camera loves you.',mod:{dmg:.15}},
       {id:'cardio',n:'Cardio Day',d:'+12% move speed, abilities recharge 8% faster.',mod:{spd:.12,cdr:.08}}],
      [{id:'crunch',n:'Crunch Time',d:'Your super surge hits 25% harder (+55% total).',mod:{sup:.25}},
       {id:'hustle',n:'Hustle Culture',d:'+8% damage, +2 mana per second.',mod:{dmg:.08,regen:2}}]],
 ALL:[[{id:'promo',n:'Promoted to Regional Manager',d:'+10% damage, +30 health. No raise.',mod:{dmg:.10,hp:30}},
       {id:'chute',n:'Golden Parachute',d:'Buyback costs half and revives you at full health. +15% gold.',mod:{bb:.5,bbf:1,gold:.15}}]]};
// tier 0..2 -> the pair [a,b] a hero of this role chooses from
export const talentPair=(role,tier)=>tier>=2?TALENTS.ALL[0]:(TALENTS[role]||TALENTS.DPS)[tier];
export const talentList=()=>{const o=[];for(const r in TALENTS)TALENTS[r].forEach((p,t)=>p.forEach((x,c)=>o.push({role:r,tier:t,c,...x})));return o};

/* ---------------- sums and prices ---------------- */
// tal: three entries, -1 (not picked) or 0/1 (which of the pair)
export function sumMods(items,tal,role){const m={...Z};
 const add=x=>{if(!x)return;for(const k in x)m[k]+=x[k]};
 for(const id of items||[]){const it=ITEM_BY[id];if(it)add(it.mod)}
 for(let t=0;t<3;t++)if(tal&&tal[t]>=0){const p=talentPair(role,t);if(p&&p[tal[t]])add(p[tal[t]].mod)}
 m.cost=Math.min(1-RATE.costFloor,m.cost);m.bbf=m.bbf>0?1:0;m.bb=Math.min(.9,m.bb);return m}
// shop-stats-show-buys: what a hero's items and talents add, as [name, value] for the shop's stat line. Only what is owned (not zero).
// Health and mana are left out (the line shows their totals), as are the two buyback fields (the buyback line shows its price).
export const BONUS_STATS=[['dmg','DAMAGE','+','%'],['spd','SPEED','+','%'],['cdr','RECHARGE','+','%'],['heal','HEALING','+','%'],['arm','DAMAGE TAKEN','-','%'],
  ['ls','LIFE STEAL','','%'],['regen','MANA/S','+',''],['cost','MANA COST','-','%'],['gold','GOLD','+','%'],['sup','SURGE','+','%']];
export const bonusList=m=>BONUS_STATS.filter(([k])=>m[k]>0).map(([k,n,sign,unit])=>[n,sign+(unit?Math.round(m[k]*100)+unit:Math.round(m[k]*10)/10)]);
// shop-loadout-adds: what a list of items gives, as [name, value] for the Armory's line under the loadout slots: health and mana first (there
// is no hero yet to show totals on), then the same bonuses as between fights, then what an item lets you do with a button.
export function loadoutAdds(ids){const m=sumMods(ids,[-1,-1,-1],'DPS');
  const flat=[['hp','HP'],['mana','MANA']].filter(([k])=>m[k]).map(([k,n])=>[n,(m[k]>0?'+':'')+m[k]]);
  return [...flat,...bonusList(m),...ids.map(id=>ITEM_BY[id]).filter(i=>i.act||i.saw).map(i=>[i.act?'ACTIVE':'HOLD LIGHT',i.n])]}
export const manaCostOf=(cd,mod)=>Math.max(1,Math.round(cd*RATE.mcost*(1-(mod?mod.cost:0))));
export const buybackCostOf=(lv,mod)=>Math.round((RATE.buyback+RATE.buybackLv*lv)*(1-(mod?mod.bb:0)));
export const talentsPending=(lv,tal)=>TAL_LV.map((l,t)=>lv>=l&&(!tal||tal[t]<0)?t:-1).filter(t=>t>=0);
// what the CPU heroes buy, in this order, saving up for the first one they cannot afford yet
export const CPU_BUY={
 TANK:['kettle','helmet','vest','panic','gaunt','trophy','lanyard','latte'],
 HEAL:['hug','app','latte','thermos','panic','coupon','lanyard','vest'],
 SUP:['coupon','app','latte','lanyard','tele','thermos','kettle','gaunt'],
 DPS:['gaunt','sword','tele','vamp','sheet','chair','spinner','coupon','burp']};
