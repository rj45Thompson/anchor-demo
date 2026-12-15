// The lobby hub's server rules (server/lobby.js): shard cap, walking bounds, party invites by standing close, leaving, the match queue's
// grouping (parties never split, full groups go at once, part groups after the wait), PLAY NOW, and the Durable Object's message path.
import {createLobby,SHARD_CAP,PARTY_MAX,STREET,QUEUE_WAIT,INVITE_TTL,cleanName,matchCode} from './lobby.js';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL lobby:',m)}};
const seq=()=>{let i=0;return()=>((i++*0.6180339)%1)};
const near=(L,ids,x=0,z=0)=>ids.forEach((id,k)=>L.move(id,{x:x+k*.5,z,f:0,m:0}));
const msgs=(L,to,t)=>L.drain().filter(o=>(o.to===to||o.to==='*')&&(!t||o.m.t===t)).map(o=>o.m);

// shard cap
{const L=createLobby({rnd:seq()});for(let i=0;i<SHARD_CAP;i++)ok(L.join(null,{name:'p'+i,ch:i%22})!=null,'join '+i+' fits');
 ok(L.join(null,{name:'late'})===null,'the '+(SHARD_CAP+1)+'th player is refused (shard full)');ok(L.size===SHARD_CAP,'size stays at the cap');
 L.leave(3);ok(L.join(null,{name:'late'})!=null,'a seat frees when someone leaves')}
// walking: positions clamp to the hub, junk is ignored, names are cleaned
{const L=createLobby({rnd:seq()});const a=L.join(null,{name:'<b>Zed</b>',ch:999});
 L.move(a,{x:100,z:0,f:1,m:1});const p=L.players.get(a);ok(p.x===STREET.x&&p.z===0,'walking off the street stops at its edge');ok(p.m===1,'moving flag kept');
 L.move(a,{x:NaN,z:1});ok(p.x===STREET.x,'a NaN position is ignored');
 ok(p.name==='bZedb','name stripped of markup: '+p.name);ok(p.ch===21,'hero clamped to the roster');ok(cleanName('   ')==='Hunter','empty name gets a default');L.rename(a,'Nova Q');ok(p.name==='Nova Q','rename');
 ok(/^M[A-Z2-9]{4}$/.test(matchCode()),'match room codes fit the room server pattern')}
// party invite needs closeness, accept joins, leaving shrinks the party and hands the lead on
{const L=createLobby({rnd:seq()});const a=L.join(null,{name:'A'}),b=L.join(null,{name:'B'}),c=L.join(null,{name:'C'});
 L.move(a,{x:-10,z:0});L.move(b,{x:10,z:0});L.drain();
 ok(L.invite(a,b,0)==='too-far','an invite from across the hub is refused');ok(msgs(L,a,'note')[0].msg.includes('Walk up'),'the inviter is told to walk closer');
 near(L,[a,b]);ok(L.invite(a,b,0)==='ok','standing close, the invite goes out');const inv=msgs(L,b,'invite');ok(inv.length===1&&inv[0].from===a&&inv[0].name==='A','B receives the invite with A\'s name');
 ok(L.accept(b,a,1)==='ok','B accepts');ok(L.players.get(a).party===L.players.get(b).party,'A and B share a party');
 ok(L.accept(b,a,1)==='no-invite','an invite cannot be used twice');
 const pt=L.parties.get(L.players.get(a).party);ok(pt.leader===a&&pt.members.length===2,'A leads a party of two');
 ok(L.invite(a,b,2)==='same-party','inviting a party member again is refused');
 near(L,[a,c]);L.invite(c,a,3);ok(L.accept(a,c,INVITE_TTL+10)==='no-invite','an invite lapses after its time');
 L.leave(a);const pt2=L.parties.get(L.players.get(b).party);ok(pt2.leader===b&&pt2.members.length===1,'when the leader leaves the lobby, the lead passes on');
 ok(![...L.parties.values()].some(p=>p.members.includes(a)),'a player who left is in no party')}
// party cap and leaving a party
{const L=createLobby({rnd:seq()});const ids=[...Array(PARTY_MAX+1)].map((_,i)=>L.join(null,{name:'P'+i}));near(L,ids);
 for(let i=1;i<PARTY_MAX;i++){L.invite(ids[0],ids[i],0);L.accept(ids[i],ids[0],0)}
 ok(L.parties.get(L.players.get(ids[0]).party).members.length===PARTY_MAX,'a party fills to '+PARTY_MAX);
 ok(L.invite(ids[0],ids[PARTY_MAX],0)==='party-full','a full party cannot invite');
 L.leaveParty(ids[2]);ok(L.parties.get(L.players.get(ids[0]).party).members.length===PARTY_MAX-1,'leaving the party shrinks it');
 ok(L.parties.get(L.players.get(ids[2]).party).members.length===1,'the leaver is in a party of one')}
// matchmaking: grouping
{const L=createLobby({rnd:seq()});const ids=[...Array(7)].map((_,i)=>L.join(null,{name:'Q'+i}));
 // a party of 3 and four solos queue; 3+1+1 = 5 goes at once, the other two wait
 near(L,ids.slice(0,3));L.invite(ids[0],ids[1],0);L.accept(ids[1],ids[0],0);L.invite(ids[0],ids[2],0);L.accept(ids[2],ids[0],0);L.drain();
 ok(L.queue(ids[1],0)==='not-leader','only the leader can queue');
 L.queue(ids[0],0);for(const i of ids.slice(3))L.queue(i,1);
 let g=L.tick(1.5);ok(g.length===1&&g[0].ids.length===5,'a full group of five launches at once ('+g.map(x=>x.ids.length)+')');
 ok(ids.slice(0,3).every(i=>g[0].ids.includes(i)),'the party of three is kept together');
 const sent=L.drain().filter(o=>o.m.t==='match');ok(sent.length===5&&new Set(sent.map(o=>o.m.room)).size===1,'all five get the same room');
 const rest=ids.slice(3).filter(i=>!g[0].ids.includes(i));ok(rest.length===2,'two solos still waiting');
 ok(L.tick(1+QUEUE_WAIT-0.5).length===0,'a part group waits for more players');
 g=L.tick(1+QUEUE_WAIT);ok(g.length===1&&g[0].ids.length===2&&rest.every(i=>g[0].ids.includes(i)),'after the wait the two go together');
 ok(L.tick(100).length===0,'nobody is matched twice')}
// a party is never split: 4 + 4 + 1 make two groups (4+1 and 4)
{const L=createLobby({rnd:seq()});const ids=[...Array(9)].map((_,i)=>L.join(null,{name:'R'+i}));
 for(const lead of [0,4]){near(L,ids.slice(lead,lead+4));for(let k=1;k<4;k++){L.invite(ids[lead],ids[lead+k],0);L.accept(ids[lead+k],ids[lead],0)}}
 L.queue(ids[0],0);L.queue(ids[4],0);L.queue(ids[8],0);
 const g=L.tick(QUEUE_WAIT);ok(g.length===2,'two groups');ok(g.every(x=>x.ids.length<=PARTY_MAX),'no group over '+PARTY_MAX);
 for(const lead of [0,4])ok(g.some(x=>ids.slice(lead,lead+4).every(i=>x.ids.includes(i))),'party at '+lead+' stays whole')}
// unqueue, a change of party stops the search, PLAY NOW goes alone at once
{const L=createLobby({rnd:seq()});const a=L.join(null,{name:'A'}),b=L.join(null,{name:'B'}),c=L.join(null,{name:'C'});
 L.queue(a,0);L.unqueue(a);ok(L.tick(50).length===0,'an unqueued player is not matched');
 L.queue(a,0);near(L,[a,b]);L.invite(a,b,0);L.accept(b,a,0);ok(L.parties.get(L.players.get(a).party).queued===null,'a new member stops the party search');
 L.queue(a,0);L.leave(b);ok(L.parties.get(L.players.get(a).party).queued===null,'a member leaving stops the search');
 L.drain();const r=L.now(c);ok(r&&r.ids.length===1&&r.ids[0]===c,'PLAY NOW sends a solo player to a fight at once');
 ok(msgs(L,c,'match').length===1,'the solo player gets the match message');
 L.queue(c,0);ok(L.tick(99).length===0,'a player already sent to a fight is not queued again')}
// state snapshot carries what the clients draw
{const L=createLobby({rnd:seq()});const a=L.join(null,{name:'A',ch:4});L.queue(a,10);const s=L.state(13);
 ok(s.p.length===1&&s.p[0][1]==='A'&&s.p[0][2]===4,'state lists the player with name and hero');ok(s.pt[0][3]===3,'state shows the seconds a party has searched');ok(!L.dirty,'state clears dirty')}
// the Durable Object's message path (worker.js Lobby) with fake sockets
{const made=[];globalThis.WebSocketPair=class{constructor(){const a={sent:[],l:{},addEventListener(k,f){this.l[k]=f},accept(){},send(m){this.sent.push(JSON.parse(m))},close(){this.closed=true}};made.push(a);return {0:{},1:a}}};
 const OldResp=globalThis.Response;globalThis.Response=class{constructor(b,o){this.o=o}};
 const {Lobby}=await import('./worker.js');const D=new Lobby({},{});const socks=[];
 for(let i=0;i<2;i++){await D.fetch({url:'http://x/lobby/L1'});const ws=made.at(-1);socks.push(ws);ws.l.message({data:JSON.stringify({t:'hello',name:'S'+i,ch:i})})}
 ok(socks.every(w=>w.sent.some(m=>m.t==='lwelcome')),'both sockets are welcomed');
 const [A,B]=socks,idA=A.sent.find(m=>m.t==='lwelcome').id,idB=B.sent.find(m=>m.t==='lwelcome').id;
 A.l.message({data:JSON.stringify({t:'pos',x:0,z:0})});B.l.message({data:JSON.stringify({t:'pos',x:1,z:0})});
 A.l.message({data:JSON.stringify({t:'invite',to:idB})});ok(B.sent.some(m=>m.t==='invite'&&m.from===idA),'invite reaches B through the object');
 B.l.message({data:JSON.stringify({t:'accept',from:idA})});A.l.message({data:JSON.stringify({t:'now'})});
 ok(A.sent.some(m=>m.t==='match')&&B.sent.some(m=>m.t==='match'),'PLAY NOW from the leader sends both to one room');
 D.tick();ok(A.sent.some(m=>m.t==='state'),'the tick sends state');
 B.l.close();ok(D.L.size===1,'a closed socket leaves the lobby');A.l.close();ok(!D.timer,'the empty lobby stops ticking');
 globalThis.Response=OldResp}
if(!fails)// a party comes back together after its matched fight
{const M=createLobby({rnd:Math.random}),a=M.join(null,{name:'A'},0),b=M.join(null,{name:'B'},0);const pa=M.players.get(a),pb=M.players.get(b);M.move(a,{x:0,z:0});M.move(b,{x:1,z:0});M.invite(a,b,0);M.accept(b,a,0);M.drain();M.now(a);
 const tk=M.drain().filter(o=>o.m.t==='match').map(o=>o.m.ticket);ok(tk.length===2&&tk[0]&&tk[0]===tk[1],'both members get the same ticket');M.leave(a);M.leave(b);
 const a2=M.join(null,{name:'A',party:tk[0]},60),b2=M.join(null,{name:'B',party:tk[0]},61),c=M.join(null,{name:'C',party:'nope'},62);
 ok(M.players.get(a2).party===M.players.get(b2).party,'and are one party again');ok(M.players.get(c).party!==M.players.get(a2).party,'a wrong ticket joins nobody')}
console.log('PASS lobby: shard cap, walk bounds, invite by closeness, party cap/leave, grouping (parties whole, full at once, part after wait), PLAY NOW, DO message path');
process.exitCode=fails?1:0;
