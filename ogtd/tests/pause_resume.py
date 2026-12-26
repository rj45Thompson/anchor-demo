# Leaving the app and coming back (visibilitychange / pagehide / pageshow) must leave the solo game with a Paused card whose Resume really goes on,
# and the pause button, Fast and Send must keep working afterwards.  (Review finding OGTD-1: the game stayed frozen and Resume did nothing.)
#   py -3 ogtd/tests/pause_resume.py            (LIVE_URL=https://rj45thompson.github.io/anchor-demo/ogtd/ py -3 ... runs it on the published page)
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
HIDE="(h)=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>h});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>h?'hidden':'visible'});document.dispatchEvent(new Event('visibilitychange'))}"
for W,H,tag in ((390,844,'upright'),(915,412,'landscape')):
    with coop(W,H,True) as pg:
        pg.goto(os.environ.get('LIVE_URL') or pg.url.replace('coop.html',''),wait_until='domcontentloaded',timeout=120000)       # LIVE_URL=https://.../ogtd/ runs the same test on the published page;pg.wait_for_function('window.__ogtd',timeout=90000);pg.wait_for_timeout(800)
        pg.click('text=Play solo');pg.wait_for_timeout(1200)
        pg.evaluate("(()=>{const g=__ogtd.g;g.timer=0.2;g.lives=60;g.gold=3000;__ogtd.closeModal()})()")
        moves=lambda s:(lambda a:(pg.wait_for_timeout(int(s*1000)),round(pg.evaluate("__ogtd.g.t")-a,1))[1])(pg.evaluate("__ogtd.g.t"))
        card=lambda:pg.evaluate("(()=>{const m=document.querySelector('.modal.menu');return !!m&&m.textContent.includes('Paused')})()")
        def resume():                                    # what a player does: tap Resume on the card; if there is no card (the old build), tap the II button first, then Resume
            if not card(): pg.click('#bMenu');pg.wait_for_timeout(300)
            pg.click('.modal.menu button:has-text("Resume")',timeout=5000)
        ok(f'{tag}: control, playing: the game clock moves',moves(2)>1.5)
        pg.click('#bMenu');pg.wait_for_timeout(300);m=moves(2);resume();ok(f'{tag}: control, the pause button then Resume goes on (still {m} s while paused)',m==0 and moves(2)>1.5)
        # another app and back
        pg.evaluate(f"({HIDE})(true)");pg.wait_for_timeout(300)
        ok(f'{tag}: leaving the app shows the Paused card and the clock stops',card() and moves(2)==0)
        pg.evaluate(f"({HIDE})(false)");pg.wait_for_timeout(300)
        ok(f'{tag}: coming back, the card is still there (something to tap)',card())
        resume();pg.wait_for_timeout(200);m=moves(3);ok(f'{tag}: Resume after another app: the game goes on ({m} s in 3 s)',m>2.5 and not card())
        # the II button and Resume afterwards
        pg.click('#bMenu');pg.wait_for_timeout(300);resume();m=moves(3);ok(f'{tag}: then the pause button and Resume: still goes on ({m} s)',m>2.5)
        # Fast and Send
        pg.evaluate("(()=>{const g=__ogtd.g;g.phase='break';g.timer=30})()");pg.click('#bSpeed');pg.click('#bCall');m=moves(3);ok(f'{tag}: then Fast and Send: the clock moves ({m} s)',m>2.5)
        # pagehide / pageshow (a phone that goes to the back and is restored from the cache)
        pg.evaluate("window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}))");pg.wait_for_timeout(300)
        ok(f'{tag}: pagehide pauses with the card',card() and moves(1.5)==0)
        pg.evaluate("window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))");pg.wait_for_timeout(300)
        ok(f'{tag}: pageshow leaves the card to tap',card());resume();pg.wait_for_timeout(200);m=moves(2);ok(f'{tag}: Resume after pageshow goes on ({m} s)',m>1.5)
        # hidden twice (a second app switch while the card is already up), then Resume once
        pg.evaluate(f"({HIDE})(true)");pg.evaluate(f"({HIDE})(false)");pg.evaluate(f"({HIDE})(true)");pg.evaluate(f"({HIDE})(false)");pg.wait_for_timeout(200)
        resume();m=moves(3);ok(f'{tag}: two app switches in a row, one Resume: the game goes on ({m} s in 3 s)',m>1.5)
        # a window that is already open keeps its own rules: the choice of upgrade is not turned into a stuck pause
        pg.evaluate("(()=>{const g=__ogtd.g;g.lives=60;__ogtd.closeModal();g.choice={n:1,opts:['dmg','speed']};})()");pg.wait_for_timeout(400);pg.evaluate("document.getElementById('bPerk').click()");pg.wait_for_timeout(300)
        pg.evaluate(f"({HIDE})(true)");pg.evaluate(f"({HIDE})(false)");pg.wait_for_timeout(200)
        pg.evaluate("__ogtd.closeModal()");m=moves(3);ok(f'{tag}: with the upgrade choice open, hide/show then closing it: the game goes on ({m} s in 3 s)',m>1.5)
        ok(f'{tag}: no page errors',not pg.errs,pg.errs[:2])
if bad: print('FAILED',bad);sys.exit(1)
print('PASS pause resume')
