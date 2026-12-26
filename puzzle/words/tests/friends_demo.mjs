const [pw,url,out]=process.argv.slice(2); const { chromium } = await import(pw);
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--enable-unsafe-swiftshader']}); let bad=0;
const VP=[['up',{width:390,height:780}],['side',{width:844,height:390}]];
async function game(vp,ls){const ctx=await b.newContext({viewport:vp,hasTouch:true,isMobile:true}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e)));
  await p.addInitScript((ls)=>{for(const k in ls)localStorage.setItem('ww_'+k,JSON.stringify(ls[k]));},ls); await p.goto(url); await p.waitForTimeout(2500);
  await p.evaluate(()=>{window.__word.cfg.ai=0; window.__word.start()}); await p.waitForTimeout(2500); return {p,errs,ctx}; }
async function solve(p,n){const ws=await p.evaluate(()=>window.__word.G.lv.words.map(x=>x.w)); for(const w of ws.slice(0,n||ws.length)){await p.keyboard.type(w);await p.keyboard.press('Enter');await p.waitForTimeout(120);} }
for (const [f,vp] of VP) {
  // A natural arrival at level 5
  let {p,errs,ctx}=await game(vp,{level:5}); await solve(p); await p.waitForTimeout(2900); await p.screenshot({path:`${out}_arrive_${f}.png`}); await p.waitForTimeout(2600); await p.screenshot({path:`${out}_settled_${f}.png`});
  const st=await p.evaluate(()=>({fr:window.__word.fr,saved:localStorage.getItem('ww_friends'),plate:document.getElementById('stars').innerText})); console.log(f,'arrival',JSON.stringify(st), errs.length?errs[0]:''); if(st.saved!=='1'||!/NEW FRIEND/.test(st.plate)&&false) {} await ctx.close();
  // B silhouette level 3
  ({p,errs,ctx}=await game(vp,{level:3})); await solve(p); await p.waitForTimeout(5000); await p.screenshot({path:`${out}_sil_${f}.png`}); console.log(f,'sil chres:',await p.evaluate(()=>document.getElementById('chres').textContent), errs.length?errs[0]:''); await ctx.close();
  // C play with 3 friends + perf
  ({p,errs,ctx}=await game(vp,{level:16,friends:3})); const ws=await p.evaluate(()=>window.__word.G.lv.words.map(x=>x.w)); await p.keyboard.type(ws[0]); await p.keyboard.press('Enter'); await p.waitForTimeout(250); await p.screenshot({path:`${out}_play_${f}.png`});
  const perf=async(p)=>p.evaluate(()=>new Promise(r=>{const w=window.__word.world,o=w.frame;let n=0,sum=0;w.frame=function(){const t=performance.now();const q=o.apply(this,arguments);sum+=performance.now()-t;n++;return q;};setTimeout(()=>{w.frame=o;r(sum/Math.max(1,n));},3000);}));
  const t3=await perf(p); await ctx.close(); ({p,errs,ctx}=await game(vp,{level:16,friends:3})); await p.evaluate(()=>{window.__word.fr.n=0;}); const t0=await perf(p); console.log(f,'world.frame ms with 3 friends',t3.toFixed(2),'without',t0.toFixed(2),'diff',(t3-t0).toFixed(2)); await ctx.close();
  // D result with friends already seen
  ({p,errs,ctx}=await game(vp,{level:16,friends:3})); await solve(p); await p.waitForTimeout(5200); await p.screenshot({path:`${out}_have3_${f}.png`}); console.log(f,'have3 fr',JSON.stringify(await p.evaluate(()=>window.__word.fr)), errs.length?errs[0]:''); await ctx.close();
  // E old save: level 16, no friends key
  ({p,errs,ctx}=await game(vp,{level:16})); await solve(p); await p.waitForTimeout(3300); await p.screenshot({path:`${out}_old_${f}.png`}); console.log(f,'old save fr',JSON.stringify(await p.evaluate(()=>window.__word.fr)),'saved',await p.evaluate(()=>localStorage.getItem('ww_friends')), errs.length?errs[0]:''); await ctx.close();
}
await b.close();
