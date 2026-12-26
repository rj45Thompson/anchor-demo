import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
with coop(844,390,True) as pg:
    base=pg.url.replace('coop.html','')
    pg.goto(base+'?test=1&wave=10&set=good',wait_until='domcontentloaded',timeout=120000);pg.wait_for_function('window.__ogtd&&__ogtd.g',timeout=90000);pg.wait_for_timeout(1500)
    print('DBG',pg.evaluate("""(()=>{const v=__ogtd.view;const c=v.pathRects();const s=v.edgeSlot();const r=v.edgeLeft(223,18);return {wide:v.wide,n:c.length,slot:s,res:r,first:c.slice(0,3),minL:Math.min(...c.map(x=>x.l)),maxR:Math.max(...c.map(x=>x.r)),iw:innerWidth,lowtop:c.filter(x=>x.t<100).map(x=>[Math.round(x.l),Math.round(x.t),Math.round(x.r),Math.round(x.b)])}})()"""))
