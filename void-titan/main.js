// Stickman Boss Fight - menus, hero select, input, HUD, and the frame loop for every mode.
import {putReward} from './reward.js';
import {ROSTER,MAX_ITEMS,MAX_HEROES,BOSSES,newState,addHero,removeHero,toSelect,pickBoss,step,snapshot,cpuInput,setHeroCh,TEAM_FULL,TEAM_SURGE_S,buyItem,talentsPending} from './sim.js';
import {openingHero,cpuHero} from './heroes.js';
import {createView} from './view.js';
import * as net from './net.js';
import {sfx} from './sfx.js';
import {ic} from './icons.js';
import {createShop} from './shop.js';   // UC-SBF16: the shop, talents, item buttons and buyback
import {createSelect3d} from './select3d.js';
import {createGoreUI} from './goreui.js';   // UC-SBF23: the GORE meter on the fight HUD and the windshield wiper
import {createMenus} from './menus.js';   // UC-SBF19: pause menu, settings, after-fight screens, menu navigation
import {applyMod,validateMod,compileMod} from './mods.js';   // BossRipperPro mods: the format, its check, applyMod
import {createBackGuard} from './backkey.js';
import {createModsUI} from './mods_ui.js';   // BUILD WITH US: suggest a change, fork the game, saved and shared mods
import {recordKill,betsOn} from './records.js';
import {settleChallenges,boardRows} from './challenges.js';   // the challenge board: gold for fights won your own way, nothing staked
import {addXp,fightXp,titleFor,xpToNext,ringFor,LEVEL_CAP,profileRows} from './progress.js';   // player-levels
import {save,wallet,fastestStore,nextOf} from './save.js';   // one versioned save for everything kept on this device (save.js)
import {createWallet} from './wallet.js';   // the pit's wallet adapter over save.js's wallet
import {createHall} from './hallui.js';   // pit-hall: coin games and the trainer in the lobby hub
import {createBets} from './betsui.js';   // pit-bets: the bet on your next fight (placed at the Pit, UC-SBF32 1), the crowd during it, the settlement after
import {createVersusUI} from './versus.ui.js';   // TEAM VERSUS: setup card, match HUD, results (rules: versus.js)
import {startVersus,vsAward} from './versus.js';
import {createLearn} from './learn.js';   // tutorial, shield hint, move list, training room
import {padActions} from './pad.js';   // pad-items-surge: gamepad buttons to actions
import {createLobby} from './lobby.js';   // the town: walk Boss Ripper's night street, meet the party, find a match
import {createHub,hubHero,arcadeUrl} from './hub.js';   // Boss Ripper's town: its shop doors and gate; the arcade (../arcade/) is the parent page
import {createAmbience,ambienceFor} from './ambience.js';
import {byId as STATION_BY_ID,BET_BOOTH} from './hubstations.js';
const BETS_ON=betsOn(location.search);if(BETS_ON)Object.assign(STATION_BY_ID.pit,BET_BOOTH,{open:'direct'});   // ?bets=1: the board is the bet booth again
import * as loadout from './loadout.js';   // UC-SBF32 5: the Armory's loadout for the next fight, bought with coins
import {registerBackdrop} from './backdrops.js';   // UC-SBF32 4/6: the dioramas behind the bets card, the coin games and the trainer
import {mountBets} from './bets3d.js';import {mountHall} from './hall3d.js';import {mountTrainer} from './trainer3d.js';

const $=s=>document.querySelector(s);
const coarse=matchMedia('(pointer:coarse)').matches;if(!coarse)document.body.classList.add('desk');
const view=createView($('#view'));
view.loaded.then(()=>$('#load').remove()).catch(e=>{const l=$('#load'),b=document.createElement('button');console.error('boss model',e);l.textContent='The boss could not load. Check your connection. ';b.type='button';b.textContent='Try again';b.style.cssText='min-height:40px;padding:0 16px;margin-left:8px;font:inherit;color:#fff;background:#3a160a;border:1px solid #f0b429;border-radius:8px;cursor:pointer';b.onclick=()=>location.reload();l.append(b);l.style.zIndex=99});

/* ---------------- app state ---------------- */
const app={joinTok:0,role:'menu',S:null,snap:null,link:null,local:[],myIds:[],remoteIn:{},sendT:0,fxOut:[],paused:false,picks:[],mode:null,acc:0,mod:null,modC:null};
// app.mod: the mod this fight runs, {mod,id} (checked), or null; app.modC: it compiled (mods.js compileMod), for names and buttons on this screen
// app.local: [{slot, heroId, ch}] players on THIS device

/* ---------------- input: keyboard, touch, gamepad -> per slot {l,r,a held; pc press counts} ---------------- */
const slots=[{held:{},pc:{u:0,d:0,a:0,m:0,hv:0,s0:0,s1:0,s2:0,i0:0,i1:0,i2:0,i3:0,ts:0}},{held:{},pc:{u:0,d:0,a:0,m:0,hv:0,s0:0,s1:0,s2:0,i0:0,i1:0,i2:0,i3:0,ts:0}}];
const PRESS=['u','d','a','m','hv','s0','s1','s2','i0','i1','i2','i3','ts'];
function press(s,k,down){const S=slots[s];if(!S)return;if(down&&!S.held[k]){S.n=(S.n||0)+1;if(PRESS.includes(k))S.pc[k]++}S.held[k]=down}
const KEYS0={KeyA:'l',KeyD:'r',KeyW:'u',KeyS:'d',Space:'u',KeyF:'a',KeyR:'m',KeyE:'hv',KeyG:'s0',KeyH:'s1',KeyJ:'s2',KeyK:'i0',KeyL:'i1',KeyI:'i2',KeyO:'i3',KeyT:'ts'};
const KEYS1={ArrowLeft:'l',ArrowRight:'r',ArrowUp:'u',ArrowDown:'d',Slash:'a',Period:'s0',Semicolon:'s1',Quote:'s2',Numpad0:'a',Numpad8:'m',Numpad9:'hv',BracketLeft:'m',BracketRight:'hv',Numpad1:'s0',Numpad2:'s1',Numpad3:'s2',Numpad4:'i0',Numpad5:'i1',Numpad6:'i2',Numpad7:'i3',NumpadDecimal:'ts'};
function keySlot(code){if(KEYS0[code])return[0,KEYS0[code]];if(KEYS1[code])return[app.local.length>1?1:0,KEYS1[code]];return null}
const typingIn=t=>!!t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT'||t.isContentEditable);   // review 58: the suggestion box is a TEXTAREA, letters (and P) must reach it
addEventListener('keydown',e=>{if(typingIn(e.target))return;if(app.role==='lobby'&&lobby.key(e,true))return;if(e.code==='KeyP'||e.code==='Escape'){if(!e.repeat)menus.togglePause();return}if(menus.open)return;const m=keySlot(e.code);if(m){e.preventDefault();view.AC();press(m[0],m[1],true)}});
addEventListener('keyup',e=>{if(app.role==='lobby'&&lobby.key(e,false))return;const m=keySlot(e.code);if(m)press(m[0],m[1],false)});
addEventListener('blur',()=>slots.forEach((s,i)=>{for(const k in s.held)press(i,k,false)}));
addEventListener('pagehide',()=>slots.forEach((s,i)=>{for(const k in s.held)press(i,k,false)}));   // iOS fires pagehide, not blur, when the app is swiped away: nothing stays held
const padPrev=[{},{}],padMem=[{},{}],wpPrev=[false,false];
function pollPads(){if(menus.open)return;const g=navigator.getGamepads?navigator.getGamepads():[];for(let i=0;i<2;i++){const q=g[i];if(!q)continue;const s=app.local.length>1?i:0;const B=n=>!!(q.buttons[n]&&q.buttons[n].pressed);
 const now=padActions(B,q.axes,padMem[i]);if(B(8)&&!wpPrev[i])gore.wipe();wpPrev[i]=B(8);   // bindings in pad.js (pad-items-surge). Back / Select: the windshield wiper (full gore only)
 for(const k in now)if(now[k]!==!!padPrev[i][k])press(s,k,now[k]);padPrev[i]=now}}
$('#teamGo').addEventListener('click',()=>{press(0,'ts',true);press(0,'ts',false)});   // team meter: tap the button (the T key does the same)
addEventListener('contextmenu',e=>e.preventDefault());
const shop=createShop({app,slots,press,$,view});
const learn=createLearn({app,slots,view,$,coarse});

/* ---------------- touch controls, built for 1 or 2 players on this device ---------------- */
function buildControls(){const box=$('#controls');box.innerHTML='';const two=app.local.length>1;
 const spHtml=(r,s,key)=>{const a=kitAb(r,s);return `<div class="sp${s===2?' super':''}" data-k="s${s}" title="${esc(a.n)}"><span>${ic(a.ic)}</span><div class="cd"></div><div class="t"></div><div class="k">${key}</div><em class="nm">${esc(a.n)}</em></div>`};
 app.local.forEach((p,i)=>{const r=ROSTER[p.ch],keys=i?['.',';',"'"]:['G','H','J'];
  if(two){const el=document.createElement('div');el.className='ctl two '+(i?'R':'L');el.dataset.slot=i;el.style.setProperty('--c',r.col);
   el.innerHTML=`<div class="pbadge">P${i+1}</div>`+[0,1,2].map(s=>spHtml(r,s,keys[s])).join('')+`<div class="stick"><i></i><b>JUMP ▲</b></div><div class="btn atk" data-k="a">LIGHT</div><div class="btn atk med" data-k="m">MED</div><div class="btn atk hvy" data-k="hv">HEAVY</div>`;box.appendChild(el)}
  else{const L=document.createElement('div');L.className='ctl one L';L.dataset.slot=0;L.innerHTML=`<div class="stick"><i></i><b>JUMP ▲</b></div>`;
   const R=document.createElement('div');R.className='ctl one R';R.dataset.slot=0;R.style.setProperty('--c',r.col);R.innerHTML=[0,1,2].map(s=>spHtml(r,s,keys[s])).join('')+`<div class="wts"><div class="btn atk hvy" data-k="hv">HVY</div><div class="btn atk med" data-k="m">MED</div></div><div class="btn atk" data-k="a">LIGHT</div><button class="tsb" id="surgeBtn" data-k="ts" title="Team Surge" hidden><span>TEAM</span><span>SURGE</span><i class="k">T</i></button>`;/* team-surge-ready-silent: the ready button sits over the super */box.append(L,R)}});
 box.querySelectorAll('.ctl').forEach(el=>{const s=+el.dataset.slot;
  el.querySelectorAll('.btn,.sp,.tsb').forEach(b=>{const k=b.dataset.k;const on=e=>{e.preventDefault();view.AC();press(s,k,true);b.classList.add('on');try{b.setPointerCapture(e.pointerId)}catch(_){}};
   const off=()=>{press(s,k,false);b.classList.remove('on')};b.addEventListener('pointerdown',on);b.addEventListener('pointerup',off);b.addEventListener('pointercancel',off);b.addEventListener('lostpointercapture',off)});
  // round joystick: left/right walks, pushing up jumps (push up again in the air for the double jump)
  const mv=el.querySelector('.stick');if(!mv)return;const knob=mv.querySelector('i');let id=null;
  const set=e=>{const r=mv.getBoundingClientRect(),R=r.width/2;let dx=(e.clientX-r.left-R)/R,dy=(e.clientY-r.top-R)/R;const L=Math.hypot(dx,dy);if(L>1){dx/=L;dy/=L}
   knob.style.transform=`translate(${dx*R*.55}px,${dy*R*.55}px)`;press(s,'l',dx<-.2);press(s,'r',dx>.2);press(s,'u',dy<-.45);press(s,'d',dy>.6);mv.classList.add('held');mv.classList.toggle('up',dy<-.45)};   // UC-LOBBY2: a smaller dead zone (.3 -> .2) and an easier push-up for the jump (.55 -> .45)   // pulling down drops through a platform
  const off=()=>{id=null;press(s,'l',false);press(s,'r',false);press(s,'u',false);press(s,'d',false);knob.style.transform='';mv.classList.remove('up','held')};
  mv.addEventListener('pointerdown',e=>{e.preventDefault();view.AC();id=e.pointerId;try{mv.setPointerCapture(id)}catch(_){}set(e)});mv.addEventListener('pointermove',e=>{if(e.pointerId===id)set(e)});
  mv.addEventListener('pointerup',off);mv.addEventListener('pointercancel',off);mv.addEventListener('lostpointercapture',off)});
 view.setSidePad(coarse?(two?6.6:6):5.2)}

// a button as this fight has it: the mod's (name, icon of the ability it fires) or the hero's own
function kitAb(r,s){const k=app.modC&&app.modC.heroes[ROSTER.indexOf(r)];return k?k.ab[s]:r.ab[s]}
const heroName=ch=>app.modC&&app.modC.heroes[ch]?app.modC.heroes[ch].name:ROSTER[ch].n;
/* ---------------- hero select ---------------- */
let selIdx=0,selCb=null;
// UC-SBF6 steps 1-2, 4-5: some heroes are locked on this device until it has seen the Mega Boss beaten
const unlocked=()=>save.data.unlocks.heroes;
const usable=i=>!ROSTER[i].lock||unlocked();
function unlockAll(){if(unlocked())return false;save.data.unlocks.heroes=true;save.save('unlock');buildGrid();sfx.play('ui_unlock');return true}
// UC-SBF15: the hero ring (select3d.js) replaces the flat grid; buildGrid/showHero keep their names so unlockAll and the modes work as before
const s3=createSelect3d({view,sfx,usable});
s3.heroes.onChange=i=>{selIdx=i};
function buildGrid(){s3.heroes.refresh()}
function showHero(i){selIdx=i;s3.heroes.go(i)}
// select-model-pop: the hero the card opens on is rolled ahead of time and its model (and its neighbours) loads while the title or end card is up, so the pedestal is never empty when the card opens
let heroNext=-1;
function rollHero(){return heroNext=openingHero(save.data.picks.hero,usable)}   // aaa-default-hero: the carousel opens on the hero you picked last (save.picks.hero), a new save on the flagship
function warmHero(){view.loaded.then(()=>(globalThis.requestIdleCallback||setTimeout)(()=>s3.heroes.warm(heroNext>=0&&usable(heroNext)?heroNext:rollHero()),{timeout:1500}))}
function pickHero(title,cb,start){selCb=cb;$('#selTitle').textContent=title;$('#bFight').textContent=title==='CHANGE HERO'?'CHOOSE':'FIGHT';   // the mirror picks a hero, it starts no fight
 show('#select');const k=start!=null&&usable(start)?start:heroNext>=0&&usable(heroNext)?heroNext:rollHero();rollHero();showHero(k)}
warmHero();   // select-model-pop: the first card of the page too
$('#bFight').onclick=()=>{if(!usable(selIdx)){$('#dtip').animate([{transform:'translateX(-6px)'},{transform:'translateX(6px)'},{transform:'none'}],{duration:240});return}const cb=selCb;selCb=null;save.data.picks.hero=selIdx;save.save('hero pick');cb&&cb(selIdx)};
$('#bMoves').onclick=()=>menus.heroMoves(selIdx);   // rj-chain-4: the shown hero's move list, over the hero screen
$('#bBack').onclick=()=>{selCb=null;if(app.role==='menu'){show('#title');return}if(app.role==='lobby'){show('#lobby');return}landScreen();menus.afterHeroPick()};   // back to whatever the fight's phase shows (boss select, end screen) or to the pause menu

/* ---------------- screens ---------------- */
let resultsAt=-1e9;   // br5-end-tap-guard: the results card comes up under thumbs that are still hammering attack, so its first moment takes no presses
for(const t of ['click','keydown'])document.addEventListener(t,e=>{if(!e.isTrusted||performance.now()-resultsAt>900)return;const r=$('#end').hidden?$('#vres'):$('#end');if(r.hidden||(t==='click'?!r.contains(e.target):!['Enter','NumpadEnter','Space'].includes(e.code)))return;e.preventDefault();e.stopImmediatePropagation()},true);
function show(id){if((id==='#end'||id==='#vres')&&$(id).hidden)resultsAt=performance.now();menus.swap(id);s3.screen(id);if(id==='#title'||id==='#end')warmHero();lobby.screen(id);document.body.classList.toggle('incard',!!id);for(const c of ['#title','#select','#end','#bosssel','#bets','#credits','#profile','#mods','#lobby','#loadcard','#vsset','#vres','#hubsheet','#hubpause'])$(c).hidden=c!==id;$('#hud').hidden=app.role==='menu'||app.role==='lobby'||!!id&&id!=='#end'&&id!=='#vres';$('#controls').hidden=!!id}
// leave the hero picker for whatever the fight's phase shows (boss select, end card, the fight) in the SAME call: show(null) alone drew the fight HUD for a frame before syncScreens picked the card
function landScreen(){app.screen=undefined;const s=app.role==='guest'?app.snap:app.S?snapshot(app.S):null;if(!s){if(app.role==='guest')show('#loadcard');else show(null);return}$('#select').hidden=true;syncScreens(s)}
const status=t=>{$('#status').textContent=t||'';$('#lcS').textContent=t||''};
// the card between two screens while something is awaited (a room, a match, the lobby): never the title or a half-built screen
$('#lcCancel').onclick=()=>{app.joinTok++;toMenu('')};   // br-loadcard-cancel: the card has a way out, and a room that answers afterwards is closed
function wait(t){$('#lcT').textContent=t;$('#lcS').textContent='';show('#loadcard')}
function goFull(){const el=document.documentElement;try{const r=el.requestFullscreen?el.requestFullscreen({navigationUI:'hide'}):null;if(r&&r.then)r.then(()=>screen.orientation&&screen.orientation.lock&&screen.orientation.lock('landscape').catch(()=>{})).catch(()=>{})}catch(e){}}
function toMenu(msg){view.endIntro();shop.close();delete document.body.dataset.room;$('#bsRoom').hidden=true;if(app.link)try{app.link.close()}catch(_){}menus.reset();document.body.classList.remove('vs');app.vsPad=0;Object.assign(app,{training:false,role:'menu',S:null,snap:null,link:null,local:[],myIds:[],remoteIn:{},paused:false,screen:undefined});setMod(null);
 $('#room').hidden=true;$('#pause').hidden=true;$('#controls').innerHTML='';history.replaceState(null,'',location.pathname);
 home(msg,app.mode==='versus'?'versus':app.mode==='training'?'training':'gate')}   // every way out of a fight lands in the town: a versus match comes back out of the Versus Arena, the training room out of the Training Grounds, any other at the Boss Gate
// closing a screen opened in the town goes back to the same spot; from anywhere else the town opens
function home(msg,at){if(app.role==='lobby'&&lobby.open){show('#lobby');if(msg)lobby.note(msg);return}hub.enter({at:at||'last',msg:msg||''})}

/* ---------------- the town (hub.js, lobby.js): walk, party up, find a match; a match joins a room like a room code ---------------- */
const hub=createHub({view,show,app,sfx,usable,actions:{
 armory(){show('#shop');shop.browse(()=>show('#lobby'),lobbyShop)},   // the real armory scene and keeper, and (UC-SBF32 5) the loadout for sale
 mirror(){heroMirror()},
 notice(){$('#bProfile').click()},
 workshop(){$('#bMods').click()},   // BUILD WITH US: the suggestion box and the fork
 pit(){hall.open('games');if($('#hall').hidden)hub.leftStation()},   // the casino: one store for every way to gamble
 shrine(){show('#settings');menus.openSettings()}},
 chips:()=>({bet:bets.chipText(),loadout:loadout.loadoutChip(nextOf(save.data)),note:'The loadout goes on your hero in a solo or couch fight; an online room keeps it for later.'}),   // UC-SBF32 1/5
 intro:{due:()=>view.introDue(),play:()=>view.replayIntro()},   // Boss Ripper's title flight, the first time its cabinet is used
 onSheet(id){if(id==='pit')fillBoard()},
 onNear(id){if(id==='training'||id==='mirror'||id==='gate'||id==='party')warmHero()},   // the hero ring's next model loads while the player stands at a door that opens it
 onModels(id){if(id==='armory')shop.warm().catch(e=>console.error('shop scene preload',e))}});   // the shop scene is ready before the first walk-in
// the challenge board's rows: what each asks, what it pays, and on how many bosses it is done
function fillBoard(){const ids=BOSSES.map(b=>b.id);$('#chList').innerHTML=boardRows(localStorage,ids).map(r=>`<div><em>${r.done} OF ${r.of}</em><b>${esc(r.name)}</b> &middot; ${r.gold} GOLD<small>${esc(r.text)}. Once per boss.</small></div>`).join('')}
function heroMirror(){pickHero('CHANGE HERO',c=>{save.data.picks.lobbyHero=c;save.save('lobby hero');lobby.setHero(c);show('#lobby')},lobby.me?lobby.me.heroCh:null)}
const lobby=createLobby({view,net,sfx,status,hub:hub.hooks,
 onMatch(room,ch){shop.close();hub.suspend();   // review 1228: a match found while in the Armory left #shop over boss select and an empty town card after BACK
  app.role='menu';wait('MATCH FOUND: JOINING THE FIGHT…');app.mode='match';startGuest(room,ch,true)},
 onExit(why){hub.toTitle();status(why||'')},
 onHero(){heroMirror()}});
hub.bind(lobby);
// the old entry (the tools call __sbf.enterLobby): the town with this hero
function enterLobby(ch,msg){hub.enter({ch,msg:msg||''})}
{const c0=hubHeroSafe();if(c0!=null&&!ROSTER[c0].stick)view.loaded.then(()=>view.loadHero(c0)).catch(e=>console.error('hub hero preload',e))}   // UC-HUB 1: the hub hero's model loads while the title is up
function hubHeroSafe(){const p=save.data.picks;for(const c of [p.lobbyHero,p.hero])if(Number.isInteger(c)&&ROSTER[c]&&usable(c))return c;const i=ROSTER.findIndex((_,k)=>usable(k));return i<0?null:i}

/* ---------------- local + host fights ---------------- */
function startLocal(picks,cpus,boss=null){document.body.classList.toggle('couch2',picks.length>1);hub.suspend();   // two players on one phone play sideways: upright shows TURN SIDEWAYS and the fight waits
 app.S=newState();if(new URLSearchParams(location.search).has('short'))app.S.short=1;if(app.testDone)app.S.done=app.testDone.slice();if(innerWidth>=innerHeight*1.2)app.S.introX=-5;if(app.mod)applyMod(app.S,app.mod.mod,app.mod.id);app.local=[];app.myIds=[];
 picks.forEach((ch,i)=>{const h=addHero(app.S,{owner:'local'+i,ch});app.local.push({slot:i,heroId:h.id,ch});app.myIds.push(h.id)});
 const taken=new Set(picks);for(let i=0;i<cpus;i++){const ch=cpuHero(taken,usable);taken.add(ch);addHero(app.S,{owner:'cpu',ch,cpu:true,name:'CPU '+heroName(ch)})}
 if(boss&&!pickBoss(app.S,boss))throw new Error('could not start the fight on '+boss);   // a fight that skips boss select picks before the first screen is drawn (the training room flashed boss select for a frame)
 buildControls();landScreen();goFull()}
/* ---------------- online: the room server runs the fight, this page sends presses and draws ---------------- */
const guestHandlers={
 onSnap(m){app.snap=m.s;for(const ev of m.fx||[])view.play(ev)},
 onBye(why){   // review 1228: a drop in an online fight tried nothing: one automatic try to come back into the same room, then the honest line (the server has already removed the hero, so gold and items are not kept)
  const l=app.link,ch=app.local[0]&&app.local[0].ch;
  if(app.role!=='guest'||!l||!l.room||ch==null||app.rejoined)return toMenu(why);
  app.rejoined=true;status('Connection lost. Rejoining room '+l.room+' (your gold and items are not kept)…');
  startGuest(l.room,ch).then(ok=>{app.rejoined=false;if(!ok&&app.role==='guest')toMenu(why+'. Could not rejoin room '+l.room+'.')},()=>{app.rejoined=false;toMenu(why)})},
 onVsErr(m){vsui.say(m)},
 onWelcome(m){app.pendingId=m.id;app.myIds=[m.id];if(app.local[0])app.local[0].heroId=m.id;
  // the room's mod, whoever made the room: checked here too; one this page refuses is said, never played under its name
  if(m.mod){const v=validateMod(m.mod.mod);if(!v.ok)throw new Error('the room runs a mod this page refuses: '+v.errors.slice(0,3).join('; '));setMod({mod:v.mod,id:m.mod.id})}else setMod(null)}};
async function startGuest(roomId,ch,create=false){status((create?'Opening room ':'Joining room ')+roomId+'…');
 const tok=++app.joinTok;
 try{const link=await net.join(roomId,{ch,create,mod:create?app.mod:null,name:save.data.name||''},guestHandlers);if(tok!==app.joinTok){link.close();return false}becomeGuest(link,ch);return true}
 catch(e){if(tok!==app.joinTok)return false;setMod(null);home(e.message==='full'?'Room '+roomId+' is full (5/5). Try Quick Play.':e.message==='no-room'?'No fight with code '+roomId+'.':'Could not join: '+e.message);return false}}
function becomeGuest(link,ch){hub.suspend();app.link=link;app.role='guest';app.screen=undefined;app.local=[{slot:0,heroId:app.pendingId,ch}];app.myIds=[app.pendingId];
 $('#room').hidden=false;$('#roomCode').textContent=link.room.startsWith('PUB')?'PUBLIC FIGHT':'ROOM '+link.room;$('#invite').hidden=link.room.startsWith('PUB');if(!link.room.startsWith('PUB'))history.replaceState(null,'',location.pathname+'?room='+link.room);buildControls();landScreen();goFull();status('')}

/* ---------------- menu buttons ---------------- */
// title card text from the story bible (story.json ui), and the credits card from credits.json (polish/tools/build_credits.py)
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
fetch('story.json').then(r=>{if(!r.ok)throw new Error('story.json '+r.status);return r.json()}).then(st=>{const u=st.ui||{};$('#tSub').textContent=u.titleSubtitle||'';
 for(const [id,k] of [['bQuick','quickPlay'],['bCreate','createRoom'],['bJoin','join'],['bSolo','solo'],['bCouch','couch'],['bCouch2','couch']])if(u[k])$('#'+id).textContent=u[k].toUpperCase()}).catch(e=>console.error('title text',e));
let credits=null;
function renderCredits(c){const who=a=>a?'by <b>'+esc(a)+'</b>':'',L=[];   // an author the project never recorded is left out (credits.json says why), never guessed
 L.push('<h3>Heroes</h3><ul>'+c.heroes.map(h=>'<li><b>'+esc(h.hero)+'</b>: '+(h.via?'"'+esc(h.model)+'" '+who(h.author)+' <i>('+esc(h.licence)+', '+esc(h.via)+')</i>':'<i>'+esc(h.model)+'</i>')+'</li>').join('')+'</ul>');
 L.push('<h3>Bosses</h3><ul>'+c.bosses.map(b=>'<li><b>'+esc(b.boss)+'</b> '+who(b.author)+' <i>('+esc(b.licence)+', '+esc(b.via)+')</i></li>').join('')+'</ul>');
 L.push('<h3>Shop</h3><ul>'+c.shop.map(s=>'<li>'+esc(s.what)+' '+who(s.author)+' <i>('+esc(s.licence)+', '+esc(s.via)+')</i></li>').join('')+'</ul><p>'+esc(c.animation)+' '+esc(c.uiArt)+' '+esc(c.dioramas)+'</p>');
 L.push('<h3>Visual effects</h3><ul>'+c.vfx.map(v=>'<li><b>'+esc(v.publisher)+'</b>: '+v.packs.map(esc).join(', ')+'</li>').join('')+'</ul>');
 if(c.town)L.push('<h3>Town buildings</h3><ul>'+c.town.map(s=>'<li>'+esc(s.what)+' '+who(s.author)+' <i>('+esc(s.licence)+', '+esc(s.via)+')</i></li>').join('')+'</ul>');
 L.push('<h3>Sound</h3><p>'+esc(c.sound.bundle)+' <i>('+esc(c.sound.licence)+')</i>. Sounds cut from packs by:</p><ul>'+c.sound.publishers.map(p=>'<li><b>'+esc(p.publisher)+'</b> <i>'+p.packs.map(esc).join(', ')+'</i></li>').join('')+'</ul><p>'+c.sound.also.map(a=>esc(a.what)+' by <b>'+esc(a.author)+'</b> <i>('+esc(a.licence)+')</i>').join('; ')+'</p>');
 L.push('<h3>Fonts and code</h3><ul>'+c.fonts.map(f=>'<li><b>'+esc(f.font)+'</b> by '+esc(f.author)+' <i>('+esc(f.licence)+')</i></li>').join('')+c.code.map(x=>'<li><b>'+esc(x.what)+'</b> <i>('+esc(x.licence)+')</i></li>').join('')+'</ul>');
 $('#crList').innerHTML=L.join('')}
$('#bCredits').onclick=()=>{show('#credits');$('#crList').scrollTop=0;if(credits)return;
 fetch('credits.json').then(r=>{if(!r.ok)throw new Error('credits.json '+r.status);return r.json()}).then(c=>{credits=c;renderCredits(c)}).catch(e=>{console.error('credits',e);$('#crList').textContent='Credits could not be loaded: '+e.message})};
// profile-card: what the saved profile says, from the title; a profile that cannot be read is shown as the error it is
function renderProfile(){const el=$('#prBody'),esc=t=>String(t).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[c]);let r;
 if(save.broken){el.innerHTML=`<p class="err">Your saved profile could not be read: ${esc(save.broken)}</p>`;return}
 try{r=profileRows(save.data.profile,id=>(BOSSES.find(b=>b.id===id)||{}).n,save.data.wallet.earned)}catch(e){console.error('profile unreadable',e);el.innerHTML=`<p class="err">Your saved profile could not be read: ${esc(e.message)}</p>`;return}
 const d=save.data,best=Object.entries(d.records.best).map(([id,s])=>`${esc((BOSSES.find(b=>b.id===id)||{n:id}).n)} ${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`),
  extra=[['Gold',wallet.get()],['Heroes',`${ROSTER.filter((_,i)=>usable(i)).length} of ${ROSTER.length}`],['Last hero',d.picks.hero===null?'—':esc(ROSTER[d.picks.hero].n)]];   // aaa-dev-speak: a count and a dash, no clock time
 const nx=r.nextRing?`Next ring: ${r.nextRing.ring} at level ${r.nextRing.level}`:'Every ring style unlocked';
 el.innerHTML=`<div class="big">LEVEL ${r.level} &middot; ${esc(r.title.toUpperCase())}</div><div class="sub">Ring: ${r.ring} &middot; ${nx} &middot; ${r.total} XP earned in all</div>
 <div class="trk"><i style="width:${r.xpNeed?Math.min(100,r.xp/r.xpNeed*100):100}%"></i></div><div class="sub">${r.xpNeed?`${r.xp} / ${r.xpNeed} XP to level ${r.level+1}`:'Top level'}</div>
 <div class="grid">${[...r.stats.map(([k,v])=>[k,esc(v)]),...extra].map(([k,v])=>`<div><b>${v}</b><span>${esc(k.toUpperCase())}</span></div>`).join('')}</div>
 <div class="bb">${r.beaten.length?r.beaten.map(n=>`<span>${esc(n)}</span>`).join(''):'<span>No boss beaten yet</span>'}</div>
 <div class="sub">${best.length?'Best kills: '+best.join(' · '):'No best kill times yet'}</div>`}
$('#bProfile').onclick=()=>{renderProfile();show('#profile')};
$('#bPrBack').onclick=()=>home();
// back up / restore: a save code (save.js exportCode / importCode); a bad code is a clear message and changes nothing
{const box=$('#prCodeBox'),inp=$('#prCode'),msg=$('#prMsg'),say=(t,bad)=>{msg.textContent=t;msg.className=bad?'err':'';msg.scrollIntoView({block:'nearest'})};   // aaa-profile-grid: on a short screen the panel scrolls the code box into view, above the buttons
 $('#bPrBackup').onclick=()=>{try{inp.value=save.exportCode();inp.readOnly=true;box.hidden=false;$('#bPrApply').hidden=true;$('#bPrCopy').hidden=false;inp.select();say('This code is your whole save. Keep it somewhere safe; RESTORE on any device loads it.')}catch(e){say(e.message,1)}};
 $('#bPrRestore').onclick=()=>{inp.value='';inp.readOnly=false;box.hidden=false;$('#bPrApply').hidden=false;$('#bPrCopy').hidden=true;inp.focus();say('Paste a save code, then press LOAD THIS SAVE.')};
 $('#bPrCopy').onclick=async()=>{try{await navigator.clipboard.writeText(inp.value);say('Copied.')}catch(e){inp.select();say('Could not copy automatically ('+e.message+'). The code is selected: press Ctrl+C.',1)}};
 $('#bPrApply').onclick=()=>{try{const r=save.importCode(inp.value);say(`Loaded: level ${r.level}, ${r.coins} gold, ${r.beaten} boss${r.beaten===1?'':'es'} beaten.`);inp.value='';box.hidden=true;renderProfile();showLevel();buildGrid()}catch(e){say(e.message,1)}};
 addEventListener('keydown',e=>{if(e.target===inp&&e.key==='Backspace')e.stopPropagation()},true)}
addEventListener('keydown',e=>{if(!$('#profile').hidden&&e.target.tagName!=='INPUT'&&(e.key==='Escape'||e.key==='Backspace')){e.preventDefault();home()}});
$('#bCrBack').onclick=()=>home();
$('#bIntro').onclick=()=>{hub.toTitle();view.replayIntro()};   // plays the title flight again (cinema.js) over the title card; a press after it walks back into the hub
addEventListener('keydown',e=>{if(!$('#credits').hidden&&(e.key==='Escape'||e.key==='Backspace')){e.preventDefault();home()}});
// training room: the normal fight on the first boss with a dummy that never attacks (learn.js keeps it still); no XP, no end
$('#bTrain').onclick=()=>pickHero('PICK YOUR HERO · TRAINING',ch=>{app.role='local';app.mode='training';app.training=true;startLocal([ch],0,BOSSES[0].id);learn.trainStart(app.S)});
$('#bSolo').onclick=()=>{
 // a first visit goes straight into the first fight: the opening hero against the first boss, no hero card, no boss card (the first fight within seconds of PLAY)
 if(save.isFresh()){const ch=openingHero(save.data.picks.hero,usable);if(ch>=0&&usable(ch)){app.role='local';app.mode='solo';startLocal([ch],0,BOSSES[0].id);return}}
 pickHero('PICK YOUR HERO',ch=>{app.role='local';app.mode='solo';startLocal([ch],0)})};   // UC-PACE 4: no CPU allies
$('#bCouch2').onclick=()=>$('#bCouch').onclick();
$('#bCouch').onclick=()=>pickHero('PLAYER 1: PICK',c1=>pickHero('PLAYER 2: PICK',c2=>{app.role='local';app.mode='couch';startLocal([c1,c2],0)},ROSTER.findIndex((_,i)=>i!==c1&&usable(i))));
$('#bCreate').onclick=()=>pickHero('PICK YOUR HERO',async ch=>{wait('OPENING ROOM…');app.mode='room';await startGuest(net.code4(),ch,true)});
$('#bJoin').onclick=()=>{const c=$('#code').value.trim().toUpperCase();if(c.length!==4){status('Type the 4-letter room code');$('#hsWhy').textContent='Type the 4-letter room code';$('#code').focus();return}pickHero('PICK YOUR HERO',async ch=>{wait('JOINING ROOM '+c+'…');app.mode='room';await startGuest(c,ch)})};
$('#bQuick').onclick=()=>pickHero('PICK YOUR HERO',async ch=>{wait('FINDING A FIGHT…');app.mode='quick';
 const tok=++app.joinTok;
 try{const link=await net.quickPlay({ch,name:save.data.name||''},guestHandlers,t=>{if(tok===app.joinTok)status(t)});if(tok!==app.joinTok){link.close();return}becomeGuest(link,ch)}catch(e){if(tok===app.joinTok)home(e.message)}});
$('#invite').onclick=async()=>{const url=location.origin+location.pathname+'?room='+app.link.room;try{await navigator.clipboard.writeText(url);view.warn('INVITE LINK COPIED',url)}catch(_){view.warn('ROOM '+app.link.room,url)}};
function changeHero(){app.pickPhase=app.role==='guest'?app.snap&&app.snap.ph:app.S&&app.S.phase;pickHero('CHANGE HERO',ch=>{const me=app.local[0];me.ch=ch;
 if(app.role==='guest')app.link.pick(ch);else{const h=app.S.heroes.find(x=>x.id===me.heroId);if(h)setHeroCh(app.S,h,ch)}
 buildControls();landScreen();menus.afterHeroPick()},app.local[0]&&app.local[0].ch)}
const menus=createMenus({app,view,slots,press,show,toMenu,changeHero,usable,afterStandalone:()=>hub.settingsClosed()});   // owns #pausemenu, #settings, #end's buttons and the focus navigation
const gore=createGoreUI({getLens:()=>view.lens,active:()=>!$('#hud').hidden&&!document.body.classList.contains('incard')&&!menus.open});globalThis.__sbfGoreUI=gore;
/* ---------------- TEAM VERSUS (versus.js rules, versus.ui.js screens): a platform-fighter match, heroes against heroes ---------------- */
const hostOf=s=>{const ids=s.h.filter(h=>!h.cpu).map(h=>h.id);return ids.length>0&&Math.min(...ids)===app.myIds[0]};   // the room's host = its first player still here (the server uses the same rule)
function awardVs(s,R){const key='vs|'+s.vs.t+'|'+s.vs.w;if(app.xpKey===key)return app.xpLine;app.xpKey=key;const mine=R.filter(r=>app.myIds.includes(r.id)),p=loadProfile();if(!p||!mine.length)return app.xpLine='';
 let xp=0,coins=0;for(const r of mine){const a=vsAward(r,s.vs.t);xp+=a.xp;coins+=a.coins}
 const r=addXp(p,xp,{win:mine.some(x=>x.won)});save.data.profile=r.profile;save.save('results');const total=bankCoins(coins);showLevel();
 if(r.gained.length)view.warn('LEVEL '+r.profile.level,titleFor(r.profile.level));
 return app.xpLine=[`+${xp} XP`,`+${coins} gold earned`,r.gained.length?'LEVEL UP: '+r.profile.level:'',`You have ${total} gold`].filter(Boolean).join('\n')}
function startVsLocal(cfg){app.role='local';app.mode='versus';app.training=false;app.xpKey=null;app.S=newState();app.local=[];app.myIds=[];setMod(null);
 const hs=startVersus(app.S,{players:cfg.players.map(p=>({ch:p.ch,team:p.team,cpu:p.dev==null,owner:p.dev==null?'cpu':'local'+p.dev,name:p.name})),stocks:cfg.stocks,ff:cfg.ff,timeLimit:cfg.timeLimit,stage:cfg.stage});
 hs.forEach((h,i)=>{const p=cfg.players[i];if(p.dev!=null){app.local.push({slot:p.dev,heroId:h.id,ch:p.ch});app.myIds.push(h.id)}});
 buildControls();app.screen=undefined;app.vsPad=0;landScreen();goFull()}
const vsui=createVersusUI({$,usable,coarse,awardFor:awardVs,
 onStart(cfg,again){if(app.role==='guest'){app.link.vs(app.vsRoomCfg);return}startVsLocal(cfg)},
 onBack(online){if(online){app.screen=undefined;landScreen()}else home()},   // UC-HUB 3: back to the Versus Arena's door
 onRoomStart(rc){app.vsRoomCfg=rc;app.link.vs(rc);setTimeout(()=>{if(app.role==='guest'&&!(app.snap&&app.snap.vs))view.warn('TEAM VERSUS','This game server does not run Team Versus yet')},3500)}});
$('#bVersus').onclick=()=>{app.mode='versus';vsui.openLocal();show('#vsset')};   // UC-HUB 2: opened from the Versus Arena (the hub stays the home)
$('#bsVersus').onclick=()=>{if(app.snap){vsui.openRoom(app.snap,app.myIds);show('#vsset')}};
$('#vrLeave').onclick=()=>toMenu('');
$('#vrSetup').onclick=()=>{toMenu('');vsui.openLocal();show('#vsset')};
/* ---------------- BossRipperPro Community Game Builder: play a mod solo or in a room (mods_ui.js shows the list and the chat) ---------------- */
function setMod(m){app.mod=m;app.modC=m?compileMod(m.mod,m.id):null;$('#modTag').hidden=!m;$('#modTag').textContent=m?'MOD · '+m.mod.name:''}
const modsUI=createModsUI({show,onBack:()=>home(),
 playSolo(e){pickHero('PICK YOUR HERO · '+e.mod.name.toUpperCase(),ch=>{setMod({mod:e.mod,id:e.id});app.role='local';app.mode='solo';startLocal([ch],0)})},   // alone is alone: a mod's CPU allies only join a fight with other people in it
 playRoom(e){pickHero('PICK YOUR HERO · '+e.mod.name.toUpperCase(),async ch=>{wait('OPENING ROOM…');setMod({mod:e.mod,id:e.id});app.mode='room';await startGuest(net.code4(),ch,true)})}});
$('#bMods').onclick=()=>modsUI.open();
if(modsUI.pendingLink&&!new URLSearchParams(location.search).get('room'))modsUI.openLink(modsUI.pendingLink);   // a shared mod's link: ?mod=<id>
// player-levels: the profile is save.data.profile (save.js); a broken save is shown as an error, never silently reset
function loadProfile(){if(save.broken){status('Your saved level could not be read: '+save.broken);return null}return save.data.profile}
// the title's save line: a returning player sees CONTINUE with level, title, coins and bosses beaten; a first visit sees NEW GAME
function showLevel(){const p=loadProfile(),el=$('#tLevel'),cont=$('#bContinue'),gm=$('#gmLevel');view.setRing(p?ringFor(p.level):'plain');if(!el)return;
 const ever=p?p.beaten.filter(id=>id!=='colossus').length:0,fresh=save.isFresh();
 el.innerHTML=!p?'':fresh?'NEW GAME':[`LEVEL ${p.level}`,titleFor(p.level).toUpperCase(),`${wallet.get()} GOLD`,`${ever} OF 5 BOSSES`].map(t=>`<span style="white-space:nowrap">${t}</span>`).join(' · ');
 if(gm)gm.innerHTML=el.innerHTML;if(cont)cont.hidden=true;$('#bEnter').hidden=false}   // one-lobby: the front door has one button; the player's level shows on Boss Ripper's menu
save.on('wallet',()=>showLevel());save.on('loaded',()=>showLevel());
// XP once per fight end (showEnd can run again on the same end card): the key is the fight's boss, length and result
// xp-bar: the end card's bar fills from where you were; a level-up fills it to the top, sounds a sting, rolls to the next level and fills the rest
async function animateXpBar(p,r){const box=$('#endBar'),fill=$('#endFill'),lv=$('#endLv'),num=$('#endNum'),tag=$('#endUp'),tok=app.barTok=(app.barTok||0)+1,wait=ms=>new Promise(res=>setTimeout(res,ms));
 const pct=(level,xp)=>level>=LEVEL_CAP?100:Math.min(100,xp/xpToNext(level)*100),set=(w,ms)=>{fill.style.transition=ms?`width ${ms}ms cubic-bezier(.2,.7,.2,1)`:'none';fill.style.width=w+'%';void fill.offsetWidth},
  label=(level,xp)=>{lv.textContent='PLAYER LV '+level;num.textContent=level>=LEVEL_CAP?'MAX':`${xp} / ${xpToNext(level)} XP`;lv.classList.remove('up')};
 box.hidden=false;box.classList.remove('rolling');tag.hidden=true;label(p.level,p.xp);set(pct(p.level,p.xp),0);$('#endGain').textContent=`+${r.xp} XP`;await wait(500);   /* end-two-xp: each XP number sits on the bar it fills */
 for(const g of r.gained){if(app.barTok!==tok)return;set(100,800);await wait(850);if(app.barTok!==tok)return;
  sfx.play('ui_unlock');label(g.level,0);lv.classList.add('up');tag.hidden=false;box.classList.add('rolling');set(0,0);await wait(450)}
 if(app.barTok!==tok)return;label(r.profile.level,r.profile.xp);if(r.gained.length){lv.classList.add('up');tag.hidden=false}set(pct(r.profile.level,r.profile.xp),900)}
// THE ONE WRITE of the persistent coin wallet (RJ 12-10: all persistent-currency writes behind one function): save.js's wallet. Returns the new total.
function bankCoins(n){return n>0?wallet.add(n,'fight'):wallet.get()}
function awardXp(s,def){const key=s.bid+'|'+s.el+'|'+(s.win?1:0);if(app.xpKey===key)return app.xpLine;app.xpKey=key;if(app.role!=='local'&&app.playedBid!==s.bid){$('#endBar').hidden=true;return app.xpLine=''}   // review 37: joining on the result card is not a fight played: no XP, no kill, no best time (and a reload pays nothing)
 const p=loadProfile();if(!p){$('#endBar').hidden=true;return app.xpLine=''}
 const xp=fightXp({win:!!s.win,stars:def.stars||1,seconds:s.el||0,team:s.tm||0}),coins=s.h.filter(h=>app.myIds.includes(h.id)).reduce((a,h)=>a+(h.cn||0),0),   // coins: the gold this player's own heroes picked up this fight
  r={...addXp(p,xp,{win:!!s.win,boss:s.bid,team:s.tm||0}),xp};
 save.data.profile=r.profile;
 if(s.win&&s.el>0){try{recordKill(fastestStore(save),def.n,s.el)}catch(e){console.error('fastest-kill board not saved',e);status('The fastest-kill board could not be saved: '+e.message)}
  const best=save.data.records.best;if(!best[s.bid]||s.el<best[s.bid])best[s.bid]=Math.round(s.el*10)/10}
 save.save('results');const total=bankCoins(coins);showLevel();animateXpBar(p,r);
 const newTitle=titleFor(r.profile.level)!==titleFor(p.level);   // titles change every few levels: name it only when it is new
 const up=r.gained.length?[newTitle?'new title: '+titleFor(r.profile.level):'',r.gained.some(g=>g.ring)?'new ring style':'']:[];
 if(r.gained.length)view.warn('LEVEL '+r.profile.level,newTitle?titleFor(r.profile.level):'level up');
 return app.xpLine=[s.tm?`${s.tm} team move${s.tm>1?'s':''}`:'',coins?`+${coins} gold picked up`:'',...up].filter(Boolean).join('\n')}
// aaa-saved-toast: a small spinning mark after a fight or a purchase, on menus only (a save made while the HUD is up waits for the next menu);
// bets, coin games, settings, names and picks save without it. A failure stays on screen until a save works.
{const tick=$('#saveTick'),bar=$('#saveErr'),hud=$('#hud'),marked=new Set(['results','loadout','trainer']);let tm=0,owed=false;
 const paint=()=>{if(!hud.hidden){tick.classList.remove('on');return}if(!owed)return;owed=false;tick.classList.add('on');clearTimeout(tm);tm=setTimeout(()=>tick.classList.remove('on'),1300)};
 save.on('saved',e=>{bar.hidden=true;if(marked.has(e.why)){owed=true;paint()}});
 new MutationObserver(paint).observe(hud,{attributes:true,attributeFilter:['hidden']});
 const err=m=>{bar.textContent=m;bar.hidden=false;console.error('save:',m)};
 save.on('error',e=>err(e.message));if(save.error)err(save.error)}
showLevel();   // player-levels: the title card shows your level from the start
// pit-bets: the slip is placed at the Pit before the fight (UC-SBF32 1); a fight takes it with no card (app.beginFight below; never the training room)
const betWallet=createWallet({save,wallet});betWallet.grantStarter();   // one wallet: save.js's; the 100-coin starter purse is granted once and recorded in the save
const saveProfile=p=>{save.data.profile=p;save.save('trainer')};
const bets=createBets({app,$,view,sfx,show,loadProfile,wallet:betWallet,ROSTER,BOSSES,next:()=>nextOf(save.data),onSaved:why=>save.save(why)});
if(!BETS_ON&&nextOf(save.data).slip){const back=cancelNext(nextOf(save.data),betWallet);save.save('bets are off: slip returned');console.log('bets off: slip stake of '+back+' returned')}   // a slip placed before the coin games went behind ?bets=1 gets its stake back
app.note=m=>lobby.note(m);
// the casino's BOSS BET: the floor closes for the bet slip and opens again when the slip does (no walk-out in between)
let slipUp=false;
const hall=createHall({$,sfx,loadProfile,saveProfile,wallet:betWallet,showLevel,onBets(){slipUp=true;hall.close();bets.openSlip({onClose:()=>{hub.showInside('#lobby');hall.open('games');if($('#hall').hidden)hub.leftStation()}})}});
// UC-SBF32 4: the Pit's booth: the bet on your next fight (the bets card, the betting booth behind it) or the coin games (the game hall behind them).
// UC-SBF32 6: the Training Grounds: the training room or the trainer (the yard behind it). A panel inside the hub card closes with the walk-out.
$('#bTrainer').onclick=()=>{hub.showInside('#lobby');hall.open('trainer');if($('#hall').hidden)hub.leftStation()};
{let up=false;new MutationObserver(()=>{const now=!$('#hall').hidden;if(up&&!now&&!slipUp&&(hub.inside==='pit'||hub.inside==='training'))hub.leftStation();if(!now)slipUp=false;up=now}).observe($('#hall'),{attributes:true,attributeFilter:['hidden']})}   // only a real close (an attribute write with no change also fires)
registerBackdrop('bets',()=>{const s=mountBets(view,$('#bets'),bets.boss);return {dispose:()=>s.hide()}});
// the coin games and the trainer are panels inside the hub card, so the hub is still attached under them: its ring is hidden while their diorama
// draws (its lights would add to the diorama's, a light set no material was compiled for, and every program would relink on the spot)
// the coin games and the trainer are panels inside the town card, so the town is still attached under them: its street is hidden while their diorama
// draws (its lights would add to the diorama's, a light set no material was compiled for, and every program would relink on the spot)
const inHub=mount=>()=>{lobby.root.visible=false;const s=mount();return {dispose(){s.hide();if(lobby.open&&!$('#lobby').hidden)lobby.root.visible=true}}};
registerBackdrop('hall',inHub(()=>mountHall(view,$('#hall'))));
registerBackdrop('trainer',inHub(()=>mountTrainer(view,$('#hall'))));
hub.registerVersus(()=>$('#bVersus').click());
// UC-SBF32 5: the Armory's shop in the lobby (shop.js browse): buy and sell the loadout with wallet coins; every change is saved at once
const lobbyShop={list:()=>nextOf(save.data).loadout,coins:()=>betWallet.get(),whyNot:id=>loadout.whyNot(nextOf(save.data).loadout,id,betWallet.get()),price:loadout.priceOf,refund:loadout.refundOf,
 buy(id){const p=loadout.buy(nextOf(save.data),betWallet,id);save.save('loadout');return p},sell(i){const r=loadout.sell(nextOf(save.data),betWallet,i);save.save('loadout');return r}};
// UC-SBF32 5: the loadout goes on player 1's hero as a solo or couch fight starts (boss select still up, so sim.js's buyItem takes it); the rest of
// the run treats the items as the hero's. A room's fight runs on the server, so the loadout waits there (alternate 5a); training and versus never take it (5b).
function equipLoadout(){const n=nextOf(save.data);if(!n.loadout.length||app.role!=='local'||app.training||!app.S||app.S.vs||app.S.phase!=='select'||!(app.mode==='solo'||app.mode==='couch'))return;
 const me=app.local[0],h=me&&app.S.heroes.find(x=>x.id===me.heroId);if(!h)throw new Error('loadout: no hero of player 1 to equip');
 const got=loadout.equip(n,app.S,h,buyItem);if(!got.length)return;save.save('loadout equipped');view.warn('LOADOUT EQUIPPED',got.map(loadout.iconOf).join(' '))}
// UC-SBF32 1: no card before a fight: the loadout goes on, the saved slip rides the fight when it names this boss, and the pick is made
app.beginFight=(id,go)=>{if(app.training){go();return}equipLoadout();bets.arm(id,go)};app.pitReset=()=>bets.reset();app.landScreen=landScreen;
// "had N% left" only when the boss really took damage (5 % or more); the old Math.ceil turned 99.5 % into 100 % and the line sat next to nothing done
const left=b=>{const lost=100-b.hp/b.max*100;return lost>=5?` ${b.n||'The boss'} had ${Math.round(b.hp/b.max*100)}% left.`:''};
function showEnd(s){const b=s.b,def0=BOSSES.find(x=>x.id===b.id)||BOSSES[5],def={...def0,n:b.n||def0.n},n=s.done.filter(id=>id!=='colossus').length;
 $('#endT').textContent=s.complete?'YOU WIN!':s.win?'VICTORY':'DEFEATED';
 $('#endS').textContent=s.complete?`The Mega Boss ${def.n} is down. The whole run is complete${app.role==='local'?'':' in this room'}.`
  :s.win?`${def.n} defeated in ${Math.floor(s.el/60)} min ${Math.floor(s.el%60)} s. ${n} of 5 bosses beaten${n>=5?': the MEGA BOSS is open!':'.'}`
  :s.tu?`Time ran out.${left(b)} Progress kept: ${n} of 5 beaten.`
  :`Everyone is down.${left(b)} Progress kept: ${n} of 5 beaten.`;
 const xpLine=awardXp(s,def)||'';bets.heroBars(s);const settled=bets.settleFight(s);const chDone=!BETS_ON&&app.role==='local'&&!app.training&&!s.vs&&!app.mod&&bets.tracker?settleChallenges(localStorage,b.id,bets.tracker.result(s)):[];if(chDone.length)betWallet.add(chDone.reduce((a,c)=>a+c.gold,0),'challenge board');const chLines=chDone.map(c=>`CHALLENGE DONE: ${c.name} +${c.gold} gold`);const meH=(!s.win&&!s.complete&&!app.mod&&!s.vs)?(s.h||[]).find(x=>!x.cpu):null,walG=wallet.get(),hintOn=!!(meH&&!save.broken&&(meH.items||[]).length<MAX_ITEMS&&walG>=80);   // the armory sells for the wallet's gold (the card's own total), so that is the one number   // review of the card: after a loss with the shop hint there is ONE gold number on the card (the shop's), not the bank total as well
 putReward($('#endXp'),!settled&&!save.broken&&!hintOn?[xpLine,...chLines,`You have ${wallet.get()} gold`].filter(Boolean).join('\n'):[xpLine,...chLines].filter(Boolean).join('\n'));   // aaa-money-one-name: one total per card
 if(app.mod){const t=app.mod.mod.text||{},line=s.win||s.complete?t.win:t.lose;$('#endS').textContent+=(line?' '+line:'')+' (mod: '+app.mod.mod.name+')'}
 if(s.complete&&unlockAll()){const names=ROSTER.filter(r=>r.lock).map(r=>r.n).join(', ');$('#endS').innerHTML+=`<br><b class="unlock">NEW HEROES UNLOCKED: ${names}</b>`;view.warn('NEW HEROES UNLOCKED',names)}
 // a loss with empty item slots and the gold to fill one: say so, with the way there
 if(hintOn){const p=document.createElement('p');p.className='shophint';p.innerHTML='<b>You have '+walG+' gold. Visit the shop!</b>';const bt=document.createElement('button');bt.id='bToArmory';bt.textContent='TO THE ARMORY';bt.onclick=()=>{try{sessionStorage.setItem('brp-go-armory','1')}catch(_){}$('#bLeave').click()};const ml=document.createElement('div');ml.className='mlist';ml.style.marginTop='8px';ml.appendChild(bt);p.appendChild(ml);$('#endS').appendChild(p);try{localStorage.setItem('brp-shop-hint','1')}catch(_){}}
 menus.endScreen(s,s.complete?'complete':s.win?'win':'loss',{boss:def});show('#end')}
/* boss select: pick any boss still standing; the mega boss opens after the other five */
function buildBossGrid(s){$('#bsVersus').hidden=!(app.role==='guest'&&hostOf(s));const done=s.done||[];const n=done.filter(id=>id!=='colossus').length;
 const ever=save.data.profile.beaten.filter(id=>id!=='colossus').length;   // every boss this device has ever beaten (the save), next to this run's count
 const slipBoss=(nextOf(save.data).slip||{}).boss;   // UC-SBF32 2: boss select opens on the boss your slip names
 s3.bosses.set({done,n,last:save.data.picks.boss,seed:slipBoss&&!done.includes(slipBoss)?slipBoss:null,sub:(n>=5?'All five are down. The Mega Boss is waiting.':`${n} of 5 beaten. Beat all five to unlock the Mega Boss.`)+(ever!==Math.min(n,5)?` Career: ${ever} of 5 ever beaten.`:'')+(app.role==='guest'?' Anyone in the room can pick.':'')},
  id=>{save.data.picks.boss=id;save.save('boss pick');view.loadBoss(id,true);app.beginFight(id,()=>{if(app.role==='guest')app.link.boss(id);else pickBoss(app.S,id)})});
 app.gridKey=JSON.stringify(done)}
$('#bsFight').onclick=()=>s3.bosses.fight();
$('#bsHero').onclick=()=>{app.pickFrom=null;changeHero()};
// which card shows follows the fight's phase, for every role
// the room strip on the boss select: the code to tell a friend, who is here
function roomStrip(s){const on=app.mode==='room'&&!!(app.link&&app.link.room);$('#bsRoom').hidden=!on;if(!on){delete document.body.dataset.room;return}document.body.dataset.room=app.link.room;
 const t=$('#bsRoomT'),want='ROOM '+app.link.room+' · '+s.h.length+'/'+MAX_HEROES+' here';if(t.dataset.v!==want){t.dataset.v=want;t.textContent=want}}
$('#bsInvite').onclick=()=>$('#invite').click();
function syncScreens(s){roomStrip(s);
 // 6: a room-mate started the fight while this player was still choosing a hero between bosses: the fight wins
 if(!$('#select').hidden&&s.ph==='play'&&app.pickPhase==='select'){app.pickPhase=null;selCb=null;$('#select').hidden=true;app.screen=undefined}if(!!s.vs!==!!app.vsPad){app.vsPad=s.vs?1:0;if(s.vs)view.setSidePad(coarse?9:8);else buildControls()}   // team versus frames the whole stage
 if(!$('#select').hidden)return;
 if(s.ph==='play')app.xpKey=null;   /* aaa-money-one-name: each fight is paid once; a rematch with the same time is a new fight */
  const want=s.ph==='select'?'#bosssel':s.ph==='end'?(s.vs?'#vres':'#end'):null;
 const host=want==='#vres'&&app.role==='guest'?!!hostOf(s):null;
 if(want===app.screen&&!(want==='#bosssel'&&app.gridKey!==JSON.stringify(s.done||[]))&&!(want==='#vres'&&app.vresHost!==host))return;app.screen=want;app.vresHost=host;
 if(want==='#end'||want==='#vres')menus.closePause();
 if(want==='#bosssel'){buildBossGrid(s);show('#bosssel')}else if(want==='#vres'){vsui.showResults(s,app.role==='guest'?hostOf(s):'local');show('#vres')}else if(want==='#end')showEnd(s);else show(null)}
// invite links: ?room=CODE opens straight into the hero picker for that room
const qRoom=new URLSearchParams(location.search).get('room');
if(qRoom){$('#code').value=qRoom.toUpperCase();status('Invited to room '+qRoom.toUpperCase()+': pick a hero');pickHero('PICK YOUR HERO',async ch=>{wait('JOINING ROOM '+qRoom.toUpperCase()+'…');app.mode='room';await startGuest(qRoom.toUpperCase(),ch)})}

/* ---------------- HUD ---------------- */
const EFF={shock:ic('⚡')+' SHOCK',chill:ic('❄️')+' CHILL',freeze:ic('🧊')+' FROZEN',burn:ic('🔥')+' BURN',weaken:ic('💀')+' WEAK',root:ic('🌿')+' ROOT',tstop:ic('⏱️')+' TIME STOP',mark:ic('🎯')+' MARK',corrode:ic('🧪')+' CORRODE'};
let bossLag=1,hudT=0;
// aaa-low-hp-feedback: danger at the edge of vision. Your lowest living hero under 30 % -> a red edge that grows toward 0 % and beats faster
import {gainWords,cancelNext} from './bets.js';
import {LOW_HP,lowHpLevel} from './heartbeat.js';   // low-hp-heartbeat: one threshold for the edge and the sound
function lowHp(s){const k=lowHpLevel(s,app.myIds),e=$('#lowEdge');if(!e)return;const p=.5+.5*Math.sin(performance.now()/1000*(5+5*k)*Math.PI);e.style.opacity=k>0?(Math.min(1,k*1.4)*(.55+.45*p)).toFixed(3):'0';e.dataset.k=k.toFixed(2);
 // low-hp-red-stages: a red edge vanishes on a red stage, so the scene greys toward its edges under it (not over the kill)
 view.setDrain(s.ph==='play'&&!(s.b&&s.b.state==='dying')?Math.min(1,k*1.5):0)}
// levelup-gain-text: what the flashing card says the level gave, read from the hero's own numbers; a pick that opened with this level comes first
function lvGain(h,from,me){if(me&&talentsPending(h.lv,h.tal).length>talentsPending(from.lv,h.tal).length)return 'TALENT READY';const hp=Math.round(h.maxHp-from.mh),mana=Math.round(h.mm-from.mm);return gainWords(hp,mana)}
const lvSeen=new Map();   // levelup-on-card: hero id -> level and when it last went up
function hud(s,dt){if(s.vs){document.body.classList.add('vs');vsui.hud(s,dt);ctlSync(s);return}document.body.classList.remove('vs');shop.sync(s,dt);const b=s.b;if(b.id+'|'+b.n!==app.hudBoss){app.hudBoss=b.id+'|'+b.n;const d=BOSSES.find(x=>x.id===b.id);if(d)$('#bossname').textContent=(d.mega?'MEGA · ':'')+(b.n||d.n)}bossLag+=((b.hp/b.max)-bossLag)*Math.min(1,dt*3);$('#bossHp').style.transform=`scaleX(${b.hp/b.max})`;$('#bossLag').style.transform=`scaleX(${bossLag})`;
 lowHp(s);   // aaa-low-hp-feedback: every frame, so the edge pulse is smooth
 hudT-=dt;if(hudT>0)return;hudT=.1;
 const fx=[];for(const k in b.fz||{})if(b.fz[k]>0&&EFF[k])fx.push(`<span>${EFF[k]}</span>`);if(b.marks>0)fx.push(`<span>${EFF.mark} ×${b.marks}</span>`);if(b.corrode>0)fx.push(`<span>${EFF.corrode} ×${b.corrode}</span>`);
 $('#effects').innerHTML=fx.join('');
 // team meter (h-combat): pips fill on team moves; a full meter shows the TEAM SURGE button (tap or T); a running surge lights the pips gold
 {const T=$('#team'),n=s.mt||0,sg=s.sg||0;T.hidden=s.h.length<2&&!n&&!(sg>0);/* rj-ui-team-pips: alone with an empty meter there is nothing to show; a solo guard break brings the row in */T.classList.toggle('full',n>=TEAM_FULL&&!sg);T.classList.toggle('surge',sg>0);const P=T.querySelector('.pips');if(!P.children.length)P.innerHTML='<i></i>'.repeat(TEAM_FULL);
  // surge-time-left: while a surge runs the gold pips drain with the time left and the label counts the seconds
  const left=sg/TEAM_SURGE_S*TEAM_FULL;[...P.children].forEach((e,i)=>{e.classList.toggle('on',sg>0?left>i:i<n);e.style.setProperty('--f',Math.round(100*Math.min(1,Math.max(0,left-i)))+'%')});T.querySelector('.tl').textContent=sg>0?`${Math.ceil(sg)}s`:'TEAM';$('#teamGo').hidden=!(n>=TEAM_FULL&&!sg);/* team-surge-ready-silent: the round button follows the chip, and hides while your hero is down (the sim refuses a downed press) */const SB=$('#surgeBtn'),me=SB&&(s.h.find(q=>q.id===app.local[0]?.heroId)||null);if(SB)SB.hidden=!(n>=TEAM_FULL&&!sg)||!!me?.down}
 // lowhp-rim-restarts: the cards are rebuilt on every HUD refresh, so the low-HP pulse takes its place from the clock or it never leaves frame one
 $('#party').style.setProperty('--lowd',-(performance.now()%800)+'ms');
 // levelup-on-card: remember when each hero's level went up; the first sight of a hero, a lower level and a boss intro are a new start, not a level up
 const nowL=performance.now();for(const h of s.h){const p=lvSeen.get(h.id);if(!p||h.lv<p.lv||b.state==='intro')lvSeen.set(h.id,{lv:h.lv,at:-1e9,mh:h.maxHp,mm:h.mm});else if(h.lv>p.lv)lvSeen.set(h.id,{lv:h.lv,at:nowL,mh:h.maxHp,mm:h.mm,from:nowL-p.at<2000?p.from:{lv:p.lv,mh:p.mh,mm:p.mm}});else{p.mh=h.maxHp;p.mm=h.mm}}
 $('#party').innerHTML=s.h.map(h=>{const r=ROSTER[h.ch],me=app.myIds.includes(h.id);const seen=lvSeen.get(h.id),up=nowL-seen.at,gain=up<2000?lvGain(h,seen.from,me):'';return `<div class="pf${me?' me':''}${me&&!h.down&&h.hp/h.maxHp<LOW_HP?' low':''}${up<2000?' lvup':''}${h.down?' down':''}${h.cpu?' cpuc':''}" style="--c:${r.col}${up<2000?';--lvd:-'+Math.round(up)+'ms':''}"><div class="pt">${ic(r.ic)}</div><div class="bars"><div class="nm"><span style="color:${r.col}">${gain?'':(h.cpu?'CPU ':'')+esc(h.dn||r.n)}<small>L${h.lv}</small>${gain?`<b class="lvg">${gain}</b>`:me?`<span class="g">${Math.floor(h.gold)}g</span>`:''}</span><span class="hpn">${h.down?'DOWN':Math.ceil(h.hp)}</span></div><div class="bar hp${h.hp/h.maxHp<LOW_HP?' warn':''}"><i style="transform:scaleX(${h.hp/h.maxHp})"></i></div><div class="bar mana"><i style="transform:scaleX(${h.mana/h.mm})"></i></div></div></div>`}).join('');
 if(app.role!=='local'&&app.link){const n=s.h.length;$('#roomCode').textContent=($('#roomCode').textContent.split(' · ')[0])+' · '+n+'/'+MAX_HEROES}
 ctlSync(s)}
function ctlSync(s){ document.querySelectorAll('#controls .ctl').forEach(el=>{const slot=+el.dataset.slot,p=app.local[slot];if(!p)return;const h=s.h.find(x=>x.id===p.heroId);if(!h)return;
  el.querySelectorAll('.sp').forEach(sp=>{const k=+sp.dataset.k[1],c=h.cd[k],max=h.cdm?h.cdm[k]:ROSTER[h.ch].ab[k].cd;sp.style.setProperty('--a',(c/max*360)+'deg');sp.querySelector('.t').textContent=c>0?Math.ceil(c):'';sp.classList.toggle('ready',c<=0&&!h.down);const mc=h.mc[k];sp.dataset.mc=mc;sp.classList.toggle('nomana',h.mana<mc)})})}


/* ---------------- the fight ticks on a worker timer, the screen redraws on animation frames ----------------
   A background tab gets no animation frames, so a host who switches apps would freeze the fight for everyone.
   Worker timers keep running in a background tab, so the fight and the network keep going. */
const DT=1/60;let lastSim=performance.now(),last=performance.now();app.fxLocal=[];
// UC-LAG (RJ 12-11: "a little bit laggy"): the sim runs at a fixed 60 Hz off a timer while frames come at the display's rate, so on a 60 or 144 Hz screen a frame
// often showed the same state twice and then jumped two steps. stashPrev keeps where things stood one step ago; tweenSnap shows each one that far
// between then and now (app.acc / DT of the way), at the price of one step (16 ms) of latency, so motion is even at any refresh rate.
const prevPos={h:new Map(),m:new Map(),p:new Map()};
function stashPrev(S){prevPos.h.clear();prevPos.m.clear();prevPos.p.clear();for(const h of S.heroes)prevPos.h.set(h.id,[h.x,h.y]);for(const m of S.mobs||[])prevPos.m.set(m.id,[m.x,m.y]);for(const p of S.projs)if(p.id)prevPos.p.set(p.id,[p.x,p.y,p.z])}
function tweenSnap(snap,a){if(!(a>0))return snap;if(a>1)a=1;
 for(const h of snap.h){const q=prevPos.h.get(h.id);if(q&&Math.abs(h.x-q[0])<3&&Math.abs(h.y-q[1])<3){h.x=q[0]+(h.x-q[0])*a;h.y=q[1]+(h.y-q[1])*a}}
 for(const m of snap.mb){const q=prevPos.m.get(m[0]);if(q&&Math.abs(m[2]-q[0])<3&&Math.abs(m[3]-q[1])<3){m[2]=q[0]+(m[2]-q[0])*a;m[3]=q[1]+(m[3]-q[1])*a}}
 for(const p of snap.p){const q=prevPos.p.get(p[12]);if(q&&Math.abs(p[1]-q[0])<4&&Math.abs(p[2]-q[1])<4){p[1]=q[0]+(p[1]-q[0])*a;p[2]=q[1]+(p[2]-q[1])*a;p[3]=q[2]+(p[3]-q[2])*a}}
 return snap}
function simTick(){const now=performance.now(),dt=Math.min(.25,(now-lastSim)/1000);lastSim=now;pollPads();
 if(app.role==='guest'){const me=slots[0];app.sendT-=dt;const msg={t:'in',s:{l:!!me.held.l,r:!!me.held.r,u:!!me.held.u,a:!!me.held.a},c:{...me.pc}};const key=JSON.stringify(msg);
  if(key!==app.lastSent||app.sendT<=0){app.link.input(msg);app.lastSent=key;app.sendT=.1}return}
 if(app.role!=='local')return;const S=app.S;
 if(!app.paused){app.acc+=dt;let n=0;while(app.acc>=DT&&n<15){app.acc-=DT;n++;
  const inputs={};app.local.forEach(p=>{const sl=slots[p.slot];inputs[p.heroId]={l:sl.held.l,r:sl.held.r,u:sl.held.u,a:sl.held.a,pc:{...sl.pc}}});
  for(const id in app.remoteIn)inputs[id]=app.remoteIn[id];
  for(const h of S.heroes)if(h.cpu)inputs[h.id]=cpuInput(S,h,DT);
  stashPrev(S);S.leash=app.role==='local'&&!S.vs&&app.local.length>1?(innerWidth/innerHeight<.75?3.6:matchMedia('(pointer:coarse)').matches?8*Math.min(1,innerWidth/innerHeight/2.16):0):0;   // upright, two or more players on one phone: a gentle pull keeps them in one picture (sim.js leashCalc)
  step(S,DT,inputs);if(app.training)learn.trainStep(S)}
  if(app.acc>DT*15)app.acc=0}
 if(S.fx.length){app.fxLocal.push(...S.fx);if(app.fxLocal.length>300)app.fxLocal.splice(0,app.fxLocal.length-300);S.fx.length=0}
 }
const ticker=new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),16)'],{type:'text/javascript'})));ticker.onmessage=simTick;
function frame(now){requestAnimationFrame(frame);const dt=Math.min(.1,(now-last)/1000);last=now;simTick();menus.tick(dt,sfx);hub.tick(dt);
 amb.frame(ambienceFor(app.role==='lobby'?'menu':app.role,app.role==='guest'?app.snap?.ph:app.S?.phase),app.paused?.4:1);
 if(app.role==='menu'||app.role==='lobby'){learn.tick(dt,null);view.titleSpin(dt);return}
 if(app.role==='guest'){if(app.snap){view.render(app.snap,dt,{myIds:app.myIds,client:true,press:{[app.myIds[0]]:slots[0].n}});hud(app.snap,dt);if(!app.snap.vs)bets.feed(app.snap,dt);syncScreens(app.snap);learn.tick(dt,app.snap.vs?null:app.snap)}else view.titleSpin(dt);return}   // bets ride boss fights only, not team versus
 const snap=tweenSnap(snapshot(app.S),app.paused?0:app.acc/DT);if(snap.ph==='play'&&app.myIds&&snap.h.some(h=>app.myIds.includes(h.id)))app.playedBid=snap.bid;   // review 37: this page saw its own hero in this fight
 if(!snap.vs)bets.fx(app.fxLocal);for(const ev of app.fxLocal)view.play(ev);app.fxLocal.length=0;
 view.render(snap,dt,{myIds:app.myIds,press:Object.fromEntries(app.local.map(p=>[p.heroId,slots[p.slot].n]))});hud(snap,dt);if(!snap.vs)bets.feed(snap,dt);syncScreens(snap);learn.tick(dt,snap.vs?null:snap)}
requestAnimationFrame(frame);
const amb=createAmbience({sfx});addEventListener('visibilitychange',()=>{if(document.hidden)amb.frame(null)});   // no frames while hidden, so the loop is let go here
// UC-SBF11 menu sounds: a confirm on the buttons that start or pick something, a click on the rest (not the fight controls or pause)
document.addEventListener('click',e=>{const b=e.target.closest('#lobby button,#title button,#credits button,#select button,#bosssel button,#end button,#pausemenu button,#settings button,#invite');if(!b||b.disabled)return;
 sfx.play(b.matches('[data-back],#bBack,#bsLeave,#bPrBack,#bCrBack')?'ui_back':/^(bFight|bsFight|bSolo|bCouch|bCouch2|bCreate|bJoin|bQuick|bAgain)$/.test(b.id)?'ui_confirm':'ui_click')});
addEventListener('beforeunload',()=>{if(app.link)try{app.link.close()}catch(_){}});

/* test hook: lets a script drive and read the fight (no effect on play) */
window.__sbf={menus,bets,hall,betWallet,save,wallet,learn,app,view,slots,press,ROSTER,net,startLocal,enterLobby,hub,stepN(n){for(let i=0;i<n;i++){const S=app.S,inputs={};app.local.forEach(p=>{const sl=slots[p.slot];inputs[p.heroId]={l:sl.held.l,r:sl.held.r,u:sl.held.u,a:sl.held.a,pc:{...sl.pc}}});for(const id in app.remoteIn)inputs[id]=app.remoteIn[id];for(const h of S.heroes)if(h.cpu)inputs[h.id]=cpuInput(S,h,DT);step(S,DT,inputs);S.fx.length=0}}};

/* UC-SBF23 dev flag: ?scene=hall|bets|trainer shows one shop-family backdrop alone (scenes_dev.js) */
if(/[?&]scene=/.test(location.search))import("./scenes_dev.js").then(m=>m.runSceneDev(view)).catch(e=>console.error("scene dev",e));
// links. ?play or ?at=game (the arcade's cabinet): the menu. ?at=<screen>: that screen. ?match=CODE&ch=N: a party the arcade matched joins its
// room. ?room=CODE (above): a friend's invite. Every other ?at= is a place in the arcade (old links): sent there.
{const q=new URLSearchParams(location.search),want=q.has('play')?'game':q.get('at'),at=want==='bossripper'?'game':want,match=q.get('match');
 const tidy=()=>{for(const k of ['at','play','match','ch'])q.delete(k);history.replaceState(null,'',location.pathname+(q.size?'?'+q:''))};
 if(match){const ch=hubHero({lobbyHero:+(q.get('ch')??NaN),hero:save.data.picks.hero},usable);tidy();wait('MATCH FOUND: JOINING THE FIGHT…');app.mode='match';startGuest(match,ch,true)}
 else if(q.get('test')==='1'&&want==='game'&&!q.has('room')){import('./testmode.js').then(t=>{const p=t.testParams(location.search);return t.runTest(p,{app,startLocal,view,save})}).catch(e=>console.error('test entrance',e))}   // ?play&test=1&boss=..&seed=..: the grader's entrance (testmode.js), nothing without the flag
 else if(q.has('town')&&!q.has('room')){q.delete('play');q.delete('at');history.replaceState(null,'',location.pathname+'?town='+encodeURIComponent(q.get('town')));hub.enter({at:'start'})}   // a friend's link: straight into the town, in the shard that holds them
 else if(q.has('clean')&&want==='game'&&!q.has('room')){tidy();document.body.classList.add('clean');save.data.learn={...save.data.learn,tut:1,mob:1};if(q.has('solo')){const c=hubHeroSafe();view.loaded.then(()=>{app.role='local';app.mode='solo';startLocal([c],0,BOSSES[0].id)})}else hub.enter({at:'start'})}   // ?play&clean=1 (films): straight into the town (with &solo=1: straight into the first solo fight), no title, no hint plates, no touch buttons
 else if(want!=null&&!q.has('room')){if(at==='game'){tidy();hub.start()}else if(STATION_BY_ID[at]){tidy();hub.enter({at})}else location.replace(arcadeUrl(undefined,at))}}
// going back out (RJ 12-14). Escape on the screens that had no way out of their own: the mirror's hero select (it went back AND opened the
// pause sheet), the Armory and the Versus setup. Capture phase, so nothing else acts on the same press.
addEventListener('keydown',e=>{if(e.code!=='Escape'||e.target.tagName==='INPUT')return;
 const b=!$('#loadcard').hidden?'#lcCancel':!$('#select').hidden?'#bBack':!$('#vsset').hidden?'#vsBack':!$('#shop').hidden?'#shop [data-close]':!$('#end').hidden?'#bLeave':!$('#vres').hidden?'#vrLeave':null,el=b&&document.querySelector(b);
 if(el&&el.offsetParent!==null&&!el.disabled){e.preventDefault();e.stopImmediatePropagation();el.click()}},true);
// the phone's Back button closes what is open (backkey.js): a menu, the casino, or (in a fight) opens the pause menu.
// The Escape starts at the body, as a real key does: a handler that takes it stops the rest (sent to window, all of them ran)
{const open=()=>$('#title').hidden&&(!!document.querySelector('.card:not([hidden]):not(.ghost):not(#lobby):not(#rot):not(#title)')||!$('#hall').hidden||!$('#hud').hidden);
 const g=createBackGuard({isOpen:open,hist:history,close:()=>document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',key:'Escape',bubbles:true}))});
 addEventListener('popstate',()=>g.pop());new MutationObserver(()=>g.sync()).observe(document.body,{subtree:true,attributes:true,attributeFilter:['hidden']})}
