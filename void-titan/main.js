// Stickman Boss Fight - menus, hero select, input, HUD, and the frame loop for every mode.
import {ROSTER,MAX_HEROES,BOSSES,newState,addHero,removeHero,toSelect,pickBoss,step,snapshot,cpuInput} from './sim.js';
import {createView} from './view.js';
import * as net from './net.js';
import {sfx} from './sfx.js';
import {createShop} from './shop.js';   // UC-SBF16: the shop, talents, item buttons and buyback

const $=s=>document.querySelector(s);
const coarse=matchMedia('(pointer:coarse)').matches;if(!coarse)document.body.classList.add('desk');
const view=createView($('#view'));
view.loaded.then(()=>$('#load').remove()).catch(e=>{$('#load').textContent='The boss model failed to load: '+e.message});

/* ---------------- app state ---------------- */
const app={role:'menu',S:null,snap:null,link:null,local:[],myIds:[],remoteIn:{},sendT:0,fxOut:[],paused:false,picks:[],mode:null,acc:0};
// app.local: [{slot, heroId, ch}] players on THIS device

/* ---------------- input: keyboard, touch, gamepad -> per slot {l,r,a held; pc press counts} ---------------- */
const slots=[{held:{},pc:{u:0,a:0,s0:0,s1:0,s2:0,i0:0,i1:0,i2:0,i3:0}},{held:{},pc:{u:0,a:0,s0:0,s1:0,s2:0,i0:0,i1:0,i2:0,i3:0}}];
const PRESS=['u','a','s0','s1','s2','i0','i1','i2','i3'];
function press(s,k,down){const S=slots[s];if(!S)return;if(down&&!S.held[k]&&PRESS.includes(k))S.pc[k]++;S.held[k]=down}
const KEYS0={KeyA:'l',KeyD:'r',KeyW:'u',Space:'u',KeyF:'a',KeyG:'s0',KeyH:'s1',KeyJ:'s2',KeyK:'i0',KeyL:'i1',KeyI:'i2',KeyO:'i3'};
const KEYS1={ArrowLeft:'l',ArrowRight:'r',ArrowUp:'u',Slash:'a',Period:'s0',Semicolon:'s1',Quote:'s2',Numpad0:'a',Numpad1:'s0',Numpad2:'s1',Numpad3:'s2',Numpad4:'i0',Numpad5:'i1',Numpad6:'i2',Numpad7:'i3'};
function keySlot(code){if(KEYS0[code])return[0,KEYS0[code]];if(KEYS1[code])return[app.local.length>1?1:0,KEYS1[code]];return null}
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;if(e.code==='KeyP'||e.code==='Escape'){togglePause();return}const m=keySlot(e.code);if(m){e.preventDefault();view.AC();press(m[0],m[1],true)}});
addEventListener('keyup',e=>{const m=keySlot(e.code);if(m)press(m[0],m[1],false)});
addEventListener('blur',()=>slots.forEach((s,i)=>{for(const k in s.held)press(i,k,false)}));
const padPrev=[{},{}];
function pollPads(){const g=navigator.getGamepads?navigator.getGamepads():[];for(let i=0;i<2;i++){const q=g[i];if(!q)continue;const s=app.local.length>1?i:0;const B=n=>!!(q.buttons[n]&&q.buttons[n].pressed);
 const now={l:q.axes[0]<-.4||B(14),r:q.axes[0]>.4||B(15),u:B(0),a:B(2),s0:B(3),s1:B(1),s2:B(5)||B(7)};
 for(const k in now)if(now[k]!==!!padPrev[i][k])press(s,k,now[k]);padPrev[i]=now}}
addEventListener('contextmenu',e=>e.preventDefault());
const shop=createShop({app,slots,press,$});

/* ---------------- touch controls, built for 1 or 2 players on this device ---------------- */
function buildControls(){const box=$('#controls');box.innerHTML='';const two=app.local.length>1;
 const spHtml=(r,s,key)=>`<div class="sp${s===2?' super':''}" data-k="s${s}" title="${r.ab[s].n}"><span>${r.ab[s].ic}</span><div class="cd"></div><div class="t"></div><div class="k">${key}</div></div>`;
 app.local.forEach((p,i)=>{const r=ROSTER[p.ch],keys=i?['.',';',"'"]:['G','H','J'];
  if(two){const el=document.createElement('div');el.className='ctl two '+(i?'R':'L');el.dataset.slot=i;el.style.setProperty('--c',r.col);
   el.innerHTML=[0,1,2].map(s=>spHtml(r,s,keys[s])).join('')+`<div class="stick"><i></i><b>JUMP ▲</b></div><div class="btn atk" data-k="a">HIT</div>`;box.appendChild(el)}
  else{const L=document.createElement('div');L.className='ctl one L';L.dataset.slot=0;L.innerHTML=`<div class="stick"><i></i><b>JUMP ▲</b></div>`;
   const R=document.createElement('div');R.className='ctl one R';R.dataset.slot=0;R.style.setProperty('--c',r.col);R.innerHTML=[0,1,2].map(s=>spHtml(r,s,keys[s])).join('')+`<div class="btn atk" data-k="a">HIT</div>`;box.append(L,R)}});
 box.querySelectorAll('.ctl').forEach(el=>{const s=+el.dataset.slot;
  el.querySelectorAll('.btn,.sp').forEach(b=>{const k=b.dataset.k;const on=e=>{e.preventDefault();view.AC();press(s,k,true);b.classList.add('on');try{b.setPointerCapture(e.pointerId)}catch(_){}};
   const off=()=>{press(s,k,false);b.classList.remove('on')};b.addEventListener('pointerdown',on);b.addEventListener('pointerup',off);b.addEventListener('pointercancel',off);b.addEventListener('lostpointercapture',off)});
  // round joystick: left/right walks, pushing up jumps (push up again in the air for the double jump)
  const mv=el.querySelector('.stick');if(!mv)return;const knob=mv.querySelector('i');let id=null;
  const set=e=>{const r=mv.getBoundingClientRect(),R=r.width/2;let dx=(e.clientX-r.left-R)/R,dy=(e.clientY-r.top-R)/R;const L=Math.hypot(dx,dy);if(L>1){dx/=L;dy/=L}
   knob.style.transform=`translate(${dx*R*.55}px,${dy*R*.55}px)`;press(s,'l',dx<-.3);press(s,'r',dx>.3);press(s,'u',dy<-.55);mv.classList.toggle('up',dy<-.55)};
  const off=()=>{id=null;press(s,'l',false);press(s,'r',false);press(s,'u',false);knob.style.transform='';mv.classList.remove('up')};
  mv.addEventListener('pointerdown',e=>{e.preventDefault();view.AC();id=e.pointerId;try{mv.setPointerCapture(id)}catch(_){}set(e)});mv.addEventListener('pointermove',e=>{if(e.pointerId===id)set(e)});
  mv.addEventListener('pointerup',off);mv.addEventListener('pointercancel',off);mv.addEventListener('lostpointercapture',off)});
 view.setSidePad(coarse?(two?6.6:6):5.2)}

/* ---------------- hero select ---------------- */
let selIdx=0,selCb=null;
// UC-SBF6 steps 1-2, 4-5: some heroes are locked on this device until it has seen the Mega Boss beaten
const UNLOCK_KEY='sbf_heroes_unlocked';
const unlocked=()=>{try{return localStorage.getItem(UNLOCK_KEY)==='1'}catch(e){return false}};
const usable=i=>!ROSTER[i].lock||unlocked();
function unlockAll(){if(unlocked())return false;try{localStorage.setItem(UNLOCK_KEY,'1')}catch(e){console.error('could not save the unlock',e);return false}buildGrid();sfx.play('ui_unlock');return true}
function buildGrid(){const g=$('#grid');g.innerHTML='';ROSTER.forEach((r,i)=>{const b=document.createElement('button');b.className='hc'+(usable(i)?'':' locked');b.style.setProperty('--c',r.col);
 b.innerHTML=`<img alt=""><span style="color:${r.col}">${r.n}</span><i>${usable(i)?r.role:'🔒 LOCKED'}</i>`;b.onclick=()=>showHero(i);b.ondblclick=()=>$('#bFight').click();g.appendChild(b);
 view.heroPortrait(i).then(u=>{b.querySelector('img').src=u}).catch(e=>console.error(e))})}
const ROLE_COL={TANK:'#e2e8f0',HEAL:'#86efac',SUP:'#7dd3fc',DPS:'#fb7185'};
function showHero(i){selIdx=i;const r=ROSTER[i];[...$('#grid').children].forEach((c,j)=>c.classList.toggle('sel',j===i));
 $('#dname').textContent=r.ic+' '+r.n;$('#dname').style.color=r.col;$('#drole').textContent={TANK:'TANK',HEAL:'HEALER',SUP:'SUPPORT',DPS:'DAMAGE'}[r.role];$('#drole').style.color=$('#drole').style.borderColor=ROLE_COL[r.role];
 $('#dtip').textContent=usable(i)?'Team play: '+r.tip:'🔒 Beat the Mega Boss, the Void Colossus, to unlock '+r.n+'.';$('#dtip').classList.toggle('lockmsg',!usable(i));$('#bFight').disabled=!usable(i);$('#detail').innerHTML=r.ab.map((a,s)=>`<div><strong>${a.ic} ${a.n} <span style="font-weight:500;color:#a9a3d6">· ${a.cd}s</span></strong>${a.d}</div>`).join('')}
function pickHero(title,cb,start){selCb=cb;$('#selTitle').textContent=title;show('#select');const open=ROSTER.map((_,i)=>i).filter(usable);showHero(start!=null&&usable(start)?start:open[Math.floor(Math.random()*open.length)])}
$('#bFight').onclick=()=>{if(!usable(selIdx)){$('#dtip').animate([{transform:'translateX(-6px)'},{transform:'translateX(6px)'},{transform:'none'}],{duration:240});return}const cb=selCb;selCb=null;cb&&cb(selIdx)};
$('#bBack').onclick=()=>{selCb=null;if(app.role==='menu')show('#title');else show(app.S&&app.S.phase==='end'||app.snap&&app.snap.ph==='end'?'#end':null)};
buildGrid();

/* ---------------- screens ---------------- */
function show(id){for(const c of ['#title','#select','#end','#bosssel'])$(c).hidden=c!==id;$('#hud').hidden=app.role==='menu'||!!id&&id!=='#end';$('#controls').hidden=!!id}
const status=t=>$('#status').textContent=t||'';
function goFull(){const el=document.documentElement;try{const r=el.requestFullscreen?el.requestFullscreen({navigationUI:'hide'}):null;if(r&&r.then)r.then(()=>screen.orientation&&screen.orientation.lock&&screen.orientation.lock('landscape').catch(()=>{})).catch(()=>{})}catch(e){}}
function toMenu(msg){if(app.link)try{app.link.close()}catch(_){}Object.assign(app,{role:'menu',S:null,snap:null,link:null,local:[],myIds:[],remoteIn:{},paused:false,screen:undefined});
 $('#room').hidden=true;$('#pause').hidden=true;$('#controls').innerHTML='';show('#title');status(msg);history.replaceState(null,'',location.pathname)}

/* ---------------- local + host fights ---------------- */
function startLocal(picks,cpus){app.S=newState();app.local=[];app.myIds=[];
 picks.forEach((ch,i)=>{const h=addHero(app.S,{owner:'local'+i,ch});app.local.push({slot:i,heroId:h.id,ch});app.myIds.push(h.id)});
 const taken=new Set(picks);for(let i=0;i<cpus;i++){let ch;do ch=Math.floor(Math.random()*ROSTER.length);while(taken.has(ch)||!usable(ch));taken.add(ch);addHero(app.S,{owner:'cpu',ch,cpu:true,name:'CPU '+ROSTER[ch].n})}
 app.screen=undefined;buildControls();show(null);goFull()}
/* ---------------- online: the room server runs the fight, this page sends presses and draws ---------------- */
const guestHandlers={
 onSnap(m){app.snap=m.s;for(const ev of m.fx||[])view.play(ev)},
 onBye(why){toMenu(why)},
 onWelcome(m){app.pendingId=m.id;app.myIds=[m.id];if(app.local[0])app.local[0].heroId=m.id}};
async function startGuest(roomId,ch,create=false){status((create?'Opening room ':'Joining room ')+roomId+'…');
 try{const link=await net.join(roomId,{ch,create},guestHandlers);becomeGuest(link,ch);return true}
 catch(e){status(e.message==='full'?'Room '+roomId+' is full (5/5). Try Quick Play.':e.message==='no-room'?'No fight with code '+roomId+'.':'Could not join: '+e.message);return false}}
function becomeGuest(link,ch){app.link=link;app.role='guest';app.screen=undefined;app.local=[{slot:0,heroId:app.pendingId,ch}];app.myIds=[app.pendingId];
 $('#room').hidden=false;$('#roomCode').textContent=link.room.startsWith('PUB')?'PUBLIC FIGHT':'ROOM '+link.room;$('#invite').hidden=link.room.startsWith('PUB');if(!link.room.startsWith('PUB'))history.replaceState(null,'',location.pathname+'?room='+link.room);buildControls();show(null);goFull();status('')}

/* ---------------- menu buttons ---------------- */
$('#bSolo').onclick=()=>pickHero('PICK YOUR HERO',ch=>{app.role='local';app.mode='solo';startLocal([ch],2)});
$('#bCouch').onclick=()=>pickHero('PLAYER 1: PICK',c1=>pickHero('PLAYER 2: PICK',c2=>{app.role='local';app.mode='couch';startLocal([c1,c2],0)},ROSTER.findIndex((_,i)=>i!==c1&&usable(i))));
$('#bCreate').onclick=()=>pickHero('PICK YOUR HERO',async ch=>{show('#title');app.mode='room';await startGuest(net.code4(),ch,true)});
$('#bJoin').onclick=()=>{const c=$('#code').value.trim().toUpperCase();if(c.length!==4){status('Type the 4-letter room code');return}pickHero('PICK YOUR HERO',async ch=>{show('#title');app.mode='room';await startGuest(c,ch)})};
$('#bQuick').onclick=()=>pickHero('PICK YOUR HERO',async ch=>{show('#title');app.mode='quick';
 try{becomeGuest(await net.quickPlay({ch},guestHandlers,status),ch)}catch(e){status(e.message)}});
$('#invite').onclick=async()=>{const url=location.origin+location.pathname+'?room='+app.link.room;try{await navigator.clipboard.writeText(url);view.warn('INVITE LINK COPIED',url)}catch(_){view.warn('ROOM '+app.link.room,url)}};
$('#bAgain').onclick=()=>{if(app.role==='guest')app.link.again();else toSelect(app.S)};
$('#bChange').onclick=()=>pickHero('CHANGE HERO',ch=>{const me=app.local[0];me.ch=ch;
 if(app.role==='guest')app.link.pick(ch);else{const h=app.S.heroes.find(x=>x.id===me.heroId);if(h){h.ch=ch;h.name=ROSTER[ch].n;h.cd=[0,0,0]}}
 buildControls();app.screen=null;show(null)},app.local[0]&&app.local[0].ch);
$('#bLeave').onclick=()=>toMenu('');
function togglePause(){if(app.role!=='local'||!app.S||app.S.phase!=='play')return;app.paused=!app.paused;$('#pause').textContent=app.paused?'Resume':'Pause';view.warn(app.paused?'PAUSED':'','')}
$('#pause').onclick=togglePause;
function showEnd(s){const b=s.b,def=BOSSES.find(x=>x.id===b.id)||BOSSES[5],n=s.done.filter(id=>id!=='colossus').length;
 $('#endT').textContent=s.complete?'YOU WIN!':s.win?'VICTORY':'DEFEATED';
 $('#endS').textContent=s.complete?`The Mega Boss ${def.n} is down. The whole run is complete in this room.`
  :s.win?`${def.n} defeated in ${Math.floor(s.el/60)} min ${Math.floor(s.el%60)} s. ${n} of 5 bosses beaten${n>=5?': the MEGA BOSS is open!':'.'}`
  :`Everyone is down. ${def.n} had ${Math.ceil(b.hp/b.max*100)}% left. Progress kept: ${n} of 5 beaten.`;
 if(s.complete&&unlockAll()){const names=ROSTER.filter(r=>r.lock).map(r=>r.ic+' '+r.n).join('  ');$('#endS').innerHTML+=`<br><b class="unlock">NEW HEROES UNLOCKED: ${names}</b>`;view.warn('NEW HEROES UNLOCKED',names)}
 $('#bAgain').textContent=s.complete?'NEW RUN':'CHOOSE NEXT BOSS';show('#end')}
/* boss select: pick any boss still standing; the mega boss opens after the other five */
function buildBossGrid(s){const done=s.done||[];const g=$('#bgrid');g.innerHTML='';const n=done.filter(id=>id!=='colossus').length;
 $('#bsSub').textContent=n>=5?'All five are down. The Mega Boss is waiting.':`${n} of 5 beaten. Beat all five to unlock the Mega Boss.`+(app.role==='guest'?' Anyone in the room can pick.':'');
 for(const d of BOSSES){const beaten=done.includes(d.id),locked=d.mega&&n<5;const b=document.createElement('button');b.className='bc'+(beaten?' done':'')+(locked?' lock':'')+(d.mega?' mega':'');b.style.setProperty('--c',d.laser);
  b.innerHTML=`<img src="bosses/${d.id}.webp" alt=""><span style="color:${d.laser}">${d.mega?'MEGA · ':''}${d.n}</span><span class="st">${'★'.repeat(d.stars)}</span><span class="tp">${d.tip}</span>`;
  b.disabled=beaten||locked;b.onclick=()=>{view.loadBoss(d.id);if(app.role==='guest')app.link.boss(d.id);else pickBoss(app.S,d.id)};g.appendChild(b);view.loadBoss(d.id)}
 app.gridKey=JSON.stringify(done)}
$('#bsHero').onclick=()=>pickHero('CHANGE HERO',ch=>{const me=app.local[0];me.ch=ch;if(app.role==='guest')app.link.pick(ch);else{const h=app.S.heroes.find(x=>x.id===me.heroId);if(h){h.ch=ch;h.name=ROSTER[ch].n;h.cd=[0,0,0]}}buildControls();app.screen=null;show(null)},app.local[0]&&app.local[0].ch);
$('#bsLeave').onclick=()=>toMenu('');
// which card shows follows the fight's phase, for every role
function syncScreens(s){if(!$('#select').hidden)return;const want=s.ph==='select'?'#bosssel':s.ph==='end'?'#end':null;
 if(want===app.screen&&!(want==='#bosssel'&&app.gridKey!==JSON.stringify(s.done||[])))return;app.screen=want;
 if(want==='#bosssel'){buildBossGrid(s);show('#bosssel')}else if(want==='#end')showEnd(s);else show(null)}
// invite links: ?room=CODE opens straight into the hero picker for that room
const qRoom=new URLSearchParams(location.search).get('room');
if(qRoom){$('#code').value=qRoom.toUpperCase();status('Invited to room '+qRoom.toUpperCase()+': pick a hero');pickHero('PICK YOUR HERO',async ch=>{show('#title');app.mode='room';await startGuest(qRoom.toUpperCase(),ch)})}

/* ---------------- HUD ---------------- */
const EFF={shock:'⚡ SHOCK',chill:'❄️ CHILL',freeze:'🧊 FROZEN',burn:'🔥 BURN',weaken:'💀 WEAK',root:'🌿 ROOT',tstop:'⏱️ TIME STOP',mark:'🎯 MARK',corrode:'🧪 CORRODE'};
let bossLag=1,hudT=0;
function hud(s,dt){shop.sync(s,dt);const b=s.b;if(b.id!==app.hudBoss){app.hudBoss=b.id;const d=BOSSES.find(x=>x.id===b.id);if(d)$('#bossname').textContent=(d.mega?'MEGA · ':'')+d.n}bossLag+=((b.hp/b.max)-bossLag)*Math.min(1,dt*3);$('#bossHp').style.transform=`scaleX(${b.hp/b.max})`;$('#bossLag').style.transform=`scaleX(${bossLag})`;
 hudT-=dt;if(hudT>0)return;hudT=.1;
 const fx=[];for(const k in b.fz||{})if(b.fz[k]>0&&EFF[k])fx.push(`<span>${EFF[k]}</span>`);if(b.marks>0)fx.push(`<span>${EFF.mark} ×${b.marks}</span>`);if(b.corrode>0)fx.push(`<span>${EFF.corrode} ×${b.corrode}</span>`);
 $('#effects').innerHTML=fx.join('');
 $('#party').innerHTML=s.h.map(h=>{const r=ROSTER[h.ch],me=app.myIds.includes(h.id);return `<div class="pf${me?' me':''}${h.down?' down':''}"><div class="nm"><span style="color:${r.col}">${r.ic} ${h.cpu?'CPU ':''}${r.n}<small>L${h.lv}</small>${me?`<span class="g">${Math.floor(h.gold)}g</span>`:''}</span><span>${h.down?'DOWN':Math.ceil(h.hp)}</span></div><div class="bar"><i style="transform:scaleX(${h.hp/h.maxHp});background:${r.col}"></i></div><div class="bar mana"><i style="transform:scaleX(${h.mana/h.mm})"></i></div></div>`}).join('');
 if(app.role!=='local'&&app.link){const n=s.h.length;$('#roomCode').textContent=($('#roomCode').textContent.split(' · ')[0])+' · '+n+'/'+MAX_HEROES}
 // ability icons for this device's players
 document.querySelectorAll('#controls .ctl').forEach(el=>{const slot=+el.dataset.slot,p=app.local[slot];if(!p)return;const h=s.h.find(x=>x.id===p.heroId);if(!h)return;
  el.querySelectorAll('.sp').forEach(sp=>{const k=+sp.dataset.k[1],c=h.cd[k],max=ROSTER[h.ch].ab[k].cd;sp.style.setProperty('--a',(c/max*360)+'deg');sp.querySelector('.t').textContent=c>0?Math.ceil(c):'';sp.classList.toggle('ready',c<=0&&!h.down);const mc=h.mc[k];sp.dataset.mc=mc;sp.classList.toggle('nomana',h.mana<mc)})})}

/* ---------------- the fight ticks on a worker timer, the screen redraws on animation frames ----------------
   A background tab gets no animation frames, so a host who switches apps would freeze the fight for everyone.
   Worker timers keep running in a background tab, so the fight and the network keep going. */
const DT=1/60;let lastSim=performance.now(),last=performance.now();app.fxLocal=[];
function simTick(){const now=performance.now(),dt=Math.min(.25,(now-lastSim)/1000);lastSim=now;pollPads();
 if(app.role==='guest'){const me=slots[0];app.sendT-=dt;const msg={t:'in',s:{l:!!me.held.l,r:!!me.held.r,a:!!me.held.a},c:{...me.pc}};const key=JSON.stringify(msg);
  if(key!==app.lastSent||app.sendT<=0){app.link.input(msg);app.lastSent=key;app.sendT=.1}return}
 if(app.role!=='local')return;const S=app.S;
 if(!app.paused){app.acc+=dt;let n=0;while(app.acc>=DT&&n<15){app.acc-=DT;n++;
  const inputs={};app.local.forEach(p=>{const sl=slots[p.slot];inputs[p.heroId]={l:sl.held.l,r:sl.held.r,a:sl.held.a,pc:{...sl.pc}}});
  for(const id in app.remoteIn)inputs[id]=app.remoteIn[id];
  for(const h of S.heroes)if(h.cpu)inputs[h.id]=cpuInput(S,h,DT);
  step(S,DT,inputs)}
  if(app.acc>DT*15)app.acc=0}
 if(S.fx.length){app.fxLocal.push(...S.fx);if(app.fxLocal.length>300)app.fxLocal.splice(0,app.fxLocal.length-300);S.fx.length=0}
 }
const ticker=new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),16)'],{type:'text/javascript'})));ticker.onmessage=simTick;
function frame(now){requestAnimationFrame(frame);const dt=Math.min(.1,(now-last)/1000);last=now;simTick();
 if(app.role==='menu'){view.titleSpin(dt);return}
 if(app.role==='guest'){if(app.snap){view.render(app.snap,dt,{myIds:app.myIds,client:true});hud(app.snap,dt);syncScreens(app.snap)}else view.titleSpin(dt);return}
 const snap=snapshot(app.S);for(const ev of app.fxLocal)view.play(ev);app.fxLocal.length=0;
 view.render(snap,dt,{myIds:app.myIds});hud(snap,dt);syncScreens(snap);$('#pause').hidden=app.role!=='local'}
requestAnimationFrame(frame);
// UC-SBF11 menu sounds: a confirm on the buttons that start or pick something, a click on the rest (not the fight controls or pause)
document.addEventListener('click',e=>{const b=e.target.closest('#title button,#select button,#bosssel button,#end button,#invite');if(!b||b.disabled)return;
 sfx.play(/^(bFight|bSolo|bCouch|bCreate|bJoin|bQuick|bAgain)$/.test(b.id)||b.closest('#bgrid')?'ui_confirm':'ui_click')});
addEventListener('beforeunload',()=>{if(app.link)try{app.link.close()}catch(_){}});

/* test hook: lets a script drive and read the fight (no effect on play) */
window.__sbf={app,view,slots,press,ROSTER,net,startLocal,stepN(n){for(let i=0;i<n;i++){const S=app.S,inputs={};app.local.forEach(p=>{const sl=slots[p.slot];inputs[p.heroId]={l:sl.held.l,r:sl.held.r,a:sl.held.a,pc:{...sl.pc}}});for(const id in app.remoteIn)inputs[id]=app.remoteIn[id];for(const h of S.heroes)if(h.cpu)inputs[h.id]=cpuInput(S,h,DT);step(S,DT,inputs);S.fx.length=0}}};
