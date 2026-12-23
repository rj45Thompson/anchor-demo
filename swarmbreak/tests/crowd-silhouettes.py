# a pile of enemies spreads out round the player instead of stacking, and each enemy type has its own outline (distinct size + a prop)
import sys,os,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
if os.environ.get('ROOT2'): _h.ROOT=os.environ['ROOT2']
BEFORE=os.environ.get('TAG','after')=='before'
SIM="""()=>{const s=__swarm;s.clearField();s.room=1;s.startRoom();s.queue.length=0;
 const p=s.players[0];p.alive=true;p.inv=1e9;p.lives=9;p.x=0;p.z=0;
 for(let i=0;i<48;i++)s.addFoe(['grunt','grunt','sprinter','gunner','grunt','brute'][i%6],s.DOORS[i%4]);
 const dt=1/30;let nn=[],close=0,pairs=0;
 for(let t=0;t<30*14;t++){p.x=0;p.z=0;p.inv=1e9;for(const f of s.foes)f.hp=1e9;s.step(dt)}
 const F=s.foes.filter(f=>!f.boss);const d=[];
 for(const f of F){let m=1e9;for(const o of F)if(o!==f){m=Math.min(m,Math.hypot(f.x-o.x,f.z-o.z)/(f.r+o.r))}d.push(m)}
 d.sort((a,b)=>a-b);const ring=F.map(f=>Math.hypot(f.x,f.z)).sort((a,b)=>a-b);
 return {n:F.length,p10:d[Math.floor(d.length*.1)],med:d[Math.floor(d.length/2)],ringMed:ring[Math.floor(ring.length/2)],ringP90:ring[Math.floor(ring.length*.9)]}}"""
SIG="""()=>{const s=__swarm,T=s.T,out={};
 for(const k of ['grunt','gunner','sprinter','brute','mascot','drone']){const a=s.pool(k).find(q=>q.dressed)||s.pool(k)[0];if(!a)continue;a.g.updateMatrixWorld(true);const b=new T.Box3().setFromObject(a.h.group),e=b.getSize(new T.Vector3());out[k]=[+e.x.toFixed(2),+e.y.toFixed(2),+e.z.toFixed(2),a.h.group.children.length]}
 return out}"""
res={}
W=int(os.environ.get('W',1280));H=int(os.environ.get('H',720))
with game(W,H,query=os.environ.get('LODQ','')) as pg:
    pg.click('#go');pg.wait_for_timeout(1500)
    pg.wait_for_timeout(15000 if BEFORE else 1000)
    if not BEFORE:
        for _ in range(90):
            if pg.evaluate("['gunner','sprinter','brute','mascot'].every(k=>__swarm.pool(k).length>0)"):break
            pg.wait_for_timeout(1000)
    r=pg.evaluate(f"({SIM})()");print('pile',r)
    pg.screenshot(path=SHOTS+f"/smashed-pile-{os.environ.get('TAG','after')}-{W}x{H}.png")
    sig=None if BEFORE else pg.evaluate(f"({SIG})()");print('signatures [w,h,d,children]',sig)
bad=[]
if os.environ.get('TAG','after')=='after':
    if not r['p10']>=.5: bad.append(('tight pile: p10 nearest-neighbour gap in body widths',r['p10']))
    if not r['med']>=.9: bad.append(('median gap',r['med']))
    ks=list(sig)
    for i,a in enumerate(ks):
        for b in ks[i+1:]:
            A,B=sig[a],sig[b]
            if abs(A[0]-B[0])<.12 and abs(A[1]-B[1])<.12 and A[3]==B[3]: bad.append(('same silhouette',a,b))
    for k in (('brute','gunner','sprinter') if W>=1000 else ('brute',)):
        if sig[k][3]<2: bad.append(('no prop on',k))
if bad: print('FAILED',bad);sys.exit(1)
print('PASS crowd spreads and types differ')
