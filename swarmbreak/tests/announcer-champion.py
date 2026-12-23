# the announcer ("the champion ...") speaks only for a boss phase line: not on room entry, not while paused/hidden, never the same line twice in a row
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _h import *
STUB="""()=>{window.__spoke=[];speechSynthesis.speak=(u)=>window.__spoke.push(u.text);speechSynthesis.cancel=()=>{};}"""
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
with game(mode='rush') as pg:
    pg.evaluate(STUB);pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
    pg.evaluate("__swarm.players[0].alive=true;__swarm.players[0].inv=999")
    ROOM="(i)=>{const s=__swarm;s.clearField();s.room=i;s.startRoom();s.step(1);return window.__spoke.length}"
    ok('starting the game (room 1 = THE CHAMPION) is not spoken',pg.evaluate("window.__spoke.length")==0,pg.evaluate("window.__spoke"))
    ok('entering the champion room is not spoken',pg.evaluate(ROOM,0)==0,pg.evaluate("window.__spoke"))
    ok('entering the champion-returns room is not spoken',pg.evaluate(ROOM,5)==0,pg.evaluate("window.__spoke"))
    # a real phase change IS spoken, once
    pg.evaluate("__swarm.clearField();__swarm.room=0;__swarm.startRoom();__swarm.step(2)")
    r=pg.evaluate("""()=>{const s=__swarm,f=s.foes.find(f=>f.boss);window.__spoke=[];f.hp=f.max*.5;s.step(.05);const a=window.__spoke.slice();f.hp=f.max*.2;s.step(.05);return [a,window.__spoke.slice()]}""")
    ok('phase 2 line spoken once',len(r[0])==1 and 'champion' in r[0][0],r[0])
    ok('next phase not spoken inside the 12 s gap',len(r[1])==1,r[1])
    # paused / hidden: silent
    pg.evaluate("window.__spoke=[]")
    pg.evaluate("""()=>{__swarm.clearField();__swarm.room=0;__swarm.startRoom();__swarm.step(2);window.__hidden=true;Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'hidden'});const f=__swarm.foes.find(f=>f.boss);f.hp=f.max*.5;__swarm.step(.05)}""")
    ok('hidden tab is silent',pg.evaluate("window.__spoke.length")==0)
if bad: print('FAILED',bad);sys.exit(1)
print('PASS announcer speaks only for a boss phase line')
