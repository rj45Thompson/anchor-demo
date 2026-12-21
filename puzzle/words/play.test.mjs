// plays full levels with real touch: node play.test.mjs <pw> <url> <outdir> <levels,csv>
import fs from 'node:fs';
const [pw,url,out,lvs]=process.argv.slice(2);const {chromium}=await import(pw);fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({channel:'chrome'});const ctx=await b.newContext({viewport:{width:390,height:780},deviceScaleFactor:2,hasTouch:true,isMobile:true});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
const cdp=await ctx.newCDPSession(p);const T=(t,pts)=>cdp.send('Input.dispatchTouchEvent',{type:t,touchPoints:pts.map((q,i)=>({x:q.x,y:q.y,id:i}))});
await p.goto(url);await p.evaluate(()=>localStorage.clear());await p.reload();
await p.evaluate(()=>{__word.cfg.ai=0});await p.click('#menu button.big');await p.waitForFunction(()=>__word.G);
let bad=0;
for(const n of lvs.split(',').map(Number)){
 await p.evaluate(n=>{__word.cfg.ai=0;__word.level=n;__word.start()},n);await p.waitForTimeout(2600);
 const words=await p.evaluate(()=>__word.G.lv.words.map(w=>w.w));let done=0;
 for(const w of words){const I=await p.evaluate(()=>__word.info());const used=new Set();
  const pts=[...w].map(ch=>{const i=I.chars.findIndex((c,k)=>c===ch&&!used.has(k));used.add(i);return I.pts[i]});
  const {cx,cy}=I.geo;const rp=[pts[0]];for(let i=1;i<pts.length;i++){const a=pts[i-1],q=pts[i];const d=Math.hypot(q.x-a.x,q.y-a.y);if(d>I.geo.sp*1.3){const mx=(a.x+q.x)/2,my=(a.y+q.y)/2;rp.push({x:cx+(mx-cx)*.45,y:cy+(my-cy)*.45})}rp.push(q)}
  await T('touchStart',[pts[0]]);let prev=pts[0];
  for(const q of rp.slice(1)){const s=Math.max(2,Math.round(Math.hypot(q.x-prev.x,q.y-prev.y)/6));for(let k=1;k<=s;k++){await T('touchMove',[{x:prev.x+(q.x-prev.x)*k/s,y:prev.y+(q.y-prev.y)*k/s}]);await p.waitForTimeout(16)}prev=q}
  if(done==Math.floor(words.length/2))await p.screenshot({path:`${out}/play${n}-mid.png`});
  await T('touchEnd',[]);await p.waitForTimeout(900);done++}
 await p.waitForTimeout(1500);const r=await p.evaluate(()=>({over:__word.G.over,found:Object.keys(__word.G.found).length,n:__word.G.lv.words.length,cs:__word.info().geo.cs}));
 await p.screenshot({path:`${out}/play${n}-end.png`});console.log('level',n,JSON.stringify(r));if(!r.over||r.found<r.n)bad++}
console.log('errs',errs);console.log(bad||errs.length?'FAIL':'ALL OK');await b.close();process.exit(bad||errs.length?1:0)
