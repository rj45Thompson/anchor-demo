// Stickman Boss Fight room server (Cloudflare Worker + one Durable Object per room).
// The Room runs the same fight code the browsers use (../sim.js) 60 times a second and sends every
// player a snapshot 20 times a second. Players only send their presses. Protocol (JSON over a WebSocket):
//   player -> room : {t:'hello',ch,create,mod?,modId?} {t:'in',s:{l,r,u,a},c:{u,a,s0,s1,s2}} {t:'pick',ch} {t:'boss',id} {t:'again'}
//                    {t:'buy',id} {t:'sell',i} {t:'talent',tier,c} {t:'buyback'}   (UC-SBF16: shop, talents, buyback; sim.js shopAct validates every one)
//   room -> player : {t:'welcome',id,room,mod} {t:'full'} {t:'noroom'} {t:'badmod',errors} {t:'snap',s,fx}
// BossRipperPro mods: the player who CREATES a private room may send a mod; the room checks it with the game's own validateMod (../mods.js),
// applies it to the fight before anyone joins, and hands it to every joiner in 'welcome' (mod: {mod,id} or null), so every screen
// shows the same names. A mod that fails is refused with its reasons ('badmod') and the room is not opened. Public rooms never run mods.
// The lobby hub (UC lobby, polish/LOBBY.md): one Lobby Durable Object per shard (/lobby/L1..L8) holds who walks the hub, parties and the
// match queue (rules in ./lobby.js); a match sends each member {t:'match',room} and they join that room here like a room code.
import {newState,addHero,removeHero,toSelect,pickBoss,step,snapshot,shopAct,setHeroCh,cpuInput,ROSTER,MAX_HEROES} from '../sim.js';
import {roomVersus,endVersus} from '../versus.js';   // TEAM VERSUS (the room host starts it: {t:'vs',players:[],teams,cpus,stocks,ff,tl,stage}; the room runs the same sim.js, CPUs included)
import {validateMod,applyMod} from '../mods.js';
import {createLobby,cleanName} from './lobby.js';

const ORIGINS=[/^https:\/\/rj45thompson\.github\.io$/,/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/];
const DT=1/60;

export default {
 async fetch(req,env){const u=new URL(req.url);
  if(u.pathname==='/health')return new Response('ok');
  const m=u.pathname.match(/^\/room\/([A-Z0-9]{3,8})$/),l=u.pathname.match(/^\/lobby\/(L[1-8])$/);
  if(!m&&!l)return new Response('Stickman Boss Fight room server',{status:404});
  const origin=req.headers.get('Origin')||'';if(!ORIGINS.some(r=>r.test(origin)))return new Response('forbidden origin',{status:403});
  if(req.headers.get('Upgrade')!=='websocket')return new Response('expected a websocket',{status:426});
  if(l)return env.LOBBIES.get(env.LOBBIES.idFromName(l[1])).fetch(req);
  return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req)}};

export class Lobby{
 constructor(state,env){this.state=state;this.L=createLobby({heroes:ROSTER.length});this.socks=new Map();this.byId=new Map();this.timer=null;this.beat=0}
 async fetch(req){const shard=new URL(req.url).pathname.split('/').pop();const [client,ws]=Object.values(new WebSocketPair());ws.accept();
  ws.addEventListener('message',e=>{try{this.onMsg(ws,JSON.parse(e.data),shard)}catch(err){console.log('bad lobby message',String(err))}});
  const gone=()=>this.onClose(ws);ws.addEventListener('close',gone);ws.addEventListener('error',gone);
  return new Response(null,{status:101,webSocket:client})}
 now(){return Date.now()/1000}
 send(ws,o){try{ws.send(JSON.stringify(o))}catch(_){}}
 onMsg(ws,m,shard){const L=this.L,id=this.socks.get(ws),t=this.now();
  if(m.t==='hello'){if(id!=null)return;const nid=L.join(null,{name:m.name,ch:m.ch,party:m.party},t);
   if(nid==null){this.send(ws,{t:'full'});ws.close(1000,'full');return}
   this.socks.set(ws,nid);this.byId.set(nid,ws);this.send(ws,{t:'lwelcome',id:nid,shard});this.send(ws,L.state(t));this.start()}
  else if(id==null)return;
  else if(m.t==='pos')L.move(id,m);
  else if(m.t==='hero')L.hero(id,m.ch);
  else if(m.t==='name')L.rename(id,m.name);
  else if(m.t==='emote')L.emote(id);
  else if(m.t==='chat')L.chat(id,m.text,t);
  else if(m.t==='invite')L.invite(id,m.to|0,t);
  else if(m.t==='accept')L.accept(id,m.from|0,t);
  else if(m.t==='leaveParty')L.leaveParty(id);
  else if(m.t==='queue')L.queue(id,t);
  else if(m.t==='unqueue')L.unqueue(id);
  else if(m.t==='now')L.now(id);
  this.flush()}
 flush(){for(const {to,m} of this.L.drain()){if(to==='*')for(const ws of this.socks.keys())this.send(ws,m);else{const ws=this.byId.get(to);if(ws)this.send(ws,m)}}}
 onClose(ws){const id=this.socks.get(ws);if(id==null)return;this.socks.delete(ws);this.byId.delete(id);this.L.leave(id);this.flush();if(!this.socks.size)this.stop()}
 start(){if(!this.timer)this.timer=setInterval(()=>this.tick(),100)}
 stop(){if(this.timer)clearInterval(this.timer);this.timer=null}
 tick(){const t=this.now();this.L.tick(t);this.flush();this.beat-=.1;
  if(this.L.dirty||this.beat<=0){this.beat=1;const msg=JSON.stringify(this.L.state(t));for(const ws of this.socks.keys())try{ws.send(msg)}catch(_){}}}}

export class Room{
 constructor(state,env){this.state=state;this.S=null;this.modMsg=null;this.socks=new Map();this.inputs={};this.timer=null;this.fxOut=[]}
 async fetch(req){const code=new URL(req.url).pathname.split('/').pop();const [client,ws]=Object.values(new WebSocketPair());ws.accept();
  ws.addEventListener('message',e=>{try{this.onMsg(ws,JSON.parse(e.data),code)}catch(err){console.log('bad message',String(err))}});
  const gone=()=>this.onClose(ws);ws.addEventListener('close',gone);ws.addEventListener('error',gone);
  return new Response(null,{status:101,webSocket:client})}
 send(ws,o){try{ws.send(JSON.stringify(o))}catch(_){}}
 onMsg(ws,m,code){
  if(m.t==='hello'){if(this.socks.has(ws))return;
   if(!this.S){if(!m.create&&!code.startsWith('PUB')){this.send(ws,{t:'noroom'});ws.close(1000,'noroom');return}
    let modMsg=null;if(m.mod!=null&&!code.startsWith('PUB')){const v=validateMod(m.mod);if(!v.ok){this.send(ws,{t:'badmod',errors:v.errors.slice(0,20)});ws.close(1000,'badmod');return}
     modMsg={mod:v.mod,id:typeof m.modId==='string'?m.modId.slice(0,40):null}}
    this.S=newState();if(modMsg)applyMod(this.S,modMsg.mod,modMsg.id);this.modMsg=modMsg}
   if(this.S.heroes.length>=MAX_HEROES||this.S.vs){this.send(ws,{t:'full'});ws.close(1000,'full');return}
   const ch=Math.max(0,Math.min(ROSTER.length-1,m.ch|0));const twin=this.S.heroes.some(x=>x.ch===ch),h=addHero(this.S,{owner:'ws',ch});
   const who=twin&&typeof m.name==='string'?cleanName(m.name):'';if(who&&who!=='Hunter'){h.dn=who;h.name=who}this.socks.set(ws,h.id);
   this.send(ws,{t:'welcome',id:h.id,room:code,mod:this.modMsg});this.start()}
  else if(m.t==='in'){const id=this.socks.get(ws);if(id!=null&&m.s)this.inputs[id]={l:!!m.s.l,r:!!m.s.r,u:!!m.s.u,a:!!m.s.a,pc:m.c||{}}}
  else if(m.t==='pick'){const id=this.socks.get(ws),h=this.S&&this.S.heroes.find(x=>x.id===id);if(h){const ch=Math.max(0,Math.min(ROSTER.length-1,m.ch|0));setHeroCh(this.S,h,ch)}}
  else if(m.t==='again'){if(this.S&&this.S.phase==='end'){if(this.S.vs)endVersus(this.S);else toSelect(this.S)}}
  else if(m.t==='vs'){const id=this.socks.get(ws),S=this.S;if(!S||id==null||id!==Math.min(...[...this.socks.values()]))return;   // only the room's host (its first player still here) starts a versus match
   if(S.phase==='play'&&!S.vs)return;try{roomVersus(S,m);for(const k in this.inputs)delete this.inputs[k]}catch(e){this.send(ws,{t:'vserr',m:String(e.message)})}}
  else if(m.t==='boss'){if(this.S)pickBoss(this.S,String(m.id))}
  else if(m.t==='buy'||m.t==='sell'||m.t==='talent'||m.t==='buyback'){const id=this.socks.get(ws);if(id!=null&&this.S)shopAct(this.S,id,m)}}
 onClose(ws){const id=this.socks.get(ws);if(id==null)return;this.socks.delete(ws);delete this.inputs[id];if(this.S)removeHero(this.S,id);
  if(!this.socks.size){this.stop();this.S=null;this.modMsg=null}}
 start(){if(this.timer)return;this.last=Date.now();this.acc=0;this.sendT=0;this.timer=setInterval(()=>this.tick(),16)}
 stop(){if(this.timer)clearInterval(this.timer);this.timer=null}
 tick(){const S=this.S;if(!S){this.stop();return}const now=Date.now(),dt=Math.min(.25,(now-this.last)/1000);this.last=now;
  this.acc+=dt;let n=0;while(this.acc>=DT&&n<15){this.acc-=DT;n++;if(S.vs)for(const h of S.heroes)if(h.cpu)this.inputs[h.id]=cpuInput(S,h,DT);step(S,DT,this.inputs)}if(this.acc>DT*15)this.acc=0;
  if(S.fx.length){this.fxOut.push(...S.fx);S.fx.length=0}
  this.sendT-=dt;if(this.sendT<=0){this.sendT=.05;const msg=JSON.stringify({t:'snap',s:snapshot(S),fx:this.fxOut.slice(-120)});this.fxOut=[];
   for(const ws of this.socks.keys())try{ws.send(msg)}catch(_){}}}}
