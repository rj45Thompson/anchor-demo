// Pop Stack: the INCOMING sign only for rocks that really arrive (28 s untouched in the KIT match: no sign; injected arrivals: the sign with the right block count, on the player and on the second rival). Browser turn line: node puzzle/panel/page_incoming.test.mjs [root]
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
await p.goto(B+'/puzzle/panel/index.html?cb='+Date.now()); await p.waitForTimeout(2500); await p.evaluate(()=>{ const b=document.querySelector('#menu .plate.big'); if(b) b.click(); }); await p.waitForTimeout(1500);
let shown=0, rocks=0, frames=0; const t0=Date.now();
while(Date.now()-t0<28000){ await p.waitForTimeout(100); const r=await p.evaluate(()=>{ const v=window.__view, b0=v.boards()[0], G=window.__pop.P; return { shown: !!(b0.incEl && b0.incEl.style.display!=='none'), rocks: G[0].incoming.length }; }); frames++; if(r.shown) shown++; if(r.rocks) rocks++; }
check(rocks===0,'no rocks reach the player in the first 28 s of the KIT match ('+rocks+' samples with rocks)'); check(shown===0,'no INCOMING sign on the player\'s board while no rocks come ('+shown+' of '+frames+' samples)');
/* the other direction: real rocks must still show the sign, with the right number of blocks (a row of 6 per block): on the player's board, and in a 3-player match on the second rival's board */
async function realRocks(label, players, board, w, h, expect){ const pg=await c.newPage(); await pg.goto(B+'/puzzle/panel/index.html?cb='+Date.now()); await pg.waitForTimeout(2500);
 await pg.evaluate((n)=>{ const b=[...document.querySelectorAll('#menu button')].find(x=>x.textContent.trim()===n+'P'); if(b) b.click(); }, players); await pg.waitForTimeout(300); await pg.evaluate(()=>{ const b=document.querySelector('#menu .plate.big'); if(b) b.click(); }); await pg.waitForTimeout(1500);
 await pg.evaluate(([bd,w,h])=>{ const C=window.PanelCore, so=C.step; let done=0; C.step=function(G){ if(!done){ done=1; G.players[bd].incoming.push({w,h}); G.players[bd].rocksIn=(G.players[bd].rocksIn||0)+w*h; } return so.apply(this,arguments); }; },[board,w,h]); await pg.waitForTimeout(400);
 const r=await pg.evaluate((bd)=>{ const b=window.__view.boards()[bd]; return { show:b.show||0, shown: !!(b.incEl && b.incEl.style.display!=='none') }; }, board); check(r.shown && r.show===expect, label+': the sign shows '+expect+' block(s) (shown '+r.shown+', blocks '+r.show+')'); await pg.close(); }
await realRocks('real rocks on the player (12 cells)',1,0,6,2,2); await realRocks('real rocks on the second rival in a 3-player match (18 cells)',3,2,6,3,3);
await b.close(); srv.close(); console.log(bad?bad+' FAILED':'all ok'); process.exitCode=bad?1:0;
