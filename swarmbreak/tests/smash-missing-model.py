"""
SMASH-2 (review finding 8): one enemy model file that fails to download once (a 503) must not make later rooms impossible to clear. The late models load one by one
with a retry, and a kind that never loads is played by a grunt. The test blocks the gunner model once (503, then normal) and plays room 2 with the bot.
env ROOT2 = another tree to test (red on the code before the fix)
"""
import sys,os,json,re,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
if os.environ.get('ROOT2'): _h.ROOT=os.environ['ROOT2']
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i,flush=True)
    if not g: bad.append(n)
_h.acquire('swarmbreak smash-missing-model.py',9)
class S2(S): request_queue_size=256   # the default backlog of 5 refuses connections when the page fetches many files at once
srv=S2(('127.0.0.1',0),functools.partial(_h.H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    pg=b.new_context(viewport={'width':844,'height':390}).new_page();pg.set_default_navigation_timeout(120000);pg.set_default_timeout(120000)
    hits=[]
    def handler(route):
        hits.append(route.request.url.split('/')[-1])
        if len(hits)==1: route.fulfill(status=503,body='busy')      # the first request for the gunner model fails
        else: route.continue_()
    pg.route(re.compile(r'.*/swarmbreak/models/gunner[^/]*\.glb(\?.*)?$'),handler)
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/?lod=lo&room=2");pg.wait_for_function("window.__swarm&&__swarm.state==='play'",timeout=120000)
    pg.wait_for_timeout(20000)
    n=pg.evaluate("__swarm.pool('gunner').length");print('gunner requests',hits,'gunner pool',n)
    ok('the gunner model was asked for again after the failure',len(hits)>=2,hits)
    ok('the gunners arrived (the pool is filled)',n>0,n)
    r=pg.evaluate("""()=>{const s=__swarm,P=s.players[0];P.dev='bot';P.inv=1e9;s.pause();let t=0;while(t<200&&!(s.queue.length===0&&s.foes.length===0)){s.step(1,30);t++}return {t,queue:s.queue.length,foes:s.foes.length}}""")
    print('room 2 played by the bot',r)
    ok('room 2 is cleared (nothing left to spawn, nothing alive) within 200 s',r['queue']==0 and r['foes']==0,r)
    b.close()
finally:
    srv.shutdown();_h.release()
if bad: print('FAILED',bad);sys.exit(1)
print('PASS missing model')
