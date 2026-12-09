// Stickman Boss Fight - online play over WebRTC (PeerJS's free public broker only introduces the peers).
// The host runs the fight; guests send presses and draw the host's snapshots.
//   guest -> host : {t:'hello',name,ch} {t:'in',s:{l,r,a},c:{u,a,s0,s1,s2}} {t:'pick',ch}
//   host  -> guest: {t:'welcome',id,room} {t:'full'} {t:'snap',s,fx} {t:'bye',why}
import Peer from 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/+esm';

export const PREFIX='sbf-v1-';
const PUBLIC_SLOTS=6;
export const code4=()=>{const A='ABCDEFGHJKMNPQRSTUVWXYZ23456789';let s='';for(let i=0;i<4;i++)s+=A[Math.floor(Math.random()*A.length)];return s};

function openPeer(id){return new Promise((res,rej)=>{const p=id?new Peer(id,{debug:0}):new Peer({debug:0});let done=false;
 p.on('open',()=>{done=true;res(p)});p.on('error',e=>{if(!done){done=true;try{p.destroy()}catch(_){};rej(e)}});setTimeout(()=>{if(!done){done=true;try{p.destroy()}catch(_){};rej(new Error('timeout'))}},12000)})}

/* ---------------- host ---------------- */
export async function host(roomId,{onJoin,onInput,onPick,onLeave}){
 const peer=await openPeer(PREFIX+roomId);const guests=new Map(); // conn.peer -> {conn,heroId}
 peer.on('connection',conn=>{conn.on('data',m=>{
   if(m.t==='hello'){const id=onJoin(conn.peer,m);if(id==null){conn.send({t:'full'});setTimeout(()=>conn.close(),300);return}
    guests.set(conn.peer,{conn,heroId:id});conn.send({t:'welcome',id,room:roomId})}
   else if(m.t==='in'){const g=guests.get(conn.peer);if(g)onInput(g.heroId,m)}
   else if(m.t==='pick'){const g=guests.get(conn.peer);if(g){const id=onPick(g.heroId,m.ch,conn.peer);if(id!=null)g.heroId=id;conn.send({t:'welcome',id:g.heroId,room:roomId})}}});
  const gone=()=>{const g=guests.get(conn.peer);if(g){guests.delete(conn.peer);onLeave(g.heroId)}};
  conn.on('close',gone);conn.on('error',gone)});
 peer.on('disconnected',()=>{try{peer.reconnect()}catch(_){}});
 return {room:roomId,peer,guests,
  send(snap){for(const g of guests.values())if(g.conn.open)try{g.conn.send(snap)}catch(_){}},
  count:()=>guests.size,
  close(){for(const g of guests.values())try{g.conn.send({t:'bye',why:'Host left'})}catch(_){};setTimeout(()=>peer.destroy(),200)}}}

/* ---------------- guest ---------------- */
export async function join(roomId,{name,ch},{onSnap,onBye,onWelcome}){
 const peer=await openPeer();
 const conn=await new Promise((res,rej)=>{const c=peer.connect(PREFIX+roomId,{reliable:true});let done=false;
  const fail=e=>{if(!done){done=true;rej(e)}};
  peer.on('error',e=>fail(e.type==='peer-unavailable'?new Error('no-room'):e));
  c.on('open',()=>{c.send({t:'hello',name,ch})});
  c.on('data',m=>{if(m.t==='welcome'){if(!done){done=true;res(c)}onWelcome(m)}else if(m.t==='full'){fail(new Error('full'))}else if(m.t==='snap')onSnap(m);else if(m.t==='bye')onBye(m.why)});
  c.on('close',()=>{if(done)onBye('Connection to the host was lost');else fail(new Error('closed'))});
  setTimeout(()=>fail(new Error('timeout')),9000)}).catch(e=>{try{peer.destroy()}catch(_){};throw e});
 return {room:roomId,peer,conn,
  input(m){if(conn.open)try{conn.send(m)}catch(_){}},
  pick(ch){if(conn.open)conn.send({t:'pick',ch})},
  close(){try{conn.close()}catch(_){};setTimeout(()=>peer.destroy(),200)}}}

/* ---------------- quick play: join any open public fight, or host one ---------------- */
export async function quickPlay(me,handlers,hostHandlers,status){
 for(let i=1;i<=PUBLIC_SLOTS;i++){status('Looking for a fight… ('+i+'/'+PUBLIC_SLOTS+')');
  try{return {role:'guest',link:await join('PUB'+i,me,handlers)}}catch(e){if(e.message==='full')continue;if(e.message!=='no-room'&&e.message!=='timeout')continue}
  // nobody hosts this slot: take it
  try{status('Starting a public fight…');return {role:'host',link:await host('PUB'+i,hostHandlers)}}
  catch(e){if(!String(e.type||e.message).includes('unavailable-id'))throw e;
   // someone took this slot a moment ago: join them instead
   try{return {role:'guest',link:await join('PUB'+i,me,handlers)}}catch(_){}}}
 throw new Error('Every public fight is full right now')}
