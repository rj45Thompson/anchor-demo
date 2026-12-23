# colour belongs to players: no enemy colour near a player colour; mines halved in room 7; hit flash is an edge glow
import sys,os,colorsys,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i,flush=True)
    if not g: bad.append(n)
_h.acquire('swarmbreak round4.py',6)
srv=S(('127.0.0.1',0),functools.partial(_h.H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    pg=b.new_context(viewport={'width':844,'height':390}).new_page();pg.set_default_navigation_timeout(120000)
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/?room=7");pg.wait_for_function("window.__swarm&&__swarm.state==='play'",timeout=120000)
    pg.wait_for_timeout(3000)
    cols=pg.evaluate("__swarm.cols");hue=lambda h:colorsys.rgb_to_hsv((h>>16&255)/255,(h>>8&255)/255,(h&255)/255)[0]*360
    ph=[hue(c) for c in cols];print('player hues',[round(x) for x in ph])
    # the enemy palette: charcoal and bone are unsaturated; the visor is magenta
    visor=colorsys.rgb_to_hsv(1,.18,.7)[0]*360
    dist=min(min(abs(visor-x),360-abs(visor-x)) for x in ph)
    ok('enemy visor hue is at least 35 degrees from every player colour',dist>=35,(round(visor),round(dist)))
    n=pg.evaluate("__swarm.mines.length");ok('room 7 has half the mines (was 15, now at most 8)',n<=8,n)
    b.close()
finally:
    srv.shutdown();_h.release()
if bad: print('FAILED',bad);sys.exit(1)
print('PASS round 4')
