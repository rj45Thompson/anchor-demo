// Hit-warning probe (grader / test entrance). Pure: no DOM. It records, for every hit a hero takes, how long the warning had been visible before the hit.
// lead is in REAL seconds (the world clock runs at WORLD_SPEED of real time: b.st and a mob's wind-up are world seconds, so divided by it).
// lead (s): boss move = time since its tell began (b.st); projectile = time since it was first seen; mob = its full wind-up; a slam ring = 1 s.
// A hit is "warned" when lead >= WARN_MIN. Needs sim.js source text (for the move name of the line that dealt the hit) and sim.js's MOB table.
export const WARN_MIN=.6;
export function makeProbe(srcText,MOB,WORLD_SPEED=.48){
 const SRC=srcText.split('\n'),seen=new WeakMap(),hits=[];
 const label=n=>{for(let i=n-1;i>=0;i--){const L=SRC[i]||'';const m=L.match(/^\s*(\w+):\{(?:sig:|w:\d|n:'[^']+',run)/);if(m)return 'move:'+m[1];const f=L.match(/^(?:export )?function (\w+)/);if(f)return 'fn:'+f[1]}return 'L'+n};
 const onHit=(S,h,d,stack)=>{let ln=0;for(const f of String(stack).split('\n').slice(2)){const m=f.match(/sim\.js[^:\n]*:(\d+):/);if(m){ln=+m[1];break}}
  const b=S.boss,lab=label(ln);let lead,kind;
  if(lab.startsWith('move:')){kind='boss move';lead=b.st/(S.pace??WORLD_SPEED)}
  else{let pk=null,pa=null;for(let i=ln-1;i>=Math.max(0,ln-7)&&!pk&&!pa;i--){const L=SRC[i]||'';let m;if(m=L.match(/p\.ai==='(\w+)'/))pa=m[1];else if(m=L.match(/p\.k==='(\w+)'/))pk=m[1]}   // the line that dealt the hit names its shot kind: pick that one (a wave and a bolt can be side by side)
   let best=null,bd=9;for(const p of S.projs||[]){if(pa&&p.ai!==pa||pk&&p.k!==pk)continue;const yReq=!pa&&!pk||/h\.y\+1\.3-p\.y/.test(SRC[ln-1]||''),inWin=yReq?Math.abs(p.x-h.x)<.7&&Math.abs(h.y+1.3-p.y)<1.3:Math.abs(p.x-h.x)<1.4,dd=(pa||pk?Math.abs(p.x-h.x):Math.hypot(p.x-h.x,(p.y-(h.y+1.3))*.8))+(inWin?-100-10*(p.age||0):0);if(dd<bd||best===null){bd=dd;best=p}}   // the shot that reached him: inside the hit window, the oldest   // the shot that reached the hero's chest (columns of bolts: the nearest in 2D, not the nearest in x)
   let bm=null,bmd=9;for(const m of S.mobs||[]){const dd=Math.abs(m.x-h.x);if(dd<bmd){bmd=dd;bm=m}}
   if(/m\.wind/.test(SRC[ln-1]||'')&&bm){kind='helper (mob)';lead=MOB[bm.k].wind/(S.pace??WORLD_SPEED)}
   else if(best&&(bd<2||pa||pk||bd<-90)){kind='projectile '+(best.k||best.ai||'')+(best.wn?' (ring after a slam)':'');lead=best.wn?1/(S.pace??WORLD_SPEED):(best.age!=null?best.age:S.t-(seen.get(best)??S.t));if(best.ai==='fall'||best.ai==='hoop')lead=Math.max(lead,b.st/(S.pace??WORLD_SPEED))}   // falling feathers (gold lanes) and halo rings (the ring tell) are announced from the start of the move
   else{kind='other';lead=b.st/(S.pace??WORLD_SPEED)}}
  hits.push({t:+S.t.toFixed(2),hero:h.id,dmg:d,kind,src:lab,lead:+lead.toFixed(2),warned:lead>=WARN_MIN})};
 const tick=S=>{for(const p of S.projs||[])if(!seen.has(p))seen.set(p,S.t)};   // call once per step: first-seen time of each projectile
 return {hits,onHit,tick,summary:()=>({hits:hits.length,unwarned:hits.filter(x=>!x.warned).length})};
}
