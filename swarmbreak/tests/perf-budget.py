# draw-call / triangle / frame-time budget for Smashed TV at 1280x720: crowded regular room and boss room, solo and 4 seats.
# TAG=before ROOT2=<other worktree> measures an older tree and only prints; the default run asserts the ceilings below.
# Ceilings (rendered frame, all post passes counted) = measured after the 2026-12-22 round + ~12% headroom; raise only with a reason.
import sys,os,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
if os.environ.get('ROOT2'): _h.ROOT=os.environ['ROOT2']
TAG=os.environ.get('TAG','after')
CEIL=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'perf-ceilings.json'))) if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)),'perf-ceilings.json')) else {}
MEAS="""async()=>{const s=__swarm,r=s.gl;r.info.autoReset=false;const ts=[];let last=performance.now();
 await new Promise(res=>{let n=0;const f=(t)=>{ts.push(t-last);last=t;if(++n<150)requestAnimationFrame(f);else res()};requestAnimationFrame(f)});
 r.info.reset();await new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(res)));
 const calls=r.info.render.calls/2,tris=r.info.render.triangles/2;r.info.autoReset=true;ts.sort((a,b)=>a-b);
 return {calls:Math.round(calls),tris:Math.round(tris),ms:+(ts.slice(20).reduce((a,b)=>a+b,0)/(ts.length-20)).toFixed(2),p95:+ts[Math.floor(ts.length*.95)].toFixed(1)}}"""
out={};bad=[]
with game(1280,720) as pg:
    pg.click('#go');pg.wait_for_timeout(2500)
    def setup(kind,seats):
        pg.evaluate("(()=>{const s=__swarm;s.pickMode('rush');s.clearField()})()")
        for d in range(1,seats):
            pg.evaluate(f"__swarm.join({d})")
        if kind=='crowd':
            pg.evaluate("(()=>{const s=__swarm;s.pickMode('campaign');s.clearField();s.room=3;s.startRoom();s.queue.length=0;for(let i=0;i<70;i++)s.addFoe(['grunt','grunt','sprinter','gunner','grunt','brute','drone'][i%7],s.DOORS[i%4])})()")
        else:
            pg.evaluate("(()=>{const s=__swarm;s.pickMode('rush');s.clearField();s.room=0;s.startRoom()})()")
            for _ in range(40):
                if pg.evaluate("!!__swarm.foes.find(f=>f.boss)"):break
                pg.wait_for_timeout(1000)
        pg.evaluate("__swarm.players.forEach(p=>{p.inv=1e9;p.lives=9})")
        pg.wait_for_timeout(4000)
    for kind in ('crowd','boss'):
        for seats in (1,4):
            setup(kind,seats);r=pg.evaluate(MEAS);out[f'{kind}-{seats}']=r;print(kind,seats,r,flush=True)
if TAG=='after':
    for k,v in out.items():
        c=CEIL.get(k)
        if c:
            if v['calls']>c['calls']: bad.append((k,'draw calls',v['calls'],c['calls']))
            if v['tris']>c['tris']: bad.append((k,'triangles',v['tris'],c['tris']))
    if not CEIL: print('no ceilings file yet; measured',json.dumps({k:{'calls':v['calls'],'tris':v['tris']} for k,v in out.items()}))
if bad: print('FAILED',bad);sys.exit(1)
print('PASS perf budget' if TAG=='after' else 'measured')
