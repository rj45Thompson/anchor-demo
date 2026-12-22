# Co-op lobby frames at the four viewports with 1 and 4 seats.   PYTHONIOENCODING=utf8 py -3 ogtd/tests/lobby_frames.py TAG
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
tag=sys.argv[1] if len(sys.argv)>1 else 'x'
for w,h,m in ((915,412,True),(844,390,True),(390,844,True),(1280,720,False)):
    for seats in (1,4):
        with coop(w,h,m) as pg:
            pg.evaluate("window.__pads=[{down:[]},{down:[]},{down:[]}]");pg.wait_for_timeout(150)
            for i in range(seats-1 if seats>1 else 0):
                pg.evaluate(f"window.__pads[{i}]={{down:[0]}}");pg.wait_for_timeout(110);pg.evaluate(f"window.__pads[{i}]={{down:[]}}");pg.wait_for_timeout(110)
            if seats>1:
                try: pg.click('#bJoinScreen',timeout=3000)
                except Exception: pass
            pg.wait_for_timeout(500);pg.screenshot(path=f'{SHOTS}/ogtd_{tag}_lobby_{w}x{h}_{seats}seat.png')
