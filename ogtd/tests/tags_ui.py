# The element tag (guided game): with ?test=1&wave=N&elem=right|wrong|weak the first hits show "x3 STRONG!" / "WEAK" / "VERY WEAK"; stills at waves 10 and 20, both formats.
#   py -3 ogtd/tests/tags_ui.py
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
OUT=r'C:/Users/r_jay/.claude/games-polish/for-rj/'
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
WANT={'right':'good','wrong':'half','weak':'weak3'}
for W,H,fmt in ((390,844,'upright'),(844,390,'landscape')):
    with coop(W,H,True) as pg:
        base=pg.url.replace('coop.html','')
        for n in (10,20):
            for elem in ('right','wrong','weak'):
                pg.goto(base+f'?test=1&wave={n}&elem={elem}',wait_until='domcontentloaded',timeout=120000);pg.wait_for_function('window.__ogtd&&__ogtd.g',timeout=90000);pg.wait_for_timeout(1000)
                pg.evaluate("(()=>{__ogtd.g.timer=0.2})()")
                states=set();shot=False
                for i in range(120):
                    pg.wait_for_timeout(150)
                    st=pg.evaluate("(()=>{const f=__ogtd.view.fx.filter(f=>f.k==='tag');return f.map(x=>x.state)})()")
                    for s in st: states.add(s)
                    if st and not shot and (n==10 or elem=='right') :
                        pg.screenshot(path=OUT+f'ogtd_after_tag_{elem}_wave{n}_{fmt}.png');shot=True
                    if WANT[elem] in states and (shot or not (n==10 or elem=='right')): break
                ok(f'{fmt} wave {n} elem={elem}: the tag "{WANT[elem]}" appears ({sorted(states)})',WANT[elem] in states)
            ok(f'{fmt} wave {n}: no page errors',not pg.errs,pg.errs[:2])
if bad: print('FAILED',bad);sys.exit(1)
print('PASS tags')
