# ?short=1: no menus, a 5-wave game (wave 4 has an elite pack) that ends under a minute on the REAL result screen, and Play again restarts it.
#   PYTHONIOENCODING=utf8 py -3 ogtd/tests/short_mode.py
import sys,os,time;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
BUILD="""async()=>{const S=__ogtd.S,g=__ogtd.g,b=g.board;let n=0;
  for(let cy=0;cy<b.rows&&n<9;cy++)for(let cx=0;cx<b.cols&&n<9;cx++){if(S.canPlace(g,cx,cy))continue;const near=b.path.some(p=>{const[a,c]=p.split(',').map(Number);return Math.abs(a-cx)+Math.abs(c-cy)===2});if(!near||(cx+cy)%2)continue;if(__ogtd.cmd({c:'build',type:'CANNON',cx,cy}).ok)n++}
  return n}"""
with coop(1280,720) as pg:
    base=pg.url.replace('coop.html','')
    # ---- solo, nobody touches anything: loses on the real screen inside a minute
    pg.goto(base+'?short=1',wait_until='domcontentloaded',timeout=90000);pg.wait_for_function('window.__ogtd',timeout=90000)
    t0=time.time();pg.wait_for_timeout(800)
    ok('solo: no title menu, the game is already running',pg.evaluate("!!__ogtd.g&&!document.querySelector('.modal')"))
    ok('solo: a 5-wave short game, 20 lives, boosted gold, wave 4 has an elite pack',pg.evaluate("(()=>{const g=__ogtd.g,S=__ogtd.S;return g.last===5&&g.opts.short&&g.startLives===20&&g.gold>=900&&S.waveInfo(g,4).n===4})()"))
    pg.wait_for_selector('.modal.end',timeout=60000);took=time.time()-t0
    ok(f'solo: the real end screen came up after {took:.0f} s (under 60)',took<60)
    ok('solo: it is the normal end screen with its stats and Play again',pg.inner_text('.modal.end h2').strip() in ('The castle has fallen','The castle stands!') and 'Waves cleared' in pg.inner_text('.modal.end') and pg.locator('.modal.end button:has-text("Play again")').count()==1)
    pg.click('.modal.end button:has-text("Play again")');pg.wait_for_timeout(600)
    ok('solo: Play again restarts a fresh short game',pg.evaluate("__ogtd.g.wave===0&&__ogtd.g.opts.short&&__ogtd.g.lives===20&&!document.querySelector('.modal')"))
    # ---- solo, a player who builds: wins, with the elite wave in it
    pg.evaluate(BUILD)
    rank4=pg.evaluate("(()=>{const g=__ogtd.g;let r=null;for(let i=0;i<250*30&&g.wave<4;i++){__ogtd.S.step(g);if(g.events.length)g.events.length=0}if(g.live[4])r=g.live[4].plan.rank;return r})()")
    pg.evaluate("__ogtd.advance(250)");pg.wait_for_selector('.modal.end',timeout=20000)
    kinds=[pg.evaluate("__ogtd.g.won"),rank4]
    ok('solo: with cannons built the short game is won, wave 4 was an elite wave',kinds[0] is True and kinds[1]=='elite',kinds)
    ok('solo: the win screen is the real one',pg.inner_text('.modal.end h2').strip()=='The castle stands!')
    ok('solo: no page errors',not pg.errs,pg.errs[:2])
with coop(1280,720) as pg:
    pg.goto(pg.url+'?short=1',wait_until='domcontentloaded',timeout=90000);pg.wait_for_function('window.__coop',timeout=90000);t0=time.time();pg.wait_for_timeout(1000)
    ok('co-op: no lobby, playing with the current seat',pg.evaluate("__coop.state==='play'&&__coop.c.n===__coop.seats.length&&__coop.c.opts.short===true"))
    ok('co-op: 5 waves, 20 lives',pg.evaluate("__coop.c.g.last===5&&__coop.c.g.lives===20"))
    pg.wait_for_selector('.modal.over',timeout=60000);took=time.time()-t0
    ok(f'co-op: the real over screen after {took:.0f} s (under 60)',took<60)
    ok('co-op: it lists the players and has Play again',pg.locator('.modal.over .score > div').count()==1 and pg.locator('#bAgain').count()==1)
    pg.click('#bAgain');pg.wait_for_timeout(800)
    ok('co-op: Play again starts a new short game, same seats',pg.evaluate("__coop.state==='play'&&__coop.c.g.wave===0&&__coop.c.opts.short===true&&!document.querySelector('.modal.over')"))
    ok('co-op: advance() runs it to the end through the normal over path',pg.evaluate("(()=>{__coop.advance(400);return __coop.state})()")=='over' and pg.locator('.modal.over').count()==1)
    ok('co-op: no page errors',not pg.errs,pg.errs[:2])
with coop(1280,720) as pg:
    pg.goto(pg.url+'?short=1&seats=3',wait_until='domcontentloaded',timeout=90000);pg.wait_for_function('window.__coop',timeout=90000);pg.wait_for_timeout(1000)
    ok('co-op 3 seats: no lobby, three seats playing at once',pg.evaluate("__coop.state==='play'&&__coop.seats.length===3&&__coop.c.n===3&&__coop.c.stat.length===3"),pg.evaluate("__coop.seats.map(s=>s.kind)"))
    ok('co-op 3 seats: three panels on screen',pg.locator('#cseats .cp').count()==3)
    pg.evaluate("__coop.press(0,0);__coop.press(1,0)");pg.wait_for_timeout(300)
    pg.evaluate("__coop.advance(400)");pg.wait_for_selector('.modal.over',timeout=20000)
    ok('co-op 3 seats: the real over screen has one row per player',pg.locator('.modal.over .score > div').count()==3)
    ok('co-op 3 seats: Play again keeps the three seats',(pg.click('#bAgain'),pg.wait_for_timeout(800),pg.evaluate("__coop.state==='play'&&__coop.c.n===3&&__coop.seats.length===3&&__coop.c.g.wave===0&&__coop.c.opts.short===true"))[2])
    ok('co-op 3 seats: no page errors',not pg.errs,pg.errs[:2])
if bad: print('FAILED',bad);sys.exit(1)
print('PASS short mode')
