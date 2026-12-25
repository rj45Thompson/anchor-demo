// UC-SBF16: the screens of the MOBA layer - the between-boss shop and talent board, the level-up talent chip,
// the buttons for items that have one, and the buyback chip. Draws from the snapshot only; every action goes through
// sim.js (locally) or a message the room server forwards (online). main.js only calls createShop() and shop.sync(snap).
import {ROSTER,ITEMS,ITEM_BY,TAL_LV,SUPER_LV,MAX_ITEMS,RATE,XPT,LV_MAX,talentPair,talentsPending,shopAct} from './sim.js';
import {sfx} from './sfx.js';
import {sumMods,bonusList,loadoutAdds} from './moba.js';
import {ic} from './icons.js';
import {createShop3d} from './shop3d.js';   // UC-SBF20: the weapon shop and its keeper behind the panel

const CSS=`
.pf small{font:700 9px var(--disp);color:#fde68a;margin-left:4px;letter-spacing:.04em}
.pf .nm .g{color:#fde047;font-weight:700;margin-left:6px}
.pf .bar.mana{height:4px;margin-top:2px}.pf .bar.mana i{background:linear-gradient(90deg,#2563eb,#38bdf8)}
.pf .bar.xp{height:2px;margin-top:2px;border:0;background:#2a1a5c}.pf .bar.xp i{background:#fde047}
.sp[data-mc]::after{content:attr(data-mc);position:absolute;top:2px;right:6px;font:700 9px var(--disp);color:#7dd3fc;text-shadow:0 0 3px #000}
.sp.nomana{filter:grayscale(.85) brightness(.7);border-color:#2563eb88}.sp.nomana::after{color:#f87171}
#mbbar{position:fixed;left:50%;top:max(74px,calc(env(safe-area-inset-top) + 66px));transform:translateX(-50%);z-index:4;display:flex;flex-direction:column;gap:6px;align-items:center;pointer-events:none}
#mbbar>div{pointer-events:auto;display:flex;gap:6px;align-items:stretch;background:#140c2bee;border:2px solid #fde047;border-radius:12px;padding:6px 8px;box-shadow:0 0 18px #fde04755;font:700 11px var(--disp);color:#fff;letter-spacing:.04em}
#mbbar b.lbl{align-self:center;color:#fde047;font-size:11px;max-width:92px;line-height:1.15}
#mbbar button{font:700 11px var(--disp);border-radius:9px;border:2px solid #c4b5fd;background:#1b1140;color:#fff;padding:6px 9px;cursor:pointer;text-align:left;max-width:190px;min-height:44px}
#mbbar button small{display:block;font:500 9px var(--body);color:#c9c3ee;margin-top:1px;letter-spacing:0;line-height:1.2}
#mbbar button:hover{border-color:#fde047}#mbbar .bb{border-color:#f87171;box-shadow:0 0 18px #f8717155}#mbbar .bb button{border-color:#f87171;background:#3b1020}
#mbitems{position:fixed;left:50%;bottom:max(8px,env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;width:max-content;gap:6px;z-index:3;pointer-events:none}
#mbitems .ib{position:relative;width:var(--ib,46px);height:var(--ib,46px);border-radius:12px;border:2px solid #fde04788;background:#140c2bcc;display:grid;place-items:center;font-size:20px;overflow:hidden;pointer-events:auto;touch-action:none}
#mbitems .ib .cd{position:absolute;inset:0;background:conic-gradient(#000c var(--a,0deg),transparent 0)}
#mbitems .ib .t{position:absolute;inset:0;display:grid;place-items:center;font:700 14px var(--disp);color:#fff;text-shadow:0 0 4px #000}
#mbitems .ib .k{position:absolute;bottom:0;left:0;right:0;text-align:center;font:700 8px var(--body);color:#fffa}
#mbitems .ib.ready{border-color:#fde047;box-shadow:0 0 12px #fde047}#mbitems .ib.on{transform:scale(.92)}
#shop{z-index:7;background:linear-gradient(90deg,#05030f00 0,#05030f22 30%,#05030f99 100%);place-items:stretch}#shop .in{max-width:min(800px,58vw);margin-left:auto;width:100%;text-align:left;padding:10px 14px;align-self:center;max-height:100dvh;display:flex;flex-direction:column;box-sizing:border-box}   /* UC-SLIPS: fits the screen; shop-back-covers-items: the cards scroll, the leave button has its own row under them */
#shop .top,#shop .sub{flex:none}

#shop h2{margin:0;font:700 clamp(18px,2.6vw,26px) var(--disp)}#shop .sub{color:var(--mut);font-size:12px;margin:2px 0 8px}
#shop .top{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-bottom:8px}
#shop .gold{font:700 clamp(18px,2.4vw,24px) var(--disp);color:#fde047;text-shadow:0 0 12px #f59e0b88;margin-left:auto}
#shop .tabs{display:flex;gap:6px}#shop .tabs button{min-height:0;padding:6px 12px;font-size:12px}#shop .tabs button.sel{border-color:#fde047;box-shadow:inset 0 0 0 1px #fde047}
#shop .cols{display:grid;grid-template-columns:minmax(220px,270px) 1fr;gap:12px;flex:0 1 auto;min-height:0;overflow-y:auto;align-content:start}
@media (max-width:760px){#shop .cols{grid-template-columns:1fr}}
/* shop-cut: a list that goes on fades out at its edge, so a row never looks sliced */
#shop .cols.more{-webkit-mask-image:linear-gradient(#000 calc(100% - 44px),transparent);mask-image:linear-gradient(#000 calc(100% - 44px),transparent)}
#shop .pan{background:#120b2acc;border:1px solid #3b2c7a;border-radius:12px;padding:8px}
#shop .pan h3{margin:0 0 6px;font:700 12px var(--disp);letter-spacing:.12em;color:#c4b5fd}
#shop .stats{display:flex;gap:3px 10px;flex-wrap:wrap;font:700 11px var(--disp);color:#e9e4ff;margin-bottom:6px}#shop .stats span i{font-style:normal;color:#fde047}
/* shop-buyback-says-what: what the buyback price buys, under the stat line */
#shop .loadds{margin:7px 0 0}#shop .loadds .none{color:#b9b3de;font-weight:600}
#shop .bbline{font:600 11px/1.35 var(--disp);color:#cfc8ea;margin-bottom:6px}#shop .bbline i{font-style:normal;color:#fde047}
#shop .xpb{height:6px;border-radius:4px;background:#2a1a5c;overflow:hidden;margin:4px 0 8px}#shop .xpb i{display:block;height:100%;background:linear-gradient(90deg,#f59e0b,#fde047)}
#shop .tier{display:grid;grid-template-columns:34px minmax(0,1fr) minmax(0,1fr);gap:5px;margin-bottom:5px;align-items:stretch}
#shop .tier>b{font:700 10px var(--disp);color:#a9a3d6;align-self:center;text-align:center}
/* talent-locked-effect: in a narrow panel the two talents of a tier stack, so each effect reads as a sentence, not a word per line */
#shop .pan{container-type:inline-size}@container (max-width:340px){#shop .tier{grid-template-columns:34px minmax(0,1fr);margin-bottom:12px}#shop .tier>b{grid-row:span 2}}
#shop .tal,#shop .it,#shop .slot{font:700 11px var(--disp);text-align:left;color:#fff;background:#1b1140;border:2px solid #4b3a8a;border-radius:9px;padding:5px 6px;cursor:pointer;min-height:0;letter-spacing:0;line-height:1.2}
#shop .tal small,#shop .it small,#shop .slot small{display:block;font:500 9.5px var(--body);color:#b9b3de;margin-top:2px;line-height:1.25}
#shop .tal.pick{border-color:#fde047;box-shadow:0 0 14px #fde04788}#shop .tal.got{border-color:#86efac;background:#12301f}#shop .tal.lock,#shop .tal.off{cursor:default}
#shop .bag{display:grid;grid-template-columns:1fr 1fr;gap:5px}#shop .slot{min-height:46px}#shop .slot.empty{border-style:dashed;color:#7d76ad;cursor:default;display:grid;place-items:center}
#shop .slot em{float:right;font:700 9px var(--disp);color:#fca5a5;font-style:normal}
#shop .items{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
#shop .it{display:grid;grid-template-columns:26px 1fr;gap:1px 6px;align-items:start;padding:6px}
#shop .it .ic{grid-row:span 2;font-size:20px;line-height:1.1}#shop .it .pr{color:#fde047;font-weight:700}#shop .it .pr.no{color:#f87171}#shop .it .gap{display:block;color:#e9e4ff;font-weight:700;white-space:nowrap}
@container (max-width:300px){#shop .items{grid-template-columns:minmax(0,1fr)}}/* pt-armory-text: two columns in a narrow panel are too thin for a name or "need 30 more" */
#shop .it small{grid-column:1/-1}#shop .it.own{border-color:#86efac;background:#12301f;cursor:default}#shop .it.dim{cursor:default}
#shop .it:hover:not(.own):not(.dim){border-color:#fde047}#shop .it .tg{font:700 8px var(--disp);color:#0b0620;background:#fde047;border-radius:4px;padding:0 4px;margin-left:4px}
#shop .row2{display:flex;justify-content:flex-end;margin-top:8px;gap:8px;flex:none}
/* a narrow landscape screen keeps the scene on the left: the panel takes 64vw and stacks its two columns; a portrait phone gets the panel over the scene */
@media (max-width:900px) and (min-width:641px){#shop .in{max-width:64vw}#shop .cols{grid-template-columns:1fr}}
/* shop-cut: in one column the things for sale come first */
@media (max-height:470px){#shop .sub{display:none}#shop .top{margin-bottom:4px;gap:6px}#shop h2{font-size:16px}}
@media (max-width:640px){#shop{background:#05030f66}#shop .in{max-width:none;margin:0 auto}#shop .items{grid-template-columns:repeat(2,minmax(0,1fr))}}
/* STACK layout (tall or square window, aspect <= 5:4; shop3d.js frames the keeper in the band above): the panel is a scrolling card along the bottom */
@media (max-aspect-ratio:5/4){#shop{background:linear-gradient(180deg,#05030f00 0,#05030f00 30%,#05030f88 100%)}#shop .in{align-self:end;margin:0 auto 6px;width:min(96vw,680px);max-width:none;max-height:80dvh;box-sizing:border-box}#shop .cols{grid-template-columns:1fr}#shop .cols.lo>.pan:last-child{order:-1}}   /* tall screen: the goods come first, your loadout under them, and the shop picture is the thin band above */`;

export function createShop({app,slots,press,$,view}){
 const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
 const el=document.createElement('div');el.id='shop';el.className='card';el.hidden=true;document.body.appendChild(el);
 const bar=document.createElement('div');bar.id='mbbar';document.body.appendChild(bar);
 const ibar=document.createElement('div');ibar.id='mbitems';document.body.appendChild(ibar);
 // the button on the boss-select card
 const open=document.createElement('button');open.id='bShop';open.className='';open.textContent='SHOP & TALENTS';
 const row=document.querySelector('#bosssel .row');if(row)row.insertBefore(open,row.firstChild);
 const scene3d=view&&view.showcase?createShop3d({view}):null;
 let snap=null,tab=0,keyShop='',keyBar='',keyItems='',t10=0,isOpen=false,browsing=null;   // browsing: UC-HUB 2, the hub's Armory shows the list with no fight (the callback runs on close)

 const mine=()=>{const out=[];for(const p of app.local){const h=snap&&snap.h.find(x=>x.id===p.heroId);if(h)out.push({slot:p.slot,h})}return out};
 // every action: a local fight applies it directly, an online one asks the room server, which runs the same sim.js function
 function send(heroId,m){if(app.role==='guest'){if(app.link)app.link.input(m)}else if(app.S)shopAct(app.S,heroId,m)}
 const roleOf=h=>ROSTER[h.ch].role;
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

 /* ---- the shop ---- */
 // shop-need-more: "what am I saving for" - the cards at the two cheapest prices still out of reach say how far off they are
 const nextSteps=(have,held,price)=>new Set(held.length>=MAX_ITEMS?[]:[...new Set(ITEMS.filter(it=>!held.includes(it.id)).map(price).filter(p=>p>have))].sort((a,b)=>a-b).slice(0,2));
 const gap=(steps,price,have)=>steps.has(price)?`<span class="gap">need ${price-have} more</span>`:'';
 function renderShop(){const m=mine();if(!m.length){el.innerHTML='';return}
  tab=Math.min(tab,m.length-1);const h=m[tab].h,r=ROSTER[h.ch],gold=Math.floor(h.gold),role=roleOf(h);
  const lo=XPT[h.lv-1]||0,hi=h.lv>=LV_MAX?lo:XPT[h.lv],pct=h.lv>=LV_MAX?100:Math.round((h.xp-lo)/(hi-lo)*100);
  const pend=talentsPending(h.lv,h.tal);
  const tiers=[0,1,2].map(t=>{const pair=talentPair(role,t);const got=h.tal[t];const open=pend.includes(t);
   const btn=(c)=>{const x=pair[c];const cls=got===c?'got':got>=0?'off':open?'pick':'lock';
    return `<button class="tal ${cls}" data-tal="${t}:${c}" ${open?'':'disabled'}><span class="tn">${got===c?'✔ ':''}${esc(x.n)}</span><small>${esc(x.d)}</small></button>`};
   return `<div class="tier"><b>LV ${TAL_LV[t]}</b>${btn(0)}${btn(1)}</div>`}).join('');
  const bag=[0,1,2,3].map(i=>{const id=h.items[i],it=id&&ITEM_BY[id];
   return it?`<button class="slot" data-sell="${i}" title="Sell for ${Math.floor(it.cost*RATE.sell)} gold">${ic(it.ic)} ${esc(it.n)}<em>SELL ${Math.floor(it.cost*RATE.sell)}g</em><small>${esc(it.d)}</small></button>`:`<div class="slot empty">empty slot</div>`}).join('');
  const full=h.items.length>=MAX_ITEMS;
  const steps=nextSteps(gold,h.items,it=>it.cost);
  const grid=[...ITEMS].sort((a,b)=>a.cost-b.cost).map(it=>{const own=h.items.includes(it.id),poor=gold<it.cost,cls=own?'own':(poor||full)?'dim':'';
   return `<button class="it ${cls}" data-buy="${it.id}" ${own||poor||full?'disabled':''}><span class="ic">${ic(it.ic)}</span><span>${esc(it.n)}${it.act?'<span class="tg">ACTIVE</span>':''}</span><span class="pr ${poor?'no':''}">${own?'✔ owned':it.cost+' gold'+gap(steps,it.cost,gold)}</span><small>${esc(it.d)}</small></button>`}).join('');
  const minePan=`<div class="mine"><div class="pan"><h3>${ic(r.ic)} ${esc(r.n)} · LEVEL ${h.lv}${h.lv>=LV_MAX?' (MAX)':''}</h3>
      <div class="stats"><span>HP <i>${h.maxHp}</i></span><span>MANA <i>${h.mm}</i></span>${bonusList(sumMods(h.items,h.tal,role)).map(([n,v])=>`<span class="bonus">${n} <i>${v}</i></span>`).join('')}</div>
       <div class="bbline">Buyback <i>${h.bbc}g</i>: if you go down in a fight, pay it to get straight back up. Once per fight.</div>
      <div class="xpb"><i style="width:${pct}%"></i></div>
      ${h.lv>=SUPER_LV?'<div class="sub" style="margin:0 0 6px;color:#fde68a">Level 6+: your super sets off a 6 s surge (+30% damage).</div>':''}
      <h3>TALENTS · <span style="white-space:nowrap">pick one at 3, 6, 9</span></h3>${tiers}</div>
     <div class="pan" style="margin-top:8px"><h3>BACKPACK ${h.items.length}/${MAX_ITEMS}</h3><div class="bag">${bag}</div></div></div>`,itemsPan=`<div class="pan"><h3>ITEMS · ${MAX_ITEMS} per hero · they stay until the run ends</h3><div class="items">${grid}</div></div>`;
  el.innerHTML=`<div class="in">
   <div class="top"><div><h2>THE ARMORY</h2><div class="sub">Between bosses. All sales final, except the ones where you sell it back for 70%.</div></div>
    <div class="tabs">${m.length>1?m.map((x,i)=>`<button class="${i===tab?'sel':''}" data-tab="${i}">${ic(ROSTER[x.h.ch].ic)} ${esc(ROSTER[x.h.ch].n)}</button>`).join(''):''}</div>
    <div class="gold">${ic('🪙')} ${gold}</div></div>
   <div class="cols">
    ${oneCol()?itemsPan+minePan:minePan+itemsPan}</div>
   <div class="row2"><button class="go" data-close="1">DONE, GO FIGHT</button></div></div>`}
 // UC-HUB 2, UC-SBF32 5: the Armory station of the hub: the same scene and keeper, and a real shop. You buy a LOADOUT for your next boss fight with
 // wallet coins (lobbyShop: main.js over loadout.js and save.js); it is equipped when a solo or couch fight starts. Selling back refunds 70 %.
 let lobbyShop=null;
 function renderBrowse(){const L=lobbyShop,list=L.list(),coins=L.coins();
  const bag=[0,1,2,3].map(i=>{const id=list[i],it=id&&ITEM_BY[id];
   return it?`<button class="slot" data-lsell="${i}" title="Sell back for ${L.refund(id)} gold">${ic(it.ic)} ${esc(it.n)}<em>SELL ${L.refund(id)}g</em><small>${esc(it.d)}</small></button>`:`<div class="slot empty">empty slot</div>`}).join('');
  const steps=nextSteps(coins,list,it=>L.price(it.id));
  const grid=[...ITEMS].sort((a,b)=>a.cost-b.cost).map(it=>{const why=L.whyNot(it.id),own=list.includes(it.id),poor=coins<L.price(it.id);
   return `<button class="it ${own?'own':why?'dim':''}" data-lbuy="${it.id}" ${why?'disabled':''} title="${esc(why||'Buy for your next fight')}"><span class="ic">${ic(it.ic)}</span><span>${esc(it.n)}${it.act?'<span class="tg">ACTIVE</span>':''}</span><span class="pr ${poor&&!own?'no':''}">${own?'✔ in loadout':L.price(it.id)+' gold'+gap(steps,L.price(it.id),coins)}</span><small>${esc(it.d)}</small></button>`}).join('');
  el.innerHTML=`<div class="in"><div class="top"><div><h2>THE ARMORY</h2><div class="sub">A loadout for your next boss fight, paid in gold. It goes on your hero when a solo or couch fight starts. Sell back for 70%.</div></div>
    <div class="gold" id="loCoins">${ic('🪙')} ${coins}</div></div>
   <div class="cols lo"><div class="pan"><h3>YOUR LOADOUT ${list.length}/${MAX_ITEMS}</h3><div class="bag">${bag}</div><div class="stats loadds">${list.length?'<span>IT ADDS</span>'+loadoutAdds(list).map(([n,v])=>`<span class="bonus">${n} <i>${esc(v)}</i></span>`).join(''):'<span class="none">Nothing yet: buy an item and what it adds shows here.</span>'}</div></div>
    <div class="pan"><h3>ITEMS · ${MAX_ITEMS} per hero · in a run they stay until it ends</h3><div class="items">${grid}</div></div></div>
   <div class="row2"><button class="go" data-close="1">BACK</button></div></div>`}
 function browse(onClose,shopApi){if(!shopApi)throw new Error('shop.browse: the Armory needs the lobby shop');lobbyShop=shopApi;browsing=onClose||(()=>{});renderBrowse();setOpen(true)}
 function setOpen(v){isOpen=v;el.hidden=!v;if(v){keyShop='';tickShop()}document.body.classList.toggle('inshop',v);if(scene3d){if(v)scene3d.show().catch(e=>console.error('shop scene',e));else scene3d.hide()}if(!v&&browsing){const cb=browsing;browsing=null;cb()}}   // the hub's callback after the scene hands the frame back
 function tickShop(){if(!isOpen||browsing)return;const m=mine();const k=JSON.stringify([tab,m.map(x=>[x.h.id,x.h.ch,x.h.lv,Math.floor(x.h.gold),x.h.items,x.h.tal,x.h.maxHp,x.h.mm,Math.round(x.h.xp)])]);
  if(k!==keyShop){keyShop=k;const sy=el.scrollTop;renderShop();el.scrollTop=sy}}
 const oneCol=()=>matchMedia('(max-width:900px),(max-height:470px)').matches;
 const fade=()=>{const c=el.querySelector('.cols');if(c)c.classList.toggle('more',c.scrollHeight-c.clientHeight-c.scrollTop>6)};
 el.addEventListener('scroll',fade,true);new MutationObserver(()=>requestAnimationFrame(fade)).observe(el,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});addEventListener('resize',fade);
 open.onclick=()=>setOpen(true);
 el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const m=mine()[tab];
  if(b.dataset.close){setOpen(false);return}
  if((b.dataset.sell!=null||b.dataset.lsell!=null)&&!b.dataset.ask){   // br5-sell-asks: the whole slot is the button, and a sale loses 30 %
   const em=b.querySelector('em'),was=em.textContent;b.dataset.ask='1';em.textContent='TAP AGAIN TO '+was;setTimeout(()=>{delete b.dataset.ask;em.textContent=was},3500);return}
  if(browsing){const sy=el.scrollTop;   // UC-SBF32 5: the Armory in the lobby
   if(b.dataset.lbuy){lobbyShop.buy(b.dataset.lbuy);sfx.play('ui_purchase');if(scene3d)scene3d.react('buy')}
   else if(b.dataset.lsell!=null){lobbyShop.sell(+b.dataset.lsell);sfx.play('ui_sell');if(scene3d)scene3d.react('sell')}
   renderBrowse();el.scrollTop=sy;return}
  if(b.dataset.tab!=null){tab=+b.dataset.tab;keyShop='';tickShop();return}
  if(!m)return;
  if(b.dataset.buy){send(m.h.id,{t:'buy',id:b.dataset.buy});sfx.play('ui_buy');if(scene3d)scene3d.react('buy')}
  else if(b.dataset.sell!=null){send(m.h.id,{t:'sell',i:+b.dataset.sell});sfx.play('ui_sell');if(scene3d)scene3d.react('sell')}
  else if(b.dataset.tal){const [t,c]=b.dataset.tal.split(':').map(Number);send(m.h.id,{t:'talent',tier:t,c});sfx.play('ui_purchase')}
  if(app.role==='guest')setTimeout(()=>{keyShop=''},150)});   // an online answer arrives with the next snapshot

 /* ---- the chip: a talent waiting, or a buyback on offer ---- */
 bar.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const h=+b.dataset.h;
  if(b.dataset.tal){const [t,c]=b.dataset.tal.split(':').map(Number);send(h,{t:'talent',tier:t,c});sfx.play('ui_purchase')}
  else if(b.dataset.bb){send(h,{t:'buyback'});sfx.play('ui_buy')}});
 function renderBar(){const m=mine(),out=[];
  if(snap.ph==='play')for(const {h} of m)if(h.down&&!h.bbU){const ok=h.gold>=h.bbc;
   out.push(`<div class="bb"><b class="lbl">${ROSTER[h.ch].n} is down</b><button data-bb="1" data-h="${h.id}" ${ok?'':'disabled style="opacity:.5"'}>BUY BACK · ${h.bbc} gold<small>${ok?'Back on your feet at once. Once per fight.':'You have '+Math.floor(h.gold)+'. Poverty kills.'}</small></button></div>`)}
  if(snap.ph==='play')for(const {h} of m){const p=talentsPending(h.lv,h.tal);if(!p.length)continue;const t=p[0],pair=talentPair(roleOf(h),t);
   out.push(`<div><b class="lbl">LEVEL ${h.lv}<br>PICK A TALENT</b>${pair.map((x,c)=>`<button data-tal="${t}:${c}" data-h="${h.id}">${esc(x.n)}<small>${esc(x.d)}</small></button>`).join('')}</div>`)}
  return out.join('')}
 /* ---- buttons for items that have one ---- */
 const KEYS=[['K','L','I','O'],['4','5','6','7']];
 function renderItems(){const out=[];
  if(snap.ph==='play')for(const {slot,h} of mine())h.items.forEach((id,k)=>{const it=ITEM_BY[id];if(!it||!it.act)return;
   out.push(`<div class="ib" data-slot="${slot}" data-k="i${k}" title="${esc(it.n)}"><span>${ic(it.ic)}</span><div class="cd"></div><div class="t"></div><div class="k">${KEYS[slot]?KEYS[slot][k]:''}</div></div>`)});
  return out.join('')}
 ibar.addEventListener('pointerdown',e=>{const b=e.target.closest('.ib');if(!b)return;e.preventDefault();press(+b.dataset.slot,b.dataset.k,true);b.classList.add('on');try{b.setPointerCapture(e.pointerId)}catch(_){}});
 const up=e=>{const b=e.target.closest('.ib');if(!b)return;press(+b.dataset.slot,b.dataset.k,false);b.classList.remove('on')};
 ibar.addEventListener('pointerup',up);ibar.addEventListener('pointercancel',up);ibar.addEventListener('lostpointercapture',up);

 /* touch-items-over-special: on a touch screen the right controls are far wider than the stick, so the row is centred in the gap
    between the two blocks, not on the screen's middle; the slots shrink to fit it (36 px at least) and only then wrap */
 function placeItems(){const st=ibar.style;
  if(!ibar.childElementCount||document.body.classList.contains('desk')){st.left=st.maxWidth='';st.removeProperty('--ib');return}
  const W=innerWidth,top=ibar.getBoundingClientRect().top;let l=0,r=W;
  document.querySelectorAll('.ctl .sp,.ctl .btn,.ctl .stick').forEach(e=>{const b=e.getBoundingClientRect();if(!b.width||b.bottom<=top)return;
   if(b.left+b.width/2<W/2)l=Math.max(l,b.right);else r=Math.min(r,b.left)});
  const n=ibar.childElementCount,room=r-l-12;st.setProperty('--ib',Math.max(36,Math.min(46,Math.floor((room-(n-1)*6)/n)))+'px');st.left=(l+r)/2+'px';st.maxWidth=room+'px'}
 /* ---- called every frame by main.js with the newest snapshot ---- */
 function sync(s,dt){snap=s;if(isOpen&&s.ph!=='select')setOpen(false);open.hidden=s.ph!=='select';if(s.ph==='select'){const n=mine().reduce((a,x)=>a+talentsPending(x.h.lv,x.h.tal).length,0);const g=Math.floor(mine().reduce((a,x)=>a+x.h.gold,0));const label='SHOP & TALENTS · '+g+' GOLD'+(n?' · '+n+' TALENT'+(n>1?'S':'')+' WAITING':'');if(open.textContent!==label)open.textContent=label}
  t10-=dt||.016;if(t10>0&&!isOpen)return;t10=.1;
  if(isOpen){tickShop();return}
  const m=mine();
  const kb=JSON.stringify([s.ph,m.map(x=>[x.h.id,x.h.down,x.h.bbU,x.h.lv,x.h.tal,Math.floor(x.h.gold)>=x.h.bbc,Math.floor(x.h.gold)])]);
  if(kb!==keyBar){keyBar=kb;bar.innerHTML=renderBar()}
  const ki=JSON.stringify([s.ph,m.map(x=>[x.slot,x.h.items])]);if(ki!==keyItems){keyItems=ki;ibar.innerHTML=renderItems()}
  ibar.querySelectorAll('.ib').forEach(b=>{const x=m.find(q=>q.slot===+b.dataset.slot);if(!x)return;const k=+b.dataset.k[1],it=ITEM_BY[x.h.items[k]],c=x.h.icd[k]||0;
   b.style.setProperty('--a',(it?c/it.act.cd*360:0)+'deg');b.querySelector('.t').textContent=c>0?Math.ceil(c):'';b.classList.toggle('ready',c<=0&&!x.h.down)});placeItems()}
 const api={sync,browse,warm:()=>scene3d?scene3d.preload():Promise.resolve(),open:()=>setOpen(true),close:()=>setOpen(false),get isOpen(){return isOpen},get browsing(){return !!browsing}};
 window.__sbfShop=api;return api}
