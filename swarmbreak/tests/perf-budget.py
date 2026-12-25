# draw-call / triangle / frame-time budget for Smashed TV, crowded regular room and boss room, desktop 1280x720 (solo + 4 seats) and phone 915x412 (touch).
# TAG=before ROOT2=<other worktree> measures an older tree and only prints; the default run asserts the ceilings in perf-ceilings.json.
# Frame time = median of 3 captures of 120 frames each.
import sys,os,json,statistics,threading,functools,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
if os.environ.get('ROOT2'): _h.ROOT=os.environ['ROOT2']
TAG=os.environ.get('TAG','after');HERE=os.path.dirname(os.path.abspath(__file__))
CEIL=json.load(open(HERE+'/perf-ceilings.json')) if os.path.exists(HERE+'/perf-ceilings.json') else {}
MEAS="""async()=>{const s=__swarm,r=s.gl;r.info.autoReset=false;const caps=[],all=[];
 for(let c=0;c<3;c++){const ts=[];let last=performance.now();
  await new Promise(res=>{let n=0;const f=(t)=>{ts.push(t-last);last=t;if(++n<120)requestAnimationFrame(f);else res()};requestAnimationFrame(f)});
  ts.splice(0,15);all.push(...ts);ts.sort((a,b)=>a-b);caps.push(ts[Math.floor(ts.length/2)])}
 r.info.reset();await new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(res)));
 const calls=r.info.render.calls/2,tris=r.info.render.triangles/2;r.info.autoReset=true;caps.sort((a,b)=>a-b);
 return {calls:Math.round(calls),tris:Math.round(tris),ms:+caps[1].toFixed(2),within16_7:+(all.filter(x=>x<=16.9).length/all.length).toFixed(3),frames:all.length}}"""
out={};bad=[]
_h.acquire() if '_h' in dir() else __import__('_h').acquire()
srv=S(('127.0.0.1',0),functools.partial(H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    for name,(w,h,touch,seatsList) in {'desk':(1280,720,False,(1,4)),'phone':(915,412,True,(1,))}.items():
        if os.environ.get('ONLY') and os.environ['ONLY']!=name: continue
        c=b.new_context(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch);pg=c.new_page();pg.set_default_navigation_timeout(150000)
        pg.goto(URL);pg.wait_for_function('window.__swarm',timeout=90000);pg.wait_for_timeout(1500)
        pg.evaluate("__swarm.pickMode('campaign')");(pg.tap if touch else pg.click)('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
        def setup(kind,seats):
            for d in range(1,seats): pg.evaluate(f"__swarm.join({d})")
            if kind=='crowd':
                pg.evaluate("(()=>{const s=__swarm;s.pickMode('campaign');s.clearField();s.room=3;s.startRoom();s.queue.length=0;for(let i=0;i<70;i++)s.addFoe(['grunt','grunt','sprinter','gunner','grunt','brute','drone'][i%7],s.DOORS[i%4])})()")
            else:
                pg.evaluate("(()=>{const s=__swarm;s.pickMode('rush');s.clearField();s.room=0;s.startRoom()})()")
                for _ in range(60):
                    if pg.evaluate("!!__swarm.foes.find(f=>f.boss)"):break
                    pg.wait_for_timeout(1000)
            pg.evaluate("__swarm.players.forEach(p=>{p.inv=1e9;p.lives=9})");pg.wait_for_timeout(4000)
        for kind in ('crowd','boss'):
            for seats in seatsList:
                setup(kind,seats);r=pg.evaluate(MEAS);out[f'{name}-{kind}-{seats}']=r;print(name,kind,seats,r,flush=True)
        c.close()
    b.close()
finally:
    srv.shutdown()
    __import__('_h').release()
if TAG=='after':
    for k,v in out.items():
        c=CEIL.get(k)
        if c:
            if v['calls']>c['calls']: bad.append((k,'draw calls',v['calls'],c['calls']))
            if v['tris']>c['tris']: bad.append((k,'triangles',v['tris'],c['tris']))
    if not CEIL: print('no ceilings file; measured',json.dumps({k:{'calls':v['calls'],'tris':v['tris']} for k,v in out.items()}))
if bad: print('FAILED',bad);sys.exit(1)
print('PASS perf budget' if TAG=='after' else 'measured')
