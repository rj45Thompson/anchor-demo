// straight swipes across the 7-letter ring must not grab neighbours: node straight.test.mjs <pw> <url>
const {chromium}=await import(process.argv[2]);const b=await chromium.launch({channel:'chrome'});
const ctx=await b.newContext({viewport:{width:390,height:780},deviceScaleFactor:2,hasTouch:true,isMobile:true});const p=await ctx.newPage();const cdp=await ctx.newCDPSession(p);
const T=(t,pts)=>cdp.send('Input.dispatchTouchEvent',{type:t,touchPoints:pts.map((q,i)=>({x:q.x,y:q.y,id:i}))});
await p.goto(process.argv[3]);await p.evaluate(()=>localStorage.clear());await p.reload();await p.evaluate(()=>{__word.cfg.ai=0});await p.click('#menu button.big');await p.waitForFunction(()=>__word.G);
await p.evaluate(()=>{__word.cfg.ai=0;__word.level=25;__word.start()});await p.waitForTimeout(2600);
const I=await p.evaluate(()=>__word.info());let bad=0,n=0;console.log('letters',I.chars.length);
for(let a=0;a<I.pts.length;a++)for(const k of [2,3]){const c=(a+k)%I.pts.length,A=I.pts[a],B=I.pts[c];n++;
 await T('touchStart',[A]);for(let s=1;s<=20;s++){await T('touchMove',[{x:A.x+(B.x-A.x)*s/20,y:A.y+(B.y-A.y)*s/20}]);await p.waitForTimeout(16)}
 const len=await p.evaluate(()=>__word.info().path.length);await T('touchEnd',[]);await p.waitForTimeout(150);
 if(len!==2){bad++;console.log('FAIL chord',a,'->',c,'grabbed',len)}}
console.log(n,'chords',bad?'FAIL':'ALL OK');await b.close();process.exit(bad?1:0)
