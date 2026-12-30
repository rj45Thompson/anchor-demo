import {serve,sleep} from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import {globSync} from 'node:fs'; import {pathToFileURL} from 'node:url'; import path from 'node:path';
const {chromium} = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..').replaceAll('\\', '/') + '/';
let BASE=process.argv[2]; if(!BASE){const s=await serve([['/',ROOT]]);BASE=`http://127.0.0.1:${s.address().port}/`;}
const {SPOTS}=await import(pathToFileURL(ROOT+'arcade/places.js').href);
let bad=0;
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu']});
const c=await b.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
for(const id of ['beachkeeper','whomp','grabnight','rimriot','ringroll','coconuts','popstackgarden','gembrawl','wordwheel','cairn','swarmbreak','severance','hellfall','brawler','doom','doommods','bossripperalley','dragrace','emberreach','dday']){
 const p=await c.newPage();p.on('pageerror',e=>{bad++;console.log(id,'ERR',String(e).slice(0,140));});p.on('response',r=>r.status()>=400&&console.log(id,r.status(),r.url()));
 await p.goto(BASE+'arcade/?at='+id);await sleep(7000);
 const me=await p.evaluate(()=>{const m=window.__arcade&&window.__arcade.lobby&&window.__arcade.lobby.me;return m?{x:m.x,z:m.z}:null});const sp=SPOTS.find(s=>(s.at||s.cab.id)===id);const near=me&&sp?Math.hypot(me.x-sp.front.x,me.z-sp.front.z):null;if(near!==null&&near>2){bad++;console.log(id,'arrives',near.toFixed(1),'m from its machine');}
 const t=await p.evaluate(()=>{const e=document.querySelector('#hubAct');return e&&!e.hidden?e.innerText.replace(/\n/g,' '):null});
 await p.screenshot({path:(process.env.TEMP||'.')+`/s_${id}.png`});let u='-';
 if(t&&/PLAY/.test(t)){await p.tap('#hubAct').catch(()=>{});await sleep(5000);u=p.url().replace(BASE,'')+' '+p.frames().slice(1).map(f=>f.url().replace(BASE,'')).join(',');}
 const want=id==='bossripperalley'?/void-titan\//:id==='hellfall'?/^$/:/play\.html\?g=|\/index\.html|\/$/;
 if(id==='hellfall'){const g=await p.evaluate(()=>{const a=document.querySelector('#guestGo');return a?a.href+' target='+a.target:null});u='card:'+g;if(!g||!/hellfall\.online/.test(g)||!/_blank/.test(g)){bad++;console.log(id,'WRONG: no card with a new-tab link to the maker',g);}}
 else if(u!=='-'&&!want.test(u.split(' ')[0])||u==='-'){bad++;console.log(id,'WRONG address after the tap:',u);}
 if(id==='bossripperalley'&&!/void-titan\//.test(u)){bad++;console.log(id,'must open void-titan, opened',u);}
 if(!/PLAY/.test(t||''))bad++;console.log(id,'|',t,'|',u,'| at',near===null?'?':near.toFixed(2)+' m');await p.close();}
const {P4_MACHINES}=await import(pathToFileURL(ROOT+'arcade/p4-map.js').href);   // phase 4: the Lab, Stage and Retro Corner machines too (20 + 17 = 37), with the address of each game checked against the machine's own url
for(const {id} of P4_MACHINES){
 const p=await c.newPage();p.on('pageerror',e=>{bad++;console.log(id,'ERR',String(e).slice(0,140));});p.on('response',r=>r.status()>=400&&console.log(id,r.status(),r.url()));
 await p.goto(BASE+'arcade/?at='+id);await sleep(7000);
 const me=await p.evaluate(()=>{const m=window.__arcade&&window.__arcade.lobby&&window.__arcade.lobby.me;return m?{x:m.x,z:m.z}:null});const sp=SPOTS.find(s=>(s.at||s.cab.id)===id);const near=me&&sp?Math.hypot(me.x-sp.front.x,me.z-sp.front.z):null;if(near===null||near>2){bad++;console.log(id,'arrives',near===null?'?':near.toFixed(1)+' m from its machine');}
 const t=await p.evaluate(()=>{const e=document.querySelector('#hubAct');return e&&!e.hidden?e.innerText.replace(/\n/g,' '):null});let u='-';
 if(t&&/PLAY/.test(t)){await p.tap('#hubAct').catch(()=>{});await sleep(5000);u=p.url().replace(BASE,'')+' '+p.frames().slice(1).map(f=>f.url().replace(BASE,'')).join(',');}
 const seg=sp.cab.url.replace(/^\.\.\//,'');if(u==='-'||!u.includes(seg)){bad++;console.log(id,'WRONG address after the tap (want',seg,'):',u);}
 if(!/PLAY/.test(t||'')){bad++;}console.log(id,'|',t,'|',u,'| at',near===null?'?':near.toFixed(2)+' m');await p.close();}
console.log(bad?bad+' FAILED':'south-taps ok: all 37 machines (20 south and 17 in the Lab, Stage and Retro Corner) start their own game by a tap');await b.close();process.exit(bad?1:0);
