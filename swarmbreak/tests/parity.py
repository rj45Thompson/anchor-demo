"""
PARITY: the same seed and the same recorded inputs, 60 s, once in the real page (rendered, one fixed 1/30 s step) and once headless.
Compared frame by frame: the player (position, hits, lives), every foe (position, wind-up/charge state), the camera, shots in the air,
hits with their cause, and the fairness verdict per hit. The test names the FIRST frame that differs and what differed.
env: VW, VH (default 844 390), SEEDS (default 1,2,3), FRAMES (default 1800 = 60 s)
"""
import sys,os,re,json,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
VW=int(os.environ.get('VW','844'));VH=int(os.environ.get('VH','390'));SEEDS=[int(x) for x in os.environ.get('SEEDS','1,2,3').split(',')];FRAMES=int(os.environ.get('FRAMES','1800'))
EV=re.search(r'EV="""(.*?)"""',open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'unavoidable2.py'),encoding='utf8').read(),re.S).group(1)
RUN="""async (mode,seed,frames)=>{
 const s=__swarm,P=s.players[0],E=__ev;
 s.seed(seed);
 s.start();s.setDifficulty('normal');s.resetFx();
 s.ROOMS[1]={name:'PARITY',grunt:60,gunner:14,brute:4,sprinter:10,th:1};
 s.clearField();s.room=1;P.dev='keys';P.lives=5;s.seed(seed);s.startRoom();const mines0=s.mines.map(m=>[Math.round(m.x*100)/100,Math.round(m.z*100)/100]);P.alive=true;P.hits=3;P.inv=0;P.cash=0;P.x=0;P.z=1.5;s.resetFx();s.seed(seed);
 if(mode==='real')s.hookOff();
 let nid=1,sid=1;const hist=[],frames_=[],hits=[];let ph=P.hits,pl=P.lives;
 const r2=v=>Math.round(v*1000)/1000;
 const snap=()=>({P:[P.x,P.z],foes:s.foes.filter(f=>!f.boss).map(f=>{f.__id||=nid++;return{id:f.__id,x:f.x,z:f.z,r:f.r||.5,at:f.at,aim:f.aimT>0,kind:f.kind,vis:s.onScreen(f.x,f.z,1)}}),
   mines:s.mines.map(m=>{m.__id||=sid++;return{id:m.__id,x:m.x,z:m.z,vis:s.onScreen(m.x,m.z,.2)}}),
   shots:s.enemyShots.map(e=>{e.__id||=sid++;if(e.from)e.from.__id||=nid++;return{id:e.__id,ow:e.from&&e.from.__id,x:e.m.position.x,z:e.m.position.z,vx:e.vx,vz:e.vz,vis:s.onScreen(e.m.position.x,e.m.position.z,1)}})});
 for(let f=0;f<frames&&s.state==='play';f++){
   P.x=10*Math.sin(f/90);P.z=5*Math.sin(f/55+1);                    // the recorded input: the player crosses the room
   if(mode==='sim')s.step(1/30,30);else s.frame(1/30,true);
   const h=snap();hist.push(h);if(hist.length>120)hist.shift();
   let hit=null;
   if(P.hits<ph||P.lives<pl){const lh=s.lastHit,hi=hist.length-1,hP=hist[hi-1]||h;let r;const c=lh?lh.cause:'unknown';
     if(c==='lunge'&&lh.by&&lh.by.__id)r=E.evalLunge(hist,hi,lh.by.__id);
     else if(c==='shot'){let bd=1e9,bid=null;for(const q of hP.shots){const d=Math.hypot(lh.by.x-q.x,lh.by.z-q.z);if(d<bd){bd=d;bid=q.id}}r=bid!==null?E.evalShot(hist,hi,bid):{un:true,why:'shot?'}}
     else if(c==='mine'){let bd=1e9,bid=null;for(const q of hP.mines||[]){const d=Math.hypot(lh.by.x-q.x,lh.by.z-q.z);if(d<bd){bd=d;bid=q.id}}r=bid!==null?E.evalMine(hist,hi,bid):{un:true,why:'mine?'}}
     else r={un:true,why:'cause '+c};
     hit=[c,r.un,r.why];hits.push([f,...hit])}
   ph=P.hits;pl=P.lives;
   const cp=s.cam.position;
   frames_.push({P:[r2(P.x),r2(P.z),P.hits,P.lives],cam:[r2(cp.x),r2(cp.y),r2(cp.z)],shots:s.enemyShots.length,nf:s.foes.length,mn:s.mines.length,inv:r2(P.inv),mnear:s.mines.filter(m=>Math.hypot(m.x-P.x,m.z-P.z)<3).map(m=>[r2(m.x),r2(m.z)]),
     foes:h.foes.map(x=>[x.id,r2(x.x),r2(x.z),x.at||'-']),hit:hit})}
 if(mode==='real')s.hookOn();
 s.seed(null);return {frames:frames_,hits,mines0}}"""
# the rule that keeps parity honest: game logic never calls Math.random directly (only the two seedable helpers do)
_stray=[]
for _f in ('index.html','prizes.js'):
    _src=open(os.path.join(_h.ROOT,'swarmbreak',_f),encoding='utf8').read().split('\n')
    _stray+=[f'{_f}:{i+1}' for i,l in enumerate(_src) if 'Math.random' in l and not l.lstrip().startswith(('const rnd =','const rndFx ','export function randomPrize'))]
print('Math.random outside the two helpers:',_stray or 'none')
if _stray: print('FAILED game logic calls Math.random directly at lines',_stray);sys.exit(1)
_h.acquire('swarmbreak parity.py',9)
srv=S(('127.0.0.1',0),functools.partial(_h.H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
bad=[]
def first_diff(A,B):
    for i,(a,b) in enumerate(zip(A,B)):
        for k in ('P','inv','mn','mnear','cam','shots','nf','foes','hit'):
            if a[k]!=b[k]:
                extra=''
                if k=='foes':
                    for x,y in zip(a[k],b[k]):
                        if x!=y: extra=f' first foe {x} vs {y}';break
                return i,k,f'{a[k] if k!="foes" else len(a[k])} vs {b[k] if k!="foes" else len(b[k])}'+extra
    if len(A)!=len(B): return min(len(A),len(B)),'length',f'{len(A)} vs {len(B)}'
    return None
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    pg=b.new_context(viewport={'width':VW,'height':VH}).new_page();pg.set_default_navigation_timeout(120000);pg.set_default_timeout(580000)
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/");pg.wait_for_function('window.__swarm',timeout=90000);pg.wait_for_timeout(1500)
    pg.evaluate(EV)
    pg.evaluate("__swarm.pickMode('campaign')");pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
    for _ in range(90):
        if pg.evaluate("['gunner','brute','grunt','sprinter'].every(k=>__swarm.pool(k).length>0)"):break
        pg.wait_for_timeout(1000)
    pg.wait_for_timeout(4000);pg.wait_for_function('__swarm.fxReady',timeout=90000)
    for seed in SEEDS:
        sim=pg.evaluate('(a)=>('+RUN+')(...a)',['sim',seed,FRAMES]);real=pg.evaluate('(a)=>('+RUN+')(...a)',['real',seed,FRAMES])
        print('  mines laid at the start: sim',sim['mines0'],'real',real['mines0'])
        d=first_diff(sim['frames'],real['frames']);tag=f'{VW}x{VH} seed {seed}'
        print(tag,'frames',len(sim['frames']),len(real['frames']),'hits sim',len(sim['hits']),'real',len(real['hits']),'shots max',max(f['shots'] for f in sim['frames']))
        if d:
            print('  FIRST DIFFERENT FRAME',d); bad.append((tag,d))
            for lab,fr in (('sim',sim['frames']),('real',real['frames'])):
                for j in range(max(0,d[0]-1),min(len(fr),d[0]+2)):
                    f=fr[j];px,pz=f['P'][0],f['P'][1]
                    near=[x for x in f['foes'] if (x[1]-px)**2+(x[2]-pz)**2<9]
                    print('   ',lab,'frame',j,'P',f['P'],'inv',f['inv'],'mines',f['mn'],f['mnear'],'hit',f['hit'],'foes within 3 m',near)
        else: print('  identical: player, every foe, camera, shots, hits with cause and the fairness verdict per hit')
    b.close()
finally:
    srv.shutdown();_h.release()
if bad: print('FAILED',bad);sys.exit(1)
print('PASS parity')
