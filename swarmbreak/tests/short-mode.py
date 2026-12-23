# ?short=1: straight into a match, ends by itself in well under 60 s with the real results screen and a working Play again;
# online: ?short=1&host=1 hosts and starts when a guest arrives, the guest (?short=1&join=CODE) sees the same results screen. Two pages over ?net=local.
import sys,os,time,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i,flush=True)
    if not g: bad.append(n)
_h.acquire('swarmbreak short-mode.py',8)
srv=S(('127.0.0.1',0),functools.partial(H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/"
OVER="!document.querySelector('#cover').hidden&&__swarm.state==='over'"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    c=b.new_context(viewport={'width':1280,'height':720});pg=c.new_page();pg.set_default_navigation_timeout(120000)
    t0=time.time();pg.goto(URL+'?short=1&net=local');pg.wait_for_function("window.__swarm&&__swarm.state==='play'",timeout=60000)
    ok('short=1 goes straight into a match (no menu click)',pg.evaluate("document.querySelector('#cover').hidden"),round(time.time()-t0,1))
    pg.wait_for_function(OVER,timeout=60000);el=time.time()-t0
    ok('the results screen is reached in under 60 s wall-clock',el<60,round(el,1))
    h=pg.inner_html('#msg');ok('real results screen: mode label, winnings and a player row',('SHORT SHOW' in h) and ('Winnings' in h) and ('P1' in h),h[:120])
    ok('button says Play again',pg.inner_text('#go').strip()=='Play again')
    pg.screenshot(path=SHOTS+'/smashed-short-result.png')
    pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=30000)
    ok('Play again restarts the show',pg.evaluate("document.querySelector('#cover').hidden")and pg.evaluate("__swarm.room")==0)
    pg.wait_for_function(OVER,timeout=60000);ok('and it ends again',True)
    c.close()
    # online
    c=b.new_context(viewport={'width':1280,'height':720});host=c.new_page();guest=c.new_page()
    for x in (host,guest): x.set_default_navigation_timeout(120000)
    host.goto(URL+'?short=1&host=1&net=local');host.wait_for_function("window.__net",timeout=60000)
    code=host.evaluate("(()=>{const m=document.querySelector('#link').textContent.match(/join=([A-Z]{4})/);return m&&m[1]})()")
    ok('host has a room code',bool(code),code)
    guest.goto(URL+f'?short=1&join={code}&net=local');guest.wait_for_function("window.__net&&window.__net.hostId",timeout=60000)
    t1=time.time()
    guest.wait_for_function("__swarm.state==='play'&&document.querySelector('#cover').hidden",timeout=30000)
    ok('the host started the show when the guest arrived',host.evaluate("__swarm.state")=='play')
    host.wait_for_function(OVER,timeout=60000);guest.wait_for_function("!document.querySelector('#cover').hidden&&document.querySelector('#msg').innerHTML.includes('Winnings')",timeout=30000)
    ok('host and guest both reach the results screen in under 60 s',time.time()-t1<60,round(time.time()-t1,1))
    gh=guest.inner_html('#msg');ok('guest sees the real results rows for both players',('P1' in gh) and ('P2' in gh) and ('SHORT SHOW' in gh),gh[:140])
    guest.screenshot(path=SHOTS+'/smashed-short-result-guest.png')
    host.click('#go');guest.wait_for_function("__swarm.state==='play'&&document.querySelector('#cover').hidden",timeout=30000)
    ok('host Play again puts the guest back in the show',True)
    b.close()
finally:
    srv.shutdown();_h.release()
if bad: print('FAILED',bad);sys.exit(1)
print('PASS short mode')
