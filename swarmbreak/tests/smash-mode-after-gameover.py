"""
SMASH-1 (review finding 5): after a game over, changing the show on the CANCELLED card keeps the old room number: the big button then restarts a room that the new
show does not have, and the page freezes. The new show must start at its first room, with no page error and the page still running.
env ROOT2 = another tree to test (to show the test red on the code before the fix)
"""
import sys,os,json,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
if os.environ.get('ROOT2'): _h.ROOT=os.environ['ROOT2']
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i,flush=True)
    if not g: bad.append(n)
_h.acquire('swarmbreak smash-mode-after-gameover.py',9)
class S2(S): request_queue_size=256   # the default backlog of 5 refuses connections when the page fetches many files at once
srv=S2(('127.0.0.1',0),functools.partial(_h.H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    pg=b.new_context(viewport={'width':844,'height':390}).new_page();pg.set_default_navigation_timeout(120000);pg.set_default_timeout(120000)
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:120]))
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/?lod=lo");pg.wait_for_function('window.__swarm',timeout=90000);pg.wait_for_timeout(1500)
    pg.evaluate("__swarm.pickMode('campaign')");pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
    for _ in range(90):
        if pg.evaluate("['gunner','brute','grunt','sprinter'].every(k=>__swarm.pool(k).length>0)"):break
        pg.wait_for_timeout(1000)
    # out in room 8 of THE SEASON
    pg.evaluate("(()=>{const s=__swarm,P=s.players[0];s.room=7;s.startRoom();P.dev='keys';P.inv=0;P.hits=1;P.lives=0;P.alive=false})()")
    pg.wait_for_function("__swarm.state==='over'",timeout=30000)
    ok('the cancelled card is up after the game over',pg.evaluate("__swarm.state")=='over')
    pg.evaluate("__swarm.pickMode('rush')")        # BOSS RUSH (6 rooms) picked on the card
    txt=pg.inner_text('#go');pg.click('#go');pg.wait_for_timeout(2500)
    st=pg.evaluate("({state:__swarm.state,room:__swarm.room,n:__swarm.ROOMS.length})")
    print('button said',repr(txt),'after the click',st,'errors',errs)
    ok('no page error after the click',not errs,errs)
    ok('the new show is playing',st['state']=='play',st)
    ok('and it started at its first room',st['room']==0 and st['n']==6,st)
    pg.wait_for_timeout(1500);t0=pg.evaluate("__swarm.state");ok('the page keeps running',t0=='play')
    b.close()
finally:
    srv.shutdown();_h.release()
if bad: print('FAILED',bad);sys.exit(1)
print('PASS show change after game over')
