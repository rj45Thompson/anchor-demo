// camera.js (UC-SBF27): the fit, the margins, the bounds clamp, the critically damped smoothing (no overshoot), the hard edge, the caps.
import {fitFrame, fitAxis, spring, createFrameRig, CAMCFG} from './camera.js';
// fight-head-under-bar: on a short screen the head's top lands under the boss bar; taller screens keep headShare
{const {headShareFor}=await import('./camera.js'),top=(s,h)=>(1-s)/2*h;
 if(!(top(headShareFor(42,400),400)>=46-1e-9))throw new Error('fight-head-under-bar: the head is not under the bar at 800x400');
 if(headShareFor(42,640)!==CAMCFG.headShare)throw new Error('fight-head-under-bar: a tall screen changed');
 if(headShareFor(0,400)!==CAMCFG.headShare)throw new Error('fight-head-under-bar: no bar must keep headShare')}
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL camera:',m)}};
const tX=Math.tan(22.5*Math.PI/180)*2,tV=Math.tan(22.5*Math.PI/180);   // a 45 degree fov on a 2:1 screen (the 1280x640 desktop)
const base={tX,tV,dMin:10,dMax:40};
// where a point lands on screen, in -1..1 (x) and -1..1 (y), for a pose
const ndc=(p,f)=>[(p.x-f.cx)/((f.d-p.z)*tX),(p.y-f.cy)/((f.d-p.z)*tV)];
const inside=(P,f,mx,mt,mb)=>P.every(p=>{const [u,v]=ndc(p,f);return Math.abs(u)<=1-2*mx+1e-9&&v<=1-2*mt+1e-9&&v>=-(1-2*mb)-1e-9});
const pt=(x,y,z=0,w=1)=>({x,y,z,w});

// 1. UC-SBF27 1: fit with the margin: two heroes far apart, every point lands inside the 12 % / 15 % margins, and one of them on it (tight)
{const P=[pt(-9,0),pt(-9,1.7),pt(9,0),pt(9,1.7)],f=fitFrame(P,base);
 ok(inside(P,f,CAMCFG.margin,CAMCFG.marginTop,CAMCFG.margin),'spread heroes are inside the margins');
 const u=Math.max(...P.map(p=>Math.abs(ndc(p,f)[0])));ok(Math.abs(u-(1-2*CAMCFG.margin))<1e-6,'the fit is tight: the widest hero sits on the margin ('+u.toFixed(4)+')');
 ok(Math.abs(f.cx)<1e-9,'a symmetric pair is centred')}
// 2. closing in zooms in; spreading zooms out
{const near=fitFrame([pt(-1,0),pt(1,1.7)],base),far=fitFrame([pt(-12,0),pt(12,1.7)],base);ok(near.d===base.dMin,'a close pair zooms in to the minimum');ok(far.d>near.d+5,'a spread pair zooms out')}
// 3. a hero high in the air: the frame rises and grows, and he is in it
{const P=[pt(0,0),pt(0,1.7),pt(3,12),pt(3,13.7)],f=fitFrame(P,base);ok(inside(P,f,CAMCFG.margin,CAMCFG.marginTop,CAMCFG.margin),'a high jumper is in frame');ok(f.cy>4,'the frame rises for him')}
// 4. a far point (the boss head at z = -18) needs less zoom than the same point on the plane (perspective)
{const a=fitAxis([pt(0,0),pt(0,14)],'y',tV,1,1),b=fitAxis([pt(0,0),pt(0,14,-18)],'y',tV,1,1);ok(b<a,'a point behind the plane needs less distance')}
// 5. weights: a weight-0 point does not pull the centre, but stays in frame
{const P=[pt(-2,0),pt(2,0),{...pt(0,13,-18),w:0}],f=fitFrame(P,base);ok(inside(P,f,CAMCFG.margin,CAMCFG.marginTop,CAMCFG.margin),'the boss head is in frame');ok(Math.abs(f.cx)<1e-9,'and does not pull x')}
// 6. the lead: it moves the centre toward the motion, but never pushes a hero out
{const P=[pt(-4,0),pt(4,1.7)],a=fitFrame(P,base),b=fitFrame(P,{...base,lead:[1,0]}),c=fitFrame(P,{...base,lead:[50,0]});
 ok(b.cx>a.cx,'the lead moves the frame toward the motion');ok(inside(P,c,CAMCFG.margin,CAMCFG.marginTop,CAMCFG.margin),'a huge lead is clamped: nobody leaves')}
// 7. UC-SBF27 3: the clamp to the bounds: the frame never shows past them, and their size caps the distance
{const B={x0:-22,x1:22,y0:-12,y1:20},P=[pt(20,0),pt(20,1.7),pt(-3,0)],f=fitFrame(P,{...base,bounds:B});
 ok(f.cx+f.d*tX<=B.x1+1e-9&&f.cx-f.d*tX>=B.x0-1e-9,'the frame stays inside the side blast zones');ok(f.cy+f.d*tV<=B.y1+1e-9&&f.cy-f.d*tV>=B.y0-1e-9,'and inside the top and bottom');
 const g=fitFrame([pt(-21,0),pt(21,19)],{...base,dMax:99,bounds:B});ok(g.d<=Math.min(22/tX,16/tV)+1e-9,'the bounds cap the zoom-out')}
// 8. UC-SBF27 2: the spring is critically damped: from rest toward a still goal it never overshoots, at any frame step
for(const dt of [1/240,1/60,1/30,.1]){const s={x:0,v:0};let over=false,mono=true,prev=0;for(let i=0;i<4/dt;i++){const x=spring(s,10,3,dt);if(x>10+1e-9)over=true;if(x<prev-1e-12)mono=false;prev=x}
 ok(!over,'no overshoot at dt '+dt);ok(mono,'monotone at dt '+dt);ok(Math.abs(prev-10)<.05,'it arrives at dt '+dt+' ('+prev.toFixed(3)+')')}
// moving toward the goal fast: still never past it
{const s={x:0,v:80};let over=false;for(let i=0;i<300;i++)if(spring(s,10,3,1/60)>10+1e-9)over=true;ok(!over,'a fast approach does not cross the goal')}
// 9. UC-SBF27 2a: the speed cap
{const s={x:0,v:0};let maxStep=0,prev=0;for(let i=0;i<120;i++){const x=spring(s,100,20,1/60,5);maxStep=Math.max(maxStep,x-prev);prev=x}ok(maxStep<=5/60+1e-9,'the pan speed is capped ('+(maxStep*60).toFixed(2)+'/s)')}
// 10. the rig: zooming out is faster than zooming in, and a launched hero stays in the hard frame on every frame
{const r=createFrameRig(),P0=[pt(-1,0),pt(1,1.7)],P1=[pt(-12,0),pt(12,1.7)];r.step(P0,base,1/60);
 let tOut=0;for(;tOut<10;tOut+=1/60){const f=r.step(P1,base,1/60);if(Math.abs(f.d-f.goal.d)<.05)break}
 let tIn=0;for(;tIn<10;tIn+=1/60){const f=r.step(P0,base,1/60);if(Math.abs(f.d-f.goal.d)<.05)break}
 ok(tOut<tIn,'zoom out ('+tOut.toFixed(2)+' s) is faster than zoom in ('+tIn.toFixed(2)+' s)')}
{const r=createFrameRig();let x=0,vx=30,y=0,vy=18,bad=0;r.step([pt(0,0),pt(0,1.7),pt(-3,0)],base,1/60);
 for(let i=0;i<90;i++){x+=vx/60;y+=vy/60;vy-=20/60;const P=[pt(x,y),pt(x,y+1.7),pt(-3,0)],f=r.step(P,base,1/60);if(!inside(P,f,.015,.015,.015)&&f.d<base.dMax-1e-9)bad++}
 ok(bad===0,'a launched hero stays at least 1.5 % inside the screen on every frame ('+bad+' frames out; the hard edge aims at 3 %, its push has a capped acceleration)')}
// 11. smooth: a still scene settles and stops moving (no jitter: the second difference dies away)
{const r=createFrameRig(),P=[pt(-5,0),pt(6,1.7),{...pt(0,13,-18),w:0}];const xs=[];r.reset({cx:3,cy:9,d:22});for(let i=0;i<600;i++)xs.push(r.step(P,base,1/60));
 const j=xs.slice(-60).map((f,i,a)=>i<2?0:Math.abs(f.cx-2*a[i-1].cx+a[i-2].cx)+Math.abs(f.d-2*a[i-1].d+a[i-2].d));ok(Math.max(...j)<1e-6,'a still scene settles (max 2nd diff '+Math.max(...j).toExponential(1)+')')}
// 12. a fighter who appears at once (a respawn pad high up): no cut (each frame moves at most the hard rate), and he is in the hard frame within .3 s
{const r=createFrameRig(),P0=[pt(-3,0),pt(-3,1.7),pt(3,0),pt(3,1.7)];r.reset(fitFrame(P0,base));let prev=r.step(P0,base,1/60),maxMove=0,inAt=null;
 const P1=[...P0,pt(9,14),pt(9,15.7)];for(let i=1;i<=60;i++){const f=r.step(P1,base,1/60);maxMove=Math.max(maxMove,Math.abs(f.cx-prev.cx),Math.abs(f.cy-prev.cy),Math.abs(f.d-prev.d));prev=f;if(inAt===null&&inside(P1,f,.03,.03,.03))inAt=i/60}
 ok(maxMove<=(CAMCFG.hardRate+Math.max(CAMCFG.panMax,CAMCFG.zoomMax))/60+1e-9,'a respawn is glided to, not cut to (largest move '+maxMove.toFixed(3)+' per frame)');ok(inAt!==null&&inAt<=.3,'and he is in frame by '+inAt+' s')}
// 13. the boss head's own share: it may sit nearer the top than a hero, so it costs less zoom
{const H={...pt(0,16,-18,0),s:CAMCFG.headShare},a=fitFrame([pt(0,0),pt(0,1.7),{...H,s:undefined}],base),b=fitFrame([pt(0,0),pt(0,1.7),H],base);ok(b.d<a.d,'the head share zooms out less ('+b.d.toFixed(2)+' < '+a.d.toFixed(2)+')');
 const [,v]=ndc(H,b);ok(v<=CAMCFG.headShare+1e-9,'and the head is still in frame ('+v.toFixed(3)+')')}
console.log(fails?fails+' camera checks FAILED':'PASS camera: fit + margin, zoom in/out, high jump, perspective, weights, lead clamp, bounds clamp, no overshoot x4, speed cap, out faster than in, hard edge, settles, respawn glide, head share');
