# Co-op played in headless Chrome with 1 seat (solo) and 4 seats (keys/touch + 3 gamepads), end to end through the real input paths.
#   PYTHONIOENCODING=utf8 py -3 ogtd/tests/coop_play.py      (frames go to $SHOTS, default games-polish/for-rj; never git)
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
def tap(pg,i,btn,ms=120):   # a real gamepad press: button down for a few frames, then up
    pg.evaluate(f"window.__pads[{i}]={{down:[{btn}]}}");pg.wait_for_timeout(ms);pg.evaluate(f"window.__pads[{i}]={{down:[]}}");pg.wait_for_timeout(ms)

# ---------------------------------------------------------------- one seat: solo
with coop() as pg:
    ok('opens in the lobby with exactly one seat (this screen)',pg.evaluate("[__coop.state,__coop.seats.length,__coop.seats[0].kind]")==['lobby',1,'screen'])
    pg.click('#bHow');pg.wait_for_timeout(250);ok('how-to text is behind the How to play button (a plate you can close)',all(w in pg.inner_text('#howplate') for w in ('shares the gold','Arrows or WASD','Gamepad','Touch and mouse')));pg.click('#bHowClose');pg.wait_for_timeout(150)
    pg.click('#bStart');pg.wait_for_timeout(1200)
    ok('solo: one panel, one seat, no computer players',pg.evaluate("[document.querySelectorAll('#cseats .cp').length,__coop.c.n,__coop.pilots.length,__coop.c.stat.length]")==[1,1,1,1])
    ok('solo: no bots anywhere on the page',not any(w in pg.inner_text('body').lower() for w in ('bot ','cpu','computer player 1')))
    # the first screen is the map: the first element (Ember) is already picked for the table and no menu is open; X can swap it until a tower stands
    ok('no menu on the first screen; the first element is picked for the table',pg.evaluate("[__coop.pilots[0].menu,__coop.c.g.picks,__coop.c.g.elem.fire,__coop.c.g.auto]")==[None,0,1,'fire'])
    at0=pg.evaluate("[__coop.pilots[0].cx,__coop.pilots[0].cy]");pg.keyboard.down('ArrowDown');pg.wait_for_timeout(450);pg.keyboard.up('ArrowDown');pg.wait_for_timeout(100)
    at1=pg.evaluate("[__coop.pilots[0].cx,__coop.pilots[0].cy]");ok('keyboard arrows move the square (a wide screen lays the lane on its side, so down can be a column)',at1!=at0,(at0,at1))
    pg.evaluate("[__coop.pilots[0].cx,__coop.pilots[0].cy]=[3,5]")
    g0=pg.evaluate("__coop.c.g.gold");pg.keyboard.press('Enter');pg.wait_for_timeout(200)
    ok('keyboard builds a tower with the shared gold',pg.evaluate("__coop.c.g.towers.length")==1 and pg.evaluate("__coop.c.g.gold")<g0)
    ok('the tower is marked as player 1\'s',pg.evaluate("Object.values(__coop.c.owner)")==[0])
    # mouse / touch: tap a free square, tap it again
    pt=pg.evaluate("(()=>{const v=__coop.view,g=__coop.c.g,b=g.board;const [x,y]=v.screen(2*b.tile+b.tile/2,6*b.tile+b.tile/2);return [x,y]})()")
    pg.mouse.click(pt[0],pt[1]);pg.wait_for_timeout(150)
    ok('a tap moves this screen\'s square there',pg.evaluate("[__coop.pilots[0].cx,__coop.pilots[0].cy]")==[2,6],pg.evaluate("[__coop.pilots[0].cx,__coop.pilots[0].cy]"))
    pg.mouse.click(pt[0],pt[1]);pg.wait_for_timeout(250)
    ok('a second tap builds',pg.evaluate("__coop.c.g.towers.length")==2)
    pg.click('#bA');pg.wait_for_timeout(200)   # on a tower now: the action button upgrades or says why not, never crashes
    pg.keyboard.press('n');pg.wait_for_timeout(300)
    ok('N calls the next wave',pg.evaluate("__coop.c.g.phase")=='wave')
    pg.keyboard.press('Escape');pg.wait_for_timeout(200)
    ok('Esc pauses and shows the how-to',pg.evaluate("__coop.paused")==True and 'Arrows or WASD' in pg.inner_text('.modal.pause'))
    pg.keyboard.press('Escape');pg.wait_for_timeout(200);ok('Esc again goes on',pg.evaluate("__coop.paused")==False)
    pg.screenshot(path=SHOTS+'/ogtd_coop_1seat_play.png')
    # losing ends the game for the table, then Play again keeps the seat
    pg.evaluate("__coop.c.g.lives=0;__coop.c.g.phase='lost'");pg.wait_for_timeout(500)
    ok('game over screen with a Play again button',pg.evaluate("__coop.state")=='over' and pg.locator('#bAgain').count()==1)
    ok('no page errors',not pg.errs,pg.errs)

# ---------------------------------------------------------------- the solo title links to co-op, and solo is still just the player
with coop() as pg:
    pg.goto(pg.url.replace('coop.html',''));pg.wait_for_function('window.__ogtd',timeout=90000);pg.wait_for_timeout(500)
    ok('solo title offers Co-op 1 to 4 and the 2-player race/versus',pg.locator('#bCoop').get_attribute('href')=='coop.html' and pg.locator('#bTogether').get_attribute('href')=='together.html')
    pg.click('text=Play solo');pg.wait_for_timeout(800)
    ok('Play solo is one game with no computer players',pg.evaluate("!!__ogtd.g && !__ogtd.g.p && !__ogtd.g.bots && !__ogtd.g.opts.bots"))

# ---------------------------------------------------------------- four seats: three gamepads + this screen
with coop() as pg:
    pg.evaluate("window.__pads=[{down:[]},{down:[]},{down:[]}]");pg.wait_for_timeout(200)
    for i in range(3): tap(pg,i,0)
    ok('three gamepads joined by pressing A (the waiting default seat made room)',pg.evaluate("__coop.seats.map(s=>s.kind)")==['pad','pad','pad'],pg.evaluate("__coop.seats.map(s=>s.kind)"))
    pg.click('#bJoinScreen');pg.wait_for_timeout(300)
    ok('this screen joins as the fourth seat',pg.evaluate("__coop.seats.length")==4 and pg.locator('#bJoinScreen').count()==0)
    ok('the lobby offers no fifth seat',pg.evaluate("__coop.claim({kind:'pad',pad:9})")==False)
    pg.screenshot(path=SHOTS+'/ogtd_coop_4seat_lobby.png')
    pg.click('#bStart');pg.wait_for_timeout(1200)
    ok('four panels, four colours, one game',pg.evaluate("[document.querySelectorAll('#cseats .cp').length,new Set([...document.querySelectorAll('#cseats .cp')].map(e=>getComputedStyle(e).getPropertyValue('--me'))).size,__coop.c.n,!!__coop.c.p]")==[4,4,4,False])
    cells=pg.evaluate("__coop.pilots.map(p=>[p.cx,p.cy])");ok('four different squares on the one map',len({tuple(x) for x in cells})==4,cells)
    for i in range(3): pg.evaluate(f"__coop.pilots[{i}].menu=null")
    pg.evaluate("__coop.pilots[3].menu=null")
    g0=pg.evaluate("__coop.c.g.gold")
    for i in range(3): tap(pg,i,0)           # pads 0..2 build at their own squares
    pg.evaluate("__coop.press(3,0)");pg.wait_for_timeout(300)   # the screen seat builds too, through the same queue the buttons use
    ts=pg.evaluate("__coop.c.g.towers.length");ok('every seat builds at its own square: 4 towers on the shared map',ts==4,ts)
    ok('owners are seats 0,1,2,3',sorted(pg.evaluate("Object.values(__coop.c.owner)"))==[0,1,2,3])
    g1=pg.evaluate("__coop.c.g.gold");ok('one shared pool paid for all four (seats 2-4 each added 75 gold with their first build)',g1<g0+225 and abs((g0-g1)-(sum(pg.evaluate("__coop.c.g.towers.map(t=>t.invested)"))-225))<1e-6,(g0,g1))
    ok('the HUD gold is the shared pool',pg.inner_text('#cstats .gold b').replace(',','')==str(int(g1)),pg.inner_text('#cstats .gold b'))
    # a stick moves only its own seat
    before=pg.evaluate("__coop.pilots.map(p=>[p.cx,p.cy])")
    pg.evaluate("window.__pads[1]={axes:[0,1,0,0],down:[]}");pg.wait_for_timeout(500);pg.evaluate("window.__pads[1]={down:[]}");pg.wait_for_timeout(150)
    after=pg.evaluate("__coop.pilots.map(p=>[p.cx,p.cy])")
    ok('pad 2\'s stick moved only player 2',after[1]!=before[1] and after[0]==before[0] and after[2]==before[2] and after[3]==before[3],(before,after))
    # one wave clock, called by any seat
    tap(pg,2,5);pg.wait_for_timeout(300);ok('RB on a pad calls the one wave for everybody',pg.evaluate("__coop.c.g.phase")=='wave')
    # START on any pad pauses
    tap(pg,0,9);ok('Start on a pad pauses the whole table',pg.evaluate("__coop.paused")==True)
    tap(pg,0,9);ok('and again goes on',pg.evaluate("__coop.paused")==False)
    pg.screenshot(path=SHOTS+'/ogtd_coop_4seat_play.png')
    # losing: one result screen with all four seats
    pg.evaluate("__coop.c.g.lives=0;__coop.c.g.phase='lost'");pg.wait_for_timeout(500)
    ok('over screen lists all four players',pg.evaluate("document.querySelectorAll('.modal.over .score > div').length")==4)
    pg.screenshot(path=SHOTS+'/ogtd_coop_4seat_over.png')
    ok('no page errors',not pg.errs,pg.errs)
if bad: print('FAILED',bad);sys.exit(1)
print('PASS co-op: 1 seat and 4 seats')
