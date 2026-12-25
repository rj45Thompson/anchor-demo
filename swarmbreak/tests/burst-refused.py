"""
A burst foe whose model pool is full (or not loaded) is not created: the kind goes back into the queue, nothing is dropped, and no other foe is touched.
WALL burst with all 34 grunt actors in use: the room's kill count (foes + queue) stays right and the last foe on the field keeps its own hp/speed (was: it got hp 3 / slow .6 of a foe that never existed).
"""
import sys,os,json,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i,flush=True)
    if not g: bad.append(n)
JS="""(kind)=>{const s=__swarm,P=s.players[0];s.seed(3);s.start();s.setDifficulty('normal');s.resetFx();s.clearField();s.room=1;P.dev='keys';s.seed(3);s.startRoom();
 P.alive=true;P.inv=1e9;P.x=0;P.z=0;s.queue.length=0;s.foes.length=0;
 s.addFoe('sprinter',s.DOORS[0]);const keep=s.foes[s.foes.length-1];const hp0=keep.hp,sp0=keep.k.speed,slow0=keep.slow;
 for(let i=0;i<20;i++)s.queue.push(kind==='wall'?'grunt':'sprinter');
 const total0=s.foes.length+s.queue.length;let idea=null,t=0,seenIdea=null;
 // the burst picks its idea by room and burst number: look at what the game picked, try the other rooms until it is the wanted one
 for(let tries=0;tries<12&&seenIdea!==(kind==='wall'?'wall':'runners');tries++){
   s.resetFx();s.clearField();s.room=(kind==='wall'?1:8);s.seed(3+tries);s.startRoom();P.x=0;P.z=0;P.inv=1e9;s.queue.length=0;s.foes.length=0;
   s.addFoe('sprinter',s.DOORS[0]);{const own=s.foes[s.foes.length-1].a;s.pool(kind==='wall'?'grunt':'sprinter').forEach(a=>{if(a!==own)a.used=true})}
   for(let i=0;i<20;i++)s.queue.push(kind==='wall'?'grunt':'sprinter');
   let tt=0;while(tt<4&&!s.waveB){s.step(1/30,30);tt+=1/30}
   seenIdea=s.waveB&&s.waveB.idea}
 const k2=s.foes.find(f=>f.kind==='sprinter');const h1=k2.hp,sl1=k2.slow,spd1=k2.k.speed;
 const n0=s.foes.length,q0=s.queue.length+(s.waveB?s.waveB.list.length:0);
 let tt=0;while(tt<6&&s.waveB){s.step(1/30,30);tt+=1/30}
 return {idea:seenIdea,foesBefore:n0,foesAfter:s.foes.length,gruntsOnField:s.foes.filter(f=>f.kind===(kind==='wall'?'grunt':'sprinter')).length,total:s.foes.length+s.queue.length+(s.waveB?s.waveB.list.length:0),total0:n0+q0,hp:[h1,k2.hp],slow:[sl1,k2.slow],speed:[spd1,k2.k.speed]}}"""
_h.acquire('swarmbreak burst-refused.py',6)
srv=S(('127.0.0.1',0),functools.partial(H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    pg=b.new_context(viewport={'width':1280,'height':720}).new_page();pg.set_default_navigation_timeout(120000)
    pg.goto(URL+'?net=local');pg.wait_for_function("window.__swarm&&__swarm.pool('grunt').length>=30&&__swarm.pool('sprinter').length>=8",timeout=120000)
    for kind,want,made in (('wall','wall',0),('runners','runners',1)):
        r=pg.evaluate(JS,kind);print(kind,r)
        ok(kind+' burst ran',r['idea']==want,r['idea'])
        ok(kind+': no foe of the full kind was created (only the one already on the field)',r['gruntsOnField']==made,r['gruntsOnField'])
        ok(kind+': nothing dropped: foes + queue is the same afterwards',r['total']==r['total0'],(r['total'],r['total0']))
        ok(kind+': the foe already on the field kept its own hp, slow and speed',r['hp'][0]==r['hp'][1] and r['slow'][0]==r['slow'][1] and r['speed'][0]==r['speed'][1],(r['hp'],r['slow'],r['speed']))
    b.close()
finally:
    srv.shutdown();_h.release()
if bad: print('FAILED',bad);sys.exit(1)
print('PASS burst refused')
