# ?demo=newbie: the scripted new player (first tower at ~8 s, then ~35 s, ~70 s) plays at normal speed through real taps.   py -3 ogtd/tests/demo_newbie.py
import sys,os,time;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
with coop(1280,720) as pg:
    pg.goto(pg.url.replace('coop.html','')+'?demo=newbie',wait_until='domcontentloaded',timeout=90000);pg.wait_for_function('window.__ogtd',timeout=90000)
    w0=time.time();t0=pg.evaluate('__ogtd.g.t')
    ok('no title menu: the game is running, a small demo marker is up',pg.evaluate("!!__ogtd.g&&!document.querySelector('.modal')&&!!document.querySelector('.demomark')"))
    pg.wait_for_function('__ogtd.g.towers.length>=1',timeout=30000);first=pg.evaluate('__ogtd.g.t')
    ok(f'the first tower is built about 8-14 s into the game (at {first:.1f} s)',7<=first<=16)
    pg.wait_for_function('__ogtd.g.towers.length>=2',timeout=60000)
    el=time.time()-w0;gt=pg.evaluate('__ogtd.g.t')-t0
    ok(f'two towers within 60 s of wall-clock ({el:.0f} s)',el<60)
    ok(f'normal speed: game time ran {gt:.0f} s in {el:.0f} s of wall-clock (ratio {gt/el:.2f})',0.8<gt/el<1.3)
    ok('the HUD speed is 1x and nothing else was touched (no picks used, no wave called)',pg.evaluate("document.getElementById('bSpeed').textContent.trim()==='1×'&&__ogtd.g.picksUsed===1&&__ogtd.g.wave<=2"))
    ok('the towers are the player\'s own build commands: a Watchtower first, a Drum Cannon second',pg.evaluate("__ogtd.g.towers.map(t=>t.type).slice(0,2).join()")=='ARCHER,CANNON',pg.evaluate("__ogtd.g.towers.map(t=>t.type).join()"))
    pg.screenshot(path=SHOTS+'/ogtd_demo_newbie.png')
    ok('no page errors',not pg.errs,pg.errs[:2])
with coop(1280,720) as pg:
    pg.goto(pg.url.replace('coop.html',''),wait_until='domcontentloaded',timeout=90000);pg.wait_for_function('window.__ogtd',timeout=90000);pg.wait_for_timeout(1500)
    ok('without the param the title comes up and no script plays',pg.evaluate("!!document.querySelector('.modal')&&!document.querySelector('.demomark')&&!__ogtd.g"))
if bad: print('FAILED',bad);sys.exit(1)
print('PASS demo newbie')
