import {serve,sleep} from 'file:///C:/Users/r_jay/.claude/games-polish/burndown-tools/lib.mjs';
import {globSync} from 'node:fs'; import {pathToFileURL} from 'node:url'; import path from 'node:path';
const {chromium} = await import(pathToFileURL(globSync('D:/code/*/.opus-tools/agi_proto/starfighter/node_modules/playwright-core')[0] + '/index.mjs').href);
const ROOT = path.resolve(import.meta.dirname, '../..').replaceAll('\\', '/') + '/';
let BASE=process.argv[2]; if(!BASE){const s=await serve([['/',ROOT]]);BASE=`http://127.0.0.1:${s.address().port}/`;}
let bad=0;
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu']});
const c=await b.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
for(const id of ['beachkeeper','whomp','grabnight','rimriot','ringroll','coconuts','popstackgarden','gembrawl','wordwheel','cairn']){
 const p=await c.newPage();p.on('pageerror',e=>{bad++;console.log(id,'ERR',String(e).slice(0,140));});p.on('response',r=>r.status()>=400&&console.log(id,r.status(),r.url()));
 await p.goto(BASE+'arcade/?at='+id);await sleep(7000);
 const t=await p.evaluate(()=>{const e=document.querySelector('#hubAct');return e&&!e.hidden?e.innerText.replace(/\n/g,' '):null});
 await p.screenshot({path:(process.env.TEMP||'.')+`/s_${id}.png`});let u='-';
 if(t&&/PLAY/.test(t)){await p.tap('#hubAct').catch(()=>{});await sleep(5000);u=p.url().replace(BASE,'')+' '+p.frames().slice(1).map(f=>f.url().replace(BASE,'')).join(',');}
 if(u==='-'||!/PLAY/.test(t||''))bad++;console.log(id,'|',t,'|',u);await p.close();}
console.log(bad?bad+' FAILED':'south-taps ok: all ten machines start their game by a tap');await b.close();process.exit(bad?1:0);
