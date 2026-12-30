// full stills of a knock-out in both phone formats, clock paused, with the body's place in the picture (0..1).  node kofilm.mjs <root> <out folder> <tag>
import {chromium} from 'playwright-core';
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';
const [,,root,out,tag]=process.argv;const mt={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.wasm':'application/wasm'};
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]).replace(/\/$/,'/index.html'));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':mt[path.extname(f)]||'application/octet-stream'});r.end(d);}});}).listen(0,'127.0.0.1');await new Promise(r=>srv.on('listening',r));
const B=`http://127.0.0.1:${srv.address().port}/brawler/`;const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu']});
for(const [w,h] of [[390,844],[844,390]]){const p=await (await b.newContext({viewport:{width:w,height:h},hasTouch:true,isMobile:true})).newPage();p.on('pageerror',e=>console.log('ERR',e.message));
await p.clock.install({time:0});await p.clock.pauseAt(100);await p.goto(B+'?autostart=story&intro=0&cloth=0');for(let i=0;i<400;i++){await p.clock.runFor(100);if(await p.evaluate(()=>typeof __suds!=='undefined'&&__suds.mode==='play'))break;}await p.clock.runFor(1500);
for(const [mv,kind] of [['cross','pigeon'],['heavykick','pigeon'],['heavykick','presser']]){
await p.evaluate(([kind,move])=>{const g=__suds.g,C=__suds.core,p=g.players[0];g.fighters.filter(f=>f.team===1).forEach(f=>{f.state='ko';f.hp=0;f.away=true;});g.spawnT=1e9;const x=20;C.enterArea(g,'spin',x);p.x=x;p.z=2.2;p.face=1;p.hp=1e9;p.state='idle';const f=C.spawnForTest(g,kind,x+1.1,2.2);f.face=-1;f.state='idle';f.think=1e9;f.hp=1;window.__f=f;const o=C.spawnForTest(g,'pigeon',x+14,2.2);o.think=1e9;},[kind,mv]);
await p.clock.runFor(1500);await p.evaluate(([move])=>{const g=__suds.g,p=g.players[0];const f=__f;p.x=20;p.z=2.2;p.vx=0;p.face=1;p.state='idle';f.x=21.1;f.z=2.2;f.vx=0;f.face=-1;f.state='idle';f.away=false;f.inv=0;f.think=1e9;g.hitstop=0;f.hp=1;p.buffer={k:'move',move,t:.5,dir:1,dx:0};},[mv]);let hit=0,row=[];
for(let i=0;i<44;i++){await p.clock.runFor(80);const q=await p.evaluate(()=>{const v=__suds.view,s=v.screen(__f.x,.4,__f.z);return [s.x/innerWidth,__f.state,__f.y,v.screen(__suds.g.players[0].x,1,2.2).x/innerWidth];});if(q[1]==='ko'){hit++;row.push(q[0].toFixed(2));if([1,4,8,14,22].includes(hit))await p.screenshot({path:`${out}/ko_${tag}_${w}_${mv}_${kind}_${hit}.png`});if(hit>22)break;}}
console.log(tag,w,mv,kind,'x of body 0..1:',row.join(' '));}
await p.context().close();}
await b.close();process.exit(0);
