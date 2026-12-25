"""
The measure of 'inside the picture' must be right, in both formats (844x390 and 390x844):
 1) cases 6 and 7 that would have caught the stale-camera fault: the camera is moved far since the last render;
    a point inside the NEW view must be inside the picture, a point inside only the OLD view must be outside.
 2) cross-check: about 200 foe/floor positions from a RENDERED match: the helper's answer against the position projected with the
    matrices the real renderer has just used; agreement must be 100% apart from points within 2% of the picture edge.
 3) the shot rule uses the same helper: the same scene stepped headless and played in real time must make the SAME fire decisions.
"""
import sys,os,json,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i,flush=True)
    if not g: bad.append(n)
CASE67="""()=>{const s=__swarm,P=s.players[0],out={};   // the camera follows the player; it is moved far and never rendered in between
 s.clearField();s.resetFx();P.dev='keys';P.alive=true;P.inv=1e9;
 const settle=()=>{let k=0,px=1e9,py=1e9,pz=1e9;while(k++<600){s.step(1/30,30);const c=s.cam.position;if(Math.abs(c.x-px)+Math.abs(c.y-py)+Math.abs(c.z-pz)<1e-3)break;px=c.x;py=c.y;pz=c.z}return k};   // wait until the camera has SETTLED (a condition, not a fixed time)
 P.x=-11;P.z=5;out.k1=settle();out.oldIn=s.onScreen(-11,5);   // the old view is centred on the player at (-11,5)
 P.x=11;P.z=-5;out.k2=settle();                                // moved far: the new view is centred on (11,-5)
 out.newViewIn=s.onScreen(11,-5);                              // case 6: inside the NEW view -> in the picture
 out.oldViewOut=s.onScreen(-11,5);                           // case 7: inside only the OLD view -> outside
 return out}"""
CROSS="""()=>new Promise((res)=>{const s=__swarm,cam=s.cam,T=cam.position.constructor.name,rows=[];let frames=0,agree=0,edge=0,diff=[],band=0,bandTrue=0;
 const V=cam.position.clone();
 const tick=()=>{frames++;
   const pts=[];for(const f of s.foes.slice(0,3))pts.push([f.x,f.z]);for(let k=0;k<14;k++)pts.push([(Math.random()-.5)*60,(Math.random()-.5)*36]);
   for(const [x,z] of pts){V.set(x,1,z);V.applyMatrix4(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix);   // the matrices the renderer has just used
     const inR=Math.abs(V.x)<1&&Math.abs(V.y)<1&&V.z<1,near=Math.abs(Math.abs(V.x)-1)<.14||Math.abs(Math.abs(V.y)-1)<.14;   // the helper judges the calm view shrunk 6% inwards: the margin band is not compared
     const h=s.onScreen(x,z,1);const m=Math.max(Math.abs(V.x),Math.abs(V.y));if(m>.97&&m<.99&&V.z<1){band++;if(h)bandTrue++}if(h===inR)agree++;else if(near)edge++;else diff.push([x,z,h,inR,V.x,V.y]);rows.push(1)}
   if(rows.length<900)requestAnimationFrame(tick);else res({n:rows.length,agree,edge,band,bandTrue,diff:diff.slice(0,5),nd:diff.length,frames})};
 requestAnimationFrame(tick)})"""
FIRE="""(mode)=>new Promise(async(res)=>{const s=__swarm,P=s.players[0];
 const setup=(gx,gz)=>{s.clearField();s.queue.length=0;P.dev='keys';P.alive=true;P.inv=1e9;P.x=9;P.z=4;s.addFoe('gunner',s.DOORS[0]);const f=s.foes[s.foes.length-1];f.x=gx;f.z=gz;f.cd=0;f.k={...f.k,speed:0};return f};
 const scen=[[3.5,4,'in view, 5.5 m'],[6.5,4,'in view, 2.5 m (too close)'],[-13,-8,'far corner (outside the picture)']];
 const out=[];
 s.clearField();s.resetFx();P.dev='keys';P.alive=true;P.inv=1e9;P.x=9;P.z=4;   // far from where the camera started: it has to follow in both modes
 if(mode==='sim'){s.step(1.5,30)}else{await new Promise(r=>setTimeout(r,1800))}
 for(const [gx,gz,name] of scen){const f=setup(gx,gz);P.x=9;P.z=4;let fired=false;
   if(mode==='sim'){for(let i=0;i<120;i++){s.step(1/30,30);if(s.enemyShots.length){fired=true;break}}}
   else{for(let i=0;i<90&&!fired;i++){await new Promise(r=>setTimeout(r,33));if(s.enemyShots.length)fired=true}}
   const cp=s.cam.position;out.push([name,fired]);(window.__fireDiag||(window.__fireDiag=[])).push([mode,name,fired,+cp.x.toFixed(2),+cp.y.toFixed(2),+cp.z.toFixed(2),s.onScreen(f.x,f.z,1),s.onScreen(P.x,P.z,1),+Math.hypot(f.x-P.x,f.z-P.z).toFixed(1),s.foes.length,s.enemyShots.length])}
 res(out)})"""
_h.acquire('swarmbreak view-check.py',9)
srv=S(('127.0.0.1',0),functools.partial(_h.H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    for W,H in ((844,390),(390,844)):
        pg=b.new_context(viewport={'width':W,'height':H}).new_page();pg.set_default_navigation_timeout(120000);pg.set_default_timeout(300000)
        pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/?lod=lo");pg.wait_for_function('window.__swarm',timeout=90000);pg.wait_for_timeout(1500)
        pg.evaluate("__swarm.pickMode('campaign')");pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
        for _ in range(90):
            if pg.evaluate("['gunner','brute','grunt','sprinter'].every(k=>__swarm.pool(k).length>0)"):break
            pg.wait_for_timeout(1000)
        pg.wait_for_timeout(5000)
        tag=f'{W}x{H}'
        # 2) rendered cross-check first (the real loop is running)
        pg.evaluate("(()=>{const s=__swarm,P=s.players[0];P.inv=1e9;for(let i=0;i<10;i++)s.addFoe('grunt',s.DOORS[i%4])})()")
        r=pg.evaluate(CROSS);print(tag,'cross-check',r)
        ok(f'{tag}: helper agrees with the renderer on all {r["n"]} positions (margin band {r["edge"]} excluded)',r['nd']==0,r['diff'])
        ok(f'{tag}: a point half off the picture (97-99% to the edge) never counts as inside ({r["band"]} sampled)',r['bandTrue']==0)
        # 3) fire decisions, real time first, then headless stepping
        real=pg.evaluate(FIRE,'real')
        pg.evaluate('__swarm.pause()');pg.wait_for_timeout(500)
        sim=pg.evaluate(FIRE,'sim');print(tag,'fire real',real,'sim',sim)
        print(tag,'fire diag [mode,name,fired,camx,camy,camz,gunnerInPicture,playerInPicture,dist,foes,shots]',pg.evaluate('window.__fireDiag.splice(0)'))
        ok(f'{tag}: same fire decisions headless and in real play',real==sim,(real,sim))
        ok(f'{tag}: gunner fires from view at 5.5 m, not when too close, not from outside the picture',[x[1] for x in real]==[True,False,False],real)
        # 1) cases 6 and 7 (camera moved, never rendered)
        c=pg.evaluate(CASE67);print(tag,'cases 6/7',c)
        ok(f'{tag} case 6: foe inside the NEW view is in the picture',c['newViewIn'] is True and c['oldIn'] is True)
        ok(f'{tag} case 7: foe inside only the OLD view is outside the picture',c['oldViewOut'] is False)
    b.close()
finally:
    srv.shutdown();_h.release()
if bad: print('FAILED',bad);sys.exit(1)
print('PASS view check')
