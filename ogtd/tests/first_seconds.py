# The first seconds are not empty: the first tower spot glows until a tower stands, and a friendly Mender strolls the road before wave 1.
# The stroller is only in the view: it is never a creep, a leak or part of a wave (solo and co-op).   PYTHONIOENCODING=utf8 py -3 ogtd/tests/first_seconds.py
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
with coop(1280,720) as pg:
    pg.click('#bStart');pg.wait_for_timeout(2500)
    ok('co-op: the first tower spot glows',pg.evaluate("__coop.view.glowOn===true"))
    ok('co-op: a friendly stroller walks the road before wave 1',pg.evaluate("!!__coop.view.stroller&&__coop.c.g.wave===0"))
    pg.screenshot(path=SHOTS+'/ogtd_first_seconds_coop.png')
    ok('co-op: the stroller is not a creep (no creeps, no events about it)',pg.evaluate("__coop.c.g.creeps.length===0&&__coop.c.g.lives===50"))
    pg.evaluate("(()=>{__coop.press(0,0)})()");pg.wait_for_timeout(500)
    ok('co-op: the glow is gone once a tower stands',pg.evaluate("__coop.c.g.towers.length>=1&&__coop.view.glowOn===false"))
    pg.evaluate("(()=>{const g=__coop.c.g;g.timer=0})()");pg.wait_for_timeout(1500)
    ok('co-op: wave 1 has started and the stroller has gone home',pg.evaluate("__coop.c.g.wave>=1&&__coop.view.stroller===null"))
    ok('co-op: no page errors',not pg.errs,pg.errs[:2])
with coop(1280,720) as pg:
    pg.goto(pg.url.replace('coop.html',''),wait_until='domcontentloaded',timeout=90000);pg.wait_for_function('window.__ogtd',timeout=90000);pg.wait_for_timeout(800)
    pg.click('text=Play solo');pg.wait_for_timeout(2500)
    ok('solo: glow and stroller on the first screen',pg.evaluate("__ogtd.view.glowOn===true&&!!__ogtd.view.stroller"))
    pg.screenshot(path=SHOTS+'/ogtd_first_seconds_solo.png')
    r=pg.evaluate("(()=>{const g=__ogtd.g;let n=0;for(let i=0;i<5*30;i++){__ogtd.S.step(g);n+=g.creeps.length;for(const e of g.events)if(e.e==='leak'||e.e==='wave')n+=100;g.events.length=0}return [n,g.lives,g.wave,g.phase]})()")
    ok('solo: five seconds of waiting: no creep, no leak, no wave, no life lost',r[0]==0 and r[1]==50 and r[2]==0,r)
    pg.evaluate("__ogtd.cmd({c:'build',type:'ARCHER',cx:3,cy:6})");pg.wait_for_timeout(400)
    ok('solo: the glow is gone after the first tower',pg.evaluate("__ogtd.view.glowOn===false"))
    ok('solo: no page errors',not pg.errs,pg.errs[:2])
if bad: print('FAILED',bad);sys.exit(1)
print('PASS first seconds')
