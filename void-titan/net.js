// Stickman Boss Fight - online play through the room server (server/worker.js on Cloudflare).
// The server runs the fight; every player sends presses and draws the snapshots it sends back.
//   player -> room : {t:'hello',ch,create} {t:'in',s,c} {t:'pick',ch} {t:'again'}
//   room -> player : {t:'welcome',id,room} {t:'full'} {t:'noroom'} {t:'snap',s,fx}
export const SERVER='wss://sbf-rooms.tami-play.workers.dev';
const PUBLIC_SLOTS=8;
export const code4=()=>{const A='ABCDEFGHJKMNPQRSTUVWXYZ23456789';let s='';for(let i=0;i<4;i++)s+=A[Math.floor(Math.random()*A.length)];return s};

export function join(roomId,{ch,create=false,mod=null},{onSnap,onBye,onWelcome}){   // mod: {mod,id} to run in a room this player creates (BossRipperPro mods)
 return new Promise((res,rej)=>{let done=false,ws;
  const fail=e=>{if(!done){done=true;try{ws.close()}catch(_){};rej(e)}};
  try{ws=new WebSocket(SERVER+'/room/'+roomId)}catch(e){fail(new Error('Could not reach the game server'));return}
  const link={room:roomId,ws,
   input(m){if(ws.readyState===1)ws.send(JSON.stringify(m))},
   pick(ch){if(ws.readyState===1)ws.send(JSON.stringify({t:'pick',ch}))},
   again(){if(ws.readyState===1)ws.send(JSON.stringify({t:'again'}))},
   boss(id){if(ws.readyState===1)ws.send(JSON.stringify({t:'boss',id}))},
   close(){done=true;link.closed=true;try{ws.close()}catch(_){}}};
  ws.onopen=()=>ws.send(JSON.stringify(mod?{t:'hello',ch,create,mod:mod.mod,modId:mod.id}:{t:'hello',ch,create}));
  ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(_){return}
   // a room server from before mods answers a mod with a plain welcome: refused here rather than played as the normal game under the mod's name
   if(m.t==='welcome'){if(mod&&create&&!m.mod){fail(new Error('this game server does not run mods yet, so the mod cannot be played online. Play it SOLO for now.'));return}try{onWelcome(m)}catch(e){fail(e);return}if(!done){done=true;res(link)}}
   else if(m.t==='badmod')fail(new Error('The room refused the mod: '+(m.errors||[]).join('; ')));
   else if(m.t==='full')fail(new Error('full'));else if(m.t==='noroom')fail(new Error('no-room'));
   else if(m.t==='snap')onSnap(m)};
  ws.onclose=()=>{if(!done)fail(new Error('Could not reach the game server'));else if(!link.closed)onBye('Connection to the game server was lost')};
  setTimeout(()=>fail(new Error('The game server did not answer')),10000)})}

/* quick play: the first public room with space (a public room opens itself when someone arrives) */
export async function quickPlay(me,handlers,status){
 for(let i=1;i<=PUBLIC_SLOTS;i++){status('Finding a fight… ('+i+')');
  try{return await join('PUB'+i,me,handlers)}catch(e){if(e.message==='full')continue;throw e}}
 throw new Error('Every public fight is full right now')}
