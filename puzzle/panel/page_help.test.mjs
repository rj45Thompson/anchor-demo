// Pop Stack on a phone: after a swap by touch the help line moves on from 'Tap between two blocks to swap them'. Run in the browser turn line: node puzzle/panel/page_help.test.mjs [root]
import { chromium } from 'file:///D:/code/Tami/.opus-tools/agi_proto/starfighter/node_modules/playwright-core/index.mjs';
import { createServer } from 'http'; import fs from 'fs'; import path from 'path';
const root=process.argv[2]||path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1')),'..','..'); const PFX='x';
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.glb':'model/gltf-binary','.mp3':'audio/mpeg','.woff2':'font/woff2'};
const srv=createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]); let f=path.join(root,u);if(/[\\/]$/.test(f))f+='index.html';fs.readFile(f,(e,d)=>{if(e){r.statusCode=404;r.end();return}r.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');r.end(d)})}).listen(0,'127.0.0.1');
await new Promise(r=>srv.once('listening',r)); const B='http://127.0.0.1:'+srv.address().port;
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const out='D:/code/anchor-demo/puzzle/_shots/', res={};

let bad=0; const check=(ok,w)=>{ if(!ok){bad++; console.log('FAIL',w);} else console.log('ok  ',w); };
const c=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}); const p=await c.newPage();
await p.goto(B+'/puzzle/panel/index.html?cb='+Date.now()); await p.waitForTimeout(2500); await p.evaluate(()=>{ const b=document.querySelector('#menu .plate.big'); if(b) b.click(); }); await p.waitForTimeout(2500);
const before=await p.evaluate(()=>document.querySelector('.coach').textContent);
const r=await p.evaluate(async()=>{ const C=window.PanelCore; let ok=0; const orig=C.swap; C.swap=function(){ const v=orig.apply(this,arguments); if(v) ok++; return v; }; const cv=document.querySelector('canvas'); for(let i=0;i<60&&!ok;i++){ const x=innerWidth*(.2+.6*((i*37)%100)/100), y=innerHeight*(.45+.2*((i*53)%100)/100); cv.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',pointerId:5,clientX:x,clientY:y,bubbles:true,isPrimary:true})); window.dispatchEvent(new PointerEvent('pointerup',{pointerType:'touch',pointerId:5,bubbles:true})); await new Promise(q=>setTimeout(q,60)); } await new Promise(q=>setTimeout(q,300)); return { swaps:ok, text:document.querySelector('.coach').textContent }; });
check(r.swaps>0,'a touch tap made a swap ('+r.swaps+')'); check(/swap them/.test(before),'the help line first says to swap ("'+before+'")'); check(r.text!==before && !/swap them/.test(r.text),'after a swap the help line moves on ("'+r.text+'")');
await b.close(); srv.close(); console.log(bad?bad+' FAILED':'all ok'); process.exitCode=bad?1:0;
