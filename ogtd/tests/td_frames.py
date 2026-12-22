# First-screen frames for solo and co-op at the sizes people actually hold a phone/desktop: first screen, then a tapped tile with its build menu.
#   PYTHONIOENCODING=utf8 py -3 ogtd/tests/td_frames.py TAG      -> $SHOTS/ogtd_TAG_<mode>_<WxH>_{first,menu}.png
import sys,os,json;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
tag=sys.argv[1] if len(sys.argv)>1 else 'x'
SIZES=[(915,412,True),(844,390,True),(390,844,True),(1280,720,False)]
if os.environ.get('ONLY'): SIZES=[s for s in SIZES if f'{s[0]}x{s[1]}'==os.environ['ONLY']]
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
for w,h,m in SIZES:
    with coop(w,h,m) as pg:
        pg.goto(pg.url.replace('coop.html',''));pg.wait_for_function('window.__ogtd',timeout=90000);pg.wait_for_timeout(500)
        pg.click('text=Play solo');pg.wait_for_timeout(1200)
        modal=pg.evaluate("!!document.querySelector('.modal')")
        pg.screenshot(path=f'{SHOTS}/ogtd_{tag}_solo_{w}x{h}_first.png')
        print('   solo',w,h,'modal on first screen:',modal)
        # fit: how much of the viewport the lane (path bounds) fills
        fit=pg.evaluate("(()=>{const v=__ogtd.view,b=__ogtd.g.board;const pts=[[0,0],[b.cols*b.tile,0],[0,b.rows*b.tile],[b.cols*b.tile,b.rows*b.tile]].map(p=>v.screen(p[0],p[1]));const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);return [Math.round(Math.max(...xs)-Math.min(...xs)),Math.round(Math.max(...ys)-Math.min(...ys)),innerWidth,innerHeight]})()")
        print('   board px (w,h) vs viewport',fit)
        pt=pg.evaluate("(()=>{const v=__ogtd.view,b=__ogtd.g.board;return v.screen(3*b.tile+b.tile/2,6*b.tile+b.tile/2)})()")
        pg.mouse.click(pt[0],pt[1]);pg.wait_for_timeout(500)
        pg.screenshot(path=f'{SHOTS}/ogtd_{tag}_solo_{w}x{h}_menu.png')
        print('   sheet box',pg.evaluate("(()=>{const s=document.getElementById('sheet');if(!s)return null;const r=s.getBoundingClientRect();return [Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)]})()"),'tile at',[round(x) for x in pt])
        ok(f'solo {w}x{h}: no page errors',not pg.errs,pg.errs[:2])
for w,h,m in SIZES:
    for seats in (1,4):
        with coop(w,h,m) as pg:
            pg.evaluate("window.__pads=[{down:[]},{down:[]},{down:[]}]");pg.wait_for_timeout(150)
            for i in range(seats-1 if seats>1 else 0):
                pg.evaluate(f"window.__pads[{i}]={{down:[0]}}");pg.wait_for_timeout(110);pg.evaluate(f"window.__pads[{i}]={{down:[]}}");pg.wait_for_timeout(110)
            if seats>1: pg.click('#bJoinScreen');pg.wait_for_timeout(200)
            pg.click('#bStart');pg.wait_for_timeout(1000)
            print('   coop',seats,'seats',w,h,'menus open at start:',pg.evaluate("__coop.pilots.map(p=>p.menu)"),'picks left',pg.evaluate("__coop.c.g.picks"))
            pg.screenshot(path=f'{SHOTS}/ogtd_{tag}_coop{seats}_{w}x{h}_first.png')
            ok(f'coop {seats} {w}x{h}: no menu forced open and no page errors',pg.evaluate("__coop.pilots.every(p=>!p.menu)") and not pg.errs,pg.errs[:2])
if bad: print('FAILED',bad);sys.exit(1)
