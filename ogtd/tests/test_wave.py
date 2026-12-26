# ?test=1&wave=N (rules/testsetup.js): waves 10, 15 and 20 start with their boss / elite, upright and landscape; without ?test=1 nothing changes.
#   py -3 ogtd/tests/test_wave.py          (BASE=https://rj45thompson.github.io/anchor-demo/ogtd/ runs it on the published page)
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
for W,H,tag in ((390,844,'upright'),(915,412,'landscape')):
    with coop(W,H,True) as pg:
        base=os.environ.get('BASE') or pg.url.replace('coop.html','')
        pg.goto(base,wait_until='domcontentloaded',timeout=120000);pg.wait_for_timeout(2500)
        ok(f'{tag}: without ?test=1 the title shows and nothing is set up',pg.evaluate("!!document.querySelector('.modal.title')"))
        pg.goto(base+'?wave=10',wait_until='domcontentloaded',timeout=120000);pg.wait_for_timeout(2500)
        ok(f'{tag}: ?wave=10 alone does nothing (the title is up)',pg.evaluate("!!document.querySelector('.modal.title')"))
        for n,what in ((10,'boss'),(15,'elite'),(20,'boss')):
            pg.goto(base+f'?test=1&wave={n}',wait_until='domcontentloaded',timeout=120000);pg.wait_for_function('window.__ogtd&&__ogtd.g',timeout=90000);pg.wait_for_timeout(1200)
            st=pg.evaluate("(()=>{const g=__ogtd.g;return {wave:g.wave,phase:g.phase,towers:g.towers.length,lives:g.lives,title:!!document.querySelector('.modal.title')}})()")
            ok(f'{tag}: ?test=1&wave={n} starts in the break before wave {n} with {st["towers"]} towers and no title',st['wave']==n-1 and st['phase']=='break' and st['towers']==({10:8,15:15,20:24}[n]) and not st['title'],st)
            seen=False
            for i in range(200):
                pg.evaluate("__ogtd.advance(0.5)")
                if pg.evaluate(f"__ogtd.g.creeps.some(c=>c.rank==={what!r})"): seen=True;break
            big=pg.evaluate("__ogtd.g.creeps.filter(c=>c.rank!=='wave').map(c=>c.type).join()")
            ok(f'{tag}: wave {n} brings its {what} onto the road ({big})',seen)
            if tag=='upright' or n==10: pg.screenshot(path=f"C:/Users/r_jay/.claude/games-polish/for-rj/ogtd_testwave{n}_{tag}.png")
        ok(f'{tag}: no page errors',not pg.errs,pg.errs[:2])
if bad: print('FAILED',bad);sys.exit(1)
print('PASS test wave')
