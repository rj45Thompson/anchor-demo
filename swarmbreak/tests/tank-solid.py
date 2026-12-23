# the tank boss stays solid when his arms/head come off: the torn-off limb shows a solid stump (inside faces drawn), not see-through shell
import sys,io;sys.path.insert(0,__file__.rsplit('/',1)[0].rsplit('\\',1)[0])
from _h import *
from PIL import Image
JS="""(()=>{const s=__swarm,f=s.foes.find(f=>f.boss),v=new s.T.Vector3(f.x,2.5,f.z).project(s.cam);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]})()"""
def red(png):
    im=Image.open(io.BytesIO(png)).convert('RGB');return sum(1 for r,g,b in im.get_flattened_data() if r>140 and g<70 and b<70 and r>3*g)
with game(mode='rush') as pg:
    pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
    for _ in range(40):   # the tank model loads last: wait for him
        if pg.evaluate("(()=>{const s=__swarm;s.clearField();s.room=2;s.startRoom();s.step(2);const p=s.players[0];p.inv=1e9;p.x=0;p.z=8;return !!s.foes.find(f=>f.boss)})()"): break
        pg.wait_for_timeout(1000)
    pg.evaluate("(()=>{const f=__swarm.foes.find(f=>f.boss);f.cd=1e9;__swarm.step(3);f.atk=null;const g=f.boss.g;for(const o of g.parent.children)if(o!==g)o.visible=false;document.querySelectorAll('canvas~*,#hud,#hurt,#flash,#pop,#say,#jumbo').forEach(e=>e.style.display='none')})()")
    n={}
    for k,hp in (('full',1),('both',.4)):
        pg.evaluate(f"(()=>{{const f=__swarm.foes.find(f=>f.boss);f.hp=f.max*{hp};f.cd=1e9;f.atk=null;__swarm.step(.05);f.atk=null}})()");pg.evaluate('__swarm.decals.forEach(d=>d.dead=true)');pg.wait_for_timeout(1500)
        x,y=pg.evaluate(JS);n[k]=red(pg.screenshot(clip={'x':max(0,x-170),'y':max(0,y-150),'width':340,'height':300}))
    print('stump pixels',n)
    assert n['both']-n['full']>600,'tank limbs tear off hollow'
    assert pg.evaluate("(()=>{let ok=true;__swarm.foes.find(f=>f.boss).boss.g.traverse(o=>{if(o.isMesh&&o.material.side!==2)ok=false});return ok})()"),'tank material not double sided'
    print('PASS tank stays solid after losing arms')
