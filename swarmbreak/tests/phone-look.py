"""
Looks per wave (phone profile, 844x390 and 667x375, ?lod=lo): a wave-sized crowd (20 grunts, 4 sprinters, 3 gunners, 2 brutes), stunned and spread out. Prints the number of distinct looks (suit/helmet/skin combination, mat.userData.look) per kind, and draw calls / triangles / shader programs for one frame. Exit 1 if any kind with >= 3 bodies shows < 3 looks.
Files: SHOTS/smashed-look-<LABEL>-WxH.png. env LABEL.
"""
import sys,os,threading,functools,io
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
LABEL=os.environ.get('LABEL','after')
_h.acquire('swarmbreak phone-look.py',8)
srv=S(('127.0.0.1',0),functools.partial(H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/?test=1&lod=lo"
SETUP="""()=>{const s=__swarm,P=s.players[0];s.hookOff();s.start();s.setDifficulty('easy');s.resetFx();s.clearField();s.room=0;s.startRoom();s.queue.length=0;s.foes.length=0;P.alive=true;P.inv=1e9;P.lives=9;P.x=0;P.z=6;
 const K=[...Array(20).fill('grunt'),...Array(4).fill('sprinter'),...Array(3).fill('gunner'),...Array(2).fill('brute')];
 K.forEach((k,i)=>{s.addFoe(k,s.DOORS[0]);const f=s.foes[s.foes.length-1];f.stun=1e9;f.hp=999;f.__px=-10+(i%10)*2.2;f.__pz=-4+Math.floor(i/10)*2.6});
 for(let k=0;k<10;k++){P.x=0;P.z=6;s.foes.forEach(f=>{f.x=f.__px;f.z=f.__pz;f.stun=1e9});s.step(1/30,30)}s.frame(1/60,true);
 const by={};s.foes.forEach(f=>{const set=by[f.kind]||(by[f.kind]={n:0,looks:new Set()});set.n++;f.a.g.traverse(o=>{if(o.isMesh)[].concat(o.material).forEach(m=>{if(m.userData.look)set.looks.add(m.userData.look)})})});
 const r=__swarm.gl,info=[];for(let q=0;q<4;q++){r.info.autoReset=false;r.info.reset();s.frame(1/60,true);info.push([r.info.render.calls,r.info.render.triangles,r.info.programs.length])}r.info.autoReset=true;
 return {looks:Object.fromEntries(Object.entries(by).map(([k,v])=>[k,[v.n,v.looks.size]])),info}}"""
bad=0
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    for w,h in ((844,390),)+(() if os.environ.get('ONE') else ((667,375),)):
        pg=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,device_scale_factor=2).new_page();pg.set_default_navigation_timeout(120000)
        pg.goto(URL);pg.wait_for_function('window.__swarm&&window.__smashed',timeout=90000);pg.wait_for_timeout(1500)
        pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
        for _ in range(90):
            if pg.evaluate("['gunner','brute','grunt','sprinter'].every(k=>__swarm.pool(k).length>0)"):break
            pg.evaluate("__swarm.players.forEach(p=>{p.inv=1e9;p.lives=9})");pg.wait_for_timeout(1000)
        pg.wait_for_timeout(3000);pg.wait_for_function('__swarm.fxReady',timeout=90000)
        r=pg.evaluate(SETUP);pg.wait_for_timeout(400);pg.screenshot(path=SHOTS+f'/smashed-look-{LABEL}-{w}x{h}.png')
        print(w,h,'looks per kind (bodies, distinct looks):',r['looks'],'| draw calls / triangles / programs:',r['info'],flush=True)
        for k,(n,l) in r['looks'].items():
            if n>=3 and l<3: print('  FAIL',k,n,l);bad+=1
        pg.close()
    b.close()
finally:
    srv.shutdown();_h.release()
sys.exit(1 if bad else 0)
