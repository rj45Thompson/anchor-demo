import {inApp,goLive} from '../core/rooms/live.js';   // in our downloads online opens the live page
import {rulesVersion,mineIsOld,pleaseUpdate} from '../core/rooms/version.js';
// Stickman Boss Fight - online play through the room server (server/worker.js on Cloudflare).
// The server runs the fight; every player sends presses and draws the snapshots it sends back.
//   player -> room : {t:'hello',ch,create} {t:'in',s,c} {t:'pick',ch} {t:'again'}
//   room -> player : {t:'welcome',id,room} {t:'full'} {t:'noroom'} {t:'snap',s,fx}
// ?server=ws://127.0.0.1:8787 points this page at a local `wrangler dev` (polish/LOBBY.md); only a localhost address is taken, so a shared link cannot
// send anyone's presses to a stranger's server
const LOCAL=typeof location!=='undefined'&&new URLSearchParams(location.search).get('server');
export const SERVER=LOCAL&&/^ws:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(LOCAL)?LOCAL:'wss://sbf-rooms.tami-play.workers.dev';
const PUBLIC_SLOTS=8;
export const code4=()=>{const A='ABCDEFGHJKMNPQRSTUVWXYZ23456789';let s='';for(let i=0;i<4;i++)s+=A[Math.floor(Math.random()*A.length)];return s};

// an old page is asked to update before its first room (once a page: coming back into a room after a drop never asks)
const RULES=['sim.js','versus.js','net.js'];let old=null;
const isOld=()=>old??=typeof document==='undefined'||LOCAL?Promise.resolve(false):rulesVersion(import.meta.url,RULES).then(v=>mineIsOld(import.meta.url,RULES,v),()=>false);
export async function join(...a){if(inApp())return goLive(a[1]?.create||/^PUB/.test(a[0])?'':'?room='+a[0]);if(await isOld()){pleaseUpdate(true);throw new Error('Please update this page, then join again')}return joinRoom(...a)}
function joinRoom(roomId,{ch,create=false,mod=null,name=''},{onSnap,onBye,onWelcome,onVsErr}){   // mod: {mod,id} to run in a room this player creates (BossRipperPro mods)
 return new Promise((res,rej)=>{let done=false,ws;
  let dead=false;const fail=e=>{if(!done){done=true;dead=true;try{ws.close()}catch(_){};rej(e)}};
  try{ws=new WebSocket(SERVER+'/room/'+roomId)}catch(e){fail(new Error('Could not reach the game server'));return}
  const link={room:roomId,ws,
   input(m){if(ws.readyState===1)ws.send(JSON.stringify(m))},
   pick(ch){if(ws.readyState===1)ws.send(JSON.stringify({t:'pick',ch}))},
   again(){if(ws.readyState===1)ws.send(JSON.stringify({t:'again'}))},
   boss(id){if(ws.readyState===1)ws.send(JSON.stringify({t:'boss',id}))},
   vs(cfg){if(ws.readyState===1)ws.send(JSON.stringify({t:'vs',...cfg}))},   // TEAM VERSUS (the room host): {cpus,teams,stocks,ff,tl,stage}; the room answers with snapshots that carry s.vs, or {t:'vserr'}
   close(){done=true;link.closed=true;try{ws.close()}catch(_){}}};
  ws.onopen=()=>ws.send(JSON.stringify(mod?{t:'hello',ch,create,name,mod:mod.mod,modId:mod.id}:{t:'hello',ch,create,name}));
  ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(_){return}
   // a room server from before mods answers a mod with a plain welcome: refused here rather than played as the normal game under the mod's name
   if(m.t==='welcome'){if(mod&&create&&!m.mod){fail(new Error('this game server does not run mods yet, so the mod cannot be played online. Play it SOLO for now.'));return}try{onWelcome(m)}catch(e){fail(e);return}if(!done){done=true;res(link)}}
   else if(m.t==='badmod')fail(new Error('The room refused the mod: '+(m.errors||[]).join('; ')));
   else if(m.t==='full')fail(new Error('full'));else if(m.t==='noroom')fail(new Error('no-room'));
   else if(m.t==='vserr'){if(onVsErr)onVsErr(m.m)}
   else if(m.t==='snap')onSnap(m)};
  ws.onclose=()=>{if(!done)fail(new Error('Could not reach the game server'));else if(!link.closed&&!dead)onBye('Connection to the game server was lost')};
  setTimeout(()=>fail(new Error('The game server did not answer')),10000)})}

/* quick play: the first public room with space (a public room opens itself when someone arrives) */
export async function quickPlay(me,handlers,status){
 for(let i=1;i<=PUBLIC_SLOTS;i++){status('Finding a fight… ('+i+')');
  try{return await join('PUB'+i,me,handlers)}catch(e){if(e.message==='full')continue;throw e}}
 throw new Error('Every public fight is full right now')}

/* the lobby hub (server/lobby.js): shards L1..L8, the first with space. handlers: {onMsg(m), onBye(why)} */
const LOBBY_SHARDS=8;
function lobbyShard(shard,hello,{onMsg,onBye}){
 return new Promise((res,rej)=>{let done=false,ws;
  let dead=false;const fail=e=>{if(!done){done=true;dead=true;try{ws.close()}catch(_){};rej(e)}};
  try{ws=new WebSocket(SERVER+'/lobby/'+shard)}catch(e){fail(new Error('Could not reach the game server'));return}
  const link={shard,ws,send(m){if(ws.readyState===1)ws.send(JSON.stringify(m))},close(){done=true;link.closed=true;try{ws.close()}catch(_){}}};
  ws.onopen=()=>ws.send(JSON.stringify({t:'hello',...hello}));
  ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(_){return}
   if(m.t==='lwelcome'){link.id=m.id;if(!done){done=true;res(link)}}else if(m.t==='full')fail(new Error('full'));else onMsg(m)};
  ws.onclose=()=>{if(!done)fail(new Error('Could not reach the game server'));else if(!link.closed&&!dead)onBye('Connection to the lobby was lost')};
  setTimeout(()=>fail(new Error('The lobby did not answer')),10000)})}
// want: the shard a friend's link names (?town=L3), tried first so the two of them meet; full or unknown, the first with space
export async function enterLobby(hello,handlers,status,want){
 if(inApp())throw new Error('This hall is yours alone. Online play is on the start page');   // no call to the server at all
 const order=Array.from({length:LOBBY_SHARDS},(_,i)=>'L'+(i+1));if(order.includes(want))order.unshift(want);
 for(const sh of order){status('Entering the lobby… ('+sh.slice(1)+')');
  try{return await lobbyShard(sh,hello,handlers)}catch(e){if(e.message==='full')continue;throw e}}
 throw new Error('Every lobby is full right now')}
